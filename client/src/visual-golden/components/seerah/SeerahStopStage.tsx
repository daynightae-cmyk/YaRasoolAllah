/**
 * SeerahStopStage — cinematic host for one of the ten live journey stops.
 *
 * The 3D world is the real `LivingSeerahWorld`. This component only supplies:
 * - the stop's existing scene, vantage point and presentation;
 * - a custom editorial chrome (stop rail, story panel, stop deck, arrows);
 * - the canonical reading deep link and the reconstruction disclosure.
 *
 * It does not create a renderer, geometry, or historical record.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  Footprints,
  Maximize2,
  Minimize2,
  Mountain,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { LivingSeerahWorld } from "@/visual-golden/components/seerah/world/LivingSeerahWorld";
import type { WorldChromeContext } from "@/visual-golden/components/seerah/world/LivingSeerahWorld";
import {
  DEFAULT_WORLD_SCENE,
  getWorldScene,
} from "@/visual-golden/components/seerah/world/WorldSceneRegistry";
import { resolveWorldViewpoint } from "@/visual-golden/components/seerah/world/WorldViewpoints";
import { listGhazawatScenes } from "@/visual-golden/services/seerah-ghazawat";
import { seerahWorldPlate } from "@/visual-golden/services/seerah-worlds";
import {
  SEERAH_LIVE_STAGES,
  liveStageHref,
  liveStageIndex,
  liveStageReadingHref,
  nextLiveStage,
  previousLiveStage,
  type SeerahLiveStage,
} from "@/visual-golden/services/seerah-live";
import styles from "./SeerahStopStage.module.css";

interface SeerahStopStageProps {
  stage: SeerahLiveStage;
}

export function SeerahStopStage({ stage }: SeerahStopStageProps) {
  const [, navigate] = useLocation();

  // The pose is derived from the real authored scene, never typed by hand.
  const scene = useMemo(
    () => getWorldScene(stage.sceneId) ?? DEFAULT_WORLD_SCENE,
    [stage.sceneId],
  );
  const pose = useMemo(() => resolveWorldViewpoint(scene, stage.view), [scene, stage.view]);

  const goTo = useCallback(
    (target: SeerahLiveStage) => navigate(liveStageHref(target)),
    [navigate],
  );
  const exit = useCallback(() => navigate("/seerah"), [navigate]);

  return (
    <LivingSeerahWorld
      key={stage.stop.id}
      sceneId={scene.id}
      presentation={stage.presentation}
      initialPosition={pose.position}
      initialYaw={pose.yaw}
      viewpointId={`stop:${stage.view}`}
      stageId={stage.stop.id}
      immersive
      hideDisclosure
      hideEntrance
      onExit={exit}
      onUnavailable={exit}
      onNavigate={navigate}
      renderChrome={(world) => (
        <SeerahStageChrome
          stage={stage}
          world={world}
          onExit={exit}
          onPrevious={() => goTo(previousLiveStage(stage.stop.id))}
          onNext={() => goTo(nextLiveStage(stage.stop.id))}
          onSelect={goTo}
        />
      )}
    />
  );
}

SeerahStopStage.displayName = "SeerahStopStage";

interface SeerahStageChromeProps {
  stage: SeerahLiveStage;
  world: WorldChromeContext;
  onExit: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onSelect: (stage: SeerahLiveStage) => void;
}

function SeerahStageChrome({
  stage,
  world,
  onExit,
  onPrevious,
  onNext,
  onSelect,
}: SeerahStageChromeProps) {
  const index = liveStageIndex(stage.stop.id);
  const readingHref = liveStageReadingHref(stage);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const sync = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (typeof document === "undefined") return;
    if (document.fullscreenElement) {
      void document.exitFullscreen?.();
      return;
    }
    void document.documentElement.requestFullscreen?.().catch(() => {
      // Fullscreen may be blocked; the stage already fills the viewport.
    });
  }, []);

  const timeline = stage.mode === "timeline" ? listGhazawatScenes() : null;
  const deckStops = useMemo(
    () =>
      Array.from({ length: Math.min(6, SEERAH_LIVE_STAGES.length) }, (_, offset) => {
        const wrapped =
          (index - 2 + offset + SEERAH_LIVE_STAGES.length) % SEERAH_LIVE_STAGES.length;
        return { item: SEERAH_LIVE_STAGES[wrapped], number: wrapped + 1 };
      }),
    [index],
  );

  return (
    <div
      className={styles.chrome}
      data-visual="seerah-stop-stage"
      data-stop={stage.stop.id}
      data-mode={stage.mode}
      dir="rtl"
      lang="ar"
    >
      <div className={styles.vignette} aria-hidden />

      {/* ---- top bar ---- */}
      <header className={styles.topBar}>
        <Link href="/seerah" className={styles.backLink} aria-label="العودة إلى درب السيرة">
          <ChevronRight size={16} aria-hidden />
          <span>درب السيرة</span>
        </Link>
        <div className={styles.topCenter} aria-hidden>
          <span className={styles.topRule} />
          <span className={styles.topIndex} dir="ltr">
            {String(index + 1).padStart(2, "0")} / {String(SEERAH_LIVE_STAGES.length).padStart(2, "0")}
          </span>
          <span className={styles.topRule} />
        </div>
        <div className={styles.topActions}>
          <button
            type="button"
            className={styles.iconButton}
            onClick={world.onToggleMute}
            aria-label={world.audio?.muted ? "إلغاء كتم الصوت" : "كتم الصوت"}
            title={world.audio?.muted ? "إلغاء كتم الصوت" : "كتم الصوت"}
          >
            {world.audio?.muted ? <VolumeX size={17} aria-hidden /> : <Volume2 size={17} aria-hidden />}
          </button>
          <button
            type="button"
            className={styles.iconButton}
            onClick={toggleFullscreen}
            aria-label={fullscreen ? "إنهاء ملء الشاشة" : "ملء الشاشة"}
            title={fullscreen ? "إنهاء ملء الشاشة" : "ملء الشاشة"}
          >
            {fullscreen ? <Minimize2 size={17} aria-hidden /> : <Maximize2 size={17} aria-hidden />}
          </button>
          <button
            type="button"
            className={styles.iconButton}
            onClick={onExit}
            aria-label="الخروج من العالم الحي"
            title="الخروج"
          >
            <X size={17} aria-hidden />
          </button>
        </div>
      </header>

      {/* ---- left stop rail ---- */}
      <nav className={styles.stopRail} aria-label="محطات الرحلة العشر">
        <p className={styles.railKicker}>
          <Compass size={13} aria-hidden /> محطات الرحلة
        </p>
        <ol className={styles.railList}>
          {SEERAH_LIVE_STAGES.map((item, itemIndex) => {
            const active = item.stop.id === stage.stop.id;
            return (
              <li key={item.stop.id}>
                <button
                  type="button"
                  className={`${styles.railItem} ${active ? styles.railItemActive : ""}`}
                  onClick={() => onSelect(item)}
                  aria-current={active ? "true" : undefined}
                  aria-label={`${item.stop.titleAr} — المحطة ${itemIndex + 1}`}
                  data-stop={item.stop.id}
                >
                  <span className={styles.railIndex}>{String(itemIndex + 1).padStart(2, "0")}</span>
                  <span className={styles.railLabel}>{item.stop.titleAr}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* ---- story panel ---- */}
      <section className={styles.panel} aria-labelledby="stage-title">
        <p className={styles.panelKicker}>محطات في السيرة النبوية</p>
        <h1 id="stage-title" className={styles.title}>
          {stage.stop.titleAr}
        </h1>
        <div className={styles.ornament} aria-hidden>
          <span />
          <Mountain size={13} />
          <span />
        </div>
        <p className={styles.mood}>{stage.moodAr}</p>
        <p className={styles.orientation}>{stage.stop.orientationAr}</p>

        {timeline ? (
          <ol className={styles.timeline} aria-label="محطات الغزوات المسجلة">
            {timeline.map((item) => (
              <li key={item.eventId} className={styles.timelineItem}>
                <span className={styles.timelineDot} aria-hidden />
                <span className={styles.timelineTitle}>{item.titleAr}</span>
                <span className={styles.timelineEra}>{item.eraAr}</span>
              </li>
            ))}
          </ol>
        ) : (
          <dl className={styles.meta}>
            <div>
              <dt>الفصل</dt>
              <dd>{stage.stop.eraAr}</dd>
            </div>
            <div>
              <dt>النمط</dt>
              <dd>بيئة ثلاثية الأبعاد تمشى فيها</dd>
            </div>
          </dl>
        )}

        <div className={styles.panelActions}>
          <Link href={readingHref} className={styles.cta}>
            <BookOpen size={15} aria-hidden />
            <span>استكشاف القصة</span>
            <ChevronLeft size={15} aria-hidden />
          </Link>
          <button type="button" className={styles.ghostCta} onClick={onExit}>
            <Footprints size={15} aria-hidden />
            <span>درب السيرة</span>
          </button>
        </div>

        <div className={styles.dots} role="group" aria-label="التنقل بين المحطات">
          <button
            type="button"
            className={styles.dotArrow}
            onClick={onPrevious}
            aria-label="المحطة السابقة"
            title="المحطة السابقة"
          >
            <ChevronRight size={15} aria-hidden />
          </button>
          <span className={styles.dotList} aria-hidden>
            {SEERAH_LIVE_STAGES.map((item, dotIndex) => (
              <span
                key={item.stop.id}
                className={`${styles.dot} ${dotIndex === index ? styles.dotActive : ""}`}
              />
            ))}
          </span>
          <button
            type="button"
            className={styles.dotArrow}
            onClick={onNext}
            aria-label="المحطة التالية"
            title="المحطة التالية"
          >
            <ChevronLeft size={15} aria-hidden />
          </button>
        </div>

        <p className={styles.guidance}>{stage.guidanceAr}</p>
      </section>

      {/* ---- bottom stop deck ---- */}
      <nav className={styles.deck} aria-label="استكشف بقية المحطات">
        {deckStops.map(({ item, number }) => {
          const active = item.stop.id === stage.stop.id;
          return (
            <button
              key={item.stop.id}
              type="button"
              className={`${styles.deckCard} ${active ? styles.deckCardActive : ""}`}
              onClick={() => onSelect(item)}
              aria-current={active ? "true" : undefined}
              aria-label={`${item.stop.titleAr} — المحطة ${number}`}
            >
              <img
                src={seerahWorldPlate(item.stop.id)}
                alt=""
                className={styles.deckImage}
                loading="lazy"
                decoding="async"
              />
              <span className={styles.deckShade} aria-hidden />
              <span className={styles.deckIndex}>{String(number).padStart(2, "0")}</span>
              <span className={styles.deckLabel}>{item.stop.titleAr}</span>
            </button>
          );
        })}
      </nav>

      {/* ---- proximity hotspot (real interaction system) ---- */}
      {world.prompt ? (
        <div className={styles.hotspot} role="status" aria-live="polite">
          <span className={styles.hotspotPulse} aria-hidden />
          <span className={styles.hotspotCopy}>
            <strong>{world.prompt.point.labelAr}</strong>
            {world.prompt.point.descriptionAr ? <small>{world.prompt.point.descriptionAr}</small> : null}
          </span>
          <button type="button" className={styles.hotspotButton} onClick={world.onInteract}>
            تفاعل
          </button>
          <span className={styles.hotspotDistance}>{Math.round(world.prompt.distance)} م</span>
        </div>
      ) : null}

      {/* ---- disclosure ---- */}
      <p className={styles.disclosure} data-visual="seerah-stage-disclosure">
        <span>{stage.presentation.disclosureAr ?? stage.stop.disclosureAr}</span>
        <span className={styles.disclosureNote}>
          بيئة فنية توضيحية، لا تجسيد للنبي ﷺ ولا للصحابة ولا للوحي، ولا إعادة تمثيل للقتال.
        </span>
      </p>

      {/* ---- stage arrows ---- */}
      <button
        type="button"
        className={`${styles.stageArrow} ${styles.stageArrowPrev}`}
        onClick={onPrevious}
        aria-label="المحطة السابقة"
        title="المحطة السابقة"
      >
        <ChevronRight size={22} aria-hidden />
      </button>
      <button
        type="button"
        className={`${styles.stageArrow} ${styles.stageArrowNext}`}
        onClick={onNext}
        aria-label="المحطة التالية"
        title="المحطة التالية"
      >
        <ChevronLeft size={22} aria-hidden />
      </button>
    </div>
  );
}

SeerahStageChrome.displayName = "SeerahStageChrome";
