import { index, int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Generated avatars table - stores every unique avatar generated.
 * Tracks generation count per session to enable the custom prompt field after 3 generations.
 */
export const avatars = mysqlTable("avatars", {
  id: int("id").autoincrement().primaryKey(),
  /** Session ID to track anonymous users (or user ID if logged in) */
  sessionId: varchar("sessionId", { length: 128 }).notNull(),
  /** User ID if logged in, null for anonymous */
  userId: int("userId"),
  /** Username/alias chosen by the user */
  username: varchar("username", { length: 128 }),
  /** Archetype style (cyberpunk, dev, activist, node, maxi) */
  style: varchar("style", { length: 32 }).notNull(),
  /** Hair style */
  hair: varchar("hair", { length: 32 }).notNull(),
  /** Facial hair */
  beard: varchar("beard", { length: 32 }).notNull(),
  /** Skin tone */
  skinTone: varchar("skinTone", { length: 32 }).notNull(),
  /** Whether glasses are enabled */
  glasses: int("glasses").notNull().default(0),
  /** Face direction (left, center, right) */
  faceDirection: varchar("faceDirection", { length: 16 }).notNull().default("center"),
  /** Organization affiliation */
  logo: varchar("logo", { length: 64 }).notNull(),
  /** Custom prompt (available after 3 generations) */
  customPrompt: text("customPrompt"),
  /** URL of the reference image used for generation */
  referenceUrl: text("referenceUrl"),
  /** URL of the generated avatar stored in S3 */
  imageUrl: text("imageUrl").notNull(),
  /** Unique hash to prevent duplicate avatars */
  avatarHash: varchar("avatarHash", { length: 128 }).notNull().unique(),
  /** Custom logo X offset (percentage, -50 to +50) */
  logoOffsetX: int("logoOffsetX").default(0),
  /** Custom logo Y offset (percentage, -50 to +50) */
  logoOffsetY: int("logoOffsetY").default(0),
  /** Logo scale multiplier (percentage, 50 to 200, default 100) */
  logoScale: int("logoScale").default(100),
  /** Parent avatar ID - if this avatar is an edit, points to the previous version */
  parentAvatarId: int("parentAvatarId"),
  /** Edit description - what was changed from parent version */
  editDescription: text("editDescription"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => ({
  // Index on sessionId for fast gallery queries by session
  sessionIdIdx: index("sessionId_idx").on(table.sessionId),
  // Index on createdAt for fast ordering by creation time
  createdAtIdx: index("createdAt_idx").on(table.createdAt),
}));

export type Avatar = typeof avatars.$inferSelect;
export type InsertAvatar = typeof avatars.$inferInsert;
