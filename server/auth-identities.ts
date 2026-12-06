/**
 * Identity & credential store for the access portal (Google OAuth, phone OTP,
 * WebAuthn passkeys).
 *
 * Users themselves live in the canonical `storage` layer (Postgres in
 * production, memory in dev/CI). This store only keeps the *links* between an
 * external identity (Google `sub`, E.164 phone, WebAuthn credential ID) and a
 * local user id, plus the passkey credential material needed to verify
 * assertions. It persists to a JSON file outside git (`data/`) so passkeys and
 * phone links survive restarts in dev/self-hosted deployments.
 */
import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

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

type PersistedShape = { identities: AuthIdentity[] };

export class IdentityStore {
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

  findByProviderAccount(provider: AuthIdentity["provider"], accountId: string): AuthIdentity | undefined {
    return this.identities.find(
      (identity) => identity.provider === provider && identity.providerAccountId === accountId,
    );
  }

  findByEmail(email: string): AuthIdentity | undefined {
    const needle = email.trim().toLowerCase();
    return this.identities.find((identity) => identity.email?.toLowerCase() === needle);
  }

  findByPhone(phone: string): AuthIdentity | undefined {
    return this.identities.find((identity) => identity.phone === phone);
  }

  listForUser(userId: number): AuthIdentity[] {
    return this.identities.filter((identity) => identity.userId === userId);
  }

  add(identity: Omit<AuthIdentity, "createdAt">): AuthIdentity {
    const record: AuthIdentity = { ...identity, createdAt: new Date().toISOString() };
    this.identities.push(record);
    this.persist();
    return record;
  }

  attachCredential(providerAccountId: string, credential: PasskeyCredential): AuthIdentity | undefined {
    const identity = this.findByProviderAccount("passkey", providerAccountId);
    if (identity) {
      identity.credential = credential;
      this.persist();
    }
    return identity;
  }

  touchCredential(providerAccountId: string, counter: number): void {
    const identity = this.findByProviderAccount("passkey", providerAccountId);
    if (identity?.credential) {
      identity.credential.counter = counter;
      identity.credential.lastUsedAt = new Date().toISOString();
      this.persist();
    }
  }
}

let singleton: IdentityStore | undefined;

/**
 * Process-wide store. `AUTH_IDENTITY_FILE` overrides the default location;
 * tests can inject an isolated store via `setIdentityStore()`.
 */
export function getIdentityStore(): IdentityStore {
  if (!singleton) {
    const file = process.env.AUTH_IDENTITY_FILE?.trim() || path.resolve(process.cwd(), "data", "auth-identities.json");
    singleton = new IdentityStore(file);
  }
  return singleton;
}

export function setIdentityStore(store: IdentityStore): void {
  singleton = store;
}

/** Stable, non-reversible fingerprint used for logs — never the raw secret. */
export function fingerprint(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 16);
}
