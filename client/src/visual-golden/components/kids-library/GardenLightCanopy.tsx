import styles from "./GardenLightCanopy.module.css";

/**
 * «شجرة النور» — a purely decorative, procedurally drawn nocturnal garden for
 * the children's story library. Twelve glowing lantern arches ring a luminous
 * tree; light is the only aesthetic currency (master doc Ch. 3). No created
 * being, no human figure, no depicted prophet or companion.
 *
 * Deterministic geometry: no Math.random, no external image, no audio.
 */
const STARS: [number, number, number][] = [
  [64, 58, 1.6], [148, 112, 1.1], [236, 44, 1.4], [312, 96, 1],
  [402, 52, 1.7], [486, 128, 1.2], [566, 66, 1], [648, 40, 1.5],
  [730, 104, 1.1], [812, 54, 1.6], [896, 120, 1.2], [974, 46, 1.4],
  [1052, 98, 1], [1136, 62, 1.5], [96, 186, 1], [278, 178, 1.3],
  [540, 172, 1.1], [864, 196, 1.2], [1088, 178, 1], [1140, 224, 1.3],
];

/** Twelve lantern gates around the central tree of light. */
const GATES = Array.from({ length: 12 }, (_, index) => {
  const angle = (index / 12) * Math.PI * 2;
  const x = 600 + Math.cos(angle) * 420;
  const y = 392 + Math.sin(angle) * 74;
  return { x, y, index };
});

export function GardenLightCanopy() {
  return (
    <div className={styles.canopy} aria-hidden="true">
      <svg
        viewBox="0 0 1200 600"
        preserveAspectRatio="xMidYMid slice"
        className={styles.svg}
      >
        <defs>
          <radialGradient id="gardenSky" cx="0.5" cy="0.62" r="0.7">
            <stop offset="0" stopColor="#1a4a3a" />
            <stop offset="0.45" stopColor="#0b2820" />
            <stop offset="1" stopColor="#040f0d" />
          </radialGradient>
          <radialGradient id="gardenHalo" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#ffd9a0" stopOpacity="0.55" />
            <stop offset="0.5" stopColor="#e8c547" stopOpacity="0.2" />
            <stop offset="1" stopColor="#e8c547" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="gardenCanopy" cx="0.5" cy="0.4" r="0.6">
            <stop offset="0" stopColor="#6ee7b7" stopOpacity="0.5" />
            <stop offset="0.6" stopColor="#1c7a5c" stopOpacity="0.35" />
            <stop offset="1" stopColor="#0b2820" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="gardenGround" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0e362a" stopOpacity="0.7" />
            <stop offset="1" stopColor="#040f0d" stopOpacity="0.95" />
          </linearGradient>
          <radialGradient id="gardenLantern" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#fff9ee" />
            <stop offset="0.45" stopColor="#ffd9a0" />
            <stop offset="1" stopColor="#e8c547" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="1200" height="600" fill="url(#gardenSky)" />

        {STARS.map(([cx, cy, r], index) => (
          <circle
            key={index}
            cx={cx}
            cy={cy}
            r={r}
            fill="#fff9ee"
            opacity={index % 3 === 0 ? 0.75 : 0.42}
            className={styles.star}
            style={{ animationDelay: `${(index % 7) * 320}ms` }}
          />
        ))}

        {/* Dawn halo behind the tree of light */}
        <ellipse cx="600" cy="250" rx="380" ry="240" fill="url(#gardenHalo)" className={styles.halo} />

        {/* Twelve lantern arches around the ring */}
        <ellipse
          cx="600"
          cy="392"
          rx="420"
          ry="74"
          fill="none"
          stroke="#e8c547"
          strokeOpacity="0.28"
          strokeWidth="1.5"
          strokeDasharray="6 10"
        />
        {GATES.map(({ x, y, index }) => (
          <g key={index} className={styles.gate}>
            <circle cx={x} cy={y - 20} r="22" fill="url(#gardenLantern)" opacity="0.55" />
            <path
              d={`M${x - 13} ${y + 8}V${y - 12}a13 13 0 0 1 26 0V${y + 8}z`}
              fill="#0b2820"
              stroke="#e8c547"
              strokeWidth="1.8"
              strokeOpacity="0.85"
            />
            <circle cx={x} cy={y - 10} r="3.6" fill="#fff9ee" />
          </g>
        ))}

        {/* The tree of light: trunk + geometric canopy, no living being */}
        <path
          d="M588 430 C586 372 590 330 600 300 C610 330 614 372 612 430 Z"
          fill="#e8c547"
          fillOpacity="0.28"
          stroke="#e8c547"
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
        <circle cx="600" cy="250" r="170" fill="url(#gardenCanopy)" />
        <g fill="none" stroke="#6ee7b7" strokeOpacity="0.42" strokeWidth="1.6">
          <circle cx="600" cy="250" r="132" />
          <circle cx="600" cy="250" r="96" stroke="#e8c547" strokeOpacity="0.38" />
          <path d="M600 154 L694 250 L600 346 L506 250 Z" stroke="#e8c547" strokeOpacity="0.45" />
          <path d="M533 183 L667 183 L667 317 L533 317 Z" stroke="#6ee7b7" strokeOpacity="0.35" />
        </g>
        <circle cx="600" cy="250" r="26" fill="url(#gardenLantern)" />

        {/* Ground with a soft light path */}
        <path d="M0 400 Q600 352 1200 400 V600 H0 Z" fill="url(#gardenGround)" />
        <path
          d="M0 452 Q600 410 1200 452"
          fill="none"
          stroke="#e8c547"
          strokeOpacity="0.22"
          strokeWidth="1.2"
        />
      </svg>
    </div>
  );
}
