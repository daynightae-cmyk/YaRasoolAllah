/**
 * Access-portal auth client. Talks to the same-origin API mounted by
 * server/auth-routes.ts. Sessions persist via an httpOnly cookie set by the
 * server; the legacy bearer token is kept for API compatibility.
 */
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { apiUrl } from "./api-origin";

export type PasskeyMode = "passkey" | "biometric";

export type AuthMethods = {
  passkey: { enabled: boolean; rpID: string };
  biometric: { enabled: boolean };
  google: { enabled: boolean };
  phone: { enabled: boolean; smsProvider: "twilio" | "dev" | "none" };
  password: boolean;
};

export type AuthUser = {
  id: number;
  username: string;
  email: string;
  providers?: string[];
  [key: string]: unknown;
};

async function apiError(res: Response): Promise<Error> {
  try {
    const body = (await res.json()) as { message?: string };
    return new Error(body.message ?? `request_failed_${res.status}`);
  } catch {
    return new Error(`request_failed_${res.status}`);
  }
}

async function postJson<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(apiUrl(path), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw await apiError(res);
  return (await res.json()) as T;
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(apiUrl(path), { credentials: "same-origin" });
  if (!res.ok) throw await apiError(res);
  return (await res.json()) as T;
}

export function webauthnSupported(): boolean {
  return typeof window !== "undefined" && !!window.PublicKeyCredential;
}

export function platformAuthenticatorLikely(): Promise<boolean> {
  if (!webauthnSupported()) return Promise.resolve(false);
  return window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().catch(() => false);
}

export const authApi = {
  methods: () => getJson<AuthMethods>("/api/auth/methods"),
  me: () => getJson<{ user: AuthUser | null }>("/api/auth/me"),
  logout: () => postJson<{ ok: boolean }>("/api/auth/logout"),

  googleSignIn(redirect = "/") {
    window.location.href = apiUrl(`/api/auth/google/start?redirect=${encodeURIComponent(redirect)}`);
  },

  async passkeyRegister(displayName: string, mode: PasskeyMode = "passkey") {
    const { options } = await postJson<{ options: Parameters<typeof startRegistration>[0]["optionsJSON"]; mode: PasskeyMode }>(
      "/api/auth/passkey/register/options",
      { displayName, mode },
    );
    const attestation = await startRegistration({ optionsJSON: options });
    return postJson<{ ok: boolean; user: AuthUser; created?: boolean }>("/api/auth/passkey/register/verify", {
      response: attestation,
      mode,
    });
  },

  async passkeyLogin(mode: PasskeyMode = "passkey") {
    const { options } = await postJson<{ options: Parameters<typeof startAuthentication>[0]["optionsJSON"]; mode: PasskeyMode }>(
      "/api/auth/passkey/login/options",
      { mode },
    );
    const assertion = await startAuthentication({ optionsJSON: options });
    return postJson<{ ok: boolean; user: AuthUser }>("/api/auth/passkey/login/verify", {
      response: assertion,
      mode,
    });
  },

  phoneSend(phone: string) {
    return postJson<{ ok: boolean; phone: string; expiresInMs: number; provider: string; dev?: boolean }>(
      "/api/auth/phone/send",
      { phone },
    );
  },

  /** Development-only helper; the server returns 404 in production. */
  phoneDevCode(phone: string) {
    return getJson<{ phone: string; code: string; ttlMs: number }>(
      `/api/auth/phone/dev-code?phone=${encodeURIComponent(phone)}`,
    );
  },

  phoneVerify(phone: string, code: string) {
    return postJson<{ ok: boolean; user: AuthUser }>("/api/auth/phone/verify", { phone, code });
  },

  /** Legacy email+password login (also sets the session cookie server-side). */
  async passwordLogin(email: string, password: string) {
    const res = await fetch(apiUrl("/api/login"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) throw await apiError(res);
    return (await res.json()) as { token: string; user: AuthUser };
  },
};
