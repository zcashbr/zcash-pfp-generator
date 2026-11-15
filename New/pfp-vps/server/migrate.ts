/**
 * migrate.ts — aplica as migrations pendentes e encerra.
 *
 * Por que existe: a imagem de produção é instalada com `--omit=dev`, então o
 * drizzle-kit (devDependency) NÃO está lá e `npm run db:migrate` falha dentro
 * do container. Este script usa o migrator do próprio drizzle-orm (dependência
 * de produção) e roda como job efêmero no docker-compose antes do app subir.
 *
 * Lê só a DATABASE_URL — de propósito não importa config/env.ts, para o job de
 * migration não precisar da chave do Gemini nem de nenhum outro segredo.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import mysql from "mysql2/promise";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL é obrigatória para rodar as migrations");

  const connection = await mysql.createConnection(url);
  try {
    // dist/server/migrate.js → ../../drizzle (copiada para /app/drizzle na imagem).
    const migrationsFolder = path.join(__dirname, "..", "..", "drizzle");
    await migrate(drizzle(connection), { migrationsFolder });
    console.log("[migrate] migrations aplicadas");
  } finally {
    await connection.end();
  }
}

main().catch((err) => {
  console.error("[migrate] falhou:", err instanceof Error ? err.message : err);
  process.exit(1);
});