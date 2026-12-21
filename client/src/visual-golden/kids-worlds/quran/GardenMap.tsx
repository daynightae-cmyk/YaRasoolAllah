/**
 * The Garden Map (K4, layout «gates-garden») — an oasis of six gates on a
 * winding leaf path. Each gate shows its surah name and ayah count from the
 * governed chapter registry; tapping a gate opens its reading card.
 *
 * Completion is a real ledger fact: a gate blooms only when its surah is
 * memorized in the ledger (`completed`), and the large rare flower opens
 * only when every gate is done — never painted ahead.
 *
 * Geometry is schematic. Motion: transform/opacity only (bloom scale-in),
 * guarded for reduced motion.
 */
import { useKidsText } from "../core/i18n";
import { QURAN_GATES, arabicDigits, type QuranGate } from "./quran-kids.data";
import { RareFlower } from "./RareFlower";
import styles from "./quran.module.css";

export interface GardenMapProps {
  /** Surah numbers completed in the real ledger (`ayah.memorized` uniq). */
  completed: readonly number[];
  onOpen: (surah: number) => void;
}

export function GardenMap({ completed, onOpen }: GardenMapProps) {
  const { t } = useKidsText();
  const allDone = QURAN_GATES.every((gate) => completed.includes(gate.surah));
  const path = QURAN_GATES.map(
    (gate, index) => `${index === 0 ? "M" : "L"}${gate.x} ${gate.y}`,
  ).join(" ");

  return (
    <div className={styles["kw-quran-map-wrap"]} data-kids-quran-map="true">
      <svg
        className={styles["kw-quran-map"]}
        viewBox="0 0 1000 560"
        role="group"
        aria-label={t("quran.mapAria")}
      >
        {/* The garden's leaf-dashed path in mushaf order. */}
        <path
          d={path}
          fill="none"
          stroke="var(--w-accent, #2F7D3A)"
          strokeWidth="4"
          strokeDasharray="2 14"
          strokeLinecap="round"
          opacity="0.55"
        />
        {/* Garden grass tufts (static geometry). */}
        {[
          [80, 500],
          [250, 520],
          [500, 500],
          [760, 520],
          [930, 500],
        ].map(([gx, gy]) => (
          <path
            key={`${gx}-${gy}`}
            d={`M${gx} ${gy} q-4 -18 -10 -24 M${gx} ${gy} q0 -20 2 -28 M${gx} ${gy} q5 -16 12 -22`}
            stroke="var(--kw-leaf, #5FA85A)"
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
            opacity="0.8"
          />
        ))}
        {QURAN_GATES.map((gate) => (
          <SurahGate
            key={gate.id}
            gate={gate}
            done={completed.includes(gate.surah)}
            onOpen={onOpen}
            labelTemplate={t("quran.surahAria", { name: gate.nameAr })}
          />
        ))}
        {allDone ? (
          <g className={styles["kw-quran-map-bloom"]} transform="translate(500 46)" data-kids-quran-map-bloom="true">
            <RareFlower className={styles["kw-quran-map-bloom-flower"]} size={84} />
            <path
              d="M0 44 Q-8 66 0 84 M0 58 Q-18 54 -26 44 M0 70 Q18 64 26 56"
              stroke="var(--kw-leaf, #5FA85A)"
              strokeWidth="4"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        ) : null}
      </svg>
      <p className={styles["kw-quran-map-note"]} dir="rtl" lang="ar">
        {t("quran.mapNote")}
      </p>
    </div>
  );
}

interface SurahGateProps {
  gate: QuranGate;
  done: boolean;
  onOpen: (surah: number) => void;
  labelTemplate: string;
}

function SurahGate({ gate, done, onOpen, labelTemplate }: SurahGateProps) {
  const { t } = useKidsText();
  return (
    <g
      className={styles["kw-quran-map-gate"]}
      transform={`translate(${gate.x} ${gate.y})`}
      role="button"
      tabIndex={0}
      aria-label={labelTemplate}
      aria-pressed={done ? "true" : "false"}
      data-kids-quran-surah={String(gate.surah)}
      data-done={done ? "true" : "false"}
      onClick={() => onOpen(gate.surah)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen(gate.surah);
        }
      }}
    >
      {/* Garden gate arch — ivory posts, green door, gold trim. */}
      <path
        d="M-34 34 L-34 -8 Q-34 -40 0 -50 Q34 -40 34 -8 L34 34 Z"
        fill="var(--kw-ivory, #F6EEDC)"
        stroke="var(--w-accent, #2F7D3A)"
        strokeWidth="3"
      />
      <path
        d="M-22 34 L-22 -4 Q-22 -27 0 -35 Q22 -27 22 -4 L22 34 Z"
        fill="var(--w-accent, #2F7D3A)"
        opacity="0.85"
      />
      <line x1="0" y1="-35" x2="0" y2="34" stroke="var(--kw-gold, #C9A24B)" strokeWidth="1.6" opacity="0.7" />
      {/* Two leaves crowning the gate. */}
      <path
        d="M-30 -36 C-22 -48 -8 -50 0 -46 C-10 -40 -20 -36 -30 -36 Z"
        fill="var(--kw-leaf, #5FA85A)"
      />
      <path
        d="M30 -36 C22 -48 8 -50 0 -46 C10 -40 20 -36 30 -36 Z"
        fill="var(--kw-leaf, #5FA85A)"
      />
      {done ? (
        <g className={styles["kw-quran-gate-bloom"]} transform="translate(-22 -96)" data-kids-quran-gate-flower="true">
          <RareFlower className={styles["kw-quran-gate-bloom-flower"]} size={44} />
        </g>
      ) : null}
      <text
        className={styles["kw-quran-map-label"]}
        y="62"
        textAnchor="middle"
        fontSize="24"
        aria-hidden="true"
      >
        {gate.nameAr}
      </text>
      <text
        className={styles["kw-quran-map-count"]}
        y="86"
        textAnchor="middle"
        fontSize="16"
        aria-hidden="true"
      >
        {t("quran.surahMeta", { count: arabicDigits(gate.ayahCount) })}
      </text>
    </g>
  );
}
