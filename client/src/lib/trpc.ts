/**
 * Cliente tRPC — versão ajustada para o backend desacoplado (pfp-vps).
 *
 * Mudança em relação ao original:
 *   Antes: import type { AppRouter } from "../../../server/routers";
 *   Agora: importamos o tipo do NOVO backend. Ajuste o caminho conforme onde
 *          você colocar o backend em relação ao frontend.
 *
 * Opção A (monorepo — backend numa pasta irmã):
 *   import type { AppRouter } from "../../../pfp-vps/server/http/router";
 *
 * Opção B (recomendada — copie/publique só o TIPO):
 *   Exporte o tipo AppRouter do backend como um pacote/arquivo .d.ts e importe
 *   dele. Assim o frontend não precisa do código-fonte do servidor.
 *
 * Abaixo deixamos a Opção A comentada e uma declaração mínima para o projeto
 * compilar mesmo sem o backend ao lado. Substitua pelo import real no seu setup.
 */
import { createTRPCReact } from "@trpc/react-query";

// ── Opção A: importe o tipo direto do backend (descomente e ajuste o caminho) ──
// import type { AppRouter } from "../../../pfp-vps/server/http/router";

// ── Fallback tipado: permite compilar sem o backend ao lado. ──
// Troque por um dos imports acima assim que definir a estrutura de pastas.
type AppRouter = any;

export const trpc = createTRPCReact<AppRouter>();
