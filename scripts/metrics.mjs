import fs from "node:fs";
import path from "node:path";

const REPO = "K:/Knoux Projects/YaRasoolAllah/Base";
const AUD = "D:/Temp/opencode/yra-audit";
const PACK = path.join(AUD, "pack");
const CSV = path.join(PACK, "CSV");
fs.mkdirSync(CSV, { recursive: true });

const appSrc = fs.readFileSync(path.join(REPO, "client/src/App.tsx"), "utf8");
const shellSrc = fs.readFileSync(path.join(REPO, "client/src/visual-golden/lib/public-shell.ts"), "utf8");
const arr = (name, src) => {
  const m = src.match(new RegExp(`export const ${name} = \\[([\\s\\S]*?)\\] as const`));
  if (!m) return [];
  return [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
};
const canonicalVisual = arr("CANONICAL_VISUAL_PATHS", shellSrc);
const canonicalPrefixes = arr("CANONICAL_VISUAL_PREFIXES", shellSrc);
const appLayout = arr("INTENTIONAL_APP_LAYOUT_PATHS", shellSrc);
const publicEntry = arr("CANONICAL_PUBLIC_ENTRY_PATHS", shellSrc);

// App routes in order
const appRoutes = [];
const tagRe = /<Route\b([^>]*?)(\/?)>/g;
let m;
while ((m = tagRe.exec(appSrc))) {
  const attrs = m[1];
  const selfClosing = m[2] === "/";
  const pm = attrs.match(/path="([^"]+)"/);
  const cm = attrs.match(/component=\{(\w+)\}/);
  const p = pm ? pm[1] : `(pathless:${cm ? cm[1] : "?"})`;
  let body = "";
  if (!selfClosing) {
    const closeIdx = appSrc.indexOf("</Route>", tagRe.lastIndex);
    body = closeIdx >= 0 ? appSrc.slice(tagRe.lastIndex, closeIdx) : "";
  }
  const redir = body.match(/<Redirect\s+to="([^"]+)"/);
  const comp = cm ? [cm[1]] : (body.match(/<(\w+Page|\w+Route|\w+Studio)\b/g) || []).map((c) => c.replace("<", "")).slice(0, 1);
  const kind = p.startsWith("(pathless") ? "notfound" : redir ? "redirect" : "page";
  appRoutes.push({
    path: p,
    kind,
    to: redir ? redir[1] : null,
    component: comp.join(",") || null,
    canonical: canonicalVisual.includes(p) || publicEntry.includes(p) || canonicalPrefixes.some((x) => p.startsWith(x)),
    intentionalAppLayout: appLayout.includes(p),
  });
}
// Special: pathless NotFound route
const appPaths = new Set(appRoutes.map((r) => r.path));
const missingFromCanonical = appRoutes.filter((r) => r.kind !== "notfound" && !r.canonical && !r.intentionalAppLayout).map((r) => r.path);
const canonicalNotInApp = [...canonicalVisual, ...publicEntry].filter((p) => !appPaths.has(p) && !canonicalPrefixes.some((x) => p.startsWith(x) || x.startsWith(p)));
const canonicalRedirectOnly = appRoutes.filter((r) => r.kind === "redirect" && (canonicalVisual.includes(r.path) || publicEntry.includes(r.path))).map((r) => `${r.path} -> ${r.to}`);
const canonicalMissingPages = ["/mihrab/fortress", "/mihrab/hifz/river"].filter((p) => !canonicalVisual.includes(p));

// crawl-full analysis
const crawl = JSON.parse(fs.readFileSync(path.join(AUD, "crawl-full.json"), "utf8"));
const warmLog = fs.readFileSync(path.join(AUD, "evidence4.log"), "utf8");
const byRoute = {};
for (const r of crawl.results) {
  if (!r || !r.route) continue;
  byRoute[r.route] = byRoute[r.route] || {};
  byRoute[r.route][r.viewport] = r;
}
// link graph
const linkMap = new Map();
const dynamicOk = (href) => {
  if (canonicalPrefixes.some((x) => href.startsWith(x) && href.length > x.length)) return true;
  return false;
};
for (const r of crawl.results) {
  if (!r || !r.uniqueLinks) continue;
  for (const href of r.uniqueLinks) {
    if (!href) continue;
    const key = href.split("#")[0];
    if (!linkMap.has(key)) linkMap.set(key, { href: key, sources: new Set() });
    linkMap.get(key).sources.add(`${r.viewport}:${r.route}`);
  }
}
const internalLinks = [];
const externalLinks = [];
for (const [href, info] of linkMap) {
  if (/^https?:\/\//i.test(href)) { externalLinks.push({ href, count: info.sources.size }); continue; }
  if (/^(mailto:|tel:|javascript:)/i.test(href)) continue;
  const clean = href.split("?")[0] || "/";
  const known = appPaths.has(clean) || dynamicOk(clean) || canonicalPrefixes.some((x) => clean.startsWith(x));
  const isApi = clean.startsWith("/api/") || clean.startsWith("/uploads/") || /\.[a-z0-9]{2,5}$/i.test(clean);
  internalLinks.push({ href, clean, known, isApi, sourceCount: info.sources.size, sources: [...info.sources].slice(0, 4) });
}
const unknownInternal = internalLinks.filter((l) => !l.known && !l.isApi);

// Route rows
const routeRows = [];
const routeKeys = Object.keys(byRoute);
for (const route of routeKeys) {
  const d = byRoute[route].desktop || {};
  const m2 = byRoute[route].mobile || {};
  routeRows.push({
    route,
    appPath: appPaths.has(route),
    canonical: canonicalVisual.includes(route),
    desktopFinalUrl: d.url || "",
    mobileFinalUrl: m2.url || "",
    desktopMain: d.mainTextLen ?? 0,
    mobileMain: m2.mainTextLen ?? 0,
    desktopText: d.textLen ?? 0,
    mobileText: m2.textLen ?? 0,
    desktopTiny: d.tinyCount ?? 0,
    mobileTiny: m2.tinyCount ?? 0,
    desktopImgs: d.imgCount ?? 0,
    mobileImgs: m2.imgCount ?? 0,
    desktopCanvases: d.canvasCount ?? 0,
    desktopButtons: d.buttonCount ?? 0,
    desktopLinks: d.linkCount ?? 0,
    desktopErrs: (d.consoleErrors?.length || 0) + (d.pageErrors?.length || 0),
    mobileErrs: (m2.consoleErrors?.length || 0) + (m2.pageErrors?.length || 0),
    desktopOvf: (d.scrollWidth ?? 0) - (d.clientWidth ?? 0),
    mobileOvf: (m2.scrollWidth ?? 0) - (m2.clientWidth ?? 0),
    desktopH1: (d.h1 || [])[0] || "",
    mobileH1: (m2.h1 || [])[0] || "",
    coldSms: d.mainTextLen <= 16 && m2.mainTextLen <= 16,
    redirected: (d.url && d.url.split("?")[0] !== route) || (m2.url && m2.url.split("?")[0] !== route),
  });
}

// evidence4 a11y
const ev4 = JSON.parse(fs.readFileSync(path.join(AUD, "evidence4/evidence4.json"), "utf8"));
const a11y = ev4.a11y || [];
const ev2 = fs.existsSync(path.join(AUD, "evidence2/evidence2.json")) ? null : null;

// splash report
const splash = JSON.parse(fs.readFileSync(path.join(AUD, "splash/splash-report.json"), "utf8"));

const metrics = {
  generatedAt: new Date().toISOString(),
  repoHead: "d81219abd76385674f22c25d839a86dae1c2b36b",
  routes: {
    appRouteCount: appRoutes.length,
    canonicalCount: canonicalVisual.length,
    canonicalPrefixes,
    appLayout,
    publicEntry,
    appRoutes,
    missingFromCanonical,
    canonicalMissingPages,
    canonicalNotInApp,
    canonicalRedirectOnly,
    redirects: appRoutes.filter((r) => r.kind === "redirect"),
    appNotCanonicalButHandled: appRoutes.filter((r) => r.kind !== "notfound").map((r) => r.path).filter((p) => !(canonicalVisual.includes(p) || publicEntry.includes(p) || canonicalPrefixes.some((x) => p.startsWith(x)) || appLayout.includes(p))),
  },
  crawl: {
    capturedAt: crawl.capturedAt,
    total: crawl.results.length,
    routeRows,
  },
  links: {
    internalCount: internalLinks.length,
    externalCount: externalLinks.length,
    unknownInternal,
    externalLinks: externalLinks.sort((a, b) => b.count - a.count).slice(0, 40),
    internalInteresting: internalLinks.filter((l) => !l.known && l.isApi).slice(0, 20),
  },
  a11y,
  splash,
  ev4,
};
fs.writeFileSync(path.join(AUD, "metrics.json"), JSON.stringify(metrics, null, 2));

// CSV writers
const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
const writeCsv = (file, header, rows, bom = true) => {
  const out = [header.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\r\n");
  fs.writeFileSync(path.join(CSV, file), (bom ? "\ufeff" : "") + out, "utf8");
};

writeCsv("routes.csv",
  ["route", "in_app_router", "in_canonical_visual_paths", "desktop_final_url", "mobile_final_url", "desktop_main_text_len", "mobile_main_text_len", "desktop_text_len", "mobile_text_len", "desktop_tiny_text_count", "mobile_tiny_text_count", "desktop_imgs", "desktop_canvases", "desktop_buttons", "desktop_links", "desktop_console_page_errors", "mobile_console_page_errors", "desktop_overflow_px", "mobile_overflow_px", "desktop_h1", "mobile_h1", "cold_in_both_viewports", "redirected"],
  routeRows.map((r) => [r.route, r.appPath, r.canonical, r.desktopFinalUrl, r.mobileFinalUrl, r.desktopMain, r.mobileMain, r.desktopText, r.mobileText, r.desktopTiny, r.mobileTiny, r.desktopImgs, r.desktopCanvases, r.desktopButtons, r.desktopLinks, r.desktopErrs, r.mobileErrs, r.desktopOvf, r.mobileOvf, r.desktopH1, r.mobileH1, r.coldSms, r.redirected]));

writeCsv("a11y_key_routes.csv",
  ["route", "main_text_len", "leaf_texts", "tiny_under_12px", "ultra_under_10px", "smallest_px", "buttons", "buttons_without_name", "links_without_name", "imgs", "imgs_no_alt_attr", "imgs_empty_alt", "imgs_broken", "selects", "selects_unlabelled", "inputs", "inputs_unlabelled", "h1", "heading_counts", "scroll_w", "client_w"],
  a11y.map((r) => [r.route, r.mainTextLen, r.leafTexts, r.tiny, r.ultra, r.smallest, r.buttons, r.buttonsNoName, r.linksNoName, r.imgs, r.imgsNoAltAttr, r.imgsEmptyAlt, r.imgsBroken, r.selects, r.selectsUnlabelled, r.inputs, r.inputsUnlabelled, (r.h1 || []).join(" | "), JSON.stringify(r.headingCounts), r.scrollW, r.clientW]));

writeCsv("link_validation.csv",
  ["href", "clean_path", "known_app_route", "is_asset_or_api", "source_count", "sample_sources"],
  internalLinks.map((l) => [l.href, l.clean, l.known, l.isApi, l.sourceCount, l.sources.join(" | ")]));

writeCsv("external_links_observed.csv", ["href", "source_count"], externalLinks.map((l) => [l.href, l.count]));

console.log("ROUTES app=", appRoutes.length, "canonical=", canonicalVisual.length, "missingFromCanonical=", JSON.stringify(missingFromCanonical), "canonicalMissingPages=", JSON.stringify(canonicalMissingPages));
console.log("CANONICAL not in app:", JSON.stringify(canonicalNotInApp));
console.log("CANONICAL redirect-only:", JSON.stringify(canonicalRedirectOnly));
console.log("LINKS internal=", internalLinks.length, "external=", externalLinks.length, "unknownInternal=", unknownInternal.length);
console.log(unknownInternal.slice(0, 20).map((l) => l.href + " <- " + l.sources[0]).join("\n"));
console.log("CRAWL coldBoth=", routeRows.filter((r) => r.coldSms).map((r) => r.route).join(", "));
console.log("CRAWL redirected=", routeRows.filter((r) => r.redirected).map((r) => r.route + "=>" + r.desktopFinalUrl).join(" | "));
console.log("DONE-METRICS");
