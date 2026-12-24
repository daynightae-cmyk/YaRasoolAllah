/**
 * Static gates for the «محراب النور» entrance & boot loader (mission
 * docs/mihrab-mission/MISSION.md §3 — «رحمةً للعالمين» replaces «قبة النور»
 * by owner mandate of 2026-12-23; the charter and AGENTS.md stay above it).
 * These lock the honesty and accessibility rules that are easy to break while
 * polishing:
 *
 *  - splash: dialog named by aria-label, no second <h1>, skip control from
 *    the first moment, real `ready` gating (never a fake loading timer),
 *    reduced motion fallback, no human figures, no <video>, no audio;
 *  - first visit ≈13s with skip; afterwards a 2.5s version once per session
 *    (`yra-splash`), `?ceremony=0/1` replay;
 *  - the verse is the verified corpus text (21:107), never the kit preview;
 *  - loader: role="status" + aria-live, real progressbar value, 350ms
 *    anti-flicker floor, 1.2s verified-tip gate, error/offline/retry states,
 *    reduced motion fallback, no decorative setTimeout that advances progress;
 *  - shell: the splash receives real readiness (window load + paint + fonts +
 *    auth query), and the boot loader keeps receiving useBootProgress().
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const splash = read("client/src/visual-golden/components/mihrab/MihrabSplash.tsx");
const splashCss = read("client/src/visual-golden/components/mihrab/mihrab-splash.module.css");
const splashWrapper = read("client/src/visual-golden/components/ceremony/SplashCeremony.tsx");
const loader = read("client/src/visual-golden/components/mihrab/MihrabLoader.tsx");
const loaderCss = read("client/src/visual-golden/components/mihrab/mihrab-loader.module.css");
const loaderWrapper = read("client/src/visual-golden/components/motion/MigrationLoader.tsx");
const tokens = read("client/src/visual-golden/styles/mihrab-tokens.css");
const fonts = read("client/src/visual-golden/styles/mihrab-fonts.css");
const shell = read("client/src/visual-golden/components/shell/InstitutionShell.tsx");
const app = read("client/src/App.tsx");
const bootProgress = read("client/src/visual-golden/lib/boot-progress.ts");

describe("Mihrab splash «رحمةً للعالمين» — Mercy to the Worlds", () => {
  it("is a named dialog with no second top-level heading", () => {
    assert.match(splash, /role="dialog"/);
    assert.match(splash, /aria-modal="true"/);
    assert.match(splash, /aria-label="افتتاحية يا رسول الله صلى الله عليه وسلم"/);
    assert.match(splash, /data-ceremony="splash"/);
    assert.doesNotMatch(splash, /<h1\b(?![^>]*styles\.name)/, "the name beat may not be a second top-level heading");
    assert.match(splash, /مُحمَّدٌ رسولُ الله/);
    assert.match(splash, /ﷺ/);
  });

  it("plays the full ceremony first and the 2.5s version afterwards", () => {
    // T-002: first visit stays inside the ≤13s budget (aperture at 9.3s +
    // 1.2s dissolve + real readiness). Replays finish in ~1.1s.
    assert.match(splash, /const APERTURE_AT = 9300;/);
    assert.match(splash, /const OPEN_HOLD_MS = 1200;/);
    assert.match(splash, /const DISSOLVE_MS = 1200;/);
    // Afterwards: one short version per session, gated by `yra-splash`.
    assert.match(splash, /const QUICK_APERTURE_AT = 500;/);
    assert.match(splash, /const QUICK_HOLD_MS = 600;/);
    assert.match(splash, /sessionStorage\.getItem\("yra-splash"\) === "1"/);
    // A replay never re-runs the slow scene after the session key is set.
    assert.match(splash, /if \(forceSlow && !seen\)/);
    assert.match(splash, /data-visit=\{firstVisit \? "first" : "return"\}/);
    // Skip exists from the first moment.
    assert.match(splash, /onClick=\{finish\}/);
    assert.match(splash, /تخطَّ/);
    // Escape closes the ceremony from any beat.
    assert.match(splash, /event\.key === "Escape"/);
    // Skip target and control are accessible.
    assert.match(splashCss, /min-width: var\(--mh-tap, 48px\)/);
    assert.match(splashCss, /min-height: var\(--mh-tap, 48px\)/);
  });

  it("gates completion on real readiness instead of a fake load timer", () => {
    assert.match(splash, /ready\?: boolean/);
    assert.match(splash, /if \(reduced \|\| !apertureOpen \|\| !ready\) return;/);
    assert.match(splash, /SLOW_READY_MS = 4000/);
    // The delay after the aperture only runs once `ready` is true.
    const apertureEffect = splash.slice(splash.indexOf('!apertureOpen || !ready'));
    assert.match(apertureEffect.slice(0, 400), /OPEN_HOLD_MS/);
    // The app-ready signal is passed by the shell, never faked here.
    assert.match(splashWrapper, /<MihrabSplash onDone=\{onDone\} ready=\{ready\} reducedMotion=\{reducedMotion\} \/>/);
  });

  it("quotes the verified corpus verse, never the kit preview", () => {
    // 21:107 as it exists in data-sources/tanzil/quran-uthmani-min-1.1.txt.
    assert.match(splash, /وَما أَرسَلنٰكَ إِلّا رَحمَةً لِلعٰلَمينَ/);
    assert.match(splash, /سورة الأنبياء، الآية ١٠٧/);
    // The kit preview module must not be imported by production code (a
    // doc-comment mention of the rule is fine; an import is not).
    assert.doesNotMatch(splash, /from ["'][^"']*verse\.js["']/);
    assert.doesNotMatch(splash, /import ["'][^"']*verse\.js["']/);
    assert.doesNotMatch(splash, /window\.YRA_VERSE/);
  });

  it("respects prefers-reduced-motion with a static frame and a short fade", () => {
    assert.match(splash, /if \(!reduced\) return;\s*\n\s*const timer = window\.setTimeout\(finish, 600\);/);
    assert.match(splashCss, /@media \(prefers-reduced-motion: reduce\)/);
    assert.match(splashCss, /animation: none !important;/);
    assert.match(splashCss, /transition: none !important;/);
  });

  it("is silent, video-free and shows no human figure", () => {
    assert.doesNotMatch(splash, /<video\b|<audio\b|new Audio|\.play\(/);
    const jsx = splash.slice(splash.indexOf("return ("));
    assert.doesNotMatch(jsx, /silhouette|person|face|figure|human/i);
    // No depiction of the Prophet ﷺ, companions, angels or jinn: the scene
    // is lamp, arch, geometry and words only.
    assert.match(splash, /const MERCY_VERSE = /);
    assert.doesNotMatch(splash, /<img\b/);
    // The retired «قبة النور» geometry is gone.
    assert.doesNotMatch(splash, /const OCULUS/);
    assert.doesNotMatch(splashCss, /@keyframes mhCellLight/);
    assert.doesNotMatch(splashCss, /@keyframes mhEmber/);
    assert.doesNotMatch(splashCss, /@keyframes mhSeaRise/);
  });

  it("is wrapped by the stable SplashCeremony module used by the shell", () => {
    assert.match(splashWrapper, /<MihrabSplash onDone=\{onDone\} ready=\{ready\} reducedMotion=\{reducedMotion\} \/>/);
  });
});

describe("Mihrab loader «لؤلؤة في محراب»", () => {
  it("exposes status semantics and a real progressbar", () => {
    assert.match(loader, /role="status"/);
    assert.match(loader, /aria-live="polite"/);
    assert.match(loader, /role="progressbar"/);
    assert.match(loader, /aria-valuenow=\{percent\}/);
    assert.match(loader, /data-visual="mihrab-loader"/);
    assert.match(loader, /data-progress=\{percent\}/);
    assert.match(loader, /aria-label="نسبة تحميل محراب النور"/);
  });

  it("ties every visual to real progress, never to a decorative timer", () => {
    assert.match(loader, /const p = Math\.min\(1, Math\.max\(0\.04, progress\)\)/);
    assert.match(loader, /const litDots = Math\.min\(DOTS\.length, Math\.floor\(p \* DOTS\.length\)\)/);
    assert.match(loader, /width=\{Math\.max\(20, Math\.round\(250 \* p\)\)\}/);
    // The only timers are: 350ms anti-flicker floor, 620ms gate hold, 1.2s tip.
    const timeouts = [...loader.matchAll(/window\.setTimeout\(/g)].length;
    assert.ok(timeouts <= 3, `expected at most 3 genuine timers, found ${timeouts}`);
    assert.match(loader, /const MIN_VISIBLE_MS = 350/);
    assert.match(loader, /const OPEN_HOLD_MS = 620/);
    assert.match(loader, /const TIP_AFTER_MS = 1200/);
  });

  it("has error, offline and retry states plus the verified tip gate", () => {
    assert.match(loader, /error\?: string \| null/);
    assert.match(loader, /onRetry\?: \(\) => void/);
    assert.match(loader, /window\.addEventListener\("offline"/);
    assert.match(loader, /role="alert"/);
    assert.match(loader, /إعادة المحاولة/);
    // Tip requires an explicit verified tip object and 1.2s of real waiting.
    assert.match(loader, /tip\?: \{ text: string; source: string \} \| null/);
    assert.match(loader, /if \(!tip \|\| done \|\| error\)/);
    assert.match(loader, /<small>المصدر: \{tip\.source\}<\/small>/);
  });

  it("matches the reference geometry and reduced-motion contract", () => {
    assert.match(loader, /d="M75 500V320\.0a120\.0 120\.0 0 0 1 240 0V500z"/);
    assert.match(loader, /x="70" y="600" width="250" height="10" rx="5"/);
    assert.match(loader, /x="50"[\s\S]*?y="660"[\s\S]*?width="290"[\s\S]*?height="90"[\s\S]*?rx="18"/);
    assert.match(loaderCss, /@media \(prefers-reduced-motion: reduce\)/);
    assert.match(loaderCss, /\.pearl,[\s\S]*?animation: none !important;/);
  });

  it("keeps the boot loader wired to useBootProgress() in App.tsx", () => {
    assert.match(app, /useBootProgress\(\)/);
    // T-002: the loader is never stacked over an arrival ceremony; once a
    // ceremony is active the boot is already covered and marked done.
    assert.match(app, /\{!booted && !arrival\.active \? \([\s\S]*?<MigrationLoader progress=\{bootProgress\} done=\{bootDone\} onFinished=\{finishBoot\} \/>[\s\S]*?\) : null\}/);
    assert.match(app, /if \(arrival\.active\) setBooted\(true\);/);
    assert.match(app, /import "@\/visual-golden\/styles\/mihrab-tokens\.css";/);
    assert.match(loaderWrapper, /<MihrabLoader[\s\S]*?progress=\{progress\}[\s\S]*?done=\{done\}[\s\S]*?onFinished=\{onFinished\}/);
    assert.match(bootProgress, /fonts\.ready\.then/);
  });
});

describe("Mission typography and shell readiness", () => {
  it("serves the licensed mission fonts locally", () => {
    for (const family of [
      '"Mission Display"',
      '"Mission Heading"',
      '"Mission UI"',
      '"Mission Read"',
      '"Mission Quran"',
    ]) {
      assert.match(fonts, new RegExp(`font-family: ${family.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")};`));
    }
    for (const file of [
      "aref-ruqaa-700.woff2",
      "reem-kufi-600.woff2",
      "ibm-plex-sans-arabic-400.woff2",
      "ibm-plex-sans-arabic-600.woff2",
      "amiri-400.woff2",
      "amiri-quran-400.woff2",
    ]) {
      assert.match(fonts, new RegExp(file.replace(".", "\\.")));
    }
    // Mission scale: body 17px, nothing below 14px.
    assert.match(fonts, /--mi-body: 1\.0625rem;/);
    assert.match(fonts, /--mi-small: 0\.875rem;/);
    // App imports the mission font sheet.
    assert.match(app, /import "@\/visual-golden\/styles\/mihrab-fonts\.css";/);
  });

  it("passes real readiness (paint + fonts + session query) to the splash", () => {
    assert.match(shell, /const \{ loading: authLoading \} = useAuth\(\);/);
    assert.match(shell, /requestAnimationFrame\(\(\) => requestAnimationFrame\(afterPaint\)\)/);
    assert.match(shell, /fonts\.ready\.then\(mark\)/);
    assert.match(shell, /const portalSplashReady = splashReady && !authLoading;/);
    assert.match(shell, /<SplashCeremony onDone=\{closeSplash\} ready=\{portalSplashReady\} reducedMotion=\{reducedMotion\} \/>/);
  });

  it("defines the mihrab palette, gentle states and amber (never red) error tone", () => {
    for (const [name, value] of [
      ["--mh-night-950", "#070b1f"],
      ["--mh-night-900", "#0b1230"],
      ["--mh-night-800", "#121c45"],
      ["--mh-night-700", "#1b2a63"],
      ["--mh-dawn-400", "#ffc46b"],
      ["--mh-dawn-500", "#ffab3d"],
      ["--mh-teal-400", "#3fd1c4"],
      ["--mh-pearl-50", "#fff9ee"],
      ["--mh-soft-ok", "#7fe0a8"],
      ["--mh-soft-try", "#ffcf7a"],
    ]) {
      assert.match(tokens, new RegExp(`${name}:\\s*${value}`), `missing token ${name}`);
    }
    assert.match(tokens, /--mh-text-error: var\(--mh-soft-try\)/);
    assert.doesNotMatch(tokens, /#ff0000|#f00\b|:\s*red\b/i);
    // The mihrab token sheet imports the shared display/reading fonts only
    // through visual-base.css variables; the namespace stays --mh-*.
    assert.doesNotMatch(tokens, /--(night|dawn|teal|pearl|soft)-/);
  });
});
