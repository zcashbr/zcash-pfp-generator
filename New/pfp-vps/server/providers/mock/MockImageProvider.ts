/**
 * MockImageProvider — ImageProvider falso, para testar o serviço SEM custo.
 *
 * Não chama nenhuma API: desenha a imagem localmente com o sharp. Serve para
 * validar o caminho inteiro (rate limit, storage, banco, galeria, aplicar logo,
 * editar, desfazer, CSP, proxy) antes de pagar pela primeira imagem de verdade.
 *
 * - generate(): fundo e "rosto" com cores derivadas do prompt (prompts
 *   diferentes → imagens diferentes; o mesmo prompt → a mesma imagem).
 * - edit(): devolve a imagem-fonte com uma faixa colorida por cima, para ficar
 *   visível na tela que a edição aconteceu (e o desfazer volta à anterior).
 *
 * Não desenha texto de propósito: renderizar texto depende de fontes
 * instaladas, e a imagem do container não tem nenhuma.
 *
 * Ativado com IMAGE_PROVIDER=mock. NÃO use em produção: o serviço funciona,
 * mas entrega imagens falsas aos usuários (o boot avisa no log).
 */
import crypto from "node:crypto";
import sharp from "sharp";
import type { EditInput, GenerateInput, ImageProvider, ImageResult } from "../ImageProvider.js";

const SIZE = 1024;

/** Três cores determinísticas a partir de um texto. */
function palette(text: string): [string, string, string] {
  const h = crypto.createHash("sha256").update(text).digest();
  const hex = (i: number) => `#${h.subarray(i, i + 3).toString("hex")}`;
  return [hex(0), hex(3), hex(6)];
}

/** Simula a latência de uma API real (a interface tem estado de "gerando..."). */
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class MockImageProvider implements ImageProvider {
  readonly name = "mock";

  async generate(input: GenerateInput): Promise<ImageResult> {
    await delay(800);
    const [bg, face, accent] = palette(input.prompt);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}">
      <rect width="100%" height="100%" fill="${bg}"/>
      <circle cx="512" cy="430" r="220" fill="${face}"/>
      <rect x="252" y="680" width="520" height="344" rx="160" fill="${accent}"/>
      <circle cx="440" cy="410" r="26" fill="#111"/>
      <circle cx="584" cy="410" r="26" fill="#111"/>
    </svg>`;
    return { data: await sharp(Buffer.from(svg)).png().toBuffer(), mimeType: "image/png" };
  }

  async edit(input: EditInput): Promise<ImageResult> {
    await delay(800);
    const [stripe] = palette(`edit:${input.prompt}`);
    const base = sharp(input.source.data).resize(SIZE, SIZE, { fit: "cover" });
    const overlay = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}">
        <polygon points="0,${SIZE - 260} ${SIZE},${SIZE - 520} ${SIZE},${SIZE - 380} 0,${SIZE - 120}"
                 fill="${stripe}" fill-opacity="0.85"/>
      </svg>`
    );
    const data = await base.composite([{ input: overlay }]).png().toBuffer();
    return { data, mimeType: "image/png" };
  }
}
