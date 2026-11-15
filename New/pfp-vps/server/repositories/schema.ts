/**
 * Schema Drizzle — apenas a tabela `avatars`.
 *
 * Removemos a tabela `users` do original: ela só existia para o OAuth da Manus,
 * que decidimos remover (a identidade real do app é o `sessionId` anônimo).
 * Menos superfície = menos coisa para manter e proteger.
 *
 * As colunas de avatar foram preservadas para não quebrar dados existentes
 * (as migrations do original criam exatamente estas colunas).
 */
import {
  index,
  int,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

export const avatars = mysqlTable(
  "avatars",
  {
    id: int("id").autoincrement().primaryKey(),
    /** ID anônimo de sessão (gerado no navegador). É a "identidade" do usuário. */
    sessionId: varchar("sessionId", { length: 128 }).notNull(),
    userId: int("userId"),
    username: varchar("username", { length: 128 }),
    style: varchar("style", { length: 32 }).notNull(),
    hair: varchar("hair", { length: 32 }).notNull(),
    beard: varchar("beard", { length: 32 }).notNull(),
    skinTone: varchar("skinTone", { length: 32 }).notNull(),
    glasses: int("glasses").notNull().default(0),
    faceDirection: varchar("faceDirection", { length: 16 })
      .notNull()
      .default("center"),
    logo: varchar("logo", { length: 64 }).notNull(),
    customPrompt: text("customPrompt"),
    referenceUrl: text("referenceUrl"),
    // Guarda a CHAVE da imagem no storage (ex.: "generated/1699-ab.png"); a URL
    // pública é montada na resposta (services/ImageRefs.ts). Registros antigos
    // têm a URL completa e continuam funcionando. O nome da coluna ficou o mesmo
    // para não exigir migração de schema.
    imageUrl: text("imageUrl").notNull(),
    avatarHash: varchar("avatarHash", { length: 128 }).notNull().unique(),
    logoOffsetX: int("logoOffsetX").default(0),
    logoOffsetY: int("logoOffsetY").default(0),
    logoScale: int("logoScale").default(100),
    /** Histórico de versões (JSON de chaves — ou URLs, nos registros antigos) para o undo. */
    versionHistory: text("versionHistory"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (table) => ({
    sessionIdIdx: index("sessionId_idx").on(table.sessionId),
    createdAtIdx: index("createdAt_idx").on(table.createdAt),
  })
);

export type Avatar = typeof avatars.$inferSelect;
export type InsertAvatar = typeof avatars.$inferInsert;