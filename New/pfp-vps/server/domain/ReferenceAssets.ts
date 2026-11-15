/**
 * ReferenceAssets — fornece as imagens de referência de estilo.
 *
 * Problema no original: as ~10 imagens de referência masculinas e a do ZEPE
 * estavam hardcoded como URLs do `files.manuscdn.com`. Se a Manus tirar isso do
 * ar, a geração quebra. Para a VPS, essas imagens precisam morar COM você.
 *
 * Solução: colocamos os arquivos numa pasta local (server/assets/references) e
 * carregamos os bytes em memória no boot. O provider de imagem recebe Buffers,
 * não URLs — então nada depende mais de servidores de terceiros.
 *
 * Como popular a pasta: veja docs/README.md (seção "Assets de referência").
 */
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import type { ReferenceImage } from "../providers/ImageProvider.js";

export class ReferenceAssets {
  private styleRefs: ReferenceImage[] = [];
  private zepeRef: ReferenceImage | null = null;

  private constructor(private readonly baseDir: string) {}

  /**
   * Carrega os assets do disco uma vez, no boot.
   * - references/style/*.png  → referências gerais de estilo
   * - references/zepe.jpg|png  → a referência fixa do mascote ZEPE
   */
  static async load(baseDir: string): Promise<ReferenceAssets> {
    const instance = new ReferenceAssets(baseDir);
    await instance.loadStyleRefs();
    await instance.loadZepeRef();
    return instance;
  }

  /** Uma referência de estilo aleatória (usada para arquétipos humanos). */
  pickStyleReference(): ReferenceImage | undefined {
    if (this.styleRefs.length === 0) return undefined;
    const idx = Math.floor(Math.random() * this.styleRefs.length);
    return this.styleRefs[idx];
  }

  /** A referência fixa do ZEPE (mascote consistente). */
  getZepeReference(): ReferenceImage | null {
    return this.zepeRef;
  }

  private async loadStyleRefs(): Promise<void> {
    const dir = path.join(this.baseDir, "style");
    try {
      const files = await readdir(dir);
      this.styleRefs = await Promise.all(
        files
          .filter((f) => /\.(png|jpe?g)$/i.test(f))
          .map(async (f) => ({
            data: await readFile(path.join(dir, f)),
            mimeType: this.mimeFor(f),
          }))
      );
    } catch {
      // Sem pasta/arquivos → sem referências. A geração ainda funciona (só sem
      // a "âncora" de estilo). Avisamos no log para o operador saber.
      console.warn(
        `[ReferenceAssets] Nenhuma referência de estilo encontrada em ${dir}. ` +
          `A geração seguirá sem imagem de referência.`
      );
      this.styleRefs = [];
    }
  }

  private async loadZepeRef(): Promise<void> {
    for (const name of ["zepe.png", "zepe.jpg", "zepe.jpeg"]) {
      try {
        const data = await readFile(path.join(this.baseDir, name));
        this.zepeRef = { data, mimeType: this.mimeFor(name) };
        return;
      } catch {
        // tenta o próximo nome
      }
    }
    console.warn(
      `[ReferenceAssets] Referência do ZEPE não encontrada. O arquétipo "zepe" ` +
        `funcionará, mas sem consistência garantida do mascote.`
    );
  }

  private mimeFor(filename: string): string {
    return /\.png$/i.test(filename) ? "image/png" : "image/jpeg";
  }
}
