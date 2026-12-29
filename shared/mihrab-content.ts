/**
 * Mihrab governed-content catalogs — single source shared by the client
 * pages and the server mihrab-content routes (which seed mh_adhkar_items /
 * mh_ruqyah_evidence / mh_content_registry from these exact rows).
 *
 * Verse TEXT is never stored here or in the database: pages fetch it from
 * the governed local Quran corpus (getQuranVerse) by surah:ayah reference,
 * exactly as before. What travels is the reference + editorial metadata.
 *
 * Narrated hadith adhkar stay out until the hadith corpus is cleared —
 * every item below is a Quranic verse reference only.
 */

export const MIHRAB_CONTENT_SOURCE = "Tanzil Uthmani-min (local Quran corpus)";

export interface ShieldDhikr {
  id: string;
  titleAr: string;
  surah: number;
  ayah: number;
  surahNameAr: string;
  /** The three Quranic categories this verse belongs to. */
  category: string;
  note: string;
}

/** Canonical Quranic remembrance references — the text is always fetched. */
export const SHIELD_DHIKR_CATALOG: ShieldDhikr[] = [
  { id: "ayat-al-kursi", titleAr: "آية الكرسي", surah: 2, ayah: 255, surahNameAr: "البقرة", category: "morning-evening", note: "تُقرأ في الصباح والمساء وعند النوم" },
  { id: "ikhlas", titleAr: "سورة الإخلاص", surah: 112, ayah: 1, surahNameAr: "الإخلاص", category: "sleep", note: "من المعوذات التي تُقرأ قبل النوم" },
  { id: "falaq", titleAr: "سورة الفلق", surah: 113, ayah: 1, surahNameAr: "الفلق", category: "sleep", note: "من المعوذات التي تُقرأ قبل النوم" },
  { id: "nas", titleAr: "سورة الناس", surah: 114, ayah: 1, surahNameAr: "الناس", category: "sleep", note: "من المعوذات التي تُقرأ قبل النوم" },
  { id: "baqarah-end", titleAr: "خواتيم سورة البقرة — آمن الرسول", surah: 2, ayah: 285, surahNameAr: "البقرة", category: "sleep", note: "تُقرأ في الليل" },
  { id: "hasbunallah", titleAr: "حسبنا الله ونعم الوكيل", surah: 3, ayah: 173, surahNameAr: "آل عمران", category: "entering-leaving", note: "يقولها المؤمن عند الخروج والاستعانة" },
  { id: "rabbishrah", titleAr: "رب اشرح لي صدري", surah: 20, ayah: 25, surahNameAr: "طه", category: "entering-leaving", note: "دعاء موسى عند ابتداء الأمر" },
  { id: "hamd", titleAr: "الحمد لله رب العالمين", surah: 1, ayah: 2, surahNameAr: "الفاتحة", category: "morning-evening", note: "جامع الحمد والثناء" },
];

export interface RuqyahVerse {
  id: string;
  label: string;
  surah: number;
  ayah: number;
  surahNameAr: string;
  note: string;
}

export const RUQYAH_VERSES_CATALOG: RuqyahVerse[] = [
  { id: "fatiha", label: "سورة الفاتحة", surah: 1, ayah: 1, surahNameAr: "الفاتحة", note: "أمّ الكتاب ورقيةٌ لمن قرأها" },
  { id: "kursi", label: "آية الكرسي", surah: 2, ayah: 255, surahNameAr: "البقرة", note: "تُقرأ في الصباح والمساء وعند النوم" },
  { id: "baqarah-end", label: "خواتيم سورة البقرة — آمن الرسول", surah: 2, ayah: 286, surahNameAr: "البقرة", note: "تُقرأ في الليل" },
  { id: "ikhlas", label: "سورة الإخلاص", surah: 112, ayah: 1, surahNameAr: "الإخلاص", note: "من المعوذات" },
  { id: "falaq", label: "سورة الفلق", surah: 113, ayah: 1, surahNameAr: "الفلق", note: "من المعوذات" },
  { id: "nas", label: "سورة الناس", surah: 114, ayah: 1, surahNameAr: "الناس", note: "من المعوذات" },
];

/**
 * Ruqyah evidence intents (mh_ruqyah_evidence.intent vocabulary), derived
 * from each verse's own note on the ruqyah page, aligned with the shield
 * page's categorization where they overlap:
 *  - kursi: morning + evening + sleep (its note says all three)
 *  - baqarah-end: before sleep ("تُقرأ في الليل")
 *  - the mu'awwidhat: before sleep (shield sleep category)
 *  - fatiha: illness (its note: «ورقيةٌ لمن قرأها»)
 * `entering-leaving` has no ruqyah intent in the schema and is not forced.
 */
export const RUQYAH_INTENTS: Record<string, readonly string[]> = {
  fatiha: ["illness"],
  kursi: ["morning_evening", "before_sleep"],
  "baqarah-end": ["before_sleep"],
  ikhlas: ["before_sleep"],
  falaq: ["before_sleep"],
  nas: ["before_sleep"],
};

export interface RegistrySeedEntry {
  kind: string;
  refTable: string;
  refId: string;
  status: string;
  sourceName: string;
  sourceRef: string | null;
  license: string | null;
}

/**
 * Static registry seed for governed assets that are NOT catalog rows:
 * the live MP3Quran recitation API (already governed by /api/content/audio
 * with attribution + rights URL — the registry records that posture, the
 * streams keep flowing from the API, never from a stale DB copy) and the
 * first-party mihrab service pages (original reviewed content).
 * Adhkar/ruqyah registry rows are generated from the catalogs above.
 */
export const MIHRAB_REGISTRY_SEED: RegistrySeedEntry[] = [
  {
    kind: "recitation",
    refTable: "/api/content/audio/reciters",
    refId: "mp3quran",
    status: "licensed_asset",
    sourceName: "MP3Quran.net",
    sourceRef: "https://www.mp3quran.net/ar/privacy",
    license: "MP3Quran terms — streaming with attribution (as served by /api/content/audio)",
  },
  ...[
    "/mihrab/service/times",
    "/mihrab/service/prayer",
    "/mihrab/service/calendar",
    "/mihrab/service/zakat",
    "/mihrab/service/library",
    "/mihrab/service/accessibility",
    "/mihrab/service/begin",
    "/mihrab/service/cards",
    "/mihrab/fortress/night",
  ].map((route) => ({
    kind: "service",
    refTable: "page",
    refId: route,
    status: "original_reviewed",
    sourceName: "Ya Rasool Allah — mihrab",
    sourceRef: route,
    license: null,
  })),
];
