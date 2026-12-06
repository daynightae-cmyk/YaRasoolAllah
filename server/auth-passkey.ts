/**
 * WebAuthn passkey registration & authentication (server side).
 *
 * - Discoverable credentials (resident keys) so sign-in needs no username.
 * - "passkey" mode allows platform + cross-platform authenticators with
 *   userVerification "preferred"; "biometric" mode forces a platform
 *   authenticator (fingerprint / face via the OS) with userVerification
 *   "required" — the web page never touches raw biometric data, the OS does.
 * - Challenges are single-use, TTL 5 minutes, held in memory.
 * - rpID / origins derive from APP_DOMAIN / WEBAUTHN_* env or the request
 *   host; localhost is a secure context so WebAuthn works in dev.
 */
import { randomBytes } from "node:crypto";
import type { Request } from "express";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import type { PasskeyCredential } from "./auth-identities.js";

export type PasskeyMode = "passkey" | "biometric";

const CHALLENGE_TTL_MS = 5 * 60 * 1000;

type ChallengeRecord = {
  challenge: string;
  type: "registration" | "authentication";
  mode: PasskeyMode;
  expiresAt: number;
  /** Registration only: display name chosen before the ceremony. */
  displayName?: string;
  /** Registration while already signed in: attach to this user. */
  userId?: number;
};

export class ChallengeStore {
  private records = new Map<string, ChallengeRecord>();

  constructor(private readonly now: () => number = Date.now) {}

  private sweep(): void {
    const now = this.now();
    for (const [key, record] of this.records) {
      if (record.expiresAt < now) this.records.delete(key);
    }
  }

  issue(record: Omit<ChallengeRecord, "challenge" | "expiresAt">): ChallengeRecord {
    this.sweep();
    return this.store(randomBytes(32).toString("base64url"), record);
  }

  /**
   * Register an externally generated challenge. WebAuthn libraries re-encode a
   * string challenge (UTF-8 → base64url) before it reaches the browser, so the
   * caller must key the record by the exact value returned in the options.
   */
  store(challenge: string, record: Omit<ChallengeRecord, "challenge" | "expiresAt">): ChallengeRecord {
    this.sweep();
    const full: ChallengeRecord = { ...record, challenge, expiresAt: this.now() + CHALLENGE_TTL_MS };
    this.records.set(challenge, full);
    return full;
  }

  /** Single-use consume. */
  consume(challenge: string): ChallengeRecord | null {
    const record = this.records.get(challenge);
    if (!record) return null;
    this.records.delete(challenge);
    if (record.expiresAt < this.now()) return null;
    return record;
  }
}

export function webauthnRpId(req: Request): string {
  const fromEnv = process.env.WEBAUTHN_RP_ID?.trim() || process.env.APP_DOMAIN?.trim();
  if (fromEnv) return fromEnv.replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  const host = req.hostname || "localhost";
  return host === "127.0.0.1" ? "localhost" : host;
}

export function webauthnOrigins(req: Request): string[] {
  const fromEnv = process.env.WEBAUTHN_ORIGINS?.split(",").map((value) => value.trim()).filter(Boolean);
  if (fromEnv && fromEnv.length > 0) return fromEnv;
  const host = req.get("host") || `${req.hostname}:3000`;
  const protocol = req.protocol === "https" || process.env.APP_DOMAIN?.startsWith("https") ? "https" : "http";
  return [`${protocol}://${host}`];
}

export const RP_NAME = "Ya Rasool Allah";

export function authenticatorSelectionFor(mode: PasskeyMode) {
  if (mode === "biometric") {
    return {
      authenticatorAttachment: "platform" as const,
      residentKey: "required" as const,
      userVerification: "required" as const,
    };
  }
  return {
    residentKey: "required" as const,
    userVerification: "preferred" as const,
  };
}

export async function buildRegistrationOptions(args: {
  rpID: string;
  mode: PasskeyMode;
  displayName: string;
  userId?: number;
  excludeCredentialIds: string[];
}) {
  return generateRegistrationOptions({
    rpName: RP_NAME,
    rpID: args.rpID,
    userName: args.displayName || `guest-${randomBytes(4).toString("hex")}`,
    userID: args.userId !== undefined ? Buffer.from(String(args.userId), "utf8") : randomBytes(32),
    userDisplayName: args.displayName || undefined,
    attestationType: "none",
    authenticatorSelection: authenticatorSelectionFor(args.mode),
    excludeCredentials: args.excludeCredentialIds.map((id) => ({ id, transports: undefined })),
    timeout: 120_000,
  });
}

export async function buildAuthenticationOptions(args: { rpID: string; mode: PasskeyMode }) {
  return generateAuthenticationOptions({
    rpID: args.rpID,
    allowCredentials: undefined, // discoverable credentials: the authenticator picks
    userVerification: args.mode === "biometric" ? "required" : "preferred",
    timeout: 120_000,
  });
}

/** Extract the base64url challenge from a WebAuthn response's clientDataJSON. */
export function extractChallenge(response: RegistrationResponseJSON | AuthenticationResponseJSON): string | null {
  try {
    const clientData = JSON.parse(
      Buffer.from(response.response.clientDataJSON, "base64url").toString("utf8"),
    ) as { challenge?: unknown };
    return typeof clientData.challenge === "string" ? clientData.challenge : null;
  } catch {
    return null;
  }
}

export async function verifyRegistration(args: {
  response: RegistrationResponseJSON;
  expectedChallenge: string;
  expectedOrigin: string[];
  expectedRPID: string;
  requireUserVerification: boolean;
}) {
  return verifyRegistrationResponse({
    response: args.response,
    expectedChallenge: args.expectedChallenge,
    expectedOrigin: args.expectedOrigin,
    expectedRPID: args.expectedRPID,
    requireUserVerification: args.requireUserVerification,
  });
}

export async function verifyAuthentication(args: {
  response: AuthenticationResponseJSON;
  expectedChallenge: string;
  expectedOrigin: string[];
  expectedRPID: string;
  requireUserVerification: boolean;
  credential: PasskeyCredential;
}) {
  return verifyAuthenticationResponse({
    response: args.response,
    expectedChallenge: args.expectedChallenge,
    expectedOrigin: args.expectedOrigin,
    expectedRPID: args.expectedRPID,
    requireUserVerification: args.requireUserVerification,
    credential: {
      id: args.credential.id,
      publicKey: Buffer.from(args.credential.publicKey, "base64url"),
      counter: args.credential.counter,
      transports: args.credential.transports as never,
    },
  });
}
