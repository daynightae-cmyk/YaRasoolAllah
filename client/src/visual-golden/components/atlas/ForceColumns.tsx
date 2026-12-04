import { useMemo } from "react";
import type { CSSProperties } from "react";
import type { CampaignForces } from "@/visual-golden/data/living-atlas";
import styles from "./ForceColumns.module.css";

/**
 * Schematic force columns for the 2.5D plate theatre.
 *
 * These are anonymous dots of light on the illustration surface — never
 * people, never a counted army, never a charge. They appear only in the
 * phases whose source describes that side being at that place, drift slowly
 * in a standing→advance→re-form loop, and freeze entirely under
 * prefers-reduced-motion. The legend keeps the reported strengths attributed;
 * the plate itself never draws a number or a unit.
 */

interface Props {
  forces: CampaignForces;
  phaseId: string;
  show: boolean;
  reduced: boolean;
}

const SAMPLES = 6;

type Point = { x: number; y: number };

/** Distribute `count` points evenly (arc-length) along a polyline, inset from
 *  the endpoints so the column reads as a body rather than two corner dots. */
function sampleAlong(points: Point[], count: number): Point[] {
  if (points.length === 0) return [];
  if (points.length === 1) return Array.from({ length: count }, () => points[0]);
  if (count <= 1) return [points[0]];

  const segs: number[] = [];
  let total = 0;
  for (let i = 0; i < points.length - 1; i += 1) {
    const d = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
    segs.push(d);
    total += d;
  }
  if (total === 0) return Array.from({ length: count }, () => points[0]);

  const out: Point[] = [];
  for (let k = 0; k < count; k += 1) {
    const t = (0.08 + 0.84 * (k / (count - 1))) * total;
    let acc = 0;
    let seg = 0;
    while (seg < segs.length - 1 && acc + segs[seg] < t) {
      acc += segs[seg];
      seg += 1;
    }
    const segLen = segs[seg] || 1;
    const local = Math.min(1, Math.max(0, (t - acc) / segLen));
    const a = points[seg];
    const b = points[seg + 1] ?? points[seg];
    out.push({ x: a.x + (b.x - a.x) * local, y: a.y + (b.y - a.y) * local });
  }
  return out;
}

/** A small four-dot stand where a camp-only column rests. */
function campRing(at: Point): Point[] {
  return [
    { x: at.x - 1.7, y: at.y - 1.2 },
    { x: at.x + 1.7, y: at.y - 1.4 },
    { x: at.x - 1.4, y: at.y + 1.3 },
    { x: at.x + 1.5, y: at.y + 1.1 },
  ];
}

export function ForceColumns({ forces, phaseId, show, reduced }: Props) {
  const sideIndex = useMemo(
    () => new Map(forces.sides.map((side, index) => [side.id, index])),
    [forces.sides],
  );

  const visible = useMemo(
    () => forces.columns.filter((column) => column.phases.includes(phaseId)),
    [forces.columns, phaseId],
  );

  if (!show || visible.length === 0) return null;

  return (
    <div
      className={`${styles.layer} ${reduced ? styles.still : ""}`}
      aria-hidden="true"
      data-visual="atlas-force-columns"
    >
      <svg className={styles.routes} viewBox="0 0 100 100" preserveAspectRatio="none">
        {visible.map((column) => {
          if (!column.route) return null;
          return (
            <polyline
              key={`route-${column.id}`}
              className={styles.route}
              data-side={sideIndex.get(column.sideId) ?? 0}
              points={column.route.map((point) => `${point.x},${point.y}`).join(" ")}
            />
          );
        })}
      </svg>

      {visible.map((column) => {
        const side = sideIndex.get(column.sideId) ?? 0;
        const dots = column.route
          ? sampleAlong(column.route, SAMPLES)
          : column.campAt
            ? campRing(column.campAt)
            : [];
        return dots.map((point, index) => {
          // A gentle forward drift; alternate the phase so a column shimmers
          // instead of marching in lockstep. Values are decorative motion only.
          const fx = index % 2 === 0 ? 3 : -2;
          const fy = ((index % 3) - 1) * 1.5;
          const style: CSSProperties & Record<"--fx" | "--fy", string> = {
            left: `${point.x}%`,
            top: `${point.y}%`,
            animationDelay: `${(index * 0.55 + side * 0.4).toFixed(2)}s`,
            "--fx": `${fx}px`,
            "--fy": `${fy}px`,
          };
          return (
            <span
              key={`${column.id}-${index}`}
              className={styles.dot}
              data-side={side}
              style={style}
            />
          );
        });
      })}
    </div>
  );
}
