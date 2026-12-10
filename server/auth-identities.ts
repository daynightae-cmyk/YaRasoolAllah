/**
 * Identity & credential store for the access portal (Google OAuth, phone OTP,
 * WebAuthn passkeys).
 *
 * Users themselves live in the canonical `storage` layer (Postgres in
 * production, memory in dev/CI). This store only keeps the *links* between an
 * external identity (Google `sub`, E.164 phone, WebAuthn credential ID) and a
 * local user id, plus the passkey credential material needed to verify
 * assertions.
 *
 * P0-03: the store contract is fully async and has two implementations —
 * `JsonIdentityStore` (dev/self-hosted file persistence) and `PgIdentityStore`
 * (PostgreSQL, the production source of truth). `getIdentityStore()` picks the
 * PostgreSQL store whenever the process runs in postgres persistence mode and
 * never falls back to JSON when a database operation fails.
 */
import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { PgIdentityStore } from "./pg-identity-store.js";
import { getPersistenceMode } from "./env.js";

export type PasskeyCredential = {
  /** base64url credential id */
  id: string;
  /** base64url COSE public key */
  publicKey: string;
  counter: number;
  transports?: string[];
  deviceType: "singleDevice" | "multiDevice";
  backedUp: boolean;
  createdAt: string;
  lastUsedAt?: string;
};

export type AuthIdentity = {
  provider: "google" | "phone" | "passkey";
  /** Google `sub`, E.164 phone number, or base64url credential id. */
  providerAccountId: string;
  userId: number;
  email?: string;
  phone?: string;
  displayName?: string;
  credential?: PasskeyCredential;
  createdAt: string;
};

/** Async identity-store contract shared by every implementation. */
export interface IdentityStore {
  findByProviderAccount(provider: AuthIdentity["provider"], accountId: string): Promise<AuthIdentity | undefined>;
  findByEmail(email: string): Promise<AuthIdentity | undefined>;
  findByPhone(phone: string): Promise<AuthIdentity | undefined>;
  listForUser(userId: number): Promise<AuthIdentity[]>;
  add(identity: Omit<AuthIdentity, "createdAt">): Promise<AuthIdentity>;
  attachCredential(providerAccountId: string, credential: PasskeyCredential): Promise<AuthIdentity | undefined>;
  touchCredential(providerAccountId: string, counter: number): Promise<void>;
}

type PersistedShape = { identities: AuthIdentity[] };

export class JsonIdentityStore implements IdentityStore {
  private identities: AuthIdentity[] = [];
  private readonly filePath: string | null;

  constructor(filePath: string | null = null) {
    this.filePath = filePath;
    if (filePath) {
      try {
        const raw = fs.readFileSync(filePath, "utf8");
        const parsed = JSON.parse(raw) as PersistedShape;
        if (Array.isArray(parsed.identities)) this.identities = parsed.identities;
      } catch {
        // Missing or corrupt file: start empty rather than crashing boot.
      }
    }
  }

  private persist(): void {
    if (!this.filePath) return;
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      const tmp = `${this.filePath}.${randomBytes(4).toString("hex")}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify({ identities: this.identities } satisfies PersistedShape, null, 2), { mode: 0o600 });
      fs.renameSync(tmp, this.filePath);
    } catch {
      // Persistence is best-effort; memory copy remains authoritative for the process.
    }
  }

  async findByProviderAccount(provider: AuthIdentity["provider"], accountId: string): Promise<AuthIdentity | undefined> {
    return this.identities.find(
      (identity) => identity.provider === provider && identity.providerAccountId === accountId,
    );
  }

  async findByEmail(email: string): Promise<AuthIdentity | undefined> {
    const needle = email.trim().toLowerCase();
    return this.identities.find((identity) => identity.email?.toLowerCase() === needle);
  }

  async findByPhone(phone: string): Promise<AuthIdentity | undefined> {
    return this.identities.find((identity) => identity.phone === phone);
  }

  async listForUser(userId: number): Promise<AuthIdentity[]> {
    return this.identities.filter((identity) => identity.userId === userId);
  }

  async add(identity: Omit<AuthIdentity, "createdAt">): Promise<AuthIdentity> {
    const record: AuthIdentity = { ...identity, createdAt: new Date().toISOString() };
    this.identities.push(record);
    this.persist();
    return record;
  }

  async attachCredential(providerAccountId: string, credential: PasskeyCredential): Promise<AuthIdentity | undefined> {
    const identity = this.identities.find(
      (candidate) => candidate.provider === "passkey" && candidate.providerAccountId === providerAccountId,
    );
    if (identity) {
      identity.credential = credential;
      this.persist();
    }
    return identity;
  }

  async touchCredential(providerAccountId: string, counter: number): Promise<void> {
    const identity = this.identities.find(
      (candidate) => candidate.provider === "passkey" && candidate.providerAccountId === providerAccountId,
    );
    if (identity?.credential) {
      identity.credential.counter = counter;
      identity.credential.lastUsedAt = new Date().toISOString();
      this.persist();
    }
  }
}

let singleton: IdentityStore | undefined;

/**
 * Process-wide store. In postgres persistence mode the identity links live in
 * the `auth_identities` table (fail-closed: a database failure surfaces as an
 * auth error, never as a JSON-file fallback). Otherwise the JSON file keeps
 * dev/self-hosted deployments working; `AUTH_IDENTITY_FILE` overrides its
 * location. Tests can inject an isolated store via `setIdentityStore()`.
 */
export function getIdentityStore(): IdentityStore {
  if (!singleton) {
    if (getPersistenceMode() === "postgres") {
      singleton = new PgIdentityStore();
    } else {
      const file = process.env.AUTH_IDENTITY_FILE?.trim() || path.resolve(process.cwd(), "data", "auth-identities.json");
      singleton = new JsonIdentityStore(file);
    }
  }
  return singleton;
}

export function setIdentityStore(store: IdentityStore | undefined): void {
  singleton = store;
}

/** Stable, non-reversible fingerprint used for logs — never the raw secret. */
export function fingerprint(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 16);
}
