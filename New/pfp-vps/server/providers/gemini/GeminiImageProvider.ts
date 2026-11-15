/**
 * GeminiImageProvider — implementação concreta do ImageProvider usando a API
 * pública do Google Gemini DIRETAMENTE (sem o proxy "Forge" da Manus).
 *
 * Diferença crucial em relação ao código original:
 *   Antes: POST para `images.v1.ImageService/GenerateImage` no proxy da Manus,
 *          que só existe dentro da plataforma deles.
 *   Agora: POST para `generativelanguage.googleapis.com`, que é a API pública
 *          do Gemini. Funciona em qualquer VPS com uma GEMINI_API_KEY.
 *
 * Design:
 * - Recebe a config no construtor (injeção de dependência), então é fácil testar
 *   com uma chave/modelo fake.
 * - Só sabe falar com o Gemini. Não sabe nada sobre avatares, banco, storage.
 *   Responsabilidade única.
 */
import {
  ImageProviderError,
  type ImageProvider,
  type GenerateInput,
  type EditInput,
  type ImageResult,
  type ReferenceImage,
} from "../ImageProvider.js";

interface GeminiConfig {
  apiKey: string;
  model: string;
}

/** Formato das "parts" que a API do Gemini espera no corpo da requisição. */
type GeminiPart =
  | { text: string }
  | { inline_data: { mime_type: string; data: string } };

export class GeminiImageProvider implements ImageProvider {
  public readonly name = "gemini";

  // `private readonly` no parâmetro do construtor é açúcar do TS: cria e atribui
  // this.config automaticamente. Config injetada = testável e sem ler env aqui.
  constructor(private readonly config: GeminiConfig) {}

  /** Gera imagem nova. Prompt + referências viram "parts" na requisição. */
  async generate(input: GenerateInput): Promise<ImageResult> {
    const parts: GeminiPart[] = [{ text: input.prompt }];
    for (const ref of input.references ?? []) {
      parts.push(this.toInlinePart(ref));
    }
    return this.callGemini(parts);
  }

  /** Edita imagem: a fonte entra como referência inline junto do prompt. */
  async edit(input: EditInput): Promise<ImageResult> {
    const parts: GeminiPart[] = [
      { text: input.prompt },
      this.toInlinePart(input.source),
    ];
    return this.callGemini(parts);
  }

  /** Converte uma ReferenceImage (Buffer) no formato inline_data base64 do Gemini. */
  private toInlinePart(ref: ReferenceImage): GeminiPart {
    return {
      inline_data: {
        mime_type: ref.mimeType,
        data: ref.data.toString("base64"),
      },
    };
  }

  /**
   * O coração da integração: monta e envia a chamada HTTP para o Gemini,
   * trata erros e extrai os bytes da imagem da resposta.
   */
  private async callGemini(parts: GeminiPart[]): Promise<ImageResult> {
    // A chave vai no header, NÃO na URL. Colocar segredo em querystring é uma má
    // prática de SecOps: query strings vazam em logs de acesso, histórico, etc.
    const url =
      `https://generativelanguage.googleapis.com/v1beta/models/` +
      `${encodeURIComponent(this.config.model)}:generateContent`;

    let response: Response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": this.config.apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts }],
          // Pedimos explicitamente que a resposta possa conter imagem.
          generationConfig: { responseModalities: ["IMAGE"] },
        }),
        // Sem timeout, uma chamada pendurada segura a conexão do usuário para sempre.
        signal: AbortSignal.timeout(90_000),
      });
    } catch (err) {
      // Falha de rede ou timeout.
      throw new ImageProviderError("unavailable", `Gemini inacessível: ${String(err)}`);
    }

    if (!response.ok) {
      // Lemos o corpo do erro para dar contexto, mas NÃO incluímos a API key.
      const detail = await response.text().catch(() => "");
      const message =
        `Gemini respondeu ${response.status} ${response.statusText}` +
        (detail ? `: ${this.truncate(detail)}` : "");
      // 429 = cota/limite (inclui o nível gratuito sem cota de imagem); 5xx = instável.
      if (response.status === 429) throw new ImageProviderError("quota", message);
      if (response.status >= 500) throw new ImageProviderError("unavailable", message);
      throw new Error(message);
    }

    const body = (await response.json()) as unknown;
    const image = this.extractImage(body);
    if (!image) {
      throw new Error(
        "Resposta do Gemini não continha imagem (verifique o modelo em GEMINI_IMAGE_MODEL)."
      );
    }
    return image;
  }

  /**
   * Percorre a resposta do Gemini e devolve a imagem FINAL.
   *
   * Os modelos de imagem com "thinking" (família Gemini 3) podem devolver
   * imagens intermediárias de rascunho antes da final, marcadas com
   * `thought: true`. Pegar a primeira imagem da resposta — como o código fazia —
   * poderia salvar um rascunho. Por isso ignoramos as partes de pensamento e
   * ficamos com a ÚLTIMA imagem. Se só houver imagens marcadas como pensamento,
   * usamos a última delas em vez de falhar.
   */
  private extractImage(body: unknown): ImageResult | null {
    // Navegação segura sem assumir que os campos existem.
    const candidates = (body as any)?.candidates;
    if (!Array.isArray(candidates)) return null;

    let finalImage: ImageResult | null = null;
    let lastThoughtImage: ImageResult | null = null;

    for (const candidate of candidates) {
      const parts = candidate?.content?.parts;
      if (!Array.isArray(parts)) continue;
      for (const part of parts) {
        // A API usa camelCase (inlineData) na resposta.
        const inline = part?.inlineData ?? part?.inline_data;
        if (!inline?.data) continue;
        const image: ImageResult = {
          data: Buffer.from(inline.data, "base64"),
          mimeType: inline.mimeType ?? inline.mime_type ?? "image/png",
        };
        if (part?.thought === true) lastThoughtImage = image;
        else finalImage = image;
      }
    }
    return finalImage ?? lastThoughtImage;
  }

  /** Evita despejar respostas de erro gigantes nos logs. */
  private truncate(text: string, max = 500): string {
    return text.length > max ? `${text.slice(0, max)}…` : text;
  }
}