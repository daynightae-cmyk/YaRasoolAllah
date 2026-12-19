import { useId } from "react";

interface BrandMarkProps {
  size?: number;
  className?: string;
  title?: string;
}

/**
 * U0 brand mark (owner mandate §14.4): an eight-point geometric star inside a
 * doorway arch, copper-on-indigo. Pure SVG, no external assets, and no human or
 * prophetic symbolism — geometry only.
 */
export function BrandMark({ size = 40, className, title }: BrandMarkProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const copper = `mrBrandCopper${uid}`;
  const night = `mrBrandNight${uid}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role={title ? "img" : "presentation"}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className={className}
      focusable="false"
    >
      <defs>
        <linearGradient id={copper} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f0b268" />
          <stop offset="1" stopColor="#c47b3d" />
        </linearGradient>
        <radialGradient id={night} cx="0.5" cy="0.35" r="0.85">
          <stop offset="0" stopColor="#131a3a" />
          <stop offset="1" stopColor="#060a1a" />
        </radialGradient>
      </defs>
      <path
        d="M10 58 V30 C10 15 20 6 32 6 C44 6 54 15 54 30 V58 Z"
        fill={`url(#${night})`}
        stroke={`url(#${copper})`}
        strokeWidth="2.4"
      />
      <path
        d="M15 58 V31 C15 19 22 12 32 12 C42 12 49 19 49 31 V58"
        fill="none"
        stroke="#f0b268"
        strokeOpacity="0.28"
        strokeWidth="1"
      />
      <g fill={`url(#${copper})`}>
        <path d="M32 17 L44.5 34 L32 51 L19.5 34 Z" />
        <path d="M20.5 22.5 H43.5 V45.5 H20.5 Z" opacity="0.82" />
      </g>
      <circle cx="32" cy="34" r="4.6" fill="#f3e7c8" />
      <circle cx="32" cy="34" r="1.8" fill="#c47b3d" />
      <path d="M6 58 H58" stroke={`url(#${copper})`} strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
