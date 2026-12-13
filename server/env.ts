import { randomBytes } from "node:crypto";

const FORBIDDEN_JWT_SECRETS = new Set([
  "ya-rasool-allah-secret-key",
  "secret",
  "changeme",
]);

let ephemeralDevJwtSecret: string | undefined;

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim() ?? "";

  if (secret && FORBIDDEN_JWT_SECRETS.has(secret)) {
    throw new Error("The historical fallback JWT secret is forbidden.");
  }

  if (secret.length >= 32) {
    return secret;
  }

  if (isProduction()) {
    throw new Error("JWT_SECRET is required in production and must be at least 32 characters.");
  }

  if (!ephemeralDevJwtSecret) {
    ephemeralDevJwtSecret = randomBytes(48).toString("hex");
    console.warn(
      "[auth] JWT_SECRET is missing; using an ephemeral development secret. Tokens will not survive restart.",
    );
  }

  return ephemeralDevJwtSecret;
}

export type PersistenceMode = "postgres" | "memory";

export type DatabaseProvider = "supabase" | "legacy";

export interface ResolvedDatabaseUrl {
  url: string;
  provider: DatabaseProvider;
}

/**
 * The Supabase URL is authoritative. The legacy DATABASE_URL is accepted only
 * as a rollout fallback so an already-deployed environment keeps working until
 * the operator provisions SUPABASE_DATABASE_URL. Callers still verify TLS; the
 * provider decides which trust anchor is used.
 */
export function resolveDatabaseUrl(
  env: NodeJS.ProcessEnv = process.env,
): ResolvedDatabaseUrl | null {
  const supabaseUrl = env.SUPABASE_DATABASE_URL?.trim();
  if (supabaseUrl) return { url: supabaseUrl, provider: "supabase" };

  const legacyUrl = env.DATABASE_URL?.trim();
  if (legacyUrl) return { url: legacyUrl, provider: "legacy" };

  return null;
}

export function getPersistenceMode(): PersistenceMode {
  if (resolveDatabaseUrl()) {
    return "postgres";
  }

  const explicitCiSmoke = process.env.CI === "true"
    && process.env.ALLOW_EPHEMERAL_PERSISTENCE === "1";

  if (isProduction() && !explicitCiSmoke) {
    throw new Error(
      "SUPABASE_DATABASE_URL is required in production. Ephemeral persistence is allowed only for an explicit CI smoke run.",
    );
  }

  return "memory";
}

/**
 * Non-throwing variant of `getPersistenceMode` for surfaces that must answer
 * even when no database is configured (the read-only public content function):
 * it reports the mode the process can actually use right now. The fail-closed
 * guarantee for auth and user data is unchanged — it stays in
 * `getPersistenceMode()`/`assertRuntimeConfig()`, which the main API calls at
 * startup, so user data never silently goes ephemeral.
 */
export function resolvePersistenceMode(
  env: NodeJS.ProcessEnv = process.env,
): PersistenceMode {
  return resolveDatabaseUrl(env) ? "postgres" : "memory";
}

export function assertRuntimeConfig(): void {
  getJwtSecret();
  getPersistenceMode();
}
