/**
 * Access portal contract: real HTTP against the composed API app.
 *
 * Covers the paths the /access page depends on:
 *  - provider discovery (Google enabled only when configured)
 *  - password register/login issuing the httpOnly `yra_session` cookie
 *  - `/api/auth/me` reading that cookie, logout clearing it
 *  - phone OTP end-to-end through the development SMS adapter
 *  - production fail-closed SMS behavior
 *  - Google authorize redirect (state cookie + loopback redirect_uri)
 *  - WebAuthn challenge single-use / expiry and open-redirect guards
 */
import assert from "node:assert/strict";
import { randomBytes, randomInt } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { Express } from "express";

process.env.JWT_SECRET = "ci-test-jwt-secret-key-value-32chars";
process.env.NODE_ENV = "test";
delete process.env.SUPABASE_DATABASE_URL;
delete process.env.GOOGLE_CLIENT_ID;
delete process.env.GOOGLE_CLIENT_SECRET;
delete process.env.KNOUX_GOOGLE_OAUTH_CLIENT_PATH;
delete process.env.GOOGLE_OAUTH_CLIENT_PATH;
delete process.env.WEBAUTHN_ORIGINS;
delete process.env.WEBAUTHN_RP_ID;
delete process.env.TWILIO_ACCOUNT_SID;
delete process.env.TWILIO_AUTH_TOKEN;
delete process.env.TWILIO_FROM;
process.env.AUTH_IDENTITY_FILE = join(tmpdir(), `yra-auth-identities-${process.pid}.json`);

const { createApiApp } = await import("./create-app.js");
const { getIdentityStore } = await import("./auth-identities.js");
const { ChallengeStore } = await import("./auth-passkey.js");
const { safeRedirectPath, loadGoogleClientConfig } = await import("./auth-google.js");
const { normalizePhone, OtpStore } = await import("./auth-phone.js");
const { SESSION_COOKIE } = await import("./cookies.js");

async function withServer(app: Express, run: (base: string) => Promise<void>): Promise<void> {
  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
}

function sessionCookie(response: Response): string {
  const raw = response.headers.getSetCookie?.() ?? [];
  const found = raw.find((value) => value.startsWith(`${SESSION_COOKIE}=`));
  assert.ok(found, `expected a ${SESSION_COOKIE} Set-Cookie header, saw ${JSON.stringify(raw)}`);
  assert.match(found!, /HttpOnly/i);
  assert.match(found!, /SameSite=Lax/i);
  assert.match(found!, /Path=\//i);
  return found!.split(";")[0];
}

test("methods endpoint reports the real, current provider configuration", async () => {
  await withServer(createApiApp(), async (base) => {
    const response = await fetch(`${base}/api/auth/methods`);
    assert.equal(response.status, 200);
    const body = await response.json() as {
      passkey: { enabled: boolean; rpID: string };
      biometric: { enabled: boolean };
      google: { enabled: boolean };
      phone: { enabled: boolean; smsProvider: string };
      password: boolean;
    };
    assert.equal(body.passkey.enabled, true);
    assert.equal(body.biometric.enabled, true);
    assert.equal(body.passkey.rpID, "localhost", "loopback 127.0.0.1 is normalized to the localhost RP ID");
    assert.equal(body.google.enabled, false, "Google must not claim to be available without credentials");
    assert.equal(body.phone.enabled, true);
    assert.equal(body.phone.smsProvider, "dev");
    assert.equal(body.password, true);
  });
});

test("register and legacy login issue an httpOnly session cookie that /me accepts", async () => {
  await withServer(createApiApp(), async (base) => {
    const unique = `portal-${randomBytes(4).toString("hex")}`;
    const registered = await fetch(`${base}/api/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: unique, email: `${unique}@example.com`, password: "long-enough-pass" }),
    });
    assert.equal(registered.status, 201);
    const cookie = sessionCookie(registered);

    const me = await fetch(`${base}/api/auth/me`, { headers: { cookie } });
    assert.equal(me.status, 200);
    const meBody = await me.json() as { user: { username: string; password?: string; providers: string[] } | null };
    assert.equal(meBody.user?.username, unique);
    assert.equal(meBody.user?.password, undefined, "password hashes must never leave the server");
    assert.deepEqual(meBody.user?.providers, []);

    const anonymous = await fetch(`${base}/api/auth/me`);
    assert.equal(anonymous.status, 200);
    assert.equal(((await anonymous.json()) as { user: unknown }).user, null);

    const login = await fetch(`${base}/api/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: `${unique}@example.com`, password: "long-enough-pass" }),
    });
    assert.equal(login.status, 200);
    sessionCookie(login);

    const logout = await fetch(`${base}/api/auth/logout`, { method: "POST", headers: { cookie } });
    assert.equal(logout.status, 200);
    const cleared = (logout.headers.getSetCookie?.() ?? []).find((value) => value.startsWith(`${SESSION_COOKIE}=`));
    assert.ok(cleared, "logout must clear the session cookie");
    assert.match(cleared!, /Expires=Thu, 01 Jan 1970|Max-Age=0/i);

    // The cookie is a signed stateless JWT: logout instructs the browser to
    // drop it, and does not pretend to revoke an already-issued signature.
    const profile = await fetch(`${base}/api/user/profile`, { headers: { authorization: "Bearer demo-token" } });
    assert.equal(profile.status, 403);
  });
});

test("linked providers are a distinct set, never one row per credential", async () => {
  await withServer(createApiApp(), async (base) => {
    const unique = `passkey-set-${randomBytes(4).toString("hex")}`;
    const registered = await fetch(`${base}/api/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: unique, email: `${unique}@example.com`, password: "long-enough-pass" }),
    });
    assert.equal(registered.status, 201);
    const cookie = sessionCookie(registered);
    const { user } = (await registered.json()) as { user: { id: number } };
    assert.equal(typeof user.id, "number", "register must return the persisted user id");

    // A reader can enrol two passkeys (e.g. phone + laptop). Both identities
    // point at the same account, but the linked-methods list is a set of
    // provider *types* — passkey must appear exactly once.
    const identities = getIdentityStore();
    await identities.add({ provider: "passkey", providerAccountId: `cred-a-${unique}`, userId: user.id });
    await identities.add({ provider: "passkey", providerAccountId: `cred-b-${unique}`, userId: user.id });

    const me = await fetch(`${base}/api/auth/me`, { headers: { cookie } });
    assert.equal(me.status, 200);
    const meBody = (await me.json()) as { user: { providers: string[] } };
    assert.deepEqual(
      meBody.user.providers,
      ["passkey"],
      "two passkey credentials must collapse to a single provider entry",
    );
  });
});

test("phone OTP works end-to-end in dev and links a phone identity to a session", async () => {
  await withServer(createApiApp(), async (base) => {
    const phone = `+2010${String(randomInt(10_000_000, 99_999_999))}`;

    const sent = await fetch(`${base}/api/auth/phone/send`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ phone }),
    });
    assert.equal(sent.status, 200);
    const sentBody = await sent.json() as { ok: boolean; dev: boolean; provider: string; expiresInMs: number };
    assert.equal(sentBody.ok, true);
    assert.equal(sentBody.dev, true);
    assert.equal(sentBody.provider, "dev-console");
    assert.ok(sentBody.expiresInMs > 0);
    assert.equal(JSON.stringify(sentBody).includes("code"), false, "the send response must not leak the OTP");

    const resend = await fetch(`${base}/api/auth/phone/send`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ phone }),
    });
    assert.equal(resend.status, 429);
    const resendBody = await resend.json() as { message: string; retryAfterMs: number };
    assert.equal(resendBody.message, "otp_resend_cooldown");
    assert.ok(resendBody.retryAfterMs > 0);

    const dev = await fetch(`${base}/api/auth/phone/dev-code?phone=${encodeURIComponent(phone)}`);
    assert.equal(dev.status, 200);
    const { code } = await dev.json() as { code: string };
    assert.match(code, /^\d{6}$/);

    const wrong = await fetch(`${base}/api/auth/phone/verify`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ phone, code: code === "000000" ? "111111" : "000000" }),
    });
    assert.equal(wrong.status, 401);
    assert.equal(((await wrong.json()) as { message: string }).message, "otp_wrong");

    const verified = await fetch(`${base}/api/auth/phone/verify`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ phone, code }),
    });
    assert.equal(verified.status, 200);
    const cookie = sessionCookie(verified);
    const verifiedBody = await verified.json() as { user: { email: string; password?: string } };
    assert.equal(verifiedBody.user.password, undefined);
    assert.match(verifiedBody.user.email, /@accounts\.yarasoolallah\.local$/);

    const me = await fetch(`${base}/api/auth/me`, { headers: { cookie } });
    const meBody = await me.json() as { user: { providers: string[] } };
    assert.ok(meBody.user.providers.includes("phone"));
  });
});

test("production refuses to issue OTPs without a real SMS provider", async () => {
  await withServer(createApiApp(), async (base) => {
    const phone = `+2015${String(randomInt(10_000_000, 99_999_999))}`;
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    try {
      const sent = await fetch(`${base}/api/auth/phone/send`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      assert.equal(sent.status, 503);
      assert.equal(((await sent.json()) as { message: string }).message, "sms_provider_not_configured");

      const dev = await fetch(`${base}/api/auth/phone/dev-code?phone=${encodeURIComponent(phone)}`);
      assert.equal(dev.status, 404);

      // The visible button must not promise what the server refuses to deliver.
      const methods = await fetch(`${base}/api/auth/methods`);
      const methodsBody = await methods.json() as { phone: { enabled: boolean; smsProvider: string } };
      assert.equal(methodsBody.phone.smsProvider, "none");
      assert.equal(methodsBody.phone.enabled, false);
    } finally {
      process.env.NODE_ENV = previous;
    }
  });
});

test("Google start redirects to the authorize endpoint with state + loopback callback", async () => {
  const previous = {
    id: process.env.GOOGLE_CLIENT_ID,
    secret: process.env.GOOGLE_CLIENT_SECRET,
  };
  process.env.GOOGLE_CLIENT_ID = "test-client-id.apps.googleusercontent.com";
  process.env.GOOGLE_CLIENT_SECRET = "test-client-secret";
  try {
    await withServer(createApiApp(), async (base) => {
      const start = await fetch(`${base}/api/auth/google/start?redirect=${encodeURIComponent("/library")}`, {
        redirect: "manual",
      });
      assert.equal(start.status, 302);
      const location = new URL(start.headers.get("location") ?? "");
      assert.equal(location.origin, "https://accounts.google.com");
      assert.equal(location.searchParams.get("client_id"), "test-client-id.apps.googleusercontent.com");
      assert.equal(location.searchParams.get("response_type"), "code");
      assert.equal(location.searchParams.get("scope"), "openid email profile");
      assert.ok(location.searchParams.get("state"));
      assert.match(location.searchParams.get("redirect_uri") ?? "", /\/api\/auth\/google\/callback$/);
      const cookies = (start.headers.getSetCookie?.() ?? []).join("\n");
      assert.match(cookies, /yra_oauth_state=/);

      const badCallback = await fetch(`${base}/api/auth/google/callback?code=abc&state=forged`, {
        redirect: "manual",
      });
      assert.equal(badCallback.status, 302);
      assert.match(badCallback.headers.get("location") ?? "", /^\/access\?auth_error=invalid_state$/);

      const methods = await (await fetch(`${base}/api/auth/methods`)).json() as { google: { enabled: boolean } };
      assert.equal(methods.google.enabled, true);

      const realFetch = globalThis.fetch;
      globalThis.fetch = async (_input, _init) => {
        if (String(_input).includes("/api/auth/google/callback")) return realFetch(_input, _init);
        if (String(_input).includes("openidconnect.googleapis.com")) {
          return Response.json({ sub: "google-unverified-user", email: "unverified@example.com", email_verified: false });
        }
        return Response.json({ access_token: "test-access-token" });
      };
      try {
        const state = location.searchParams.get("state")!;
        const stateCookie = cookies.match(/yra_oauth_state=([^;]+)/)![1];
        const rejected = await fetch(`${base}/api/auth/google/callback?code=unverified-email&state=${encodeURIComponent(state)}`, {
          headers: { cookie: `yra_oauth_state=${stateCookie}` },
          redirect: "manual",
        });
        assert.equal(rejected.status, 302);
        assert.match(rejected.headers.get("location") ?? "", /auth_error=google_email_not_verified/);
        assert.equal((rejected.headers.getSetCookie?.() ?? []).some((value) => value.startsWith("yra_session=")), false);
      } finally {
        globalThis.fetch = realFetch;
      }
    });
  } finally {
    for (const [key, value] of [
      ["GOOGLE_CLIENT_ID", previous.id],
      ["GOOGLE_CLIENT_SECRET", previous.secret],
    ] as const) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("Google OAuth default redirect keeps the public origin and never invents a port", () => {
  const previous = {
    id: process.env.GOOGLE_CLIENT_ID,
    secret: process.env.GOOGLE_CLIENT_SECRET,
    redirect: process.env.GOOGLE_REDIRECT_URI,
    appDomain: process.env.APP_DOMAIN,
    port: process.env.PORT,
  };
  process.env.GOOGLE_CLIENT_ID = "test-client-id.apps.googleusercontent.com";
  process.env.GOOGLE_CLIENT_SECRET = "test-client-secret";
  delete process.env.GOOGLE_REDIRECT_URI;
  delete process.env.APP_DOMAIN;
  delete process.env.PORT;
  try {
    // Vercel terminates TLS at the proxy: req.protocol is http, the forwarded
    // header is https, and the host must not inherit the local dev port.
    const proxied = loadGoogleClientConfig({
      host: "ya-rasool-allah.vercel.app",
      protocol: "http",
      forwardedProto: "https",
    });
    assert.equal(
      proxied?.redirectUri,
      "https://ya-rasool-allah.vercel.app/api/auth/google/callback",
    );

    const explicitPort = loadGoogleClientConfig({ host: "example.com:8443", protocol: "https" });
    assert.equal(explicitPort?.redirectUri, "https://example.com:8443/api/auth/google/callback");

    const local = loadGoogleClientConfig({ host: "localhost", protocol: "http" });
    assert.equal(local?.redirectUri, "http://localhost:3000/api/auth/google/callback");

    process.env.GOOGLE_REDIRECT_URI = "https://app.example/api/auth/google/callback";
    const overridden = loadGoogleClientConfig({ host: "ignored.example", protocol: "http" });
    assert.equal(overridden?.redirectUri, "https://app.example/api/auth/google/callback");
  } finally {
    for (const [key, value] of [
      ["GOOGLE_CLIENT_ID", previous.id],
      ["GOOGLE_CLIENT_SECRET", previous.secret],
      ["GOOGLE_REDIRECT_URI", previous.redirect],
      ["APP_DOMAIN", previous.appDomain],
      ["PORT", previous.port],
    ] as const) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("WebAuthn challenges are single-use and expire", () => {
  let now = 1_000_000;
  const store = new ChallengeStore(() => now);
  const first = store.issue({ type: "registration", mode: "passkey", displayName: "أحمد" });
  assert.match(first.challenge, /^[A-Za-z0-9_-]{40,}$/, "challenge must be base64url");
  assert.equal(store.consume(first.challenge)?.displayName, "أحمد");
  assert.equal(store.consume(first.challenge), null, "a used challenge must never be accepted twice");

  const second = store.issue({ type: "authentication", mode: "biometric" });
  now += 5 * 60 * 1000 + 1;
  assert.equal(store.consume(second.challenge), null, "expired challenges must be rejected");
});

test("passkey options and verifier share the exact re-encoded challenge", async () => {
  await withServer(createApiApp(), async (base) => {
    const optionsResponse = await fetch(`${base}/api/auth/passkey/register/options`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "passkey", displayName: "مختبر" }),
    });
    assert.equal(optionsResponse.status, 200);
    const { options } = await optionsResponse.json() as { options: { challenge: string } };
    assert.match(options.challenge, /^[A-Za-z0-9_-]{40,}$/);

    const clientData = {
      type: "webauthn.create",
      challenge: options.challenge,
      origin: base,
      crossOrigin: false,
    };
    const fakeResponse = {
      id: "AAAA",
      rawId: "AAAA",
      type: "public-key",
      clientExtensionResults: {},
      response: {
        clientDataJSON: Buffer.from(JSON.stringify(clientData)).toString("base64url"),
        attestationObject: Buffer.from("not-a-real-attestation").toString("base64url"),
        transports: ["internal"],
      },
    };
    const verify = await fetch(`${base}/api/auth/passkey/register/verify`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ response: fakeResponse, mode: "passkey" }),
    });
    const verifyBody = await verify.json() as { message: string };
    assert.equal(verify.status, 400);
    assert.notEqual(
      verifyBody.message,
      "challenge_not_found_or_used",
      "the challenge issued by options must be findable by verify",
    );

    const replay = await fetch(`${base}/api/auth/passkey/register/verify`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ response: fakeResponse, mode: "passkey" }),
    });
    assert.equal(((await replay.json()) as { message: string }).message, "challenge_not_found_or_used");
  });
});

test("OTP store hashes codes, locks after five attempts, and honours cooldown", () => {
  const now = 5_000_000;
  const store = new OtpStore();
  const issued = store.issue("+201234567890", now);
  assert.ok("code" in issued);
  const code = "code" in issued ? issued.code : "";
  assert.match(code, /^\d{6}$/);
  assert.ok(store.ttlMs("+201234567890", now) > 0);
  assert.ok(store.resendCooldownMs("+201234567890", now) > 0);
  assert.equal(store.verify("+201234567890", "000000", now), code === "000000");
  assert.equal(store.verify("+201234567890", code, now), true);
  assert.equal(store.verify("+201234567890", code, now), false, "a consumed code is gone");

  const locked = store.issue("+201999999999", now);
  if ("code" in locked) {
    for (let i = 0; i < 5; i += 1) store.verify("+201999999999", "xxxxxx", now);
    assert.throws(() => store.verify("+201999999999", locked.code, now), /otp_too_many_attempts/);
  }
});

test("phone normalization and post-login redirects reject unsafe input", () => {
  assert.equal(normalizePhone("+20 10 1234 5678"), "+201012345678");
  assert.equal(normalizePhone("(010) 1234-5678"), null);
  assert.equal(normalizePhone("++201012345678"), null);

  assert.equal(safeRedirectPath("/library?work=1"), "/library?work=1");
  assert.equal(safeRedirectPath("https://evil.example"), "/");
  assert.equal(safeRedirectPath("//evil.example"), "/");
  assert.equal(safeRedirectPath("/\\evil.example"), "/");
  assert.equal(safeRedirectPath(undefined), "/");
});
