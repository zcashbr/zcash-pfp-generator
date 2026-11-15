/**
 * MinioStorageProvider — implementação do StorageProvider usando o AWS SDK v3
 * apontado para um endpoint S3-compatível (S3, R2, MinIO...).
 *
 * Substitui o `storage.ts` original, que subia via proxy "Forge" da Manus.
 * No deploy padrão da VPS usamos o LocalDiskStorageProvider; este provider é
 * ativado com STORAGE_DRIVER=s3 (só muda o endpoint e as credenciais).
 */
import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import {
  MAX_OBJECT_BYTES,
  isSafeKey,
  keyFromPublicUrl,
  type StorageProvider,
  type StoredBytes,
  type StoredObject,
} from "../StorageProvider.js";

export interface MinioConfig {
  endpoint: string;
  region: string;
  accessKey: string;
  secretKey: string;
  bucket: string;
  /** Base pública dos arquivos (domínio/CDN na frente do bucket). */
  publicUrl: string;
  /** MinIO exige path-style (http://host/bucket/key). */
  forcePathStyle: boolean;
}

export class MinioStorageProvider implements StorageProvider {
  private readonly client: S3Client;

  constructor(private readonly config: MinioConfig) {
    // Configuramos o cliente S3 uma vez e reusamos. Credenciais vêm da config
    // injetada (que por sua vez vem do ENV validado), nunca hardcoded.
    this.client = new S3Client({
      endpoint: config.endpoint,
      region: config.region,
      forcePathStyle: config.forcePathStyle,
      credentials: {
        accessKeyId: config.accessKey,
        secretAccessKey: config.secretKey,
      },
    });
  }

  async put(key: string, data: Buffer, contentType: string): Promise<StoredObject> {
    const normalizedKey = this.normalizeKey(key);

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.config.bucket,
        Key: normalizedKey,
        Body: data,
        ContentType: contentType,
      })
    );

    return {
      key: normalizedKey,
      url: this.publicUrlFor(normalizedKey),
    };
  }

  async get(key: string): Promise<StoredBytes> {
    const normalizedKey = this.normalizeKey(key);
    const res = await this.client.send(
      new GetObjectCommand({ Bucket: this.config.bucket, Key: normalizedKey })
    );
    if (!res.Body || (res.ContentLength ?? 0) > MAX_OBJECT_BYTES) {
      throw new Error(`Objeto inválido ou grande demais: ${normalizedKey}`);
    }
    return {
      data: Buffer.from(await res.Body.transformToByteArray()),
      contentType: res.ContentType ?? "application/octet-stream",
    };
  }

  keyFromPublicUrl(url: string): string | null {
    return keyFromPublicUrl(this.config.publicUrl, url);
  }

  publicUrl(key: string): string {
    return this.publicUrlFor(key);
  }

  /** Remove barras iniciais e recusa chaves fora do formato seguro. */
  private normalizeKey(key: string): string {
    const normalized = key.replace(/^\/+/, "");
    if (!isSafeKey(normalized)) throw new Error(`Chave de storage inválida: ${key}`);
    return normalized;
  }

  /** Monta a URL pública final juntando a base pública + a chave. */
  private publicUrlFor(key: string): string {
    const base = this.config.publicUrl.replace(/\/+$/, "");
    return `${base}/${key}`;
  }
}