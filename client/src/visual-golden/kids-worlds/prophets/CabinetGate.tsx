/**
 * The Cabinet Gate (K5) — the entrance to the children's Prophets world,
 * «خزانة الحكايات» (Story Cabinet).
 *
 * A wooden cabinet with two paper-cut panels, over the verse about the
 * stories themselves — verbatim from the governed corpus (سورة يوسف ١٢:١١١).
 * Then a single «ادخل» button opens the cabinet. No timers, no counters.
 *
 * Geometry is wood, paper layers and handles only (R1 — no being).
 */
import { useKidsText } from "../core/i18n";
import { getGatePhrase } from "./prophets-kids.data";
import styles from "./prophets.module.css";
import { KidsWorld3D } from "../three/KidsWorld3D";

export interface CabinetGateProps {
  onEnter: () => void;
}

export function CabinetGate({ onEnter }: CabinetGateProps) {
  const { t } = useKidsText();
  const phrase = getGatePhrase();

  return (
    <section
      className={styles["kw-prophets-gate"]}
      aria-label={t("prophets.gateAria")}
      data-kids-prophets-gate="true"
    >
      <KidsWorld3D world="prophets" />
      <CabinetDoors />
      <div className={styles["kw-prophets-gate-inner"]}>
        {phrase ? (
          <p className={styles["kw-prophets-gate-phrase"]} dir="rtl" lang="ar">
            {phrase}
          </p>
        ) : null}
        <button type="button" className={styles["kw-prophets-gate-enter"]} onClick={onEnter}>
          {t("prophets.enter")}
        </button>
      </div>
    </section>
  );
}

/** Two cabinet doors with paper panels and brass handles — pure geometry. */
function CabinetDoors() {
  return (
    <svg
      className={styles["kw-prophets-doors"]}
      viewBox="0 0 1000 360"
      preserveAspectRatio="xMidYMax meet"
      aria-hidden="true"
      focusable="false"
    >
      {/* cabinet crown */}
      <path d="M120 360 L120 96 Q120 52 180 40 L820 40 Q880 52 880 96 L880 360 Z" fill="var(--w-accent, #9A5B1F)" opacity="0.9" />
      <path d="M148 360 L148 104 Q148 72 196 62 L804 62 Q852 72 852 104 L852 360 Z" fill="var(--w-ink, #3B2410)" opacity="0.85" />
      {/* left door */}
      <rect x="168" y="86" width="322" height="254" rx="10" fill="var(--kw-sand, #E9D8B4)" />
      <rect x="196" y="112" width="266" height="202" rx="6" fill="none" stroke="var(--w-accent, #9A5B1F)" strokeWidth="3" strokeDasharray="10 8" opacity="0.7" />
      {/* right door */}
      <rect x="510" y="86" width="322" height="254" rx="10" fill="var(--kw-sand, #E9D8B4)" />
      <rect x="538" y="112" width="266" height="202" rx="6" fill="none" stroke="var(--w-accent, #9A5B1F)" strokeWidth="3" strokeDasharray="10 8" opacity="0.7" />
      {/* center seam */}
      <line x1="500" y1="86" x2="500" y2="340" stroke="var(--w-ink, #3B2410)" strokeWidth="3" opacity="0.6" />
      {/* brass handles */}
      <circle cx="474" cy="214" r="9" fill="var(--kw-gold, #C9A24B)" />
      <circle cx="526" cy="214" r="9" fill="var(--kw-gold, #C9A24B)" />
      <rect x="468" y="224" width="12" height="30" rx="6" fill="var(--kw-gold, #C9A24B)" opacity="0.9" />
      <rect x="520" y="224" width="12" height="30" rx="6" fill="var(--kw-gold, #C9A24B)" opacity="0.9" />
      {/* paper-cut leaves on the doors (abstract decor, no being) */}
      <path d="M250 290 C268 262 306 254 330 264 C310 286 280 296 250 290 Z" fill="var(--kw-leaf, #5FA85A)" opacity="0.85" />
      <path d="M700 290 C682 262 644 254 620 264 C640 286 670 296 700 290 Z" fill="var(--kw-leaf, #5FA85A)" opacity="0.85" />
      <path d="M330 150 l4 9 10 1 -7 7 2 10 -9-5 -9 5 2-10 -7-7 10-1 Z" fill="var(--kw-gold, #C9A24B)" opacity="0.9" />
      <path d="M700 150 l4 9 10 1 -7 7 2 10 -9-5 -9 5 2-10 -7-7 10-1 Z" fill="var(--kw-gold, #C9A24B)" opacity="0.9" />
    </svg>
  );
}
