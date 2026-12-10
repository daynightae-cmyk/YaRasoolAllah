/**
 * One-shot JSON → PostgreSQL identity migration (P0-03).
 *
 * Reads a legacy `data/auth-identities.json` file and inserts every identity
 * whose local user still exists in the target database through
 * `PgIdentityStore.add()` (unique-index safe: re-running skips existing rows).
 * Identities pointing at users that do not exist in the target database are
 * *reported and skipped* — never re-pointed to a different user id.
 *
 * The JSON file is never modified or deleted here; the operator archives it
 * after reviewing the report.
 *
 * Usage:
 *   npx tsx scripts/migrate-identity-store.mts [--file path/to/auth-identities.json]
 *
 * Requires SUPABASE_DATABASE_URL (+ SUPABASE_CA_CERT for Supabase targets).
 */
import process from "node:process";
import type { PasskeyCredential } from "../server/auth-identities";

const fileArgIndex = process.argv.indexOf("--file");
const file = fileArgIndex > -1 ? process.argv[fileArgIndex + 1] : "data/auth-identities.json";

function fingerprint(value: string): string {
  // Same 16-hex fingerprint the server logs use — never log raw identifiers.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createHash } = require("node:crypto") as typeof import("node:crypto");
  return createHash("sha256").update(value).digest("hex").slice(0, 16);
}

if (!process.env.SUPABASE_DATABASE_URL) {
  console.error("migrate-identity-store: SUPABASE_DATABASE_URL is required.");
  process.exit(1);
}

const { PgIdentityStore } = await import("../server/auth-identities");
const { storage } = await import("../server/storage");

const target = new PgIdentityStore();

// Reconstruct the in-file identities through the JSON reader: add() writes
// through, so we instead read the file via the store's own loader.
const { readFile } = await import("node:fs/promises");
const raw = JSON.parse(await readFile(file, "utf8")) as { identities?: Array<{ provider: string; providerAccountId: string; userId: number; email?: string; phone?: string; displayName?: string; credential?: unknown; createdAt?: string }> };
const identities = Array.isArray(raw.identities) ? raw.identities : [];
console.log(`migrate-identity-store: loaded ${identities.length} identities from ${file}`);

let migrated = 0;
let skippedMissingUser = 0;
let skippedDuplicate = 0;

for (const identity of identities) {
  if (identity.provider !== "google" && identity.provider !== "phone" && identity.provider !== "passkey") continue;
  const user = await storage.getUser(identity.userId);
  if (!user) {
    console.log(`  SKIP user-missing provider=${identity.provider} account=${fingerprint(identity.providerAccountId)} userId=${identity.userId}`);
    skippedMissingUser += 1;
    continue;
  }
  const existing = await target.findByProviderAccount(identity.provider, identity.providerAccountId);
  if (existing) {
    console.log(`  SKIP already-present provider=${identity.provider} account=${fingerprint(identity.providerAccountId)}`);
    skippedDuplicate += 1;
    continue;
  }
  await target.add({
    provider: identity.provider,
    providerAccountId: identity.providerAccountId,
    userId: user.id,
    ...(identity.email ? { email: identity.email } : {}),
    ...(identity.phone ? { phone: identity.phone } : {}),
    ...(identity.displayName ? { displayName: identity.displayName } : {}),
    ...(identity.credential && identity.provider === "passkey"
      ? { credential: identity.credential as PasskeyCredential }
      : {}),
  });
  console.log(`  OK provider=${identity.provider} account=${fingerprint(identity.providerAccountId)} userId=${user.id}`);
  migrated += 1;
}

console.log(
  `migrate-identity-store: migrated=${migrated} skipped-missing-user=${skippedMissingUser} skipped-duplicate=${skippedDuplicate}`,
);
if (migrated > 0 || skippedDuplicate > 0) {
  console.log("The JSON file was left untouched. Archive it after reviewing this report.");
}
