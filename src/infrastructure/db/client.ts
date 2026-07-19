import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const globalDatabase = globalThis as unknown as { polyglotSql?: ReturnType<typeof postgres> };

export function getDatabase() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required. Copy .env.example to .env.local and start local Supabase.");
  const sql = globalDatabase.polyglotSql ?? postgres(url, { max: process.env.NODE_ENV === "production" ? 10 : 1 });
  if (process.env.NODE_ENV !== "production") globalDatabase.polyglotSql = sql;
  return drizzle(sql, { schema });
}
