import fs from "node:fs";
const raw = JSON.parse(fs.readFileSync("D:/Temp/opencode/yra-audit/crawl.json", "utf8"));
const results = raw.results;
console.log("TOTAL", results.length, "capturedAt", raw.capturedAt);

// 1. Routes with errors
console.log("\n=== ROUTES WITH ERRORS (desktop) ===");
for (const r of results.filter((x) => x.viewport === "desktop")) {
  const errs = (r.pageErrors || []).length + (r.consoleErrors || []).length;
  if (errs > 0 || r.textLen === 0) {
    console.log(`\n${r.route} status=${r.httpStatus} text=${r.textLen} tiny=${r.tinyCount} elapsed=${r.elapsed}`);
    for (const e of (r.pageErrors || []).slice(0, 4)) console.log("  PAGEERR:", e.slice(0, 400));
    for (const e of (r.consoleErrors || []).slice(0, 4)) console.log("  CONSOLE:", e.slice(0, 300));
    for (const f of (r.failedRequests || []).slice(0, 4)) console.log("  REQFAIL:", f.slice(0, 250));
  }
}
console.log("\n=== ROUTES WITH ERRORS (mobile) ===");
for (const r of results.filter((x) => x.viewport === "mobile")) {
  const errs = (r.pageErrors || []).length + (r.consoleErrors || []).length;
  if (errs > 0 || r.textLen === 0) {
    console.log(`\n${r.route} status=${r.httpStatus} text=${r.textLen} tiny=${r.tinyCount} elapsed=${r.elapsed}`);
    for (const e of (r.pageErrors || []).slice(0, 3)) console.log("  PAGEERR:", e.slice(0, 400));
    for (const e of (r.consoleErrors || []).slice(0, 3)) console.log("  CONSOLE:", e.slice(0, 300));
  }
}

// 2. Text/Tiny table
console.log("\n=== METRICS TABLE ===");
for (const r of results) {
  console.log(`${r.viewport}\t${r.route}\thttp=${r.httpStatus}\ttext=${r.textLen}\tmain=${r.mainTextLen}\ttiny=${r.tinyCount}\timgs=${r.imgCount}\tbroken=${r.brokenImgs}\th=${r.scrollHeight}\tms=${r.elapsed}`);
}

// 3. Broken images
console.log("\n=== BROKEN IMAGES ===");
for (const r of results) if (r.brokenImgs > 0) console.log(r.viewport, r.route, r.brokenImgs);

// 4. tiny samples for key pages
console.log("\n=== TINY SAMPLES ===");
for (const r of results.filter((x) => x.viewport === "desktop")) {
  if (r.tinyCount > 20) console.log(r.route, r.tinyCount, JSON.stringify(r.tinySamples));
}

// 5. Links leaving each section (desktop)
const groups = {
  mihrab: (p) => p.startsWith("/mihrab"),
  kids: (p) => p === "/kids" || p.startsWith("/kids/") || p.endsWith("-kids"),
  seerah: (p) => p === "/seerah" || p.startsWith("/seerah/"),
  daily: (p) => ["/daily", "/daily-verse", "/prayer-guide", "/islamic-knowledge", "/five-pillars", "/women-in-islam", "/calendar", "/digital-tasbih", "/qibla-compass", "/prophetic-day", "/daily-reminders"].includes(p),
  quran: (p) => p === "/quran" || p === "/tafsir" || p === "/quran-audio",
};
console.log("\n=== LINKS (desktop) BY PAGE ===");
for (const r of results.filter((x) => x.viewport === "desktop")) {
  const hrefs = [...new Set((r.links || []).map((l) => l.href))];
  const ext = hrefs.filter((h) => h && /^https?:\/\//.test(h));
  const sample = hrefs.filter((h) => h && !h.startsWith("#")).slice(0, 40);
  console.log(`${r.route} [${hrefs.length} links, ${ext.length} external, ${(r.buttons || []).length} buttons] ${JSON.stringify(sample)}`);
}

// 6. Headings for key pages
console.log("\n=== HEADINGS (desktop) ===");
for (const r of results.filter((x) => x.viewport === "desktop")) {
  console.log(r.route, "|", (r.headings || []).join(" | "), "| TITLE:", r.title, "| lang/dir:", r.lang, r.dir, "| main:", r.hasMain, "sidebar:", r.hasSidebarNav);
}

// 7. Cross-section exits from kids pages
console.log("\n=== KIDS PAGE LINKS ===");
for (const r of results.filter((x) => x.viewport === "desktop" && groups.kids(x.route))) {
  const hrefs = [...new Set((r.links || []).map((l) => l.href))];
  const outside = hrefs.filter((h) => h && !(h === "/kids" || h.startsWith("/kids/") || h.endsWith("-kids") || h.startsWith("#")));
  console.log(r.route, "total=", hrefs.length, "outside=", JSON.stringify(outside.slice(0, 40)));
}
