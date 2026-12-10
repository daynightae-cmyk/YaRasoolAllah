/**
 * PostgreSQL implementation of the identity-store contract (P0-03).
 *
 * Backed by the `auth_identities` table (migrations/0007_auth_identities.sql).
 * Uses the shared connection pool from server/db.ts so identity persistence
 * obeys the same fail-closed TLS rules as the rest of the storage layer:
 * verified TLS, verified CA, and no fallback to the JSON file when a query
 * fails — the error propagates to the caller.
 *
 * Uniqueness is enforced by `auth_identities_provider_account_idx`; a lost
 * race in `add()` returns the existing row instead of throwing.
 */
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "./db.js";
import { authIdentities } from "../shared/schema.js";
import type { AuthIdentity, IdentityStore, PasskeyCredential } from "./auth-identities.js";

interface Row {
  id: number;
  provider: string;
  provider_account_id: string;
  user_id: number;
  email: string | null;
  phone: string | null;
  display_name: string | null;
  credential: PasskeyCredential | null;
  created_at: Date;
}

function toIdentity(row: Row): AuthIdentity {
  return {
    provider: row.provider as AuthIdentity["provider"],
    providerAccountId: row.provider_account_id,
    userId: row.user_id,
    ...(row.email !== null ? { email: row.email } : {}),
    ...(row.phone !== null ? { phone: row.phone } : {}),
    ...(row.display_name !== null ? { displayName: row.display_name } : {}),
    ...(row.credential ? { credential: row.credential } : {}),
    createdAt: row.created_at.toISOString(),
  };
}

export class PgIdentityStore implements IdentityStore {
  async findByProviderAccount(provider: AuthIdentity["provider"], accountId: string): Promise<AuthIdentity | undefined> {
    const rows = await getDb()
      .select()
      .from(authIdentities)
      .where(and(eq(authIdentities.provider, provider), eq(authIdentities.providerAccountId, accountId)))
      .limit(1);
    return rows[0] ? toIdentity(rows[0] as unknown as Row) : undefined;
  }

  async findByEmail(email: string): Promise<AuthIdentity | undefined> {
    const needle = email.trim().toLowerCase();
    const rows = await getDb()
      .select()
      .from(authIdentities)
      .where(sql`lower(${authIdentities.email}) = ${needle}`)
      .limit(1);
    return rows[0] ? toIdentity(rows[0] as unknown as Row) : undefined;
  }

  async findByPhone(phone: string): Promise<AuthIdentity | undefined> {
    const rows = await getDb()
      .select()
      .from(authIdentities)
      .where(eq(authIdentities.phone, phone))
      .limit(1);
    return rows[0] ? toIdentity(rows[0] as unknown as Row) : undefined;
  }

  async listForUser(userId: number): Promise<AuthIdentity[]> {
    const rows = await getDb()
      .select()
      .from(authIdentities)
      .where(eq(authIdentities.userId, userId));
    return rows.map((row) => toIdentity(row as unknown as Row));
  }

  async add(identity: Omit<AuthIdentity, "createdAt">): Promise<AuthIdentity> {
    const inserted = await getDb()
      .insert(authIdentities)
      .values({
        provider: identity.provider,
        providerAccountId: identity.providerAccountId,
        userId: identity.userId,
        ...(identity.email !== undefined ? { email: identity.email } : {}),
        ...(identity.phone !== undefined ? { phone: identity.phone } : {}),
        ...(identity.displayName !== undefined ? { displayName: identity.displayName } : {}),
        ...(identity.credential ? { credential: identity.credential } : {}),
      })
      .onConflictDoNothing({
        target: [authIdentities.provider, authIdentities.providerAccountId],
      })
      .returning();

    if (inserted[0]) return toIdentity(inserted[0] as unknown as Row);

    // Lost a concurrent insert: return the winning row so both callers agree
    // on one identity instead of racing two.
    const existing = await this.findByProviderAccount(identity.provider, identity.providerAccountId);
    if (!existing) {
      throw new Error("auth_identities insert neither persisted nor found an existing row");
    }
    return existing;
  }

  async attachCredential(providerAccountId: string, credential: PasskeyCredential): Promise<AuthIdentity | undefined> {
    const rows = await getDb()
      .update(authIdentities)
      .set({ credential })
      .where(and(eq(authIdentities.provider, "passkey"), eq(authIdentities.providerAccountId, providerAccountId)))
      .returning();
    return rows[0] ? toIdentity(rows[0] as unknown as Row) : undefined;
  }

  async touchCredential(providerAccountId: string, counter: number): Promise<void> {
    const rows = await getDb()
      .select({ credential: authIdentities.credential })
      .from(authIdentities)
      .where(and(eq(authIdentities.provider, "passkey"), eq(authIdentities.providerAccountId, providerAccountId)))
      .limit(1);
    const credential = rows[0]?.credential as PasskeyCredential | undefined;
    if (!credential) return;
    const touched: PasskeyCredential = {
      ...credential,
      counter,
      lastUsedAt: new Date().toISOString(),
    };
    await getDb()
      .update(authIdentities)
      .set({ credential: touched })
      .where(and(eq(authIdentities.provider, "passkey"), eq(authIdentities.providerAccountId, providerAccountId)));
  }
}
