/**
 * StorageProvider — contrato de armazenamento de objetos (imagens geradas).
 *
 * Mesma filosofia do ImageProvider: o serviço de avatar só sabe "guardar bytes
 * e receber uma URL pública de volta". Se hoje é disco local e amanhã for S3/R2,
 * só troca a implementação — nenhuma regra de negócio muda.
 */
export interface StoredObject {
  /** Chave (caminho) do objeto dentro do storage, ex: "generated/1699999999.png". */
  key: string;
  /** URL pública pela qual o navegador acessa o arquivo. */
  url: string;
}

export interface StoredBytes {
  data: Buffer;
  contentType: string;
}

/** Tamanho máximo aceito ao LER um objeto de volta (proteção de memória). */
export const MAX_OBJECT_BYTES = 20 * 1024 * 1024;

/**
 * Formato de chave aceito: segmentos [A-Za-z0-9._-] separados por "/".
 * Sem "..", sem barra inicial, sem barra invertida — nada que escape do storage.
 */
const SAFE_KEY = /^[A-Za-z0-9_-][A-Za-z0-9._-]*(\/[A-Za-z0-9_-][A-Za-z0-9._-]*)*$/;

export function isSafeKey(key: string): boolean {
  return key.length <= 256 && SAFE_KEY.test(key) && !key.includes("..");
}

/**
 * Converte uma URL pública em chave do storage — ou null se a URL NÃO for nossa.
 *
 * É a peça central da correção de SSRF: o backend nunca mais faz fetch() de uma
 * URL que veio do cliente. Ele só aceita URLs que começam exatamente com a base
 * pública configurada e lê os bytes direto do storage pela chave.
 */
export function keyFromPublicUrl(publicBaseUrl: string, url: string): string | null {
  const base = `${publicBaseUrl.replace(/\/+$/, "")}/`;
  if (!url.startsWith(base)) return null;
  const rest = url.slice(base.length).split(/[?#]/)[0];
  let key: string;
  try {
    key = decodeURIComponent(rest);
  } catch {
    return null;
  }
  return isSafeKey(key) ? key : null;
}

export interface StorageProvider {
  /**
   * Salva bytes sob uma chave e devolve a URL pública.
   * @param key         caminho/chave dentro do storage
   * @param data        conteúdo binário
   * @param contentType MIME type (ex: "image/png")
   */
  put(key: string, data: Buffer, contentType: string): Promise<StoredObject>;

  /** Lê um objeto pela chave (leitura interna, sem passar por HTTP público). */
  get(key: string): Promise<StoredBytes>;

  /** Chave correspondente a uma URL pública deste storage, ou null se for de fora. */
  keyFromPublicUrl(url: string): string | null;

  /** URL pública atual de uma chave (monta com a base configurada hoje). */
  publicUrl(key: string): string;
}