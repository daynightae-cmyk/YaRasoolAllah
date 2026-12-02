/**
 * migrate.mjs — applies the SQL migrations in order.
 *
 * The repository keeps its schema as plain SQL (migrations/*.sql) so the
 * exact DDL that runs against Postgres is reviewable. This runner applies
 * every migration file that has not been applied yet, in filename order,
 * inside a transaction, and records what it applied.
 *
 * Usage:
 *   DATABASE_URL=... node scripts/migrate.mjs            # apply pending
 *   DATABASE_URL=... node scripts/migrate.mjs --status   # list only
 *
 * Nothing is applied without DATABASE_URL, and no secret is ever printed.
 */
import { readdir, readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { neon } from "@neondatabase/serverless";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const migrationsDir = join(root, "migrations");
const statusOnly = process.argv.includes("--status");

const url = process.env.DATABASE_URL?.trim();
if (!url) {
  console.error(
    "migrate: DATABASE_URL is not set.\n" +
      "Set it to your Postgres connection string (Neon/Supabase/etc.) and run again.",
  );
  process.exit(2);
}

const sql = neon(url);

/**
 * Split a migration file into single statements. The repository's migrations
 * never put a semicolon or a `--` inside a string literal, which is what makes
 * this simple splitter safe; a future migration that needs one should move to
 * a migration tool instead of loosening this.
 */
function splitStatements(body) {
  return body
    .split("\n")
    .map((line) => line.replace(/--.*$/, ""))
    .join("\n")
    .split(";")
    .map((statement) => statement.trim())
    .filter(Boolean);
}

const files = (await readdir(migrationsDir))
  .filter((name) => name.endsWith(".sql"))
  .sort();

await sql`
  CREATE TABLE IF NOT EXISTS schema_migrations (
    name text PRIMARY KEY,
    applied_at timestamp NOT NULL DEFAULT now()
  )
`;

const appliedRows = await sql`SELECT name FROM schema_migrations`;
const applied = new Set(appliedRows.map((row) => row.name));

let pending = 0;
for (const name of files) {
  const state = applied.has(name) ? "applied" : "pending";
  if (state === "pending") pending += 1;
  console.log(`${name.padEnd(38)} ${state}`);
}

if (statusOnly) {
  console.log(`\n${files.length} migration(s), ${pending} pending.`);
  process.exit(0);
}

if (pending === 0) {
  console.log("\nNothing to apply — the database is already up to date.");
  process.exit(0);
}

for (const name of files) {
  if (applied.has(name)) continue;
  const body = await readFile(join(migrationsDir, name), "utf8");
  console.log(`\napplying ${name}…`);
  try {
    const statements = splitStatements(body);
    if (statements.length === 0) throw new Error("migration contains no statements");
    // One HTTP round trip, one transaction: a migration either lands whole or
    // not at all.
    await sql.transaction(statements.map((statement) => sql(statement)));
    await sql`INSERT INTO schema_migrations (name) VALUES (${name})`;
    console.log(`applied ${name} (${statements.length} statements)`);
  } catch (error) {
    console.error(`FAILED ${name}:`, error?.message ?? error);
    process.exit(1);
  }
}

console.log("\nAll migrations applied.");
