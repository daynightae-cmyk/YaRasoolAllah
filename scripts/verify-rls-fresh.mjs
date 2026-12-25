/**
 * Fresh-database RLS verification.
 *
 * Applies every repository migration, in order, to a database that starts
 * empty, then asserts that the resulting security posture is fail-closed:
 * RLS enabled everywhere, zero permissive policies, and no anon/authenticated
 * access to identity rows or content writes.
 *
 * Intended for a local embedded PostgreSQL or a CI service container. It never
 * prints the connection string.
 */
import { readdir, readFile, mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import { splitSqlStatements } from "./sql-statements.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const migrationsDir = join(root, "migrations");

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
  "mh_content_registry",
  "mh_recitation_sources",
  "mh_recitations",
  "mh_recitation_tracks",
  "mh_adhkar_items",
  "mh_service_content",
  "mh_child_profiles",
  "mh_hifz_items",
  "mh_hifz_reviews",
  "mh_game_sessions",
  "mh_family_circles",
  "mh_family_circle_members",
  "mh_khatma_campaigns",
  "mh_khatma_claims",
  "mh_teacher_links",
  "mh_ruqyah_evidence",
  "mh_circle_members",
  "mh_circle_submissions",
];

const CONTENT_TABLES = [
  "quran_surahs",
  "quran_ayahs",
  "hadith_collections",
  "hadith_records",
  "knowledge_entries",
];

const rawUrl = process.env.DATABASE_URL?.trim() || process.env.SUPABASE_DATABASE_URL?.trim();
if (!rawUrl) {
  console.error("verify-rls-fresh: DATABASE_URL is required (local or CI database).");
  process.exit(2);
}

const parsed = new URL(rawUrl);
const isLocal = ["localhost", "127.0.0.1", "::1"].includes(parsed.hostname);
for (const key of ["sslmode", "sslrootcert", "sslcert", "sslkey", "sslpassword"]) {
  parsed.searchParams.delete(key);
}

const client = new Client({
  connectionString: parsed.toString(),
  ssl: isLocal ? false : { rejectUnauthorized: true },
  connectionTimeoutMillis: 15_000,
});

const checks = [];
function record(name, ok, detail) {
  checks.push({ name, ok, detail });
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " - " + detail : ""}`);
}


async function expectSqlState(sql, state) {
  await client.query("BEGIN");
  try {
    await client.query(sql);
    return { denied: false, state: "unexpected-success" };
  } catch (error) {
    return { denied: error?.code === state, state: error?.code ?? "unknown" };
  } finally {
    await client.query("ROLLBACK").catch(() => undefined);
  }
}

async function main() {
  await client.connect();

  try {
    const version = await client.query("SELECT version() AS v");
    console.log("target: " + String(version.rows[0].v).split(",")[0]);


    await client.query(
      "CREATE TABLE IF NOT EXISTS public.schema_migrations (name text PRIMARY KEY, applied_at timestamp NOT NULL DEFAULT now())",
    );

    const files = (await readdir(migrationsDir)).filter((name) => name.endsWith(".sql")).sort();
    const applied = new Set(
      (await client.query("SELECT name FROM public.schema_migrations")).rows.map((row) => String(row.name)),
    );

    let appliedCount = 0;
    for (const name of files) {
      if (applied.has(name)) continue;
      const body = await readFile(join(migrationsDir, name), "utf8");
      const statements = splitSqlStatements(body);
      if (statements.length === 0) throw new Error(`${name} contains no statements`);
      await client.query("BEGIN");
      try {
        for (const statement of statements) await client.query(statement);
        await client.query("INSERT INTO public.schema_migrations (name) VALUES ($1)", [name]);
        await client.query("COMMIT");
        appliedCount += 1;
        console.log(`applied ${name} (${statements.length} statements)`);
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw new Error(`${name}: ${error?.message ?? error}`);
      }
    }
    console.log(`applied ${appliedCount} pending migration(s); ${files.length} total`);

    const rls = await client.query(
      `SELECT c.relname, c.relrowsecurity
         FROM pg_class c
         JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname = ANY($1::text[])`,
      [TABLES],
    );
    const rlsMap = new Map(rls.rows.map((row) => [String(row.relname), Boolean(row.relrowsecurity)]));
    const disabled = TABLES.filter((name) => rlsMap.get(name) !== true);
    record("fresh database: every public table has RLS enabled", disabled.length === 0, disabled.length ? disabled.join(",") : `${TABLES.length}/${TABLES.length}`);

    const policies = await client.query("SELECT count(*)::int AS n FROM pg_policies WHERE schemaname = 'public'");
    record("fresh database: zero permissive policies", policies.rows[0].n === 0, `policies=${policies.rows[0].n}`);

    const privileges = await client.query(
      `SELECT
         has_table_privilege('anon','public.users','SELECT') AS anon_users_select,
         has_table_privilege('anon','public.users','INSERT') AS anon_users_insert,
         has_table_privilege('authenticated','public.users','SELECT') AS auth_users_select,
         has_table_privilege('authenticated','public.progress','INSERT') AS auth_progress_insert,
         has_table_privilege('anon','public.content_reviews','SELECT') AS anon_reviews_select,
         has_table_privilege('anon','public.schema_migrations','SELECT') AS anon_migrations_select`,
    );
    const p = privileges.rows[0];
    record(
      "fresh database: anon/authenticated have no identity privileges",
      p.anon_users_select === false &&
        p.anon_users_insert === false &&
        p.auth_users_select === false &&
        p.auth_progress_insert === false &&
        p.anon_reviews_select === false &&
        p.anon_migrations_select === false,
      JSON.stringify(p),
    );

    const writable = [];
    for (const table of CONTENT_TABLES) {
      const result = await client.query(
        `SELECT
           has_table_privilege('anon', $1, 'INSERT') AS ins,
           has_table_privilege('anon', $1, 'UPDATE') AS upd,
           has_table_privilege('anon', $1, 'DELETE') AS del`,
        [`public.${table}`],
      );
      const row = result.rows[0];
      if (row.ins || row.upd || row.del) writable.push(table);
    }
    record("fresh database: anon cannot write content", writable.length === 0, writable.length ? writable.join(",") : `${CONTENT_TABLES.length}/${CONTENT_TABLES.length}`);

    const anonUsers = await expectSqlState("SET LOCAL ROLE anon; SELECT 1 FROM public.users LIMIT 1", "42501");
    record("fresh database: anon SELECT on users is denied", anonUsers.denied, anonUsers.state);

    const anonInsert = await expectSqlState(
      "SET LOCAL ROLE anon; INSERT INTO public.users (username,email,password) VALUES ('rls_probe','rls_probe@example.invalid','x')",
      "42501",
    );
    record("fresh database: anon INSERT into users is denied", anonInsert.denied, anonInsert.state);

    await client.query("BEGIN");
    await client.query("SET LOCAL ROLE anon");
    let contentRows = null;
    let contentState = "ok";
    try {
      const result = await client.query("SELECT count(*)::int AS n FROM public.quran_surahs");
      contentRows = result.rows[0].n;
    } catch (error) {
      contentState = error?.code ?? "unknown";
    }
    await client.query("ROLLBACK");
    const contentDenied = contentState === "42501" || contentRows === 0;
    record("fresh database: anon read of content is fail-closed", contentDenied, contentRows !== null ? `rows=${contentRows}` : `state=${contentState}`);

    await client.query("BEGIN");
    const ownerInsert = await client.query(
      "INSERT INTO public.users (username,email,password) VALUES ('rls_owner_probe','rls_owner_probe@example.invalid','x') RETURNING id",
    );
    await client.query("ROLLBACK");
    record("fresh database: table owner keeps write access (rolled back)", Boolean(ownerInsert.rows[0]?.id), `id=${ownerInsert.rows[0]?.id ?? "none"}`);

    const failed = checks.filter((check) => !check.ok);
    const report = {
      generatedAt: new Date().toISOString(),
      database: parsed.pathname.replace(/^\//, ""),
      migrationsApplied: appliedCount,
      migrationsTotal: files.length,
      status: failed.length === 0 ? "passed" : "failed",
      checks,
    };
    const outDir = join(root, "artifacts", "rls-verification");
    await mkdir(outDir, { recursive: true });
    await writeFile(join(outDir, "fresh-db-report.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
    if (failed.length > 0) process.exitCode = 1;
  } finally {
    await client.end().catch(() => undefined);
  }
}

await main();
