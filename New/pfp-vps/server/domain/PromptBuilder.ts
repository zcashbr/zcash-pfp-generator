/**
 * PromptBuilder — responsável ÚNICO por transformar os filtros do usuário em
 * um prompt de texto para o modelo de imagem.
 *
 * Antes: duas funções soltas (buildAvatarPrompt / buildEditPrompt) de ~150
 * linhas no meio do routers.ts. Agora: uma classe coesa, sem I/O, 100% pura
 * (mesmos inputs → mesmo output, tirando o seed), portanto trivial de testar.
 *
 * Recebe um PromptSanitizer por injeção — assim o builder não sabe COMO
 * sanitizar, apenas QUE precisa sanitizar. Baixo acoplamento.
 */
import type { PromptSanitizer } from "./PromptSanitizer.js";
import {
  ARCHETYPE_BACKGROUNDS,
  ARCHETYPE_DESCRIPTIONS,
  HAIR_DESCRIPTIONS,
  BEARD_DESCRIPTIONS,
  MAKEUP_DESCRIPTIONS,
  ACCESSORY_DESCRIPTIONS,
  SKIN_DESCRIPTIONS,
  GENDER_DESCRIPTIONS,
  FACE_DIRECTION_DESCRIPTIONS,
  SHIRT_COLOR_DESCRIPTIONS,
  BASE_STYLE_PROMPT,
} from "./promptDictionaries.js";

export interface AvatarPromptInput {
  style: string;
  hair: string;
  beard: string;
  skinTone: string;
  glasses: boolean;
  gender: string;
  makeup?: string;
  accessory?: string;
  customPrompt?: string;
  shirtColor?: string;
  faceDirection?: string;
  /** Semente única para forçar variação (vem do AvatarHasher). */
  uniqueSeed: string;
}

export class PromptBuilder {
  constructor(private readonly sanitizer: PromptSanitizer) {}

  /** Monta o prompt de uma geração NOVA. */
  buildGenerationPrompt(input: AvatarPromptInput): string {
    const isAnimal = input.style === "zebra" || input.style === "zepe";
    const archetype =
      ARCHETYPE_DESCRIPTIONS[input.style] ?? ARCHETYPE_DESCRIPTIONS.cyberpunk;

    // Fundo específico do arquétipo injetado no template base.
    const background =
      ARCHETYPE_BACKGROUNDS[input.style] ?? ARCHETYPE_BACKGROUNDS.cyberpunk;
    const baseWithBackground = BASE_STYLE_PROMPT.replace(
      "{{ARCHETYPE_BACKGROUND}}",
      background
    );

    const faceBlock = this.buildFaceDirectionBlock(input.faceDirection);
    const characterBlock = isAnimal
      ? `CHARACTER DETAILS: ${archetype}.`
      : `CHARACTER DETAILS: The character is ${this.gender(input.gender)}. ${archetype}. ${this.physicalDetails(input)}`;

    const shirt = SHIRT_COLOR_DESCRIPTIONS[input.shirtColor ?? "black"] ?? SHIRT_COLOR_DESCRIPTIONS.black;

    let prompt =
      `${baseWithBackground}${faceBlock}\n` +
      `${characterBlock}\n\n` +
      `T-SHIRT COLOR: The character wears a ${shirt.promptDesc} crew-neck t-shirt.\n\n` +
      `CRITICAL RULES:\n` +
      `1. The t-shirt MUST be COMPLETELY PLAIN - no logos, badges, symbols or text.\n` +
      `2. The background MUST match the archetype style above and fill the entire canvas.\n` +
      `3. Bold line art / comic book style - never 3D or photorealistic.\n` +
      `4. Tight close-up: the character fills 70-80% of the frame.\n\n` +
      `Unique variation identifier: ${input.uniqueSeed}`;

    // Prompt custom do usuário: passa pelo sanitizer CORRIGIDO antes de entrar.
    if (input.customPrompt && input.customPrompt.trim()) {
      prompt += `\n\n${this.sanitizer.sanitize(input.customPrompt)}`;
    }

    return prompt;
  }

  /** Monta o prompt de uma EDIÇÃO (preserva identidade, muda só o pedido). */
  buildEditPrompt(editDescription: string): string {
    const safe = this.sanitizer.sanitize(editDescription);
    return (
      `You are editing an existing avatar illustration. Apply ONLY the specific ` +
      `modification described below while preserving everything else EXACTLY as ` +
      `in the reference image.\n\n` +
      `MODIFICATION TO APPLY:\n${safe}\n\n` +
      `PRESERVATION RULES:\n` +
      `- Keep the EXACT same face structure, features, skin tone and identity.\n` +
      `- Keep the same background style and elements as the reference.\n` +
      `- Keep the same framing (chest up, 70-80% of the frame) and pose.\n` +
      `- Keep the same art style (bold line art / comic book).\n` +
      `- Keep the plain crew-neck t-shirt; do NOT add logos or badges.\n` +
      `- Preserve any companion animal and any accessory not mentioned.\n\n` +
      `Make a targeted edit, not a regeneration.`
    );
  }

  // ── Helpers privados ──

  private gender(value: string): string {
    return GENDER_DESCRIPTIONS[value] ?? GENDER_DESCRIPTIONS.male;
  }

  /** Detalhes físicos variam entre masculino e feminino (makeup/acessório vs barba). */
  private physicalDetails(input: AvatarPromptInput): string {
    const hair = HAIR_DESCRIPTIONS[input.hair] ?? "short cropped hair";
    const skin = SKIN_DESCRIPTIONS[input.skinTone] ?? "medium skin tone";
    const glasses = input.glasses
      ? "wearing rectangular dark-framed glasses"
      : "not wearing glasses";

    if (input.gender === "female") {
      const makeup = MAKEUP_DESCRIPTIONS[input.makeup ?? "none"] ?? "natural look";
      const accessory =
        ACCESSORY_DESCRIPTIONS[input.accessory ?? "none"] ?? "no additional accessories";
      return `The person has ${hair}, ${skin}, ${glasses}, ${makeup}, ${accessory}. No facial hair.`;
    }

    const beard = BEARD_DESCRIPTIONS[input.beard] ?? "clean shaven face";
    return `The person has ${hair}, ${beard}, ${skin}, ${glasses}.`;
  }

  /** Bloco de direção do rosto; damos ênfase alta quando não é frontal. */
  private buildFaceDirectionBlock(faceDirection?: string): string {
    const desc =
      FACE_DIRECTION_DESCRIPTIONS[faceDirection ?? "center"] ??
      FACE_DIRECTION_DESCRIPTIONS.center;

    if (faceDirection && faceDirection !== "center") {
      return (
        `\n\nHIGHEST PRIORITY — OVERRIDE REFERENCE POSE:\n${desc}\n` +
        `The reference image is ONLY for art style. IGNORE its face direction.\n`
      );
    }
    return `\nFACE DIRECTION: ${desc}\n`;
  }
}
