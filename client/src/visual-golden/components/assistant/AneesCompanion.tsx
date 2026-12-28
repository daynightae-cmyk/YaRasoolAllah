import { Suspense, lazy, useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { Sparkles, MessageCircleHeart, X } from "lucide-react";
import { useEffectiveMotion } from "@/visual-golden/lib/institution/effective-motion";
import { AneesMascot } from "./AneesMascot";
import styles from "./AneesCompanion.module.css";

// The WebGL charm is a progressive upgrade: the 2D mascot is the same companion
// and stays on screen until the engine chunk arrives, so no route pays for
// Three.js in the shell bundle just because the companion exists.
const Anees3D = lazy(() => import("./Anees3D").then((module) => ({ default: module.Anees3D })));

interface AneesCompanionProps {
  open: boolean;
  busy: boolean;
  ar: boolean;
  section: string;
  label: string;
  onToggle: () => void;
}

const GREETINGS_AR = [
  "السلام عليكم! أنا أنيس، رفيقك في رحاب النور.",
  "سبحان الله! هيا نكتشف قصةً من السيرة معًا.",
  "أهلًا بك! المسني وسأطير معك أينما ذهبت.",
  "اللهم صلِّ على محمد ﷺ — جاهز لسؤالك.",
  "هيا بنا نقرأ آيةً ونتدبّرها سويًا.",
];

const GREETINGS_EN = [
  "As-salamu alaykum! I am Anees, your companion of light.",
  "SubhanAllah! Let us discover a Seerah story together.",
  "Welcome! Touch me and I will fly along with you.",
  "Peace and blessings upon Muhammad ﷺ — ask me anything.",
  "Shall we read a verse and reflect on it together?",
];

interface Burst {
  id: number;
  dx: number;
  dy: number;
  scale: number;
  delay: number;
}

/**
 * «أنيس» as a living, flying companion.
 *
 * A larger, winged «نور» form that idles in a gentle orbit, flies toward the
 * visitor's pointer, can be dragged around with a finger, celebrates a tap with
 * a burst of golden stars and a greeting, and still opens the real assistant.
 * All flight is one small rAF loop (paused off-screen / hidden tab), disabled
 * under reduced motion, and the mascot itself degrades to SVG without WebGL.
 */
export function AneesCompanion({ open, busy, ar, section, label, onToggle }: AneesCompanionProps) {
  const effectiveMotion = useEffectiveMotion();
  const reduced = effectiveMotion === "reduced";
  const size = 132;

  const nodeRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const posRef = useRef({ x: 0, y: 0 });
  const targetRef = useRef({ x: 0, y: 0 });
  const followUntilRef = useRef(0);
  // The bottom of the safe corridor: a dock (world dock or the institution
  // mobile nav) is never crossed, even by the idle figure-eight wander.
  const safeBottomRef = useRef(0);
  const dragRef = useRef<{ id: number; dx: number; dy: number; moved: boolean } | null>(null);
  const suppressClickRef = useRef(false);
  const homeRef = useRef({ x: 0, y: 0, scale: 1 });

  const [celebrating, setCelebrating] = useState(false);
  // Set while a surface that owns the whole viewport (an open 3D interior)
  // asks the companion to stand aside — it fades out and stops taking taps.
  const [yielded, setYielded] = useState(false);
  const [bubble, setBubble] = useState(false);
  // -1 so the first tap shows the first greeting rather than the second.
  const [greeting, setGreeting] = useState(-1);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const celebrationTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bubbleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const greetings = ar ? GREETINGS_AR : GREETINGS_EN;

  const measureHome = useCallback(() => {
    if (typeof window === "undefined") return;
    // A surface that owns the viewport (e.g. the open 3D sources treasury)
    // can ask the companion to yield. Only a marker that is actually rendered
    // counts, so a media-query-hidden marker yields on the screens it targets.
    const yieldMarker = document.querySelector("[data-anees-yield]");
    if (yieldMarker instanceof HTMLElement) {
      const box = yieldMarker.getBoundingClientRect();
      if (box.width > 0 && box.height > 0) {
        setYielded(true);
        return;
      }
    }
    setYielded(false);
    // A surface may declare where the companion belongs: a zone of pure
    // artwork that carries no control and no text. Parking there keeps the
    // full-viewport compositions free of a floating overlay on their content.
    // A seat smaller than the companion shrinks it rather than spilling over.
    const seat = document.querySelector("[data-anees-park]");
    if (seat instanceof HTMLElement) {
      const rect = seat.getBoundingClientRect();
      if (rect.width >= 60 && rect.height >= 60) {
        const scale = Math.max(0.55, Math.min(1, rect.width / size, rect.height / size));
        homeRef.current = {
          x: Math.round(rect.left + rect.width / 2 - (size * scale) / 2),
          y: Math.round(rect.top + rect.height / 2 - (size * scale) / 2),
          scale,
        };
        return;
      }
    }
    const mobile = window.innerWidth < 720;
    // The Seerah world owns a tall bottom dock, and the institution shell owns
    // the mobile bottom nav. Park above whichever is highest so the companion
    // never sits on top of the visitor's controls.
    const dock = document.querySelector("[data-world-dock]");
    const shellDock = document.querySelector("[data-shell-dock]");
    let dockTop = Number.POSITIVE_INFINITY;
    for (const candidate of [dock, shellDock]) {
      if (candidate instanceof HTMLElement) {
        const rect = candidate.getBoundingClientRect();
        // A media-query-hidden dock still exists in the DOM and reports a
        // zero rect at the top of the page; counting it parked Anees on the
        // header on desktop instead of the bottom corner.
        if (rect.width <= 0 || rect.height <= 0) continue;
        dockTop = Math.min(dockTop, rect.top);
      }
    }
    const bottomGap = mobile ? 14 : 26;
    const baseBottom = window.innerHeight - bottomGap;
    const safeBottom = Math.min(baseBottom, dockTop - 14);
    safeBottomRef.current = safeBottom;
    homeRef.current = {
      x: window.innerWidth - (mobile ? 104 : size) - (mobile ? 14 : 26),
      y: Math.max(12, safeBottom - (mobile ? 106 : size)),
      scale: 1,
    };
  }, [size]);

  // One bounded flight loop: wander near home, or chase the visitor's pointer.
  useEffect(() => {
    if (reduced || typeof window === "undefined") return undefined;
    measureHome();
    posRef.current = { ...homeRef.current };
    targetRef.current = { ...homeRef.current };

    let raf = 0;
    let running = true;
    let last = performance.now();

    const clampTarget = (x: number, y: number) => {
      // Idle wander must never drift into a dock (mobile nav / world dock).
      const safeY = safeBottomRef.current > 0
        ? safeBottomRef.current - size * homeRef.current.scale - 6
        : window.innerHeight - size - 8;
      return {
        x: Math.min(Math.max(8, x), window.innerWidth - size - 8),
        y: Math.min(Math.max(8, y), safeY),
      };
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || dragRef.current) return;
      // Once the visitor reaches Anees, stay still enough to be pressed.
      if (event.target instanceof Element && event.target.closest('[data-anees-companion="true"]')) return;
      const center = { x: posRef.current.x + size / 2, y: posRef.current.y + size / 2 };
      const distance = Math.hypot(event.clientX - center.x, event.clientY - center.y);
      // Anees notices you when you come close, and flies over to say hello.
      if (distance < 340 || followUntilRef.current > performance.now()) {
        followUntilRef.current = performance.now() + 2600;
        targetRef.current = clampTarget(event.clientX - size - 54, event.clientY - size * 0.85);
      }
    };

    const onResize = () => {
      measureHome();
      targetRef.current = clampTarget(targetRef.current.x, targetRef.current.y);
    };

    const tick = (now: number) => {
      if (!running) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (!dragRef.current && now > followUntilRef.current) {
        // Idle flight: a slow figure-eight around the home corner.
        const t = now / 1000;
        targetRef.current = clampTarget(
          homeRef.current.x + Math.cos(t * 0.42) * 44,
          homeRef.current.y + Math.sin(t * 0.63) * 30 - 12,
        );
      }

      // Critically-damped approach — soft, physical, never jumpy.
      const ease = 1 - Math.pow(0.0025, dt);
      posRef.current.x += (targetRef.current.x - posRef.current.x) * ease;
      posRef.current.y += (targetRef.current.y - posRef.current.y) * ease;

      const node = nodeRef.current;
      if (node) {
        const tilt = Math.max(-9, Math.min(9, (targetRef.current.x - posRef.current.x) * 0.06));
        node.style.transform = `translate3d(${posRef.current.x.toFixed(2)}px, ${posRef.current.y.toFixed(2)}px, 0) rotate(${tilt.toFixed(2)}deg) scale(${homeRef.current.scale})`;
      }
      raf = requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
      } else {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibility);
    // The world dock lays out after the first frame; re-measure once it settles
    // and whenever it changes height, so the companion never parks on it.
    const settleTimer = window.setTimeout(() => {
      measureHome();
      targetRef.current = clampTarget(targetRef.current.x, targetRef.current.y);
    }, 450);
    // Routes are lazy: a surface may publish its parking seat long after the
    // shell mounted, and may remove it again on navigation. Watch for both.
    let remeasureTimer: number | null = null;
    const remeasure = () => {
      if (remeasureTimer !== null) window.clearTimeout(remeasureTimer);
      remeasureTimer = window.setTimeout(() => {
        measureHome();
        targetRef.current = clampTarget(targetRef.current.x, targetRef.current.y);
      }, 140);
    };
    const domObserver = typeof MutationObserver !== "undefined"
      ? new MutationObserver(remeasure)
      : null;
    domObserver?.observe(document.body, { childList: true, subtree: true });
    const dock = document.querySelector("[data-world-dock]");
    const dockObserver = dock instanceof HTMLElement && typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(() => {
        measureHome();
        targetRef.current = clampTarget(targetRef.current.x, targetRef.current.y);
      })
      : null;
    dockObserver?.observe(dock as HTMLElement);
    raf = requestAnimationFrame(tick);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.clearTimeout(settleTimer);
      if (remeasureTimer !== null) window.clearTimeout(remeasureTimer);
      domObserver?.disconnect();
      dockObserver?.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [reduced, measureHome, size]);

  // Reduced motion: no flight loop, but the companion still honours a drag and
  // stays inside the viewport on resize instead of snapping to a stale corner.
  useEffect(() => {
    if (!reduced || typeof window === "undefined") return undefined;
    const place = () => {
      measureHome();
      posRef.current = { ...homeRef.current };
      const node = nodeRef.current;
      if (node) {
        node.style.transform = `translate3d(${posRef.current.x.toFixed(2)}px, ${posRef.current.y.toFixed(2)}px, 0) scale(${homeRef.current.scale})`;
      }
    };
    place();
    window.addEventListener("resize", place);
    const domObserver = typeof MutationObserver !== "undefined"
      ? new MutationObserver(place)
      : null;
    domObserver?.observe(document.body, { childList: true, subtree: true });
    return () => {
      window.removeEventListener("resize", place);
      domObserver?.disconnect();
    };
  }, [reduced, measureHome]);

  useEffect(() => {
    return () => {
      if (celebrationTimer.current) clearTimeout(celebrationTimer.current);
      if (bubbleTimer.current) clearTimeout(bubbleTimer.current);
    };
  }, []);

  const celebrate = useCallback(() => {
    setGreeting((value) => (value + 1) % greetings.length);
    setBubble(true);
    setCelebrating(true);
    if (!reduced) {
      const next: Burst[] = Array.from({ length: 14 }, (_, index) => {
        const angle = (index / 14) * Math.PI * 2 + Math.random() * 0.35;
        const distance = 60 + Math.random() * 70;
        return {
          id: Date.now() + index,
          dx: Math.cos(angle) * distance,
          dy: Math.sin(angle) * distance - 20,
          scale: 0.55 + Math.random() * 0.85,
          delay: Math.random() * 90,
        };
      });
      setBursts(next);
    }
    if (celebrationTimer.current) clearTimeout(celebrationTimer.current);
    celebrationTimer.current = setTimeout(() => {
      setCelebrating(false);
      setBursts([]);
    }, 1500);
    if (bubbleTimer.current) clearTimeout(bubbleTimer.current);
    bubbleTimer.current = setTimeout(() => setBubble(false), 7000);
  }, [greetings.length, reduced]);

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    // A previous drag may have ended without a click; never let that stale
    // suppression swallow this fresh tap.
    suppressClickRef.current = false;
    buttonRef.current?.setPointerCapture(event.pointerId);
    dragRef.current = {
      id: event.pointerId,
      dx: event.clientX - posRef.current.x,
      dy: event.clientY - posRef.current.y,
      moved: false,
    };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    const x = event.clientX - drag.dx;
    const y = event.clientY - drag.dy;
    if (!drag.moved && Math.hypot(x - posRef.current.x, y - posRef.current.y) > 7) drag.moved = true;
    if (drag.moved) {
      event.preventDefault();
      const next = {
        x: Math.min(Math.max(4, x), window.innerWidth - size - 4),
        y: Math.min(Math.max(4, y), window.innerHeight - size - 4),
      };
      posRef.current = next;
      targetRef.current = next;
      followUntilRef.current = performance.now() + 1200;
      // Under reduced motion there is no flight loop, so apply it directly.
      if (reduced && nodeRef.current) {
        nodeRef.current.style.transform = `translate3d(${next.x.toFixed(2)}px, ${next.y.toFixed(2)}px, 0) scale(${homeRef.current.scale})`;
      }
    }
  };

  const endDrag = (event: ReactPointerEvent<HTMLButtonElement>, cancelled = false) => {
    const drag = dragRef.current;
    suppressClickRef.current = Boolean(drag?.moved) || cancelled;
    dragRef.current = null;
    if (buttonRef.current?.hasPointerCapture(event.pointerId)) {
      buttonRef.current.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <div
      ref={nodeRef}
      className={styles.flight}
      data-section={section}
      data-open={open ? "true" : "false"}
      data-reduced={reduced ? "true" : "false"}
      data-yielded={yielded ? "true" : "false"}
    >
      <div className={styles.stage}>
        {bursts.map((burst) => (
          <span
            key={burst.id}
            className={styles.star}
            aria-hidden="true"
            style={
              {
                "--dx": `${burst.dx.toFixed(1)}px`,
                "--dy": `${burst.dy.toFixed(1)}px`,
                "--star-scale": burst.scale.toFixed(2),
                animationDelay: `${burst.delay}ms`,
              } as CSSProperties
            }
          >
            ✦
          </span>
        ))}

        <span className={styles.aura} aria-hidden="true" />

        <button
          ref={buttonRef}
          type="button"
          className={styles.charm}
          aria-label={label}
          aria-expanded={open}
          aria-controls="platform-assistant-panel"
          data-anees-companion="true"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={(event) => endDrag(event, true)}
          onClick={() => {
            if (suppressClickRef.current) {
              suppressClickRef.current = false;
              return;
            }
            celebrate();
            onToggle();
          }}
        >
          <Suspense
            fallback={
              <AneesMascot
                size={Math.round(size * 0.92)}
                thinking={busy}
                winged={size >= 64}
                className={styles.mesh}
              />
            }
          >
            <Anees3D size={size} thinking={busy} celebrating={celebrating} className={styles.mesh} />
          </Suspense>
          <span className={styles.hint} aria-hidden="true">
            <Sparkles size={11} /> {ar ? "المسني" : "Touch me"}
          </span>
        </button>

        {bubble && !open ? (
          <div className={styles.bubble} role="status" dir={ar ? "rtl" : "ltr"}>
            <button type="button" className={styles.bubbleClose} onClick={() => setBubble(false)} aria-label={ar ? "إخفاء" : "Dismiss"}>
              <X size={13} />
            </button>
            <p>{greetings[greeting]}</p>
            <button type="button" className={styles.bubbleAction} onClick={onToggle}>
              <MessageCircleHeart size={15} aria-hidden="true" />
              {label}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
