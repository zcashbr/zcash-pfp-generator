/**
 * CloudflareImageProvider — ImageProvider usando o Cloudflare Workers AI.
 *
 * Modelo padrão: FLUX.2 [klein] 9B (Black Forest Labs), que gera e edita com
 * até 4 imagens de referência. Vantagens para este projeto:
 *   - cota gratuita diária (10.000 "neurons"), suficiente para testar;
 *   - sem pré-pagamento mínimo;
 *   - API síncrona: a imagem volta na própria resposta. Não há URL de
 *     resultado para consultar depois — logo, nenhuma URL vinda de terceiros
 *     para o servidor buscar (sem risco de SSRF).
 *
 * Ativado com IMAGE_PROVIDER=cloudflare.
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

export interface CloudflareConfig {
  /** ID da conta Cloudflare (32 caracteres hexadecimais). */
  accountId: string;
  /** API token com permissão APENAS de Workers AI. */
  apiToken: string;
  /** Modelo, ex: "@cf/black-forest-labs/flux-2-klein-9b". */
  model: string;
  /**
   * Id do AI Gateway (opcional). Com ele, as chamadas passam pelo gateway, que
   * aplica limite de requisições e de gasto e, com "Unified billing", desconta
   * dos créditos pré-pagos — um teto de gasto que vale mesmo se o token vazar.
   */
  gatewayId?: string;
}

const OUTPUT_SIZE = 1024;
/** A documentação exige imagens de entrada menores que 512×512. */
const MAX_INPUT_SIDE = 496;
/** O modelo aceita no máximo 4 imagens de entrada (input_image_0..3). */
const MAX_INPUT_IMAGES = 4;
/**
 * Esperas entre as novas tentativas quando a Cloudflare responde 5xx (ex.: o
 * erro 3043 "AiError: Internal server error", que é intermitente). Duas novas
 * tentativas no máximo; timeouts não são repetidos, para não segurar o
 * usuário por minutos.
 */
const RETRY_DELAYS_MS = [1_000, 3_000];
/**
 * Código 7000 ("Invalid request body"): o pedido foi recusado antes de o modelo
 * rodar. Vem com status 500, mas NÃO é instabilidade — repetir não adianta.
 * Caso conhecido: modelos FLUX.2 (multipart) com o cabeçalho cf-aig-gateway-id,
 * que a Cloudflare ainda não aceita (ver .env.example, CLOUDFLARE_AI_GATEWAY_ID).
 */
const INVALID_BODY = /"code"\s*:\s*7000/;
/** Cota gratuita diária esgotada (código 4006 da Cloudflare) ou limite de taxa. */
const QUOTA_BODY = /"code"\s*:\s*4006|daily free allocation/i;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Os dois valores entram no caminho da URL. Validamos o formato para que
 * nenhuma configuração consiga apontar a requisição para outro endpoint.
 */
const ACCOUNT_ID = /^[a-f0-9]{32}$/;
const MODEL = /^@cf\/[a-z0-9-]+\/[a-z0-9.-]+$/;
/** Formato de id de gateway aceito pela Cloudflare (vai num cabeçalho HTTP). */
const GATEWAY_ID = /^[a-z0-9_]+(?:-[a-z0-9_]+)*$/;

export class CloudflareImageProvider implements ImageProvider {
  public readonly name = "cloudflare";

  constructor(private readonly config: CloudflareConfig) {
    if (!ACCOUNT_ID.test(config.accountId)) {
      throw new Error("CLOUDFLARE_ACCOUNT_ID inválido (esperado: 32 caracteres hexadecimais)");
    }
    if (!MODEL.test(config.model)) {
      throw new Error("CLOUDFLARE_IMAGE_MODEL inválido (esperado: @cf/<autor>/<modelo>)");
    }
    if (config.gatewayId !== undefined && (!GATEWAY_ID.test(config.gatewayId) || config.gatewayId.length > 64)) {
      throw new Error("CLOUDFLARE_AI_GATEWAY_ID inválido (minúsculas, números, _ e -; até 64)");
    }
  }

  async generate(input: GenerateInput): Promise<ImageResult> {
    const refs = input.references ?? [];
    // O FLUX não sabe sozinho o papel de cada imagem: dizemos pelo índice.
    const prompt = refs.length
      ? `Use image 0 as the art style reference (line work, colors, shading). ${input.prompt}`
      : input.prompt;
    return this.run(prompt, refs);
  }

  async edit(input: EditInput): Promise<ImageResult> {
    const prompt =
      `Edit image 0. Keep the same character, framing and art style; change only what is asked. ` +
      input.prompt;
    return this.run(prompt, [input.source]);
  }

  private async run(prompt: string, images: ReferenceImage[]): Promise<ImageResult> {
    if (images.length > MAX_INPUT_IMAGES) {
      throw new Error(`O modelo aceita no máximo ${MAX_INPUT_IMAGES} imagens de entrada`);
    }

    const form = new FormData();
    form.append("prompt", prompt);
    form.append("width", String(OUTPUT_SIZE));
    form.append("height", String(OUTPUT_SIZE));
    for (const [i, image] of images.entries()) {
      const small = await shrinkForInput(image.data);
      form.append(`input_image_${i}`, new Blob([new Uint8Array(small)], { type: "image/png" }), `image_${i}.png`);
    }

    const url =
      `https://api.cloudflare.com/client/v4/accounts/${this.config.accountId}` +
      `/ai/run/${this.config.model}`;

    const res = await this.send(url, form);
    const raw = await this.extractImage(res);
    // Normalizamos para PNG: o storage grava .png, e decodificar com o sharp
    // garante que o que veio é mesmo uma imagem antes de publicarmos.
    const png = await sharp(raw).png().toBuffer();
    return { data: png, mimeType: "image/png" };
  }

  /**
   * Envia o pedido, repetindo em caso de 5xx, e classifica as falhas.
   * O FormData pode ser reenviado: o fetch o serializa de novo a cada chamada.
   */
  private async send(url: string, form: FormData): Promise<Response> {
    for (let attempt = 0; ; attempt++) {
      let res: Response;
      try {
        res = await fetch(url, {
          method: "POST",
          headers: this.headers(),
          body: form,
          signal: AbortSignal.timeout(90_000),
        });
      } catch (err) {
        // Falha de rede ou timeout.
        throw new ImageProviderError("unavailable", `Cloudflare Workers AI inacessível: ${String(err)}`);
      }
      if (res.ok) return res;

      // O corpo vai só para o log do servidor; o cliente recebe uma mensagem própria.
      const body = await res.text().catch(() => "");
      const detail = `Cloudflare Workers AI respondeu ${res.status}: ${body.slice(0, 500)}`;

      // 429: limite do Workers AI ou do AI Gateway (requisições/gasto).
      // 402: créditos pré-pagos do gateway esgotados.
      if (res.status === 429 || res.status === 402 || QUOTA_BODY.test(body)) {
        throw new ImageProviderError("quota", detail);
      }
      if (INVALID_BODY.test(body)) {
        const hint = this.config.gatewayId
          ? " — o AI Gateway não aceita modelos FLUX.2 (multipart); deixe CLOUDFLARE_AI_GATEWAY_ID vazio"
          : "";
        throw new Error(detail + hint);
      }
      if (res.status >= 500) {
        const delay = RETRY_DELAYS_MS[attempt];
        if (delay === undefined) throw new ImageProviderError("unavailable", detail);
        console.warn(`[cloudflare] ${detail} — nova tentativa em ${delay} ms`);
        await sleep(delay);
        continue;
      }
      // 4xx restantes: pedido inválido do nosso lado → erro interno.
      throw new Error(detail);
    }
  }

  private headers(): Record<string, string> {
    // Token no header, nunca na URL (URLs vazam em logs).
    const headers: Record<string, string> = { Authorization: `Bearer ${this.config.apiToken}` };
    if (this.config.gatewayId) headers["cf-aig-gateway-id"] = this.config.gatewayId;
    return headers;
  }

  /** A API devolve JSON com a imagem em base64 (`result.image`); aceitamos também binário. */
  private async extractImage(res: Response): Promise<Buffer> {
    const type = res.headers.get("content-type") ?? "";
    if (type.startsWith("image/")) {
      return Buffer.from(await res.arrayBuffer());
    }
    const body = (await res.json()) as any;
    const b64: unknown = body?.result?.image ?? body?.image;
    if (typeof b64 !== "string" || b64.length === 0) {
      const errors = JSON.stringify(body?.errors ?? body).slice(0, 300);
      throw new Error(`Resposta do Cloudflare sem imagem: ${errors}`);
    }
    return Buffer.from(b64, "base64");
  }
}

/** Reduz para caber no limite de entrada do modelo (e no custo por megapixel). */
async function shrinkForInput(data: Buffer): Promise<Buffer> {
  return sharp(data)
    .resize(MAX_INPUT_SIDE, MAX_INPUT_SIDE, { fit: "inside", withoutEnlargement: true })
    .png()
    .toBuffer();
}