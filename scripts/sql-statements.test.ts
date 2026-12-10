import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { splitSqlStatements } from "./sql-statements.mjs";

function migration(name) {
  return readFileSync(new URL(`../migrations/${name}`, import.meta.url), "utf8");
}

test("CRLF migrations strip comments before splitting", () => {
  const statements = splitSqlStatements(migration("0003_content_keys.sql"));
  assert.equal(statements.length, 4);
  assert.ok(statements[0].includes("ADD COLUMN IF NOT EXISTS content_key"));
  for (const statement of statements) {
    assert.ok(!statement.trimStart().startsWith("--"), "no statement may start with a comment");
    assert.ok(!statement.includes("--"), "line comments must be removed");
  }
});

test("the RLS lockdown migration is split into its executable statements", () => {
  const statements = splitSqlStatements(migration("0006_rls_lockdown.sql"));
  assert.equal(statements.length, 15);
  assert.equal(statements.filter((statement) => statement.startsWith("DO $$")).length, 1);
  assert.equal(statements.filter((statement) => statement.startsWith("ALTER TABLE")).length, 11);
  assert.equal(statements.filter((statement) => statement.startsWith("REVOKE")).length, 3);
});

test("a dollar-quoted DO block is one statement", () => {
  const statements = splitSqlStatements(
    ["DO $$", "BEGIN", "  PERFORM 1;", "  PERFORM 2;", "END", "$$;", "SELECT 1;"].join("\r\n"),
  );
  assert.equal(statements.length, 2);
  assert.ok(statements[0].startsWith("DO $$"));
  assert.ok(statements[0].endsWith("$$"));
  assert.equal(statements[1], "SELECT 1");
});

test("a semicolon inside a line comment never splits a statement", () => {
  const statements = splitSqlStatements(
    ["-- one; two; three", "SELECT 1;", "-- tail", "SELECT 2;"].join("\r\n"),
  );
  assert.deepEqual(statements, ["SELECT 1", "SELECT 2"]);
});

test("a semicolon inside a quoted literal never splits a statement", () => {
  const statements = splitSqlStatements("INSERT INTO t VALUES ('a;b'), ('it''s;ok');\nSELECT 2;");
  assert.equal(statements.length, 2);
  assert.ok(statements[0].includes("'a;b'"));
  assert.ok(statements[0].includes("'it''s;ok'"));
});
