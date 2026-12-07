import type { WorkCoverIdentity } from "./workCoverIdentity";

interface CoverOrnamentProps {
  identity: WorkCoverIdentity;
  className?: string;
}

/**
 * Original girih / khatam ornament for a book cover. Four distinct motifs
 * (khatam, hexagram, girih strap, crescent medallion) are chosen by the
 * work's identity so each binding reads as its own piece of Islamic geometric
 * art. Drawn entirely in SVG code from the brand palette — never traced from
 * a screenshot, never a foreignObject, never a photographed texture.
 *
 * It is purely decorative (aria-hidden) and sits behind the title plate.
 */
export function CoverOrnament({ identity, className }: CoverOrnamentProps) {
  const { ornament, gild, accent, seed } = identity;
  const stroke = gild;
  const fill = accent;
  const spin = (seed % 6) * 6; // a few degrees of hand-set variation

  return (
    <svg
      className={className}
      viewBox="0 0 200 200"
      width="100%"
      height="100%"
      aria-hidden="true"
      focusable="false"
      style={{ overflow: "visible" }}
    >
      <g
        transform={`rotate(${spin} 100 100)`}
        fill="none"
        stroke={stroke}
        strokeLinejoin="round"
      >
        {/* Framing rings on every motif give the cover a carved border. */}
        <circle cx="100" cy="100" r="92" strokeWidth="1" opacity="0.35" />
        <circle cx="100" cy="100" r="84" strokeWidth="0.6" opacity="0.5" />
        {ornament === 0 ? (
          <Khatam gild={stroke} accent={fill} />
        ) : ornament === 1 ? (
          <Hexagram gild={stroke} accent={fill} />
        ) : ornament === 2 ? (
          <GirihStrap gild={stroke} accent={fill} />
        ) : (
          <CrescentMedallion gild={stroke} accent={fill} />
        )}
      </g>
    </svg>
  );
}

/** 8-point khatam: two interlocked squares + radiating spokes. */
function Khatam({ gild, accent }: { gild: string; accent: string }) {
  const s = 66;
  const half = s / 2;
  return (
    <>
      <g stroke={gild} strokeWidth="1.6">
        <rect x={100 - half} y={100 - half} width={s} height={s} transform="rotate(45 100 100)" />
        <rect x={100 - half} y={100 - half} width={s} height={s} />
      </g>
      {Array.from({ length: 8 }).map((_, i) => {
        const angle = (i * Math.PI) / 4;
        return (
          <line
            key={i}
            x1={100 + Math.cos(angle) * 26}
            y1={100 + Math.sin(angle) * 26}
            x2={100 + Math.cos(angle) * 80}
            y2={100 + Math.sin(angle) * 80}
            stroke={gild}
            strokeWidth="0.8"
            opacity="0.5"
          />
        );
      })}
      <circle cx="100" cy="100" r="24" fill="none" stroke={gild} strokeWidth="1.4" opacity="0.7" />
      <circle cx="100" cy="100" r="6" fill={accent} stroke="none" opacity="0.9" />
    </>
  );
}

/** Hexagram: two interlocked triangles + a ring of diamonds. */
function Hexagram({ gild, accent }: { gild: string; accent: string }) {
  const r = 70;
  const pts = (phase: number) =>
    Array.from({ length: 3 }).map((_, i) => {
      const angle = ((phase + i * 120) * Math.PI) / 180;
      return `${100 + Math.cos(angle) * r},${100 + Math.sin(angle) * r}`;
    }).join(" ");
  return (
    <>
      <polygon points={pts(90)} stroke={gild} strokeWidth="1.6" fill="none" />
      <polygon points={pts(-30)} stroke={gild} strokeWidth="1.6" fill="none" />
      {Array.from({ length: 6 }).map((_, i) => {
        const angle = ((i * 60 - 90) * Math.PI) / 180;
        const x = 100 + Math.cos(angle) * 90;
        const y = 100 + Math.sin(angle) * 90;
        return (
          <polygon
            key={i}
            points={`${x},${y - 7} ${x + 7},${y} ${x},${y + 7} ${x - 7},${y}`}
            fill={accent}
            stroke="none"
            opacity="0.85"
          />
        );
      })}
      <circle cx="100" cy="100" r="30" fill="none" stroke={gild} strokeWidth="1.2" opacity="0.6" />
      <circle cx="100" cy="100" r="4" fill={accent} stroke="none" opacity="0.9" />
    </>
  );
}

/** Girih strap: a woven octagonal interlace. */
function GirihStrap({ gild, accent }: { gild: string; accent: string }) {
  const r = 78;
  const oct = Array.from({ length: 8 }).map((_, i) => {
    const angle = ((i * 45 - 22.5) * Math.PI) / 180;
    return `${100 + Math.cos(angle) * r},${100 + Math.sin(angle) * r}`;
  }).join(" ");
  return (
    <>
      <polygon points={oct} stroke={gild} strokeWidth="2" fill="none" />
      <polygon points={oct} stroke={gild} strokeWidth="1" opacity="0.5" transform="rotate(22.5 100 100)" />
      {/* interlocking straps: two offset squares woven inside the octagon */}
      <rect x="52" y="52" width="96" height="96" stroke={gild} strokeWidth="1.2" fill="none" opacity="0.7" />
      <rect x="52" y="52" width="96" height="96" stroke={gild} strokeWidth="1.2" fill="none" opacity="0.7" transform="rotate(45 100 100)" />
      {Array.from({ length: 8 }).map((_, i) => {
        const angle = ((i * 45 - 22.5) * Math.PI) / 180;
        return (
          <circle
            key={i}
            cx={100 + Math.cos(angle) * 78}
            cy={100 + Math.sin(angle) * 78}
            r="3.4"
            fill={accent}
            stroke="none"
            opacity="0.9"
          />
        );
      })}
    </>
  );
}

/** Crescent medallion: ring of dots framing a central crescent + star. */
function CrescentMedallion({ gild, accent }: { gild: string; accent: string }) {
  return (
    <>
      <circle cx="100" cy="100" r="80" stroke={gild} strokeWidth="1.4" fill="none" />
      {Array.from({ length: 16 }).map((_, i) => {
        const angle = (i * Math.PI) / 8;
        return (
          <circle
            key={i}
            cx={100 + Math.cos(angle) * 80}
            cy={100 + Math.sin(angle) * 80}
            r={i % 4 === 0 ? 3.6 : 1.8}
            fill={i % 4 === 0 ? accent : gild}
            stroke="none"
            opacity="0.9"
          />
        );
      })}
      <path
        d="M124 62 A52 52 0 1 0 124 138 A40 40 0 1 1 124 62 Z"
        fill={accent}
        stroke="none"
        opacity="0.92"
      />
      <polygon
        points="118,86 122,98 134,98 124,106 128,118 118,110 108,118 112,106 102,98 114,98"
        fill={gild}
        stroke="none"
        opacity="0.95"
      />
    </>
  );
}
