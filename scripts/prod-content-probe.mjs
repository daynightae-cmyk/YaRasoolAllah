/**
 * Production content probe.
 *
 * The public content API is served by a Vercel serverless function that seeds
 * the governed content store on its first cold-start request. When that seed
 * fails (database unreachable, wrong connection string, decommissioned
 * provider) every `/api/content/*` route answers HTTP 500 while the HTML shell
 * still returns 200 — so the site looks "up" but serves no live data.
 *
 * This probe asks the live origin for the read-only governed routes and fails
 * loudly if any of them is not a real 200 JSON answer, so an outage like that
 * can never be mistaken for a healthy deploy.
 *
 * Usage:
 *   node scripts/prod-content-probe.mjs                      # probes the canonical origin
 *   PROBE_BASE_URL=https://staging.example node scripts/prod-content-probe.mjs
 *
 * Exit code 0 = every route healthy; 1 = at least one route failed.
 */

const base = (process.env.PROBE_BASE_URL ?? "https://www.yarasoolallah.it.com").replace(/\/+$/, "");
const timeoutMs = Number(process.env.PROBE_TIMEOUT_MS ?? 20000);

/** The governed public content reads every deploy must keep answering. */
const ROUTES = [
  "/api/content/status",
  "/api/content/quran/surahs",
  "/api/content/hadith/status",
  "/api/content/audio/reciters?sura=1",
];

function describeBody(text, contentType) {
  const trimmed = (text ?? "").trim();
  if (!trimmed) return "<empty body>";
  if ((contentType ?? "").includes("json")) {
    try {
      const parsed = JSON.parse(trimmed);
      const keys = Object.keys(parsed).slice(0, 6).join(", ");
      const shaped = Array.isArray(parsed)
        ? `${parsed.length} item(s)`
        : `{ ${keys}${keys ? ", …" : ""} }`;
      const detail =
        parsed && typeof parsed === "object" && !Array.isArray(parsed)
          ? [parsed.message, parsed.detail, parsed.cause].filter(Boolean).join(" | ")
          : "";
      return detail ? `${shaped} — ${detail}` : shaped;
    } catch {
      return `${trimmed.slice(0, 120)} (invalid JSON)`;
    }
  }
  return trimmed.slice(0, 120).replace(/\s+/g, " ");
}

async function probe(route) {
  const url = `${base}${route}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
      redirect: "manual",
    });
    const text = await response.text();
    const contentType = response.headers.get("content-type") ?? "";
    const ok = response.status === 200 && contentType.includes("json");
    return { route, status: response.status, ok, detail: describeBody(text, contentType) };
  } catch (error) {
    return { route, status: 0, ok: false, detail: error instanceof Error ? error.message : String(error) };
  } finally {
    clearTimeout(timer);
  }
}

const results = await Promise.all(ROUTES.map(probe));

let failures = 0;
for (const result of results) {
  const mark = result.ok ? "PASS" : "FAIL";
  if (!result.ok) failures += 1;
  console.log(`[${mark}] ${result.route} -> ${result.status || "no-response"} :: ${result.detail}`);
}

if (failures > 0) {
  console.error(
    `\n${failures} of ${results.length} governed content routes are unhealthy on ${base}.`,
  );
  console.error(
    "The HTML shell can still be 200 while the content function 500s — check the Vercel " +
      "function logs and the SUPABASE_DATABASE_URL / DATABASE_URL environment values.",
  );
  process.exit(1);
}

console.log(`\nAll ${results.length} governed content routes answered healthy on ${base}.`);
