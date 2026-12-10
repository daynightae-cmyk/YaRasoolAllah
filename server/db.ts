import { X509Certificate } from "node:crypto";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "../shared/schema.js";
import { resolveDatabaseUrl } from "./env.js";

let poolSingleton: Pool | undefined;
let dbSingleton: ReturnType<typeof drizzle<typeof schema>> | undefined;
let legacyProviderWarned = false;

/**
 * Parse the connection URL without sslmode/sslrootcert. node-postgres
 * otherwise lets connection-string SSL options override the explicit CA.
 * TLS is fail-closed in both modes: certificate verification is never
 * disabled. Supabase connections must also present the Supabase Root CA;
 * the legacy DATABASE_URL is verified against the platform trust store.
 */
export function getDatabasePoolOptions(env: NodeJS.ProcessEnv = process.env) {
  const resolved = resolveDatabaseUrl(env);
  if (!resolved) {
    throw new Error("SUPABASE_DATABASE_URL is required for PostgreSQL persistence.");
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(resolved.url);
  } catch {
    throw new Error("The PostgreSQL connection URL must be valid.");
  }

  if (!["postgres:", "postgresql:"].includes(parsedUrl.protocol)) {
    throw new Error("The PostgreSQL connection URL must use the PostgreSQL protocol.");
  }

  for (const key of ["sslmode", "sslrootcert", "sslcert", "sslkey", "sslpassword"]) {
    parsedUrl.searchParams.delete(key);
  }

  const connectionString = parsedUrl.toString();

  if (resolved.provider === "supabase") {
    const ca = env.SUPABASE_CA_CERT?.replaceAll("\\n", "\n").trim();
    if (!ca) {
      throw new Error("SUPABASE_CA_CERT is required for verified PostgreSQL TLS.");
    }

    // Reject malformed/non-CA PEM values before opening a socket.
    try {
      if (!new X509Certificate(ca).ca) {
        throw new Error("certificate is not a CA");
      }
    } catch {
      throw new Error("SUPABASE_CA_CERT must contain a valid CA certificate in PEM format.");
    }

    return {
      connectionString,
      ssl: {
        ca,
        rejectUnauthorized: true,
      },
      max: 1,
      connectionTimeoutMillis: 10_000,
      idleTimeoutMillis: 20_000,
    };
  }

  if (!legacyProviderWarned) {
    legacyProviderWarned = true;
    console.warn(
      "[db] SUPABASE_DATABASE_URL is not set; using the legacy DATABASE_URL with platform-trust TLS. Set SUPABASE_DATABASE_URL to complete the Supabase cutover.",
    );
  }

  return {
    connectionString,
    ssl: {
      rejectUnauthorized: true,
    },
    max: 1,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 20_000,
  };
}

/**
 * One pool per warm serverless function instance. Supabase's transaction
 * pooler is the intended target; the legacy DATABASE_URL is used only until
 * the operator provisions SUPABASE_DATABASE_URL. TLS verification is never
 * relaxed with rejectUnauthorized=false.
 */
export function getDbPool(): Pool {
  if (!poolSingleton) {
    poolSingleton = new Pool(getDatabasePoolOptions());
  }
  return poolSingleton;
}

export function getDb() {
  if (!dbSingleton) {
    dbSingleton = drizzle(getDbPool(), { schema });
  }
  return dbSingleton;
}
