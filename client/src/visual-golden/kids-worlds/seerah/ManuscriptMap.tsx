/**
 * The Manuscript Map (K3, section 7.4) — a scroll that opens onto the
 * chronological journey. Stations are lanterns that light in order; tapping one
 * opens its reverent card. The completion lantern (identity surprise) appears
 * only when every station was actually visited — derived from the real ledger,
 * never painted ahead.
 *
 * Geometry is schematic (a reading scroll, not a survey). Motion: lantern
 * lighting transitions are transform/opacity; the surprise uses one gentle
 * scale-in. Reduced motion: everything lights at once, no transitions.
 */
import { useEffect, useState } from "react";
import { useReducedMotion } from "../core/useReducedMotion";
import { useKidsText } from "../core/i18n";
import { SEERAH_STATIONS, type SeerahStation } from "./seerah-kids.data";
import styles from "./seerah.module.css";

const LIGHT_EVERY_MS = 900;

export interface ManuscriptMapProps {
  /** Station ids already visited this device (real ledger refs). */
  visited: readonly string[];
  onOpen: (stationId: string) => void;
}

export function ManuscriptMap({ visited, onOpen }: ManuscriptMapProps) {
  const reduced = useReducedMotion();
  const { t } = useKidsText();
  const [lit, setLit] = useState(reduced ? SEERAH_STATIONS.length : 0);

  useEffect(() => {
    if (reduced) {
      setLit(SEERAH_STATIONS.length);
      return;
    }
    if (lit >= SEERAH_STATIONS.length) return;
    const timer = window.setTimeout(() => setLit((n) => n + 1), LIGHT_EVERY_MS);
    return () => window.clearTimeout(timer);
  }, [lit, reduced]);

  const allVisited = SEERAH_STATIONS.every((station) => visited.includes(station.id));
  const routePath = SEERAH_STATIONS.map(
    (station, index) => `${index === 0 ? "M" : "L"}${station.x} ${station.y}`,
  ).join(" ");

  return (
    <div className={styles["kw-seerah-map-wrap"]} data-kids-seerah-map="true">
      <svg
        className={styles["kw-seerah-map"]}
        viewBox="0 0 1000 600"
        role="group"
        aria-label={t("seerah.mapAria")}
      >
        {/* The ink route of the journey, drawn as a dashed manuscript line. */}
        <path
          d={routePath}
          fill="none"
          stroke="var(--kw-emerald, #0F5B4A)"
          strokeWidth="3"
          strokeDasharray="6 10"
          strokeLinecap="round"
          opacity="0.75"
        />
        {SEERAH_STATIONS.map((station, index) => (
          <StationLantern
            key={station.id}
            station={station}
            lit={index < lit}
            visited={visited.includes(station.id)}
            onOpen={onOpen}
            labelTemplate={t("seerah.stationAria", { name: station.nameAr })}
          />
        ))}
        {allVisited ? (
          <g
            className={styles["kw-seerah-surprise"]}
            transform="translate(880 90)"
            aria-hidden="true"
          >
            <circle r="26" fill="var(--kw-gold, #C9A24B)" opacity="0.28" />
            <circle r="14" fill="var(--kw-gold, #C9A24B)" />
            <path
              d="M0 -34 L4 -20 L-4 -20 Z M0 34 L4 20 L-4 20 Z M-34 0 L-20 -4 L-20 4 Z M34 0 L20 -4 L20 4 Z"
              fill="var(--kw-gold, #C9A24B)"
              opacity="0.8"
            />
          </g>
        ) : null}
      </svg>
      <p className={styles["kw-seerah-map-note"]} dir="rtl" lang="ar">
        {t("seerah.mapNote")}
      </p>
    </div>
  );
}

interface StationLanternProps {
  station: SeerahStation;
  lit: boolean;
  visited: boolean;
  onOpen: (stationId: string) => void;
  labelTemplate: string;
}

function StationLantern({ station, lit, visited, onOpen, labelTemplate }: StationLanternProps) {
  return (
    <g
      className={`${styles["kw-seerah-map-station"]}`}
      transform={`translate(${station.x} ${station.y})`}
      role="button"
      tabIndex={0}
      aria-label={labelTemplate}
      aria-pressed={visited ? "true" : "false"}
      data-kids-seerah-station={station.id}
      onClick={() => onOpen(station.id)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen(station.id);
        }
      }}
    >
      {/* Lantern: a small hanging lamp of geometry — gold when lit. */}
      <g
        className={styles["kw-seerah-lantern"]}
        data-lit={lit ? "true" : "false"}
      >
        <line
          x1="0"
          y1="-26"
          x2="0"
          y2="-14"
          stroke="var(--kw-night, #0E1A33)"
          strokeWidth="2"
        />
        <path
          d="M-9 -14 L9 -14 L6 8 L-6 8 Z"
          fill={lit ? "var(--kw-gold, #C9A24B)" : "var(--kw-night, #0E1A33)"}
          stroke="var(--kw-night, #0E1A33)"
          strokeWidth="1.4"
        />
        <circle cx="0" cy="-2" r="3.4" fill="var(--kw-ivory, #F6EEDC)" opacity={lit ? 0.95 : 0.4} />
        <path d="M-6 8 L6 8 L4 12 L-4 12 Z" fill="var(--kw-night, #0E1A33)" />
      </g>
      {visited ? (
        <circle cx="14" cy="-18" r="4" fill="var(--kw-emerald, #0F5B4A)" aria-hidden="true" />
      ) : null}
      <text
        className={styles["kw-seerah-map-label"]}
        y="34"
        textAnchor="middle"
        fontSize="22"
        aria-hidden="true"
      >
        {station.nameAr}
      </text>
    </g>
  );
}
