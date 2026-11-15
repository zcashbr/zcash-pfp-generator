/**
 * ImageProvider — a INTERFACE (contrato) de qualquer provedor de imagem.
 *
 * Esta é a peça central que resolve o "lock-in" da Manus.
 *
 * Ideia (POO / Princípio da Inversão de Dependência):
 *   O resto da aplicação (o AvatarService) NÃO conhece o Gemini, nem o Grok,
 *   nem a Manus. Ele conhece apenas este contrato: "me dê algo que saiba
 *   generate() e edit()". Qual implementação concreta será injetada é decidido
 *   em um único lugar (o "composition root", em providers/index.ts).
 *
 * Trocar de Gemini para outro provedor no futuro = escrever uma nova classe que
 * implementa esta interface. Nenhuma regra de negócio precisa mudar.
 */

/** Uma imagem de referência passada ao modelo (ex: a arte-base do avatar, o ZEPE). */
export interface ReferenceImage {
  /** Bytes crus da imagem. Trabalhamos com Buffer para não depender de URLs externas. */
  data: Buffer;
  /** MIME type, ex: "image/png" ou "image/jpeg". */
  mimeType: string;
}

/** Entrada para gerar uma imagem nova. */
export interface GenerateInput {
  prompt: string;
  /** Referências opcionais de estilo/consistência. */
  references?: ReferenceImage[];
}

/** Entrada para editar uma imagem existente. */
export interface EditInput {
  prompt: string;
  /** A imagem-fonte a ser editada (obrigatória num edit). */
  source: ReferenceImage;
}

/** Saída padronizada: sempre devolvemos os bytes da imagem gerada. */
export interface ImageResult {
  data: Buffer;
  mimeType: string;
}

/**
 * O contrato em si. Note que é uma interface pura — sem implementação.
 * As implementações concretas ficam em providers/gemini/.
 */
export interface ImageProvider {
  /** Nome legível do provider (para logs/observabilidade). */
  readonly name: string;

  /** Gera uma imagem nova a partir de um prompt (e referências opcionais). */
  generate(input: GenerateInput): Promise<ImageResult>;

  /** Edita uma imagem existente aplicando o prompt sobre a fonte. */
  edit(input: EditInput): Promise<ImageResult>;
}

/**
 * Falhas do provedor que o usuário deve ver com uma mensagem própria, em vez de
 * "erro interno":
 *   - "quota":       o provedor recusou por limite/cota (ex.: cota diária esgotada);
 *   - "unavailable": o provedor está fora ou instável (5xx, rede, timeout);
 *   - "rejected":    o filtro de conteúdo do provedor recusou o pedido ou a
 *                    imagem (ex.: o texto pede algo proibido).
 * Qualquer outro erro continua sendo erro interno. O `message` é só para o log
 * do servidor e nunca vai para o navegador.
 */
export type ImageProviderFailure = "quota" | "unavailable" | "rejected";

export class ImageProviderError extends Error {
  constructor(
    public readonly kind: ImageProviderFailure,
    message: string
  ) {
    super(message);
    this.name = "ImageProviderError";
  }
}