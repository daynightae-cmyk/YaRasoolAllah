/**
 * Governed hadith corpus client.
 *
 * The corpus is built by `scripts/build-hadith-corpus.mjs` from the
 * fawazahmed0/hadith-api Arabic editions (The Unlicense) and shipped as one
 * index plus one file per book. The reader never invents text, grade or
 * isnad: it renders the recorded edition values and states explicitly when the
 * edition does not carry a grade.
 */
export interface CorpusSource {
  dataset: string;
  repository: string;
  license: string;
  licenseUrl: string;
  branch: string;
  commit: string | null;
  language: string;
  structure: string;
  note: string;
  editions: Record<string, { edition: string; url: string; sha256: string; sha256Full?: string; hadithCount: number }>;
}

export interface CorpusBook {
  number: number;
  nameEn: string;
  count: number;
  first: number | null;
  last: number | null;
  file: string;
}

export interface CorpusCollection {
  id: string;
  nameAr: string;
  nameEn: string;
  compilerAr: string;
  deathHijri: number;
  edition: string;
  hadithCount: number;
  bookCount: number;
  /** Records the source edition publishes, before blank cards are skipped. */
  sourceRecordCount?: number;
  /** Edition cards with no Arabic body; counted and disclosed, never served. */
  blankRecordCount?: number;
  books: CorpusBook[];
}

export interface CorpusIndex {
  version: number;
  builtAt: string;
  source: CorpusSource;
  totals: {
    collections: number;
    hadiths: number;
    sourceHadiths?: number;
    blankHadiths?: number;
  };
  collections: CorpusCollection[];
}

const APP_TO_CORPUS_COLLECTION_ID: Record<string, string> = {
  "abu-dawud": "abudawud",
  "ibn-majah": "ibnmajah",
};

/**
 * The application register (and the database) names two collections
 * `abu-dawud` and `ibn-majah`, while the edition and the corpus index use
 * `abudawud`/`ibnmajah`. The bridge is stated once here; the shelf keeps the
 * edition's own identifiers.
 */
export function corpusCollectionId(collectionId: string): string {
  return APP_TO_CORPUS_COLLECTION_ID[collectionId] ?? collectionId;
}

export interface CorpusGrade {
  grade: string;
  scholar: string;
}

export interface CorpusHadith {
  n: number;
  a: number;
  t: string;
  g: CorpusGrade[];
}

export interface CorpusBookFile {
  c: string;
  b: number;
  nameEn: string;
  hadiths: CorpusHadith[];
}

const indexCache = new Map<string, Promise<CorpusIndex>>();
const bookCache = new Map<string, Promise<CorpusBookFile>>();

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal, headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return (await response.json()) as T;
}

export function loadCorpusIndex(signal?: AbortSignal): Promise<CorpusIndex> {
  const key = "/data/hadith/index.json";
  const cached = indexCache.get(key);
  if (cached && !signal) return cached;
  const request = fetchJson<CorpusIndex>(key, signal);
  if (!signal) {
    indexCache.set(key, request);
    request.catch(() => indexCache.delete(key));
  }
  return request;
}

export function loadCorpusBook(file: string, signal?: AbortSignal): Promise<CorpusBookFile> {
  const cached = bookCache.get(file);
  if (cached && !signal) return cached;
  const request = fetchJson<CorpusBookFile>(file, signal);
  if (!signal) {
    bookCache.set(file, request);
    request.catch(() => bookCache.delete(file));
  }
  return request;
}

export const HADITH_PROGRESS_KEY = "yra-hadith-corpus-progress-v1";

export interface HadithProgress {
  read: Record<string, number>;
  bookmarks: Record<string, number>;
}

export function hadithKey(collectionId: string, number: number): string {
  return `${collectionId}:${number}`;
}

export function readHadithProgress(): HadithProgress {
  if (typeof window === "undefined") return { read: {}, bookmarks: {} };
  try {
    const raw = window.localStorage.getItem(HADITH_PROGRESS_KEY);
    if (!raw) return { read: {}, bookmarks: {} };
    const parsed = JSON.parse(raw) as Partial<HadithProgress>;
    return {
      read: parsed.read && typeof parsed.read === "object" ? parsed.read : {},
      bookmarks: parsed.bookmarks && typeof parsed.bookmarks === "object" ? parsed.bookmarks : {},
    };
  } catch {
    return { read: {}, bookmarks: {} };
  }
}

function writeHadithProgress(next: HadithProgress): void {
  try {
    window.localStorage.setItem(HADITH_PROGRESS_KEY, JSON.stringify(next));
  } catch {
    // Storage can be blocked; the shelf still works for this session.
  }
}

export function toggleHadithRead(collectionId: string, number: number): HadithProgress {
  const current = readHadithProgress();
  const key = hadithKey(collectionId, number);
  const read = { ...current.read };
  if (read[key]) delete read[key];
  else read[key] = Date.now();
  const next = { read, bookmarks: current.bookmarks };
  writeHadithProgress(next);
  return next;
}

export function toggleHadithBookmark(collectionId: string, number: number): HadithProgress {
  const current = readHadithProgress();
  const key = hadithKey(collectionId, number);
  const bookmarks = { ...current.bookmarks };
  if (bookmarks[key]) delete bookmarks[key];
  else bookmarks[key] = Date.now();
  const next = { read: current.read, bookmarks };
  writeHadithProgress(next);
  return next;
}

export function readCountForCollection(progress: HadithProgress, collectionId: string): number {
  return Object.keys(progress.read).filter((key) => key.startsWith(`${collectionId}:`)).length;
}

export function bookmarkCountForCollection(progress: HadithProgress, collectionId: string): number {
  return Object.keys(progress.bookmarks).filter((key) => key.startsWith(`${collectionId}:`)).length;
}

/** Compact catalogue line for a record: first words plus the reference. */
export function hadithExcerpt(text: string, limit = 110): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  return normalized.length <= limit ? normalized : `${normalized.slice(0, limit)}…`;
}
