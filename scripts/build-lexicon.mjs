/**
 * scripts/build-lexicon.mjs — builds the governed Quranic lexicon from the
 * pinned OpenITI text of «المفردات في غريب القرآن» للراغب الأصفهاني (d. 502هـ).
 *
 *   node scripts/build-lexicon.mjs
 *
 * Input : data/lexicon/mufradat.txt  (OpenITI RELEASE v2025.1.9, work
 *         0502RaghibIsbahani.Mufradat, JK001150-ara1 — local gitignored copy)
 * Output: client/public/data/quran-lexicon.v1.json
 *
 * The text is a historical edition (scholarly review is the reader's task);
 * the JSON records the work, author, edition URI, rights state and checksum so
 * every gloss shown in B06 can point back to its exact source line.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";

const ROOT = process.cwd();
const INPUT = join(ROOT, "data/lexicon/mufradat.txt");
const OUTPUT = join(ROOT, "client/public/data/quran-lexicon.v1.json");

const SOURCE = {
  workId: "openiti_work_0502RaghibIsbahani.Mufradat",
  titleAr: "المفردات في غريب القرآن",
  authorAr: "الراغب الأصفهاني (ت 502هـ)",
  editionUri: "0502RaghibIsbahani.Mufradat.JK001150-ara1",
  release: "OpenITI RELEASE v2025.1.9",
  fileUrl:
    "https://raw.githubusercontent.com/OpenITI/RELEASE/v2025.1.9/data/0502RaghibIsbahani/0502RaghibIsbahani.Mufradat/0502RaghibIsbahani.Mufradat.JK001150-ara1",
  rights: "CLEARED_WITH_ATTRIBUTION",
  rightsUrl: "https://openiti.org/docs/Copyright_Questions.html",
  reviewStatus: "historical_edition_unreviewed",
};

/** Normalize an Arabic headword for lookup (diacritics, hamza forms, ta marbuta). */
function normalize(value) {
  return value
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .trim();
}

/** Clean OpenITI markers from a text fragment. */
function cleanLine(line) {
  return line
    .replace(/^~~\s?/, "")
    .replace(/^#\s?/, "")
    .replace(/^%\s?/, "")
    .replace(/PageV\d+P\d+/g, "")
    .replace(/\bms\d+\b/g, "")
    .replace(/@QB@/g, "﴿")
    .replace(/@QE@/g, "﴾")
    .replace(/\^/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const raw = readFileSync(INPUT, "utf8");
const sha256 = createHash("sha256").update(raw).digest("hex");
const lines = raw.split(/\r?\n/);

// Locate the body start (the page marker of the first page).
let start = lines.findIndex((line) => line.includes("المفردات في غريب القرآن PageV01P001"));
if (start < 0) start = lines.findIndex((line) => line.startsWith("# أبا :"));
if (start < 0) throw new Error("body start not found");

const entries = [];
let current = null;
for (let i = start; i < lines.length; i += 1) {
  const line = lines[i];
  let headword = null;
  let rest = "";
  const entryMatch = /^#\s+([^:#]{2,24}?)\s*:\s*(.*)$/.exec(line);
  if (entryMatch) {
    headword = cleanLine(entryMatch[1]);
    rest = entryMatch[2];
    // A headword must not look like a sentence: at most 3 words.
    if (headword && (headword.split(" ").length > 3 || /[()]/.test(headword))) headword = null;
  } else if (/^#\s+[\u0621-\u064A]{2,8}\s/.test(line) && !line.startsWith("# (")) {
    // Entries printed without a colon: «# كفر الكفر في اللغة ستر الشيء...»
    // The headword repeats as its own definite form right after it.
    const body = line.slice(2);
    const parts = body.split(/\s+/);
    const first = parts[0];
    const second = parts[1] ?? "";
    if (
      /^[\u0621-\u064A]{2,8}$/.test(first) &&
      (second === `ال${first}` || second === first || `ال${second}` === first || second.startsWith(`وال${first}`))
    ) {
      const idx = body.indexOf(second) + second.length;
      headword = first;
      rest = body.slice(idx).trim();
    }
  }
  if (headword) {
    if (current) entries.push(current);
    current = {
      headword,
      normalized: normalize(headword),
      text: cleanLine(rest),
      line: i + 1,
    };
    continue;
  }
  if (current) {
    const cleaned = cleanLine(line);
    if (cleaned && !cleaned.startsWith("كتاب") && cleaned.length > 1) {
      current.text += " " + cleaned;
    }
  }
}
if (current) entries.push(current);

// Trim huge entries to keep the payload light; keep the first ~700 chars.
const MAX_TEXT = 700;
const compact = entries
  .map((entry) => ({
    headword: entry.headword,
    normalized: entry.normalized,
    text: entry.text.length > MAX_TEXT ? entry.text.slice(0, MAX_TEXT).trimEnd() + "…" : entry.text,
    line: entry.line,
  }))
  .filter((entry) => entry.text.length > 10);

// De-duplicate normalized headwords (keep the first occurrence, merge text).
const byKey = new Map();
for (const entry of compact) {
  if (!byKey.has(entry.normalized)) byKey.set(entry.normalized, entry);
}

const payload = {
  schemaVersion: 1,
  source: {
    ...SOURCE,
    inputSha256: sha256,
    builtAt: new Date().toISOString(),
    entries: byKey.size,
    note: "نص طبعة تاريخية منشورة ضمن OpenITI؛ المعاني للمساعدة على الفهم وتُراجع مع المعلم وكتب التفسير المعتمدة.",
  },
  entries: [...byKey.values()].sort((a, b) => a.normalized.localeCompare(b.normalized, "ar")),
};

mkdirSync(dirname(OUTPUT), { recursive: true });
writeFileSync(OUTPUT, JSON.stringify(payload));
const size = JSON.stringify(payload).length;
console.log(`entries=${payload.entries.length} size=${(size / 1024).toFixed(0)}KB sha256=${sha256.slice(0, 16)}`);
console.log("sample:", payload.entries.slice(0, 3).map((e) => e.headword).join(" | "));