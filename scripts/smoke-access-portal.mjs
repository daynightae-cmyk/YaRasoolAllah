/**
 * Real-browser evidence for the access portal.
 *
 *   node scripts/smoke-access-portal.mjs [baseUrl]
 *
 * Captures desktop/tablet/mobile screenshots, then proves the flows against
 * the live server: phone OTP (dev adapter), passkey registration + passwordless
 * login + platform-biometric verification on a CDP virtual authenticator, the
 * httpOnly session cookie surviving reload, logout, and the once-per-browser
 * entrance ceremony.
 */
/* global document, window */
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const BASE = (process.argv[2] || process.env.YRA_BASE || "http://localhost:3000").replace(/\/$/, "");
const OUT = "artifacts/access-portal";
mkdirSync(OUT, { recursive: true });

const results = [];
const record = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};

async function waitForServer() {
  for (let attempt = 0; attempt < 90; attempt += 1) {
    try {
      const response = await fetch(`${BASE}/api/health`);
      if (response.ok) return;
    } catch {
      // Not up yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`server did not become ready at ${BASE}`);
}

async function serverFacts() {
  const methods = await (await fetch(`${BASE}/api/auth/methods`)).json();
  record("provider discovery", methods.passkey?.enabled === true && methods.password === true, JSON.stringify({
    google: methods.google,
    phone: methods.phone,
    rpID: methods.passkey?.rpID,
  }));

  if (methods.google?.enabled) {
    const start = await fetch(`${BASE}/api/auth/google/start?redirect=%2F`, { redirect: "manual" });
    const location = start.headers.get("location") || "";
    let url = null;
    try { url = new URL(location); } catch { /* asserted below */ }
    record(
      "google authorize redirect",
      start.status === 302 && url?.hostname === "accounts.google.com" && Boolean(url?.searchParams.get("client_id") && url?.searchParams.get("state")),
      url ? `client_id=${(url.searchParams.get("client_id") || "").slice(0, 12)}… redirect_uri=${url.searchParams.get("redirect_uri")}` : `status ${start.status}`,
    );
    const cookies = start.headers.getSetCookie?.() ?? [];
    record("google state cookie", cookies.some((value) => value.startsWith("yra_oauth_state=")), `${cookies.length} cookie(s)`);
  } else {
    record("google authorize redirect", false, "Google is not configured on this server");
  }
}

async function main() {
  await waitForServer();
  await serverFacts();

  const browser = await chromium.launch();
  const errors = [];

  try {
    /* ---------------------------- visual evidence --------------------------- */
    const desktop = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      locale: "ar-EG",
      colorScheme: "dark",
      deviceScaleFactor: 1,
    });
    const page = await desktop.newPage();
    page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(`console: ${message.text()}`);
    });

    await page.goto(`${BASE}/access`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-access-portal="true"]');
    await page.waitForSelector('[data-auth-state]');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${OUT}/access-1440-dark-rtl.png`, fullPage: true });
    record("desktop /access renders", true, "1440×1000");

    const medium = await desktop.newPage();
    await medium.setViewportSize({ width: 768, height: 1024 });
    await medium.goto(`${BASE}/access`, { waitUntil: "domcontentloaded" });
    await medium.waitForSelector('[data-access-portal="true"]');
    await medium.evaluate(() => document.fonts.ready);
    await medium.waitForTimeout(400);
    await medium.screenshot({ path: `${OUT}/access-768-dark-rtl.png`, fullPage: true });
    await medium.close();
    record("tablet /access renders", true, "768×1024");

    const mobileContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      locale: "ar-EG",
    });
    const mobile = await mobileContext.newPage();
    await mobile.goto(`${BASE}/access`, { waitUntil: "domcontentloaded" });
    await mobile.waitForSelector('[data-access-portal="true"]');
    await mobile.evaluate(() => document.fonts.ready);
    await mobile.waitForTimeout(500);
    await mobile.screenshot({ path: `${OUT}/access-390-dark-rtl.png`, fullPage: true });
    const mobileOverflow = await mobile.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    record("mobile /access has no horizontal overflow", mobileOverflow <= 1, `overflow=${mobileOverflow}px`);
    await mobileContext.close();

    /* ------------------------------ phone OTP ------------------------------ */
    await page.getByRole("tab", { name: /رقم الهاتف/ }).click();
    const phone = `+2011${String(Math.floor(1_000_000 + Math.random() * 8_999_999))}`;
    await page.locator('input[inputmode="tel"]').fill(phone);
    await page.getByRole("button", { name: /أرسل رمز التحقق/ }).click();
    await page.waitForSelector("[data-dev-code]", { timeout: 15000 });
    const devCode = await page.getAttribute("[data-dev-code]", "data-dev-code");
    record("phone OTP issued via dev adapter", /^\d{6}$/.test(devCode || ""), `code length ${(devCode || "").length}`);
    await page.click("[data-dev-code]");
    const filled = await page.locator('input[autocomplete="one-time-code"]').inputValue();
    record("dev code chip fills the OTP input", filled === devCode, "6-digit dev code accepted (redacted)");
    await page.getByRole("button", { name: /تحقّق وادخل/ }).click();
    await page.waitForSelector('[data-auth-state="signed-in"]', { timeout: 15000 });
    record("phone OTP signs the reader in", true, "test identity verified (number redacted)");

    let cookies = await desktop.cookies();
    const session = cookies.find((cookie) => cookie.name === "yra_session");
    record("session cookie is httpOnly", Boolean(session?.httpOnly), `sameSite=${session?.sameSite} secure=${session?.secure}`);

    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-auth-state="signed-in"]', { timeout: 15000 });
    record("session survives a full reload", true);
    await page.screenshot({ path: `${OUT}/access-1440-signed-in-rtl.png`, fullPage: true });

    await page.getByRole("button", { name: /تسجيل الخروج/ }).click();
    await page.waitForSelector('[data-auth-state="anonymous"]', { timeout: 15000 });
    record("logout returns to anonymous", true);

    /* ------------------------------- passkeys ------------------------------ */
    const cdp = await desktop.newCDPSession(page);
    await cdp.send("WebAuthn.enable", { enableUI: false });
    const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", {
      options: {
        protocol: "ctap2",
        ctap2Version: "ctap2_1",
        transport: "internal",
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: true,
        automaticPresenceSimulation: true,
      },
    });
    record("virtual platform authenticator attached", Boolean(authenticatorId));

    await page.getByRole("tab", { name: /مفتاح المرور/ }).click();
    await page.getByRole("button", { name: /إنشاء مفتاح جديد/ }).click();
    await page.locator('input[autocomplete="name"]').fill("أحمد الاختبار");
    await page.getByRole("button", { name: /إنشاء مفتاح المرور/ }).click();
    await page.waitForSelector('[data-auth-state="signed-in"]', { timeout: 20000 });
    const credentials = await cdp.send("WebAuthn.getCredentials", { authenticatorId });
    record("passkey registration creates a resident credential", credentials.credentials.length === 1, `count=${credentials.credentials.length}`);
    record("passkey registration signs the reader in", true);

    await page.getByRole("button", { name: /تسجيل الخروج/ }).click();
    await page.waitForSelector('[data-auth-state="anonymous"]', { timeout: 15000 });
    await page.getByRole("tab", { name: /مفتاح المرور/ }).click();
    await page.getByRole("button", { name: /الدخول بمفتاح المرور/ }).click();
    await page.waitForSelector('[data-auth-state="signed-in"]', { timeout: 20000 });
    record("passwordless passkey login succeeds", true);
    await page.screenshot({ path: `${OUT}/access-1440-passkey-rtl.png`, fullPage: true });

    await page.getByRole("button", { name: /تسجيل الخروج/ }).click();
    await page.waitForSelector('[data-auth-state="anonymous"]', { timeout: 15000 });
    await page.getByRole("tab", { name: /البصمة/ }).click();
    await page.getByRole("button", { name: /تحقّق بالبصمة/ }).click();
    await page.waitForSelector('[data-auth-state="signed-in"]', { timeout: 20000 });
    record("biometric (platform UV required) verification succeeds", true);

    await desktop.close();

    /* --------------------------- portal plays once ------------------------- */
    const onceContext = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: "ar-EG" });
    const once = await onceContext.newPage();
    await once.goto(`${BASE}/?ceremony=1`, { waitUntil: "domcontentloaded" });
    await once.waitForSelector('[data-ceremony="splash"]', { timeout: 15000 });
    record("forced ceremony renders on first arrival", true);
    await once.waitForSelector('[data-ceremony="splash"]', { state: "detached", timeout: 25000 });
    const marker = await once.evaluate(() => localStorage.getItem("yra-portal-seen-v1"));
    record("ceremony records the browser-level marker", marker === "1", String(marker));

    await once.reload({ waitUntil: "domcontentloaded" });
    // The reload above intentionally kept ?ceremony=1 (an explicit replay) —
    // the real guarantee is the normal URL after the ceremony has been seen.
    await once.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
    const splashOnNormalVisit = await once
      .waitForSelector('[data-ceremony="splash"]', { timeout: 2000 })
      .then(() => true)
      .catch(() => false);
    record("a normal revisit never replays the ceremony", splashOnNormalVisit === false);

    await once.reload({ waitUntil: "domcontentloaded" });
    const splashAfterReload = await once
      .waitForSelector('[data-ceremony="splash"]', { timeout: 2000 })
      .then(() => true)
      .catch(() => false);
    record("reload never replays the ceremony", splashAfterReload === false);

    await once.goto(`${BASE}/quran`, { waitUntil: "domcontentloaded" });
    await once.waitForTimeout(600);
    const splashAfterNav = await once.$('[data-ceremony="splash"]');
    record("navigating to another wing never replays the ceremony", splashAfterNav === null);
    await once.screenshot({ path: `${OUT}/quran-after-portal-once.png` });
    await onceContext.close();

    /* ------------------------------ regression ----------------------------- */
    const realErrors = errors.filter(
      (message) =>
        !/favicon|manifest|sw\.js|ERR_INTERNET_DISCONNECTED/i.test(message) &&
        !/Failed to load resource: the server responded with a status of 404/i.test(message),
    );
    record("/access has no uncaught runtime errors or console errors", realErrors.length === 0, realErrors.slice(0, 4).join(" | "));
  } finally {
    await browser.close();
  }

  const failed = results.filter((item) => !item.ok);
  writeFileSync(`${OUT}/report.json`, JSON.stringify({ base: BASE, at: new Date().toISOString(), results }, null, 2));
  console.log(`\n${results.length - failed.length}/${results.length} checks passed. Evidence: ${OUT}`);
  if (failed.length > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
