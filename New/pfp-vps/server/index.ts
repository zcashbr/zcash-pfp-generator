/**
 * index.ts — o ponto de entrada do servidor.
 *
 * Mudanças em relação ao original (server/_core/index.ts):
 * - Removido o "port scanning" (findAvailablePort). Num container a porta é fixa;
 *   escanear portas mascara erros de config. Se a porta estiver ocupada, é melhor
 *   falhar claramente.
 * - Removidas as rotas de OAuth da Manus.
 * - Body limit reduzido de 50mb para 1mb (o backend recebe JSON pequeno, não
 *   uploads gigantes — 50mb global é um vetor de DoS).
 * - "trust proxy" habilitado para o rate limiter enxergar o IP real atrás do
 *   reverse proxy.
 * - Adicionado endpoint /health para orquestração/monitoramento.
 */
import express from "express";
import { createServer } from "node:http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";

import { ENV } from "./config/env.js";
import { buildContainer } from "./http/container.js";
import { createContext } from "./http/context.js";
import { createAppRouter } from "./http/router.js";
import { ImageProviderError } from "./providers/ImageProvider.js";
import { INPUT_IMAGE_ROUTE } from "./http/InputImageHost.js";

async function main() {
  // Monta todas as dependências (pode falhar cedo se env/DB estiverem errados).
  const container = await buildContainer();
  const appRouter = createAppRouter(container);

  const app = express();
  app.disable("x-powered-by");

  // Confia em EXATAMENTE TRUST_PROXY_HOPS proxies à frente: 1 = Caddy;
  // 2 = nginx + Caddy (deploy/compose.behind-nginx.yml). Só é seguro porque a
  // porta 3000 não é publicada: se alguém alcançasse o app direto, poderia
  // forjar o X-Forwarded-For e trocar de "IP" à vontade.
  app.set("trust proxy", ENV.TRUST_PROXY_HOPS);

  // Body parser com limite conservador (os inputs são JSON de poucos KB).
  app.use(express.json({ limit: "100kb" }));

  // Healthcheck simples — usado pelo Docker/monitor para saber se está de pé.
  app.get("/health", (_req, res) => res.json({ status: "ok" }));

  // Imagens de entrada temporárias, baixadas pelo modelo do catálogo da
  // Cloudflare. A rota só existe com IMAGE_PROVIDER=cloudflare-catalog.
  if (container.inputImageHost) {
    app.get(INPUT_IMAGE_ROUTE, container.inputImageHost.handler);
  }

  // API tRPC.
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
      // O cliente recebe uma mensagem genérica (ver errorFormatter no router);
      // o detalhe real fica só aqui, no log do servidor.
      onError({ error, path }) {
        // Erros internos e falhas do provedor de imagem (cota, instabilidade):
        // o detalhe real só aparece aqui, no log do servidor.
        if (error.code === "INTERNAL_SERVER_ERROR" || error.cause instanceof ImageProviderError) {
          console.error(`[trpc] ${path ?? "?"}:`, error.cause ?? error);
        }
      },
    })
  );

  const server = createServer(app);
  server.listen(ENV.PORT, () => {
    console.log(`[server] rodando em http://0.0.0.0:${ENV.PORT}/ (${ENV.NODE_ENV})`);
  });
}

main().catch((err) => {
  console.error("[server] falha fatal na inicialização:", err);
  process.exit(1);
});

// Exportamos o tipo do router para o frontend consumir com type-safety.
export type { AppRouter } from "./http/router.js";