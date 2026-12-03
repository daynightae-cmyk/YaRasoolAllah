/**
 * verify-kids-embeds — real-embed verification pass for the kids TV catalog.
 *
 * The discovery catalog records what YouTube *listed* for us (metadata only).
 * This script asks YouTube, video by video, whether the video still exists and
 * can be embedded in an official iframe player (oEmbed 200 + title/author).
 * oEmbed success is provider-confirmed metadata: the video is public and the
 * owning channel has not removed it. It is NOT a content, depiction, rights or
 * religious review — those stay pending in the governed ledger, exactly as
 * before. The output is a timestamped verdict file consumed by
 * `npm run ingest:media` (folded into embedding_status) and by the client
 * catalog overlay (embed-tested playable set).
 *
 * Dry-run: --dry-run prints the plan and writes nothing.
 * Idempotent: re-running overwrites the verdict file with a fresh timestamp;
 * it never touches the acquisition CSVs or the rights ledger.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  DISCOVERED_MEDIA_CATALOG,
  type MediaDiscoveryRecord,
} from "../../client/src/visual-golden/data/media-discovery.generated";
import { DISCOVERED_KIDS_VIDEOS } from "../../client/src/visual-golden/data/kids-youtube-discovered.generated";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const VERDICTS = resolve(root, "data-sources/kids/youtube/embed-verdicts.generated.json");
const CLIENT_VERDICTS = resolve(root, "client/src/visual-golden/data/kids-embed-verdicts.generated.ts");
const KIDS_CATEGORIES = new Set(["kids", "القرآن الكريم للأطفال"]);
const CONCURRENCY = 12;
const TIMEOUT_MS = 20000;
const RETRIES = 1;

function fail(message: string): never {
  console.error("verify-kids-embeds FAILED:", message);
  process.exit(1);
}

function kidsRecords(records: readonly MediaDiscoveryRecord[]): MediaDiscoveryRecord[] {
  const seen = new Set<string>();
  const out: MediaDiscoveryRecord[] = [];
  for (const record of records) {
    if (!record.video_id || !KIDS_CATEGORIES.has(record.category ?? "")) continue;
    if (seen.has(record.video_id)) continue;
    seen.add(record.video_id);
    out.push(record);
  }
  return out;
}

async function checkOembed(videoId: string): Promise<{ ok: true; title: string; author: string } | { ok: false; status: number | "network" }> {
  const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`;
  for (let attempt = 0; attempt <= RETRIES; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await fetch(url, { signal: controller.signal, headers: { accept: "application/json" } });
      clearTimeout(timer);
      if (response.status === 200) {
        const payload = (await response.json()) as { title?: string; author_name?: string };
        return { ok: true, title: payload.title ?? "", author: payload.author_name ?? "" };
      }
      if (response.status === 401 || response.status === 403 || response.status === 404) {
        return { ok: false, status: response.status };
      }
      // 429 / 5xx: honour a Retry-After-ish pause and retry once.
      if (attempt < RETRIES) await new Promise((r) => setTimeout(r, 2500));
    } catch {
      clearTimeout(timer);
      if (attempt < RETRIES) await new Promise((r) => setTimeout(r, 2500));
      else return { ok: false, status: "network" };
    }
  }
  return { ok: false, status: "network" };
}

function mapStatus(status: number | "network"): string {
  if (status === 401 || status === 403) return "PROVIDER_REFUSED";
  if (status === 404) return "UNAVAILABLE";
  return "UNTESTED";
}

/**
 * The verification set is the union of:
 *  - every kids record in the governed discovery catalog (872), and
 *  - the hand-recovered channel videos (kids-youtube-discovered.generated.ts),
 *    because two of them (seerah series) predate the discovery expansion and
 *    are not part of the 872. Their ids must also carry a provider verdict so
 *    the client can label them honestly.
 */
function probeIds(): string[] {
  const ids = new Set<string>();
  for (const record of kidsRecords(DISCOVERED_MEDIA_CATALOG)) ids.add(record.video_id);
  for (const video of DISCOVERED_KIDS_VIDEOS) ids.add(video.providerVideoId);
  return [...ids];
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const dryRun = args.has("--dry-run");
  const unique = probeIds();
  console.log(`verify-kids-embeds: ${unique.length} unique kids videos, concurrency ${CONCURRENCY}${dryRun ? " (dry-run)" : ""}`);
  if (dryRun) return;

  type Verdict = { video_id: string; embeddable: boolean; status: "VERIFIED" | "PROVIDER_REFUSED" | "UNAVAILABLE" | "UNTESTED"; title?: string; author?: string };
  const results = new Map<string, Verdict>();
  let index = 0;
  let done = 0;
  async function worker() {
    for (;;) {
      const next = index;
      index += 1;
      if (next >= unique.length) return;
      const videoId = unique[next] as string;
      const result = await checkOembed(videoId);
      if (result.ok) {
        results.set(videoId, { video_id: videoId, embeddable: true, status: "VERIFIED", title: result.title, author: result.author });
      } else {
        results.set(videoId, { video_id: videoId, embeddable: false, status: mapStatus(result.status) });
      }
      done += 1;
      if (done % 50 === 0) console.log(`  verified ${done}/${unique.length}`);
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, unique.length) }, () => worker()));

  const verified = [...results.values()].filter((v) => v.embeddable).length;
  const refused = [...results.values()].filter((v) => v.status === "PROVIDER_REFUSED").length;
  const unavailable = [...results.values()].filter((v) => v.status === "UNAVAILABLE").length;
  const untested = [...results.values()].filter((v) => v.status === "UNTESTED").length;
  const payload = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    method: "YouTube oEmbed (official provider metadata endpoint), provider-confirmed public embeddability; not a content, depiction, rights or religious review",
    totals: { unique: unique.length, verified, refused, unavailable, untested },
    verdicts: [...results.values()].sort((a, b) => a.video_id.localeCompare(b.video_id)),
  };
  mkdirSync(dirname(VERDICTS), { recursive: true });
  writeFileSync(VERDICTS, `${JSON.stringify(payload, null, 2)}\n`, "utf8");

  const clientModule = [
    "/** GENERATED by scripts/acquire/verify-kids-embeds.ts. Do not hand-edit. */",
    "/**",
    " * Real-embed verdicts from the official YouTube oEmbed endpoint.",
    " *",
    " * VERIFIED means: at generatedAt the provider confirmed this video is public",
    " * and embeddable in an official iframe player. It is NOT a content, depiction,",
    " * rights or religious review — those remain governed in the discovery ledger.",
    " *",
    " * UNTESTED means the verification pass could not reach the provider for this",
    " * id (network limits). The client offers it as an embed attempt with a live",
    " * error fallback, and never labels it verified.",
    " */",
    "export interface KidsEmbedVerdict {",
    "  videoId: string;",
    "  embeddable: boolean;",
    '  status: "VERIFIED" | "PROVIDER_REFUSED" | "UNAVAILABLE" | "UNTESTED";',
    "}",
    "",
    `export const KIDS_EMBED_VERDICTS: KidsEmbedVerdict[] = ${JSON.stringify(
      payload.verdicts.map((verdict) => ({
        videoId: verdict.video_id,
        embeddable: verdict.embeddable,
        status: verdict.status,
      })),
      null,
      2,
    )};`,
    "",
    `export const KIDS_EMBED_VERDICTS_GENERATED_AT = ${JSON.stringify(payload.generatedAt)};`,
    "",
    `export const KIDS_EMBED_VERDICTS_TOTALS = ${JSON.stringify(payload.totals)};`,
    "",
  ].join("\n");
  writeFileSync(CLIENT_VERDICTS, clientModule, "utf8");
  console.log(`verify-kids-embeds PASS: ${verified} VERIFIED · ${refused} PROVIDER_REFUSED · ${unavailable} UNAVAILABLE · ${untested} UNTESTED -> ${VERDICTS}`);
  console.log(`  client module -> ${CLIENT_VERDICTS}`);
  if (untested > 0) console.log("  NOTE: UNTESTED ids (network limits) stay playable-attempt with runtime fallback; they are not declared verified.");
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main().catch((error) => fail(String(error)));
}
