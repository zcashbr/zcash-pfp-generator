/**
 * AvatarRepository — a ÚNICA porta de entrada para o banco de dados.
 *
 * Antes: um punhado de funções soltas em db.ts. Agora: uma classe que encapsula
 * a conexão Drizzle e expõe métodos de negócio ("salvar avatar", "listar por
 * sessão"...). O serviço fala com o repositório, nunca com o Drizzle direto —
 * então, se um dia trocarmos o ORM, o impacto fica contido aqui.
 *
 * Correção de segurança incluída: o delete agora reporta corretamente se algo
 * foi de fato apagado, em vez de sempre retornar "sucesso".
 */
import { drizzle, MySql2Database } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { and, count, desc, eq } from "drizzle-orm";
import { avatars, type Avatar, type InsertAvatar } from "./schema.js";

/**
 * O que a galeria PÚBLICA pode ver de um avatar. De propósito não inclui
 * `sessionId` (é a credencial do dono para editar/apagar), nem `customPrompt`
 * ou `versionHistory`.
 */
export type PublicAvatar = Pick<
  Avatar,
  "id" | "username" | "style" | "logo" | "imageUrl" | "createdAt"
>;

export class AvatarRepository {
  private constructor(private readonly db: MySql2Database) {}

  /**
   * Fábrica assíncrona: cria o pool de conexão e injeta no repositório.
   * Usar um pool (em vez de conexão única) é importante para produção: reusa
   * conexões e aguenta concorrência.
   */
  static async create(databaseUrl: string): Promise<AvatarRepository> {
    const pool = mysql.createPool(databaseUrl);
    return new AvatarRepository(drizzle(pool));
  }

  /** Insere um avatar e devolve o registro salvo (com id gerado). */
  async save(avatar: InsertAvatar): Promise<Avatar> {
    const result = await this.db.insert(avatars).values(avatar);
    const insertId = result[0].insertId;
    const [saved] = await this.db
      .select()
      .from(avatars)
      .where(eq(avatars.id, insertId))
      .limit(1);
    return saved;
  }

  /** Conta quantos avatares uma sessão gerou. */
  async countBySession(sessionId: string): Promise<number> {
    const rows = await this.db
      .select({ value: count() })
      .from(avatars)
      .where(eq(avatars.sessionId, sessionId));
    return rows[0]?.value ?? 0;
  }

  /** Total global de avatares (contador "Global" na UI). */
  async countTotal(): Promise<number> {
    const rows = await this.db.select({ value: count() }).from(avatars);
    return rows[0]?.value ?? 0;
  }

  async findById(id: number): Promise<Avatar | undefined> {
    const [row] = await this.db
      .select()
      .from(avatars)
      .where(eq(avatars.id, id))
      .limit(1);
    return row;
  }

  async listBySession(sessionId: string, limit = 20, offset = 0): Promise<Avatar[]> {
    return this.db
      .select()
      .from(avatars)
      .where(eq(avatars.sessionId, sessionId))
      .orderBy(desc(avatars.createdAt))
      .limit(limit)
      .offset(offset);
  }

  async listGallery(limit = 50, offset = 0): Promise<PublicAvatar[]> {
    return this.db
      .select({
        id: avatars.id,
        username: avatars.username,
        style: avatars.style,
        logo: avatars.logo,
        imageUrl: avatars.imageUrl,
        createdAt: avatars.createdAt,
      })
      .from(avatars)
      .orderBy(desc(avatars.createdAt))
      .limit(limit)
      .offset(offset);
  }

  /** Atualiza a imagem e empilha a URL antiga no histórico (para o undo). */
  async updateImageWithHistory(id: number, newImageUrl: string): Promise<Avatar> {
    const current = await this.findById(id);
    if (!current) throw new Error("Avatar não encontrado");

    const history: string[] = current.versionHistory
      ? JSON.parse(current.versionHistory)
      : [];
    history.push(current.imageUrl);

    await this.db
      .update(avatars)
      .set({ imageUrl: newImageUrl, versionHistory: JSON.stringify(history) })
      .where(eq(avatars.id, id));

    return (await this.findById(id))!;
  }

  /** Desfaz a última edição: restaura a URL anterior do histórico. */
  async undoEdit(id: number): Promise<Avatar> {
    const current = await this.findById(id);
    if (!current) throw new Error("Avatar não encontrado");
    if (!current.versionHistory) throw new Error("Sem histórico de versões");

    const history: string[] = JSON.parse(current.versionHistory);
    const previousUrl = history.pop();
    if (!previousUrl) throw new Error("Não há versão anterior para restaurar");

    await this.db
      .update(avatars)
      .set({ imageUrl: previousUrl, versionHistory: JSON.stringify(history) })
      .where(eq(avatars.id, id));

    return (await this.findById(id))!;
  }

  /**
   * Apaga um avatar SE ele pertencer à sessão informada.
   *
   * Correção de segurança: retornamos `true` apenas se alguma linha foi de fato
   * afetada (affectedRows > 0). O original tinha um try/catch que retornava
   * `true` mesmo quando nada era apagado — o que mascarava tentativas de apagar
   * avatares de outra sessão (IDOR) fazendo-as parecer bem-sucedidas.
   */
  async deleteOwned(id: number, sessionId: string): Promise<boolean> {
    const result = await this.db
      .delete(avatars)
      .where(and(eq(avatars.id, id), eq(avatars.sessionId, sessionId)));
    // O driver mysql2 expõe affectedRows no resultado.
    const affected = (result[0] as { affectedRows?: number })?.affectedRows ?? 0;
    return affected > 0;
  }
}