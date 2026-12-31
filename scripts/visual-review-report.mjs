// Build the single markdown report from artifacts/final-visual-review/report.json.
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "artifacts", "final-visual-review");
const OUT_MD = path.join(ROOT, "docs", "reports", "FINAL-VISUAL-REVIEW-2026-12-28.md");

// Merge the per-viewport part files (part-<vp>-<start>.json) written by
// scripts/visual-review.mjs; fall back to a single report.json if present.
const partFiles = fs.readdirSync(DIR).filter((f) => /^part-.*\.json$/.test(f));
let data;
if (partFiles.length > 0) {
  const parts = partFiles.map((f) => JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")));
  const seen = new Set();
  const results = [];
  for (const part of parts) {
    for (const r of part.results) {
      const key = `${r.vp}|${r.route}`;
      if (seen.has(key)) continue;
      seen.add(key);
      results.push(r);
    }
  }
  data = { base: parts[0].base, at: parts.map((p) => p.at).sort().at(-1), results };
  fs.writeFileSync(path.join(DIR, "report.json"), JSON.stringify(data, null, 2));
} else {
  data = JSON.parse(fs.readFileSync(path.join(DIR, "report.json"), "utf8"));
}
const results = data.results;
// Normalize: an <img> with no src (visibility-gated lazy art) reports
// complete=true & naturalWidth=0 in Chromium — not a broken image.
for (const r of results) {
  if (Array.isArray(r.brokenImages)) {
    r.brokenImages = r.brokenImages.filter((b) => typeof b === "string" && b.length > 0);
    r.brokenCount = r.brokenImages.length;
  }
}
const routes = [...new Set(results.map((r) => r.route))];
const byRoute = new Map(routes.map((r) => [r, {}]));
for (const r of results) byRoute.get(r.route)[r.vp] = r;

const flagged = (r) =>
  r.failed ||
  r.httpStatus !== 200 ||
  r.overflowX > 1 ||
  r.mainOverflowX > 1 ||
  r.brokenCount > 0 ||
  (r.consoleErrors && r.consoleErrors.length) ||
  (r.pageErrors && r.pageErrors.length) ||
  r.h1 === null;

// Known-environment classifications (not app defects) — recorded so a future
// run can tell "expected here" from "regression".
const ENV_NOTES = [
  {
    match: (route, r) => route === "/access" && (r.mainOverflowX ?? 0) > 1 && (r.overflowX ?? 1) === 0,
    text: "Benign — decorative lantern glow (absolute SVG/CSS halo) clipped by main's overflow-x:hidden; document overflow is 0.",
  },
  {
    match: (route, r) => route === "/noor" && (r.consoleErrors ?? []).some((e) => /404/.test(e)),
    text: "External provider — a hot-linked YouTube thumbnail 404 (i.ytimg.com/vi/_3VuSDuCu2s). The card falls back to its styled plate via ThumbImage onError; no layout or broken-image defect.",
  },
  {
    match: (route, r) => route === "/calendar" && (r.consoleErrors ?? []).some((e) => /GeolocationPositionError/.test(e)),
    text: "Environment — geolocation permission is denied in the headless browser; the page shows its honest fallback message (تعذر جلب المواقيت — تحقق من إذن الموقع والاتصال بالشبكة) with fallback times.",
  },
];
const classify = (route, r) => ENV_NOTES.find((n) => n.match(route, r))?.text ?? null;

const problems = [];
for (const route of routes) {
  for (const vp of ["1440", "390"]) {
    const r = byRoute.get(route)[vp];
    if (!r) continue;
    if (flagged(r)) problems.push({ route, vp, r, env: classify(route, r) });
  }
}

const total = results.length;
const passed = total - problems.length;

const lines = [];
lines.push("# Final visual review — all public routes (2026-12-28)");
lines.push("");
lines.push(`Generated: ${data.at} · base: ${data.base}`);
lines.push("");
lines.push("## Method");
lines.push("");
lines.push("- Script: `scripts/visual-review.mjs` (Playwright, real dev server, Arabic locale `ar-SA`).");
lines.push("- Routes: every static public route declared in `client/src/App.tsx` (dynamic routes, admin surfaces and redirects excluded).");
lines.push("- Viewports: desktop 1440×900 and phone 390×844.");
lines.push("- Per route × viewport: HTTP status, `h1`, document/main horizontal overflow, broken images, console/page errors, the real scroll container, plus a screenshot in `artifacts/final-visual-review/`.");
lines.push("- Honesty: anything below is measured in the running app — no estimated numbers.");
lines.push("");
lines.push("## Summary");
lines.push("");
lines.push(`- Routes checked: **${routes.length}** × 2 viewports = **${total}** checks.`);
lines.push(`- Clean checks: **${passed}/${total}**.`);
lines.push(`- Flagged checks: **${problems.length}**.`);
const ovf = results.filter((r) => (r.overflowX ?? 0) > 1 || (r.mainOverflowX ?? 0) > 1).length;
const broken = results.filter((r) => (r.brokenCount ?? 0) > 0).length;
const errs = results.filter((r) => (r.consoleErrors?.length ?? 0) + (r.pageErrors?.length ?? 0) > 0).length;
const noH1 = results.filter((r) => r.h1 === null && !r.failed).length;
const non200 = results.filter((r) => !r.failed && r.httpStatus !== 200).length;
const failed = results.filter((r) => r.failed).length;
lines.push(`- Horizontal overflow: **${ovf}** checks.`);
lines.push(`- Broken images: **${broken}** checks.`);
lines.push(`- Console/page errors: **${errs}** checks.`);
lines.push(`- Missing h1: **${noH1}** checks.`);
lines.push(`- Non-200 responses: **${non200}**; navigation failures: **${failed}**.`);
lines.push("");
lines.push("## Flagged checks");
lines.push("");
if (problems.length === 0) {
  lines.push("_None — every measured check passed._");
} else {
  lines.push("| Route | VP | Status | Overflow (doc/main) | Broken imgs | Errors | Detail |");
  lines.push("|---|---|---|---|---|---|---|");
  for (const { route, vp, r } of problems) {
    const detail = r.failed
      ? r.failed
      : [
          r.consoleErrors?.length ? `console: ${r.consoleErrors.join(" · ")}` : "",
          r.pageErrors?.length ? `page: ${r.pageErrors.join(" · ")}` : "",
          r.brokenImages?.length ? `imgs: ${r.brokenImages.join(", ")}` : "",
          r.h1 === null ? "no h1" : "",
        ]
          .filter(Boolean)
          .join(" ; ")
          .slice(0, 300);
    lines.push(
      `| \`${route}\` | ${vp} | ${r.httpStatus ?? "fail"} | ${r.overflowX ?? "-"} / ${r.mainOverflowX ?? "-"} | ${r.brokenCount ?? "-"} | ${(r.consoleErrors?.length ?? 0) + (r.pageErrors?.length ?? 0)} | ${detail || "-"} |`,
    );
  }
}
lines.push("");
lines.push("## Per-route result matrix");
lines.push("");
lines.push("| Route | h1 (1440) | 1440 status · ovf · broken · err | 390 status · ovf · broken · err | Scroller | Shot (1440/390) |");
lines.push("|---|---|---|---|---|---|");
for (const route of routes) {
  const a = byRoute.get(route)["1440"];
  const b = byRoute.get(route)["390"];
  const cell = (r) =>
    r?.failed ? "FAIL" : `${r?.httpStatus ?? "?"} · ${r?.overflowX ?? "?"} · ${r?.brokenCount ?? "?"} · ${(r?.consoleErrors?.length ?? 0) + (r?.pageErrors?.length ?? 0)}`;
  lines.push(
    `| \`${route}\` | ${a?.h1 ? "✓ " + a.h1.replace(/\|/g, "\\|") : "—"} | ${cell(a)} | ${cell(b)} | ${a?.scroller ?? "-"} / ${b?.scroller ?? "-"} | ${a?.shot ?? "-"}/${b?.shot ?? "-"} |`,
  );
}
lines.push("");
lines.push("## Notes");
lines.push("");
lines.push("- Screenshots for every route × viewport are in `artifacts/final-visual-review/<route>-<vp>.png`; the raw JSON is `artifacts/final-visual-review/report.json`.");
lines.push("- Pages that host a live WebGL scene (Quran sanctuary, Noor, Seerah world, Mihrab 3D interiors) may show their loading state in a screenshot taken right after load; the metrics above are measured after `networkidle` + 1.6 s settle.");
lines.push("- Routes intentionally outside this sweep: admin surfaces (`/dashboard`, `/content-management`, `/media-review`), redirects (`/login`, `/home`, `/al-mufti-al-mubeen`, `/islamic-ai-management`, `/daily-reminders`, `/media-theater`) and dynamic routes (`/who-is-muhammad/:chapter`, `/library/work/:workId`).");
lines.push("");

fs.writeFileSync(OUT_MD, lines.join("\n"), "utf8");
console.log("wrote", OUT_MD, "routes:", routes.length, "checks:", total, "flagged:", problems.length);
