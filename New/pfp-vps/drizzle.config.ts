/**
 * Configuração do Drizzle Kit para gerar e aplicar migrations.
 * Lê a DATABASE_URL do ambiente (a mesma usada pela aplicação).
 */
import type { Config } from "drizzle-kit";

export default {
  schema: "./server/repositories/schema.ts",
  out: "./drizzle",
  dialect: "mysql",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
} satisfies Config;
