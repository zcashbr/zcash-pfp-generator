/**
 * PromptSanitizer — remove termos proibidos de prompts fornecidos pelo usuário.
 *
 * ⚠️ CORREÇÃO DE SEGURANÇA (AppSec) EM RELAÇÃO AO ORIGINAL ⚠️
 *
 * O `sanitizeCustomPrompt` original tinha um bug que anulava toda a proteção:
 *
 *     let sanitized = customPrompt.toLowerCase();      // (1) cria cópia limpa
 *     for (term of BLOCKED) sanitized = sanitized.replace(...);
 *     return allowedPrefix + customPrompt.trim();      // (2) usa o ORIGINAL!
 *
 * Ou seja: ele limpava a variável `sanitized`, mas no fim concatenava
 * `customPrompt` (o texto original, não filtrado). A filtragem não tinha efeito
 * nenhum — era "teatro de segurança". Qualquer usuário podia injetar "zcash",
 * "logo", "remove background" etc. no prompt final.
 *
 * Aqui corrigimos: filtramos e retornamos o TEXTO FILTRADO. Além disso a
 * remoção é feita com fronteira de caracteres e sobre o texto que de fato vai
 * ao modelo.
 */
import { BLOCKED_CUSTOM_TERMS } from "./promptDictionaries.js";

const ALLOWED_PREFIX =
  "IMPORTANT: The following customization ONLY affects the character's face, " +
  "hair, expression, or accessories. It does NOT change the background, the " +
  "t-shirt, or the halo. Keep the t-shirt plain with no logos: ";

export class PromptSanitizer {
  private readonly blockedTerms: string[];

  constructor(blockedTerms: string[] = BLOCKED_CUSTOM_TERMS) {
    // Ordenamos do termo mais longo para o mais curto. Isso evita que remover
    // "logo" primeiro estrague a detecção de "no logo", por exemplo.
    this.blockedTerms = [...blockedTerms].sort((a, b) => b.length - a.length);
  }

  /**
   * Recebe o texto bruto do usuário e devolve uma versão segura, já com o
   * prefixo de contenção. É ESTE retorno que deve ir para o prompt final.
   */
  sanitize(rawPrompt: string): string {
    let cleaned = rawPrompt;

    for (const term of this.blockedTerms) {
      // \b = fronteira de palavra; "gi" = global + case-insensitive.
      // Escapamos o termo para tratar espaços/caracteres especiais literalmente.
      const pattern = new RegExp(`\\b${this.escapeRegExp(term)}\\b`, "gi");
      cleaned = cleaned.replace(pattern, "");
    }

    // Colapsa espaços que sobraram das remoções e remove pontas.
    cleaned = cleaned.replace(/\s{2,}/g, " ").trim();

    // Retornamos o TEXTO FILTRADO (não o original). Este é o cerne da correção.
    return ALLOWED_PREFIX + cleaned;
  }

  /** Escapa caracteres especiais de regex para usá-los como literais. */
  private escapeRegExp(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
}
