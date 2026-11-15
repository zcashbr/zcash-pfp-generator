/**
 * container — o "composition root": o ÚNICO lugar onde escolhemos implementações
 * concretas e as ligamos umas nas outras (injeção de dependência manual).
 *
 * Por que num só lugar: todo o resto do código depende de INTERFACES
 * (ImageProvider, StorageProvider...). Aqui, e só aqui, decidimos que
 * ImageProvider = Gemini e StorageProvider = MinIO. Trocar de provider no futuro
 * é editar apenas este arquivo — nenhuma regra de negócio muda.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";

import { ENV } from "../config/env.js";
import { GeminiImageProvider } from "../providers/gemini/GeminiImageProvider.js";
import { MockImageProvider } from "../providers/mock/MockImageProvider.js";
import { CloudflareImageProvider } from "../providers/cloudflare/CloudflareImageProvider.js";
import { CloudflareCatalogImageProvider } from "../providers/cloudflare/CloudflareCatalogImageProvider.js";
import type { ImageProvider } from "../providers/ImageProvider.js";
import { MinioStorageProvider } from "../providers/minio/MinioStorageProvider.js";
import { LocalDiskStorageProvider } from "../providers/local/LocalDiskStorageProvider.js";
import type { StorageProvider } from "../providers/StorageProvider.js";
import { AvatarRepository } from "../repositories/AvatarRepository.js";
import { PromptSanitizer } from "../domain/PromptSanitizer.js";
import { PromptBuilder } from "../domain/PromptBuilder.js";
import { AvatarHasher } from "../domain/AvatarHasher.js";
import { ReferenceAssets } from "../domain/ReferenceAssets.js";
import { AvatarService } from "../services/AvatarService.js";
import { LogoCompositor } from "../services/LogoCompositor.js";
import { RateLimiter } from "./rateLimiter.js";
import { InputImageHost } from "./InputImageHost.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Limitadores aplicados pelos routers (todos em memória, 1 instância). */
export interface Limits {
  /** Rajada de generate/edit — contada por IP e por sessão. */
  burst: RateLimiter;
  /** Teto diário de generate/edit por IP. */
  ipDaily: RateLimiter;
  /** Teto diário GLOBAL de generate/edit — o seu limite de gasto. */
  globalDaily: RateLimiter;
  /** Composições de logo por IP (CPU + disco). */
  composite: RateLimiter;
}

/** Tudo que os routers precisam para funcionar, montado uma vez. */
export interface Container {
  avatarService: AvatarService;
  logoCompositor: LogoCompositor;
  limits: Limits;
  /** Só existe com IMAGE_PROVIDER=cloudflare-catalog (a rota /api/input/* depende dele). */
  inputImageHost?: InputImageHost;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Escolhe a implementação de imagem conforme IMAGE_PROVIDER. */
function buildImageProvider(inputImageHost?: InputImageHost): ImageProvider {
  if (ENV.IMAGE_PROVIDER === "mock") {
    console.warn(
      "[boot] ATENÇÃO: IMAGE_PROVIDER=mock — as imagens são falsas e geradas localmente. " +
        "Não use em produção."
    );
    return new MockImageProvider();
  }
  if (ENV.IMAGE_PROVIDER === "cloudflare") {
    // O env.ts garante conta e token quando o provider é cloudflare.
    return new CloudflareImageProvider({
      accountId: ENV.CLOUDFLARE_ACCOUNT_ID!,
      apiToken: ENV.CLOUDFLARE_API_TOKEN!,
      model: ENV.CLOUDFLARE_IMAGE_MODEL,
      gatewayId: ENV.CLOUDFLARE_AI_GATEWAY_ID,
    });
  }
  if (ENV.IMAGE_PROVIDER === "cloudflare-catalog") {
    return new CloudflareCatalogImageProvider({
      accountId: ENV.CLOUDFLARE_ACCOUNT_ID!,
      apiToken: ENV.CLOUDFLARE_API_TOKEN!,
      model: ENV.CLOUDFLARE_CATALOG_MODEL,
      gatewayId: ENV.CLOUDFLARE_AI_GATEWAY_ID,
      resultHosts: ENV.CLOUDFLARE_RESULT_HOSTS,
      inputImages: inputImageHost!,
    });
  }
  return new GeminiImageProvider({
    // O env.ts garante os dois quando o provider é gemini.
    apiKey: ENV.GEMINI_API_KEY!,
    model: ENV.GEMINI_IMAGE_MODEL!,
  });
}

/** Escolhe a implementação de storage conforme STORAGE_DRIVER. */
function buildStorage(): StorageProvider {
  if (ENV.STORAGE_DRIVER === "s3") {
    return new MinioStorageProvider({
      // O env.ts garante estes três quando o driver é s3.
      endpoint: ENV.S3_ENDPOINT!,
      region: ENV.S3_REGION,
      accessKey: ENV.S3_ACCESS_KEY!,
      secretKey: ENV.S3_SECRET_KEY!,
      bucket: ENV.S3_BUCKET,
      publicUrl: ENV.MEDIA_PUBLIC_URL,
      forcePathStyle: ENV.S3_FORCE_PATH_STYLE,
    });
  }
  return new LocalDiskStorageProvider({
    baseDir: ENV.STORAGE_LOCAL_DIR,
    publicUrl: ENV.MEDIA_PUBLIC_URL,
  });
}

/**
 * Monta o container. É async porque alguns componentes (repo, assets) precisam
 * de I/O no boot (conectar no banco, ler arquivos de referência).
 */
export async function buildContainer(): Promise<Container> {
  // Providers concretos (escolha das implementações).
  // Os modelos do catálogo baixam as imagens de entrada por URL (ver InputImageHost).
  const inputImageHost =
    ENV.IMAGE_PROVIDER === "cloudflare-catalog"
      ? new InputImageHost(ENV.PUBLIC_BASE_URL ?? ENV.MEDIA_PUBLIC_URL)
      : undefined;
  const imageProvider = buildImageProvider(inputImageHost);

  const storage = buildStorage();

  // Dados / domínio.
  const repo = await AvatarRepository.create(ENV.DATABASE_URL);
  const sanitizer = new PromptSanitizer();
  const promptBuilder = new PromptBuilder(sanitizer);
  const hasher = new AvatarHasher();

  // Assets de referência carregados do disco (não mais da CDN da Manus).
  const assets = await ReferenceAssets.load(
    path.join(__dirname, "..", "assets", "references")
  );

  // Serviço com todas as dependências injetadas.
  const avatarService = new AvatarService(
    imageProvider,
    storage,
    repo,
    promptBuilder,
    hasher,
    assets
  );

  // Serviço de composição de logo (reusa o mesmo storage).
  const logoCompositor = new LogoCompositor(
    storage,
    ENV.LOGO_ASSETS_BASE_URL ?? `${ENV.MEDIA_PUBLIC_URL.replace(/\/+$/, "")}/logos`
  );

  const limits: Limits = {
    burst: new RateLimiter(ENV.RATE_LIMIT_GENERATIONS_PER_WINDOW, ENV.RATE_LIMIT_WINDOW_MS),
    ipDaily: new RateLimiter(ENV.RATE_LIMIT_DAILY_PER_IP, DAY_MS),
    globalDaily: new RateLimiter(ENV.RATE_LIMIT_DAILY_GLOBAL, DAY_MS),
    composite: new RateLimiter(ENV.RATE_LIMIT_COMPOSITES_PER_WINDOW, ENV.RATE_LIMIT_WINDOW_MS),
  };
  // Limpeza periódica dos buckets expirados.
  setInterval(() => {
    for (const limiter of Object.values(limits)) limiter.sweep();
  }, ENV.RATE_LIMIT_WINDOW_MS).unref();

  return { avatarService, logoCompositor, limits, inputImageHost };
}