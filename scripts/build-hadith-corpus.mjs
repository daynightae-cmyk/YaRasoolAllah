/**
 * Build the governed hadith corpus from a documented open dataset.
 *
 * Source: fawazahmed0/hadith-api (The Unlicense / public domain), Arabic
 * editions `ara-{bukhari,muslim,abudawud,tirmidhi,nasai,ibnmajah,malik}`. The
 * script pins the source commit by constant — it never resolves a moving
 * default branch at build time — records the licence and writes one JSON file
 * per book so the reader loads a single book instead of the whole corpus.
 *
 * Integrity rules:
 *  - Text is copied verbatim from the edition. Nothing is generated, merged,
 *    shortened or "improved" here.
 *  - The edition's own section names are kept in their published language
 *    (English) and shown next to the Arabic book number, never translated by
 *    guesswork.
 *  - Grades are copied as published; an empty array is a real recorded value
 *    ("not stated in this edition"), not a silent default to "sahih".
 *  - Edition cards whose Arabic text is empty are not served as records: an
 *    empty row would read as a broken hadith. They are counted and disclosed
 *    in the index (`blankRecordCount` / `totals.blankHadiths`), never filled in.
 *
 * Usage: node scripts/build-hadith-corpus.mjs [--force]
 */
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync, existsSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(ROOT, "client", "public", "data", "hadith");
const REPO = "fawazahmed0/hadith-api";
const RAW_ROOT = `https://raw.githubusercontent.com/${REPO}/`;
const LICENSE = "The Unlicense (public domain)";
// Immutable pin. Every edition URL below is built from this SHA; a rebuild can
// differ only when this constant is changed deliberately and reviewed.
const PINNED_COMMIT = "df57907be35291c91ad6a6691180e22ca9920784";
const PINNED_BRANCH = "1"; // the repository's default branch is literally named "1"

const COLLECTIONS = [
  { id: "bukhari", nameAr: "صحيح البخاري", nameEn: "Sahih al-Bukhari", compilerAr: "الإمام محمد بن إسماعيل البخاري", deathHijri: 256 },
  { id: "muslim", nameAr: "صحيح مسلم", nameEn: "Sahih Muslim", compilerAr: "الإمام مسلم بن الحجاج النيسابوري", deathHijri: 261 },
  { id: "abudawud", nameAr: "سنن أبي داود", nameEn: "Sunan Abu Dawud", compilerAr: "الإمام سليمان بن الأشعث السجستاني", deathHijri: 275 },
  { id: "tirmidhi", nameAr: "جامع الترمذي", nameEn: "Jami' al-Tirmidhi", compilerAr: "الإمام محمد بن عيسى الترمذي", deathHijri: 279 },
  { id: "nasai", nameAr: "سنن النسائي (المجتبى)", nameEn: "Sunan al-Nasa'i (Al-Mujtaba)", compilerAr: "الإمام أحمد بن شعيب النسائي", deathHijri: 303 },
  { id: "ibnmajah", nameAr: "سنن ابن ماجه", nameEn: "Sunan Ibn Majah", compilerAr: "الإمام محمد بن يزيد بن ماجه القزويني", deathHijri: 273 },
  { id: "malik", nameAr: "الموطأ", nameEn: "Muwatta Malik", compilerAr: "الإمام مالك بن أنس", deathHijri: 179 },
];

const force = process.argv.includes("--force");
const onlyArg = process.argv.find((arg) => arg.startsWith("--only="));
const only = onlyArg
  ? new Set(onlyArg.slice("--only=".length).split(",").map((id) => id.trim()).filter(Boolean))
  : null;
const indexFile = join(OUT, "index.json");
const existingIndex = existsSync(indexFile) ? JSON.parse(readFileSync(indexFile, "utf8")) : null;
const existingMatchesPin = existingIndex?.source?.commit === PINNED_COMMIT;
const existingCollections = new Map(
  (existingIndex?.collections ?? []).map((collection) => [collection.id, collection]),
);
const existingSources = existingIndex?.source?.editions ?? {};
if (
  existingIndex &&
  existingMatchesPin &&
  !force &&
  !only &&
  existingIndex.collections?.length === COLLECTIONS.length
) {
  console.log("corpus already built; pass --force to rebuild");
  process.exit(0);
}

async function getJson(url) {
  let lastError = null;
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": "knoux-hadith-corpus" } });
      if (!res.ok) throw new Error(`${res.status} ${url}`);
      const bytes = Buffer.from(await res.arrayBuffer());
      return {
        body: JSON.parse(bytes.toString("utf8")),
        // Full SHA-256 of the exact downloaded bytes. The short `sha256` field
        // in the index is a fingerprint; this one is the verification digest.
        sha256Full: createHash("sha256").update(bytes).digest("hex"),
      };
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
    }
  }
  throw lastError;
}

// Every fetch below is pinned to PINNED_COMMIT. There is deliberately no
// GitHub API default-branch lookup here: resolving `commits/{branch}` at build
// time made the same command produce a different corpus months later.
const branch = PINNED_BRANCH;
const commit = PINNED_COMMIT;

const RAW_BASE = `${RAW_ROOT}${commit}/`;

mkdirSync(OUT, { recursive: true });
const sources = {};
const collections = [];
let grandTotal = 0;
let totalSource = 0;
let totalBlank = 0;

for (const collection of COLLECTIONS) {
  const edition = `ara-${collection.id}`;
  const url = `${RAW_BASE}editions/${edition}.json`;
  const bookDir = join(OUT, collection.id);
  const markerDir = join(ROOT, ".cache", "hadith");
  const marker = join(markerDir, `${collection.id}.json`);
  const preserve =
    existingMatchesPin &&
    (!only || !only.has(collection.id)) &&
    existingCollections.has(collection.id) &&
    Boolean(existingSources[collection.id]);
  if (preserve) {
    const meta = existingCollections.get(collection.id);
    collections.push(meta);
    sources[collection.id] = existingSources[collection.id];
    grandTotal += meta.hadithCount;
    totalSource += meta.sourceRecordCount ?? meta.hadithCount;
    totalBlank += meta.blankRecordCount ?? 0;
    console.log(`${collection.id.padEnd(10)} ${String(meta.hadithCount).padStart(6)} hadiths · preserved`);
    continue;
  }
  if (!force && existsSync(marker)) {
    const cached = JSON.parse(readFileSync(marker, "utf8"));
    collections.push(cached.meta);
    sources[collection.id] = cached.source;
    grandTotal += cached.meta.hadithCount;
    totalSource += cached.meta.sourceRecordCount ?? cached.meta.hadithCount;
    totalBlank += cached.meta.blankRecordCount ?? 0;
    console.log(`${collection.id.padEnd(10)} ${String(cached.meta.hadithCount).padStart(6)} hadiths · cached`);
    continue;
  }
  const { body, sha256Full } = await getJson(url);
  const sections = body.metadata?.sections ?? {};
  const rawHadiths = body.hadiths ?? [];

  const byBook = new Map();
  const blankByBook = new Map();
  for (const hadith of rawHadiths) {
    const book = Number(hadith.reference?.book ?? 0);
    if (!byBook.has(book)) byBook.set(book, []);
    const text = String(hadith.text ?? "").trim();
    // The edition carries a handful of cards with no Arabic body. They are
    // counted, not served: an empty row would look like a broken record.
    if (!text) {
      blankByBook.set(book, (blankByBook.get(book) ?? 0) + 1);
      continue;
    }
    byBook.get(book).push(hadith);
  }
  const editionBlankCount = [...blankByBook.values()].reduce((sum, value) => sum + value, 0);

  mkdirSync(bookDir, { recursive: true });
  // Drop files from an earlier build so the directory can never hold a book
  // the current edition no longer publishes.
  for (const previous of readdirSync(bookDir)) {
    if (previous.endsWith(".json")) rmSync(join(bookDir, previous));
  }
  const books = [];
  let servedCount = 0;
  for (const bookNumber of [...byBook.keys()].sort((a, b) => a - b)) {
    const list = byBook.get(bookNumber).filter((hadith) => String(hadith.text ?? "").trim());
    if (list.length === 0) continue;
    const nameEn = sections[String(bookNumber)] ?? "";
    const records = list.map((hadith) => ({
      n: Number(hadith.hadithnumber),
      a: Number(hadith.arabicnumber ?? hadith.hadithnumber),
      t: String(hadith.text ?? "").trim(),
      g: Array.isArray(hadith.grades)
        ? hadith.grades.map((grade) => ({
            grade: String(grade.grade ?? ""),
            scholar: String(grade.name ?? ""),
          }))
        : [],
    }));
      const file = `/data/hadith/${collection.id}/${bookNumber}.json`;
    writeFileSync(
      join(bookDir, `${bookNumber}.json`),
      JSON.stringify({ c: collection.id, b: bookNumber, nameEn, hadiths: records }),
    );
    books.push({
      number: bookNumber,
      nameEn,
      count: records.length,
      first: records[0]?.n ?? null,
      last: records[records.length - 1]?.n ?? null,
      file,
    });
    servedCount += records.length;
  }

  const meta = {
    id: collection.id,
    nameAr: collection.nameAr,
    nameEn: collection.nameEn,
    compilerAr: collection.compilerAr,
    deathHijri: collection.deathHijri,
    edition,
    hadithCount: servedCount,
    bookCount: books.length,
    sourceRecordCount: rawHadiths.length,
    blankRecordCount: editionBlankCount,
    books,
  };
  const source = {
    edition,
    url,
    sha256: createHash("sha256").update(JSON.stringify(body)).digest("hex").slice(0, 16),
    sha256Full,
    hadithCount: rawHadiths.length,
  };
  mkdirSync(markerDir, { recursive: true });
  writeFileSync(marker, JSON.stringify({ meta, source }));
  collections.push(meta);
  sources[collection.id] = source;
  grandTotal += servedCount;
  totalSource += rawHadiths.length;
  totalBlank += editionBlankCount;
  console.log(`${collection.id.padEnd(10)} ${String(servedCount).padStart(6)} hadiths · ${books.length} books · ${editionBlankCount} blank cards skipped`);
}

const index = {
  version: 1,
  builtAt: new Date().toISOString(),
  source: {
    dataset: "fawazahmed0/hadith-api",
    repository: `https://github.com/${REPO}`,
    license: LICENSE,
    licenseUrl: `https://github.com/${REPO}/blob/${commit ?? branch}/LICENSE`,
    branch,
    commit,
    language: "ar",
    structure: "collection / book / hadith (the edition's own reference.book)",
    note:
      "النصوص العربية منقولة حرفيًا من طبعة حديث-api المرخّصة Unlicense. أسماء الكتب كما نشرها المصدر بالإنجليزية؛ لا تُترجم تخمينًا. الدرجة تُنقل كما وردت، وفراغها يعني أنها غير مذكورة في هذه الطبعة. البطاقات التي لا تحمل متنًا في الطبعة الأصلية لا تُعرض كسجلات فارغة، ويُفصح عن عددها في totals.blankHadiths. بعض سجلات الطبعة تحمل محرف الاستبدال U+FFFD داخل نصها (٧٦ سجلًا في المجموعات السبع)؛ تُعرض كما وردت ولا يُخمَّن الحرف المفقود.",
    editions: sources,
  },
  totals: {
    collections: collections.length,
    hadiths: grandTotal,
    sourceHadiths: totalSource,
    blankHadiths: totalBlank,
  },
  collections,
};

writeFileSync(indexFile, JSON.stringify(index));
console.log(`\ntotal ${grandTotal} hadiths served · ${totalBlank} blank edition cards skipped · ${totalSource} source records`);
console.log(`index  ${(JSON.stringify(index).length / 1024).toFixed(1)} KB`);
