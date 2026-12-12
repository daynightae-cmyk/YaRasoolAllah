import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { BookOpen, ChevronDown, Info, Radio, Tv } from "lucide-react";
import { KIDS_TOPIC_LABELS, KIDS_VIDEO_CATALOG, buildKidsVideoRows } from "@/visual-golden/services/kids-media/catalog";
import {
  KIDS_SOURCE_COPYRIGHT,
  kidsVideoLanguage,
  type KidsLibraryLanguage,
} from "@/visual-golden/services/kids-media/attribution";
import { getContinueWatchingIds, readKidsProgress, writeKidsProgress } from "@/visual-golden/services/kids-media/progress";
import type {
  KidsPlayerHandle,
  KidsPlayerState,
  KidsTVState,
  KidsVideo,
  KidsVideoTopic,
} from "@/visual-golden/services/kids-media/types";
import { KidsCurtains } from "./KidsCurtains";
import { KidsLibraryIntro } from "./KidsLibraryIntro";
import { KidsLibraryToolbar } from "./KidsLibraryToolbar";
import { KidsRemote, type KidsRemoteCommand } from "./KidsRemote";
import { KidsVideoRow } from "./KidsVideoRow";
import { YouTubePlayer } from "./providers/YouTubePlayer";
import styles from "./KidsTVRoom.module.css";

type Props = {
  videos?: KidsVideo[];
  onReadStory?: () => void;
};

export interface KidsTVRoomHandle {
  /**
   * Load a catalogue video on the TV screen, start playback, and scroll the
   * room into view. This is the in-platform playback entry point used by the
   * discovery grid's play button — it never leaves the page.
   */
  focusVideo(videoId: string): void;
}

const PLAYER_ACTIVE_STATES: KidsTVState[] = ["playing", "paused", "loading", "ended"];

function formatDuration(seconds?: number) {
  if (!seconds || seconds <= 0) return "";
  const minutes = Math.floor(seconds / 60);
  const rest = Math.floor(seconds % 60);
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

/**
 * Per-topic rows are windowed: the first N cards render immediately, the rest
 * behind «عرض المزيد». This keeps a 800+ catalogue fast to render and read,
 * while every video stays reachable (expand a row, or search / filter, which
 * shows the full matched set).
 */
const ROW_WINDOW = 8;

export const KidsTVRoom = forwardRef<KidsTVRoomHandle, Props>(function KidsTVRoom(
  { videos = KIDS_VIDEO_CATALOG, onReadStory },
  ref,
) {
  const sectionRef = useRef<HTMLElement>(null);
  const playable = useMemo(() => videos.filter((video) => video.embeddable), [videos]);
  // Every card is source-attributed. The transport is locked only when the
  // catalogue is genuinely empty, never because of a hidden review gate.
  const nothingPlayable = playable.length === 0;
  const transportReason = "لا توجد حلقات متاحة الآن";
  // Arabic is the default library language, so the first item on the TV is the
  // first verified Arabic entry — never an English one.
  const firstArabic = useMemo(
    () => playable.find((video) => kidsVideoLanguage(video) === "ar") ?? playable[0],
    [playable],
  );
  const [currentId, setCurrentId] = useState(firstArabic?.id ?? "");
  const current = playable.find((video) => video.id === currentId) ?? playable[0];
  const [tvState, setTvState] = useState<KidsTVState>("idle");
  const [playerState, setPlayerState] = useState<KidsPlayerState>("idle");
  const [volume, setVolume] = useState(72);
  const [muted, setMuted] = useState(false);
  const [captions, setCaptions] = useState(true);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [mobileRemote, setMobileRemote] = useState(false);
  const [progressRevision, setProgressRevision] = useState(0);
  const [friendlyError, setFriendlyError] = useState("");
  const [libraryQuery, setLibraryQuery] = useState("");
  const [activeLanguage, setActiveLanguage] = useState<KidsLibraryLanguage>("ar");
  const [activeTopic, setActiveTopic] = useState<KidsVideoTopic | "all">("all");
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

  const playerRef = useRef<KidsPlayerHandle>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const currentRef = useRef<KidsVideo | undefined>(current);
  const playerReadyRef = useRef(false);
  const pendingPlayRef = useRef(false);
  const hasStartedRef = useRef(false);
  const failedIdsRef = useRef(new Set<string>());
  const transitionTimerRef = useRef<number | null>(null);
  const resumeAppliedRef = useRef<string | null>(null);

  useEffect(() => {
    currentRef.current = current;
  }, [current]);

  const clearTimers = useCallback(() => {
    if (transitionTimerRef.current !== null) window.clearTimeout(transitionTimerRef.current);
    transitionTimerRef.current = null;
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const persistProgress = useCallback((completed = false) => {
    const video = currentRef.current;
    const player = playerRef.current;
    if (!video || !player) return;

    const currentTime = Math.max(0, player.getCurrentTime());
    const duration = Math.max(0, player.getDuration());
    if (!duration && !currentTime) return;

    writeKidsProgress({
      videoId: video.id,
      currentTime,
      duration,
      completed: completed || (duration > 0 && currentTime / duration >= 0.92),
      lastWatchedAt: new Date().toISOString(),
    });
    setProgressRevision((value) => value + 1);
  }, []);

  const switchTo = useCallback((video: KidsVideo, autoplay: boolean) => {
    clearTimers();
    setAutoplayBlocked(false);
    setFriendlyError("");
    resumeAppliedRef.current = null;
    persistProgress(false);

    setCurrentId(video.id);
    currentRef.current = video;

    if (!hasStartedRef.current || !autoplay) {
      setTvState("selected");
      playerRef.current?.load(video.providerVideoId, false);
      return;
    }

    setTvState("loading");
    if (playerReadyRef.current) {
      playerRef.current?.load(video.providerVideoId, true);
    } else {
      pendingPlayRef.current = true;
    }
  }, [clearTimers, persistProgress]);

  const changeBy = useCallback((direction: 1 | -1, autoplay = false) => {
    const active = currentRef.current;
    if (!active || playable.length < 2) return;

    const index = Math.max(0, playable.findIndex((video) => video.id === active.id));
    for (let step = 1; step <= playable.length; step += 1) {
      const candidate = playable[(index + direction * step + playable.length) % playable.length];
      if (!failedIdsRef.current.has(candidate.id)) {
        switchTo(candidate, autoplay);
        return;
      }
    }
  }, [playable, switchTo]);

  const openAndPlay = useCallback(() => {
    const video = currentRef.current;
    if (!video) return;
    hasStartedRef.current = true;
    setFriendlyError("");
    setAutoplayBlocked(false);
    setTvState("curtain-opening");

    transitionTimerRef.current = window.setTimeout(() => {
      setTvState("loading");
      if (playerReadyRef.current) {
        playerRef.current?.load(video.providerVideoId, true);
      } else {
        pendingPlayRef.current = true;
      }
    }, 720);
  }, []);

  /**
   * In-platform playback entry point: load a catalogue video, start it on the
   * TV, and bring the room into view. Used by the discovery grid's play button
   * so a card click never leaves the page.
   */
  const focusVideo = useCallback((videoId: string) => {
    // The grid hands us the provider id (record.video_id); the catalogue is
    // keyed by record.id ("youtube:<id>"). Match either so the in-platform
    // entry point always resolves the right video.
    const video = playable.find(
      (candidate) => candidate.id === videoId || candidate.providerVideoId === videoId,
    );
    if (!video) return;

    setLibraryQuery("");
    setActiveTopic("all");
    setExpandedRows((rows) => {
      const next = new Set(rows);
      next.add(video.topic);
      return next;
    });

    currentRef.current = video;
    setCurrentId(video.id);
    setFriendlyError("");
    setAutoplayBlocked(false);
    resumeAppliedRef.current = null;

    if (hasStartedRef.current && (tvState === "playing" || tvState === "paused")) {
      // A video is already on screen: swap it in and keep playing.
      setTvState("loading");
      if (playerReadyRef.current) {
        playerRef.current?.load(video.providerVideoId, true);
      } else {
        pendingPlayRef.current = true;
      }
    } else {
      // First play (or after closing the cabinet): open the curtains and play.
      openAndPlay();
    }

    sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [openAndPlay, playable, tvState]);

  useImperativeHandle(ref, () => ({ focusVideo }), [focusVideo]);

  const toggleRow = useCallback((topic: string) => {
    setExpandedRows((rows) => {
      const next = new Set(rows);
      if (next.has(topic)) next.delete(topic);
      else next.add(topic);
      return next;
    });
  }, []);

  const handlePlayerState = useCallback((next: KidsPlayerState) => {
    setPlayerState(next);

    if (next === "ready") {
      playerReadyRef.current = true;
      if (pendingPlayRef.current && currentRef.current) {
        pendingPlayRef.current = false;
        playerRef.current?.load(currentRef.current.providerVideoId, true);
      }
      return;
    }

    if (next === "playing") {
      const video = currentRef.current;
      if (video && resumeAppliedRef.current !== video.id) {
        const saved = readKidsProgress()[video.id];
        if (saved && !saved.completed && saved.currentTime > 5) {
          const now = playerRef.current?.getCurrentTime() ?? 0;
          playerRef.current?.seekBy(Math.max(0, saved.currentTime - now));
        }
        resumeAppliedRef.current = video.id;
      }

      clearTimers();
      setTvState("playing");
      return;
    }

    if (next === "paused") {
      persistProgress(false);
      setTvState("paused");
      return;
    }

    if (next === "buffering") {
      setTvState("loading");
      return;
    }

    if (next === "ended") {
      persistProgress(true);
      setTvState("ended");
    }
  }, [clearTimers, persistProgress]);

  const handlePlayerError = useCallback((code?: number) => {
    const video = currentRef.current;
    if (video) failedIdsRef.current.add(video.id);
    clearTimers();
    setPlayerState("error");
    setTvState("error");
    setFriendlyError("هذه الحلقة غير متاحة الآن");
    console.warn("[kids-tv] provider playback error", { videoId: video?.id, code });
  }, [clearTimers]);

  const handleAutoplayBlocked = useCallback(() => {
    setAutoplayBlocked(true);
    setTvState("paused");
  }, []);

  useEffect(() => {
    if (playerState !== "playing") return;
    const timer = window.setInterval(() => persistProgress(false), 5000);
    return () => window.clearInterval(timer);
  }, [persistProgress, playerState]);

  const toggleFullscreen = useCallback(async () => {
    if (!screenRef.current) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await screenRef.current.requestFullscreen();
    } catch (error) {
      console.warn("[kids-tv] fullscreen unavailable", error);
    }
  }, []);

  const closePlayback = useCallback(() => {
    clearTimers();
    persistProgress(false);
    playerRef.current?.pause();
    setTvState("curtain-closing");
    transitionTimerRef.current = window.setTimeout(() => {
      hasStartedRef.current = false;
      setTvState("selected");
    }, 320);
  }, [clearTimers, persistProgress]);

  const handleCommand = useCallback((command: KidsRemoteCommand) => {
    switch (command) {
      case "power":
        if (hasStartedRef.current && ["playing", "paused", "loading", "ended"].includes(tvState)) closePlayback();
        else openAndPlay();
        break;
      case "ok":
        openAndPlay();
        break;
      case "play-pause":
        if (!hasStartedRef.current || tvState === "selected" || tvState === "idle" || tvState === "error") {
          openAndPlay();
        } else if (playerState === "playing") {
          playerRef.current?.pause();
        } else {
          playerRef.current?.play();
        }
        break;
      case "previous":
      case "channel-down":
        changeBy(-1, hasStartedRef.current);
        break;
      case "next":
      case "channel-up":
        changeBy(1, hasStartedRef.current);
        break;
      case "left":
        playerRef.current?.seekBy(-10);
        break;
      case "right":
        playerRef.current?.seekBy(10);
        break;
      case "up":
      case "volume-up": {
        const next = Math.min(100, volume + 10);
        setVolume(next);
        setMuted(false);
        playerRef.current?.unmute();
        playerRef.current?.setVolume(next);
        break;
      }
      case "down":
      case "volume-down": {
        const next = Math.max(0, volume - 10);
        setVolume(next);
        playerRef.current?.setVolume(next);
        break;
      }
      case "mute":
        setMuted((wasMuted) => {
          if (wasMuted) playerRef.current?.unmute();
          else playerRef.current?.mute();
          return !wasMuted;
        });
        break;
      case "captions":
        setCaptions((enabled) => {
          playerRef.current?.toggleCaptions(!enabled);
          return !enabled;
        });
        break;
      case "fullscreen":
        void toggleFullscreen();
        break;
      case "back":
        if (document.fullscreenElement) void document.exitFullscreen();
        else closePlayback();
        break;
      case "home":
        window.scrollTo({ top: 0, behavior: "smooth" });
        break;
    }
  }, [changeBy, closePlayback, openAndPlay, playerState, toggleFullscreen, tvState, volume]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // Events dispatched at window/document carry a non-Element target;
      // only real element targets can match form controls or card scopes.
      const target = event.target instanceof Element ? event.target : null;
      if (target?.matches("input, textarea, select")) return;
      if (target?.closest("[data-video-card]") && ["ArrowLeft", "ArrowRight", "Enter", " "].includes(event.key)) return;
      if (target?.closest("button, a") && ["Enter", " "].includes(event.key)) return;

      const keyMap: Record<string, KidsRemoteCommand> = {
        ArrowUp: "up",
        ArrowDown: "down",
        ArrowLeft: "left",
        ArrowRight: "right",
        Enter: "ok",
        " ": "play-pause",
        Escape: "back",
      };

      const command = keyMap[event.key];
      if (!command) return;
      event.preventDefault();
      handleCommand(command);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleCommand]);

  const languageCounts = useMemo<Record<KidsLibraryLanguage, number>>(() => {
    let ar = 0;
    let en = 0;
    for (const video of playable) {
      if (kidsVideoLanguage(video) === "ar") ar += 1;
      else en += 1;
    }
    return { ar, en, all: playable.length };
  }, [playable]);

  // The language switch scopes the *library*; the video already on the TV keeps
  // playing so changing a filter never interrupts a child mid-story.
  const languagePool = useMemo(
    () =>
      activeLanguage === "all"
        ? playable
        : playable.filter((video) => kidsVideoLanguage(video) === activeLanguage),
    [activeLanguage, playable],
  );

  const changeLanguage = useCallback((next: KidsLibraryLanguage) => {
    setActiveLanguage(next);
    setActiveTopic("all");
    setExpandedRows(new Set());
  }, []);

  const availableTopics = useMemo(
    () => [...new Set(languagePool.map((video) => video.topic))],
    [languagePool],
  );

  const filteredVideos = useMemo(() => {
    const normalized = libraryQuery.trim().toLocaleLowerCase("ar");
    return languagePool.filter((video) => {
      if (activeTopic !== "all" && video.topic !== activeTopic) return false;
      if (!normalized) return true;
      const haystack = [
        video.titleAr,
        video.titleOriginal,
        video.description ?? "",
        video.series ?? "",
        video.publisherName,
        KIDS_TOPIC_LABELS[video.topic],
        ...video.tags,
      ]
        .join(" ")
        .toLocaleLowerCase("ar");
      return haystack.includes(normalized);
    });
  }, [activeTopic, languagePool, libraryQuery]);

  const baseRows = useMemo(() => buildKidsVideoRows(filteredVideos), [filteredVideos]);
  const continueWatching = useMemo(() => {
    const ids = getContinueWatchingIds();
    return ids
      .map((id) => languagePool.find((video) => video.id === id))
      .filter((video): video is KidsVideo => Boolean(video));
  }, [languagePool, progressRevision]);

  const channelCount = useMemo(
    () => new Set(languagePool.map((video) => video.publisherName).filter(Boolean)).size,
    [languagePool],
  );

  const starterPicks = useMemo(() => {
    // Curate the three "ابدأ من هنا" picks across different topics instead of
    // taking the first three catalogue entries (which put two different
    // retellings of the Year of the Elephant side by side).
    const preferredTopics = ["quran", "worship", "manners", "nasheed", "adhkar", "seerah", "family"];
    const picks: KidsVideo[] = [];
    const used = new Set<string>();
    for (const topic of preferredTopics) {
      const video = languagePool.find((candidate) => candidate.topic === topic && !used.has(candidate.id));
      if (!video) continue;
      used.add(video.id);
      picks.push(video);
      if (picks.length === 3) break;
    }
    if (picks.length < 3) {
      for (const video of languagePool) {
        if (used.has(video.id)) continue;
        used.add(video.id);
        picks.push(video);
        if (picks.length === 3) break;
      }
    }
    return picks;
  }, [languagePool]);

  const pickStarter = useCallback(
    (video: KidsVideo) => {
      switchTo(video, false);
      screenRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    },
    [switchTo],
  );

  const watchNext = useMemo(() => {
    if (!current) return [];
    const sameTopic = filteredVideos.filter(
      (video) => video.id !== current.id && video.topic === current.topic,
    );
    const others = filteredVideos.filter(
      (video) => video.id !== current.id && video.topic !== current.topic,
    );
    return [...sameTopic, ...others].slice(0, 8);
  }, [current, filteredVideos]);

  if (!current) {
    return (
      <section className={styles.room} aria-labelledby="kids-tv-title">
        <div className={styles.ambient} aria-hidden="true" />
        <header className={styles.roomIntro}>
          <p><Radio size={16} aria-hidden="true" /> واحة الأطفال</p>
          <h2 id="kids-tv-title">مسرح النور</h2>
          <span>
            حكايات عربية من قنوات ناشريها الأصليين. اختر الحلقة، اضغط OK، ثم شاهد داخل مشغّل يوتيوب.
            كل حلقة تظهر باسم قناتها ومصدرها، ولا يوجد تشغيل تلقائي.
          </span>
        </header>

        <div className={styles.stage}>
          <div className={styles.tvColumn}>
            <div className={styles.cabinet}>
              <div className={styles.bezel}>
                <div className={styles.screen} data-player-active="false">
                  <div className={styles.pendingScreen} role="status">
                    <strong>لا توجد حلقات متاحة الآن</strong>
                    <span>ستظهر الحلقات هنا عند إضافتها، مع اسم قناتها ورابط مصدرها.</span>
                  </div>
                </div>
              </div>
              <div className={styles.tvBar}>
                <span className={styles.led} data-on={false} />
                <span>NOOR KIDS TV</span>
                <Tv size={15} aria-hidden="true" />
              </div>
              <div className={styles.stand} />
            </div>

            <KidsRemote
              compact
              playing={false}
              muted={muted}
              captions={captions}
              nothingPlayable={nothingPlayable}
              unavailableReason={transportReason}
              onCommand={handleCommand}
            />
          </div>

          <KidsRemote
            playing={false}
            muted={muted}
            captions={captions}
            nothingPlayable={nothingPlayable}
            unavailableReason={transportReason}
            onCommand={handleCommand}
          />
        </div>
      </section>
    );
  }

  const playerViewportActive = hasStartedRef.current && PLAYER_ACTIVE_STATES.includes(tvState);
  const showPoster = !playerViewportActive && (tvState === "selected" || tvState === "idle" || tvState === "curtain-closing");
  const showCurtains = !playerViewportActive && (showPoster || tvState === "curtain-opening" || tvState === "curtain-closing");
  const curtainsOpen = tvState === "curtain-opening";
  const isPlaying = playerState === "playing";

  return (
    <section className={styles.room} aria-labelledby="kids-tv-title" ref={sectionRef}>
      <div className={styles.ambient} aria-hidden="true" />
      <header className={styles.roomIntro}>
        <p><Radio size={16} aria-hidden="true" /> واحة الأطفال</p>
        <h2 id="kids-tv-title">مسرح النور</h2>
        <span>
          حكايات عربية من قنوات ناشريها الأصليين. اختر الحلقة، اضغط OK، ثم شاهد داخل مشغّل يوتيوب.
          كل حلقة تظهر باسم قناتها ومصدرها، ولا يوجد تشغيل تلقائي.
        </span>
      </header>

      <div className={styles.stage}>
        <div className={styles.tvColumn}>
          <div className={styles.cabinet}>
            <div className={styles.bezel}>
              <div
                className={styles.screen}
                ref={screenRef}
                data-player-active={playerViewportActive ? "true" : "false"}
              >
                <YouTubePlayer
                  ref={playerRef}
                  videoId={current.providerVideoId}
                  title={current.titleAr}
                  onStateChange={handlePlayerState}
                  onError={handlePlayerError}
                  onAutoplayBlocked={handleAutoplayBlocked}
                />

                {showPoster ? (
                  <button type="button" className={styles.posterButton} onClick={openAndPlay} aria-label={"تشغيل " + current.titleAr}>
                    <img src={current.thumbnailUrl} alt="" />
                    <span className={styles.posterShade} />
                    <span className={styles.posterPlay}>▶</span>
                  </button>
                ) : null}

                {showCurtains ? <KidsCurtains open={curtainsOpen} /> : null}

                {friendlyError ? (
                  <div className={styles.errorState} role="status">
                    <strong>{friendlyError}</strong>
                    <span>اختر حلقة أخرى من الرف عندما تكون جاهزًا. لن ننتقل تلقائيًا.</span>
                  </div>
                ) : null}
              </div>
            </div>
            <div className={styles.tvBar}>
              <span className={styles.led} data-on={isPlaying} />
              <span>NOOR KIDS TV</span>
              <Tv size={15} aria-hidden="true" />
            </div>
            <div className={styles.stand} />
          </div>

          <KidsRemote
            compact
            playing={isPlaying}
            muted={muted}
            captions={captions}
            nothingPlayable={nothingPlayable}
            unavailableReason={transportReason}
            onCommand={handleCommand}
          />

          <div className={styles.nowPlaying}>
            <div className={styles.nowPlayingBody}>
              <div className={styles.nowPlayingFlags}>
                <span className={styles.liveFlag} data-live={isPlaying}>
                  <i aria-hidden="true" />
                  {tvState === "ended" ? "انتهت الحلقة" : "يعرض الآن"}
                </span>
                <span className={styles.sourceFlag}>من المصدر الأصلي</span>
                {formatDuration(current.durationSeconds) ? (
                  <span className={styles.durationFlag}>{formatDuration(current.durationSeconds)}</span>
                ) : null}
              </div>
              <h3>{current.titleAr}</h3>
              <p className={styles.channelLine}>
                من قناة{" "}
                {current.publisherUrl ? (
                  <a href={current.publisherUrl} target="_blank" rel="noopener noreferrer">
                    {current.publisherName}
                  </a>
                ) : (
                  current.publisherName
                )}
                {" "}على يوتيوب
              </p>
              <p className={styles.descriptionLine}>{current.description}</p>
              <p className={styles.copyrightLine}>
                {KIDS_SOURCE_COPYRIGHT}{" "}
                <a href={current.sourceUrl} target="_blank" rel="noopener noreferrer">
                  المصدر الأصلي
                </a>
              </p>
            </div>
            <div className={styles.infoActions}>
              {onReadStory ? (
                <button type="button" onClick={onReadStory}><BookOpen size={16} /> اقرأ قصة</button>
              ) : null}
              {current.publisherUrl ? (
                <a href={current.publisherUrl} target="_blank" rel="noopener noreferrer">
                  <Info size={16} /> صفحة القناة
                </a>
              ) : null}
              <a href={current.sourceUrl} target="_blank" rel="noopener noreferrer">
                <Info size={16} /> معلومات المصدر
              </a>
            </div>
          </div>

          {tvState === "ended" && watchNext.length ? (
            <div className={styles.nextChoices} role="region" aria-label="اختر الحلقة التالية">
              <p>اختر الحلقة التالية. لا يوجد تشغيل تلقائي.</p>
              <div>
                {watchNext.slice(0, 3).map((video) => (
                  <button key={video.id} type="button" onClick={() => switchTo(video, false)}>
                    {video.titleAr}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <KidsRemote
          playing={isPlaying}
          muted={muted}
          captions={captions}
          nothingPlayable={nothingPlayable}
          unavailableReason={transportReason}
          onCommand={handleCommand}
        />
      </div>

      <button type="button" className={styles.mobileRemoteButton} onClick={() => setMobileRemote(true)}>
        🎛 الريموت
      </button>

      {mobileRemote ? (
        <div className={styles.remoteSheetBackdrop} role="presentation" onClick={() => setMobileRemote(false)}>
          <div className={styles.remoteSheet} role="dialog" aria-label="ريموت مسرح النور" onClick={(event) => event.stopPropagation()}>
            <button type="button" className={styles.sheetClose} onClick={() => setMobileRemote(false)}>إغلاق</button>
            <KidsRemote
              playing={isPlaying}
              muted={muted}
              captions={captions}
              nothingPlayable={nothingPlayable}
              unavailableReason={transportReason}
              onCommand={handleCommand}
            />
          </div>
        </div>
      ) : null}

      <div className={styles.library}>
        <KidsLibraryIntro
          language={activeLanguage}
          libraryCount={languagePool.length}
          topicCount={availableTopics.length}
          channelCount={channelCount}
          picks={starterPicks}
          onPick={pickStarter}
        />

        <KidsLibraryToolbar
          query={libraryQuery}
          onQueryChange={setLibraryQuery}
          activeTopic={activeTopic}
          availableTopics={availableTopics}
          onTopicChange={setActiveTopic}
          resultCount={filteredVideos.length}
          language={activeLanguage}
          onLanguageChange={changeLanguage}
          counts={languageCounts}
        />

        {continueWatching.length && !libraryQuery && activeTopic === "all" ? (
          <KidsVideoRow
            title="استمر في المشاهدة"
            videos={continueWatching}
            selectedId={current.id}
            onSelect={(video) => switchTo(video, false)}
          />
        ) : null}

        {watchNext.length ? (
          <KidsVideoRow
            title="شاهد التالي"
            videos={watchNext}
            selectedId={current.id}
            onSelect={(video) => switchTo(video, false)}
          />
        ) : null}

        {baseRows.map((row) => {
          const expanded = expandedRows.has(row.id) || libraryQuery.length > 0 || activeTopic !== "all";
          const windowed = expanded ? row.videos : row.videos.slice(0, ROW_WINDOW);
          const hidden = row.videos.length - windowed.length;
          return (
            <section key={row.id} className={styles.videoRow} aria-label={row.title}>
              <div className={styles.rowHeading}>
                <h3>{row.title}</h3>
                <span>{row.videos.length} حلقات</span>
              </div>
              <KidsVideoRow
                title={row.title}
                videos={windowed}
                selectedId={current.id}
                onSelect={(video) => switchTo(video, false)}
                bare
              />
              {hidden > 0 && !expanded ? (
                <div className={styles.rowMore}>
                  <button type="button" onClick={() => toggleRow(row.id)}>
                    عرض المزيد من {row.title} ({hidden} أخرى) <ChevronDown size={15} aria-hidden="true" />
                  </button>
                </div>
              ) : null}
              {expanded && row.videos.length > ROW_WINDOW ? (
                <div className={styles.rowMore}>
                  <button type="button" onClick={() => toggleRow(row.id)}>
                    إظهار أقل <ChevronDown size={15} aria-hidden="true" style={{ transform: "rotate(180deg)" }} />
                  </button>
                </div>
              ) : null}
            </section>
          );
        })}

        {!filteredVideos.length ? (
          <div className={styles.noResults} role="status">
            <strong>لم نجد حلقة مطابقة</strong>
            <span>جرّب كلمة أبسط أو اختر «الكل» من الموضوعات.</span>
            <button
              type="button"
              onClick={() => {
                setLibraryQuery("");
                setActiveTopic("all");
              }}
            >
              عرض كل الحلقات
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
});
