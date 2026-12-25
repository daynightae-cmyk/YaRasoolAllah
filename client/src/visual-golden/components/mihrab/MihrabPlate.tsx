import type { CSSProperties } from "react";

/**
 * MihrabPlate — the painted scene plate behind a page's hero.
 *
 * The owner supplied the scene paintings (`ya rasoollallah.zip`, 21 masters,
 * see docs/mihrab-delivery/ARTWORK_MANIFEST.json). They are decorative: the
 * real Arabic text (title, verse, numbers, controls) is always DOM, never part
 * of the image. The plate is `aria-hidden` and never receives pointer events.
 *
 * Layering contract (see styles/mihrab-artwork.css):
 *   - the plate is absolutely positioned at `z-index: 0` inside the hero box;
 *   - hero text/controls already sit at `z-index >= 1` in every page;
 *   - the flat SVG fallback stays in the DOM underneath, so if the WebP fails
 *     to load the plate removes itself and the SVG scene is visible again.
 */
export interface MihrabPlateProps {
  /** File stem under `client/public/visual-golden/art/mihrab/`. */
  name: string;
  /** `object-position` for the `cover` crop, e.g. `"50% 40%"`. */
  position?: string;
  /** Scrim strength over the painting. `soft` keeps more of the painting. */
  scrim?: "soft" | "default" | "strong";
  className?: string;
}

export function MihrabPlate({ name, position, scrim = "default", className }: MihrabPlateProps) {
  const style = position ? ({ "--mh-plate-position": position } as CSSProperties) : undefined;
  return (
    <span className={className ? `mh-plate ${className}` : "mh-plate"} data-scrim={scrim} style={style} aria-hidden="true">
      <img
        src={`/visual-golden/art/mihrab/${name}.webp`}
        alt=""
        loading="eager"
        decoding="async"
        draggable={false}
        onError={(event) => {
          event.currentTarget.parentElement?.remove();
        }}
      />
    </span>
  );
}
