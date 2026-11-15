/**
 * AvatarHasher — gera um hash único por avatar.
 *
 * O hash serve para (a) garantir unicidade no banco (coluna unique) e (b) virar
 * o "uniqueSeed" que entra no prompt para forçar variação entre gerações com os
 * mesmos filtros.
 *
 * Mantivemos a lógica original (sha256 de filtros + timestamp + bytes aleatórios),
 * só encapsulada numa classe testável.
 */
import crypto from "node:crypto";

export interface AvatarHashInput {
  style: string;
  hair: string;
  beard: string;
  skinTone: string;
  glasses: boolean;
  gender: string;
  logo: string;
  makeup?: string;
  accessory?: string;
  faceDirection?: string;
  customPrompt?: string;
}

export class AvatarHasher {
  /** Retorna um hash hex de 64 chars, único mesmo para filtros idênticos. */
  hash(input: AvatarHashInput): string {
    const payload = JSON.stringify({
      ...input,
      timestamp: Date.now(),
      random: crypto.randomBytes(16).toString("hex"),
    });
    return crypto.createHash("sha256").update(payload).digest("hex");
  }
}
