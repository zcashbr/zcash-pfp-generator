/**
 * AvatarService — a camada de ORQUESTRAÇÃO (o "caso de uso").
 *
 * É aqui que as peças se encontram, mas note que o serviço não conhece detalhes
 * de NENHUMA delas: recebe tudo por injeção via construtor (image provider,
 * storage, repositório, builder, hasher, assets). Ele só coordena o fluxo:
 *
 *   validar → montar prompt → chamar provider → salvar no storage → persistir.
 *
 * Isso torna o serviço testável (injeta-se mocks) e agnóstico de infraestrutura.
 * Os routers HTTP chamam este serviço e nada mais.
 */
import crypto from "node:crypto";
import type { ImageProvider, ReferenceImage } from "../providers/ImageProvider.js";
import type { StorageProvider } from "../providers/StorageProvider.js";
import type { AvatarRepository } from "../repositories/AvatarRepository.js";
import type { Avatar } from "../repositories/schema.js";
import type { PromptBuilder } from "../domain/PromptBuilder.js";
import type { AvatarHasher } from "../domain/AvatarHasher.js";
import type { ReferenceAssets } from "../domain/ReferenceAssets.js";
import { ImageRefs } from "./ImageRefs.js";

/** Entrada de uma geração — já validada pela camada HTTP (Zod). */
export interface GenerateAvatarCommand {
  sessionId: string;
  username?: string;
  gender: "male" | "female";
  style: string;
  hair: string;
  beard: string;
  skinTone: string;
  glasses: boolean;
  logo: string;
  makeup?: string;
  accessory?: string;
  shirtColor?: string;
  faceDirection?: "left" | "center" | "right";
  customPrompt?: string;
}

export interface EditAvatarCommand {
  sessionId: string;
  sourceAvatarId: number;
  editDescription: string;
}

export interface AvatarResult {
  avatar: Avatar;
  generationCount: number;
  canUseCustomPrompt: boolean;
}

export class AvatarService {
  private readonly refs: ImageRefs;

  constructor(
    private readonly imageProvider: ImageProvider,
    private readonly storage: StorageProvider,
    private readonly repo: AvatarRepository,
    private readonly promptBuilder: PromptBuilder,
    private readonly hasher: AvatarHasher,
    private readonly assets: ReferenceAssets
  ) {
    this.refs = new ImageRefs(storage);
  }

  /** Caso de uso: gerar um avatar novo. */
  async generate(cmd: GenerateAvatarCommand): Promise<AvatarResult> {
    // 1) Hash único (também vira o seed de variação no prompt).
    const avatarHash = this.hasher.hash(cmd);

    // 2) Monta o prompt (domínio puro).
    const prompt = this.promptBuilder.buildGenerationPrompt({
      ...cmd,
      uniqueSeed: avatarHash.substring(0, 16),
    });

    // 3) Escolhe a referência de estilo (ZEPE tem a sua; os demais, uma aleatória).
    const reference = this.pickReference(cmd.style);

    // 4) Chama o provider de imagem (não sabemos nem nos importa qual é).
    const image = await this.imageProvider.generate({
      prompt,
      references: reference ? [reference] : undefined,
    });

    // 5) Persiste os bytes no storage e recebe a URL pública.
    const stored = await this.storage.put(
      `generated/${Date.now()}-${avatarHash.substring(0, 8)}.png`,
      image.data,
      image.mimeType
    );

    // 6) Grava o registro no banco.
    const saved = await this.repo.save({
      sessionId: cmd.sessionId,
      username: cmd.username || null,
      style: cmd.style,
      hair: cmd.hair,
      beard: cmd.beard,
      skinTone: cmd.skinTone,
      glasses: cmd.glasses ? 1 : 0,
      faceDirection: cmd.faceDirection ?? "center",
      logo: cmd.logo,
      customPrompt: cmd.customPrompt || null,
      referenceUrl: null, // não dependemos mais de URL externa de referência
      // Só a chave: a URL é montada na resposta com o domínio atual.
      imageUrl: stored.key,
      avatarHash,
    });

    return this.withCounts(saved, cmd.sessionId);
  }

  /** Caso de uso: editar um avatar existente (preservando identidade). */
  async edit(cmd: EditAvatarCommand): Promise<AvatarResult> {
    const source = await this.repo.findById(cmd.sourceAvatarId);
    if (!source) throw new Error("Avatar de origem não encontrado");

    // Verificação de posse: só edita se o avatar for da mesma sessão.
    // (Impede que alguém edite avatar de terceiro passando um id qualquer.)
    if (source.sessionId !== cmd.sessionId) {
      throw new Error("Este avatar não pertence à sua sessão");
    }

    const prompt = this.promptBuilder.buildEditPrompt(cmd.editDescription);

    // Baixamos a imagem-fonte para passar como bytes ao provider.
    const sourceImage = await this.fetchImage(source.imageUrl);
    const image = await this.imageProvider.edit({ prompt, source: sourceImage });

    const stored = await this.storage.put(
      `generated/edit-${Date.now()}-${crypto.randomBytes(8).toString("hex")}.png`,
      image.data,
      image.mimeType
    );

    const updated = await this.repo.updateImageWithHistory(source.id, stored.key);
    return this.withCounts(updated, cmd.sessionId);
  }

  async undo(avatarId: number, sessionId: string): Promise<Avatar> {
    const avatar = await this.repo.findById(avatarId);
    if (!avatar) throw new Error("Avatar não encontrado");
    if (avatar.sessionId !== sessionId) {
      throw new Error("Este avatar não pertence à sua sessão");
    }
    return this.present(await this.repo.undoEdit(avatarId));
  }

  async getSessionInfo(sessionId: string, limit: number, offset: number) {
    const [generationCount, avatars, totalMinted] = await Promise.all([
      this.repo.countBySession(sessionId),
      this.repo.listBySession(sessionId, limit, offset),
      this.repo.countTotal(),
    ]);
    return {
      generationCount,
      canUseCustomPrompt: generationCount >= 1,
      avatars: avatars.map((a) => this.present(a)),
      totalMinted,
      hasMore: avatars.length === limit,
    };
  }

  async getGallery(limit: number, offset: number) {
    const [avatars, total] = await Promise.all([
      this.repo.listGallery(limit, offset),
      this.repo.countTotal(),
    ]);
    return {
      avatars: avatars.map((a) => this.present(a)),
      total,
      hasMore: offset + limit < total,
    };
  }

  async deleteAvatar(avatarId: number, sessionId: string): Promise<boolean> {
    return this.repo.deleteOwned(avatarId, sessionId);
  }

  // ── Helpers privados ──

  private pickReference(style: string): ReferenceImage | undefined {
    if (style === "zepe") {
      return this.assets.getZepeReference() ?? undefined;
    }
    return this.assets.pickStyleReference();
  }

  /**
   * Troca o valor salvo em `imageUrl` (chave ou URL antiga) pela URL pública
   * atual. Toda resposta com avatar passa por aqui.
   */
  private present<T extends { imageUrl: string }>(avatar: T): T {
    return { ...avatar, imageUrl: this.refs.toPublicUrl(avatar.imageUrl) };
  }

  /**
   * Carrega a imagem-fonte de um avatar. O valor vem do NOSSO banco (nunca do
   * cliente): uma chave, ou a URL completa nos registros antigos. Se a imagem
   * for do nosso storage, lemos pela chave — sem sair pela rede. O fetch só
   * sobra para avatares antigos hospedados fora (ex.: migrados da Manus).
   */
  private async fetchImage(url: string): Promise<ReferenceImage> {
    const key = this.refs.toKey(url);
    if (key) {
      const object = await this.storage.get(key);
      return { data: object.data, mimeType: object.contentType };
    }

    const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) {
      throw new Error(`Falha ao baixar imagem-fonte (${res.status})`);
    }
    const data = Buffer.from(await res.arrayBuffer());
    const mimeType = res.headers.get("content-type") ?? "image/png";
    return { data, mimeType };
  }

  private async withCounts(avatar: Avatar, sessionId: string): Promise<AvatarResult> {
    const generationCount = await this.repo.countBySession(sessionId);
    return {
      avatar: this.present(avatar),
      generationCount,
      canUseCustomPrompt: generationCount >= 1,
    };
  }
}