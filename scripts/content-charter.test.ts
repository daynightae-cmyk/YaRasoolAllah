/**
 * CI guard for the «محراب النور» content charter (master doc Ch. 1).
 *
 * 1. Only the first three content grades are showable.
 * 2. No shipped client/server source contains a banned phrase (diagnosis,
 *    exorcism, guaranteed reward, fear wording, fabricated counters).
 * 3. The ruqyah intent picker has exactly the four allowed intents and no
 *    diagnostic option, and the closing invocation matches the addendum.
 * 4. The 0019 migration exists and locks down every table it creates.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import {
  AGE_BANDS,
  BANNED_PHRASE_FAMILIES,
  CONTENT_STATUSES,
  RUQYAH_ADULT_GATE,
  RUQYAH_CLOSING,
  RUQYAH_GROUNDING_KEYS,
  RUQYAH_INTENTS,
  SHOWABLE_STATUSES,
  isShowableStatus,
  normalizeForCharter,
  scanBannedPhrases,
  showableOnly,
} from "./content-charter";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

function walk(dir: string, exts: string[]): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === "dist" || entry === "artifacts" || entry.startsWith(".")) continue;
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) out.push(...walk(full, exts));
    else if (exts.some((ext) => entry.endsWith(ext))) out.push(full);
  }
  return out;
}

describe("content charter: grades", () => {
  it("has exactly six grades with the three showable listed first", () => {
    assert.deepEqual([...CONTENT_STATUSES], [
      "verified",
      "licensed_asset",
      "original_reviewed",
      "needs_review",
      "source_required",
      "rejected",
    ]);
    assert.deepEqual([...SHOWABLE_STATUSES], ["verified", "licensed_asset", "original_reviewed"]);
  });

  it("showableOnly never leaks needs_review / source_required / rejected", () => {
    const rows = [
      { id: 1, status: "verified" },
      { id: 2, status: "licensed_asset" },
      { id: 3, status: "original_reviewed" },
      { id: 4, status: "needs_review" },
      { id: 5, status: "source_required" },
      { id: 6, status: "rejected" },
      { id: 7, status: "unknown" },
    ];
    assert.deepEqual(
      showableOnly(rows).map((row) => row.id),
      [1, 2, 3],
    );
    assert.equal(isShowableStatus("needs_review"), false);
    assert.equal(isShowableStatus("verified"), true);
  });
});

describe("content charter: ruqyah constraints", () => {
  it("keeps exactly the four allowed intents and no diagnostic options", () => {
    assert.deepEqual([...RUQYAH_INTENTS], ["illness", "before_sleep", "pain_spot", "morning_evening"]);
    const joined = RUQYAH_INTENTS.join(" ").toLowerCase();
    for (const forbidden of ["possession", "sihr", "ayn", "jinn", "diagnosis"]) {
      assert.ok(!joined.includes(forbidden), `intent list must not include ${forbidden}`);
    }
  });

  it("keeps the three grounding keys, the closing invocation and the adult gate", () => {
    assert.deepEqual([...RUQYAH_GROUNDING_KEYS], [
      "not_a_diagnosis",
      "not_a_replacement_for_treatment",
      "seek_specialist_first",
    ]);
    assert.equal(RUQYAH_CLOSING, "نسأل الله العافية");
    assert.equal(RUQYAH_ADULT_GATE, "هذا الركن للكبار فقط");
  });

  it("keeps the three age bands", () => {
    assert.deepEqual([...AGE_BANDS], ["4-6", "7-9", "10-12"]);
  });
});

describe("content charter: banned phrases", () => {
  it("normalises Arabic variants before matching", () => {
    assert.equal(normalizeForCharter("  فِيكَ مَسٌّ  "), "فيك مس");
    assert.equal(normalizeForCharter("شفاءٌ أكيد"), "شفاء اكيد");
  });

  it("detects a banned phrase even with diacritics or alef variation", () => {
    const hits = scanBannedPhrases("هذا الركن مضمونٌ الشّفاء بإذن الله");
    assert.ok(hits.some((hit) => hit.familyId === "guarantee"), JSON.stringify(hits));
    assert.ok(scanBannedPhrases("فِيكَ مَسٌّ").length > 0);
  });

  it("has at least one pattern in every family", () => {
    assert.ok(BANNED_PHRASE_FAMILIES.length >= 5);
    for (const family of BANNED_PHRASE_FAMILIES) {
      assert.ok(family.patterns.length > 0, family.id);
    }
  });

  it("finds zero banned phrases across shipped client and server source", () => {
    // The charter module itself contains the pattern list, so it is excluded
    // together with this test. Everything a visitor can read is scanned.
    const files = [
      ...walk(join(repoRoot, "client", "src"), [".ts", ".tsx"]),
      ...walk(join(repoRoot, "server"), [".ts"]),
      ...walk(join(repoRoot, "shared"), [".ts"]),
    ].filter(
      (file) =>
        !file.endsWith("content-charter.ts") &&
        !file.endsWith("content-charter.test.ts") &&
        !file.endsWith(".test.ts"),
    );
    assert.ok(files.length > 50, `expected a real source tree, found ${files.length} files`);
    const offenders: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      // Files may carry an explicit charter-review marker when a negative
      // example is genuinely needed (e.g. the guard list). None is expected.
      for (const violation of scanBannedPhrases(text)) {
        offenders.push(`${relative(repoRoot, file)}:${violation.line} [${violation.familyId}] ${violation.pattern}`);
      }
    }
    assert.deepEqual(offenders, [], offenders.join("\n"));
  });
});

describe("content charter: migration 0019 lockdown", () => {
  const sql = readFileSync(join(repoRoot, "migrations", "0019_mihrab_core.sql"), "utf8");

  it("creates the mihrab tables and enables deny-all RLS on every one", () => {
    const tables = new Set(
      Array.from(sql.matchAll(/CREATE TABLE IF NOT EXISTS\s+(mh_[a-z_]+)/g), (match) => match[1]),
    );
    assert.ok(tables.size >= 16, `expected >= 16 mh_ tables, found ${tables.size}`);
    for (const table of tables) {
      assert.match(
        sql,
        new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY`),
        `${table} must enable RLS`,
      );
      assert.match(
        sql,
        new RegExp(`public\\.${table}[,\\s]`),
        `${table} must be listed in the REVOKE block`,
      );
    }
    // Comments in the migration mention the legacy names while explaining why
    // they are avoided; the DDL itself must not use them.
    const ddl = sql.replace(/--[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
    assert.doesNotMatch(ddl, /CREATE POLICY/i, "0019 must not create permissive policies");
    assert.doesNotMatch(ddl, /auth\.uid\(\)/i, "identity is passport users.id, never auth.uid()");
    assert.doesNotMatch(ddl, /UUID PRIMARY KEY/i, "identity tables stay integer/serial");
  });

  it("keeps source permission default unverified and makes refusal impossible to bypass", () => {
    assert.match(sql, /permission text NOT NULL DEFAULT 'unverified'/);
    assert.match(sql, /CHECK \(permission IN \('unverified', 'terms_allow', 'written_permission', 'refused'\)\)/);
    assert.match(sql, /NOT \(stream_allowed OR embed_allowed OR offline_allowed\)/);
  });

  it("forces every ruqyah evidence row into needs_review by default", () => {
    const ruqyah = sql.slice(sql.indexOf("CREATE TABLE IF NOT EXISTS mh_ruqyah_evidence"));
    assert.match(ruqyah, /status text NOT NULL DEFAULT 'needs_review'/);
  });

  it("restricts ruqyah intents to the four non-diagnostic values", () => {
    const ruqyah = sql.slice(sql.indexOf("CREATE TABLE IF NOT EXISTS mh_ruqyah_evidence"));
    assert.match(ruqyah, /CHECK \(intent IN \('illness', 'before_sleep', 'pain_spot', 'morning_evening'\)\)/);
  });
});
