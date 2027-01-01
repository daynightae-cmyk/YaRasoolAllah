import type { UiLang } from "@/visual-golden/lib/institution/store";

/**
 * UI language and content language are different things.
 *
 * The interface can be switched to English, but the knowledge itself is
 * recorded in Arabic and is not machine-translated. Silently mixing an English
 * interface around Arabic content reads as "this is the English edition", which
 * it is not.
 *
 * Two rules make this contract worth something:
 *
 *  1. **Every canonical route is declared.** A route with no declaration used
 *     to make no claim at all, which is how four routes came to serve English
 *     while the product said nothing. Silence is not honesty here, because the
 *     interface language is still switched; an undeclared route just escapes
 *     scrutiny.
 *  2. **A declaration carries its own evidence.** `servesContent` names the
 *     exact field and `file:line` of every non-Arabic passage the route shows,
 *     and `scripts/multilingual-closure.test.ts` re-checks each anchor against
 *     the file. A declaration cannot quietly stop being true.
 *
 * A previous version of this table declared five routes Arabic-only while they
 * rendered English. That is worse than saying nothing: it told an English
 * reader "this content is recorded in Arabic only and has not been translated"
 * about a page that was showing them an English chapter summary. The
 * bidirectional gate in that script is what now prevents a repeat.
 */
export type ContentLanguage = "ar" | "en" | "fr" | "ur" | "tr";

/**
 * `knowledge` serves recorded material. `navigation` moves the reader
 * elsewhere without asserting anything of its own. `redirect` has no surface
 * at all.
 */
export type RouteContentKind = "knowledge" | "navigation" | "redirect";

/** A non-Arabic passage a route actually shows, with proof. */
export interface ContentEvidence {
  readonly language: ContentLanguage;
  readonly field: string;
  /** Repo-relative `file:line` of the populated value. */
  readonly at: string;
}

/** A governed edition reachable for a route, including the Arabic original. */
export interface RouteTranslation {
  readonly language: ContentLanguage;
  readonly edition: string | null;
  readonly translator: string | null;
  /** Where this claim is traceable. */
  readonly basis: string;
}

export interface RouteContentDeclaration {
  readonly path: string;
  readonly kind: RouteContentKind;
  /** Every language whose content this route actually serves. */
  readonly contentLanguages: readonly ContentLanguage[];
  readonly reason: string;
  /**
   * What kind of English a partly-translated route is showing. Required
   * whenever `servesContent` is non-empty, because "some English appears here"
   * is only honest if the reader is also told whether that English is a
   * published edition, a platform-authored passage, or a development sample.
   */
  readonly englishCaveat?: string;
  /**
   * True when path is a prefix such as /library/work/, so the
   * declaration covers a dynamic route. /library was declared but its
   * reader deep link was not, which left the reading surface with no
   * language disclosure at all.
   */
  readonly pathPrefix?: boolean;
  /** Repo-relative files that were read to make this claim. */
  readonly verifiedIn: readonly string[];
  /** Non-Arabic knowledge content this route shows, each with an anchor. */
  readonly servesContent: readonly ContentEvidence[];
  /** Governed editions reachable here. Arabic-only routes still list theirs. */
  readonly translations: readonly RouteTranslation[];
}

const ARABIC_ORIGINAL: RouteTranslation = {
  language: "ar",
  edition: "Tanzil Uthmani-min 1.1",
  translator: null,
  basis: "shared/source-registry.ts src-tanzil-uthmani-min-1-1-acquired",
};

/**
 * Arabic original of a platform-authored page (identity, privacy, terms,
 * contact). It is not a recorded scholarly edition, so it names its own basis
 * rather than borrowing the Qur'an edition's identity.
 */
const PLATFORM_ARABIC: RouteTranslation = {
  language: "ar",
  edition: "platform-authored Arabic text",
  translator: null,
  basis: "written for this platform; each page lists its own verifiedIn files",
};

const alquranCloud = (language: ContentLanguage, edition: string, translator: string): RouteTranslation => ({
  language,
  edition,
  translator,
  basis: "shared/source-registry.ts src-alquran-cloud-translations",
});

/** Arabic-only knowledge route. `verifiedIn` must list what was read. */
function arabicOnly(path: string, reason: string, verifiedIn: readonly string[]): RouteContentDeclaration {
  return {
    path,
    kind: "knowledge",
    contentLanguages: ["ar"],
    reason,
    verifiedIn,
    servesContent: [],
    translations: [ARABIC_ORIGINAL],
  };
}

/** A route that shows recorded Arabic plus an English passage it authored. */
function withEnglish(
  path: string,
  reason: string,
  verifiedIn: readonly string[],
  servesContent: readonly ContentEvidence[],
  englishCaveat: string,
): RouteContentDeclaration {
  return {
    path,
    kind: "knowledge",
    contentLanguages: ["ar", "en"],
    reason,
    englishCaveat,
    verifiedIn,
    servesContent,
    translations: [ARABIC_ORIGINAL],
  };
}

export const ROUTE_CONTENT_DECLARATIONS: readonly RouteContentDeclaration[] = [
  {
    path: "/",
    kind: "navigation",
    contentLanguages: ["ar"],
    reason:
      "The landing page only routes onward. Its bilingual card blurbs are navigation chrome, not recorded knowledge.",
    verifiedIn: ["client/src/visual-golden/pages/HomePage.tsx"],
    servesContent: [],
    translations: [],
  },
  arabicOnly(
    "/seerah",
    "seerahData chapters, details and timeline events are recorded in Arabic only.",
    ["client/src/data/seerahData.ts", "client/src/visual-golden/pages/SeerahPage.tsx"],
  ),
  arabicOnly(
    "/seerah/database",
    "The chronological Seerah database renders recorded Arabic titles, summaries, sources, Quran text and hadith provenance labels only; it shows no English passage.",
    [
      "client/src/data/seerah/events-makkah.ts",
      "client/src/data/seerah/events-madinah.ts",
      "client/src/visual-golden/pages/SeerahDatabasePage.tsx",
    ],
  ),
  arabicOnly(
    "/seerah/terrain",
    "The terrain theatre draws its station notes, disclosures and controls in Arabic only; the 3D scene itself carries no English text.",
    [
      "client/src/visual-golden/components/seerah/TerrainTheatre3D.tsx",
      "client/src/visual-golden/pages/SeerahTerrainStudio.tsx",
    ],
  ),
  arabicOnly(
    "/seerah/world",
    "The living Seerah world draws its gate labels, station panels and disclosures in Arabic only; the 3D scene itself carries no English text.",
    [
      "client/src/visual-golden/components/seerah/world/LivingSeerahWorld.tsx",
      "client/src/visual-golden/pages/SeerahWorldPage.tsx",
    ],
  ),
  arabicOnly(
    "/seerah/universe",
    "The opt-in universe shell reuses the same living Seerah world and only adds Arabic-only scene, map and record links; it introduces no English passage.",
    [
      "client/src/visual-golden/components/seerah/world/LivingSeerahWorld.tsx",
      "client/src/visual-golden/pages/SeerahUniversePage.tsx",
      "client/src/visual-golden/pages/SeerahWorldPage.tsx",
    ],
  ),
  arabicOnly(
    "/seerah/aws",
    "The Al-Aws page composes recorded Arabic names, relations, notes, event summaries and source titles from the governed Seerah database; it introduces no fact and shows no English passage.",
    [
      "client/src/data/seerah/people.ts",
      "client/src/visual-golden/services/seerah-aws.ts",
      "client/src/visual-golden/pages/SeerahAwsPage.tsx",
    ],
  ),
  arabicOnly(
    "/atlas",
    "Atlas place names come from the Arabic timeline-event locations in seerahData.",
    ["client/src/visual-golden/pages/AtlasPage.tsx", "client/src/data/seerahData.ts"],
  ),
  {
    path: "/relationships",
    kind: "knowledge",
    contentLanguages: ["ar", "en"],
    reason:
      "Each person carries an Arabic name, relation and note beside an English name, relation and note written for this platform from the classical biographical works; the page shows one set at a time according to the interface language.",
    englishCaveat:
      "The English is identification copy written for this platform (name, relation, one-line note) from Ibn Hisham's Sirah and Ibn Sa'd's Tabaqat; it is not a translated quotation, and the map is deliberately incomplete.",
    verifiedIn: [
      "client/src/visual-golden/data/relationships.ts",
      "client/src/visual-golden/pages/RelationshipsPage.tsx",
    ],
    servesContent: [
      { language: "en", field: "nameEn", at: "client/src/visual-golden/data/relationships.ts:59" },
      { language: "en", field: "relationEn", at: "client/src/visual-golden/data/relationships.ts:62" },
      { language: "en", field: "noteEn", at: "client/src/visual-golden/data/relationships.ts:65" },
    ],
    translations: [ARABIC_ORIGINAL],
  },
  {
    path: "/quran",
    kind: "knowledge",
    contentLanguages: ["ar", "en", "fr", "ur", "tr"],
    reason:
      "The Arabic text is the bundled Tanzil artifact; the four translations are governed AlQuran Cloud editions behind /api/content/quran/translations, allowlisted as en.sahih, fr.hamidullah, ur.jalandhry and tr.diyanet.",
    verifiedIn: [
      "server/quran-translations.ts",
      "client/src/visual-golden/services/quran-translations.ts",
      "client/src/visual-golden/pages/QuranPage.tsx",
    ],
    servesContent: [],
    translations: [
      ARABIC_ORIGINAL,
      alquranCloud("en", "en.sahih", "Saheeh International"),
      alquranCloud("fr", "fr.hamidullah", "Muhammad Hamidullah"),
      alquranCloud("ur", "ur.jalandhry", "Fateh Muhammad Jalandhry"),
      alquranCloud("tr", "tr.diyanet", "Diyanet İşleri"),
    ],
  },
  arabicOnly(
    "/tafsir",
    "TafsirPage lists five classical Arabic works bibliographically and renders no tafsir text, and states in the interface that no approved English translation is linked yet.",
    ["client/src/visual-golden/pages/TafsirPage.tsx", "client/src/visual-golden/services/tafsir.ts"],
  ),
  {
    path: "/audio",
    kind: "knowledge",
    contentLanguages: ["ar"],
    reason:
      "The MP3Quran catalog returns audio streams and Arabic reciter labels only; the payload carries no text field, so there is nothing to translate.",
    verifiedIn: [
      "server/mp3quran-catalog.ts",
      "client/src/visual-golden/pages/AudioPage.tsx",
    ],
    servesContent: [],
    translations: [ARABIC_ORIGINAL],
  },
  arabicOnly(
    "/quran-audio",
    "Same recitation surface as /audio, mounted for the legacy path.",
    ["client/src/visual-golden/pages/AudioPage.tsx", "server/mp3quran-catalog.ts"],
  ),
  arabicOnly(
    "/mihrab/audio",
    "Mihrab audio wing: provider reciter labels and the governed mh_* library are Arabic-only, so the route serves Arabic content and nothing else.",
    [
      "client/src/visual-golden/pages/MihrabAudioPage.tsx",
      "client/src/visual-golden/components/mihrab/MihrabAudioPlayer.tsx",
      "server/mp3quran-catalog.ts",
      "server/storage.ts",
      "shared/audio-library.ts",
    ],
  ),
  arabicOnly(
    "/mihrab",
    "The mihrab hall lists Arabic wing names, the verified Arabic verse of the day, and Arabic reciter labels; no translated passage is recorded.",
    [
      "client/src/visual-golden/pages/MihrabHubPage.tsx",
      "client/src/visual-golden/components/mihrab/MihrabAudioPlayer.tsx",
    ],
  ),
  arabicOnly(
    "/mihrab/hifz",
    "The hifz mihrab records the user's own session ledger and Arabic stage labels; the verse of the day comes from the verified corpus; no translated passage is recorded.",
    [
      "client/src/visual-golden/pages/MihrabHifzPage.tsx",
      "client/src/visual-golden/lib/institution/hifz-ledger.ts",
    ],
  ),
  arabicOnly(
    "/mihrab/hifz/atlas",
    "The mutashabihat atlas shows verbatim Arabic verses from the Tanzil corpus, Arabic surah names and an Arabic-only method disclosure; no translated passage is recorded.",
    [
      "client/src/visual-golden/pages/MihrabAtlasPage.tsx",
      "shared/quran-mutashabihat.ts",
    ],
  ),
  arabicOnly(
    "/mihrab/fortress/shield",
    "The daily shield shows verbatim Arabic remembrance verses from the Tanzil corpus with Arabic surah references and Arabic-only chrome; no translated passage is recorded.",
    [
      "client/src/visual-golden/pages/MihrabShieldPage.tsx",
      "client/src/services/quranService.ts",
    ],
  ),
  arabicOnly(
    "/mihrab/hifz/tajweed",
    "The tajweed lab renders the verbatim Arabic Uthmani verse with a computed rule layer, Arabic rule definitions and Arabic-only chrome; no translated passage is recorded.",
    [
      "client/src/visual-golden/pages/MihrabTajweedPage.tsx",
      "shared/tajweed.ts",
    ],
  ),
  arabicOnly(
    "/mihrab/hifz/meaning",
    "The meaning map shows the verbatim Arabic verse, the Arabic التفسير الميسر from QuranEnc and Arabic-only chrome; no translated passage is recorded.",
    [
      "client/src/visual-golden/pages/MihrabMeaningPage.tsx",
      "client/src/visual-golden/services/quran-tafsir.ts",
    ],
  ),
  arabicOnly(
    "/mihrab/hifz/khatma",
    "The khatma orbit shows the thirty ajzaʾ (standard Madani boundaries), Arabic surah names and Arabic-only chrome; the verse text is never displayed here and no translated passage is recorded.",
    [
      "client/src/visual-golden/pages/MihrabKhatmaPage.tsx",
      "shared/quran-juz.ts",
    ],
  ),
  arabicOnly(
    "/mihrab/hifz/circle",
    "The family circle page renders Arabic role panels, Arabic surah names and Arabic-only chrome; no translated passage is recorded.",
    [
      "client/src/visual-golden/pages/MihrabCirclePage.tsx",
      "server/family-circle.ts",
    ],
  ),
  arabicOnly(
    "/mihrab/fortress/ruqyah",
    "The ruqyah awareness page shows verbatim Arabic Quranic verses from the Tanzil corpus, Arabic guidance and Arabic-only chrome; no translated passage is recorded.",
    [
      "client/src/visual-golden/pages/MihrabRuqyahPage.tsx",
      "client/src/services/quranService.ts",
    ],
  ),
  arabicOnly(
    "/mihrab/service/times",
    "The prayer times and qibla page renders AlAdhan timings and Arabic devotional labels; no translated passage is recorded.",
    [
      "client/src/visual-golden/pages/MihrabTimesPage.tsx",
      "client/src/visual-golden/services/prayer/types.ts",
    ],
  ),
  arabicOnly(
    "/mihrab/service/prayer",
    "The prayer learning path renders the governed Arabic step dataset (legacy baseline) and the Arabic Fatiha from the Tanzil corpus; no translated passage is recorded.",
    [
      "client/src/visual-golden/pages/MihrabPrayerPathPage.tsx",
      "client/src/data/prayerGuideData.ts",
    ],
  ),
  arabicOnly(
    "/mihrab/service/calendar",
    "The fasting companion and Hijri calendar renders Arabic month names, Arabic authority labels and Arabic-only chrome; no translated passage is recorded.",
    [
      "client/src/visual-golden/pages/MihrabCalendarPage.tsx",
      "shared/hijri.ts",
    ],
  ),
  arabicOnly(
    "/mihrab/service/zakat",
    "The zakat calculator renders Arabic labels, Arabic school names and Arabic-only chrome; the numbers stay on the device and no translated passage is recorded.",
    [
      "client/src/visual-golden/pages/MihrabZakatPage.tsx",
      "shared/zakat.ts",
    ],
  ),
  arabicOnly(
    "/mihrab/service/library",
    "The trusted library renders Arabic catalogue titles/authors, Arabic authority names and Arabic-only chrome; the catalogue metadata is the governed library catalog and no translated passage is recorded.",
    [
      "client/src/visual-golden/pages/MihrabLibraryPage.tsx",
      "client/src/visual-golden/services/catalog-library.ts",
    ],
  ),
  arabicOnly(
    "/mihrab/fortress/night",
    "The night lamp shows verbatim Arabic Quranic verses from the Tanzil corpus through speech synthesis and the governed recitation stream; Arabic-only chrome and no translated passage is recorded.",
    [
      "client/src/visual-golden/pages/MihrabNightPage.tsx",
      "client/src/services/quranService.ts",
    ],
  ),
  arabicOnly(
    "/mihrab/service/accessibility",
    "The accessible mushaf renders the verbatim Arabic verses from the Tanzil corpus with Arabic-only controls; the helper language selector only switches chrome hints and no translated passage is recorded.",
    [
      "client/src/visual-golden/pages/MihrabAccessPage.tsx",
      "client/src/services/quranService.ts",
    ],
  ),
  arabicOnly(
    "/mihrab/service/begin",
    "The beginner path renders the Arabic station data, Arabic glossary and FAQ, the Arabic Fatiha/short surahs from the corpus and the Arabic QuranEnc translation for the اردو option; the English/French translations are only fetched on the visitor's explicit click and no translated passage is recorded by default.",
    [
      "client/src/visual-golden/pages/MihrabBeginPage.tsx",
      "shared/beginner-path.ts",
    ],
  ),
  arabicOnly(
    "/mihrab/service/cards",
    "The light-card designer renders verbatim Arabic verses from the Tanzil corpus onto a PNG card with the reference plate, plus Arabic-only controls; no translated passage is recorded.",
    [
      "client/src/visual-golden/pages/MihrabCardsPage.tsx",
      "client/src/services/quranService.ts",
    ],
  ),
  arabicOnly(
    "/daily",
    "The prayer observatory renders AlAdhan calculation times and Arabic devotional labels; no translated passage is recorded.",
    ["client/src/visual-golden/pages/DailyPage.tsx", "client/src/visual-golden/services/prayer/types.ts"],
  ),
  withEnglish(
    "/hadith",
    "The matn is Arabic, but the four local development samples also carry an English text that the reader shows and labels as a development sample. It is not a published translation.",
    ["client/src/data/hadithData.ts", "client/src/visual-golden/pages/HadithPage.tsx"],
    [
      { language: "en", field: "textEn", at: "client/src/data/hadithData.ts:126" },
      { language: "en", field: "textEn", at: "client/src/data/hadithData.ts:146" },
      { language: "en", field: "textEn", at: "client/src/data/hadithData.ts:166" },
      { language: "en", field: "textEn", at: "client/src/data/hadithData.ts:186" },
      ],
      "The English here is a local development sample, not a published translation of the matn.",
    ),
  {
    path: "/sunnah",
    kind: "knowledge",
    contentLanguages: ["ar", "en"],
      reason: "App.tsx routes /sunnah to the same HadithPage, so the same development-sample English applies.",
      englishCaveat:
        "The English here is a local development sample, not a published translation of the matn.",
    verifiedIn: ["client/src/App.tsx", "client/src/visual-golden/pages/HadithPage.tsx"],
    servesContent: [{ language: "en", field: "textEn", at: "client/src/data/hadithData.ts:126" }],
    translations: [ARABIC_ORIGINAL],
  },
  arabicOnly(
    "/kids",
    "Children adaptations are recorded in Arabic; the cleared media count is 0 and the bilingual-looking labels are interface chrome.",
    ["client/src/visual-golden/pages/KidsPage.tsx"],
  ),
  arabicOnly(
    "/kids/library",
    "The story garden renders the same governed children adaptations in Arabic only; the 3D garden and its kiosk plaques are decorative chrome, and the seen count is a local device fact.",
    [
      "client/src/visual-golden/pages/KidsStoryGardenPage.tsx",
      "client/src/visual-golden/components/kids-library/KidsStoryGarden3D.tsx",
      "client/src/visual-golden/services/kids-story-garden.ts",
    ],
  ),
  arabicOnly(
    "/children-tv",
    "App.tsx routes /children-tv to the same KidsPage, so the same Arabic-only adaptations apply.",
    ["client/src/App.tsx", "client/src/visual-golden/pages/KidsPage.tsx"],
  ),
  arabicOnly(
    "/quran-kids",
    "World 01 Quran kids renders Arabic verse text from the governed Tanzil Uthmani corpus; interface chrome is bilingual but content is Arabic-only.",
    ["client/src/visual-golden/pages/QuranKidsPage.tsx", "client/src/visual-golden/components/quran-kids/QuranBridgeGame.tsx"],
  ),
  arabicOnly(
    "/prophets-kids",
    "World 02 Prophets kids renders Arabic prophet-story summaries from the Quran; interface chrome is bilingual but content is Arabic-only.",
    ["client/src/visual-golden/pages/ProphetsKidsPage.tsx", "client/src/visual-golden/components/prophets-kids/ProphetsPathGame.tsx"],
  ),
  arabicOnly(
    "/seerah-kids",
    "World 03 Seerah kids renders station cards verbatim from the governed seerah database (events/places); interface chrome is bilingual but content is Arabic-only.",
    [
      "client/src/visual-golden/pages/SeerahKidsPage.tsx",
      "client/src/visual-golden/kids-worlds/seerah/seerah-kids.data.ts",
      "client/src/visual-golden/kids-worlds/seerah/StationCard.tsx",
    ],
  ),
  arabicOnly(
    "/games-kids",
    "World 04 Games kids renders Arabic letters and example words; interface chrome is bilingual but content is Arabic-only.",
    ["client/src/visual-golden/pages/GamesKidsPage.tsx", "client/src/visual-golden/components/games-kids/LettersBridgeGame.tsx"],
  ),
  arabicOnly(
    "/creative-kids",
    "World 05 Creative kids reuses the Arabic-only ColoringStudio; interface chrome is bilingual but content is Arabic-only.",
    ["client/src/visual-golden/pages/CreativeKidsPage.tsx"],
  ),
  arabicOnly(
    "/values-kids",
    "World 06 Values kids reuses the Arabic-only KidsValuesGarden; interface chrome is bilingual but content is Arabic-only.",
    ["client/src/visual-golden/pages/ValuesKidsPage.tsx"],
  ),
  arabicOnly(
    "/sounds-kids",
    "World 07 Sounds kids renders Arabic azkar from the governed azkarData registry; interface chrome is bilingual but content is Arabic-only.",
    ["client/src/visual-golden/pages/SoundsKidsPage.tsx", "client/src/visual-golden/components/sounds-kids/AzkarGardenGame.tsx"],
  ),
  arabicOnly(
    "/rewards-kids",
    "World 08 Rewards kids renders Arabic achievement labels from the shared badges engine; interface chrome is bilingual but content is Arabic-only.",
    ["client/src/visual-golden/pages/RewardsKidsPage.tsx", "client/src/visual-golden/components/rewards-kids/RewardsBoard.tsx"],
  ),
  arabicOnly(
    "/media-review",
    "The media review queue shows imported discovery records in Arabic; status tokens such as DRAFT and PENDING_REVIEW are system UI chrome, not recorded knowledge.",
    ["client/src/visual-golden/pages/MediaReviewPage.tsx", "client/src/visual-golden/data/media-discovery.generated.ts"],
  ),
  arabicOnly(
    "/noor",
    "The public theatre reads the same Arabic discovery catalog as the editorial queue; English room names are interface chrome, not translated media content.",
    ["client/src/visual-golden/pages/NoorPage.tsx", "client/src/visual-golden/services/media/noor-theatre.ts"],
  ),
  {
    path: "/library",
    kind: "knowledge",
    contentLanguages: ["ar", "en"],
    reason:
        "The catalog is bilingual by design: hall and shelf labels switch on the interface language, and displayTitle/displayAuthor fall back to the English title whenever a work has no recorded Arabic title, which is the case for 531 of 9,129 works.",
      englishCaveat:
        "The English is a bibliographic title and author for cataloguing. 531 of 9,129 works have no recorded Arabic title at all, so the English label is shown in place of a missing one rather than as a translation.",
    verifiedIn: [
      "client/src/visual-golden/pages/LibraryPage.tsx",
      "client/src/visual-golden/services/catalog-library.ts",
      "client/src/visual-golden/services/library-catalog-presentation.ts",
    ],
    servesContent: [
      { language: "en", field: "titleEn", at: "client/src/visual-golden/services/catalog-library.ts:29" },
      { language: "en", field: "authorEn", at: "client/src/visual-golden/services/catalog-library.ts:31" },
    ],
    translations: [ARABIC_ORIGINAL],
  },
  {
    path: "/library/work/",
    pathPrefix: true,
    kind: "knowledge",
    contentLanguages: ["ar", "en"],
    reason:
      "The work detail and reading chamber are the same Library surface reached by deep link. The opened text is Arabic (8,755 records) or Persian (351), while the title, author and rights labels follow the interface language, and 531 works have no recorded Arabic title so the English one is shown in its place.",
    englishCaveat:
      "The English is a bibliographic title, author and rights label. The opened text itself is Arabic or Persian and is not translated here.",
    verifiedIn: [
      "client/src/visual-golden/components/library/CatalogReadingChamber.tsx",
      "client/src/visual-golden/components/library/LibraryCatalog.tsx",
    ],
    servesContent: [
      { language: "en", field: "titleEn", at: "client/src/visual-golden/services/catalog-library.ts:29" },
      { language: "en", field: "authorEn", at: "client/src/visual-golden/services/catalog-library.ts:31" },
    ],
    translations: [ARABIC_ORIGINAL],
  },  {
    path: "/books",
    kind: "knowledge",
    contentLanguages: ["ar", "en"],
      reason: "App.tsx routes /books to the same LibraryPage, so the same bilingual catalog applies.",
      englishCaveat:
        "The English is a bibliographic title and author for cataloguing, shown where no recorded Arabic title exists rather than as a translation.",
    verifiedIn: ["client/src/App.tsx", "client/src/visual-golden/pages/LibraryPage.tsx"],
    servesContent: [
      { language: "en", field: "titleEn", at: "client/src/visual-golden/services/catalog-library.ts:29" },
    ],
    translations: [ARABIC_ORIGINAL],
  },
  {
    path: "/digital-library",
    kind: "knowledge",
    contentLanguages: ["ar", "en"],
      reason: "App.tsx routes /digital-library to the same LibraryPage, so the same bilingual catalog applies.",
      englishCaveat:
        "The English is a bibliographic title and author for cataloguing, shown where no recorded Arabic title exists rather than as a translation.",
    verifiedIn: ["client/src/App.tsx", "client/src/visual-golden/pages/LibraryPage.tsx"],
    servesContent: [
      { language: "en", field: "titleEn", at: "client/src/visual-golden/services/catalog-library.ts:29" },
    ],
    translations: [ARABIC_ORIGINAL],
  },
  withEnglish(
    "/basirah",
    "Retrieval results are Arabic, but each result also carries an English title, kind and hint that the evidence cards render.",
    ["client/src/visual-golden/services/basirah.ts", "client/src/visual-golden/pages/BasirahPage.tsx"],
    [
      { language: "en", field: "titleEn", at: "client/src/visual-golden/services/basirah.ts:63" },
      { language: "en", field: "kindEn", at: "client/src/visual-golden/services/basirah.ts:65" },
        { language: "en", field: "hintEn", at: "client/src/visual-golden/services/basirah.ts:68" },
      ],
      "The English is a short generated label and hint written beside the Arabic record, not a translation of the underlying text.",
    ),
  withEnglish(
    "/sources",
    "The governance registries carry English bibliographic titles and authors, and the page renders work.titleEn directly.",
    ["shared/knowledge-registry.ts", "client/src/pages/SourcesPage.tsx"],
    [
      { language: "en", field: "titleEn", at: "shared/knowledge-registry.ts:108" },
      { language: "en", field: "authorEn", at: "shared/knowledge-registry.ts:110" },
      ],
      "The English is a bibliographic title and author written by this platform, not a translation of the work, whose full text is not available here.",
    ),
  withEnglish(
    "/who-is-muhammad",
    "Each chapter's Arabic narrative is accompanied by an English title and summary that the page renders, plus English excerpts of the cited evidence.",
    ["client/src/data/whoIsMuhammadData.ts", "client/src/pages/WhoIsMuhammadPage.tsx"],
    [
      { language: "en", field: "titleEn", at: "client/src/data/whoIsMuhammadData.ts:45" },
      { language: "en", field: "summaryEn", at: "client/src/data/whoIsMuhammadData.ts:49" },
        { language: "en", field: "textEn", at: "client/src/data/whoIsMuhammadData.ts:66" },
      ],
      "The English is a chapter title, a summary and an excerpt of the cited evidence written for this platform; the full narrative itself is Arabic only.",
    ),
  {
    path: "/who-is-muhammad/",
    pathPrefix: true,
    kind: "knowledge",
    contentLanguages: ["ar", "en"],
    reason:
      "A chapter deep link renders the same WhoIsMuhammadPage as /who-is-muhammad, so the same English title, summary and evidence excerpts apply. Declaring only the index left every chapter URL making no claim at all.",
    englishCaveat:
      "The English is a chapter title, a summary and an excerpt of the cited evidence written for this platform; the full narrative itself is Arabic only.",
    verifiedIn: ["client/src/App.tsx", "client/src/pages/WhoIsMuhammadPage.tsx"],
    servesContent: [
      { language: "en", field: "titleEn", at: "client/src/data/whoIsMuhammadData.ts:45" },
      { language: "en", field: "summaryEn", at: "client/src/data/whoIsMuhammadData.ts:49" },
    ],
    translations: [ARABIC_ORIGINAL],
  },  {
    path: "/character",
    kind: "knowledge",
    contentLanguages: ["ar", "en"],
    reason:
        "App.tsx routes /character to WhoIsMuhammadPage with a fixed chapter, so the same English title, summary and evidence excerpts apply.",
      englishCaveat:
        "The English is a chapter title, a summary and an excerpt of the cited evidence written for this platform; the full narrative itself is Arabic only.",
    verifiedIn: ["client/src/App.tsx", "client/src/pages/WhoIsMuhammadPage.tsx"],
    servesContent: [
      { language: "en", field: "titleEn", at: "client/src/data/whoIsMuhammadData.ts:45" },
      { language: "en", field: "summaryEn", at: "client/src/data/whoIsMuhammadData.ts:49" },
    ],
    translations: [ARABIC_ORIGINAL],
  },
  withEnglish(
    "/prophetic-day",
    "Every station renders an English timeframe and, for the active station, the English text of the hadith it cites.",
    ["client/src/data/propheticDailyData.ts", "client/src/pages/PropheticDayPage.tsx"],
    [
      { language: "en", field: "timeframeEn", at: "client/src/data/propheticDailyData.ts:20" },
        { language: "en", field: "hadithTextEn", at: "client/src/data/propheticDailyData.ts:25" },
      ],
      "The English timeframe and hadith text are written for this platform; the devotional framing and reflection around them are Arabic only.",
    ),
  {
    path: "/24-hours",
    kind: "knowledge",
    contentLanguages: ["ar", "en"],
      reason: "App.tsx routes /24-hours to the same PropheticDayPage, so the same English station content applies.",
      englishCaveat:
        "The English timeframe and hadith text are written for this platform; the devotional framing and reflection around them are Arabic only.",
    verifiedIn: ["client/src/App.tsx", "client/src/pages/PropheticDayPage.tsx"],
    servesContent: [
      { language: "en", field: "timeframeEn", at: "client/src/data/propheticDailyData.ts:20" },
      { language: "en", field: "hadithTextEn", at: "client/src/data/propheticDailyData.ts:25" },
    ],
    translations: [ARABIC_ORIGINAL],
  },
  withEnglish(
    "/daily-verse",
    "The verse and its dua are Arabic, but the reader also shows the English translation carried by the local development samples.",
    ["client/src/services/quranService.ts", "client/src/pages/DailyVersePage.tsx"],
    [
        { language: "en", field: "translation", at: "client/src/services/quranService.ts:370" },
      ],
      "The English is a local development sample translation, not a governed edition; the governed editions are only available on the Quran route.",
    ),
  arabicOnly(
    "/bab-alsamaa-settings",
    "The Bab Al-Samaa settings page is entirely Arabic: notification settings, history labels, mood names and tips are authored in Arabic; the only Latin text is device locale dates and the exported JSON keys.",
    ["client/src/pages/BabAlsamaaSettingsPage.tsx", "client/src/services/spiritualNotifications.ts"],
  ),
  arabicOnly(
    "/prayer-guide",
    "PrayerGuide renders the governed legacy step dataset, its Arabic descriptions and its pending-review notes in Arabic; the only Latin text is the repository provenance identifier, which is not translated knowledge.",
    [
      "client/src/data/prayerGuideData.ts",
      "client/src/visual-golden/pages/PrayerGuidePage.tsx",
      "client/src/visual-golden/services/worship-tools.ts",
    ],
  ),
  arabicOnly(
    "/islamic-knowledge",
    "Knowledge topics and categories are Arabic; the dataset is currently empty so no article renders.",
    ["client/src/data/islamicKnowledgeData.ts", "client/src/pages/IslamicKnowledgePage.tsx"],
  ),
  arabicOnly(
    "/five-pillars",
    "FivePillarsPage records the pillars' rulings, conditions, benefits and detailed reasoning in Arabic only.",
    ["client/src/pages/FivePillarsPage.tsx"],
  ),
  arabicOnly(
    "/women-in-islam",
    "WomenInIslamPage records its questions, answers and cited evidence in Arabic only.",
    ["client/src/pages/WomenInIslamPage.tsx"],
  ),
  arabicOnly(
    "/calendar",
    "Month and weekday names come from Intl in the Arabic locale and the AlAdhan response contributes numeric times only; the calculation-method names are Arabic.",
    ["client/src/pages/IslamicCalendarPage.tsx", "client/src/hooks/usePrayerTimes.ts"],
  ),
  withEnglish(
    "/digital-tasbih",
    "The counter renders Arabic dhikr with a short platform-authored English rendering beneath it, and shows no reward or acceptance figures.",
    [
      "client/src/visual-golden/pages/DigitalTasbihPage.tsx",
      "client/src/visual-golden/services/worship-tools.ts",
    ],
    [
      {
        language: "en",
        field: "translation",
        at: "client/src/visual-golden/services/worship-tools.ts:173",
      },
    ],
    "The English is a short platform-authored rendering shown beside the Arabic dhikr, not a published translation of a canonical collection. No reward or acceptance figures are shown.",
  ),
  arabicOnly(
    "/qibla-compass",
    "QiblaCompass renders Arabic city names, direction labels and instructions; the calculation is numeric and the timezone is a technical identifier.",
    [
      "client/src/visual-golden/pages/QiblaCompassPage.tsx",
      "client/src/visual-golden/services/prayer/qibla.ts",
    ],
  ),
  {
    path: "/ai-assistant",
    kind: "redirect",
    contentLanguages: [],
    reason: "Redirects to /basirah and asserts no content of its own.",
    verifiedIn: ["client/src/App.tsx"],
    servesContent: [],
    translations: [],
  },
  {
    path: "/al-mufti-al-mubeen",
    kind: "redirect",
    contentLanguages: [],
    reason: "Redirects to /basirah and asserts no content of its own.",
    verifiedIn: ["client/src/App.tsx"],
    servesContent: [],
    translations: [],
  },
  {
    path: "/about",
    kind: "knowledge",
    contentLanguages: ["ar", "en"],
    reason:
      "The identity page is authored for this platform in both Arabic and English and shows whichever matches the interface language; it quotes no recorded scholarly passage of its own.",
    englishCaveat:
      "The English is a platform-authored parallel text of the same institutional statement, not a translated quotation of recorded knowledge.",
    verifiedIn: ["client/src/visual-golden/pages/AboutPage.tsx"],
    servesContent: [{ language: "en", field: "titleEn", at: "client/src/visual-golden/pages/AboutPage.tsx:17" }],
    translations: [PLATFORM_ARABIC],
  },
  {
    path: "/privacy",
    kind: "knowledge",
    contentLanguages: ["ar", "en"],
    reason:
      "The privacy policy is authored for this platform in both Arabic and English and describes the product's own storage, session and provider behaviour; it shows whichever language matches the interface.",
    englishCaveat:
      "The English is a platform-authored parallel text of the same policy, not a translated quotation of recorded knowledge.",
    verifiedIn: [
      "client/src/visual-golden/pages/PrivacyPage.tsx",
      "client/src/contexts/AuthContext.tsx",
      "server/auth-session.ts",
    ],
    servesContent: [{ language: "en", field: "titleEn", at: "client/src/visual-golden/pages/PrivacyPage.tsx:18" }],
    translations: [PLATFORM_ARABIC],
  },
  {
    path: "/terms",
    kind: "knowledge",
    contentLanguages: ["ar", "en"],
    reason:
      "The terms of use are authored for this platform in both Arabic and English and state the reference nature of the service and its content-rights boundary; the page shows whichever language matches the interface.",
    englishCaveat:
      "The English is a platform-authored parallel text of the same terms, not a translated quotation of recorded knowledge.",
    verifiedIn: ["client/src/visual-golden/pages/TermsPage.tsx"],
    servesContent: [{ language: "en", field: "titleEn", at: "client/src/visual-golden/pages/TermsPage.tsx:16" }],
    translations: [PLATFORM_ARABIC],
  },
  {
    path: "/contact",
    kind: "knowledge",
    contentLanguages: ["ar", "en"],
    reason:
      "The contact page is authored for this platform in both Arabic and English and publishes the project's declared email channel; the page shows whichever language matches the interface.",
    englishCaveat:
      "The English is a platform-authored parallel text of the same contact statement, not a translated quotation of recorded knowledge.",
    verifiedIn: ["client/src/visual-golden/pages/ContactPage.tsx", "client/src/config/brand.ts"],
    servesContent: [{ language: "en", field: "titleEn", at: "client/src/visual-golden/pages/ContactPage.tsx:20" }],
    translations: [PLATFORM_ARABIC],
  },
];

export const CONTENT_LANGUAGE_FACTS = {
  declaredRoutes: ROUTE_CONTENT_DECLARATIONS.length,
  contentLanguages: [...new Set(ROUTE_CONTENT_DECLARATIONS.flatMap((item) => item.contentLanguages))],
  routesServingEnglish: ROUTE_CONTENT_DECLARATIONS.filter((item) =>
    item.contentLanguages.includes("en"),
  ).length,
} as const;

export function routeContentDeclaration(pathname: string): RouteContentDeclaration | undefined {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  const exact = ROUTE_CONTENT_DECLARATIONS.find(
    (declaration) => !declaration.pathPrefix && declaration.path === normalized,
  );
  if (exact) return exact;
  // Longest prefix wins, so a more specific declaration is never shadowed.
  return ROUTE_CONTENT_DECLARATIONS.filter(
    (declaration) => declaration.pathPrefix && normalized.startsWith(declaration.path),
  ).sort((left, right) => right.path.length - left.path.length)[0];
}

/**
 * What a reader is actually looking at. This is derived, never hand-labelled,
 * so a declaration cannot describe its own shape incorrectly.
 *
 *  - `no_content` — navigation or a redirect, asserting nothing.
 *  - `arabic_only` — recorded Arabic and nothing else.
 *  - `partly_translated` — Arabic plus English the reader did **not** choose,
 *    shown unconditionally beside the Arabic. This is the case that needs a
 *    disclosure: an English interface can read a page whose substance is still
 *    Arabic without being told so.
 *  - `selectable_translations` — the non-Arabic content is a governed edition
 *    the reader picks from a labelled list, so there is no mismatch to report.
 */
export type ContentShape =
  | "no_content"
  | "arabic_only"
  | "partly_translated"
  | "selectable_translations";

export function contentShape(declaration: RouteContentDeclaration): ContentShape {
  if (declaration.kind !== "knowledge") return "no_content";
  if (declaration.contentLanguages.length === 1 && declaration.contentLanguages[0] === "ar") {
    return "arabic_only";
  }
  if (declaration.servesContent.length > 0) return "partly_translated";
  if (
    declaration.translations.some(
      (item) => item.language !== "ar" && item.edition !== null,
    )
  ) {
    return "selectable_translations";
  }
  return "partly_translated";
}

/** True when the route serves recorded material that is Arabic and nothing else. */
export function isArabicOnly(declaration: RouteContentDeclaration): boolean {
  return contentShape(declaration) === "arabic_only";
}

export interface ContentLanguageNotice {
  /** Always bilingual so the notice is readable in either interface language. */
  textAr: string;
  textEn: string;
  /** Which of the three honest states produced this notice. */
  shape: ContentShape;
  /** Languages the route actually serves, named so the reader can see the boundary. */
  available: readonly ContentLanguage[];
  contentLanguages: readonly ContentLanguage[];
  /** What kind of English this is, on a partly-translated route. */
  englishCaveat: string | null;
  uiLang: UiLang;
  reason: string;
}

/** The language every recorded passage is authored in. */
const PRIMARY_CONTENT_LANGUAGE: ContentLanguage = "ar";

const LANGUAGE_NAMES: Record<ContentLanguage, { ar: string; en: string }> = {
  ar: { ar: "العربية", en: "Arabic" },
  en: { ar: "الإنجليزية", en: "English" },
  fr: { ar: "الفرنسية", en: "French" },
  ur: { ar: "الأردية", en: "Urdu" },
  tr: { ar: "التركية", en: "Turkish" },
};

export function languageName(language: ContentLanguage, uiLang: UiLang): string {
  return LANGUAGE_NAMES[language][uiLang === "ar" ? "ar" : "en"];
}

/** A governed edition the reader can actually choose, not just be told about. */
export interface TranslationChoice {
  readonly language: ContentLanguage;
  readonly edition: string;
  readonly translator: string;
  readonly labelAr: string;
  readonly labelEn: string;
}

/**
 * The editions a route really offers, taken from its declaration rather than
 * from a hand-written list. The Quran study-mode picker used to hardcode its
 * own three options, which meant the reader was never shown the edition
 * identity and a fourth server edition would have appeared nowhere.
 */
export function translationChoices(pathname: string): TranslationChoice[] {
  const declaration = routeContentDeclaration(pathname);
  if (!declaration) return [];
  return declaration.translations
    .filter(
      (item): item is RouteTranslation & { edition: string; translator: string } =>
        item.language !== "ar" && item.edition !== null && item.translator !== null,
    )
    .map((item) => ({
      language: item.language,
      edition: item.edition,
      translator: item.translator,
      labelAr: `${LANGUAGE_NAMES[item.language].ar} · ${item.edition} · ${item.translator}`,
      labelEn: `${LANGUAGE_NAMES[item.language].en} · ${item.edition} · ${item.translator}`,
    }));
}

/**
 * Returns a notice only when the interface language cannot present the recorded
 * content. An Arabic interface over Arabic-only content needs no notice, a
 * bilingual route can serve an English interface, and a route that carries no
 * content of its own says nothing.
 */
export function contentLanguageNotice(
  pathname: string,
  uiLang: UiLang,
): ContentLanguageNotice | null {
  const declaration = routeContentDeclaration(pathname);
  if (!declaration) return null;

  const shape = contentShape(declaration);
  if (shape === "no_content") return null;
  // Choosing a governed edition from a labelled list is not a mismatch, so a
  // route whose only non-Arabic content is selectable says nothing.
  if (shape === "selectable_translations") return null;
  // The primary recorded language is Arabic, so an Arabic interface can always
  // present the material as it stands.
  if (uiLang === PRIMARY_CONTENT_LANGUAGE) return null;

  const available = declaration.contentLanguages.filter((language) => language !== "ar");
  const named = available
    .map((language) => languageName(language, uiLang))
    .join(uiLang === "ar" ? "، " : ", ");

  let textEn: string;
  let textAr: string;
  if (shape === "arabic_only") {
    textEn =
      "The interface is in English, but this content is recorded in Arabic only and has not been translated.";
    textAr = "الواجهة بالإنجليزية، لكن هذا المحتوى مسجَّل بالعربية فقط ولم يُترجم.";
  } else if (shape === "partly_translated") {
    textEn =
      "The interface is in English. Part of this page appears in English, but the recorded material is Arabic and anything not shown in English is untranslated.";
    textAr =
      "الواجهة بالإنجليزية. يظهر جزء من هذه الصفحة بالإنجليزية، لكن المادة المسجَّلة بالعربية، وما لا يظهر بالإنجليزية فهو غير مترجم.";
  } else {
    textEn = `The interface is in English. The recorded material is in ${named}; it is not an English edition.`;
    textAr = `الواجهة بالإنجليزية، والمادة المسجَّلة بـ${named}، وليست نسخة إنجليزية.`;
  }

  return {
    textEn,
    textAr,
    shape,
    available,
    contentLanguages: declaration.contentLanguages,
    englishCaveat: declaration.englishCaveat ?? null,
    uiLang,
    reason: declaration.reason,
  };
}
