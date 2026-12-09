import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "../shared/schema.js";

let poolSingleton: Pool | undefined;
let dbSingleton: ReturnType<typeof drizzle<typeof schema>> | undefined;

/**
 * Supabase shared transaction pooler is used by Vercel serverless functions.
 * Keep one unnamed-query connection per warm function instance. The connection
 * string must carry sslmode=require; the node-postgres Drizzle driver avoids
 * named prepared statements, which keeps transaction mode compatible.
 */
export function getDbPool(): Pool {
  const url = process.env.SUPABASE_DATABASE_URL?.trim();
  if (!url) {
    throw new Error("SUPABASE_DATABASE_URL is required for PostgreSQL persistence.");
  }

  if (!poolSingleton) {
    poolSingleton = new Pool({
      connectionString: url,
      max: 1,
      connectionTimeoutMillis: 10_000,
      idleTimeoutMillis: 20_000,
    });
  }

  return poolSingleton;
}

export function getDb() {
  if (!dbSingleton) {
    dbSingleton = drizzle(getDbPool(), { schema });
  }
  return dbSingleton;
}