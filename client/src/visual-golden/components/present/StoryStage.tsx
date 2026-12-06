import { useId } from "react";
import type { KidsArtDirection } from "@shared/kids-stories";
import { storyStageFor, type StoryStageLayer } from "@/visual-golden/services/story-engine";
import styles from "./StoryStage.module.css";

interface Props {
  direction: KidsArtDirection;
  sceneIndex: number;
  sceneCount: number;
  /** Decorative only; the authored scene text is the accessible content. */
  ariaHidden?: boolean;
}

const VIEW_W = 1000;
const VIEW_H = 560;

function px(x: number): number {
  return (x / 100) * VIEW_W;
}

function py(y: number): number {
  return (y / 100) * VIEW_H;
}

function Shape({ layer, glowId }: { layer: StoryStageLayer; glowId: string }) {
  switch (layer.kind) {
    case "sun":
      return (
        <>
          <circle r={112} fill={`url(#${glowId})`} opacity={0.55} />
          <circle r={46} fill="#f7cd72" />
          <circle r={46} fill="none" stroke="#fff3c4" strokeOpacity={0.5} strokeWidth={2} />
        </>
      );
    case "moon":
      return (
        <>
          <circle r={96} fill={`url(#${glowId})`} opacity={0.5} />
          <path
            d="M14 -44a44 44 0 1 0 0 88 35 35 0 1 1 0-88Z"
            fill="#f4d98d"
            stroke="#fff3c4"
            strokeOpacity={0.45}
            strokeWidth={1.5}
          />
        </>
      );
    case "star":
      return (
        <g>
          <circle r={12} fill="#ffe9a8" opacity={0.16} />
          <circle r={3.2} fill="#ffe9a8" />
        </g>
      );
    case "cloud":
      return (
        <path
          d="M-120 18c-26 0-42-16-42-34 0-20 16-34 38-34 6-24 28-38 54-38 30 0 52 18 56 44 26 0 42 14 42 34 0 20-18 28-38 28Z"
          fill="#fff8e4"
          opacity={0.5}
        />
      );
    case "bird":
      return (
        <path
          d="M-26 0q13-14 26 0q13-14 26 0"
          fill="none"
          stroke="currentColor"
          strokeWidth={4}
          strokeLinecap="round"
        />
      );
    case "dune":
      return (
        <path
          d="M-640 70C-420-20-220-10-20 34 180 76 400 76 640 30L640 300-640 300Z"
          fill="currentColor"
        />
      );
    case "hill":
      return (
        <path
          d="M-640 50C-430-70-230-56-20 12 180 74 420 74 640 34L640 300-640 300Z"
          fill="currentColor"
        />
      );
    case "mountain":
      return (
        <path
          d="M-640 90-400-120-280-40-90-176 110-28 260-112 640 88 640 300-640 300Z"
          fill="currentColor"
        />
      );
    case "palm":
      return (
        <g>
          <path
            d="M-4 0C-2-66 8-132 22-188"
            fill="none"
            stroke="currentColor"
            strokeWidth={13}
            strokeLinecap="round"
          />
          <g fill="none" stroke="currentColor" strokeLinecap="round">
            <path d="M22-188C-18-214-62-214-96-190" strokeWidth={11} />
            <path d="M22-188C-4-228-46-244-84-238" strokeWidth={10} />
            <path d="M22-188C26-236 58-258 96-252" strokeWidth={10} />
            <path d="M22-188C58-214 96-210 126-184" strokeWidth={10} />
            <path d="M22-188C-24-188-66-166-84-138" strokeWidth={8} />
            <path d="M22-188C66-178 100-152 112-124" strokeWidth={8} />
          </g>
          <circle cx={10} cy={-176} r={7} fill="currentColor" />
          <circle cx={30} cy={-170} r={6} fill="currentColor" />
        </g>
      );
    case "tent":
      return (
        <g>
          <path d="M-86 0-14-104 58 0Z" fill="currentColor" />
          <path d="M-14-104 58 0 30 0Z" fill="#06101c" opacity={0.35} />
          <path d="M-26 0-8-44 10 0Z" fill="#0a1524" opacity={0.55} />
          <path d="M-14-104 74-96 58 0Z" fill="currentColor" opacity={0.6} />
        </g>
      );
    case "campfire":
      return (
        <g>
          <ellipse rx={54} ry={20} fill={`url(#${glowId})`} opacity={0.75} />
          <path d="M-22 6 22-2" stroke="#4a3320" strokeWidth={9} strokeLinecap="round" />
          <path d="M-20-2 20 8" stroke="#3a2818" strokeWidth={9} strokeLinecap="round" />
          <path
            d="M0-6C-16-24-10-44 2-58 2-44 16-40 16-24 16-12 8-2 0-6Z"
            fill="#f3b25a"
          />
          <path d="M2-14C-6-24-2-34 3-42 4-32 10-30 10-22 10-16 6-10 2-14Z" fill="#ffe3a0" />
        </g>
      );
    case "tree":
      return (
        <g>
          <path d="M0 0V-96" stroke="currentColor" strokeWidth={12} strokeLinecap="round" />
          <path d="M0-62-32-90M0-74 30-96" stroke="currentColor" strokeWidth={7} strokeLinecap="round" />
          <circle cx={-24} cy={-118} r={34} fill="currentColor" opacity={0.92} />
          <circle cx={14} cy={-108} r={40} fill="currentColor" />
          <circle cx={38} cy={-132} r={28} fill="currentColor" opacity={0.82} />
        </g>
      );
    case "house":
      return (
        <g>
          <rect x={-78} y={-74} width={156} height={74} rx={8} fill="currentColor" />
          <path d="M-92-74C-92-120-48-142 0-142 48-142 92-120 92-74Z" fill="currentColor" opacity={0.92} />
          <rect x={-18} y={-46} width={36} height={46} rx={6} fill="#0d1a16" opacity={0.5} />
          <rect x={-58} y={-58} width={20} height={18} rx={4} fill="#ffdf9a" opacity={0.75} />
          <rect x={38} y={-58} width={20} height={18} rx={4} fill="#ffdf9a" opacity={0.75} />
          <path d="M0-142V-168" stroke="currentColor" strokeWidth={4} />
        </g>
      );
    case "path":
      return (
        <path
          d="M-170 180C-96 104-44 52 6-4"
          fill="none"
          stroke="currentColor"
          strokeWidth={46}
          strokeLinecap="round"
          opacity={0.55}
        />
      );
    case "bush":
      return (
        <g fill="currentColor">
          <ellipse cx={-26} cy={0} rx={30} ry={20} />
          <ellipse cx={2} cy={-8} rx={26} ry={22} />
          <ellipse cx={26} cy={0} rx={24} ry={17} />
        </g>
      );
    case "lantern":
      return (
        <g>
          <path d="M0-70V-20" stroke="currentColor" strokeWidth={3} opacity={0.6} />
          <path d="M-10-20h20l6 30-6 16h-20l-6-16Z" fill="currentColor" opacity={0.9} />
          <rect x={-6} y={-14} width={12} height={26} rx={3} fill="#ffe3a0" />
          <circle cy={2} r={18} fill={`url(#${glowId})`} opacity={0.55} />
        </g>
      );
    default:
      return null;
  }
}

/**
 * A deterministic, layered SVG diorama for one story scene.
 *
 * It intentionally contains no figures: every element is scenery, matching
 * each art direction's declared depiction rule. Reduced motion is handled in
 * the stylesheet, so the stage freezes rather than disappears.
 */
export function StoryStage({ direction, sceneIndex, sceneCount, ariaHidden = true }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const spec = storyStageFor(direction, sceneIndex, sceneCount);
  const skyId = `sky-${uid}-${spec.id}`;
  const glowId = `glow-${uid}-${spec.id}`;

  const dep: KidsArtDirection = spec.direction;
  const colorFor = (layer: StoryStageLayer): string => {
    if (dep === "night-gouache") {
      return layer.depth === 1 ? "#122e42" : layer.depth === 2 ? "#0a1c2c" : "#06121f";
    }
    if (dep === "story-clay") {
      switch (layer.kind) {
        case "tree":
        case "bush":
          return "#7f9068";
        case "house":
          return "#b98f61";
        case "path":
          return "#eadfc2";
        case "sun":
          return "#f0c078";
        default:
          return layer.depth === 1 ? "#cbbc98" : layer.depth === 2 ? "#b4a17c" : "#9a8660";
      }
    }
    switch (layer.kind) {
      case "palm":
        return "#6f6a3c";
      case "bush":
        return "#80935f";
      case "bird":
        return "#4a4030";
      case "lantern":
        return "#7b5f2c";
      default:
        return layer.depth === 1 ? "#d9c397" : layer.depth === 2 ? "#bda273" : "#a1875f";
    }
  };

  return (
    <svg
      className={styles.stage}
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      preserveAspectRatio="xMidYMid slice"
      role={ariaHidden ? "presentation" : "img"}
      aria-hidden={ariaHidden ? true : undefined}
      data-direction={spec.direction}
      data-stage-scene={spec.sceneIndex + 1}
      focusable="false"
    >
      <defs>
        <linearGradient id={skyId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={spec.sky[0]} />
          <stop offset="100%" stopColor={spec.sky[1]} />
        </linearGradient>
        <radialGradient id={glowId}>
          <stop offset="0%" stopColor={spec.glow} stopOpacity={0.85} />
          <stop offset="60%" stopColor={spec.glow} stopOpacity={0.24} />
          <stop offset="100%" stopColor={spec.glow} stopOpacity={0} />
        </radialGradient>
      </defs>

      <rect width={VIEW_W} height={VIEW_H} fill={`url(#${skyId})`} />
      <ellipse
        cx={VIEW_W * 0.5}
        cy={VIEW_H * 0.42}
        rx={VIEW_W * 0.6}
        ry={VIEW_H * 0.42}
        fill={`url(#${glowId})`}
        opacity={0.28}
      />

      {spec.layers
        .slice()
        .sort((a, b) => a.depth - b.depth)
        .map((layer) => {
          const x = px(layer.x);
          const y = py(layer.y);
          const motionClass =
            layer.motion === "drift"
              ? styles.drift
              : layer.motion === "sway"
                ? styles.sway
                : layer.motion === "twinkle"
                  ? styles.twinkle
                  : layer.motion === "flicker"
                    ? styles.flicker
                    : layer.motion === "float"
                      ? styles.float
                      : undefined;
          return (
            <g
              key={layer.id}
              transform={`translate(${x} ${y}) scale(${layer.scale})`}
              color={layer.kind === "cloud" ? "#fff8e4" : colorFor(layer)}
              opacity={layer.depth === 1 ? 0.72 : layer.depth === 2 ? 0.9 : 1}
            >
              <g
                className={motionClass}
                style={{ animationDelay: `${layer.delay}s`, transformOrigin: "bottom center" }}
              >
                <Shape layer={layer} glowId={glowId} />
              </g>
            </g>
          );
        })}
    </svg>
  );
}
