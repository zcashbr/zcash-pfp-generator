/**
 * LocalDiskStorageProvider — StorageProvider que grava num diretório local.
 *
 * Por que existe: a edição community do MinIO deixou de receber imagens Docker
 * e correções de segurança (repositório arquivado em 2026). Para UMA VPS, um
 * diretório servido pelo reverse proxy faz o mesmo trabalho com muito menos
 * superfície de ataque: nenhum serviço extra, nenhuma credencial, nenhuma porta.
 *
 * O MinioStorageProvider continua no projeto (STORAGE_DRIVER=s3) para quando
 * você quiser apontar para S3/R2 de verdade.
 */
import { mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import crypto from "node:crypto";
import path from "node:path";
import {
  MAX_OBJECT_BYTES,
  isSafeKey,
  keyFromPublicUrl,
  type StorageProvider,
  type StoredBytes,
  type StoredObject,
} from "../StorageProvider.js";

export interface LocalDiskConfig {
  /** Diretório raiz onde os arquivos são gravados (ex: /data/media). */
  baseDir: string;
  /** Base pública servida pelo proxy (ex: https://pfp.exemplo.com/media). */
  publicUrl: string;
}

const CONTENT_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

export class LocalDiskStorageProvider implements StorageProvider {
  private readonly baseDir: string;

  constructor(private readonly config: LocalDiskConfig) {
    this.baseDir = path.resolve(config.baseDir);
  }

  async put(key: string, data: Buffer, _contentType: string): Promise<StoredObject> {
    const file = this.pathFor(key);
    await mkdir(path.dirname(file), { recursive: true });
    // Grava num temporário e renomeia: o proxy nunca serve um arquivo pela metade.
    const tmp = `${file}.${crypto.randomBytes(6).toString("hex")}.tmp`;
    await writeFile(tmp, data, { mode: 0o644 });
    await rename(tmp, file);
    return { key, url: this.publicUrl(key) };
  }

  async get(key: string): Promise<StoredBytes> {
    const file = this.pathFor(key);
    const info = await stat(file);
    if (!info.isFile() || info.size > MAX_OBJECT_BYTES) {
      throw new Error(`Objeto inválido ou grande demais: ${key}`);
    }
    const ext = path.extname(file).toLowerCase();
    return {
      data: await readFile(file),
      contentType: CONTENT_TYPES[ext] ?? "application/octet-stream",
    };
  }

  keyFromPublicUrl(url: string): string | null {
    return keyFromPublicUrl(this.config.publicUrl, url);
  }

  publicUrl(key: string): string {
    return `${this.config.publicUrl.replace(/\/+$/, "")}/${key}`;
  }

  /** Resolve a chave para um caminho DENTRO de baseDir (defesa contra path traversal). */
  private pathFor(key: string): string {
    if (!isSafeKey(key)) throw new Error(`Chave de storage inválida: ${key}`);
    const file = path.resolve(this.baseDir, key);
    if (!file.startsWith(this.baseDir + path.sep)) {
      throw new Error(`Chave de storage fora do diretório base: ${key}`);
    }
    return file;
  }
}