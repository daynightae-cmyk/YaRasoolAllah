/**
 * Build the governed hadith corpus from a documented open dataset.
 *
 * Source: fawazahmed0/hadith-api (The Unlicense / public domain), Arabic
 * editions `ara-{bukhari,muslim,abudawud,tirmidhi,nasai,ibnmajah}`. The script
 * pins the source commit, records the licence and writes one JSON file per
 * book so the reader loads a single book instead of the whole corpus.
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

const COLLECTIONS = [
  { id: "bukhari", nameAr: "صحيح البخاري", nameEn: "Sahih al-Bukhari", compilerAr: "الإمام محمد بن إسماعيل البخاري", deathHijri: 256 },
  { id: "muslim", nameAr: "صحيح مسلم", nameEn: "Sahih Muslim", compilerAr: "الإمام مسلم بن الحجاج النيسابوري", deathHijri: 261 },
  { id: "abudawud", nameAr: "سنن أبي داود", nameEn: "Sunan Abu Dawud", compilerAr: "الإمام سليمان بن الأشعث السجستاني", deathHijri: 275 },
  { id: "tirmidhi", nameAr: "جامع الترمذي", nameEn: "Jami' al-Tirmidhi", compilerAr: "الإمام محمد بن عيسى الترمذي", deathHijri: 279 },
  { id: "nasai", nameAr: "سنن النسائي (المجتبى)", nameEn: "Sunan al-Nasa'i (Al-Mujtaba)", compilerAr: "الإمام أحمد بن شعيب النسائي", deathHijri: 303 },
  { id: "ibnmajah", nameAr: "سنن ابن ماجه", nameEn: "Sunan Ibn Majah", compilerAr: "الإمام محمد بن يزيد بن ماجه القزويني", deathHijri: 273 },
];

const force = process.argv.includes("--force");
const indexFile = join(OUT, "index.json");
if (existsSync(indexFile) && !force) {
  const existing = JSON.parse(readFileSync(indexFile, "utf8"));
  if (existing?.source?.commit && existing.collections?.length === COLLECTIONS.length) {
    console.log("corpus already built; pass --force to rebuild");
    process.exit(0);
  }
}

async function getJson(url) {
  let lastError = null;
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": "knoux-hadith-corpus" } });
      if (!res.ok) throw new Error(`${res.status} ${url}`);
      return await res.json();
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
    }
  }
  throw lastError;
}

const repositoryMeta = await (async () => {
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}`, {
      headers: { "User-Agent": "knoux-hadith-corpus", Accept: "application/vnd.github+json" },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
})();

// This repository's default branch is literally named "1". Resolve it rather
// than guessing "main", then pin every edition fetch to the exact commit.
const branch = repositoryMeta?.default_branch || "main";

const commit = await (async () => {
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/commits/${encodeURIComponent(branch)}`, {
      headers: { "User-Agent": "knoux-hadith-corpus", Accept: "application/vnd.github+json" },
    });
    if (!res.ok) return null;
    const body = await res.json();
    return body.sha ?? null;
  } catch {
    return null;
  }
})();

const RAW_BASE = `${RAW_ROOT}${commit ?? branch}/`;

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
  const body = await getJson(url);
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
      "النصوص العربية منقولة حرفيًا من طبعة حديث-api المرخّصة Unlicense. أسماء الكتب كما نشرها المصدر بالإنجليزية؛ لا تُترجم تخمينًا. الدرجة تُنقل كما وردت، وفراغها يعني أنها غير مذكورة في هذه الطبعة. البطاقات التي لا تحمل متنًا في الطبعة الأصلية لا تُعرض كسجلات فارغة، ويُفصح عن عددها في totals.blankHadiths.",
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
