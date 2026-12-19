/**
 * Grand crowd field specs (W2, 2026-12-19).
 *
 * A grand crowd field is the large-gathering layer for the scenes whose
 * history is a MASS anonymous presence: the conquest of Makkah and (later)
 * Arafat. It is not a crowd of agents — it is a deterministic instanced
 * field of distant human representations (rows, groups, animals and plain
 * banners) that reads as a living gathering from the visitor's vantage.
 *
 * Governance (unchanged from the distant-gathering layer):
 * - No combat, no blood, no weapons, no prominent individual, no named person.
 * - No depiction of the Prophet ﷺ or of any Companion.
 * - Humans stay ≥ FAR_HUMAN_MIN_RADIUS_METERS from the scene entry and never
 *   move toward the visitor.
 * - Banners are plain cloth on poles: NO inscription, NO emblem, NO name.
 *   They exist only in scenes where the owner explicitly directed them
 *   (makkah-fath, owner prompt 2026-12-19 §3: «صفوف ومجموعات وخيل وجمال
 *   ورايات»). Every other scene keeps `victory-flags` forbidden.
 */
import type { PopulationTier } from "../population/population-types";

export type GrandCrowdBandLod = "figure" | "silhouette" | "horizon";

/** One radial band of the field, measured from the focus point. */
export interface GrandCrowdBand {
  /** Inner radius (m) from the focus. */
  inner: number;
  /** Outer radius (m) from the focus. */
  outer: number;
  /** Geometry tier for every human in this band. */
  lod: GrandCrowdBandLod;
  /** Human representations kept in this band (the builder samples until met). */
  target: Record<PopulationTier, number>;
  /** Anonymous group (cluster) size range, in humans. */
  groupRange: [number, number];
  /** Distance between adjacent rows (m) — rows face the focus. */
  rowSpacing: number;
  /** Distance between adjacent columns inside a row (m). */
  colSpacing: number;
  /** Acceptance at the band inner edge (density gradient start). */
  denseAccept: number;
  /** Acceptance at the band outer edge (density gradient end). */
  sparseAccept: number;
}

export interface GrandCrowdSpec {
  id: string;
  sceneId: string;
  /** Focus the crowd gathers around and faces (XZ world metres). */
  focus: [number, number];
  /** Keep-out radius around the focus (the Kaaba footprint clearance). */
  focusClearance: number;
  bands: GrandCrowdBand[];
  /** Angular sectors used as frustum-culling chunks. */
  sectors: number;
  /**
   * Angular processional corridors (degrees, same bearing convention as the
   * distant gatherings: 0 = north/-Z) where no crowd stands — readable gaps
   * («ممرات») through the gathering.
   */
  corridors: Array<{ bearingDeg: number; widthDeg: number }>;
  /** Plain banners (no inscription, no emblem). Owner-directed scenes only. */
  banners?: {
    count: Record<PopulationTier, number>;
    clothColors: number[];
    poleColor: number;
    heightMeters: number;
  };
  /** Animal silhouettes standing at group edges (never fighting, never pulling weapons). */
  animals?: { horse: number; camel: number };
  /** Invariants every builder run must keep (contract-tested). */
  forbidden: string[];
  /** The owner instruction that authorised this field, quoted. */
  ownerDirective: string;
  labelAr: string;
}

/**
 * makkah-fath — owner prompt 2026-12-19 §3: «الكعبة بالأصل المعتمد، ساحات
 * وأزقة ومداخل، حشود كبيرة ومتدرجة الكثافة، صفوف ومجموعات وخيل وجمال
 * ورايات. هدف 1500+ كيان بشري مرئي أو ممثل بكفاءة على Desktop باستخدام
 * Instancing وLOD وCulling.»
 *
 * The focus is the sanctioned kaaba-sanctuary derivative placement
 * (-14, -36). Desktop-high targets sum to 1640 humans (≥1500 after the
 * policy rejections the builder applies), plus horses, camels and plain
 * banners on the front arc.
 */
const FATH_SPEC: GrandCrowdSpec = {
  id: "GRAND_FATH",
  sceneId: "makkah-fath",
  focus: [-14, -36],
  focusClearance: 8.5,
  bands: [
    {
      inner: 9.5, outer: 30, lod: "figure",
      target: { "desktop-high": 300, balanced: 170, "mobile-low": 64 },
      groupRange: [4, 9], rowSpacing: 1.15, colSpacing: 0.92,
      denseAccept: 0.92, sparseAccept: 0.5,
    },
    {
      inner: 30, outer: 58, lod: "silhouette",
      target: { "desktop-high": 620, balanced: 340, "mobile-low": 128 },
      groupRange: [8, 16], rowSpacing: 1.3, colSpacing: 1.02,
      denseAccept: 0.82, sparseAccept: 0.36,
    },
    {
      inner: 58, outer: 94, lod: "horizon",
      target: { "desktop-high": 720, balanced: 390, "mobile-low": 148 },
      groupRange: [14, 26], rowSpacing: 1.6, colSpacing: 1.24,
      denseAccept: 0.7, sparseAccept: 0.3,
    },
  ],
  sectors: 12,
  corridors: [
    // The approach from the entry side stays open (a processional gap).
    { bearingDeg: 172, widthDeg: 17 },
    // The market side keeps its own readable gap.
    { bearingDeg: 141, widthDeg: 11 },
  ],
  banners: {
    count: { "desktop-high": 14, balanced: 10, "mobile-low": 6 },
    clothColors: [0x46523f, 0x6d5b3d],
    poleColor: 0x4a3a28,
    heightMeters: 3.4,
  },
  animals: { horse: 22, camel: 26 },
  forbidden: ["combat", "blood", "weapons-display", "prominent-individual", "named-individual"],
  ownerDirective:
    "Owner prompt 2026-12-19 (NO FAKE 3D COMPLETION §3 makkah-fath): rows, groups, horses, camels and plain banners; 1500+ human entities represented efficiently on desktop via instancing, LOD and culling. Banners carry no inscription, no emblem and no name.",
  labelAr:
    "جموع بعيدة متدرجة الكثافة حول الكعبة — صفوف ومجموعات وخيل وجمال ورايات سادة بلا كتابة أو شعار؛ بلا قتال ولا سلاح ولا فرد بارز",
};

export const GRAND_CROWD_SPECS: Record<string, GrandCrowdSpec> = {
  [FATH_SPEC.id]: FATH_SPEC,
};

/** Per-scene lookup (null when the scene authored no grand field). */
export function getGrandCrowdSpec(sceneId: string): GrandCrowdSpec | null {
  for (const spec of Object.values(GRAND_CROWD_SPECS)) {
    if (spec.sceneId === sceneId) return spec;
  }
  return null;
}

/**
 * Keep-out radius (m) for a manifest living-prop kind, used so the field
 * never stands inside a house, stall, tent, rock or animal. Unknown kinds
 * fall back to a conservative 2 m.
 */
export function livingPropObstacleRadius(kind: string): number {
  if (kind === "kaaba-sanctuary") return 7.5;
  if (kind.startsWith("mud-house")) return 3.4;
  if (kind.startsWith("market-stall") || kind === "oasis-trading-post" || kind === "bedouin-tent") return 2.8;
  if (kind === "mountain-terrain" || kind === "rugged-mountain" || kind === "desert-rock-formation") return 5;
  if (kind === "rock-singular" || kind === "stone-piles") return 2.6;
  if (kind === "pottery-jars" || kind === "stylized-grass") return 1.1;
  if (kind.startsWith("camel") || kind.startsWith("horse") || kind === "donkey" || kind === "goat" || kind === "sheep" || kind === "lion-golden-far") return 1.4;
  if (kind.includes("palm")) return 1.5;
  return 2;
}
