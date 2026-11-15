/**
 * InputImageHost — publica, por poucos segundos, as imagens de ENTRADA que um
 * modelo de terceiros precisa baixar (referência de estilo, avatar a editar).
 *
 * Por que existe: os modelos do catálogo da Cloudflare (ex.: FLUX 3 Image
 * Klein, da Black Forest Labs) só aceitam imagens de entrada como URL HTTP(S)
 * — base64 é recusado com "Validation error at images[0]: Must be an HTTP(S)
 * URL". As referências de estilo são arquivos privados do servidor e não
 * devem virar links permanentes.
 *
 * Como protege:
 *   - cada imagem ganha um id aleatório de 128 bits (impossível de adivinhar);
 *   - o link vale só enquanto a chamada ao modelo dura: o provider chama
 *     release() ao terminar, e um TTL curto cobre falhas no meio do caminho;
 *   - fica só na memória do processo (nada vai para o disco ou para o banco);
 *   - no máximo MAX_ENTRIES ao mesmo tempo, com tamanho máximo por imagem;
 *   - a rota não recebe caminho nem chave do storage: só "<id>.png", validado
 *     por regex, então não há como pedir outro arquivo (path traversal).
 */
import { randomBytes } from "node:crypto";
import type { RequestHandler } from "express";

/** Rede de segurança caso o provider não chame release() (ex.: processo travou). */
const TTL_MS = 5 * 60_000;
const MAX_ENTRIES = 32;
const MAX_BYTES = 5 * 1024 * 1024;
const FILE = /^([a-f0-9]{32})\.png$/;

/** Caminho público da rota (o Caddy já encaminha /api/* para o app). */
export const INPUT_IMAGE_ROUTE = "/api/input/:file";

export interface PublishedImage {
  url: string;
  /** Tira a imagem do ar. Chame assim que o modelo terminar. */
  release(): void;
}

export class InputImageHost {
  private readonly entries = new Map<string, { data: Buffer; expires: number }>();
  private readonly origin: string;

  /** @param publicBaseUrl origem pública do site, ex.: https://pfp.exemplo.com */
  constructor(publicBaseUrl: string) {
    this.origin = new URL(publicBaseUrl).origin;
    setInterval(() => this.sweep(), 60_000).unref();
  }

  publish(png: Buffer): PublishedImage {
    if (png.length > MAX_BYTES) {
      throw new Error(`Imagem de entrada grande demais (${png.length} bytes)`);
    }
    this.sweep();
    // Cheio: descarta a mais antiga (o Map preserva a ordem de inserção).
    while (this.entries.size >= MAX_ENTRIES) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
    const id = randomBytes(16).toString("hex");
    this.entries.set(id, { data: png, expires: Date.now() + TTL_MS });
    return {
      url: `${this.origin}/api/input/${id}.png`,
      release: () => {
        this.entries.delete(id);
      },
    };
  }

  private sweep(): void {
    const now = Date.now();
    for (const [id, entry] of this.entries) {
      if (entry.expires <= now) this.entries.delete(id);
    }
  }

  /** Handler GET da rota INPUT_IMAGE_ROUTE (o Express responde HEAD com ele também). */
  readonly handler: RequestHandler = (req, res) => {
    res.set({
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "X-Robots-Tag": "noindex",
    });
    const match = FILE.exec(String(req.params.file ?? ""));
    const entry = match ? this.entries.get(match[1]) : undefined;
    if (!entry || entry.expires <= Date.now()) {
      res.status(404).end();
      return;
    }
    res.type("image/png").send(entry.data);
  };
}
