/**
 * Schema bootstrap — keeps the serverless DDL honest.
 *
 * Production runs without a shell, so `server/schema-bootstrap.ts` replays the
 * migrations itself. The risk is drift: someone edits `migrations/*.sql` and
 * the deployed function creates an older schema. These tests read the real
 * migration files and fail the moment the two disagree.
 *
 * They also assert the properties the deployment depends on:
 * - every bootstrap statement is idempotent,
 * - each migration file has exactly one bootstrap group,
 * - memory mode never touches a database.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  BOOTSTRAP_MIGRATIONS,
  ensureDatabaseSchema,
} from "../server/schema-bootstrap";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const migrationsDir = join(repoRoot, "migrations");

const migrationFiles = readdirSync(migrationsDir)
  .filter((name) => name.endsWith(".sql"))
  .sort();

const bootstrapSql = BOOTSTRAP_MIGRATIONS.flatMap((migration) => migration.statements).join("\n");

function namesIn(source: string, pattern: RegExp): string[] {
  return Array.from(source.matchAll(pattern), (match) => match[1]);
}

describe("schema bootstrap", () => {
  it("covers every migration file, in order, exactly once", () => {
    assert.deepEqual(
      BOOTSTRAP_MIGRATIONS.map((migration) => migration.name),
      migrationFiles,
    );
  });

  it("creates every table the migrations create", () => {
    const tables = new Set<string>();
    for (const file of migrationFiles) {
      const sql = readFileSync(join(migrationsDir, file), "utf8");
      for (const table of namesIn(sql, /CREATE TABLE IF NOT EXISTS\s+([a-z_]+)/g)) {
        tables.add(table);
      }
    }
    assert.ok(tables.size >= 9, `expected at least 9 tables, found ${tables.size}`);
    for (const table of tables) {
      assert.match(
        bootstrapSql,
        new RegExp(`CREATE TABLE IF NOT EXISTS ${table}\\b`),
        `bootstrap is missing table ${table}`,
      );
    }
  });

  it("creates every unique index the migrations create", () => {
    const indexes = new Set<string>();
    for (const file of migrationFiles) {
      const sql = readFileSync(join(migrationsDir, file), "utf8");
      for (const index of namesIn(sql, /CREATE UNIQUE INDEX IF NOT EXISTS\s+([a-z_]+)/g)) {
        indexes.add(index);
      }
    }
    assert.ok(indexes.size >= 3, `expected at least 3 unique indexes, found ${indexes.size}`);
    for (const index of indexes) {
      assert.match(
        bootstrapSql,
        new RegExp(`CREATE UNIQUE INDEX IF NOT EXISTS ${index}\\b`),
        `bootstrap is missing unique index ${index}`,
      );
    }
  });

  it("adds every column the migrations add", () => {
    const columns = new Set<string>();
    for (const file of migrationFiles) {
      const sql = readFileSync(join(migrationsDir, file), "utf8");
      for (const column of namesIn(sql, /ADD COLUMN IF NOT EXISTS\s+([a-z_]+)/g)) {
        columns.add(column);
      }
    }
    for (const column of columns) {
      assert.match(
        bootstrapSql,
        new RegExp(`ADD COLUMN IF NOT EXISTS ${column}\\b`),
        `bootstrap is missing column ${column}`,
      );
    }
  });

  it("bootstraps the same RLS lockdown the migrations declare", () => {
    const rlsTables = new Set<string>();
    for (const file of migrationFiles) {
      const sql = readFileSync(join(migrationsDir, file), "utf8");
      for (const table of namesIn(sql, /ALTER TABLE\s+public\.([a-z_]+)\s+ENABLE ROW LEVEL SECURITY/g)) {
        rlsTables.add(table);
      }
    }
    assert.ok(rlsTables.size >= 11, `expected at least 11 RLS tables, found ${rlsTables.size}`);
    for (const table of rlsTables) {
      assert.match(
        bootstrapSql,
        new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY`),
        `bootstrap is missing the RLS lockdown for ${table}`,
      );
    }
    assert.match(bootstrapSql, /REVOKE ALL PRIVILEGES ON TABLE[\s\S]*public\.users/);
    assert.match(bootstrapSql, /REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public/);
  });

  it("keeps the substring layer indexable on every mirrored corpus", () => {
    // Search falls back to ILIKE over the folded copy when the token layer finds
    // nothing. Without a trigram index that fallback reads the whole table.
    const trigramMigration = BOOTSTRAP_MIGRATIONS.find((m) => m.name === "0016_trigram_substring_indexes.sql");
    assert.ok(trigramMigration, "0016_trigram_substring_indexes.sql is not in the bootstrap list");
    const sql = trigramMigration.statements.join("\n");
    for (const index of [
      "hadith_corpus_records_text_plain_trgm_idx",
      "library_works_search_plain_trgm_idx",
      "quran_ayahs_text_plain_trgm_idx",
    ]) {
      assert.match(sql, new RegExp(`CREATE INDEX IF NOT EXISTS ${index}\\b`), `bootstrap is missing ${index}`);
      assert.match(sql, new RegExp(`${index}[\\s\\S]{0,120}gin_trgm_ops`), `${index} is not a trigram index`);
    }
    // pg_trgm is not guaranteed on every PostgreSQL host, so the DDL must degrade
    // to a notice rather than failing a deploy.
    assert.match(sql, /pg_available_extensions/);
    assert.match(sql, /RAISE NOTICE/);
    for (const statement of trigramMigration.statements) {
      assert.match(statement, /^DO \$\$/, "the trigram DDL must stay a guarded DO block");
    }
  });

  it("keeps every statement idempotent", () => {    for (const migration of BOOTSTRAP_MIGRATIONS) {
      for (const statement of migration.statements) {
        const normalized = statement.trim().toUpperCase();
        const guarded =
          normalized.startsWith("CREATE TABLE IF NOT EXISTS") ||
          normalized.startsWith("CREATE INDEX IF NOT EXISTS") ||
          normalized.startsWith("CREATE UNIQUE INDEX IF NOT EXISTS") ||
          normalized.startsWith("DROP INDEX IF EXISTS") ||
          normalized.startsWith("DO $$") ||
          normalized.startsWith("REVOKE ") ||
          normalized.startsWith("ALTER TABLE") && normalized.includes("ADD COLUMN IF NOT EXISTS") ||
          normalized.startsWith("ALTER TABLE") && normalized.includes("ENABLE ROW LEVEL SECURITY");
        assert.ok(
          guarded,
          `${migration.name} contains a non-idempotent statement: ${statement.slice(0, 80)}`,
        );
      }
    }
  });

  it("is a no-op in memory mode and never opens a connection", async () => {
    const previous = process.env.SUPABASE_DATABASE_URL;
    delete process.env.SUPABASE_DATABASE_URL;
    try {
      await ensureDatabaseSchema();
    } finally {
      if (previous !== undefined) process.env.SUPABASE_DATABASE_URL = previous;
    }
  });

  it("fails fast instead of half-seeding when the schema cannot be applied", async () => {
    // A syntactically valid but unreachable Supabase PostgreSQL endpoint: the bootstrap must
    // reject, so the content API reports the real cause rather than serving
    // an empty store.
    const previous = process.env.SUPABASE_DATABASE_URL;
    process.env.SUPABASE_DATABASE_URL = "postgresql://user:pass@127.0.0.1:1/none";
    try {
      await assert.rejects(ensureDatabaseSchema());
    } finally {
      if (previous === undefined) delete process.env.SUPABASE_DATABASE_URL;
      else process.env.SUPABASE_DATABASE_URL = previous;
    }
  });
});
