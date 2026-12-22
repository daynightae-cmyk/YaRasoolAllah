/**
 * Static gates for the «محراب النور» entrance & boot loader (P4, master doc
 * Ch. 4–5, addendum §6). These lock the honesty and accessibility rules that
 * are easy to break while polishing:
 *
 *  - splash: dialog named by aria-label, no second <h1>, skip control, ≤2.8s
 *    choreography, real `ready` gating (never a fake loading timer), reduced
 *    motion fallback, no human figures, no <video>, no audio;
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
const shell = read("client/src/visual-golden/components/shell/InstitutionShell.tsx");
const app = read("client/src/App.tsx");
const bootProgress = read("client/src/visual-golden/lib/boot-progress.ts");

describe("Mihrab splash «فجر النور» — Dawn of Light", () => {
  it("is a named dialog with no second top-level heading", () => {
    assert.match(splash, /role="dialog"/);
    assert.match(splash, /aria-modal="true"/);
    assert.match(splash, /aria-label="يا رسول الله"/);
    assert.match(splash, /data-ceremony="splash"/);
    assert.doesNotMatch(splash, /<h1\b/);
    assert.match(splash, /يا رسول الله/);
  });

  it("keeps the choreography within 2.8s and is skippable", () => {
    assert.match(splash, /\{ phase: "light", at: 600 \}/);
    assert.match(splash, /\{ phase: "star", at: 1400 \}/);
    assert.match(splash, /\{ phase: "dawn", at: 2000 \}/);
    assert.match(splash, /\{ phase: "open", at: 2500 \}/);
    assert.match(splash, /const OPEN_HOLD_MS = 480/);
    assert.match(splash, /onClick=\{finish\}/);
    assert.match(splash, /تخطَّ/);
    // Skip target and control are accessible.
    assert.match(splashCss, /min-width: var\(--mh-tap, 48px\)/);
    assert.match(splashCss, /min-height: var\(--mh-tap, 48px\)/);
  });

  it("gates completion on real readiness instead of a fake load timer", () => {
    assert.match(splash, /ready\?: boolean/);
    assert.match(splash, /if \(reduced \|\| phase !== "open" \|\| !ready\) return;/);
    assert.match(splash, /SLOW_READY_MS = 4000/);
    // The delay after "open" only runs once `ready` is true.
    const openEffect = splash.slice(splash.indexOf("phase !== \"open\" || !ready"));
    assert.match(openEffect.slice(0, 400), /OPEN_HOLD_MS/);
  });

  it("respects prefers-reduced-motion with a static frame and a short fade", () => {
    assert.match(splash, /if \(reduced\) \{[\s\S]*?window\.setTimeout\(finish, 600\)/);
    assert.match(splashCss, /@media \(prefers-reduced-motion: reduce\)/);
    assert.match(splashCss, /animation: none !important;/);
  });

  it("is silent, video-free and shows no human figure", () => {
    assert.doesNotMatch(splash, /<video\b|<audio\b|new Audio|\.play\(/);
    const jsx = splash.slice(splash.indexOf("return ("));
    assert.doesNotMatch(jsx, /silhouette|person|face|figure|human/i);
    // The exclusive «فجر النور» concept replaces the rejected «اقرأ»
    // word-inscription entirely: pure light, geometry, horizon, two gates.
    assert.doesNotMatch(splashCss, /clip-path: inset\(0 0 0 100%\)/);
    assert.doesNotMatch(splash, /const IQRA/);
    assert.doesNotMatch(splash, /const ORNAMENT_ARC/);
    // Rub el Hizb — two overlapping squares forming the eight-pointed star
    // centred at 195,430, drawing itself slowly, plus the horizon and the two
    // mihrab gates from splash.svg.
    assert.match(splash, /const STAR_SQUARE_A = "M131 366H259V494H131Z"/);
    assert.match(splash, /const STAR_SQUARE_B = "M195 339\.5L290\.5 430L195 520\.5L99\.5 430Z"/);
    assert.match(jsx, /d=\{STAR_SQUARE_A\}/);
    assert.match(jsx, /d=\{STAR_SQUARE_B\}/);
    assert.match(jsx, /M0 640Q195 560 390 640V844H0z/);
    assert.match(jsx, /a60\.0 60\.0 0 0 1 120 0V844z/);
    assert.match(splashCss, /@keyframes mhHalo/);
    assert.match(splashCss, /@keyframes mhStarDraw/);
    assert.match(splashCss, /@keyframes mhStarRotate/);
    assert.match(splashCss, /@keyframes mhRingRotate/);
    assert.match(splashCss, /@keyframes mhPulse/);
    assert.match(splashCss, /\.starPath \{/);
    assert.doesNotMatch(splashCss, /inset\(0 100% 0 0\)/);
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
    assert.match(app, /\{!booted \? \([\s\S]*?<MigrationLoader progress=\{bootProgress\} done=\{bootDone\} onFinished=\{finishBoot\} \/>[\s\S]*?\) : null\}/);
    assert.match(app, /import "@\/visual-golden\/styles\/mihrab-tokens\.css";/);
    assert.match(loaderWrapper, /<MihrabLoader[\s\S]*?progress=\{progress\}[\s\S]*?done=\{done\}[\s\S]*?onFinished=\{onFinished\}/);
    assert.match(bootProgress, /fonts\.ready\.then/);
  });
});

describe("Mihrab shell readiness and tokens", () => {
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
