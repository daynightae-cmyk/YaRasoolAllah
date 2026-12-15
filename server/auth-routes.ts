/**
 * Access-portal auth routes: session, Google OAuth, WebAuthn passkeys,
 * phone OTP. Mounted by create-app.ts before the API 404 handler.
 *
 * Everything here fails closed and never leaks secrets: Google client secret
 * stays server-side, OTPs are stored hashed, passkey challenges are single-use.
 */
import { randomBytes } from "node:crypto";
import type { Express, Request } from "express";
import { z } from "zod";
import {
  authenticateToken,
  hashPassword,
  revokeToken,
  signAccessToken,
  verifyAccessToken,
  type AuthUser,
} from "./auth.js";
import { getIdentityStore, type AuthIdentity, type PasskeyCredential } from "./auth-identities.js";
import {
  clearCookie,
  clearSessionCookie,
  issueSessionCookie,
  OAUTH_STATE_COOKIE,
  parseCookies,
  readSessionToken,
  setShortLivedCookie,
} from "./auth-session.js";
import {
  buildAuthorizeUrl,
  exchangeCodeForTokens,
  fetchGoogleUserInfo,
  isGoogleConfigured,
  loadGoogleClientConfig,
  newNonce,
  safeRedirectPath,
  signOAuthState,
  verifyOAuthState,
} from "./auth-google.js";
import {
  buildAuthenticationOptions,
  buildRegistrationOptions,
  ChallengeStore,
  extractChallenge,
  verifyAuthentication,
  verifyRegistration,
  webauthnOrigins,
  webauthnRpId,
} from "./auth-passkey.js";
import {
  getDevCode,
  getSmsAdapter,
  normalizePhone,
  otpMessageAr,
  OtpStore,
  smsProviderName,
} from "./auth-phone.js";
import { rateLimit } from "./rate-limit.js";
import { storage } from "./storage.js";
import { isProduction } from "./env.js";

const challengeStore = new ChallengeStore();
const otpStore = new OtpStore();

const phoneWindow = rateLimit({ windowMs: 60_000, max: 6 });
const verifyWindow = rateLimit({ windowMs: 60_000, max: 10 });
const passkeyWindow = rateLimit({ windowMs: 60_000, max: 12 });

function publicUser(user: Record<string, unknown> & { password?: string }) {
  const { password: _password, ...safe } = user;
  return safe;
}

function sessionUser(req: Request): AuthUser | null {
  const header = req.headers.authorization;
  const bearer = header?.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
  const token = bearer || readSessionToken(req) || "";
  if (!token) return null;
  try {
    return verifyAccessToken(token);
  } catch {
    return null;
  }
}

function slugify(value: string): string {
  const base = value
    .toLowerCase()
    .replace(/[^\p{L}0-9]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
  return base || "user";
}

async function uniqueUsername(base: string): Promise<string> {
  let candidate = slugify(base);
  let suffix = 2;
  while (await storage.getUserByUsername(candidate)) {
    candidate = `${slugify(base)}-${suffix}`;
    suffix += 1;
    if (suffix > 999) candidate = `user-${randomBytes(4).toString("hex")}`;
  }
  return candidate;
}

async function findOrCreateUser(args: {
  email?: string;
  phone?: string;
  displayName?: string;
  provider: AuthIdentity["provider"];
  providerAccountId: string;
}): Promise<{ user: { id: number; username: string; email: string }; identity: AuthIdentity; created: boolean }> {
  const identities = getIdentityStore();
  const existing = await identities.findByProviderAccount(args.provider, args.providerAccountId);
  if (existing) {
    const user = await storage.getUser(existing.userId);
    if (user) return { user, identity: existing, created: false };
  }
  if (args.email) {
    const byEmail = await storage.getUserByEmail(args.email);
    const linked = await identities.findByEmail(args.email);
    if (byEmail) {
      const identity =
        linked ??
        (await identities.add({
          provider: args.provider,
          providerAccountId: args.providerAccountId,
          userId: byEmail.id,
          email: args.email,
          phone: args.phone,
          displayName: args.displayName,
        }));
      return { user: byEmail, identity, created: false };
    }
  }
  if (args.phone) {
    const linked = await identities.findByPhone(args.phone);
    if (linked) {
      const user = await storage.getUser(linked.userId);
      if (user) return { user, identity: linked, created: false };
    }
  }
  const username = await uniqueUsername(args.displayName || args.email?.split("@")[0] || args.phone || "user");
  const email =
    args.email ??
    `${args.provider}-${randomBytes(8).toString("hex")}@accounts.yarasoolallah.local`;
  const user = await storage.createUser({
    username,
    email,
    password: await hashPassword(randomBytes(24).toString("hex")),
  });
  const identity = await identities.add({
    provider: args.provider,
    providerAccountId: args.providerAccountId,
    userId: user.id,
    email: args.email,
    phone: args.phone,
    displayName: args.displayName,
  });
  return { user, identity, created: true };
}

const passkeyModeSchema = z.enum(["passkey", "biometric"]);
const displayNameSchema = z.string().trim().min(2).max(60);

const phoneBodySchema = z.object({ phone: z.string().min(6).max(20) });
const verifyBodySchema = z.object({ phone: z.string().min(6).max(20), code: z.string().trim().regex(/^\d{6}$/) });

export function registerAuthRoutes(app: Express): void {
  app.get("/api/auth/methods", (req, res) => {
    // A visible button must work: the phone tab is only advertised when an SMS
    // provider can actually deliver the code. In production without Twilio the
    // provider resolves to "none" and `/api/auth/phone/send` answers 503, so
    // advertising `enabled: true` there would be a promise the server cannot keep.
    const smsProvider = smsProviderName();
    res.json({
      passkey: { enabled: true, rpID: webauthnRpId(req) },
      biometric: { enabled: true },
      google: { enabled: isGoogleConfigured({ host: req.get("host"), protocol: req.protocol }) },
      phone: { enabled: smsProvider !== "none", smsProvider },
      password: true,
    });
  });

  app.get("/api/auth/me", async (req, res) => {
    const session = sessionUser(req);
    if (!session) {
      res.json({ user: null });
      return;
    }
    const user = await storage.getUser(session.userId);
    if (!user) {
      res.json({ user: null });
      return;
    }
    // The linked-methods list is a set of provider *types*. A reader can hold
    // several passkey credentials (one per device); without de-duplication that
    // surfaced as "مفتاح المرور · مفتاح المرور" in the header. Report each
    // linked method once, in link order.
    const providers = [
      ...new Set(
        (await getIdentityStore().listForUser(user.id)).map((identity) => identity.provider),
      ),
    ];
    res.json({ user: { ...publicUser(user), providers } });
  });

  app.post("/api/auth/logout", (req, res) => {
    // Revoke the exact token the caller presented (bearer or session cookie)
    // so it cannot be replayed even though the JWT is otherwise still valid.
    const header = req.headers.authorization;
    const bearer = header?.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
    const token = bearer || readSessionToken(req) || "";
    if (token) {
      revokeToken(token);
    }
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  /**
   * Rotate a still-valid session: issue a fresh token and revoke the presented
   * one. This is the browser/native refresh path that lets the short access
   * token be renewed without a password, while a leaked old token dies at once.
   */
  app.post("/api/auth/refresh", (req, res) => {
    const header = req.headers.authorization;
    const bearer = header?.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
    const token = bearer || readSessionToken(req) || "";
    if (!token) {
      res.status(401).json({ message: "Access token required" });
      return;
    }
    try {
      const session = verifyAccessToken(token);
      revokeToken(token);
      const next = issueSessionCookie(res, session);
      res.json({ ok: true, token: next });
    } catch {
      res.status(401).json({ message: "Invalid token" });
    }
  });

  /** Exchange a legacy bearer token for an httpOnly session cookie. */
  app.post("/api/auth/session", (req, res) => {
    const header = req.headers.authorization;
    const token = header?.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
    if (!token) {
      res.status(401).json({ message: "Access token required" });
      return;
    }
    try {
      const session = verifyAccessToken(token);
      issueSessionCookie(res, session);
      res.json({ ok: true });
    } catch {
      res.status(401).json({ message: "Invalid token" });
    }
  });

  /* ------------------------------ Google OAuth ----------------------------- */

  app.get("/api/auth/google/start", (req, res) => {
    const config = loadGoogleClientConfig({
      host: req.get("host"),
      protocol: req.protocol,
      forwardedProto: req.get("x-forwarded-proto"),
    });
    if (!config) {
      res.status(501).json({
        configured: false,
        message: "Google OAuth is not configured on this server (set GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET or KNOUX_GOOGLE_OAUTH_CLIENT_PATH).",
      });
      return;
    }
    const redirect = safeRedirectPath(typeof req.query.redirect === "string" ? req.query.redirect : "/");
    const state = signOAuthState({ nonce: newNonce(), redirect });
    setShortLivedCookie(res, OAUTH_STATE_COOKIE, state, 600);
    res.redirect(302, buildAuthorizeUrl(config, state));
  });

  app.get("/api/auth/google/callback", async (req, res) => {
    const fail = (code: string) => res.redirect(302, `/access?auth_error=${encodeURIComponent(code)}`);
    const config = loadGoogleClientConfig({
      host: req.get("host"),
      protocol: req.protocol,
      forwardedProto: req.get("x-forwarded-proto"),
    });
    if (!config) return fail("google_not_configured");
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const stateParam = typeof req.query.state === "string" ? req.query.state : "";
    const stateCookie = parseCookies(req)[OAUTH_STATE_COOKIE];
    const state = verifyOAuthState(stateParam) && stateParam === stateCookie ? verifyOAuthState(stateParam) : null;
    clearCookie(res, OAUTH_STATE_COOKIE);
    if (!code || !state) return fail("invalid_state");
    try {
      const tokens = await exchangeCodeForTokens(config, code);
      const info = await fetchGoogleUserInfo(tokens.access_token);
      if (!info.email) return fail("google_no_email");
      if (info.email_verified !== true) return fail("google_email_not_verified");
      const { user, identity } = await findOrCreateUser({
        email: info.email.toLowerCase(),
        displayName: info.name,
        provider: "google",
        providerAccountId: info.sub,
      });
      identity.email = info.email.toLowerCase();
      if (info.name) identity.displayName = info.name;
      issueSessionCookie(res, { userId: user.id, username: user.username });
      res.redirect(302, safeRedirectPath(state.redirect) + (safeRedirectPath(state.redirect).includes("?") ? "&" : "?") + "auth=google");
    } catch (error) {
      const message = error instanceof Error ? error.message : "google_oauth_failed";
      return fail(message);
    }
  });

  /* ------------------------------ Passkeys --------------------------------- */

  app.post("/api/auth/passkey/register/options", passkeyWindow, async (req, res) => {
    try {
      const mode = passkeyModeSchema.catch("passkey").parse(req.body?.mode ?? "passkey");
      const displayName = displayNameSchema.catch("").parse(req.body?.displayName ?? "");
      const session = sessionUser(req);
      const rpID = webauthnRpId(req);
      const identities = getIdentityStore();
      const exclude = session
        ? (await identities.listForUser(session.userId))
            .filter((i) => i.provider === "passkey")
            .map((i) => i.providerAccountId)
        : [];
      const resolvedName = displayName || `ضيف ${randomBytes(2).toString("hex")}`;
      const options = await buildRegistrationOptions({
        rpID,
        mode,
        displayName: resolvedName,
        userId: session?.userId,
        excludeCredentialIds: exclude,
      });
      // The library re-encodes string challenges; key the record by the exact
      // base64url value the browser will sign, or verification can never match.
      challengeStore.store(options.challenge, { type: "registration", mode, displayName: resolvedName, userId: session?.userId });
      res.json({ options, mode });
    } catch {
      res.status(500).json({ message: "passkey_options_failed" });
    }
  });

  app.post("/api/auth/passkey/register/verify", passkeyWindow, async (req, res) => {
    try {
      const response = req.body?.response as Parameters<typeof verifyRegistration>[0]["response"];
      if (!response || typeof response !== "object") {
        res.status(400).json({ message: "missing_response" });
        return;
      }
      const challenge = extractChallenge(response);
      const record = challenge ? challengeStore.consume(challenge) : null;
      if (!record || record.type !== "registration") {
        res.status(400).json({ message: "challenge_not_found_or_used" });
        return;
      }
      const rpID = webauthnRpId(req);
      const origins = webauthnOrigins(req);
      const verification = await verifyRegistration({
        response,
        expectedChallenge: challenge!,
        expectedOrigin: origins,
        expectedRPID: rpID,
        requireUserVerification: record.mode === "biometric",
      });
      const { registrationInfo } = verification;
      if (!registrationInfo) {
        res.status(400).json({ message: "registration_failed" });
        return;
      }
      const credential: PasskeyCredential = {
        id: registrationInfo.credential.id,
        publicKey: Buffer.from(registrationInfo.credential.publicKey).toString("base64url"),
        counter: registrationInfo.credential.counter,
        transports: registrationInfo.credential.transports,
        deviceType: registrationInfo.credentialDeviceType,
        backedUp: registrationInfo.credentialBackedUp,
        createdAt: new Date().toISOString(),
      };
      let userId = record.userId;
      let displayName = record.displayName;
      if (!userId) {
        const username = await uniqueUsername(displayName || "passkey-user");
        const user = await storage.createUser({
          username,
          email: `passkey-${randomBytes(8).toString("hex")}@accounts.yarasoolallah.local`,
          password: await hashPassword(randomBytes(24).toString("hex")),
        });
        userId = user.id;
        displayName = displayName || user.username;
      }
      const identities = getIdentityStore();
      const existing = await identities.findByProviderAccount("passkey", credential.id);
      if (existing && existing.userId !== userId) {
        res.status(409).json({ message: "credential_already_linked" });
        return;
      }
      if (!existing) {
        await identities.add({
          provider: "passkey",
          providerAccountId: credential.id,
          userId,
          displayName,
          credential,
        });
      } else {
        await identities.attachCredential(credential.id, credential);
      }
      const user = await storage.getUser(userId);
      if (!user) {
        res.status(404).json({ message: "user_not_found" });
        return;
      }
      issueSessionCookie(res, { userId: user.id, username: user.username });
      res.json({ ok: true, user: publicUser(user), created: !record.userId });
    } catch (error) {
      const message = error instanceof Error ? error.message : "passkey_verify_failed";
      res.status(400).json({ message });
    }
  });

  app.post("/api/auth/passkey/login/options", passkeyWindow, async (req, res) => {
    try {
      const mode = passkeyModeSchema.catch("passkey").parse(req.body?.mode ?? "passkey");
      const rpID = webauthnRpId(req);
      const options = await buildAuthenticationOptions({ rpID, mode });
      challengeStore.store(options.challenge, { type: "authentication", mode });
      res.json({ options, mode });
    } catch {
      res.status(500).json({ message: "passkey_options_failed" });
    }
  });

  app.post("/api/auth/passkey/login/verify", passkeyWindow, async (req, res) => {
    try {
      const response = req.body?.response as Parameters<typeof verifyAuthentication>[0]["response"];
      const mode = passkeyModeSchema.catch("passkey").parse(req.body?.mode ?? "passkey");
      if (!response || typeof response !== "object") {
        res.status(400).json({ message: "missing_response" });
        return;
      }
      const challenge = extractChallenge(response);
      const record = challenge ? challengeStore.consume(challenge) : null;
      if (!record || record.type !== "authentication") {
        res.status(400).json({ message: "challenge_not_found_or_used" });
        return;
      }
      const identities = getIdentityStore();
      const identity = await identities.findByProviderAccount("passkey", response.id);
      if (!identity?.credential) {
        res.status(404).json({ message: "unknown_credential" });
        return;
      }
      const rpID = webauthnRpId(req);
      const origins = webauthnOrigins(req);
      const verification = await verifyAuthentication({
        response,
        expectedChallenge: challenge!,
        expectedOrigin: origins,
        expectedRPID: rpID,
        requireUserVerification: mode === "biometric",
        credential: identity.credential,
      });
      await identities.touchCredential(response.id, verification.authenticationInfo.newCounter);
      const user = await storage.getUser(identity.userId);
      if (!user) {
        res.status(404).json({ message: "user_not_found" });
        return;
      }
      issueSessionCookie(res, { userId: user.id, username: user.username });
      res.json({ ok: true, user: publicUser(user) });
    } catch (error) {
      const message = error instanceof Error ? error.message : "passkey_verify_failed";
      res.status(400).json({ message });
    }
  });

  /* ------------------------------ Phone OTP -------------------------------- */

  app.post("/api/auth/phone/send", phoneWindow, (req, res) => {
    const parsed = phoneBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: "invalid_phone" });
      return;
    }
    const phone = normalizePhone(parsed.data.phone);
    if (!phone) {
      res.status(400).json({ message: "invalid_phone", hint: "E.164 format required, e.g. +201234567890" });
      return;
    }
    const adapter = getSmsAdapter();
    if (!adapter || (adapter.name !== "twilio" && isProduction())) {
      res.status(503).json({ message: "sms_provider_not_configured" });
      return;
    }
    const result = otpStore.issue(phone);
    if ("retryAfterMs" in result) {
      res.status(429).json({ message: "otp_resend_cooldown", retryAfterMs: result.retryAfterMs });
      return;
    }
    const message = otpMessageAr(result.code);
    adapter
      .send(phone, message)
      .then(() => {
        res.json({ ok: true, phone, expiresInMs: otpStore.ttlMs(phone), provider: adapter.name, dev: adapter.name === "dev-console" });
      })
      .catch((error: unknown) => {
        const msg = error instanceof Error ? error.message : "sms_send_failed";
        res.status(502).json({ message: msg });
      });
  });

  app.post("/api/auth/phone/verify", verifyWindow, async (req, res) => {
    const parsed = verifyBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: "invalid_input" });
      return;
    }
    const phone = normalizePhone(parsed.data.phone);
    if (!phone) {
      res.status(400).json({ message: "invalid_phone" });
      return;
    }
    let ok = false;
    try {
      ok = otpStore.verify(phone, parsed.data.code);
    } catch (error) {
      const message = error instanceof Error ? error.message : "otp_verify_failed";
      res.status(400).json({ message });
      return;
    }
    if (!ok) {
      res.status(401).json({ message: "otp_wrong" });
      return;
    }
    const { user } = await findOrCreateUser({
      phone,
      displayName: `قارئ ${phone.slice(-4)}`,
      provider: "phone",
      providerAccountId: phone,
    });
    issueSessionCookie(res, { userId: user.id, username: user.username });
    res.json({ ok: true, user: publicUser(user) });
  });

  /** Development-only: read the last OTP for a phone so the flow is testable
   *  without an SMS provider. Hard-disabled in production. */
  app.get("/api/auth/phone/dev-code", (req, res) => {
    if (isProduction() || smsProviderName() === "twilio") {
      res.status(404).json({ message: "not_available" });
      return;
    }
    const phone = typeof req.query.phone === "string" ? normalizePhone(req.query.phone) : null;
    if (!phone) {
      res.status(400).json({ message: "invalid_phone" });
      return;
    }
    const code = getDevCode(phone);
    if (!code) {
      res.status(404).json({ message: "no_code" });
      return;
    }
    res.json({ phone, code, ttlMs: otpStore.ttlMs(phone) });
  });
}

/** Re-export for tests. */
export { challengeStore, otpStore, signAccessToken, authenticateToken };
