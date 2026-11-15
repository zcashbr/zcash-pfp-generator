/**
 * ImageRefs — traduz entre o que o banco guarda e a URL que o navegador usa.
 *
 * O banco guarda só a CHAVE da imagem no storage (ex.: "generated/1699-ab.png"),
 * nunca o domínio. A URL pública é montada na hora de responder, com o
 * MEDIA_PUBLIC_URL atual. Assim, trocar de domínio é só mudar o .env: nenhum
 * registro precisa ser reescrito.
 *
 * Registros antigos guardavam a URL completa (ex.: "https://pfp.zcashbr.com/
 * media/generated/x.png"). Eles continuam funcionando: qualquer URL cujo
 * caminho seja /media/<chave> é lida como aquela chave, seja qual for o domínio.
 * Esses valores vêm sempre do NOSSO banco, nunca do cliente.
 *
 * URLs de fora (ex.: avatares hospedados na CDN da Manus) seguem como estão.
 */
import { isSafeKey, type StorageProvider } from "../providers/StorageProvider.js";

/** Tem esquema ("https:", "http:"...)? Chaves nunca têm ":". */
const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:/i;

export class ImageRefs {
  constructor(private readonly storage: StorageProvider) {}

  /**
   * Chave do storage para um valor salvo no banco, ou null se a imagem estiver
   * fora do nosso storage (URL externa).
   */
  toKey(stored: string): string | null {
    if (!HAS_SCHEME.test(stored)) return isSafeKey(stored) ? stored : null;

    // URL do domínio atual (ou da base pública do S3, no driver s3).
    const current = this.storage.keyFromPublicUrl(stored);
    if (current) return current;

    // URL antiga de outro domínio deste serviço: .../media/<chave>.
    let url: URL;
    try {
      url = new URL(stored);
    } catch {
      return null;
    }
    const match = url.pathname.match(/^\/media\/(.+)$/);
    if (!match) return null;
    let key: string;
    try {
      key = decodeURIComponent(match[1]);
    } catch {
      return null;
    }
    return isSafeKey(key) ? key : null;
  }

  /** URL pública atual para um valor salvo no banco. */
  toPublicUrl(stored: string): string {
    const key = this.toKey(stored);
    return key ? this.storage.publicUrl(key) : stored;
  }
}
