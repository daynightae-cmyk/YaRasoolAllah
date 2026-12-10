/**
 * Google OAuth 2.0 (authorization code flow) for the access portal.
 *
 * Credentials come from, in priority order:
 *   1. GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET (+ optional GOOGLE_REDIRECT_URI)
 *   2. A Google client-secrets JSON file at KNOUX_GOOGLE_OAUTH_CLIENT_PATH /
 *      GOOGLE_OAUTH_CLIENT_PATH (the KNOUX desktop client file already on this
 *      machine). Installed-type clients accept loopback redirect URIs, so the
 *      callback is `http(s)://<request host>/api/auth/google/callback`.
 *
 * No secret is ever sent to the browser; the code exchange happens server-side.
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import { getJwtSecret } from "./env.js";

export type GoogleClientConfig = {
  clientId: string;
  clientSecret: string;
  /** Where Google sends the user back to after consent. */
  redirectUri: string;
  authUri: string;
  tokenUri: string;
};

type ClientFileShape = {
  web?: { client_id?: string; client_secret?: string; auth_uri?: string; token_uri?: string; redirect_uris?: string[] };
  installed?: { client_id?: string; client_secret?: string; auth_uri?: string; token_uri?: string; redirect_uris?: string[] };
};

function isLoopbackHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase();
  return (
    normalized === "localhost" ||
    normalized === "127.0.0.1" ||
    normalized === "::1" ||
    normalized === "[::1]"
  );
}

/**
 * Resolve the browser-facing scheme. Vercel terminates TLS at its proxy, so
 * `req.protocol` is "http" unless Express trusts the proxy; the forwarded
 * header is the source of truth there. A forged header cannot open a redirect
 * because Google only accepts exactly registered callback URIs.
 */
export function resolveRequestProtocol(req?: { protocol?: string; forwardedProto?: string }): string {
  const forwarded = req?.forwardedProto?.split(",")[0]?.trim().toLowerCase();
  if (forwarded === "https" || forwarded === "http") return forwarded;
  if (req?.protocol === "https" || process.env.APP_DOMAIN?.startsWith("https")) return "https";
  return "http";
}

function defaultRedirectUri(
  reqHost: string | undefined,
  protocol: string,
  forwardedProto?: string,
): string {
  const effectiveProtocol = resolveRequestProtocol({ protocol, forwardedProto });
  if (!reqHost) {
    return `${effectiveProtocol}://localhost:${process.env.PORT || "3000"}/api/auth/google/callback`;
  }

  let hostname = reqHost;
  let explicitPort = "";
  try {
    const parsed = new URL(`${effectiveProtocol}://${reqHost}`);
    hostname = parsed.hostname;
    explicitPort = parsed.port;
  } catch {
    // Keep the raw host; the authorize endpoint will reject a malformed value.
  }

  // Installed OAuth clients may return to any loopback port. A public host has
  // no such privilege: never invent :3000 for it, and preserve its real port.
  if (isLoopbackHostname(hostname)) {
    return `${effectiveProtocol}://${hostname}:${explicitPort || process.env.PORT || "3000"}/api/auth/google/callback`;
  }
  return `${effectiveProtocol}://${reqHost}/api/auth/google/callback`;
}

export function loadGoogleClientConfig(req?: {
  host?: string;
  protocol?: string;
  forwardedProto?: string;
}): GoogleClientConfig | null {
  const envId = process.env.GOOGLE_CLIENT_ID?.trim();
  const envSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const protocol = resolveRequestProtocol(req);
  if (envId && envSecret) {
    return {
      clientId: envId,
      clientSecret: envSecret,
      redirectUri:
        process.env.GOOGLE_REDIRECT_URI?.trim() ||
        defaultRedirectUri(req?.host, protocol, req?.forwardedProto),
      authUri: "https://accounts.google.com/o/oauth2/auth",
      tokenUri: "https://oauth2.googleapis.com/token",
    };
  }

  const filePath =
    process.env.KNOUX_GOOGLE_OAUTH_CLIENT_PATH?.trim() || process.env.GOOGLE_OAUTH_CLIENT_PATH?.trim();
  if (!filePath) return null;
  try {
    if (!fs.existsSync(filePath)) return null;
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8")) as ClientFileShape;
    const entry = parsed.web ?? parsed.installed;
    if (!entry?.client_id || !entry.client_secret) return null;
    let redirectUri = process.env.GOOGLE_REDIRECT_URI?.trim();
    if (!redirectUri) {
      const listed = entry.redirect_uris ?? [];
      // Web clients must use an exactly-registered URI; installed clients may
      // use any loopback port, which is what local/self-hosted runs need.
      if (parsed.web && listed.length > 0) {
        redirectUri = listed.find((uri) => uri.includes("/api/auth/google/callback")) ?? listed[0];
      } else {
        redirectUri = defaultRedirectUri(req?.host, protocol, req?.forwardedProto);
      }
    }
    return {
      clientId: entry.client_id,
      clientSecret: entry.client_secret,
      redirectUri,
      authUri: entry.auth_uri ?? "https://accounts.google.com/o/oauth2/auth",
      tokenUri: entry.token_uri ?? "https://oauth2.googleapis.com/token",
    };
  } catch {
    return null;
  }
}

export function isGoogleConfigured(req?: { host?: string; protocol?: string }): boolean {
  return loadGoogleClientConfig(req) !== null;
}

const STATE_TTL_SECONDS = 10 * 60;

export type OAuthState = { nonce: string; redirect: string; exp: number };

export function signOAuthState(state: Omit<OAuthState, "exp">): string {
  const payload: OAuthState = { ...state, exp: Math.floor(Date.now() / 1000) + STATE_TTL_SECONDS };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", getJwtSecret()).update(body).digest("base64url");
  return `${body}.${signature}`;
}

export function verifyOAuthState(token: string | undefined): OAuthState | null {
  if (!token) return null;
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;
  const expected = createHmac("sha256", getJwtSecret()).update(body).digest("base64url");
  const providedBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expected);
  if (providedBuf.length !== expectedBuf.length || !timingSafeEqual(providedBuf, expectedBuf)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as OAuthState;
    if (typeof payload.exp !== "number" || payload.exp < Math.floor(Date.now() / 1000)) return null;
    if (typeof payload.nonce !== "string" || typeof payload.redirect !== "string") return null;
    return payload;
  } catch {
    return null;
  }
}

/** Only same-app paths are allowed as post-login redirects (no open redirects). */
export function safeRedirectPath(candidate: string | undefined | null): string {
  if (!candidate) return "/";
  if (!candidate.startsWith("/") || candidate.startsWith("//")) return "/";
  if (candidate.includes("\\")) return "/";
  return candidate;
}

export function buildAuthorizeUrl(config: GoogleClientConfig, state: string, scope = "openid email profile"): string {
  const url = new URL(config.authUri);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", config.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", scope);
  url.searchParams.set("state", state);
  url.searchParams.set("access_type", "online");
  url.searchParams.set("prompt", "select_account");
  url.searchParams.set("include_granted_scopes", "true");
  return url.toString();
}

export type GoogleTokenResponse = {
  access_token: string;
  id_token?: string;
  expires_in?: number;
  token_type?: string;
};

export async function exchangeCodeForTokens(
  config: GoogleClientConfig,
  code: string,
  fetchImpl: typeof fetch = fetch,
): Promise<GoogleTokenResponse> {
  const body = new URLSearchParams({
    code,
    client_id: config.clientId,
    client_secret: config.clientSecret,
    redirect_uri: config.redirectUri,
    grant_type: "authorization_code",
  });
  const response = await fetchImpl(config.tokenUri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: body.toString(),
  });
  if (!response.ok) {
    throw new Error(`google_token_exchange_failed_${response.status}`);
  }
  return (await response.json()) as GoogleTokenResponse;
}

export type GoogleUserInfo = {
  sub: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
};

export async function fetchGoogleUserInfo(
  accessToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<GoogleUserInfo> {
  const response = await fetchImpl("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`google_userinfo_failed_${response.status}`);
  }
  const info = (await response.json()) as GoogleUserInfo;
  if (!info.sub) throw new Error("google_userinfo_missing_sub");
  return info;
}

export function newNonce(): string {
  return randomBytes(16).toString("base64url");
}
