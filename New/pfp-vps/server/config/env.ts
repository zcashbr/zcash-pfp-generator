/**
 * Configuração de ambiente — ponto ÚNICO de leitura de process.env.
 *
 * Por que isso existe:
 * - No código original, `process.env` era lido espalhado por vários arquivos
 *   (imageGeneration, storage, db, sdk...). Isso torna difícil saber de quais
 *   variáveis o app realmente depende e não valida nada no boot.
 * - Aqui centralizamos e VALIDAMOS com Zod. Se faltar algo essencial, o app
 *   falha logo na inicialização com uma mensagem clara — em vez de estourar
 *   um erro obscuro só quando o primeiro usuário tentar gerar uma imagem.
 *
 * Boa prática de SecOps: nunca logamos os valores dos segredos. Apenas dizemos
 * QUAL variável está faltando.
 */
import { z } from "zod";

// Definimos o "contrato" das variáveis de ambiente.
// Campos com .min(1) são obrigatórios; os que têm .default() ou .optional() não.
const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  // Quantos reverse proxies confiáveis existem à frente do app: 1 = Caddy;
  // 2 = nginx + Caddy. Errar para mais deixa o cliente forjar o IP pelo
  // X-Forwarded-For; errar para menos faz todos parecerem ter o mesmo IP.
  TRUST_PROXY_HOPS: z.coerce.number().int().min(1).max(3).default(1),

  // ── Banco de dados (MySQL) ──
  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL é obrigatória (ex: mysql://user:pass@host:3306/db)"),

  // ── Provider de imagem ──
  // "gemini"     = API do Gemini.
  // "cloudflare" = Cloudflare Workers AI (FLUX.2 klein por padrão).
  // "cloudflare-catalog" = modelo de terceiros do catálogo da Cloudflare
  //                (FLUX 3 Image Klein por padrão), pago com os créditos do
  //                AI Gateway (ver CloudflareCatalogImageProvider).
  // "mock"       = imagens desenhadas localmente, sem custo, só para testar o
  //                serviço (ver MockImageProvider).
  IMAGE_PROVIDER: z.enum(["gemini", "cloudflare", "cloudflare-catalog", "mock"]).default("gemini"),
  // Chave da API do Gemini e modelo de imagem. Obrigatórias com IMAGE_PROVIDER=gemini
  // (validadas mais abaixo). O modelo não tem padrão de propósito: os modelos de
  // imagem são aposentados com frequência e um padrão antigo quebraria em silêncio.
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_IMAGE_MODEL: z.string().optional(),
  // Cloudflare Workers AI. Conta e token obrigatórios com IMAGE_PROVIDER=cloudflare.
  CLOUDFLARE_ACCOUNT_ID: z.string().optional(),
  CLOUDFLARE_API_TOKEN: z.string().optional(),
  CLOUDFLARE_IMAGE_MODEL: z.string().default("@cf/black-forest-labs/flux-2-klein-9b"),
  // AI Gateway (opcional): limites de requisição/gasto e créditos pré-pagos.
  // Vazio = chamada direta ao Workers AI, sem gateway.
  CLOUDFLARE_AI_GATEWAY_ID: z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined)),
  // Modelo do catálogo (formato autor/modelo) usado com IMAGE_PROVIDER=cloudflare-catalog.
  CLOUDFLARE_CATALOG_MODEL: z.string().default("black-forest-labs/flux-3-image-klein"),
  // Domínios dos quais o app aceita baixar a imagem gerada (o modelo devolve um
  // link temporário). Separados por vírgula; subdomínios incluídos.
  CLOUDFLARE_RESULT_HOSTS: z
    .string()
    .default("bfl.ai")
    .transform((v) =>
      v
        .split(",")
        .map((h) => h.trim().toLowerCase())
        .filter(Boolean)
    ),
  // Endereço público do site (ex.: https://pfp.exemplo.com). Os modelos do
  // catálogo baixam as imagens de entrada daqui. Se omitido, usa a origem de
  // MEDIA_PUBLIC_URL.
  PUBLIC_BASE_URL: z.url().optional(),

  // ── Storage ──
  // "local" = diretório servido pelo reverse proxy (padrão na VPS).
  // "s3"    = qualquer endpoint S3-compatível (S3, R2, MinIO).
  STORAGE_DRIVER: z.enum(["local", "s3"]).default("local"),
  // Diretório onde o driver local grava (um volume montado no container).
  STORAGE_LOCAL_DIR: z.string().default("/data/media"),
  // URL pública pela qual o NAVEGADOR acessa os arquivos (ex: https://dominio/media).
  // O backend só aceita de volta URLs que comecem exatamente com esta base.
  MEDIA_PUBLIC_URL: z.url("MEDIA_PUBLIC_URL deve ser uma URL (ex: https://dominio/media)"),

  // Só usados quando STORAGE_DRIVER=s3 (validados mais abaixo).
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().default("us-east-1"),
  S3_ACCESS_KEY: z.string().optional(),
  S3_SECRET_KEY: z.string().optional(),
  S3_BUCKET: z.string().default("pfp-avatars"),
  // Se true, o SDK usa "path-style" (http://host/bucket/key) em vez de
  // "virtual-hosted" (http://bucket.host/key). MinIO exige path-style.
  S3_FORCE_PATH_STYLE: z
    .string()
    .default("true")
    .transform((v) => v === "true"),
  // Base pública onde os PNGs de logo (brandmarks) estão hospedados.
  // Se omitida, usa "<MEDIA_PUBLIC_URL>/logos".
  LOGO_ASSETS_BASE_URL: z.url().optional(),

  // ── Rate limiting (proteção contra abuso/custo) ──
  // Rajada: gerações/edições por janela, contadas por IP E por sessão.
  RATE_LIMIT_GENERATIONS_PER_WINDOW: z.coerce.number().int().positive().default(5),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  // Teto diário por IP e teto diário GLOBAL de gerações/edições. O global é o
  // seu limite de gasto: custo máximo/dia ≈ este número × preço por imagem.
  RATE_LIMIT_DAILY_PER_IP: z.coerce.number().int().positive().default(30),
  RATE_LIMIT_DAILY_GLOBAL: z.coerce.number().int().positive().default(500),
  // Composições de logo (CPU + disco, sem custo de API) por janela, por IP.
  RATE_LIMIT_COMPOSITES_PER_WINDOW: z.coerce.number().int().positive().default(30),
}).superRefine((env, ctx) => {
  const require = (names: readonly (keyof typeof env)[], when: string) => {
    for (const name of names) {
      if (!env[name]) {
        ctx.addIssue({ code: "custom", path: [name], message: `${name} é obrigatória quando ${when}` });
      }
    }
  };
  // Com o Gemini, chave e modelo deixam de ser opcionais.
  if (env.IMAGE_PROVIDER === "gemini") {
    require(["GEMINI_API_KEY", "GEMINI_IMAGE_MODEL"], "IMAGE_PROVIDER=gemini");
  }
  if (env.IMAGE_PROVIDER === "cloudflare" || env.IMAGE_PROVIDER === "cloudflare-catalog") {
    require(["CLOUDFLARE_ACCOUNT_ID", "CLOUDFLARE_API_TOKEN"], `IMAGE_PROVIDER=${env.IMAGE_PROVIDER}`);
  }
  // O fornecedor do modelo baixa as imagens de entrada pela internet: o site
  // precisa estar publicado em HTTPS (não funciona com localhost).
  if (env.IMAGE_PROVIDER === "cloudflare-catalog") {
    const base = env.PUBLIC_BASE_URL ?? env.MEDIA_PUBLIC_URL;
    let ok = false;
    try {
      const url = new URL(base);
      ok = url.protocol === "https:" && !/^(localhost|127\.|\[::1\])/.test(url.hostname);
    } catch {
      ok = false;
    }
    if (!ok) {
      ctx.addIssue({
        code: "custom",
        path: ["PUBLIC_BASE_URL"],
        message: "com IMAGE_PROVIDER=cloudflare-catalog o site precisa de um endereço HTTPS público",
      });
    }
  }
  // No driver s3 as credenciais deixam de ser opcionais.
  if (env.STORAGE_DRIVER === "s3") {
    require(["S3_ENDPOINT", "S3_ACCESS_KEY", "S3_SECRET_KEY"], "STORAGE_DRIVER=s3");
  }
});

// Fazemos o parse. Se falhar, montamos uma mensagem legível e derrubamos o processo.
const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
    .join("\n");
  // Falhar cedo e explicitamente é mais seguro do que rodar meio quebrado.
  throw new Error(
    `Configuração de ambiente inválida. Corrija as variáveis abaixo:\n${issues}\n` +
      `Dica: copie .env.example para .env e preencha os valores.`
  );
}

// Exportamos um objeto imutável e já tipado. O resto do app importa daqui.
export const ENV = Object.freeze(parsed.data);
export type Env = typeof ENV;