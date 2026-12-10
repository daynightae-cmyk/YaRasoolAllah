/**
 * Fresh-database verification of the serverless schema bootstrap.
 *
 * `server/schema-bootstrap.ts` is the path a serverless deployment replays
 * without a shell. This script executes its statements against an empty
 * PostgreSQL twice, proving the RLS lockdown is reproducible and that a second
 * cold start is a safe no-op.
 *
 * Local/CI only. It refuses to run against a non-local host so it can never be
 * pointed at Production by accident.
 */
import { Client } from "pg";
import { mkdir, writeFile } from "node:fs/promises";
import { BOOTSTRAP_MIGRATIONS } from "../server/schema-bootstrap";

const rawUrl = process.env.DATABASE_URL?.trim();
if (!rawUrl) {
  console.error("verify-schema-bootstrap-fresh: DATABASE_URL is required.");
  process.exit(2);
}

const parsed = new URL(rawUrl);
if (!["localhost", "127.0.0.1", "::1"].includes(parsed.hostname)) {
  console.error("verify-schema-bootstrap-fresh: refusing to run against a non-local database.");
  process.exit(2);
}
for (const key of ["sslmode", "sslrootcert", "sslcert", "sslkey", "sslpassword"]) {
  parsed.searchParams.delete(key);
}

const TABLES = [
  "users",
  "progress",
  "bookmarks",
  "prayer_times",
  "quran_surahs",
  "quran_ayahs",
  "hadith_collections",
  "hadith_records",
  "knowledge_entries",
  "content_reviews",
  "schema_migrations",
];

const client = new Client({
  connectionString: parsed.toString(),
  ssl: false,
  connectionTimeoutMillis: 15_000,
});

const checks: Array<{ name: string; ok: boolean; detail: string }> = [];
function record(name: string, ok: boolean, detail = "") {
  checks.push({ name, ok, detail });
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " - " + detail : ""}`);
}

async function applyAll() {
  for (const migration of BOOTSTRAP_MIGRATIONS) {
    await client.query("BEGIN");
    try {
      for (const statement of migration.statements) await client.query(statement);
      await client.query(
        "INSERT INTO schema_migrations (name) VALUES ($1) ON CONFLICT (name) DO NOTHING",
        [migration.name],
      );
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      const detail = error instanceof Error ? error.message : String(error);
      throw new Error(`${migration.name}: ${detail}`);
    }
  }
}

async function main() {
  await client.connect();
  try {
    const version = await client.query("SELECT version() AS v");
    console.log("target: " + String(version.rows[0].v).split(",")[0]);

    await client.query(
      "CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamp NOT NULL DEFAULT now())",
    );

    await applyAll();
    console.log(`applied ${BOOTSTRAP_MIGRATIONS.length} bootstrap migrations`);

    // Second cold start: every statement must be safe to replay.
    await applyAll();
    record("bootstrap replays idempotently", true, `${BOOTSTRAP_MIGRATIONS.length * 2} statement batches`);

    const rls = await client.query(
      `SELECT c.relname, c.relrowsecurity
         FROM pg_class c
         JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname = ANY($1::text[])`,
      [TABLES],
    );
    const rlsMap = new Map(rls.rows.map((row) => [String(row.relname), Boolean(row.relrowsecurity)]));
    const disabled = TABLES.filter((name) => rlsMap.get(name) !== true);
    record("bootstrap enables RLS on every table", disabled.length === 0, disabled.length ? disabled.join(",") : `${TABLES.length}/${TABLES.length}`);

    const policies = await client.query("SELECT count(*)::int AS n FROM pg_policies WHERE schemaname = 'public'");
    record("bootstrap creates zero permissive policies", policies.rows[0].n === 0, `policies=${policies.rows[0].n}`);

    const privileges = await client.query(
      `SELECT
         has_table_privilege('anon','public.users','SELECT') AS anon_users_select,
         has_table_privilege('anon','public.users','INSERT') AS anon_users_insert,
         has_table_privilege('authenticated','public.progress','SELECT') AS auth_progress_select,
         has_table_privilege('anon','public.quran_surahs','INSERT') AS anon_quran_insert`,
    );
    const p = privileges.rows[0];
    record(
      "bootstrap leaves no anon/authenticated access",
      p.anon_users_select === false &&
        p.anon_users_insert === false &&
        p.auth_progress_select === false &&
        p.anon_quran_insert === false,
      JSON.stringify(p),
    );

    const seeded = await client.query("SELECT count(*)::int AS n FROM knowledge_entries");
    record("bootstrap leaves the content store empty for seeding", seeded.rows[0].n === 0, `rows=${seeded.rows[0].n}`);

    const failed = checks.filter((check) => !check.ok);
    const report = {
      generatedAt: new Date().toISOString(),
      database: parsed.pathname.replace(/^\//, ""),
      bootstrapMigrations: BOOTSTRAP_MIGRATIONS.map((migration) => migration.name),
      status: failed.length === 0 ? "passed" : "failed",
      checks,
    };
    const outDir = "artifacts/rls-verification";
    await mkdir(outDir, { recursive: true });
    await writeFile(`${outDir}/bootstrap-fresh-report.json`, JSON.stringify(report, null, 2) + "\n", "utf8");
    if (failed.length > 0) process.exitCode = 1;
  } finally {
    await client.end().catch(() => undefined);
  }
}

await main();
