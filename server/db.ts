import { X509Certificate } from "node:crypto";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "../shared/schema.js";

let poolSingleton: Pool | undefined;
let dbSingleton: ReturnType<typeof drizzle<typeof schema>> | undefined;

/**
 * Parse the Vercel connection URL without sslmode/sslrootcert. node-postgres
 * otherwise lets connection-string SSL options override the explicit CA.
 * TLS is fail-closed: the Supabase Root CA and hostname must both validate.
 */
export function getSupabasePoolOptions(env: NodeJS.ProcessEnv = process.env) {
  const rawUrl = env.SUPABASE_DATABASE_URL?.trim();
  if (!rawUrl) {
    throw new Error("SUPABASE_DATABASE_URL is required for PostgreSQL persistence.");
  }

  const ca = env.SUPABASE_CA_CERT?.replaceAll("\\n", "\n").trim();
  if (!ca) {
    throw new Error("SUPABASE_CA_CERT is required for verified PostgreSQL TLS.");
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    throw new Error("SUPABASE_DATABASE_URL must be a valid PostgreSQL URL.");
  }

  if (!["postgres:", "postgresql:"].includes(parsedUrl.protocol)) {
    throw new Error("SUPABASE_DATABASE_URL must use the PostgreSQL protocol.");
  }

  // Reject malformed/non-CA PEM values before opening a socket.
  try {
    if (!new X509Certificate(ca).ca) {
      throw new Error("certificate is not a CA");
    }
  } catch {
    throw new Error("SUPABASE_CA_CERT must contain a valid CA certificate in PEM format.");
  }

  for (const key of ["sslmode", "sslrootcert", "sslcert", "sslkey", "sslpassword"]) {
    parsedUrl.searchParams.delete(key);
  }

  return {
    connectionString: parsedUrl.toString(),
    ssl: {
      ca,
      rejectUnauthorized: true,
    },
    max: 1,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 20_000,
  };
}

/**
 * Supabase shared transaction pooler is used by Vercel serverless functions.
 * A single client per warm function instance limits server-side pool usage.
 * The explicit CA + Node hostname validation replaces the weaker historical
 * sslmode=require string and must never be relaxed with rejectUnauthorized=false.
 */
export function getDbPool(): Pool {
  if (!poolSingleton) {
    poolSingleton = new Pool(getSupabasePoolOptions());
  }
  return poolSingleton;
}

export function getDb() {
  if (!dbSingleton) {
    dbSingleton = drizzle(getDbPool(), { schema });
  }
  return dbSingleton;
}
