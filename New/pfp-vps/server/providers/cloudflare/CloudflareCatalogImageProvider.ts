/**
 * CloudflareCatalogImageProvider — ImageProvider usando um modelo de TERCEIROS
 * do catálogo da Cloudflare (padrão: black-forest-labs/flux-3-image-klein),
 * pago com os créditos pré-pagos do AI Gateway ("Unified billing").
 *
 * Diferenças em relação ao CloudflareImageProvider (modelos @cf/, multipart):
 *   - endpoint universal POST /ai/run, com corpo JSON {model, input};
 *   - as imagens de ENTRADA precisam ser URLs HTTP(S): publicamos cada uma por
 *     poucos segundos no próprio site (InputImageHost) e tiramos do ar logo
 *     que a chamada termina;
 *   - a imagem de SAÍDA volta como um link temporário do fornecedor (ex.:
 *     https://delivery.us2.bfl.ai/...). Baixar uma URL que veio de fora é um
 *     risco de SSRF, então só aceitamos HTTPS, só nos domínios de
 *     CLOUDFLARE_RESULT_HOSTS, sem seguir redirecionamentos, com tempo e
 *     tamanho máximos, e o conteúdo precisa decodificar como imagem.
 *
 * Os nomes dos parâmetros (images, resolution) são os do FLUX 3 Image Klein.
 * Outro modelo do catálogo pode usar nomes diferentes: confira o exemplo cURL
 * na página do modelo antes de trocar CLOUDFLARE_CATALOG_MODEL.
 *
 * Ativado com IMAGE_PROVIDER=cloudflare-catalog.
 */
import sharp from "sharp";
import {
  ImageProviderError,
  type EditInput,
  type GenerateInput,
  type ImageProvider,
  type ImageResult,
  type ReferenceImage,
} from "../ImageProvider.js";

/** O que o provider precisa para publicar as imagens de entrada (ver InputImageHost). */
export interface InputImagePublisher {
  publish(png: Buffer): { url: string; release(): void };
}

export interface CloudflareCatalogConfig {
  /** ID da conta Cloudflare (32 caracteres hexadecimais). */
  accountId: string;
  /** API token com a permissão Account → Workers AI → Read. */
  apiToken: string;
  /** Modelo do catálogo no formato autor/modelo, ex.: black-forest-labs/flux-3-image-klein. */
  model: string;
  /**
   * Gateway cujos limites de gasto e créditos valem para estas chamadas.
   * Sem ele, a Cloudflare usa o gateway "default".
   */
  gatewayId?: string;
  /** Domínios dos quais aceitamos baixar o resultado (e seus subdomínios). */
  resultHosts: readonly string[];
  inputImages: InputImagePublisher;
}

const OUTPUT_SIZE = 1024;
/** Referências maiores não melhoram o resultado e deixam o download mais lento. */
const MAX_INPUT_SIDE = 1024;
const MAX_INPUT_IMAGES = 4;
const MAX_RESULT_BYTES = 20 * 1024 * 1024;
/** Mesma política do CloudflareImageProvider: duas novas tentativas em 5xx. */
const RETRY_DELAYS_MS = [1_000, 3_000];

/** 7000/7003: pedido recusado antes de o modelo rodar — repetir não adianta. */
const INVALID_REQUEST = /"code"\s*:\s*700[03]/;
/** Filtro de conteúdo do fornecedor (código 2017 da Cloudflare). */
const MODERATION = /"code"\s*:\s*2017|content moderation/i;
/** Cota, limite de taxa ou créditos insuficientes. */
const QUOTA_BODY = /"code"\s*:\s*4006|daily free allocation|insufficient (credits?|funds|balance)/i;

const ACCOUNT_ID = /^[a-f0-9]{32}$/;
const MODEL = /^[a-z0-9-]+\/[a-z0-9.-]+$/;
const GATEWAY_ID = /^[a-z0-9_]+(?:-[a-z0-9_]+)*$/;
const HOST = /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class CloudflareCatalogImageProvider implements ImageProvider {
  public readonly name = "cloudflare-catalog";

  constructor(private readonly config: CloudflareCatalogConfig) {
    if (!ACCOUNT_ID.test(config.accountId)) {
      throw new Error("CLOUDFLARE_ACCOUNT_ID inválido (esperado: 32 caracteres hexadecimais)");
    }
    if (!MODEL.test(config.model)) {
      throw new Error("CLOUDFLARE_CATALOG_MODEL inválido (esperado: autor/modelo)");
    }
    if (config.gatewayId !== undefined && (!GATEWAY_ID.test(config.gatewayId) || config.gatewayId.length > 64)) {
      throw new Error("CLOUDFLARE_AI_GATEWAY_ID inválido (minúsculas, números, _ e -; até 64)");
    }
    if (config.resultHosts.length === 0 || !config.resultHosts.every((h) => HOST.test(h))) {
      throw new Error("CLOUDFLARE_RESULT_HOSTS inválido (ex.: bfl.ai)");
    }
  }

  async generate(input: GenerateInput): Promise<ImageResult> {
    const refs = input.references ?? [];
    // Neste endpoint as imagens são numeradas a partir de 1 ("Image 1").
    const prompt = refs.length
      ? `Use image 1 as the art style reference (line work, colors, shading). ${input.prompt}`
      : input.prompt;
    return this.run(prompt, refs);
  }

  async edit(input: EditInput): Promise<ImageResult> {
    const prompt =
      `Edit image 1. Keep the same character, framing and art style; change only what is asked. ` +
      input.prompt;
    return this.run(prompt, [input.source]);
  }

  private async run(prompt: string, images: ReferenceImage[]): Promise<ImageResult> {
    if (images.length > MAX_INPUT_IMAGES) {
      throw new Error(`No máximo ${MAX_INPUT_IMAGES} imagens de entrada`);
    }
    const published: { url: string; release(): void }[] = [];
    try {
      for (const image of images) {
        published.push(this.config.inputImages.publish(await shrinkForInput(image.data)));
      }
      const input: Record<string, unknown> = { prompt, resolution: "1k" };
      if (published.length) input.images = published.map((p) => p.url);

      const body = await this.send({ model: this.config.model, input });
      const raw = await this.resultImage(body);
      // Quadrado de 1024 em PNG: o formato que o resto do app espera. Decodificar
      // com o sharp também garante que o que baixamos é mesmo uma imagem.
      const png = await sharp(raw)
        .resize(OUTPUT_SIZE, OUTPUT_SIZE, { fit: "cover" })
        .png()
        .toBuffer();
      return { data: png, mimeType: "image/png" };
    } finally {
      // A chamada é síncrona: quando ela volta, o modelo já baixou as entradas.
      for (const p of published) p.release();
    }
  }

  private async send(payload: unknown): Promise<any> {
    const url = `https://api.cloudflare.com/client/v4/accounts/${this.config.accountId}/ai/run`;
    const headers: Record<string, string> = {
      // Token no header, nunca na URL (URLs vazam em logs).
      Authorization: `Bearer ${this.config.apiToken}`,
      "Content-Type": "application/json",
    };
    if (this.config.gatewayId) headers["cf-aig-gateway-id"] = this.config.gatewayId;
    const json = JSON.stringify(payload);

    for (let attempt = 0; ; attempt++) {
      let res: Response;
      try {
        res = await fetch(url, { method: "POST", headers, body: json, signal: AbortSignal.timeout(120_000) });
      } catch (err) {
        throw new ImageProviderError("unavailable", `Cloudflare /ai/run inacessível: ${String(err)}`);
      }
      const text = await res.text().catch(() => "");
      if (res.ok) {
        try {
          return JSON.parse(text);
        } catch {
          throw new Error(`Cloudflare /ai/run devolveu algo que não é JSON: ${text.slice(0, 200)}`);
        }
      }

      // O corpo vai só para o log do servidor; o cliente recebe uma mensagem própria.
      const detail = `Cloudflare /ai/run respondeu ${res.status}: ${text.slice(0, 500)}`;
      if (res.status === 429 || res.status === 402 || QUOTA_BODY.test(text)) {
        throw new ImageProviderError("quota", detail);
      }
      if (MODERATION.test(text)) throw new ImageProviderError("rejected", detail);
      if (res.status === 401 || res.status === 403) {
        throw new Error(
          `${detail} — confira se o token tem Account → Workers AI → Read e, se ele tiver ` +
            `filtro de IP, se o IP de saída da VPS (IPv4 e IPv6) está liberado`
        );
      }
      if (INVALID_REQUEST.test(text)) throw new Error(detail);
      if (res.status >= 500) {
        const delay = RETRY_DELAYS_MS[attempt];
        if (delay === undefined) throw new ImageProviderError("unavailable", detail);
        console.warn(`[cloudflare-catalog] ${detail} — nova tentativa em ${delay} ms`);
        await sleep(delay);
        continue;
      }
      throw new Error(detail);
    }
  }

  /** Extrai a imagem da resposta: link do fornecedor (o normal) ou base64. */
  private async resultImage(body: any): Promise<Buffer> {
    if (body?.success === false) {
      throw new Error(`Cloudflare /ai/run falhou: ${JSON.stringify(body.errors ?? body).slice(0, 300)}`);
    }
    const state: unknown = body?.result?.state;
    if (typeof state === "string" && state !== "Completed") {
      throw new ImageProviderError("unavailable", `Execução terminou com estado "${state}"`);
    }
    const image: unknown = body?.result?.result?.image ?? body?.result?.image;
    if (typeof image !== "string" || image.length === 0) {
      throw new Error(`Resposta sem imagem: ${JSON.stringify(body).slice(0, 300)}`);
    }
    if (/^https?:/i.test(image)) return this.download(image);
    const b64 = image.replace(/^data:image\/[a-z+.-]+;base64,/i, "");
    return Buffer.from(b64, "base64");
  }

  /** Baixa o resultado com as travas contra SSRF descritas no topo do arquivo. */
  private async download(raw: string): Promise<Buffer> {
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      throw new Error("URL de resultado inválida");
    }
    const host = url.hostname.toLowerCase();
    const allowed = this.config.resultHosts.some((h) => host === h || host.endsWith(`.${h}`));
    if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443") || !allowed) {
      // Não logamos a URL inteira: ela pode trazer assinatura de acesso.
      throw new Error(`URL de resultado recusada (host ${host}); ajuste CLOUDFLARE_RESULT_HOSTS se o modelo mudou`);
    }

    let res: Response;
    try {
      res = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(30_000) });
    } catch (err) {
      throw new ImageProviderError("unavailable", `Falha ao baixar o resultado de ${host}: ${String(err)}`);
    }
    if (!res.ok) {
      throw new ImageProviderError("unavailable", `Download do resultado em ${host} respondeu ${res.status}`);
    }
    const type = res.headers.get("content-type") ?? "";
    if (!type.startsWith("image/")) {
      throw new Error(`Resultado em ${host} não é imagem (content-type "${type}")`);
    }
    const declared = Number(res.headers.get("content-length") ?? 0);
    if (declared > MAX_RESULT_BYTES) throw new Error(`Resultado grande demais (${declared} bytes)`);

    // Lê com limite, mesmo que o content-length minta ou não exista.
    const chunks: Uint8Array[] = [];
    let total = 0;
    const reader = res.body?.getReader();
    if (!reader) throw new Error("Download do resultado sem corpo");
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_RESULT_BYTES) {
        await reader.cancel();
        throw new Error(`Resultado passou de ${MAX_RESULT_BYTES} bytes`);
      }
      chunks.push(value);
    }
    return Buffer.concat(chunks);
  }
}

async function shrinkForInput(data: Buffer): Promise<Buffer> {
  return sharp(data)
    .resize(MAX_INPUT_SIDE, MAX_INPUT_SIDE, { fit: "inside", withoutEnlargement: true })
    .png()
    .toBuffer();
}