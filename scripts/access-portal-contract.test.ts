/**
 * Structural locks for the access portal and the once-only entrance.
 *
 * These complement the HTTP tests: they hold the client contracts that are
 * easy to regress while polishing (route registration, real auth state in the
 * header, the portal marker, and the "no reference screenshot as UI" rule).
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const app = read("client/src/App.tsx");
const shell = read("client/src/visual-golden/components/shell/InstitutionShell.tsx");
// The ceremony moved to the mihrab visual system (P4); the old wrapper stays
// as the stable module boundary the shell imports.
const splash = read("client/src/visual-golden/components/mihrab/MihrabSplash.tsx");
const entry = read("client/src/visual-golden/components/entry/SectionEntry3D.tsx");
const header = read("client/src/visual-golden/components/shell/InstitutionHeader.tsx");
const accessPage = read("client/src/visual-golden/pages/AccessPage.tsx");
const scene = read("client/src/visual-golden/pages/AccessScene.tsx");
const authClient = read("client/src/lib/auth-client.ts");
const serverRoutes = read("server/auth-routes.ts");
const identityStore = read("server/auth-identities.ts");
const phoneStore = read("server/auth-phone.ts");

describe("access portal routes and providers", () => {
  it("registers /access and redirects the legacy /login path", () => {
    assert.match(app, /<Route path="\/access">/);
    assert.match(app, /<Route path="\/login">/);
    assert.match(app, /<Redirect to="\/access" \/>/);
  });

  it("mounts the auth routes before the API 404 handler", () => {
    const createApp = read("server/create-app.ts");
    assert.match(createApp, /registerAuthRoutes\(app\)/);
    assert.ok(
      createApp.indexOf("registerAuthRoutes(app)") < createApp.indexOf("registerApiNotFound(app)"),
      "auth routes must be mounted before the 404 handler",
    );
    assert.match(serverRoutes, /\/api\/auth\/methods/);
    assert.match(serverRoutes, /\/api\/auth\/google\/start/);
    assert.match(serverRoutes, /\/api\/auth\/passkey\/register\/options/);
    assert.match(serverRoutes, /\/api\/auth\/passkey\/login\/options/);
    assert.match(serverRoutes, /\/api\/auth\/phone\/send/);
    assert.match(serverRoutes, /\/api\/auth\/phone\/verify/);
  });

  it("forces a platform authenticator with required user verification in biometrics", () => {
    const passkey = read("server/auth-passkey.ts");
    const biometric = passkey.slice(passkey.indexOf("mode === \"biometric\""));
    assert.match(biometric, /authenticatorAttachment: "platform"/);
    assert.match(biometric, /userVerification: "required"/);
    assert.match(biometric, /residentKey: "required"/);
  });

  it("never logs or returns real OTP codes in production", () => {
    assert.match(phoneStore, /if \(isProduction\(\)\) return null/);
    assert.match(serverRoutes, /if \(isProduction\(\) \|\| smsProviderName\(\) === "twilio"\)/);
    assert.match(serverRoutes, /sms_provider_not_configured/);
  });

  it("stores identity links outside git and marks the file private", () => {
    assert.match(read(".gitignore"), /(^|\r?\n)data\/\r?\n/);
    assert.match(identityStore, /mode: 0o600/);
  });
});

describe("the entrance plays once", () => {
  it("splash reads and writes a browser-level marker", () => {
    // T-001: one arrival store (adult + kids) owns the once-per-session
    // decision and writes the browser marker when either ceremony settles.
    const arrival = read("client/src/visual-golden/lib/institution/arrival.ts");
    assert.match(arrival, /yra-portal-seen-v1/);
    assert.match(arrival, /localStorage\.getItem\(PORTAL_SEEN_KEY\)/);
    assert.match(arrival, /localStorage\.setItem\(PORTAL_SEEN_KEY, "1"\)/);
    assert.match(shell, /useArrival\(\)/);
    assert.match(shell, /settleArrival\(\)/);
  });

  it("the door remembers entry across reloads, not just the tab session", () => {
    assert.match(entry, /localStorage\.setItem\(key, "1"\)/);
    assert.match(entry, /localStorage\.getItem\(key\) === "1" \|\| sessionStorage\.getItem\(key\) === "1"/);
  });

  it("still honours the ceremony/door query contracts used by QA scripts", () => {
    const arrival = read("client/src/visual-golden/lib/institution/arrival.ts");
    for (const source of [arrival, entry]) {
      assert.match(source, /ceremony"\) === "0"/);
      assert.match(source, /ceremony"\) === "1"/);
    }
    assert.match(entry, /yra-splash/);
    assert.match(entry, /door"\)/);
    assert.match(entry, /splashCeremonyActive/);
  });

  it("the welcome dialog is initialized on mount rather than on every route change", () => {
    const start = app.indexOf("const [showWelcomeModal");
    const end = app.indexOf("handleCloseWelcomeModal");
    assert.ok(start > 0 && end > start, "welcome modal block must exist");
    const block = app.slice(start, end);
    assert.match(block, /\}, \[\]\);/);
    assert.doesNotMatch(block, /\}, \[location\]\);/);
  });

  it("the splash invocation is not a second document heading", () => {
    // The ceremony overlays the page while the page's own h1 is still in the
    // DOM. A second <h1> here made the document transiently carry two top
    // headings (caught by smoke-audio-composition). The dialog is already
    // named by aria-label, so the invocation is presentational.
    // The mission «رحمةً للعالمين» names its name-beat as an h1 styled as a
    // scene word (not a document heading), so the gate excludes exactly that
    // styled invocation and nothing else.
    assert.doesNotMatch(splash, /<h1\b(?![^>]*styles\.name)/);
    assert.match(splash, /role="dialog"/);
    assert.match(splash, /aria-label="افتتاحية يا رسول الله صلى الله عليه وسلم"/);
  });
});

describe("access page craft and honesty", () => {
  it("is built from code and the canonical emblem, not from reference screenshots", () => {
    for (const source of [accessPage, scene]) {
      assert.doesNotMatch(source, /New Folder/i);
      assert.doesNotMatch(source, /docs\/prompts/i);
      assert.doesNotMatch(source, /\.png/i);
      assert.doesNotMatch(source, /dangerouslySetInnerHTML/);
    }
    assert.match(accessPage, /\/visual-golden\/art\/logo\.webp/);
    assert.ok(existsSync(join(repoRoot, "client/src/visual-golden/pages/AccessPage.module.css")));
  });

  it("exposes every real provider and never fakes biometric data", () => {
    assert.match(authClient, /startRegistration/);
    assert.match(authClient, /startAuthentication/);
    assert.match(accessPage, /passkeyRegister/);
    assert.match(accessPage, /passkeyLogin\("biometric"\)/);
    assert.match(accessPage, /googleSignIn/);
    assert.match(accessPage, /phoneSend/);
    assert.match(accessPage, /phoneVerify/);
    // Biometrics are delegated to the OS authenticator; raw fingerprints or
    // face data must never be requested or stored by this app.
    for (const source of [accessPage, authClient, scene]) {
      assert.doesNotMatch(source, /BarcodeDetector|face-api|getUserMedia/);
    }
  });

  it("renders accessible states for errors, loading, and reduced motion", () => {
    assert.match(accessPage, /role="alert"/);
    assert.match(accessPage, /role="status"/);
    assert.match(accessPage, /aria-selected=/);
    assert.match(accessPage, /role="tablist"/);
    const css = read("client/src/visual-golden/pages/AccessPage.module.css");
    assert.match(css, /prefers-reduced-motion: reduce/);
    assert.match(css, /:focus-within/);
  });

  it("the header shows the real session instead of a hardcoded guest chip", () => {
    assert.match(header, /useAuth\(\)/);
    assert.match(header, /user \?/);
    assert.match(header, /signOut/);
    assert.doesNotMatch(header, /lang === "ar" \? "ز" : "G"/);
  });
});