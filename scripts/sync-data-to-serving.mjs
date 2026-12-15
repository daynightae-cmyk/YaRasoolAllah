/**
 * Sync the serving copy of import-pack data.
 *
 * WP-R8 wants one data source feeding the client. This script copies the
 * checked-in import packs (when present) into `client/public/data/` and writes a
 * SHA manifest so drift is visible. It is idempotent and a no-op when the source
 * tree is absent, so it never breaks a build that does not carry the staging
 * packs (e.g. the Vercel build only sees the repo).
 *
 * The tracked hadith corpus under `client/public/data/hadith/` is intentionally
 * left untouched: it is the deployed copy of record.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const sourceRoot = join(repoRoot, "_data-staging", "18_IMPORT_PACKAGES");
const targetRoot = join(repoRoot, "client", "public", "data");
const manifestPath = join(repoRoot, "client", "public", "data", "sync-manifest.json");

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

if (!existsSync(sourceRoot)) {
  console.log("[sync:data] no _data-staging/18_IMPORT_PACKAGES; nothing to sync (tracked data in client/public/data stays authoritative).");
  process.exit(0);
}

const manifest = { generatedAt: new Date().toISOString(), source: relative(repoRoot, sourceRoot), files: {} };
let copied = 0;

for (const file of walk(sourceRoot)) {
  const rel = relative(sourceRoot, file);
  const dest = join(targetRoot, rel);
  mkdirSync(dirname(dest), { recursive: true });
  const bytes = readFileSync(file);
  copyFileSync(file, dest);
  manifest.files[rel] = { bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") };
  copied += 1;
}

mkdirSync(targetRoot, { recursive: true });
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
console.log(`[sync:data] copied ${copied} file(s); manifest written to ${relative(repoRoot, manifestPath)}.`);