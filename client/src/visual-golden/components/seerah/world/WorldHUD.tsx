/**
 * WorldHUD — In-world Heads-Up Display for the Living Seerah World.
 *
 * Features:
 * - Compass with cardinal directions (Arabic)
 * - Current location/biome name
 * - Interaction prompt
 * - Audio controls (mute, volume)
 * - Graphics quality indicator
 * - Exit button
 * - Reduced motion: static, no animations
 * - RTL Arabic support
 * - Accessible: keyboard navigable, screen reader friendly
 */

import { useEffect, useRef, useState, useCallback } from "react";
import { Compass, Volume2, VolumeX, Settings, LogOut, Minimize2, Maximize2, Route, Wind, Sun, Eye, Sparkles, ChevronDown, Ear, X, BookOpen } from "lucide-react";
import type { WorldPlayerState, WorldGraphicsTier, InteractionPrompt } from "./world-types";
import type { WorldEnvironmentSnapshot } from "./WorldEnvironment";
import type { WorldVitalitySnapshot } from "./WorldVitality";
import { getVisitedScenes } from "./WorldTravel";
import { WorldStationsPanel } from "./WorldStationsPanel";
import styles from "./WorldHUD.module.css";

interface WorldHUDProps {
  playerState: WorldPlayerState;
  graphicsTier: WorldGraphicsTier;
  reducedMotion: boolean;
  /** Current interaction prompt from WorldInteraction. */
  prompt: InteractionPrompt | null;
  /** Audio state. */
  audio: { muted: boolean; volume: number } | null;
  /** Current world/scene name (Arabic). */
  worldNameAr: string;
  /** Current biome/area name (Arabic). */
  areaNameAr?: string;
  /** Compass heading in degrees (0 = North). */
  heading: number;
  /** Live environment snapshot (time of day, weather, wind). */
  environment?: WorldEnvironmentSnapshot | null;
  /** What is alive right now: flocks, dust devils, mist, meteors. */
  vitality?: WorldVitalitySnapshot | null;
  /** Id of the scene currently loaded (station log highlight). */
  currentSceneId?: string;
  /** Navigate to another station (wouter navigate from the host page). */
  onNavigate?: (url: string) => void;
  /** Callbacks */
  onExit: () => void;
  onToggleMute: () => void;
  /** Activate the nearby interaction (touch devices have no E key). */
  onInteract?: () => void;
  onToggleSettings?: () => void;
  onMinimize?: () => void;
  onMaximize?: () => void;
  /** Minimized state */
  minimized?: boolean;
  /** Witness Eye: Sensory reduced audio mode (bed + one feature layer, no one-shots). */
  sensoryReduced?: boolean;
  onToggleSensoryReduced?: () => void;
  /** Live procedural audio layers (bed/human/animal/feature) for transparency. */
  audioLayers?: Array<{ id: string; layer: string; gain: number }>;
  /** True while WorldAudio is yielded to documented recitation / narration. */
  recitationYielding?: boolean;
  /** Landmark context card opened by generated 75-landmark interactions. */
  landmarkCard?: {
    title: string; subtitle: string; description: string; noteAr: string;
    eventTitle: string | null; eventText: string | null; chapterTitle: string | null; disclosure: string;
  } | null;
  onCloseLandmarkCard?: () => void;
}

const ARABIC_CARDINALS = ["شمال", "شمال شرق", "شرق", "جنوب شرق", "جنوب", "جنوب غرب", "غرب", "شمال غرب"];
const CARDINAL_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

/** Convert heading to Arabic cardinal direction. */
function headingToCardinal(heading: number): string {
  // Heading: 0 = North (negative Z in Three.js), clockwise
  // Convert to degrees: 0 = North, 90 = East
  const deg = ((-heading * 180) / Math.PI + 360) % 360;
  const index = Math.round(deg / 45) % 8;
  return ARABIC_CARDINALS[index];
}

/** Format coordinates for display. */
function formatCoord(value: number): string {
  return `${value >= 0 ? "+" : ""}${value.toFixed(1)}`;
}

export function WorldHUD({
  playerState,
  graphicsTier,
  reducedMotion,
  prompt,
  audio,
  worldNameAr,
  areaNameAr,
  heading,
  environment,
  vitality,
  currentSceneId,
  onNavigate,
  onExit,
  onToggleMute,
  onInteract,
  onToggleSettings,
  onMinimize,
  onMaximize,
  minimized = false,
  sensoryReduced = false,
  onToggleSensoryReduced,
  audioLayers = [],
  recitationYielding = false,
  landmarkCard = null,
  onCloseLandmarkCard,
}: WorldHUDProps) {
  const hudRef = useRef<HTMLDivElement>(null);
  const [compassDirection, setCompassDirection] = useState("");
  // The unified station log (all sections of the institution).
  const [stationsOpen, setStationsOpen] = useState(false);
  const [visitedScenes, setVisitedScenes] = useState<string[]>([]);
  /**
   * The environment card is a table of five readings. On a handset that
   * table is a third of the screen, so it starts folded into a single line
   * (time · weather · the place's pulse) and opens on demand.
   */
  const [environmentOpen, setEnvironmentOpen] = useState(false);
  // Coordinates stay available for diagnostics via the HUD data attribute.
  const showCoordinates = false;

  // Update compass direction
  useEffect(() => {
    setCompassDirection(headingToCardinal(heading));
  }, [heading]);

  // Visited scenes live in local storage — re-read whenever the scene
  // changes so the log always reflects the route the traveller walked.
  useEffect(() => {
    setVisitedScenes(getVisitedScenes());
  }, [currentSceneId]);

  // A handset starts with the readings folded; a desktop keeps them open.
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    setEnvironmentOpen(!window.matchMedia("(pointer: coarse)").matches);
  }, []);

  // Keyboard shortcuts: Escape (exit) and M (mute) are owned by the world
  // component; C is crouch in the controller. The HUD binds no global keys.

  // Announce prompt changes for screen readers
  useEffect(() => {
    if (prompt) {
      const announcement = document.createElement("div");
      announcement.setAttribute("role", "status");
      announcement.setAttribute("aria-live", "polite");
      announcement.setAttribute("aria-atomic", "true");
      announcement.className = "sr-only";
      announcement.textContent = `نقطة تفاعل قريبة: ${prompt.point.labelAr}. اضغط E للتفاعل.`;
      document.body.appendChild(announcement);
      setTimeout(() => announcement.remove(), 3000);
    }
  }, [prompt?.point.id]);

  if (minimized) {
    return (
      <button
        className={styles.minimizedFab}
        onClick={onMaximize}
        aria-label="إظهار واجهة العالم"
        title="إظهار الواجهة"
      >
        <Maximize2 size={20} aria-hidden />
      </button>
    );
  }

  return (
    <div
      ref={hudRef}
      className={`${styles.hud} ${reducedMotion ? styles.reducedMotion : ""}`}
      data-visual="world-hud"
      dir="rtl"
      lang="ar"
      role="region"
      aria-label="واجهة العالم الحي"
    >
      {/* Top-left: Compass & Location */}
      <div className={styles.topLeft} aria-label="البوصلة والموقع">
        <div className={styles.compassCard}>
          <div className={styles.compassRose} aria-hidden>
            <Compass size={28} className={styles.compassNeedle} style={{ transform: `rotate(${(-heading * 180) / Math.PI}deg)` }} />
          </div>
          <div className={styles.compassInfo}>
            <span className={styles.cardinal}>{compassDirection}</span>
            <span className={styles.headingDegrees}>{Math.round(((-heading * 180) / Math.PI + 360) % 360)}°</span>
          </div>
        </div>

        <div className={styles.locationCard}>
          <div className={styles.worldName}>{worldNameAr}</div>
          {areaNameAr && <div className={styles.areaName}>{areaNameAr}</div>}
          {showCoordinates && (
            <div className={styles.coordinates}>
              <span>س: {formatCoord(playerState.position.x)}</span>
              <span>ع: {formatCoord(playerState.position.y)}</span>
              <span>ع: {formatCoord(playerState.position.z)}</span>
            </div>
          )}
        </div>

        {/* The place's own pulse: light, weather and wind — the environment
            is simulated, so the traveller can watch the day move. */}
        {environment && (
          <div
            className={styles.environmentCard}
            data-visual="world-environment"
            data-phase={environment.phase}
            data-weather={environment.weather}
            data-vitality={vitality?.labelAr}
          >
            <button
              type="button"
              className={styles.environmentTitle}
              onClick={() => setEnvironmentOpen((open) => !open)}
              aria-expanded={environmentOpen}
              aria-label="حسّ المكان"
              title="حسّ المكان"
            >
              <Sun size={13} aria-hidden />
              <span>حسّ المكان</span>
              <span className={styles.environmentSummary}>
                {environment.phaseAr} · {environment.weatherAr}
              </span>
              <ChevronDown
                size={14}
                aria-hidden
                className={environmentOpen ? styles.chevronOpen : styles.chevron}
              />
            </button>
            {vitality ? (
              <div className={styles.environmentVitalityLine} data-visual="world-vitality">
                <Sparkles size={11} aria-hidden />
                <span>{vitality.labelAr}</span>
              </div>
            ) : null}
            {environmentOpen ? (
              <>
                <dl className={styles.environmentList}>
                  <div className={styles.environmentRow}>
                    <dt>الوقت</dt>
                    <dd>{environment.phaseAr}</dd>
                  </div>
                  <div className={styles.environmentRow}>
                    <dt>الجو</dt>
                    <dd className={environment.weather === "sandstorm" ? styles.environmentStorm : undefined}>
                      {environment.weatherAr}
                    </dd>
                  </div>
                  <div className={styles.environmentRow}>
                    <dt><Wind size={11} aria-hidden /> الريح</dt>
                    <dd>
                      {environment.windDirectionAr} · {environment.windSpeed.toFixed(1)} م/ث
                    </dd>
                  </div>
                  <div className={styles.environmentRow}>
                    <dt><Eye size={11} aria-hidden /> المدى</dt>
                    <dd>{Math.round(environment.visibility)} م</dd>
                  </div>
                </dl>
                <p className={styles.environmentNote}>بيئة فنية مُعاد بناؤها — وليست وصفًا تاريخيًا.</p>
              </>
            ) : null}
          </div>
        )}
      </div>

      {/* Top-right: Audio & Settings */}
      <div className={styles.topRight} aria-label="الصوت والإعدادات">
        <div className={styles.controlGroup}>
          <button
            className={`${styles.controlButton} ${stationsOpen ? styles.controlButtonActive : ""}`}
            onClick={() => setStationsOpen((open) => !open)}
            aria-label="سجل المحطات"
            aria-expanded={stationsOpen}
            title="سجل المحطات — بيئات السيرة وأقسام المؤسسة"
          >
            <Route size={18} aria-hidden />
            <span className={styles.controlLabel}>المحطات</span>
          </button>

          <button
            className={`${styles.controlButton} ${audio?.muted ? styles.muted : ""}`}
            onClick={onToggleMute}
            aria-label={audio?.muted ? "إلغاء كتم الصوت" : "كتم الصوت"}
            aria-pressed={audio?.muted}
            title={audio?.muted ? "إلغاء كتم الصوت" : "كتم الصوت"}
          >
            {audio?.muted ? <VolumeX size={18} aria-hidden /> : <Volume2 size={18} aria-hidden />}
            {audio !== null && (
              <span className={styles.volumeValue}>{Math.round((audio.volume || 1) * 100)}%</span>
            )}
          </button>

          {onToggleSensoryReduced && (
            <button
              type="button"
              className={`${styles.controlButton} ${sensoryReduced ? styles.controlButtonActive : ""}`}
              onClick={onToggleSensoryReduced}
              aria-label="وضع الحساسية المنخفضة للصوت"
              aria-pressed={sensoryReduced}
              title="Sensory reduced: سرير صوتي + طبقة مكانية واحدة بلا مؤثرات مفاجئة"
              data-visual="world-sensory-reduced"
            >
              <Ear size={18} aria-hidden />
              <span className={styles.controlLabel}>{sensoryReduced ? "صوت مخفّض" : "حساسية"}</span>
            </button>
          )}

          {onToggleSettings && (
            <button
              className={styles.controlButton}
              onClick={onToggleSettings}
              aria-label="إعدادات الرسوميات"
              title={`جودة الرسوميات: ${graphicsTier === "high" ? "عالية" : graphicsTier === "low" ? "منخفضة" : "متوازنة"}`}
            >
              <Settings size={18} aria-hidden />
            </button>
          )}

          {onMinimize && (
            <button
              className={styles.controlButton}
              onClick={onMinimize}
              aria-label="تصغير الواجهة"
              title="تصغير الواجهة"
            >
              <Minimize2 size={18} aria-hidden />
            </button>
          )}
        </div>
      </div>

      {/* Witness Eye: honest procedural audio transparency + live layers */}
      <div
        className={styles.audioTransparency}
        data-visual="world-audio-transparency"
        role="status"
        aria-live="polite"
        aria-label="أصوات بيئية مُولَّدة رقمياً — بلا موسيقى أو كلام أو تلاوة"
      >
        <span className={styles.audioTransparencyTitle}>
          أصوات بيئية مُولَّدة رقمياً — بلا موسيقى أو كلام أو تلاوة
        </span>
        {recitationYielding ? (
          <span className={styles.audioYielding} data-visual="world-audio-yielding">
            مُنسحب أمام التلاوة الموثّقة
          </span>
        ) : (
          <span className={styles.audioLayersLine} data-visual="world-audio-layers">
            {audioLayers.length > 0
              ? audioLayers.slice(0, 5).map((layer) => `${layer.layer}:${layer.id.replace(/^aud\./, "")} (${Math.round(layer.gain * 100)}%)`).join(" · ")
              : "الطبقات النشطة: —"}
          </span>
        )}
      </div>

      {/* Witness Eye: landmark context card (generated interactions for all 75 landmarks) */}
      {landmarkCard && (
        <aside className={styles.landmarkCard} role="region" aria-label={`بطاقة المعلم: ${landmarkCard.title}`} data-visual="world-landmark-card">
          <button
            type="button"
            className={styles.landmarkClose}
            onClick={onCloseLandmarkCard}
            aria-label="إغلاق بطاقة المعلم"
          >
            <X size={16} aria-hidden />
          </button>
          <div className={styles.landmarkEyebrow}>
            <BookOpen size={13} aria-hidden />
            <span>{landmarkCard.subtitle}</span>
          </div>
          <h3 className={styles.landmarkTitle}>{landmarkCard.title}</h3>
          <p className={styles.landmarkNote}>{landmarkCard.noteAr}</p>
          {landmarkCard.eventTitle && (
            <div className={styles.landmarkEvent}>
              <strong>{landmarkCard.eventTitle}</strong>
              {landmarkCard.chapterTitle ? <span> — {landmarkCard.chapterTitle}</span> : null}
              {landmarkCard.eventText ? <p>{landmarkCard.eventText}</p> : null}
              <span className={styles.landmarkSource}>النص من سجل السيرة في المنتج (غير موقّع بشرياً بعد) — بلا إضافة رواية.</span>
            </div>
          )}
          <p className={styles.landmarkDisclosure}>{landmarkCard.disclosure}</p>
        </aside>
      )}

      {/* Unified station log — every immersive surface of the institution */}
      {stationsOpen && (
        <WorldStationsPanel
          currentSceneId={currentSceneId}
          visitedScenes={visitedScenes}
          onNavigate={onNavigate}
          onClose={() => setStationsOpen(false)}
        />
      )}

      {/* Center-bottom: Interaction Prompt */}
      {prompt && (
        <div className={styles.promptContainer} role="status" aria-live="polite" aria-atomic="true">
          <div className={styles.promptCard}>
            <span className={styles.promptIcon} aria-hidden>⟳</span>
            <span className={styles.promptLabel}>{prompt.point.labelAr}</span>
            {prompt.point.descriptionAr && (
              <span className={styles.promptDesc}>{prompt.point.descriptionAr}</span>
            )}
            <span className={styles.promptHint}>اضغط <kbd className={styles.keybind}>E</kbd> للتفاعل</span>
            {/* Touch equivalent of the E key: the prompt itself is tappable. */}
            {onInteract && (
              <button
                type="button"
                className={styles.interactButton}
                onClick={onInteract}
                aria-label={`تفاعل: ${prompt.point.labelAr}`}
                data-visual="world-interact-touch"
              >
                تفاعل
              </button>
            )}
            <div className={styles.promptDistance}>
              {Math.round(prompt.distance)} م
            </div>
          </div>
        </div>
      )}

      {/* Bottom-right: Exit */}
      <div className={styles.bottomRight}>
        <button
          className={styles.exitButton}
          onClick={onExit}
          aria-label="الخروج من العالم الحي"
          title="الخروج (Esc)"
        >
          <LogOut size={18} aria-hidden />
          <span>خروج</span>
        </button>
      </div>

      {/* Help tooltip (hidden by default, shown on ? key or first visit) */}
      <div className={styles.helpTooltip} aria-hidden="true">
        <div className={styles.helpItem}><kbd>WASD</kbd> / <kbd>أسهم</kbd> تحرك</div>
        <div className={styles.helpItem}><kbd>ماوس</kbd> نظر</div>
        <div className={styles.helpItem}><kbd>Shift</kbd> ركض</div>
        <div className={styles.helpItem}><kbd>Ctrl/C</kbd> انحناء</div>
        <div className={styles.helpItem}><kbd>Space</kbd> قفز</div>
        <div className={styles.helpItem}><kbd>E</kbd> تفاعل</div>
        <div className={styles.helpItem}><kbd>M</kbd> كتم/إلغاء كتم</div>
        <div className={styles.helpItem}><kbd>Esc</kbd> خروج</div>
      </div>
    </div>
  );
}

WorldHUD.displayName = "WorldHUD";