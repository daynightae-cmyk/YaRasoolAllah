/**
 * G-06 smoke runner.
 *
 * Hits a running deployment over HTTP. Provide the origin via SMOKE_BASE_URL
 * (e.g. SMOKE_BASE_URL=https://www.yarasoolallah.it.com). With no base URL the
 * runner reports that it was skipped and exits 0, so it is safe to wire into a
 * build that does not stand up a server.
 *
 * It checks only public, unauthenticated read paths so it never mutates state.
 */
const base = process.env.SMOKE_BASE_URL?.trim();

const PATHS = [
  { path: "/api/health", expect: 200 },
  { path: "/", expect: 200 },
  { path: "/seerah", expect: 200 },
  { path: "/quran", expect: 200 },
  { path: "/hadith", expect: 200 },
  { path: "/library", expect: 200 },
];

if (!base) {
  console.log("[smoke] SMOKE_BASE_URL is not set; skipping HTTP smoke (exit 0).");
  process.exit(0);
}

const origin = base.replace(/\/+$/, "");
let failures = 0;

for (const { path, expect } of PATHS) {
  const url = `${origin}${path}`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    const response = await fetch(url, { signal: controller.signal, redirect: "follow" });
    clearTimeout(timer);
    const ok = response.status === expect;
    console.log(`[smoke] ${ok ? "ok  " : "FAIL"} ${response.status} ${url}`);
    if (!ok) failures += 1;
  } catch (error) {
    failures += 1;
    console.error(`[smoke] FAIL ${url}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

if (failures > 0) {
  console.error(`[smoke] ${failures} path(s) failed against ${origin}`);
  process.exit(1);
}
console.log(`[smoke] all ${PATHS.length} paths returned their expected status against ${origin}`);