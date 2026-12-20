/**
 * Ink Thread loader (section 6) — kids worlds loading.
 *
 * A real-ink line draws itself along a curved path as real work finishes; a
 * skin head (leaf / star / scroll / date / caravan) rides the tip by `transform`
 * only (CSS motion-path is unreliable across browsers — we position with
 * getPointAtLength). Progress is real (`useRealProgress`), smoothed 3.5% per
 * frame, and hard-capped at 8s so a child never waits on a stuck loader (D11).
 *
 * This does NOT replace the adult MigrationLoader ("طريق الهجرة", U0); it is an
 * additional kids/world skin used as Suspense fallbacks inside kids worlds.
 */
import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "../core/useReducedMotion";
import type { WorldSkin } from "../core/worlds.config";
import "./ink-thread.css";

const PATH = "M10 90 C70 10, 130 110, 200 60 S330 10, 390 70";
const SMOOTH = 0.035;
const FORCE_MS = 8000;

export interface InkThreadLoaderProps {
  /** Real progress 0..1 (from useRealProgress). */
  progress: number;
  /** World skin; changes only the head shape, never the path. */
  skin?: WorldSkin | "caravan";
  /** Optional override progressbar label. */
  label?: string;
}

/** The five distinct loader skins (section 6). One SVG head per skin. */
function SkinHead({ skin }: { skin: WorldSkin | "caravan" }) {
  const accent = "var(--w-accent, #C9A24B)";
  switch (skin) {
    case "leaf":
      return (
        <path d="M0 0 C6 -8 14 -8 18 0 C14 8 6 8 0 0 Z" fill={accent} transform="translate(-9 -4)" />
      );
    case "star":
      return (
        <path
          d="M0 -9 L2.6 -2.8 L9 -2.8 L3.8 1.4 L5.9 8 L0 4 L-5.9 8 L-3.8 1.4 L-9 -2.8 L-2.6 -2.8 Z"
          fill={accent}
        />
      );
    case "scroll":
      return (
        <g fill={accent}>
          <rect x="-8" y="-4" width="16" height="8" rx="2" />
          <rect x="-10" y="-6" width="4" height="12" rx="2" />
          <rect x="6" y="-6" width="4" height="12" rx="2" />
        </g>
      );
    case "date":
      return <ellipse cx="0" cy="0" rx="5" ry="8" fill={accent} />;
    case "caravan":
    default:
      return (
        <g fill={accent} transform="scale(0.5)">
          <path d="M-30 0 C-34 -8 -28 -16 -20 -16 C-18 -24 -8 -26 -2 -20 C4 -26 14 -24 16 -16 C24 -16 26 -8 24 0 Z" />
          <path d="M18 -10 C24 -14 26 -20 28 -26 L32 -20 C28 -16 26 -10 22 -6 Z" />
        </g>
      );
  }
}

export function InkThreadLoader({ progress, skin = "caravan", label }: InkThreadLoaderProps) {
  const reduced = useReducedMotion();
  const pathRef = useRef<SVGPathElement>(null);
  const headRef = useRef<SVGGElement>(null);
  const [smooth, setSmooth] = useState(0);
  const [forced, setForced] = useState(false);

  // Slow 3.5%/frame smoothing so a spiky real load never jumps visibly.
  useEffect(() => {
    if (reduced) {
      setSmooth(progress);
      return;
    }
    let raf = 0;
    const tick = () => {
      setSmooth((prev) => {
        const next = Math.abs(progress - prev) < 0.001 ? progress : prev + (progress - prev) * SMOOTH;
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [progress, reduced]);

  // Move the head by transform only.
  useEffect(() => {
    const path = pathRef.current;
    const head = headRef.current;
    if (!path || !head) return;
    const total = path.getTotalLength();
    const point = path.getPointAtLength(total * Math.min(1, Math.max(0, smooth)));
    head.style.transform = `translate(${point.x}px, ${point.y}px)`;
  }, [smooth]);

  // D11: never leave a child on a stuck loader.
  useEffect(() => {
    const t = window.setTimeout(() => setForced(true), FORCE_MS);
    return () => window.clearTimeout(t);
  }, []);

  const clamped = Math.min(1, Math.max(0, forced ? 1 : smooth));
  const pct = Math.round(clamped * 100);

  return (
    <div
      className="kw-loader"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      aria-label={label ?? "جارٍ التحميل"}
      data-kids-loader="true"
      data-skin={skin}
    >
      <svg viewBox="0 0 400 120" className="kw-loader-svg" aria-hidden="true" focusable="false">
        <path className="kw-loader-ghost" d={PATH} />
        <path
          ref={pathRef}
          className="kw-loader-ink"
          pathLength={1}
          style={{ strokeDashoffset: 1 - clamped }}
          d={PATH}
        />
        <g ref={headRef} className="kw-loader-head">
          <SkinHead skin={skin} />
        </g>
      </svg>
      <p className="kw-loader-label">{pct}%</p>
    </div>
  );
}
