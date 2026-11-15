/**
 * LogoCompositor — compõe um logo (brandmark) sobre o peito do avatar usando sharp.
 *
 * Refatorado a partir do logoComposite.ts original:
 * - Virou classe com o StorageProvider injetado (em vez de importar storagePut).
 * - O catálogo de logos agora resolve URLs a partir de uma BASE configurável
 *   (LOGO_ASSETS_BASE_URL) em vez das URLs fixas do manuscdn.com. Assim os logos
 *   moram no SEU storage/CDN, não na Manus.
 * - A lógica de posicionamento com sharp (que já estava boa) foi preservada.
 *
 * Observação de robustez: mantivemos o cache de buffers de logo em memória para
 * não rebaixar o mesmo PNG a cada composição.
 */
import sharp from "sharp";
import crypto from "node:crypto";
import type { StorageProvider } from "../providers/StorageProvider.js";

export interface LogoEntry {
  id: string;
  label: string;
  group: string;
  /** Caminho relativo do PNG (dentro da base de assets de logo). */
  file: string;
}

/**
 * Catálogo de logos. Só o caminho relativo do arquivo; a URL completa é montada
 * com a base configurável.
 *
 * Os PNGs ficam versionados em `assets/logos/` (montado somente leitura em
 * /media/logos). Nomes de arquivo só com [a-z0-9-]: o storage e o Caddy recusam
 * espaços e outros caracteres, como defesa contra travessia de diretório.
 * Para adicionar um logo: coloque o PNG (fundo transparente) na pasta e
 * acrescente uma linha aqui. O seletor do frontend é montado a partir desta lista.
 */
const LOGO_CATALOG: LogoEntry[] = [
  { id: "brandmark-yellow", label: "Brandmark Yellow", group: "Brandmark", file: "brandmark-yellow.png" },
  { id: "brandmark-black", label: "Brandmark Black", group: "Brandmark", file: "brandmark-black.png" },
  { id: "brandmark-white", label: "Brandmark White", group: "Brandmark", file: "brandmark-white.png" },
  { id: "brandmark-gray", label: "Brandmark Gray", group: "Brandmark", file: "brandmark-gray.png" },
  { id: "brandmark-light-gray", label: "Brandmark Light Gray", group: "Brandmark", file: "brandmark-light-gray.png" },
  { id: "secondary-brandmark-yellow", label: "Secondary Brandmark Yellow", group: "Secondary Brandmark", file: "secondary-brandmark-yellow.png" },
  { id: "secondary-brandmark-black", label: "Secondary Brandmark Black", group: "Secondary Brandmark", file: "secondary-brandmark-black.png" },
  { id: "secondary-brandmark-white", label: "Secondary Brandmark White", group: "Secondary Brandmark", file: "secondary-brandmark-white.png" },
  { id: "secondary-brandmark-gray", label: "Secondary Brandmark Gray", group: "Secondary Brandmark", file: "secondary-brandmark-gray.png" },
  { id: "secondary-brandmark-light-gray", label: "Secondary Brandmark Light Gray", group: "Secondary Brandmark", file: "secondary-brandmark-light-gray.png" },
  { id: "primary-logo-black-yellow", label: "Primary Logo Black Yellow", group: "Primary Logo", file: "primary-logo-black-yellow.png" },
  { id: "primary-logo-white-yellow", label: "Primary Logo White Yellow", group: "Primary Logo", file: "primary-logo-white-yellow.png" },
  { id: "primary-logo-black", label: "Primary Logo Black", group: "Primary Logo", file: "primary-logo-black.png" },
  { id: "primary-logo-white", label: "Primary Logo White", group: "Primary Logo", file: "primary-logo-white.png" },
  { id: "primary-logo-gray", label: "Primary Logo Gray", group: "Primary Logo", file: "primary-logo-gray.png" },
  { id: "primary-logo-light-gray", label: "Primary Logo Light Gray", group: "Primary Logo", file: "primary-logo-light-gray.png" },
  { id: "secondary-logo-black-yellow", label: "Secondary Logo Black Yellow", group: "Secondary Logo", file: "secondary-logo-black-yellow.png" },
  { id: "secondary-logo-white-yellow", label: "Secondary Logo White Yellow", group: "Secondary Logo", file: "secondary-logo-white-yellow.png" },
  { id: "secondary-logo-black", label: "Secondary Logo Black", group: "Secondary Logo", file: "secondary-logo-black.png" },
  { id: "secondary-logo-white", label: "Secondary Logo White", group: "Secondary Logo", file: "secondary-logo-white.png" },
  { id: "secondary-logo-gray", label: "Secondary Logo Gray", group: "Secondary Logo", file: "secondary-logo-gray.png" },
  { id: "secondary-logo-light-gray", label: "Secondary Logo Light Gray", group: "Secondary Logo", file: "secondary-logo-light-gray.png" },
  // Comunidades e projetos do ecossistema (arquivos oficiais, ver assets/logos/SOURCES.md).
  { id: "zodl-black", label: "ZODL Black", group: "ZODL", file: "zodl-black.png" },
  { id: "zodl-white", label: "ZODL White", group: "ZODL", file: "zodl-white.png" },
  { id: "zodl-black-circle", label: "ZODL Black Circle", group: "ZODL", file: "zodl-black-circle.png" },
  { id: "zodl-white-circle", label: "ZODL White Circle", group: "ZODL", file: "zodl-white-circle.png" },
  { id: "zodl-vertical-black", label: "ZODL Vertical Black", group: "ZODL", file: "zodl-vertical-black.png" },
  { id: "zodl-vertical-white", label: "ZODL Vertical White", group: "ZODL", file: "zodl-vertical-white.png" },
  { id: "zechub-blue", label: "ZecHub Blue", group: "ZecHub", file: "zechub-blue.png" },
  { id: "zechub-white", label: "ZecHub White", group: "ZecHub", file: "zechub-white.png" },
  { id: "zingo", label: "Zingo", group: "Zingo", file: "zingo.png" },
  { id: "brave", label: "Brave", group: "Brave", file: "brave.png" },
  { id: "zcash-foundation", label: "Zcash Foundation", group: "Zcash Foundation", file: "zcash-foundation.png" },
  { id: "zkavclub-red", label: "ZK AV Club Red", group: "ZK AV Club", file: "zkavclub-red.png" },
  { id: "zkavclub-white", label: "ZK AV Club White", group: "ZK AV Club", file: "zkavclub-white.png" },
  { id: "zcash-brazil", label: "Zcash Brasil", group: "Zcash Brasil", file: "zcash-brazil.png" },
  { id: "vizor", label: "Vizor", group: "Vizor", file: "vizor.png" },
  { id: "vizor-horizontal", label: "Vizor Horizontal", group: "Vizor", file: "vizor-horizontal.png" },
];

/** Posição do badge relativa às dimensões da imagem (0-1). Preservado do original. */
const BADGE_CONFIG = {
  centerX: 0.66,
  centerY: 0.88,
  sizeRatio: 0.11,
  leftFacingX: 0.58,
  rightFacingX: 0.74,
};

export interface CompositeOptions {
  avatarUrl: string;
  logoId: string;
  faceDirection?: "left" | "center" | "right";
  offsetX?: number; // -50..50 (%)
  offsetY?: number; // -50..50 (%)
  scale?: number; // 50..200 (%)
}

export class LogoCompositor {
  private readonly catalogMap: Map<string, LogoEntry>;
  private readonly logoCache = new Map<string, Buffer>();

  constructor(
    private readonly storage: StorageProvider,
    /** Base pública onde os PNGs de logo estão hospedados (seu storage/CDN). */
    private readonly logoAssetsBaseUrl: string
  ) {
    this.catalogMap = new Map(LOGO_CATALOG.map((l) => [l.id, l]));
  }

  /** Catálogo completo (para o picker do frontend), já com URL de thumbnail resolvida. */
  getCatalog(): Array<LogoEntry & { url: string; thumbnail: string }> {
    return LOGO_CATALOG.map((l) => ({
      ...l,
      url: this.urlFor(l.file),
      thumbnail: this.urlFor(l.file),
    }));
  }

  /**
   * Compõe o logo sobre o avatar e devolve a URL do resultado no storage.
   *
   * Diferença de segurança vs. original: se a composição falhar, LANÇAMOS o erro
   * em vez de silenciosamente devolver o avatar original. Retornar sucesso com um
   * resultado "errado" esconde falhas — melhor o frontend saber e reagir.
   */
  async composite(opts: CompositeOptions): Promise<string> {
    const logo = this.catalogMap.get(opts.logoId);
    if (!logo) {
      throw new Error(`Logo desconhecido: ${opts.logoId}`);
    }

    // CORREÇÃO DE SSRF: `avatarUrl` vem do cliente. Antes fazíamos fetch() dela
    // de dentro do servidor — qualquer um podia mandar o backend buscar
    // http://mysql:3306, o metadata da cloud ou um arquivo gigante. Agora só
    // aceitamos um avatar gerado por nós e lemos os bytes direto do storage.
    const avatarKey = this.storage.keyFromPublicUrl(opts.avatarUrl);
    if (!avatarKey || !/^generated\/[A-Za-z0-9._-]+$/.test(avatarKey)) {
      throw new Error("avatarUrl não pertence a este serviço");
    }
    const avatarBuffer = (await this.storage.get(avatarKey)).data;
    const meta = await sharp(avatarBuffer).metadata();
    const imgWidth = meta.width || 1024;
    const imgHeight = meta.height || 1024;

    const baseSize = Math.floor(imgWidth * BADGE_CONFIG.sizeRatio);
    const badgeSize = Math.floor(baseSize * ((opts.scale ?? 100) / 100));

    const centerXRatio =
      opts.faceDirection === "left"
        ? BADGE_CONFIG.leftFacingX
        : opts.faceDirection === "right"
          ? BADGE_CONFIG.rightFacingX
          : BADGE_CONFIG.centerX;

    const offsetXPixels = Math.floor(imgWidth * ((opts.offsetX ?? 0) / 100));
    const offsetYPixels = Math.floor(imgHeight * ((opts.offsetY ?? 0) / 100));
    const centerX = Math.floor(imgWidth * centerXRatio) + offsetXPixels;
    const centerY = Math.floor(imgHeight * BADGE_CONFIG.centerY) + offsetYPixels;

    const logoBuffer = await this.getLogoBuffer(logo);
    const trimmed = await sharp(logoBuffer).trim().png().toBuffer();
    const resized = await sharp(trimmed)
      .resize(badgeSize, badgeSize, {
        fit: "contain",
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .png()
      .toBuffer();

    // Posição top-left, presa aos limites da imagem.
    const left = Math.max(0, Math.min(centerX - Math.floor(badgeSize / 2), imgWidth - badgeSize));
    const top = Math.max(0, Math.min(centerY - Math.floor(badgeSize / 2), imgHeight - badgeSize));

    const result = await sharp(avatarBuffer)
      .composite([{ input: resized, left, top, blend: "over" }])
      .png()
      .toBuffer();

    const hash = crypto.randomBytes(8).toString("hex");
    // Prefixo próprio: a versão com logo só existe na tela do usuário (não vai
    // para o banco), então `branded/` pode ser limpo por idade sem perder nada.
    const stored = await this.storage.put(
      `branded/${Date.now()}-${hash}.png`,
      result,
      "image/png"
    );
    return stored.url;
  }

  // ── Helpers privados ──

  private urlFor(file: string): string {
    return `${this.logoAssetsBaseUrl.replace(/\/+$/, "")}/${file}`;
  }

  private async getLogoBuffer(logo: LogoEntry): Promise<Buffer> {
    const cached = this.logoCache.get(logo.id);
    if (cached) return cached;
    const buffer = await this.loadLogo(this.urlFor(logo.file));
    this.logoCache.set(logo.id, buffer);
    return buffer;
  }

  /**
   * Carrega um logo do catálogo. A URL é montada por nós (base configurada +
   * arquivo do catálogo), nunca pelo cliente. Se a base for o nosso storage,
   * lê pela chave; o fetch só sobra para uma base externa (CDN).
   */
  private async loadLogo(url: string): Promise<Buffer> {
    const key = this.storage.keyFromPublicUrl(url);
    if (key) return (await this.storage.get(key)).data;

    const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`Falha ao baixar ${url} (${res.status})`);
    return Buffer.from(await res.arrayBuffer());
  }
}