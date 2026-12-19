import { lazy, Suspense, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "wouter";
import {
  Bookmark,
  BookMarked,
  BookmarkCheck,
  Share2,
  Copy,
  Star,
  ChevronRight,
  ChevronLeft,
  StickyNote,
  Headphones,
  ListMusic,
  Pause,
  Play,
  Repeat,
  ShieldCheck,
  Search,
  Volume2,
  Languages,
  Boxes,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { getInteriorScene } from "@/visual-golden/services/interior-scenes";
import { art } from "@/visual-golden/mock/art";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { PageHero } from "@/visual-golden/components/shared/PageHero";
import chamber from "@/visual-golden/components/shared/ReferenceChamber.module.css";
import { worldPlateForWing } from "@/visual-golden/lib/institution/worlds";
import { FocusBar } from "@/visual-golden/components/present/FocusBar";
import { QuranCinematicStudio } from "@/visual-golden/components/quran/QuranCinematicStudio";
import {
  getQuranChapterVerses,
  getQuranChapters,
  type QuranChapter,
  type QuranVerse,
} from "@/services/quranService";
import { QuranMushafBook } from "@/visual-golden/components/quran/QuranMushafBook";
import { getGovernanceRecord } from "@shared/source-registry";
import { searchVerifiedQuran, type QuranSearchHit } from "@/visual-golden/services/quran-search";
import {
  getQuranTranslation as getAlquranTranslation,
  type QuranTranslationLanguage,
  type QuranTranslationResponse,
} from "@/visual-golden/services/quran-translations";
import { translationChoices } from "@/visual-golden/services/content-language";
import {
  getQuranRecitations,
  pickReciter,
  type QuranRecitationPayload,
  type QuranReciterStream,
} from "@/visual-golden/services/quran-recitation";
import {
  getQuranTafsir,
  type QuranTafsirAyah,
  type QuranTafsirResponse,
} from "@/visual-golden/services/quran-tafsir";
import { isPlaybackAbortError } from "@/visual-golden/services/audio";
import {
  QURANENC_TRANSLATION_EDITIONS,
  getQuranEncTranslation,
  type QuranEncTranslationKey,
  type QuranEncTranslationPayload,
} from "@/visual-golden/services/quranenc-translations";
import styles from "./QuranPage.module.css";

// Three.js stays out of the initial chunk: the sanctuary loads only when the
// visitor opts into the immersive reading environment (directive §4.D).
const Sanctuary3D = lazy(() =>
  import("@/visual-golden/components/quran/Sanctuary3D").then((module) => ({
    default: module.Sanctuary3D,
  })),
);

type SidebarTab = "surah" | "marks";
type ReadingMode = "mushaf" | "study";
type QuranSection =
  | "listen"
  | "tafsir"
  | "tadabbur"
  | "memorize"
  | "recitations"
  | "ijaz"
  | "study";
type TafsirLayer = "tafsir" | "translation" | "enc";
type TranslationState =
  | { state: "idle" | "loading" }
  | { state: "error"; message: string }
  | { state: "ready"; payload: QuranTranslationResponse };
type RecitationState =
  | { state: "idle" | "loading" }
  | { state: "error"; message: string }
  | { state: "ready"; payload: QuranRecitationPayload };
type TafsirState =
  | { state: "idle" | "loading" }
  | { state: "error"; message: string }
  | { state: "ready"; payload: QuranTafsirResponse };
type QuranEncTranslationState =
  | { state: "idle" | "loading" }
  | { state: "error"; message: string }
  | { state: "ready"; payload: QuranEncTranslationPayload };

const BOOKMARK_KEY = "quran-bookmarks";
const NOTE_KEY = "quran-notes-v1";
const CONTINUE_KEY = "quran-last-position-v1";
const READING_SETTINGS_KEY = "quran-reading-settings-v1";
const LISTENING_KEY = "quran-listening-settings-v1";

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Reading remains usable when storage is unavailable.
  }
}

function safeReadReadingSettings() {
  const settings = safeReadJson<{ fontScale?: number; lineHeight?: number }>(READING_SETTINGS_KEY, {});
  return {
    fontScale: Math.min(1.35, Math.max(0.9, settings.fontScale ?? 1)),
    lineHeight: Math.min(2.8, Math.max(1.8, settings.lineHeight ?? 2.35)),
  };
}

/**
 * Listening preferences persist locally. Volume and repeat survive restarts;
 * the reciter preference is a stable provider identity ("id:moshafId") that
 * is only honored when that exact reciter/reading is available for the surah.
 */
function safeReadListeningSettings() {
  const settings = safeReadJson<{ volume?: number; repeat?: boolean; reciterKey?: string }>(LISTENING_KEY, {});
  return {
    volume: Number.isFinite(settings.volume) ? Math.min(1, Math.max(0, settings.volume!)) : 0.78,
    repeat: settings.repeat === true,
    reciterKey: typeof settings.reciterKey === "string" ? settings.reciterKey : null,
  };
}

function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
    : `${minutes}:${String(secs).padStart(2, "0")}`;
}

function verseKey(surah: number, ayah: number) {
  return `${surah}:${ayah}`;
}

function initialQuranSelection() {
  try {
    const params = new URLSearchParams(window.location.search);
    const requestedSurah = Number(params.get("surah"));
    const requestedAyah = Number(params.get("ayah"));
    const saved = safeReadJson<{ surah: number; ayah: number } | null>(CONTINUE_KEY, null);
    const hasRequestedSurah = params.has("surah") && Number.isInteger(requestedSurah) && requestedSurah >= 1 && requestedSurah <= 114;
    const surah = hasRequestedSurah ? requestedSurah : saved?.surah;
    const ayah = hasRequestedSurah ? requestedAyah : saved?.ayah;
    return {
      surah: Number.isInteger(surah) && surah! >= 1 && surah! <= 114 ? surah! : 1,
      ayah: Number.isInteger(ayah) && ayah! >= 1 ? ayah! : 1,
    };
  } catch {
    return { surah: 1, ayah: 1 };
  }
}

function initialQuranSearchQuery(): string {
  try {
    const query = new URLSearchParams(window.location.search).get("q")?.trim() ?? "";
    return query.length <= 120 ? query : query.slice(0, 120);
  } catch {
    return "";
  }
}

export function QuranPage() {
  const initialSelection = useMemo(initialQuranSelection, []);
  const [chapters, setChapters] = useState<QuranChapter[]>([]);
  const [verses, setVerses] = useState<QuranVerse[]>([]);
  const [active, setActive] = useState(initialSelection.surah);
  const [ayah, setAyah] = useState(initialSelection.ayah);
  const [tab, setTab] = useState<SidebarTab>("surah");
  const [focus, setFocus] = useState(false);
  const [studioOpen, setStudioOpen] = useState(() => new URLSearchParams(window.location.search).get("studio") === "1");
  const [lamp, setLamp] = useState(true);
  // Deep link /quran?sanctuary=1 opens the reading sanctuary directly (the
  // unified station log links straight into the immersive surface).
  const [sanctuaryOpen, setSanctuaryOpen] = useState(
    () => new URLSearchParams(window.location.search).get("sanctuary") === "1",
  );
  const [sanctuaryFailed, setSanctuaryFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [verseQuery, setVerseQuery] = useState(initialQuranSearchQuery);
  const [searchState, setSearchState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [searchResults, setSearchResults] = useState<QuranSearchHit[]>([]);
  const searchRequest = useRef(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [showNote, setShowNote] = useState(false);
  const [copied, setCopied] = useState(false);
  const [readingMode, setReadingMode] = useState<ReadingMode>("mushaf");
  const [activeTab, setActiveTab] = useState<QuranSection>("listen");
  const [tafsirLayer, setTafsirLayer] = useState<TafsirLayer>("tafsir");
  const [audioRate, setAudioRate] = useState(1);
  const [translationLanguage, setTranslationLanguage] = useState<QuranTranslationLanguage>("en");
  const [translationState, setTranslationState] = useState<TranslationState>({ state: "idle" });
  const [tafsirState, setTafsirState] = useState<TafsirState>({ state: "idle" });
  const [recitationState, setRecitationState] = useState<RecitationState>({ state: "idle" });
  const [selectedReciterKey, setSelectedReciterKey] = useState<string | null>(null);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioStreamError, setAudioStreamError] = useState<string | null>(null);
  const [audioVolume, setAudioVolume] = useState(() => safeReadListeningSettings().volume);
  const [audioRepeat, setAudioRepeat] = useState(() => safeReadListeningSettings().repeat);
  const [audioTime, setAudioTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [queueOpen, setQueueOpen] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  // A preferred reciter (stable provider identity) survives surah changes and
  // reloads, but is honored only when actually available for that surah.
  const preferredReciterKey = useRef<string | null>(safeReadListeningSettings().reciterKey);
  // Set only when playback ends naturally with auto-advance active; cleared
  // on every user-initiated selection so manual browsing never auto-plays.
  const autoAdvanceRef = useRef(false);
  const modeTabsRef = useRef<HTMLElement>(null);
  const [translationKey, setTranslationKey] = useState<QuranEncTranslationKey>("english_rwwad");
  const [quranEncState, setQuranEncState] = useState<QuranEncTranslationState>({ state: "idle" });
  const [fontScale, setFontScale] = useState(() => safeReadReadingSettings().fontScale);
  const [lineHeight, setLineHeight] = useState(() => safeReadReadingSettings().lineHeight);
  const recordReadingProgress = useInstitution((state) => state.recordReadingProgress);

  const governance = useMemo(
    () => getGovernanceRecord("resource-tanzil-uthmani-min-1-1"),
    [],
  );

  useEffect(() => {
    setBookmarks(safeReadJson<string[]>(BOOKMARK_KEY, []));
    setNotes(safeReadJson<Record<string, string>>(NOTE_KEY, {}));
  }, []);

  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("surah", String(active));
      url.searchParams.set("ayah", String(ayah));
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
      safeWriteJson(CONTINUE_KEY, { surah: active, ayah });
    } catch {
      // URL synchronization is a convenience; Quran reading must still work.
    }

    const chapter = chapters.find((item) => item.number === active);
    recordReadingProgress({
      // The ayah count is the denominator for this surah only. Keeping the
      // denominator-stable identity prevents one surah's total from leaking
      // into another surah's progress entry while chapters are loading.
      id: `quran:${active}`,
      surface: "quran",
      path: `/quran?surah=${active}&ayah=${ayah}`,
      titleAr: "القرآن الكريم",
      titleEn: "Al-Qur'an",
      locationAr: `${chapter?.arabicName ?? `سورة ${active}`} · الآية ${ayah}`,
      locationEn: `${chapter?.englishName ?? `Surah ${active}`} · Ayah ${ayah}`,
      completed: ayah,
      total: chapter?.ayahCount ?? null,
      unitAr: "آية",
      unitEn: "verses",
    });
  }, [active, ayah, chapters, recordReadingProgress]);

  useEffect(() => {
    safeWriteJson(READING_SETTINGS_KEY, { fontScale, lineHeight });
  }, [fontScale, lineHeight]);

  useEffect(() => {
    let cancelled = false;
    getQuranChapters()
      .then((items) => {
        if (!cancelled) setChapters(items);
      })
      .catch(() => {
        if (!cancelled) setLoadError("تعذر تحميل فهرس السور.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setVerses([]);
    setLoadError(null);

    getQuranChapterVerses(active)
      .then((items) => {
        if (cancelled) return;
        if (items.length === 0) {
          setLoadError("لم يُعثر على نص هذه السورة في المصحف المحلي الموثق.");
          return;
        }
        setVerses(items);
        setAyah((current) =>
          items.some((item) => item.ayah === current) ? current : 1,
        );
      })
      .catch(() => {
        if (!cancelled) {
          setVerses([]);
          setLoadError("تعذر تحميل نص السورة من المصحف المحلي الموثق.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [active]);

  useEffect(() => {
    if (loading || ayah <= 1 || !verses.some((item) => item.ayah === ayah)) return;
    document.getElementById(`quran-ayah-${active}-${ayah}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [active, ayah, loading, verses]);

  useEffect(() => {
    if (readingMode !== "study" && activeTab !== "study" && tafsirLayer !== "translation") {
      setTranslationState({ state: "idle" });
      return;
    }

    const controller = new AbortController();
    setTranslationState({ state: "loading" });
    getAlquranTranslation(active, translationLanguage, controller.signal)
      .then((payload) => {
        if (!controller.signal.aborted) setTranslationState({ state: "ready", payload });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setTranslationState({
          state: "error",
          message: error instanceof Error ? error.message : "تعذر تحميل الترجمة.",
        });
      });

    return () => controller.abort();
  }, [active, readingMode, translationLanguage, activeTab, tafsirLayer]);

  useEffect(() => {
    const controller = new AbortController();
    setTafsirState({ state: "loading" });
    getQuranTafsir(active, controller.signal)
      .then((payload) => {
        if (!controller.signal.aborted) setTafsirState({ state: "ready", payload });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setTafsirState({
          state: "error",
          message: error instanceof Error ? error.message : "تعذر تحميل التفسير الميسر.",
        });
      });

    return () => controller.abort();
  }, [active]);

  useEffect(() => {
    const controller = new AbortController();
    setRecitationState({ state: "loading" });
    setSelectedReciterKey(null);
    setAudioPlaying(false);
    getQuranRecitations(active, controller.signal)
      .then((payload) => {
        if (controller.signal.aborted) return;
        setRecitationState({ state: "ready", payload });
        const chosen = pickReciter(payload.reciters, preferredReciterKey.current);
        setSelectedReciterKey(chosen ? `${chosen.id}:${chosen.moshafId}` : null);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setRecitationState({
          state: "error",
          message: error instanceof Error ? error.message : "تعذر تحميل تلاوات السورة.",
        });
      });
    return () => controller.abort();
  }, [active]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = audioVolume;
    safeWriteJson(LISTENING_KEY, {
      volume: audioVolume,
      repeat: audioRepeat,
      reciterKey: selectedReciterKey ?? preferredReciterKey.current,
    });
  }, [audioVolume, audioRepeat, selectedReciterKey]);

  useEffect(() => {
    if (readingMode !== "study" && activeTab !== "study" && tafsirLayer !== "enc") {
      setQuranEncState({ state: "idle" });
      return;
    }

    let cancelled = false;
    setQuranEncState({ state: "loading" });
    getQuranEncTranslation(active, translationKey)
      .then((payload) => {
        if (!cancelled) setQuranEncState({ state: "ready", payload });
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setQuranEncState({
            state: "error",
            message: error instanceof Error ? error.message : "تعذر تحميل ترجمة QuranEnc.",
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [active, readingMode, translationKey, activeTab, tafsirLayer]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = audioRate;
  }, [audioRate]);

  useEffect(() => () => { searchRequest.current += 1; }, []);

  const currentChapter =
    chapters.find((chapter) => chapter.number === active) ?? null;
  const selectedVerse =
    verses.find((item) => item.ayah === ayah) ?? verses[0] ?? null;
  const translationByAyah = useMemo(() => {
    if (translationState.state !== "ready") return new Map<number, string>();
    return new Map(translationState.payload.ayahs.map((item) => [item.ayah, item.text] as const));
  }, [translationState]);
  const selectedTranslation = selectedVerse
    ? translationByAyah.get(selectedVerse.ayah) ?? null
    : null;
  const tafsirByAyah = useMemo(() => {
    if (tafsirState.state !== "ready") return new Map<number, QuranTafsirAyah>();
    return new Map(tafsirState.payload.ayahs.map((item) => [item.ayah, item] as const));
  }, [tafsirState]);
  const selectedTafsir = selectedVerse
    ? tafsirByAyah.get(selectedVerse.ayah) ?? null
    : null;
  const selectedReciter: QuranReciterStream | null = useMemo(() => {
    if (recitationState.state !== "ready") return null;
    const items = recitationState.payload.reciters;
    return items.find((item) => `${item.id}:${item.moshafId}` === selectedReciterKey)
      ?? items[0]
      ?? null;
  }, [recitationState, selectedReciterKey]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    // Changing the governed stream URL already makes the media element run
    // its own resource-selection step; calling load() here would abort that
    // first metadata fetch (net::ERR_ABORTED) and start a duplicate one.
    audio.pause();
    setAudioPlaying(false);
    setAudioStreamError(null);
    setAudioTime(0);
    setAudioDuration(0);
  }, [selectedReciter?.streamUrl]);

  const handleAudioStreamError = () => {
    setAudioPlaying(false);
    setAudioStreamError("تعذر تشغيل البث من MP3Quran لهذه السورة الآن. نص المصحف والترجمة والتفسير ما تزال متاحة.");
  };

  // Natural playback end with auto-advance active: move to the next surah in
  // canonical order and continue listening with the same reciter preference.
  // No auto-play is ever triggered by manual navigation or initial load.
  useEffect(() => {
    if (!autoAdvanceRef.current) return;
    // The next surah's provider response may fail — consume the flag so a
    // later manual navigation never inherits a stale auto-play intent.
    if (recitationState.state === "error") {
      autoAdvanceRef.current = false;
      return;
    }
    if (recitationState.state !== "ready" || !selectedReciter) return;
    autoAdvanceRef.current = false;
    const audio = audioRef.current;
    if (!audio) return;
    void audio.play().catch((error: unknown) => {
      if (isPlaybackAbortError(error)) return;
      handleAudioStreamError();
    });
    // Intentionally keyed on the loaded stream only: play once per arrival.
  }, [selectedReciter?.streamUrl, recitationState.state]);

  const chooseReciter = (key: string) => {
    // Manual reciter choice becomes the persistent preference; it is only
    // honored on other surahs when that exact reciter/reading is available.
    preferredReciterKey.current = key;
    autoAdvanceRef.current = false;
    setSelectedReciterKey(key);
  };

  const seekAudio = (seconds: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    const target = Math.min(Math.max(0, seconds), audio.duration);
    audio.currentTime = target;
    setAudioTime(target);
  };

  /**
   * Natural end of a recitation. With auto-advance active and a next surah in
   * canonical order, the queue continues there with the same reciter
   * preference; at the end of the Mushaf playback simply stops. Repeat is
   * handled natively by the audio element and never reaches this path.
   */
  const handleAudioEnded = () => {
    setAudioPlaying(false);
    if (audioRepeat) return;
    if (active < 114) {
      selectSurah(active + 1);
      // Arm AFTER selectSurah: manual navigation clears the intent, and this
      // natural-end continuation is the only path that re-arms it.
      autoAdvanceRef.current = true;
    }
  };

  const toggleAudio = async () => {
    const audio = audioRef.current;
    if (!audio || !selectedReciter) return;
    const source = audio.src;
    if (audioPlaying) {
      audio.pause();
      return;
    }
    try {
      setAudioStreamError(null);
      await audio.play();
      if (audio.src !== source) return;
    } catch (error) {
      if (audio.src !== source || isPlaybackAbortError(error)) return;
      handleAudioStreamError();
    }
  };

  const selectedEncEdition =
    QURANENC_TRANSLATION_EDITIONS.find((edition) => edition.key === translationKey) ??
    QURANENC_TRANSLATION_EDITIONS[0];
  const selectedEncVerse =
    quranEncState.state === "ready"
      ? quranEncState.payload.verses.find((item) => item.aya === ayah) ?? null
      : null;

  const filteredChapters = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return chapters;
    return chapters.filter(
      (chapter) =>
        chapter.arabicName.includes(query.trim()) ||
        chapter.englishName.toLowerCase().includes(normalized) ||
        String(chapter.number).includes(normalized),
    );
  }, [chapters, query]);

  const bookmarkedEntries = useMemo(
    () =>
      bookmarks
        .map((key) => {
          const [surahNumber, ayahNumber] = key.split(":").map(Number);
          const chapter = chapters.find((item) => item.number === surahNumber);
          if (!chapter || !surahNumber || !ayahNumber) return null;
          return { key, surahNumber, ayahNumber, chapter };
        })
        .filter(
          (
            item,
          ): item is {
            key: string;
            surahNumber: number;
            ayahNumber: number;
            chapter: QuranChapter;
          } => Boolean(item),
        ),
    [bookmarks, chapters],
  );

  const totalAyahs = useMemo(
    () => chapters.reduce((sum, chapter) => sum + chapter.ayahCount, 0),
    [chapters],
  );

  const selectedKey = selectedVerse
    ? verseKey(selectedVerse.surah, selectedVerse.ayah)
    : null;
  const selectedBookmarked = selectedKey
    ? bookmarks.includes(selectedKey)
    : false;
  const selectedNote = selectedKey ? notes[selectedKey] ?? "" : "";

  const selectSurah = (surahNumber: number, targetAyah = 1) => {
    // Manual navigation cancels any pending auto-play intent; only a natural
    // playback end (handleAudioEnded) re-arms it immediately before moving.
    autoAdvanceRef.current = false;
    setActive(surahNumber);
    setAyah(targetAyah);
    setShowNote(false);
  };

  const stepAyah = (delta: -1 | 1) => {
    if (!selectedVerse || !currentChapter) return;
    const next = selectedVerse.ayah + delta;
    if (next >= 1 && next <= currentChapter.ayahCount) {
      setAyah(next);
    } else {
      const neighbor = chapters.find((chapter) => chapter.number === active + delta);
      if (neighbor) selectSurah(neighbor.number, delta === 1 ? 1 : neighbor.ayahCount);
    }
  };

  const searchVerses = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const term = verseQuery.trim();
    if (term.length < 2) return;
    const request = ++searchRequest.current;
    setSearchState("loading");
    try {
      const hits = await searchVerifiedQuran(term, 20);
      if (request !== searchRequest.current) return;
      setSearchResults(hits);
      setSearchState("ready");
    } catch {
      if (request === searchRequest.current) setSearchState("error");
    }
  };

  useEffect(() => {
    const term = initialQuranSearchQuery();
    if (term.length < 2) return;
    const request = ++searchRequest.current;
    let cancelled = false;
    setSearchState("loading");
    searchVerifiedQuran(term, 20)
      .then((hits) => {
        if (cancelled || request !== searchRequest.current) return;
        setSearchResults(hits);
        setSearchState("ready");
      })
      .catch(() => {
        if (!cancelled && request === searchRequest.current) setSearchState("error");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggleBookmark = () => {
    if (!selectedKey) return;
    const next = selectedBookmarked
      ? bookmarks.filter((key) => key !== selectedKey)
      : [...bookmarks, selectedKey];
    setBookmarks(next);
    safeWriteJson(BOOKMARK_KEY, next);
  };

  const saveNote = (value: string) => {
    if (!selectedKey) return;
    const next = { ...notes, [selectedKey]: value };
    if (!value.trim()) delete next[selectedKey];
    setNotes(next);
    safeWriteJson(NOTE_KEY, next);
  };

  const copySelectedVerse = async () => {
    if (!selectedVerse) return;
    const payload = `${selectedVerse.arabic}\n[سورة ${currentChapter?.arabicName ?? ""} — الآية ${selectedVerse.ayah}]`;
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const shareSelectedVerse = async () => {
    if (!selectedVerse) return;
    const text = `${selectedVerse.arabic}\nسورة ${currentChapter?.arabicName ?? ""} — الآية ${selectedVerse.ayah}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "القرآن الكريم", text });
        return;
      } catch {
        return;
      }
    }
    await copySelectedVerse();
  };

  const moveSurah = (delta: number) => {
    const next = Math.min(114, Math.max(1, active + delta));
    selectSurah(next, 1);
  };

  const sanctuaryScene = useMemo(() => getInteriorScene("quran-sanctuary"), []);
  const sanctuaryAvailable = !!sanctuaryScene && !sanctuaryFailed;
  const showSanctuary = !studioOpen && sanctuaryOpen && sanctuaryAvailable;

  const leaveStudioForReader = (study: boolean) => {
    setStudioOpen(false);
    setFocus(!study);
    setReadingMode(study ? "study" : "mushaf");
    window.requestAnimationFrame(() => document.getElementById("quran-reader")?.scrollIntoView({ block: "start" }));
  };

  const noteCount = Object.keys(notes).length;
  const effectiveTab: QuranSection = readingMode === "study" ? "tafsir" : activeTab;
  // On narrow screens the section rail scrolls horizontally: keep the active
  // section in view when it changes from outside the rail.
  useEffect(() => {
    const rail = modeTabsRef.current;
    if (!rail || rail.scrollWidth <= rail.clientWidth + 4) return;
    rail.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.scrollIntoView({
      block: "nearest",
      inline: "center",
    });
  }, [effectiveTab]);
  const sectionTabs: { id: QuranSection; label: string; icon: LucideIcon; disabled?: boolean }[] = [
    { id: "listen", label: "تلاوة واستماع", icon: Headphones },
    { id: "tafsir", label: "التفسير", icon: BookMarked },
    { id: "tadabbur", label: "التدبر", icon: StickyNote },
    { id: "memorize", label: "الحفظ والمراجعة", icon: Bookmark },
    { id: "recitations", label: "القراءات", icon: ListMusic },
    { id: "ijaz", label: "إعجاز القرآن", icon: Sparkles, disabled: true },
    { id: "study", label: "أدوات الدراسة", icon: Boxes },
  ];
  const selectSection = (next: QuranSection) => {
    setActiveTab(next);
    setReadingMode(next === "tafsir" ? "study" : "mushaf");
    setShowNote(next === "tadabbur");
  };
  const jumpTo = (target: string) => {
    document.getElementById(target)?.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  return (
    <div className={`${styles.page} ${focus ? styles.focus : ""}`}>
      {studioOpen ? (
        <QuranCinematicStudio
          verse={loading || loadError ? null : selectedVerse?.arabic ?? null}
          passage={loading ? "جارٍ فتح النص المحلي…" : loadError ?? (currentChapter ? `سورة ${currentChapter.arabicName} · الآية ${selectedVerse?.ayah ?? ayah}` : "المصحف المحلي")}
          audioTime={audioTime}
          audioDuration={audioDuration}
          audioPlaying={audioPlaying}
          onClose={() => {
            setStudioOpen(false);
            window.requestAnimationFrame(() => document.getElementById("quran-studio-enter")?.focus());
          }}
          onAccessibleReading={() => leaveStudioForReader(false)}
        >
          <label>السورة
            <select aria-label="سورة الاستوديو" value={active} onChange={(event) => selectSurah(Number(event.target.value))}>
              {chapters.map((chapter) => <option key={chapter.number} value={chapter.number}>{chapter.arabicName}</option>)}
            </select>
          </label>
          <label>الآية
            <select aria-label="آية الاستوديو" value={ayah} disabled={loading || !verses.length} onChange={(event) => { setAyah(Number(event.target.value)); setShowNote(false); }}>
              {verses.map((entry) => <option key={entry.ayah} value={entry.ayah}>{entry.ayah}</option>)}
            </select>
          </label>
          <button type="button" disabled={active === 1 && ayah === 1} onClick={() => stepAyah(-1)}>الآية السابقة</button>
          <button type="button" disabled={active === 114 && ayah === currentChapter?.ayahCount} onClick={() => stepAyah(1)}>الآية التالية</button>
          {recitationState.state === "ready" && selectedReciter ? (
            <label>القارئ
              <select aria-label="قارئ الاستوديو" value={selectedReciterKey ?? ""} onChange={(event) => chooseReciter(event.target.value)}>
                {recitationState.payload.reciters.map((reciter) => <option key={`${reciter.id}:${reciter.moshafId}`} value={`${reciter.id}:${reciter.moshafId}`}>{reciter.name} · {reciter.reading}</option>)}
              </select>
            </label>
          ) : (
            <small role={recitationState.state === "error" ? "alert" : "status"}>
              {recitationState.state === "error" ? recitationState.message : recitationState.state === "ready" ? "لا تتوفر تلاوة لهذه السورة في استجابة المزوّد." : "جارٍ التحقق من التلاوات المتاحة…"}
            </small>
          )}
          <button type="button" disabled={!selectedReciter} onClick={() => void toggleAudio()}>
            {audioPlaying ? <Pause size={17} aria-hidden="true" /> : <Play size={17} aria-hidden="true" />}
            {audioPlaying ? "إيقاف التلاوة مؤقتًا" : "تشغيل التلاوة"}
          </button>
          <label><Volume2 size={16} aria-hidden="true" />
            <input type="range" aria-label="مستوى صوت تلاوة الاستوديو" min={0} max={1} step={.05} value={audioVolume} onChange={(event) => setAudioVolume(Number(event.target.value))} />
          </label>
          {audioStreamError ? <small role="alert">{audioStreamError}</small> : null}
          <button type="button" onClick={() => leaveStudioForReader(true)}>الترجمة والتفسير</button>
          <Link href="/tafsir">رواق التفسير</Link>
          <small>مؤثرات الصوت غير مفعّلة لبث المزوّد.</small>
        </QuranCinematicStudio>
      ) : showSanctuary && sanctuaryScene ? (
        <Suspense fallback={<div className={styles.sanctuaryLoading} role="status">جارٍ تهيئة رواق القراءة ثلاثي الأبعاد…</div>}>
          <Sanctuary3D
            scene={sanctuaryScene}
            lampOn={lamp}
            onExit={() => setSanctuaryOpen(false)}
            onUnavailable={() => {
              setSanctuaryFailed(true);
              setSanctuaryOpen(false);
            }}
            overlay={
              <div className={styles.sanctuaryCard} data-visual="quran-sanctuary-reading">
                <div className={styles.sanctuaryCardHead}>
                  <strong>
                    {currentChapter ? `سورة ${currentChapter.arabicName}` : "القرآن الكريم"}
                    {selectedVerse ? ` · الآية ${selectedVerse.ayah}` : ""}
                  </strong>
                  <span>نص Tanzil الموثق — يُقرأ هنا حرفيًا</span>
                </div>
                <p className={styles.sanctuaryVerse} dir="rtl" lang="ar">
                  {loading
                    ? "جارٍ فتح السورة…"
                    : loadError ?? selectedVerse?.arabic ?? "اختر آية من الفهرس."}
                </p>
                <div className={styles.sanctuaryCardTools}>
                  <button type="button" onClick={() => stepAyah(-1)} disabled={active === 1 && (selectedVerse?.ayah ?? 1) === 1}>
                    <ChevronRight size={13} aria-hidden /> الآية السابقة
                  </button>
                  <button type="button" onClick={() => stepAyah(1)} disabled={active === 114 && selectedVerse?.ayah === currentChapter?.ayahCount}>
                    الآية التالية <ChevronLeft size={13} aria-hidden />
                  </button>
                  <button type="button" onClick={copySelectedVerse}>
                    <Copy size={13} aria-hidden /> {copied ? "تم النسخ" : "نسخ"}
                  </button>
                  <button
                    type="button"
                    className={selectedBookmarked ? styles.sanctuaryToolOn : ""}
                    onClick={toggleBookmark}
                  >
                    {selectedBookmarked ? <BookmarkCheck size={13} aria-hidden /> : <Bookmark size={13} aria-hidden />}
                    {selectedBookmarked ? "محفوظة" : "حفظ"}
                  </button>
                  <button type="button" onClick={() => setSanctuaryOpen(false)}>
                    القراءة الكاملة والفهرس
                  </button>
                </div>
              </div>
            }
          />
        </Suspense>
      ) : focus ? null : (
        <div className={chamber.quran}>
          <div className={styles.heroBand}>
            <PageHero
              title="القرآن الكريم"
              subtitle="Qur’an Knowledge Chamber"
              desc="النص العربي من نسخة Tanzil Uthmani-min 1.1 المحفوظة حرفيًا دون تعديل."
              image={worldPlateForWing("quran").plate}
              wing="quran"
              centered
            >
              <img className={`${chamber.mushaf} ${styles.heroMushaf}`} src="/visual-golden/art/quran-reference-mushaf.webp" alt="" />
            </PageHero>
          </div>
        </div>
      )}

      {!studioOpen ? (
        <div className={styles.focusDock}>
          <FocusBar
            focus={focus}
            onFocus={() => setFocus((value) => !value)}
            extra={{
              label: lamp ? "إطفاء المصباح" : "إضاءة المصباح",
              on: lamp,
              onClick: () => setLamp((value) => !value),
            }}
          />
        </div>
      ) : null}

      {!studioOpen && !showSanctuary && !focus ? (
        <nav ref={modeTabsRef} className={styles.modeTabs} aria-label="أقسام القرآن">
          {sectionTabs.map(({ id, label, icon: Icon, disabled }) => (
            <button
              key={id}
              type="button"
              className={`${styles.modeTab} ${effectiveTab === id ? styles.modeTabOn : ""}`}
              aria-pressed={effectiveTab === id}
              disabled={disabled}
              title={disabled ? "لم يُربط هذا المحور بعد بمصدر معتمد داخل المنصة." : undefined}
              onClick={() => selectSection(id)}
            >
              <Icon size={15} aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      ) : null}

      {/* The full reading surface stays mounted (audio playback continuity)
          while the sanctuary is open; it is only visually hidden. */}
      <div className={showSanctuary ? styles.sanctuaryHidden : undefined} hidden={studioOpen}>
        <div className={styles.workspace}>
          {focus ? null : (
            <aside className={styles.leftRail} aria-label="ملاحظاتي وعلاماتي وقائمة الاستماع">
              <section className={styles.railPanel} aria-label="ملاحظاتي وعلاماتي">
                <div className={styles.panelHead}>
                  <h3>ملاحظاتي وعلاماتي</h3>
                  <span className={styles.panelCount}>{bookmarks.length} علامة · {noteCount} ملاحظة</span>
                </div>
                <div className={styles.selectedVerseMeta}>
                  <strong>{currentChapter ? `سورة ${currentChapter.arabicName}` : "—"}</strong>
                  <span>الآية {selectedVerse?.ayah ?? "—"} من {currentChapter?.ayahCount ?? "—"}</span>
                </div>
                <div className={styles.miniTools}>
                  <button type="button" onClick={copySelectedVerse} title="نسخ الآية">
                    <Copy size={14} aria-hidden /> {copied ? "تم النسخ" : "نسخ"}
                  </button>
                  <button type="button" onClick={shareSelectedVerse} title="مشاركة الآية">
                    <Share2 size={14} aria-hidden /> مشاركة
                  </button>
                  <button
                    type="button"
                    className={selectedBookmarked ? styles.miniToolOn : ""}
                    onClick={toggleBookmark}
                    title={selectedBookmarked ? "إزالة العلامة" : "حفظ الآية"}
                  >
                    {selectedBookmarked ? <BookmarkCheck size={14} aria-hidden /> : <Bookmark size={14} aria-hidden />}
                    {selectedBookmarked ? "محفوظة" : "حفظ"}
                  </button>
                  <button
                    type="button"
                    className={showNote ? styles.miniToolOn : ""}
                    onClick={() => {
                      setShowNote((value) => !value);
                      setActiveTab("tadabbur");
                      setReadingMode("mushaf");
                    }}
                    title="ملاحظة شخصية"
                  >
                    <StickyNote size={14} aria-hidden /> ملاحظة
                  </button>
                </div>
                <div className={styles.readingControls} aria-label="ضبط عرض القرآن">
                  <span>الخط {Math.round(fontScale * 100)}%</span>
                  <button type="button" onClick={() => setFontScale((value) => Math.max(0.9, Number((value - 0.05).toFixed(2))))} aria-label="تصغير خط القرآن">−</button>
                  <button type="button" onClick={() => setFontScale((value) => Math.min(1.35, Number((value + 0.05).toFixed(2))))} aria-label="تكبير خط القرآن">＋</button>
                  <button type="button" onClick={() => setLineHeight((value) => Math.max(1.8, Number((value - 0.1).toFixed(2))))} aria-label="تقليل تباعد السطور">تضييق</button>
                  <button type="button" onClick={() => setLineHeight((value) => Math.min(2.8, Number((value + 0.1).toFixed(2))))} aria-label="زيادة تباعد السطور">توسيع</button>
                </div>
                <div className={styles.marksList}>
                  <span className={styles.railLabel}>العلامات المحفوظة</span>
                  {bookmarkedEntries.length === 0 ? (
                    <p className={styles.emptyState}>لا توجد علامات محفوظة بعد. اختر آية ثم اضغط «حفظ».</p>
                  ) : (
                    <ul>
                      {bookmarkedEntries.slice(0, 6).map((entry) => (
                        <li key={entry.key}>
                          <button type="button" className={styles.markItem} onClick={() => selectSurah(entry.surahNumber, entry.ayahNumber)}>
                            <BookmarkCheck size={13} aria-hidden />
                            <span>سورة {entry.chapter.arabicName} · الآية {entry.ayahNumber}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>

              <section id="quran-listening-panel" className={styles.railPanel} aria-label="قائمة الاستماع">
                <div className={styles.panelHead}>
                  <h3>قائمة الاستماع</h3>
                  <span className={styles.panelCount}>{audioRepeat ? "تكرار السورة" : "بترتيب المصحف"}</span>
                </div>
                <p className={styles.queueNow}>
                  {selectedReciter ? `${selectedReciter.name} · ${selectedReciter.reading}` : "جارٍ التحقق من القارئ المتاح…"}
                </p>
                <div className={`${styles.queuePanel} ${queueOpen ? styles.queueOpen : ""}`} data-visual="quran-queue">
                  <p>
                    قائمة الاستماع بترتيب المصحف — عند انتهاء السورة تُتلى التالية تلقائيًا بنفس القارئ إن كان متاحًا لها،
                    ما لم يكن التكرار مفعّلًا. لا تشغيل تلقائي عند التصفح اليدوي.
                  </p>
                  <ol>
                    {Array.from({ length: Math.min(queueOpen ? 5 : 3, 114 - active) }, (_, index) => active + index + 1).map((surahNumber) => {
                      const chapter = chapters.find((item) => item.number === surahNumber);
                      return (
                        <li key={surahNumber}>
                          <button type="button" onClick={() => selectSurah(surahNumber)}>
                            <strong>{surahNumber}. {chapter?.arabicName ?? `سورة ${surahNumber}`}</strong>
                            <span>{chapter ? `${chapter.ayahCount} آية` : ""}</span>
                          </button>
                        </li>
                      );
                    })}
                    {active >= 114 ? <li className={styles.queueEnd}>نهاية المصحف — يتوقف الاستماع بعد الناس.</li> : null}
                  </ol>
                </div>
              </section>

              <section className={styles.railPanel} aria-label="أدوات مساعدة">
                <div className={styles.panelHead}>
                  <h3>أدوات مساعدة</h3>
                  <Boxes size={16} aria-hidden />
                </div>
                <div className={styles.helpGrid}>
                  <button type="button" className={styles.helpAction} onClick={() => jumpTo("quran-reader")}>
                    <BookMarked size={16} aria-hidden /><span>اقرأ وتدبر</span>
                  </button>
                  <button type="button" className={styles.helpAction} onClick={() => jumpTo("quran-surah-nav")}>
                    <Search size={16} aria-hidden /><span>اختر سورة</span>
                  </button>
                  <button type="button" className={styles.helpAction} onClick={() => jumpTo("quran-listening")}>
                    <Headphones size={16} aria-hidden /><span>استمع للتلاوة</span>
                  </button>
                  <Link className={styles.helpAction} href="/tafsir">
                    <BookMarked size={16} aria-hidden /><span>التفسير</span>
                  </Link>
                  <Link className={styles.helpAction} href="/sources">
                    <Search size={16} aria-hidden /><span>المصادر</span>
                  </Link>
                  <Link className={styles.helpAction} href="/quran-audio">
                    <Headphones size={16} aria-hidden /><span>مكتبة التلاوات</span>
                  </Link>
                </div>
                <div className={styles.railButtons}>
                  <button type="button" id="quran-studio-enter" className={styles.railButton} onClick={() => setStudioOpen(true)}>
                    <Headphones size={15} aria-hidden /> استوديو التلاوة
                  </button>
                  {sanctuaryAvailable ? (
                    <button
                      type="button"
                      className={styles.railButton}
                      data-visual="quran-sanctuary-enter"
                      onClick={() => setSanctuaryOpen(true)}
                    >
                      <Boxes size={15} aria-hidden /> رواق ثلاثي الأبعاد
                    </button>
                  ) : null}
                </div>
              </section>
            </aside>
          )}

          <section id="quran-reader" className={styles.reader} aria-label="مصحف القراءة">
            <div className={styles.sheetHead}>
              <button
                type="button"
                className={styles.sheetNavButton}
                onClick={() => moveSurah(-1)}
                disabled={active === 1}
                aria-label="السورة السابقة"
              >
                <ChevronRight size={18} aria-hidden="true" />
              </button>
              <div className={styles.sheetTitle}>
                <span className={styles.sheetPlace}>
                  {currentChapter ? (currentChapter.revelationType === "meccan" ? "مكية" : "مدنية") : "—"}
                </span>
                <h2>{currentChapter ? `سورة ${currentChapter.arabicName}` : "القرآن الكريم"}</h2>
                <span className={styles.sheetCount}>
                  {currentChapter ? `${currentChapter.ayahCount} آية` : "—"}
                </span>
              </div>
              <button
                type="button"
                className={styles.sheetNavButton}
                onClick={() => moveSurah(1)}
                disabled={active === 114}
                aria-label="السورة التالية"
              >
                <ChevronLeft size={18} aria-hidden="true" />
              </button>
            </div>

            <div className={styles.readerBar}>
              <div className={styles.readingModes} role="tablist" aria-label="وضع القراءة">
                <button
                  type="button"
                  role="tab"
                  aria-selected={readingMode === "mushaf"}
                  className={readingMode === "mushaf" ? styles.modeOn : ""}
                  onClick={() => { setReadingMode("mushaf"); if (activeTab === "tafsir") setActiveTab("listen"); }}
                >
                  مصحف
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={readingMode === "study"}
                  className={readingMode === "study" ? styles.modeOn : ""}
                  onClick={() => { setReadingMode("study"); setActiveTab("tafsir"); }}
                >
                  دراسة
                </button>
              </div>
              <span className={styles.readerHint}>
                {loading ? "جارٍ فتح النص المحلي…" : loadError ?? `الآية ${selectedVerse?.ayah ?? ayah} من ${currentChapter?.ayahCount ?? "—"}`}
              </span>
              <a className={styles.catalogJump} href="#quran-surah-nav">فهرس السور ↓</a>
            </div>

            {currentChapter ? (
              <div data-visual="quran-sheet" className={styles.sheetWrapper} aria-label="المصحف المفتوح">
                <QuranMushafBook
                  verses={verses}
                  chapterName={currentChapter.arabicName}
                  chapterNumber={active}
                  selectedAyah={ayah}
                  onSelectAyah={(nextAyah) => setAyah(nextAyah)}
                  canPreviousChapter={active > 1}
                  canNextChapter={active < 114}
                  onPreviousChapter={() => moveSurah(-1)}
                  onNextChapter={() => moveSurah(1)}
                  fontScale={fontScale}
                  lineHeight={lineHeight}
                />
              </div>
            ) : (
              <p className={styles.loadingState}>
                جارٍ تحميل فهرس السور…
              </p>
            )}

            <div className={styles.auxArea}>
              <section id="quran-listening" className={styles.player} data-visual="quran-player" aria-label="الاستماع للتلاوة">
                <audio
                  ref={audioRef}
                  src={selectedReciter?.streamUrl}
                  // No media request until the listener presses play: a
                  // `metadata` preload made Chromium cancel its own partial
                  // fetch (net::ERR_ABORTED) on long surahs. Playback itself
                  // still proves the duration through onLoadedMetadata.
                  preload="none"
                  loop={audioRepeat}
                  onPlay={() => { setAudioPlaying(true); setAudioStreamError(null); }}
                  onPause={() => setAudioPlaying(false)}
                  onEnded={handleAudioEnded}
                  onError={handleAudioStreamError}
                  onTimeUpdate={() => setAudioTime(audioRef.current?.currentTime ?? 0)}
                  onLoadedMetadata={() => {
                    const duration = audioRef.current?.duration ?? 0;
                    setAudioDuration(Number.isFinite(duration) ? duration : 0);
                  }}
                />
                <div className={styles.playerMain}>
                  <button
                    type="button"
                    className={styles.audioPlay}
                    data-playing={audioPlaying ? "true" : "false"}
                    onClick={() => void toggleAudio()}
                    disabled={!selectedReciter}
                    aria-label={audioPlaying ? "إيقاف التلاوة مؤقتًا" : "تشغيل التلاوة"}
                  >
                    {audioPlaying ? <Pause size={17} /> : <Play size={17} />}
                  </button>
                  <img className={styles.playerArt} src={art.kaaba} alt="" />
                  <div className={styles.playerCopy}>
                    <strong>تلاوة سورة {currentChapter?.arabicName ?? "القرآن"}</strong>
                    <div className={styles.playerMeta}>
                      {recitationState.state === "loading" ? (
                        <span className={styles.playerStatus}>جارٍ تحميل القراء المتاحين من MP3Quran…</span>
                      ) : recitationState.state === "error" ? (
                        <span className={styles.playerError} role="alert">{recitationState.message}</span>
                      ) : selectedReciter ? (
                        <>
                          <select
                            className={styles.reciterSelect}
                            value={selectedReciterKey ?? ""}
                            onChange={(event) => chooseReciter(event.target.value)}
                            aria-label="اختيار قارئ السورة"
                          >
                            {recitationState.state === "ready" ? recitationState.payload.reciters.map((item) => (
                              <option key={`${item.id}:${item.moshafId}`} value={`${item.id}:${item.moshafId}`}>
                                {item.name} · {item.reading}
                              </option>
                            )) : null}
                          </select>
                          <span className={styles.liveBadge}>بث مباشر داخل المنصة · MP3Quran.net</span>
                          {audioStreamError ? <span className={styles.playerError} role="alert">{audioStreamError}</span> : null}
                        </>
                      ) : (
                        <span className={styles.playerStatus}>لا توجد تلاوة متاحة لهذه السورة في استجابة المزوّد الآن.</span>
                      )}
                    </div>
                  </div>
                  <div className={styles.inlineAudioControls}>
                    <button
                      type="button"
                      className={styles.audioToggle}
                      onClick={() => moveSurah(-1)}
                      disabled={active === 1}
                      aria-label="السورة السابقة في قائمة الاستماع"
                    >
                      <ChevronRight size={15} />
                    </button>
                    <button
                      type="button"
                      className={styles.audioToggle}
                      onClick={() => moveSurah(1)}
                      disabled={active === 114}
                      aria-label="السورة التالية في قائمة الاستماع"
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <button
                      type="button"
                      className={`${styles.audioToggle} ${audioRepeat ? styles.audioToggleOn : ""}`}
                      data-visual="quran-repeat"
                      aria-pressed={audioRepeat}
                      onClick={() => setAudioRepeat((value) => !value)}
                      aria-label={audioRepeat ? "إلغاء تكرار السورة" : "تكرار السورة الحالية"}
                      title={audioRepeat ? "تكرار السورة الحالية مفعّل" : "تكرار السورة الحالية"}
                    >
                      <Repeat size={15} />
                    </button>
                    <button
                      type="button"
                      className={`${styles.audioToggle} ${queueOpen ? styles.audioToggleOn : ""}`}
                      data-visual="quran-queue-toggle"
                      aria-expanded={queueOpen}
                      onClick={() => { setQueueOpen((value) => !value); jumpTo("quran-listening-panel"); }}
                      aria-label="قائمة الاستماع — السور التالية بترتيب المصحف"
                      title="قائمة الاستماع"
                    >
                      <ListMusic size={15} />
                    </button>
                    <label className={styles.inlineVolume}>
                      <Volume2 size={14} aria-hidden="true" />
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={audioVolume}
                        onChange={(event) => setAudioVolume(Number(event.target.value))}
                        aria-label="مستوى صوت التلاوة"
                      />
                    </label>
                    <label className={styles.rateControl}>
                      <select
                        value={audioRate}
                        onChange={(event) => setAudioRate(Number(event.target.value))}
                        aria-label="سرعة التلاوة"
                      >
                        <option value={0.75}>0.75×</option>
                        <option value={1}>1.0×</option>
                        <option value={1.25}>1.25×</option>
                        <option value={1.5}>1.5×</option>
                      </select>
                    </label>
                    <Link href="/audio" className={styles.audioLink}>
                      <Headphones size={15} />
                      كل القراء
                    </Link>
                  </div>
                </div>
                <div className={styles.seekRow}>
                  <span className={styles.seekTime} data-visual="quran-audio-time">{formatAudioTime(audioTime)}</span>
                  <input
                    type="range"
                    className={styles.seekBar}
                    data-visual="quran-seek"
                    min={0}
                    max={audioDuration > 0 ? audioDuration : 0}
                    step={1}
                    value={audioDuration > 0 ? Math.min(audioTime, audioDuration) : 0}
                    disabled={!selectedReciter || audioDuration <= 0}
                    onChange={(event) => seekAudio(Number(event.target.value))}
                    aria-label="موضع التلاوة داخل السورة"
                    aria-valuetext={`${formatAudioTime(audioTime)} من ${formatAudioTime(audioDuration)}`}
                  />
                  <span className={styles.seekTime}>{audioDuration > 0 ? formatAudioTime(audioDuration) : "—:—"}</span>
                </div>
              </section>

              <div hidden={effectiveTab !== "listen"} className={styles.listenStack}>
                <div className={styles.reciterStrip} aria-label="اختيار القارئ">
                  <div className={styles.reciterStripHead}>
                    <span>اختيار القارئ</span>
                    <small>
                      {recitationState.state === "ready"
                        ? `${recitationState.payload.reciters.length} قارئًا متاحًا لهذه السورة`
                        : recitationState.state === "error"
                          ? recitationState.message
                          : "جارٍ التحقق من القراء…"}
                    </small>
                  </div>
                  <div className={styles.reciterScroll}>
                    {recitationState.state === "ready" ? recitationState.payload.reciters.map((item) => {
                      const key = `${item.id}:${item.moshafId}`;
                      const on = (selectedReciterKey ?? (selectedReciter ? `${selectedReciter.id}:${selectedReciter.moshafId}` : "")) === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          className={`${styles.reciterChip} ${on ? styles.reciterChipOn : ""}`}
                          aria-pressed={on}
                          onClick={() => chooseReciter(key)}
                        >
                          <span className={styles.reciterBadge} aria-hidden="true">{item.name.trim().slice(0, 1)}</span>
                          <strong>{item.name}</strong>
                          <small>{item.reading}</small>
                        </button>
                      );
                    }) : (
                      <p className={styles.emptyState}>
                        {recitationState.state === "error" ? recitationState.message : "جارٍ تحميل القراء المتاحين من MP3Quran…"}
                      </p>
                    )}
                  </div>
                </div>

                <div className={styles.tafsirMini}>
                  <div className={styles.tafsirMiniHead}>
                    <strong>التفسير الميسر</strong>
                    <label>
                      <select
                        aria-label="اختيار مصدر عرض التفسير"
                        value={tafsirLayer}
                        onChange={(event) => setTafsirLayer(event.target.value as TafsirLayer)}
                      >
                        <option value="tafsir">التفسير الميسر · QuranEnc</option>
                        <option value="translation">ترجمة المعنى · AlQuran Cloud</option>
                        <option value="enc">ترجمة QuranEnc</option>
                      </select>
                    </label>
                  </div>
                  <div className={styles.tafsirMiniBody}>
                    {tafsirLayer === "tafsir" ? (
                      tafsirState.state === "ready" ? (
                        selectedTafsir ? <p>{selectedTafsir.text}</p> : <p>التفسير غير متاح من المصدر لهذا الموضع حاليًا.</p>
                      ) : tafsirState.state === "loading" ? (
                        <p>جارٍ تحميل التفسير الميسر من المصدر…</p>
                      ) : tafsirState.state === "error" ? (
                        <p>{tafsirState.message}</p>
                      ) : (
                        <p>اختر آية لعرض التفسير.</p>
                      )
                    ) : tafsirLayer === "translation" ? (
                      translationState.state === "ready" && selectedTranslation ? (
                        <p dir={translationState.payload.direction} lang={translationState.payload.language}>
                          {selectedTranslation}
                        </p>
                      ) : translationState.state === "loading" ? (
                        <p>جارٍ تحميل ترجمة المعنى…</p>
                      ) : translationState.state === "error" ? (
                        <p>{translationState.message}</p>
                      ) : (
                        <p>الترجمة غير متاحة من المزوّد لهذا الموضع حاليًا.</p>
                      )
                    ) : selectedEncVerse ? (
                      <p dir={selectedEncEdition.direction} lang={selectedEncEdition.language}>{selectedEncVerse.translation}</p>
                    ) : quranEncState.state === "loading" ? (
                      <p>جارٍ تحميل ترجمة المعاني…</p>
                    ) : quranEncState.state === "error" ? (
                      <p>{quranEncState.message}</p>
                    ) : (
                      <p>لا تتوفر ترجمة QuranEnc لهذه الآية الآن.</p>
                    )}
                  </div>
                  <a className={styles.tafsirMiniLink} href="#quran-tafsir-panel" onClick={(event) => { event.preventDefault(); setActiveTab("tafsir"); setReadingMode("study"); }}>
                    التفسير الكامل والترجمة ←
                  </a>
                </div>
              </div>

              <div hidden={effectiveTab !== "tafsir"} className={styles.auxBody} data-visual="quran-tafsir-panel" id="quran-tafsir-panel">
                <div className={styles.auxHead}>
                  <h3>التفسير وترجمة المعنى</h3>
                  <label className={styles.sourcePicker}>
                    <span>المصدر</span>
                    <select
                      aria-label="اختيار مصدر عرض التفسير"
                      value={tafsirLayer}
                      onChange={(event) => setTafsirLayer(event.target.value as TafsirLayer)}
                    >
                      <option value="tafsir">التفسير الميسر · QuranEnc</option>
                      <option value="translation">ترجمة المعنى · AlQuran Cloud</option>
                      <option value="enc">ترجمة QuranEnc</option>
                    </select>
                  </label>
                </div>
                <div className={styles.tafsirBox}>
                  {tafsirLayer === "tafsir" ? (
                    tafsirState.state === "loading" ? (
                      <p>جارٍ تحميل التفسير الميسر…</p>
                    ) : tafsirState.state === "error" ? (
                      <p>{tafsirState.message}</p>
                    ) : selectedTafsir && tafsirState.state === "ready" ? (
                      <>
                        <p><strong>التفسير الميسر:</strong> {selectedTafsir.text}</p>
                        {selectedTafsir.footnotes ? <p><strong>هامش المصدر:</strong> {selectedTafsir.footnotes}</p> : null}
                        <small>{tafsirState.payload.attribution}{tafsirState.payload.lastUpdate ? ` · آخر تحديث ${tafsirState.payload.lastUpdate}` : ""}</small>
                      </>
                    ) : (
                      <p>التفسير غير متاح من المصدر لهذا الموضع حاليًا.</p>
                    )
                  ) : tafsirLayer === "translation" ? (
                    translationState.state === "ready" && selectedTranslation ? (
                      <>
                        <p dir={translationState.payload.direction} lang={translationState.payload.language}>
                          <strong>الترجمة:</strong> {selectedTranslation}
                        </p>
                        <small>{translationState.payload.attribution} · {translationState.payload.edition}</small>
                      </>
                    ) : translationState.state === "loading" ? (
                      <p>جارٍ تحميل ترجمة السورة…</p>
                    ) : translationState.state === "error" ? (
                      <p>{translationState.message}</p>
                    ) : (
                      <p>الترجمة غير متاحة من المزوّد لهذا الموضع حاليًا.</p>
                    )
                  ) : selectedEncVerse ? (
                    <div dir={selectedEncEdition.direction} lang={selectedEncEdition.language}>
                      <strong>{selectedEncEdition.label}</strong>
                      <p>{selectedEncVerse.translation}</p>
                      <small>QuranEnc.com · V{selectedEncEdition.version}</small>
                    </div>
                  ) : quranEncState.state === "loading" ? (
                    <p>جارٍ تحميل ترجمة المعاني…</p>
                  ) : quranEncState.state === "error" ? (
                    <p>{quranEncState.message}</p>
                  ) : (
                    <p>لا تتوفر ترجمة QuranEnc لهذه الآية الآن.</p>
                  )}
                </div>
                <Link className={styles.auxLink} href="/tafsir">فتح مساحة التفسير والتدبر</Link>
              </div>

              <div hidden={effectiveTab !== "tadabbur"} className={styles.auxBody}>
                <div className={styles.auxHead}>
                  <h3>الآية المحددة</h3>
                  <span className={styles.panelCount}>تدبر · {currentChapter ? `${currentChapter.arabicName} · ${selectedVerse?.ayah ?? "—"}` : "—"}</span>
                </div>
                <p className={styles.memoVerse} dir="rtl" lang="ar">
                  {selectedVerse?.arabic ?? "جارٍ فتح النص المحلي…"}
                </p>
                <label className={styles.noteField} htmlFor="quran-personal-note">ملاحظة شخصية على الآية</label>
                <textarea
                  id="quran-personal-note"
                  value={selectedNote}
                  onChange={(event) => saveNote(event.target.value)}
                  placeholder="اكتب ملاحظتك هنا…"
                />
                <small className={styles.honestNote}>
                  هذه ملاحظة شخصية محلية وليست تفسيرًا أو مادة مصدرية.
                </small>
                {tafsirState.state === "ready" && selectedTafsir ? (
                  <blockquote className={styles.tadabburTafsir}>
                    <strong>من التفسير الميسر · QuranEnc</strong>
                    <p>{selectedTafsir.text}</p>
                  </blockquote>
                ) : (
                  <p className={styles.honestNote}>
                    {tafsirState.state === "loading" ? "جارٍ تحميل التفسير الميسر…" : tafsirState.state === "error" ? tafsirState.message : "التفسير غير متاح من المصدر لهذا الموضع حاليًا."}
                  </p>
                )}
              </div>

              <div hidden={effectiveTab !== "memorize"} className={styles.auxBody}>
                <div className={styles.auxHead}>
                  <h3>الحفظ والمراجعة</h3>
                  <span className={styles.panelCount}>الآية {selectedVerse?.ayah ?? "—"} من {currentChapter?.ayahCount ?? "—"}</span>
                </div>
                <p className={styles.memoVerse} dir="rtl" lang="ar">
                  {selectedVerse?.arabic ?? "جارٍ فتح النص المحلي…"}
                </p>
                <div className={styles.memoActions}>
                  <button type="button" onClick={() => stepAyah(-1)} disabled={active === 1 && (selectedVerse?.ayah ?? 1) === 1}>الآية السابقة</button>
                  <button type="button" onClick={() => stepAyah(1)} disabled={active === 114 && selectedVerse?.ayah === currentChapter?.ayahCount}>الآية التالية</button>
                  <button type="button" className={selectedBookmarked ? styles.miniToolOn : ""} onClick={toggleBookmark}>
                    {selectedBookmarked ? "محفوظة" : "حفظ الآية"}
                  </button>
                  <button type="button" onClick={copySelectedVerse}>{copied ? "تم النسخ" : "نسخ الآية"}</button>
                </div>
                <p className={styles.honestNote}>
                  المراجعة تعتمد على نص المصحف المحلي الموثق وعلاماتك المحفوظة؛ لا توجد جداول مراجعة أو توقيت آلي غير موثق.
                </p>
              </div>

              <div hidden={effectiveTab !== "recitations"} className={styles.auxBody}>
                <div className={styles.auxHead}>
                  <h3>القراءات المتاحة</h3>
                  <span className={styles.panelCount}>MP3Quran.net</span>
                </div>
                {recitationState.state === "ready" ? (
                  <div className={styles.reciterGrid}>
                    {recitationState.payload.reciters.map((item) => {
                      const key = `${item.id}:${item.moshafId}`;
                      const on = (selectedReciterKey ?? (selectedReciter ? `${selectedReciter.id}:${selectedReciter.moshafId}` : "")) === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          className={`${styles.reciterCard} ${on ? styles.reciterCardOn : ""}`}
                          aria-pressed={on}
                          onClick={() => chooseReciter(key)}
                        >
                          <span className={styles.reciterBadge} aria-hidden="true">{item.name.trim().slice(0, 1)}</span>
                          <strong>{item.name}</strong>
                          <small>{item.reading}</small>
                          <em>{item.surahTotal} سورة في هذه القراءة</em>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className={styles.honestNote}>
                    {recitationState.state === "error" ? recitationState.message : "جارٍ تحميل القراء المتاحين من MP3Quran…"}
                  </p>
                )}
                <p className={styles.honestNote}>
                  التلاوات تُبث من MP3Quran.net وفق توفّر السورة لدى القارئ؛ لا تُخزَّن نسخ صوتية داخل المنصة.
                </p>
              </div>

              <div hidden={effectiveTab !== "study"} className={styles.auxBody}>
                <div className={styles.auxHead}>
                  <h3>أدوات الدراسة</h3>
                  <span className={styles.panelCount}>ترجمة وتفسير ومصدر</span>
                </div>
                <label className={styles.translationPicker}>
                  <span>ترجمة المعنى</span>
                  <select
                    value={translationLanguage}
                    onChange={(event) => setTranslationLanguage(event.target.value as QuranTranslationLanguage)}
                    aria-label="اختيار ترجمة القرآن"
                  >
                    {translationChoices("/quran").map((choice) => (
                      <option key={choice.language} value={choice.language}>
                        {choice.labelAr}
                      </option>
                    ))}
                  </select>
                  <small>
                    {translationState.state === "ready"
                      ? `${translationState.payload.translator} · ${translationState.payload.source}`
                      : translationState.state === "loading"
                        ? "جارٍ تحميل الترجمة عبر الواجهة الداخلية…"
                        : translationState.state === "error"
                          ? translationState.message
                          : "جارٍ تجهيز الترجمة لهذا الموضع…"}
                  </small>
                </label>
                <label className={styles.translationSelect}>
                  <Languages size={14} aria-hidden="true" />
                  <span>ترجمة QuranEnc</span>
                  <select
                    value={translationKey}
                    onChange={(event) => setTranslationKey(event.target.value as QuranEncTranslationKey)}
                    aria-label="اختيار ترجمة معاني QuranEnc"
                  >
                    {QURANENC_TRANSLATION_EDITIONS.map((edition) => (
                      <option key={edition.key} value={edition.key}>
                        {edition.label}
                      </option>
                    ))}
                  </select>
                </label>

                <div className={styles.tafsirBox}>
                  {selectedTranslation && translationState.state === "ready" ? (
                    <p dir={translationState.payload.direction} lang={translationState.payload.language}>
                      <strong>الترجمة:</strong> {selectedTranslation}
                    </p>
                  ) : translationState.state === "loading" ? (
                    <p>جارٍ تحميل ترجمة السورة…</p>
                  ) : (
                    <p>الترجمة غير متاحة من المزوّد لهذا الموضع حاليًا.</p>
                  )}
                  {translationState.state === "ready" ? (
                    <small>{translationState.payload.attribution} · {translationState.payload.edition}</small>
                  ) : null}
                  {selectedEncVerse ? (
                    <div dir={selectedEncEdition.direction} lang={selectedEncEdition.language}>
                      <strong>{selectedEncEdition.label}</strong>
                      <p>{selectedEncVerse.translation}</p>
                      <small>QuranEnc.com · V{selectedEncEdition.version}</small>
                    </div>
                  ) : (
                    <p>{quranEncState.state === "loading" ? "جارٍ تحميل ترجمة المعاني…" : "لا تتوفر ترجمة QuranEnc لهذه الآية الآن."}</p>
                  )}
                  {tafsirState.state === "loading" ? (
                    <p>جارٍ تحميل التفسير الميسر…</p>
                  ) : tafsirState.state === "error" ? (
                    <p>{tafsirState.message}</p>
                  ) : selectedTafsir && tafsirState.state === "ready" ? (
                    <>
                      <p><strong>التفسير الميسر:</strong> {selectedTafsir.text}</p>
                      {selectedTafsir.footnotes ? <p><strong>هامش المصدر:</strong> {selectedTafsir.footnotes}</p> : null}
                      <small>{tafsirState.payload.attribution}{tafsirState.payload.lastUpdate ? ` · آخر تحديث ${tafsirState.payload.lastUpdate}` : ""}</small>
                    </>
                  ) : (
                    <p>التفسير غير متاح من المصدر لهذا الموضع حاليًا.</p>
                  )}
                  <Link href="/tafsir">فتح مساحة التفسير والتدبر</Link>
                </div>

                <div className={styles.sourceBox}>
                  <div>
                    <ShieldCheck size={16} aria-hidden="true" />
                    <strong>{governance?.source.provider ?? "Tanzil"}</strong>
                  </div>
                  <span>الإصدار: {governance?.source.version ?? "1.1-uthmani-min"}</span>
                  <span>
                    الحالة:{" "}
                    {governance?.source.editorialStatus === "verified"
                      ? "متحقق من سلامة الملف"
                      : governance?.source.editorialStatus ?? "غير متاحة"}
                  </span>
                  <span>
                    الحقوق:{" "}
                    {governance?.rights.decision === "cleared"
                      ? "مسموح بعرض النص العربي الحرفي مع النسبة"
                      : governance?.rights.decision ?? "غير متاحة"}
                  </span>
                  <small>
                    النص العربي يُعرض كما هو من Tanzil دون تعديل. ترجمة وضع الدراسة مستقلة
                    وتأتي عبر AlQuran Cloud، وترجمة QuranEnc طبقة مستقلة بشروط إعادة النشر الخاصة بها؛
                    لا تُدمج الترجمة في النص القرآني ولا تُعامل كتفسير. التفسير الميسر مستقل ويأتي من QuranEnc.com دون
                    تعديل؛ ولا ينشر المصدر رقم إصدار لطبعة التفسير الميسر.
                  </small>
                </div>
              </div>
            </div>
          </section>

          {focus ? null : (
            <aside id="quran-surah-nav" className={styles.surahNav} aria-label="فهرس القرآن">
              <div className={styles.panelHead}>
                <h3>فهرس السور</h3>
                <span className={styles.panelCount}>{chapters.length ? `${chapters.length} سورة` : "—"}</span>
              </div>
              <div className={styles.tabs}>
                <button
                  type="button"
                  className={tab === "surah" ? styles.tabOn : ""}
                  onClick={() => setTab("surah")}
                >
                  السور
                </button>
                <button
                  type="button"
                  className={styles.disabledTab}
                  disabled
                  title="بيانات الأجزاء والصفحات لم تُربط بعد بمصدر معتمد."
                >
                  الأجزاء
                </button>
                <button
                  type="button"
                  className={tab === "marks" ? styles.tabOn : ""}
                  onClick={() => setTab("marks")}
                >
                  العلامات
                </button>
              </div>

              <form className={styles.verseSearch} onSubmit={searchVerses} role="search">
                <label htmlFor="quran-verse-search">بحث في نص الآيات العربي</label>
                <div>
                  <input id="quran-verse-search" value={verseQuery} onChange={(event) => setVerseQuery(event.target.value)} minLength={2} placeholder="كلمة أو عبارة من القرآن…" />
                  <button type="submit" disabled={verseQuery.trim().length < 2 || searchState === "loading"} aria-label="ابحث في الآيات"><Search size={16} /></button>
                </div>
              </form>
              {searchState !== "idle" ? (
                <div className={styles.verseResults} aria-live="polite">
                  {searchState === "loading" ? <p>جارٍ البحث في المصحف المحلي…</p> : null}
                  {searchState === "error" ? <p>تعذر البحث الآن. حاول مرة أخرى.</p> : null}
                  {searchState === "ready" ? (
                    <>
                      <p>{searchResults.length ? `أول ${searchResults.length} نتيجة من النص الموثق` : "لا توجد نتائج مطابقة في النص المحلي."}</p>
                      <ul>{searchResults.map((hit) => <li key={`${hit.surah}:${hit.ayah}`}>
                        <button type="button" onClick={() => { selectSurah(hit.surah, hit.ayah); setSearchState("idle"); }}>
                          <strong>سورة {hit.surahName} · الآية {hit.ayah}</strong>
                          <span lang="ar" dir="rtl">{hit.arabic}</span>
                        </button>
                      </li>)}</ul>
                    </>
                  ) : null}
                </div>
              ) : null}

              {tab === "surah" ? (
                <>
                  <label className={styles.searchWrap}>
                    <Search size={14} aria-hidden="true" />
                    <input
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder="ابحث باسم السورة أو رقمها..."
                      className={styles.search}
                    />
                  </label>
                  <ul className={styles.chapterList}>
                    {filteredChapters.map((chapter) => (
                      <li
                        key={chapter.number}
                        className={active === chapter.number ? styles.active : ""}
                      >
                        <button
                          type="button"
                          className={styles.surahButton}
                          onClick={() => selectSurah(chapter.number)}
                          aria-current={active === chapter.number ? "true" : undefined}
                        >
                          <span className={styles.num}>{chapter.number}</span>
                          <span>
                            <strong>سورة {chapter.arabicName}</strong>
                            <em>
                              {chapter.revelationType === "meccan" ? "مكية" : "مدنية"} · {chapter.ayahCount} آية
                            </em>
                          </span>
                          <Star size={13} aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <div className={styles.bookmarkList}>
                  {bookmarkedEntries.length === 0 ? (
                    <p className={styles.emptyState}>
                      لا توجد علامات محفوظة بعد. اختر آية ثم اضغط «حفظ».
                    </p>
                  ) : (
                    bookmarkedEntries.map((entry) => (
                      <button
                        key={entry.key}
                        type="button"
                        onClick={() => selectSurah(entry.surahNumber, entry.ayahNumber)}
                      >
                        <BookmarkCheck size={14} />
                        <span>سورة {entry.chapter.arabicName} · الآية {entry.ayahNumber}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
              <a className={styles.readerJump} href="#quran-reader">العودة إلى المصحف ↑</a>
            </aside>
          )}
        </div>

        {focus ? null : (
          <footer className={styles.progress} data-visual="quran-footer">
            <span>المصحف المحلي الموثق</span>
            <b>{chapters.length ? `${chapters.length} سورة` : "السور: —"}</b>
            <span>{totalAyahs ? `${totalAyahs} آية` : "الآيات: —"}</span>
            <span>السورة الحالية: {currentChapter?.ayahCount ?? "—"} آية</span>
            <span>العلامات المحفوظة: {bookmarks.length}</span>
            <span>النسبة: {governance?.rights.attribution ?? "Tanzil Project"}</span>
          </footer>
        )}
      </div>
    </div>
  );
}
