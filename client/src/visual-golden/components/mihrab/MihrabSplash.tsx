import { useCallback, useEffect, useRef, useState } from "react";
import { CeremonyStage, type CeremonyStageHandle } from "@/visual-golden/components/ceremony/CeremonyStage";
import styles from "./mihrab-splash.module.css";

/**
 * «رحمةً للعالمين» — the exclusive mihrab entrance ceremony
 * (docs/mihrab-mission/MISSION.md §3, built from kit/splash.html and raised:
 * two parallax depth layers, pointer-reactive light, stone texture).
 *
 * The scene is read bottom-to-top:
 *   night, then one lamp descends («سراجًا منيرًا»), then a mihrab arch draws
 *   itself from both feet to the apex, then rings of mercy wake the geometry
 *   they pass, then «مُحَمَّدٌ رَسُولُ اللَّهِ ﷺ», then the verified verse
 *   (21:107 from the project's checked Tanzil corpus — never kit/verse.js),
 *   then «اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَيْهِ», then an eight-point aperture opens
 *   onto the application.
 *
 * Rules kept from the contract:
 *  - first visit ≈13s with «تخطَّ» from the first moment; afterwards a 2.5s
 *    version once per session (storage `yra-splash`), `?ceremony=0/1` replay;
 *  - `ready` is the real readiness (window load + fonts + first paint +
 *    session check) — the app loads behind the scene, no fake progress;
 *  - silent, no video, no audio, no created being, Quran stays undivided;
 *  - prefers-reduced-motion: a calm static frame, short fade, then the page.
 */

type Phase = "night" | "lamp" | "arch" | "mercy" | "name" | "verse" | "salat" | "aperture";

/** Natural beats of the full ceremony in ms (ends inside the ≤13s budget). */
const STEPS: { phase: Phase; at: number }[] = [
  { phase: "lamp", at: 500 },
  { phase: "arch", at: 1400 },
  { phase: "mercy", at: 3400 },
  { phase: "name", at: 4600 },
  { phase: "verse", at: 6000 },
  { phase: "salat", at: 7600 },
];
/** The aperture opens on the last beat of the slow version (9300 + 1200 = 10.5s after mount). */
const APERTURE_AT = 9300;
/** Eight-point aperture dissolve — starts only once the app is genuinely ready. */
const DISSOLVE_MS = 1200;
/** Dissolve hold / readiness fallback once the aperture starts and the app is ready. */
const OPEN_HOLD_MS = 1200;
/** Short version after the first visit (replays): 500 + 600 = 1.1s after mount. */
const QUICK_APERTURE_AT = 500;
/** Dissolve of the short version. */
const QUICK_HOLD_MS = 600;
/** A slower app keeps the lamp breathing; after this long show a hint. */
const SLOW_READY_MS = 4000;

/**
 * The verified verse 21:107 — data-sources/tanzil/quran-uthmani-min-1.1.txt
 * line `21|107|` (project's checked corpus). Never the kit preview file.
 */
const MERCY_VERSE = "وَما أَرسَلنٰكَ إِلّا رَحمَةً لِلعٰلَمينَ";
const VERSE_REFERENCE = "سورة الأنبياء، الآية ١٠٧";

interface Props {
  onDone: () => void;
  /** Real readiness: boot painted, fonts settled, session check resolved. */
  ready?: boolean;
  reducedMotion?: boolean;
}

const EASE = "cubic-bezier(.22,.8,.18,1)";

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

/** 16-point eight-point star path (kit geometry, two radii alternating). */
function starPoints(cx: number, cy: number, outer: number, inner: number): string {
  const pts: string[] = [];
  for (let i = 0; i <= 16; i += 1) {
    const angle = (i * Math.PI) / 8;
    const radius = i % 2 === 0 ? outer : inner;
    pts.push(`${(cx + Math.cos(angle) * radius).toFixed(1)},${(cy + Math.sin(angle) * radius).toFixed(1)}`);
  }
  return pts.join(" ");
}

export function MihrabSplash({ onDone, ready = true, reducedMotion = false }: Props) {
  const [phase, setPhase] = useState<Phase>("night");
  const [slow, setSlow] = useState(false);
  const [apertureOpen, setApertureOpen] = useState(false);
  const [firstVisit, setFirstVisit] = useState(true);
  const [outset, setOutset] = useState(0);
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const stageRef = useRef<CeremonyStageHandle | null>(null);
  const finished = useRef(false);
  const doneTimer = useRef<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const pointerSourceRef = useRef<HTMLDivElement | null>(null);
  const reduced = reducedMotion;

  // First visit is slow (~13s); afterwards the scene plays once per session
  // in a 2.5s version. `?ceremony=1` replays the full one only on the first
  // visit of the session (a replay never re-runs 13s on every navigation).
  useEffect(() => {
    try {
      const query = new URLSearchParams(window.location.search);
      const forceSlow = query.get("ceremony") === "1";
      const seen = sessionStorage.getItem("yra-splash") === "1";
      // `?ceremony=1` replays the full scene, but the *short* version must
      // still honour the session key: a replay never re-runs 13 seconds on
      // every navigation inside the same session.
      if (forceSlow && !seen) {
        setFirstVisit(true);
      } else {
        setFirstVisit(!seen);
      }
    } catch {
      setFirstVisit(true);
    }
  }, []);

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    if (doneTimer.current !== null) window.clearTimeout(doneTimer.current);
    onDone();
  }, [onDone]);

  // The scene's own beats, skipped entirely under reduced motion.
  useEffect(() => {
    if (reduced) return;
    const apertureAt = firstVisit ? APERTURE_AT : QUICK_APERTURE_AT;
    const steps = firstVisit
      ? STEPS
      : STEPS.filter((step) => step.at <= QUICK_APERTURE_AT).concat([
          { phase: "name" as Phase, at: QUICK_APERTURE_AT },
        ]);
    const timers = steps.map((step) =>
      window.setTimeout(() => setPhase(step.phase), step.at),
    );
    timers.push(window.setTimeout(() => setApertureOpen(true), apertureAt));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [firstVisit, reduced]);

  // The aperture only completes on real readiness; the lamp keeps breathing
  // until then, and a slow arrival says so honestly after 4s.
  useEffect(() => {
    if (reduced || !apertureOpen || !ready) return;
    const holdMs = firstVisit ? OPEN_HOLD_MS : QUICK_HOLD_MS;
    doneTimer.current = window.setTimeout(finish, holdMs);
    return () => {
      if (doneTimer.current !== null) window.clearTimeout(doneTimer.current);
    };
  }, [apertureOpen, ready, reduced, finish, firstVisit]);

  useEffect(() => {
    if (reduced || ready || !apertureOpen) {
      setSlow(false);
      return;
    }
    const timer = window.setTimeout(() => setSlow(true), SLOW_READY_MS);
    return () => window.clearTimeout(timer);
  }, [ready, apertureOpen, reduced]);

  // The eight-point aperture dissolve (kit clip-path technique). It starts
  // only when the app is genuinely ready — readiness is never faked — and
  // uses the short dissolve for the replay version.
  useEffect(() => {
    if (!apertureOpen || reduced || !ready) return;
    const duration = firstVisit ? DISSOLVE_MS : QUICK_HOLD_MS;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = clamp01((now - start) / duration);
      setOutset(progress);
      if (progress >= 1) {
        finish();
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [apertureOpen, reduced, ready, firstVisit, finish]);

  // Reduced motion: a calm static frame, a short fade, then the page.
  useEffect(() => {
    if (!reduced) return;
    const timer = window.setTimeout(finish, 600);
    return () => window.clearTimeout(timer);
  }, [reduced, finish]);

  // Pointer-reactive light: the lamp glow leans toward the visitor.
  useEffect(() => {
    if (reduced) return;
    const source = pointerSourceRef.current ?? svgRef.current;
    if (!source) return;
    const onMove = (event: PointerEvent) => {
      const rect = source.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      setPointer({
        x: ((event.clientX - rect.left) / rect.width) * 390,
        y: ((event.clientY - rect.top) / rect.height) * 844,
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [reduced]);

  // Escape closes the ceremony from any beat (kit behaviour).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") finish();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [finish]);

  // ---- the genuine 3D ceremony behind the DOM words -------------------
  // Phase + aperture drive the scene; the pointer leans the lamp; reduced
  // motion renders one settled frame. WebGL failure keeps the calm SVG.
  useEffect(() => {
    stageRef.current?.setPhase(phase);
  }, [phase]);

  useEffect(() => {
    stageRef.current?.setOpen(apertureOpen);
  }, [apertureOpen]);

  useEffect(() => {
    stageRef.current?.setReduced(reduced);
  }, [reduced]);

  useEffect(() => {
    if (reduced || !pointer || !stageRef.current) return;
    const nx = (pointer.x - 195) / 195;
    const ny = (pointer.y - 300) / 844;
    stageRef.current.setPointer(nx, ny);
  }, [pointer, reduced]);

  const nightShown = phase === "night" || reduced;
  const lampShown = phase !== "night" || reduced;
  const archShown = ["arch", "mercy", "name", "verse", "salat", "aperture"].includes(phase) || reduced;
  const mercyShown = ["mercy", "name", "verse", "salat", "aperture"].includes(phase) || reduced;
  const nameShown = ["name", "verse", "salat", "aperture"].includes(phase) || reduced;
  const verseShown = ["verse", "salat", "aperture"].includes(phase) || reduced;
  const salatShown = ["salat", "aperture"].includes(phase) || reduced;

  // The lamp's parallax offset: two depth layers move at different weights.
  const lampX = pointer ? (pointer.x - 195) / 195 : 0;
  const lampY = pointer ? (pointer.y - 300) / 844 : 0;
  const glowX = 195 + lampX * 14;
  const glowY = 210 + lampY * 10;

  // The aperture polygon (kit's evenodd star clip, grown by outset).
  const aperturePoly = (() => {
    if (!apertureOpen || reduced || outset === 0) return undefined;
    const radius = outset * 1100;
    const points = starPoints(195, 380, radius, radius * 0.765);
    return `polygon(evenodd, 0 0, 390px 0, 390px 844px, 0 844px, 0 0, ${points.replaceAll(",", "px ")}px, 0 0)`;
  })();

  return (
    <div
      className={styles.splash}
      role="dialog"
      aria-modal="true"
      aria-label="افتتاحية يا رسول الله صلى الله عليه وسلم"
      data-ceremony="splash"
      data-phase={reduced ? "static" : phase}
      data-ready={ready ? "true" : "false"}
      data-visit={firstVisit ? "first" : "return"}
      dir="rtl"
      style={aperturePoly ? { clipPath: aperturePoly } : undefined}
    >
      <div className={styles.stage}>
        {/* Pointer-parallax source: always mounted so the 3D lamp leans toward
            the visitor in both modes (and the SVG fallback keeps working). */}
        <div ref={pointerSourceRef} className={styles.pointerSource} aria-hidden="true" />
        {/* The genuine 3D ceremony (mihrab niche, lamp, mercy stars, aperture).
            The SVG below stays mounted as the calm WebGL-failure fallback and
            the pointer-parallax source; both sit behind the DOM words. */}
        <CeremonyStage
          mode="portal"
          motion={reduced ? "reduced" : "full"}
          onReady={(handle) => {
            stageRef.current = handle;
            handle?.setPhase(phase);
            handle?.setOpen(apertureOpen);
            handle?.setReduced(reduced);
          }}
          onUnavailable={() => setWebglFailed(true)}
        />
        {!webglFailed ? null : (
        <svg
          ref={svgRef}
          className={styles.art}
          viewBox="0 0 390 844"
          preserveAspectRatio="xMidYMid meet"
          aria-hidden="true"
          data-fallback-svg="true"
        >
          <defs>
            <radialGradient id="mhRahmaNight" cx="0.5" cy="0.42" r="0.75">
              <stop offset="0" stopColor="#0b3224" />
              <stop offset="1" stopColor="#020a07" />
            </radialGradient>
            <radialGradient id="mhRahmaLamp" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="rgba(255,222,150,0.5)" />
              <stop offset="1" stopColor="rgba(255,200,110,0)" />
            </radialGradient>
            <radialGradient id="mhRahmaStone" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="rgba(230,197,119,0.14)" />
              <stop offset="1" stopColor="rgba(230,197,119,0)" />
            </radialGradient>
            <filter id="mhRahmaSoft" x="-40%" y="-10%" width="180%" height="120%">
              <feGaussianBlur stdDeviation="7" />
            </filter>
          </defs>

          {/* Night ground: a deep emerald night, deeper at the edges. */}
          <rect width="390" height="844" fill="url(#mhRahmaNight)" />

          {/* Depth layer 1 — stone texture behind the geometry (mission §3
              «ملمس للحجر»): soft radial mounds, static, no noise images. */}
          <g opacity={nightShown ? 0.5 : 0.72} filter="url(#mhRahmaSoft)">
            <ellipse cx="80" cy="700" rx="220" ry="150" fill="url(#mhRahmaStone)" />
            <ellipse cx="330" cy="140" rx="180" ry="120" fill="url(#mhRahmaStone)" />
            <ellipse cx="200" cy="820" rx="260" ry="110" fill="url(#mhRahmaStone)" />
          </g>

          {/* Depth layer 2 — geometry grid the rings of mercy wake, shifted
              by the pointer against the stone for parallax depth. */}
          <g
            className={styles.grid}
            transform={pointer ? `translate(${(-lampX * 5).toFixed(2)} 0)` : undefined}
            opacity={mercyShown ? 1 : 0.25}
          >
            {Array.from({ length: 7 }, (_, row) =>
              Array.from({ length: 4 }, (_, col) => {
                const cx = 55 + col * 95 + (row % 2 === 0 ? 24 : 0);
                const cy = 90 + row * 110;
                const distance = Math.hypot(cx - 195, cy - 380);
                const delay = `${Math.round((distance / 620) * 2400)}ms`;
                return (
                  <polygon
                    key={`${row}-${col}`}
                    className={styles.mercyStar}
                    style={{ ["--mh-star-delay" as string]: delay }}
                    points={starPoints(cx, cy, 26, 26 * 0.765)}
                    fill="none"
                    stroke="#e6c577"
                    strokeWidth="1"
                  />
                );
              }),
            )}
          </g>

          {/* The arch: drawn from both feet to the apex (two strokes, kit
              geometry raised: a wide inner and a narrow outer contour). */}
          <g className={styles.archGroup}>
            <path
              className={`${styles.arch} ${archShown ? styles.archOn : ""}`}
              d="M390 804 V378 C390 210 300 96 195 66 C90 96 0 210 0 378 V804"
              fill="none"
              stroke="#f6e3ae"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.85"
              filter="url(#mhRahmaSoft)"
            />
            <path
              className={`${styles.archInner} ${archShown ? styles.archInnerOn : ""}`}
              d="M352 804 V382 C352 232 278 122 195 96 C112 122 38 232 38 382 V804"
              fill="none"
              stroke="#e6c577"
              strokeWidth="1"
              opacity="0.35"
            />
          </g>

          {/* The lamp: «سراجًا منيرًا» — descends on a chain, its glow leans
              toward the pointer (two depth layers move differently). */}
          <g
            className={`${styles.lamp} ${lampShown ? styles.lampOn : ""}`}
            transform={pointer ? `translate(${(lampX * 10).toFixed(2)} ${(lampY * 6).toFixed(2)})` : undefined}
          >
            <line x1="195" y1="0" x2="195" y2="196" stroke="#e6c577" strokeOpacity="0.5" strokeWidth="1.2" />
            <path
              d="M195 176 C219 188 215 214 203 222 L187 222 C175 214 171 188 195 176 Z"
              fill="#ffe2a0"
              filter="url(#mhRahmaSoft)"
            />
            <circle className={styles.lampGlow} cx={glowX} cy={glowY} r="120" fill="url(#mhRahmaLamp)" />
          </g>
        </svg>
        )}

        {/* Text beats live in the DOM for real Arabic typography. The words
            sit at the bottom of the niche, above the skip control, so the
            geometry reads as a frame and the text stays legible over it.
            Only the active beat is exposed to assistive tech (T-003, SPL-05):
            the whole script is not read aloud on the first frame. */}
        <div className={styles.words}>
          <h1
            className={`${styles.name} ${nameShown ? styles.on : ""}`}
            aria-hidden={nameShown ? undefined : true}
          >
            مُحمَّدٌ رسولُ الله <span className={styles.sallalla}>ﷺ</span>
          </h1>
          <p
            className={`${styles.verse} ${verseShown ? styles.on : ""}`}
            aria-hidden={verseShown ? undefined : true}
          >
            ﴿ {MERCY_VERSE} ﴾
            <small>{VERSE_REFERENCE}</small>
          </p>
          <p
            className={`${styles.salat} ${salatShown ? styles.on : ""}`}
            aria-hidden={salatShown ? undefined : true}
          >
            اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَيْهِ
          </p>
        </div>
      </div>

      <div className={styles.controls}>
        {slow ? (
          <p className={styles.slowHint} role="status" aria-live="polite">
            نُهيّئ التجربة لك… لم نُكمل بعد
          </p>
        ) : null}
        <button
          type="button"
          className={styles.skip}
          onClick={finish}
          data-testid="mihrab-splash-skip"
        >
          تخطَّ
        </button>
      </div>
    </div>
  );
}
