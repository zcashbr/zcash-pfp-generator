/**
 * Contexto tRPC — o que cada procedure recebe além do input.
 *
 * Diferença do original: removemos toda a autenticação OAuth da Manus. O
 * contexto agora carrega apenas o essencial (req/res e o IP do cliente, usado
 * pelo rate limiter). A "identidade" do usuário continua sendo o `sessionId`
 * que vem no input de cada chamada.
 */
import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";

export interface TrpcContext {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  /** IP do cliente, para rate limiting (resolvido pelo Express via "trust proxy"). */
  clientIp: string;
}

export function createContext(opts: CreateExpressContextOptions): TrpcContext {
  // NÃO lemos o header X-Forwarded-For na mão: o primeiro valor dele é o que o
  // cliente quiser mandar, então qualquer um trocava de "IP" a cada requisição
  // e furava o rate limit. `req.ip` aplica a regra "trust proxy" do Express
  // (index.ts): vale só o endereço anotado pelo NOSSO proxy.
  const clientIp = opts.req.ip ?? opts.req.socket.remoteAddress ?? "unknown";

  return { req: opts.req, res: opts.res, clientIp };
}