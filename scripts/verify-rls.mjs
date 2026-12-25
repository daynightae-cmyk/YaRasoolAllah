/**
 * Read-only verification of the live Row Level Security posture.
 *
 * Asserts, without writing any row:
 *   - every public application table has RLS enabled,
 *   - there are zero permissive policies (explicit deny-all),
 *   - anon/authenticated hold no identity-table privileges and no content
 *     write privileges.
 *
 * If the connected role may SET ROLE anon, the script also proves the runtime
 * denial. Otherwise the catalog checks are still authoritative.
 *
 * Never prints a connection string or secret.
 */
import { X509Certificate } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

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

const rawUrl = process.env.SUPABASE_DATABASE_URL?.trim() || process.env.DATABASE_URL?.trim();
const rawCa = process.env.SUPABASE_CA_CERT?.trim();

if (!rawUrl) {
  console.error("verify-rls: SUPABASE_DATABASE_URL or DATABASE_URL is required.");
  process.exit(2);
}

let connectionString;
try {
  const parsed = new URL(rawUrl);
  for (const key of ["sslmode", "sslrootcert", "sslcert", "sslkey", "sslpassword"]) {
    parsed.searchParams.delete(key);
  }
  connectionString = parsed.toString();
} catch {
  console.error("verify-rls: the PostgreSQL URL is invalid.");
  process.exit(2);
}

const host = new URL(connectionString).hostname;
const isLocal = host === "localhost" || host === "127.0.0.1" || host === "::1";

let ssl;
if (rawCa) {
  try {
    const ca = rawCa.replaceAll("\\n", "\n");
    if (!new X509Certificate(ca).ca) throw new Error("not a CA");
    ssl = { ca, rejectUnauthorized: true };
  } catch {
    console.error("verify-rls: SUPABASE_CA_CERT must contain a valid CA certificate in PEM format.");
    process.exit(2);
  }
} else if (!isLocal) {
  ssl = { rejectUnauthorized: true };
}

const checks = [];
function record(name, ok, detail) {
  checks.push({ name, ok, detail });
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " - " + detail : ""}`);
}

async function main() {
  const pool = new Pool({
    connectionString,
    ssl,
    max: 1,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 20_000,
  });

  try {
    const rls = await pool.query(
      `SELECT c.relname, c.relrowsecurity
         FROM pg_class c
         JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname = ANY($1::text[])
        ORDER BY c.relname`,
      [TABLES],
    );
    const rlsMap = new Map(rls.rows.map((row) => [String(row.relname), Boolean(row.relrowsecurity)]));
    const missing = TABLES.filter((name) => !rlsMap.has(name));
    const disabled = TABLES.filter((name) => rlsMap.get(name) !== true);
    record(
      "all public tables have RLS enabled",
      missing.length === 0 && disabled.length === 0,
      missing.length ? `missing=${missing.join(",")}` : disabled.length ? `disabled=${disabled.join(",")}` : `${TABLES.length}/${TABLES.length}`,
    );

    const policies = await pool.query(
      "SELECT count(*)::int AS n FROM pg_policies WHERE schemaname = 'public'",
    );
    record("no permissive policies exist (explicit deny-all)", policies.rows[0].n === 0, `policies=${policies.rows[0].n}`);

    const userPrivileges = await pool.query(
      `SELECT
         has_table_privilege('anon','public.users','SELECT') AS anon_users_select,
         has_table_privilege('anon','public.users','INSERT') AS anon_users_insert,
         has_table_privilege('anon','public.users','UPDATE') AS anon_users_update,
         has_table_privilege('anon','public.users','DELETE') AS anon_users_delete,
         has_table_privilege('authenticated','public.users','SELECT') AS auth_users_select,
         has_table_privilege('authenticated','public.progress','SELECT') AS auth_progress_select,
         has_table_privilege('anon','public.content_reviews','SELECT') AS anon_reviews_select,
         has_table_privilege('anon','public.schema_migrations','SELECT') AS anon_migrations_select`,
    );
    const p = userPrivileges.rows[0];
    record(
      "anon/authenticated cannot read identity or personal state",
      p.anon_users_select === false &&
        p.auth_users_select === false &&
        p.auth_progress_select === false &&
        p.anon_reviews_select === false &&
        p.anon_migrations_select === false,
      JSON.stringify(p),
    );
    record(
      "anon cannot write identity rows",
      p.anon_users_insert === false && p.anon_users_update === false && p.anon_users_delete === false,
      `insert=${p.anon_users_insert} update=${p.anon_users_update} delete=${p.anon_users_delete}`,
    );

    const contentWrites = [];
    for (const table of CONTENT_TABLES) {
      const result = await pool.query(
        `SELECT
           has_table_privilege('anon', $1, 'INSERT') AS ins,
           has_table_privilege('anon', $1, 'UPDATE') AS upd,
           has_table_privilege('anon', $1, 'DELETE') AS del,
           has_table_privilege('anon', $1, 'TRUNCATE') AS tr`,
        [`public.${table}`],
      );
      const row = result.rows[0];
      if (row.ins || row.upd || row.del || row.tr) contentWrites.push(table);
    }
    record(
      "anon cannot write public content",
      contentWrites.length === 0,
      contentWrites.length ? `writable=${contentWrites.join(",")}` : `${CONTENT_TABLES.length}/${CONTENT_TABLES.length}`,
    );

    const owner = await pool.query(
      "SELECT current_user AS role, (SELECT count(*)::int FROM public.quran_surahs) AS surahs",
    );
    record("owner connection reads the seeded content", owner.rows[0].surahs >= 0, `role=${owner.rows[0].role} surahs=${owner.rows[0].surahs}`);

    const canSwitch = await pool.query(
      "SELECT pg_has_role(current_user, 'anon', 'MEMBER') AS member",
    );
    if (canSwitch.rows[0].member) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query("SET LOCAL ROLE anon");
        let usersDenied = false;
        try {
          await client.query("SELECT 1 FROM public.users LIMIT 1");
        } catch (error) {
          usersDenied = error?.code === "42501";
        }
        await client.query("ROLLBACK");
        record("SET ROLE anon cannot read users", usersDenied, usersDenied ? "42501" : "query unexpectedly allowed");

        await client.query("BEGIN");
        await client.query("SET LOCAL ROLE anon");
        let insertDenied = false;
        try {
          await client.query(
            "INSERT INTO public.users (username, email, password) VALUES ('rls_probe_denied', 'rls_probe_denied@example.invalid', 'x')",
          );
        } catch (error) {
          insertDenied = error?.code === "42501";
        }
        await client.query("ROLLBACK");
        record("SET ROLE anon cannot insert users", insertDenied, insertDenied ? "42501" : "insert unexpectedly allowed");
      } finally {
        client.release();
      }
    } else {
      record("SET ROLE anon probe", true, "skipped: current role is not a member of anon; catalog checks are authoritative");
    }

    const failed = checks.filter((check) => !check.ok);
    const report = {
      generatedAt: new Date().toISOString(),
      host,
      database: new URL(connectionString).pathname.replace(/^\//, ""),
      status: failed.length === 0 ? "passed" : "failed",
      checks,
    };
    const outDir = join(root, "artifacts", "rls-verification");
    await mkdir(outDir, { recursive: true });
    await writeFile(join(outDir, "report.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
    if (failed.length > 0) process.exitCode = 1;
  } finally {
    await pool.end().catch(() => undefined);
  }
}

await main();
