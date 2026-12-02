import { QURAN_CHAPTERS, type QuranChapter } from "@shared/quranChapters";

// Re-exported so existing imports from this service keep working.
export type { QuranChapter };

export interface QuranVerse {
  surah: number;
  ayah: number;
  arabic: string;
  /**
   * English development-sample translation. Present only for sample verses;
   * null everywhere else until licensed translation resources are acquired.
   */
  translation: string | null;
  transliteration?: string;
  tafsir?: string;
  surahName: string;
}

export interface SearchResult {
  surah: number;
  ayah: number;
  arabic: string;
  translation: string | null;
  surahName: string;
}

export interface DailyVerse {
  surah: number;
  ayah: number;
  arabic: string;
  translation: string | null;
  surahName: string;
}

// Full Uthmani Arabic corpus (Tanzil v1.1, verbatim). Loaded lazily so the
// ~1.2MB text is code-split away from the initial bundle. Display text is
// never modified; translations/tafsir remain separate pending resources.
let corpusCache: Record<string, string> | null = null;

async function getCorpus(): Promise<Record<string, string>> {
  if (!corpusCache) {
    const module = await import("@/data/quranCorpus");
    corpusCache = module.UTHMANI_VERSES as Record<string, string>;
  }
  return corpusCache;
}

// Authentic Quran chapter data based on the actual Quran
// The chapter metadata lives in shared/ so the server seed and the client
// mushaf always read the same 114 records.
const quranChapters: QuranChapter[] = QURAN_CHAPTERS;

// Sample authentic verses for demonstration
const sampleVerses: Record<string, QuranVerse> = {
  "1-1": {
    surah: 1,
    ayah: 1,
    arabic: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",
    translation:
      "In the name of Allah, the Entirely Merciful, the Especially Merciful.",
    transliteration: "Bismillahir Rahmanir Raheem",
    tafsir:
      "This is the Basmalah, the opening formula that begins every chapter of the Quran except At-Tawbah. It represents the seeking of Allah's blessing and mercy before any endeavor.",
    surahName: "الفاتحة",
  },
  "1-2": {
    surah: 1,
    ayah: 2,
    arabic: "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ",
    translation: "All praise is due to Allah, Lord of the worlds.",
    transliteration: "Alhamdu lillahi rabbil alameen",
    tafsir:
      "This verse establishes Allah as the sole recipient of all praise and as the Lord and Sustainer of all creation, encompassing all realms of existence.",
    surahName: "الفاتحة",
  },
  "1-3": {
    surah: 1,
    ayah: 3,
    arabic: "الرَّحْمَٰنِ الرَّحِيمِ",
    translation: "The Entirely Merciful, the Especially Merciful.",
    transliteration: "Ar-Rahmanir Raheem",
    tafsir:
      "These two attributes of Allah emphasize His mercy - Rahman refers to His general mercy for all creation, while Raheem refers to His special mercy for the believers.",
    surahName: "الفاتحة",
  },
  "1-4": {
    surah: 1,
    ayah: 4,
    arabic: "مَالِكِ يَوْمِ الدِّينِ",
    translation: "Sovereign of the Day of Recompense.",
    transliteration: "Maliki yawmid deen",
    tafsir:
      "Allah is the ultimate judge and ruler of the Day of Judgment, when all will be held accountable for their deeds.",
    surahName: "الفاتحة",
  },
  "1-5": {
    surah: 1,
    ayah: 5,
    arabic: "إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ",
    translation: "It is You we worship and You we ask for help.",
    transliteration: "Iyyaka na'budu wa iyyaka nasta'een",
    tafsir:
      "This verse combines worship and seeking help exclusively from Allah, establishing the foundation of Islamic monotheism and dependence on Allah alone.",
    surahName: "الفاتحة",
  },
  "1-6": {
    surah: 1,
    ayah: 6,
    arabic: "اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ",
    translation: "Guide us to the straight path.",
    transliteration: "Ihdinas siratal mustaqeem",
    tafsir:
      "A prayer for guidance to the straight path of Islam, which leads to Allah's pleasure and paradise.",
    surahName: "الفاتحة",
  },
  "1-7": {
    surah: 1,
    ayah: 7,
    arabic:
      "صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ",
    translation:
      "The path of those upon whom You have bestowed favor, not of those who have evoked [Your] anger or of those who are astray.",
    transliteration:
      "Siratal latheena an'amta alayhim ghayril maghdoobi alayhim wa lad daaleen",
    tafsir:
      "This specifies the straight path as that of the prophets, righteous people, martyrs and the pious, while seeking protection from the path of those who earned Allah's anger or went astray.",
    surahName: "الفاتحة",
  },
  "2-1": {
    surah: 2,
    ayah: 1,
    arabic: "الم",
    translation: "Alif, Lam, Meem.",
    transliteration: "Alif Lam Meem",
    tafsir:
      "These are the mysterious letters (Huruf Muqatta'at) that begin certain chapters of the Quran. Their exact meaning is known only to Allah, but they draw attention to the miraculous nature of the Quran.",
    surahName: "البقرة",
  },
  "2-2": {
    surah: 2,
    ayah: 2,
    arabic: "ذَٰلِكَ الْكِتَابُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًى لِّلْمُتَّقِينَ",
    translation:
      "This is the Book about which there is no doubt, a guidance for those conscious of Allah.",
    transliteration: "Thaalikal kitaabu laa rayba feeh; hudal lil muttaqeen",
    tafsir:
      "The Quran is described as a book without any doubt or falsehood, serving as guidance specifically for those who are conscious of Allah and fear Him.",
    surahName: "البقرة",
  },
  "2-255": {
    surah: 2,
    ayah: 255,
    arabic:
      "اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ",
    translation:
      "Allah - there is no deity except Him, the Ever-Living, the Sustainer of existence. Neither drowsiness overtakes Him nor sleep. To Him belongs whatever is in the heavens and whatever is on the earth.",
    transliteration:
      "Allahu la ilaha illa huwal hayyul qayyuum, la ta'khuthuhu sinatun wa la nawm, lahu ma fis samaawaati wa ma fil ard",
    tafsir:
      "This is Ayat al-Kursi, one of the greatest verses in the Quran. It describes Allah's absolute sovereignty, His eternal existence, and His complete control over all creation.",
    surahName: "البقرة",
  },
  "3-19": {
    surah: 3,
    ayah: 19,
    arabic: "إِنَّ الدِّينَ عِندَ اللَّهِ الْإِسْلَامُ",
    translation: "Indeed, the religion in the sight of Allah is Islam.",
    transliteration: "Inna ad-deena 'indallahil Islam",
    tafsir:
      "This verse affirms that Islam is the only religion acceptable to Allah, encompassing submission to His will and following His guidance.",
    surahName: "آل عمران",
  },
  "24-35": {
    surah: 24,
    ayah: 35,
    arabic: "اللَّهُ نُورُ السَّمَاوَاتِ وَالْأَرْضِ",
    translation: "Allah is the light of the heavens and the earth.",
    transliteration: "Allahu noorus samaawaati wal ard",
    tafsir:
      "This famous 'Light Verse' describes Allah as the source of all light, both physical and spiritual, illuminating the heavens and the earth with His guidance and presence.",
    surahName: "النور",
  },
  "36-36": {
    surah: 36,
    ayah: 36,
    arabic:
      "سُبْحَانَ الَّذِي خَلَقَ الْأَزْوَاجَ كُلَّهَا مِمَّا تُنبِتُ الْأَرْضُ وَمِنْ أَنفُسِهِمْ وَمِمَّا لَا يَعْلَمُونَ",
    translation:
      "Exalted is He who created all pairs - from what the earth grows and from themselves and from that which they do not know.",
    transliteration:
      "Subhaanal lathee khalaqal azwaaja kullaha mimma tumbitul ardu wa min anfusihim wa mimma la ya'lamoon",
    tafsir:
      "This verse glorifies Allah for creating everything in pairs, including plants, humans, and even things unknown to mankind, pointing to the balance and order in creation.",
    surahName: "يس",
  },
  "55-13": {
    surah: 55,
    ayah: 13,
    arabic: "فَبِأَيِّ آلَاءِ رَبِّكُمَا تُكَذِّبَانِ",
    translation: "So which of the favors of your Lord would you deny?",
    transliteration: "Fabi ayyi alaai rabbikuma tukaththiban",
    tafsir:
      "This refrain appears 31 times in Surah Ar-Rahman, repeatedly asking mankind and jinn to acknowledge Allah's countless blessings and not deny them.",
    surahName: "الرحمن",
  },
  "112-1": {
    surah: 112,
    ayah: 1,
    arabic: "قُلْ هُوَ اللَّهُ أَحَدٌ",
    translation: "Say, 'He is Allah, [who is] One,'",
    transliteration: "Qul huwa Allahu ahad",
    tafsir:
      "This chapter, Al-Ikhlas, summarizes the concept of pure monotheism. It begins by declaring Allah's absolute oneness and uniqueness.",
    surahName: "الإخلاص",
  },
  "112-2": {
    surah: 112,
    ayah: 2,
    arabic: "اللَّهُ الصَّمَدُ",
    translation: "Allah, the Eternal Refuge.",
    transliteration: "Allah us-Samad",
    tafsir:
      "As-Samad means Allah is the One to whom all creation turns for their needs, the Self-Sufficient Master who is needed by all.",
    surahName: "الإخلاص",
  },
  "112-3": {
    surah: 112,
    ayah: 3,
    arabic: "لَمْ يَلِدْ وَلَمْ يُولَدْ",
    translation: "He neither begets nor is born,",
    transliteration: "Lam yalid wa lam yoolad",
    tafsir:
      "This verse negates any notion of Allah having offspring or being born, establishing His eternal and uncreated nature.",
    surahName: "الإخلاص",
  },
  "112-4": {
    surah: 112,
    ayah: 4,
    arabic: "وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ",
    translation: "Nor is there to Him any equivalent.",
    transliteration: "Wa lam yakun lahu kufuwan ahad",
    tafsir:
      "The final verse emphasizes that nothing in creation is comparable to Allah in His essence, attributes, or actions.",
    surahName: "الإخلاص",
  },
};

export async function getQuranChapters(): Promise<QuranChapter[]> {
  // Canonical chapter metadata used by the verified local Tanzil corpus.
  return Promise.resolve(quranChapters);
}

export async function getQuranVerse(
  surah: number,
  ayah: number,
  _language?: string,
): Promise<QuranVerse | null> {
  const chapter = quranChapters.find((c) => c.number === surah);
  if (!chapter || ayah < 1 || ayah > chapter.ayahCount) {
    return Promise.resolve(null);
  }

  const corpus = await getCorpus();
  // Corpus keys are canonical `surah:ayah`; legacy sample keys use a dash.
  const arabic = corpus[`${surah}:${ayah}`];
  if (!arabic) {
    // Genuinely absent from the corpus (should not happen after range
    // validation): absence stays absence, never a status sentence.
    return Promise.resolve(null);
  }

  const sample = sampleVerses[`${surah}-${ayah}`];
  return Promise.resolve({
    surah,
    ayah,
    arabic,
    translation: sample?.translation ?? null,
    transliteration: sample?.transliteration,
    tafsir: sample?.tafsir,
    surahName: sample?.surahName ?? chapter.arabicName,
  });
}

export async function getQuranChapterVerses(
  surah: number,
): Promise<QuranVerse[]> {
  const chapter = quranChapters.find((item) => item.number === surah);
  if (!chapter) return [];

  const corpus = await getCorpus();
  const verses: QuranVerse[] = [];

  for (let ayah = 1; ayah <= chapter.ayahCount; ayah += 1) {
    const arabic = corpus[`${surah}:${ayah}`];
    if (!arabic) continue;

    const sample = sampleVerses[`${surah}-${ayah}`];
    verses.push({
      surah,
      ayah,
      arabic,
      translation: sample?.translation ?? null,
      transliteration: sample?.transliteration,
      tafsir: sample?.tafsir,
      surahName: sample?.surahName ?? chapter.arabicName,
    });
  }

  return verses;
}

export async function searchQuran(query: string): Promise<SearchResult[]> {
  if (query.length < 2) return [];

  const q = query.toLowerCase();
  const corpus = await getCorpus();
  const results: SearchResult[] = [];

  for (const key of Object.keys(corpus)) {
    if (results.length >= 50) break;
    const [surah, ayah] = key.split(":").map(Number);
    const arabic = corpus[key];
    const sample = sampleVerses[`${surah}-${ayah}`];
    const matchesArabic = arabic.includes(query);
    const matchesTranslation =
      (sample?.translation ?? "").toLowerCase().includes(q);
    const matchesTransliteration =
      sample?.transliteration?.toLowerCase().includes(q) ?? false;
    if (matchesArabic || matchesTranslation || matchesTransliteration) {
      const chapter = quranChapters.find((c) => c.number === surah);
      results.push({
        surah,
        ayah,
        arabic,
        translation: sample?.translation ?? null,
        surahName: sample?.surahName ?? chapter?.arabicName ?? "",
      });
    }
  }

  return Promise.resolve(results);
}

/** Stable day-of-year key so the daily verse cache rotates at midnight. */
export function dailyVerseDayKey(now: Date = new Date()): number {
  return Math.floor(
    (now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) /
      (1000 * 60 * 60 * 24),
  );
}

export async function getDailyVerse(): Promise<DailyVerse> {
  // Deterministic rotation over the full corpus by day of year.
  const dayOfYear = dailyVerseDayKey();
  const corpus = await getCorpus();
  const keys = Object.keys(corpus);
  if (keys.length === 0) {
    throw new Error("Quran corpus is empty; the daily verse cannot be selected");
  }
  const selectedKey = keys[dayOfYear % keys.length];
  const [surah, ayah] = selectedKey.split(":").map(Number);
  const sample = sampleVerses[`${surah}-${ayah}`];
  const chapter = quranChapters.find((c) => c.number === surah);

  return Promise.resolve({
    surah,
    ayah,
    arabic: corpus[selectedKey],
    translation: sample?.translation ?? null,
    surahName: sample?.surahName ?? chapter?.arabicName ?? "",
  });
}

export async function getVersesByTopic(topic: string): Promise<SearchResult[]> {
  // In a real implementation, this would search by topic/theme
  const topicKeywords: Record<string, string[]> = {
    patience: ["صبر", "patience", "sabr"],
    forgiveness: ["غفر", "forgiveness", "maghfir"],
    prayer: ["صلاة", "prayer", "salah"],
    charity: ["زكاة", "charity", "zakat"],
    faith: ["إيمان", "faith", "iman"],
    paradise: ["جنة", "paradise", "jannah"],
  };

  const keywords = topicKeywords[topic.toLowerCase()] || [topic];
  const results: SearchResult[] = [];

  for (const keyword of keywords) {
    const searchResults = await searchQuran(keyword);
    results.push(...searchResults);
  }

  // Remove duplicates
  const uniqueResults = results.filter(
    (verse, index, self) =>
      index ===
      self.findIndex((v) => v.surah === verse.surah && v.ayah === verse.ayah),
  );

  return uniqueResults;
}

export async function getTafsir(
  surah: number,
  ayah: number,
  _scholar: string = "ibn-kathir",
): Promise<string | null> {
  // Foundation truth: no per-scholar tafsir corpus is ingested. The scholar
  // argument is accepted for API stability but intentionally ignored; the
  // UI must present scholar selection as disabled/pending (see QuranPage).
  const verse = await getQuranVerse(surah, ayah);
  return verse?.tafsir || null;
}
