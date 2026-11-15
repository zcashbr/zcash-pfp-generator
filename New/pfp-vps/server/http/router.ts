/**
 * router — a camada de TRANSPORTE (tRPC). Deve ser FINA.
 *
 * Regra que seguimos aqui: o router só (1) valida input com Zod, (2) aplica
 * políticas de borda como rate limiting, (3) chama o AvatarService e (4)
 * devolve o resultado. NENHUMA regra de negócio mora aqui — isso é do serviço.
 *
 * Compare com o original, onde o routers.ts tinha 750 linhas misturando prompt
 * building, sanitização, hashing e I/O. Aqui o arquivo é pequeno e legível.
 */
import { initTRPC, TRPCError } from "@trpc/server";
import { ImageProviderError } from "../providers/ImageProvider.js";
import superjson from "superjson";
import { z } from "zod";
import type { TrpcContext } from "./context.js";
import type { Container } from "./container.js";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
  // Em produção, erros internos chegam ao cliente com uma mensagem genérica.
  // Sem isso, vazavam o corpo do erro do Gemini, URLs internas e detalhes do
  // banco. O erro real é logado no servidor (onError em index.ts).
  errorFormatter({ shape, error }) {
    if (error.code === "INTERNAL_SERVER_ERROR" && process.env.NODE_ENV === "production") {
      return { ...shape, message: "Erro interno. Tente novamente." };
    }
    return shape;
  },
});

// ── Schemas de validação (a "fronteira" de confiança do backend) ──
// Tudo que entra é validado. enums restringem os valores possíveis, o que já é
// uma defesa contra inputs maliciosos/inesperados.

/**
 * O sessionId é a ÚNICA credencial do usuário (quem sabe o id edita e apaga os
 * avatares da sessão). Exigimos formato de token com entropia mínima — o
 * frontend gera um UUID (36 chars) — em vez de aceitar "1" ou "abc".
 */
const sessionIdSchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{16,128}$/, "sessionId inválido");

const generateInput = z.object({
  sessionId: sessionIdSchema,
  username: z.string().max(128).optional().default(""),
  gender: z.enum(["male", "female"]).default("male"),
  style: z.enum(["cyberpunk", "dev", "activist", "node", "maxi", "zebra", "zepe"]),
  hair: z.enum([
    "short", "undercut", "long", "bald", "dreadlocks", "mohawk", "bob",
    "pixie", "curly", "braids", "ponytail", "bangs", "wavy",
  ]),
  beard: z.enum(["none", "stubble", "beard", "mustache"]),
  skinTone: z.enum(["light", "medium", "dark", "pale"]),
  glasses: z.boolean(),
  logo: z.string().min(1).max(64),
  makeup: z.enum(["none", "subtle", "bold", "cyber", "smoky"]).optional(),
  accessory: z.enum(["none", "earrings", "studs", "choker", "piercings"]).optional(),
  shirtColor: z
    .enum(["black", "white", "darkgray", "navy", "zcash", "green"])
    .optional()
    .default("black"),
  faceDirection: z.enum(["left", "center", "right"]).optional().default("center"),
  // Limite de tamanho no custom prompt: barra payloads gigantes e reduz
  // superfície de injeção de prompt.
  customPrompt: z.string().max(500).optional(),
});

const editInput = z.object({
  sessionId: sessionIdSchema,
  sourceAvatarId: z.number().int().positive(),
  editDescription: z.string().min(1).max(500),
});

/**
 * Fábrica do router: recebe o container (com o serviço e o limiter) e devolve o
 * appRouter. Injetar o container em vez de importar singletons globais mantém o
 * router testável.
 */
export function createAppRouter(container: Container) {
  const { avatarService, logoCompositor, limits } = container;

  /**
   * As mensagens destes erros são CHAVES (ex.: "limit.burst"), não texto: o
   * frontend as traduz para o idioma escolhido pelo usuário (error.<chave> no
   * LanguageContext). Só erros com código TOO_MANY_REQUESTS e
   * SERVICE_UNAVAILABLE usam chaves; o resto continua genérico.
   */
  const tooMany = (key: string) => new TRPCError({ code: "TOO_MANY_REQUESTS", message: key });

  /** Converte falhas conhecidas do provedor de imagem em erros com mensagem própria. */
  const callProvider = async <T>(fn: () => Promise<T>): Promise<T> => {
    try {
      return await fn();
    } catch (err) {
      if (err instanceof ImageProviderError) {
        const code = ({ quota: "TOO_MANY_REQUESTS", unavailable: "SERVICE_UNAVAILABLE", rejected: "BAD_REQUEST" } as const)[err.kind];
        throw new TRPCError({
          code,
          message: `provider.${err.kind}`,
          cause: err, // logado no servidor (index.ts), nunca enviado ao cliente
        });
      }
      throw err;
    }
  };

  /**
   * Trava para operações que custam dinheiro de API (generate/edit). É chamada
   * DEPOIS da validação do input, para que requisições inválidas não consumam
   * a cota de ninguém.
   *
   * Antes a chave era `sessionId:IP` — como o sessionId é escolhido pelo
   * cliente, bastava mandar um id novo a cada chamada para nunca ser limitado.
   * Agora IP e sessão são contados separadamente, e há dois tetos diários: por
   * IP e global (este último é o limite de gasto do serviço).
   */
  const guardExpensive = (clientIp: string, sessionId: string) => {
    if (
      !limits.burst.tryConsume(`ip:${clientIp}`) ||
      !limits.burst.tryConsume(`sid:${sessionId}`)
    ) {
      throw tooMany("limit.burst");
    }
    if (!limits.ipDaily.tryConsume(clientIp)) {
      throw tooMany("limit.daily_ip");
    }
    if (!limits.globalDaily.tryConsume("global")) {
      throw tooMany("limit.daily_global");
    }
  };

  const publicProcedure = t.procedure;

  return t.router({
    avatar: t.router({
      // Operações caras (custam API) → passam pelo rate limiter.
      generate: publicProcedure.input(generateInput).mutation(({ ctx, input }) => {
        guardExpensive(ctx.clientIp, input.sessionId);
        return callProvider(() => avatarService.generate(input));
      }),

      edit: publicProcedure.input(editInput).mutation(({ ctx, input }) => {
        guardExpensive(ctx.clientIp, input.sessionId);
        return callProvider(() => avatarService.edit(input));
      }),

      // Operações baratas (só leitura/DB) → sem rate limit.
      undo: publicProcedure
        .input(z.object({ avatarId: z.number().int().positive(), sessionId: sessionIdSchema }))
        .mutation(({ input }) => avatarService.undo(input.avatarId, input.sessionId)),

      getSessionInfo: publicProcedure
        .input(
          z.object({
            sessionId: sessionIdSchema,
            limit: z.number().min(1).max(100).optional().default(20),
            offset: z.number().min(0).optional().default(0),
          })
        )
        .query(({ input }) =>
          avatarService.getSessionInfo(input.sessionId, input.limit, input.offset)
        ),

      gallery: publicProcedure
        .input(
          z.object({
            limit: z.number().min(1).max(100).optional().default(50),
            offset: z.number().min(0).optional().default(0),
          })
        )
        .query(({ input }) => avatarService.getGallery(input.limit, input.offset)),

      deleteAvatar: publicProcedure
        .input(z.object({ avatarId: z.number().int().positive(), sessionId: sessionIdSchema }))
        .mutation(async ({ input }) => {
          const success = await avatarService.deleteAvatar(input.avatarId, input.sessionId);
          return { success };
        }),

      // Aplica um brandmark sobre o avatar (composição com sharp).
      applyLogo: publicProcedure
        .input(
          z.object({
            // Só URLs de avatares gerados por este serviço são aceitas; a
            // checagem (anti-SSRF) fica no LogoCompositor.
            avatarUrl: z.string().url().max(512),
            logoId: z.string().min(1).max(64),
            sessionId: sessionIdSchema,
            faceDirection: z.enum(["left", "center", "right"]).optional(),
            offsetX: z.number().min(-50).max(50).optional(),
            offsetY: z.number().min(-50).max(50).optional(),
            scale: z.number().min(50).max(200).optional(),
          })
        )
        .mutation(async ({ ctx, input }) => {
          // Cada composição usa CPU (sharp) e grava um PNG novo em disco.
          if (!limits.composite.tryConsume(ctx.clientIp)) {
            throw tooMany("limit.composite");
          }
          const url = await logoCompositor.composite(input);
          return { url };
        }),

      // Catálogo de brandmarks para o picker do frontend.
      brandmarks: publicProcedure.query(() => logoCompositor.getCatalog()),
    }),
  });
}

// O tipo do router é exportado para o frontend importar (type-safety end-to-end).
export type AppRouter = ReturnType<typeof createAppRouter>;