/**
 * Applies the repository PostgreSQL migrations in order.
 *
 * Usage:
 *   SUPABASE_DATABASE_URL=... node scripts/migrate.mjs
 *   SUPABASE_DATABASE_URL=... node scripts/migrate.mjs --status
 *
 * Use the Supabase direct connection or session pooler for operator-run
 * migrations. The application runtime uses the transaction pooler.
 * Nothing is applied without SUPABASE_DATABASE_URL; credentials are never logged.
 */
import { Pool } from "pg";
import { readdir, readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const migrationsDir = join(root, "migrations");
const statusOnly = process.argv.includes("--status");
const url = process.env.SUPABASE_DATABASE_URL?.trim();

if (!url) {
  console.error(
    "migrate: SUPABASE_DATABASE_URL is not set. Set it to the Supabase PostgreSQL connection string.",
  );
  process.exit(2);
}

const pool = new Pool({
  connectionString: url,
  max: 1,
  connectionTimeoutMillis: 10_000,
  idleTimeoutMillis: 20_000,
});

/**
 * The repository migrations avoid semicolons and SQL comments inside quoted
 * literals. Keep this parser constrained to those reviewed migration files.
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

async function main() {
  try {
    const files = (await readdir(migrationsDir))
      .filter((name) => name.endsWith(".sql"))
      .sort();

    await pool.query(
      "CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamp NOT NULL DEFAULT now())",
    );

    const appliedResult = await pool.query("SELECT name FROM schema_migrations");
    const applied = new Set(appliedResult.rows.map((row) => String(row.name)));

    let pending = 0;
    for (const name of files) {
      const state = applied.has(name) ? "applied" : "pending";
      if (state === "pending") pending += 1;
      console.log(name.padEnd(38) + " " + state);
    }

    if (statusOnly) {
      console.log("\n" + files.length + " migration(s), " + pending + " pending.");
      return;
    }

    if (pending === 0) {
      console.log("\nNothing to apply — the database is already up to date.");
      return;
    }

    const client = await pool.connect();
    try {
      for (const name of files) {
        if (applied.has(name)) continue;

        const body = await readFile(join(migrationsDir, name), "utf8");
        const statements = splitStatements(body);
        if (statements.length === 0) throw new Error(name + " contains no statements");

        console.log("\napplying " + name + "…");
        try {
          await client.query("BEGIN");
          for (const statement of statements) await client.query(statement);
          await client.query(
            "INSERT INTO schema_migrations (name) VALUES ($1)",
            [name],
          );
          await client.query("COMMIT");
          console.log("applied " + name + " (" + statements.length + " statements)");
        } catch (error) {
          await client.query("ROLLBACK").catch(() => undefined);
          console.error("FAILED " + name + ":", error?.message ?? error);
          process.exitCode = 1;
          return;
        }
      }

      console.log("\nAll migrations applied.");
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("migrate failed:", error?.message ?? error);
    process.exitCode = 1;
  } finally {
    await pool.end().catch(() => undefined);
  }
}

await main();