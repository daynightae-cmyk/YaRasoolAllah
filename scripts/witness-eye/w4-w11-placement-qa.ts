/**
 * W4–W11 (2026-12-19) — remaining living-world placement QA.
 *
 * Closes the manifest-declared placement matrix left open after W1/W3:
 *   - W4  makkah-fath      : lp-fath-horse-brown
 *   - W5  hira-cave        : no additions (natural rock detail only; skipped pair stays documented)
 *   - W6  madinah-walk     : lp-madinah-house-arab, lp-madinah-house-square
 *         madinah-closing  : lp-closing-house-square + 5 residential structures
 *   - W7  hijrah-road      : no new placements (horse-trot stays runtime-quarantined)
 *   - W8  badr-valley      : 5 manifest-declared GLB placements (camel-single + 4 horses; mountain-terrain skipped)
 *         uhud-mountain    : lp-uhud-house-arab, lp-uhud-house-square (grove farmstead)
 *   - W9  khandaq-trench   : lp-khandaq-house-arab/square + 5 city-side structures
 *   - W10/W11              : desert-camp lp-camp-camel-single; khaybar/hunayn/tabuk/arafat unchanged
 *
 * Same rules as the W1 contract + W3 QA, plus authored-prop clearance:
 *  1. bounds margin >= 8 m (GLB) / full footprint inside bounds (structures);
 *  2. >= road width/2 + 2.5 m (+ r/2 for structures) from every path polyline;
 *  3. >= anchor radius + 2.5 m + r from every exit/interaction anchor;
 *  4. >= landmark radius + 2.5 m + r from every landmark;
 *  5. no structure footprint overlap (OBB SAT); no GLB/structure overlap
 *     (circle clearance r_a + r_b + 0.8 m); GLB siblings >= 5 m; GLB vs any
 *     living prop >= 5 m;
 *  6. >= r + 4 m from authored `props` and `importedProps`;
 *  7. manifest declaration for every GLB placement.
 *
 * Usage:
 *   npx tsx scripts/witness-eye/w4-w11-placement-qa.ts [--out <json>]
 * Exit code 0 = zero violations.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { WORLD_SCENES } from "../../client/src/visual-golden/components/seerah/world/WorldSceneRegistry";
import type { WorldSceneConfig } from "../../client/src/visual-golden/components/seerah/world/world-types";

interface Candidate {
  scene: string;
  id: string;
  unit: string;
  type: "structure" | "glb";
  kind?: string;
  x: number;
  z: number;
  yaw?: number;
  width?: number;
  depth?: number;
  courtyard?: boolean;
  height?: number;
}

const CANDIDATES: Candidate[] = [
  // W4 — makkah-fath market horse
  { scene: "makkah-fath", id: "lp-fath-horse-brown", unit: "W4", type: "glb", kind: "horse-brown-standing", x: 12, z: 21, yaw: 0.7 },
  // W6 — madinah-walk inner north lane houses
  { scene: "madinah-walk", id: "lp-madinah-house-arab", unit: "W6", type: "glb", kind: "mud-house-arab", x: -14, z: -63, yaw: 0.2 },
  { scene: "madinah-walk", id: "lp-madinah-house-square", unit: "W6", type: "glb", kind: "mud-house-square", x: 35, z: -65, yaw: -0.2 },
  // W6 — madinah-closing residential lane around the arcade
  { scene: "madinah-closing", id: "st-closing-e1", unit: "W6", type: "structure", x: 13, z: 27, yaw: 1.45, width: 6, depth: 7.5, height: 3.1 },
  { scene: "madinah-closing", id: "st-closing-e2", unit: "W6", type: "structure", x: 10, z: 50, yaw: 1.5, width: 7, depth: 8, height: 3.3 },
  { scene: "madinah-closing", id: "st-closing-e3", unit: "W6", type: "structure", x: 28, z: 54, yaw: 1.2, width: 7, depth: 8, height: 3.4 },
  { scene: "madinah-closing", id: "st-closing-w1", unit: "W6", type: "structure", x: -18, z: 33, yaw: -1.3, width: 6, depth: 7.5, height: 3.1 },
  { scene: "madinah-closing", id: "st-closing-w2", unit: "W6", type: "structure", x: -29, z: 39, yaw: -1.1, width: 6, depth: 7, height: 3.4 },
  { scene: "madinah-closing", id: "lp-closing-house-square", unit: "W6", type: "glb", kind: "mud-house-square", x: 18, z: 39, yaw: 0.4 },
  // W8 — badr-valley (manifest-authored living props; source = scene.manifest.json)
  { scene: "badr-valley", id: "lp-badr-camel-single", unit: "W8", type: "glb", kind: "camel-single", x: 13, z: 6, yaw: 2.6 },
  { scene: "badr-valley", id: "lp-badr-horse-brown", unit: "W8", type: "glb", kind: "horse-brown-standing", x: 9, z: 14, yaw: 1.1 },
  { scene: "badr-valley", id: "lp-badr-horse-chestnut", unit: "W8", type: "glb", kind: "horse-chestnut", x: 8, z: 38, yaw: 0.8 },
  { scene: "badr-valley", id: "lp-badr-horse-piebald", unit: "W8", type: "glb", kind: "horse-piebald", x: -9, z: 38, yaw: 2.6 },
  { scene: "badr-valley", id: "lp-badr-horse-rearing", unit: "W8", type: "glb", kind: "horse-rearing", x: -9, z: 47, yaw: 1.9 },
  // W8 — uhud-mountain grove farmstead
  { scene: "uhud-mountain", id: "lp-uhud-house-arab", unit: "W8", type: "glb", kind: "mud-house-arab", x: -52, z: 50, yaw: 0.6 },
  { scene: "uhud-mountain", id: "lp-uhud-house-square", unit: "W8", type: "glb", kind: "mud-house-square", x: -42, z: 52, yaw: 0.9 },
  // W9 — khandaq-trench city-side quarter
  { scene: "khandaq-trench", id: "st-khandaq-w1", unit: "W9", type: "structure", x: -31, z: -18, yaw: -0.25, width: 6, depth: 7.5, height: 3.1 },
  { scene: "khandaq-trench", id: "st-khandaq-w2", unit: "W9", type: "structure", x: -40, z: -13, yaw: -0.4, width: 5.5, depth: 6.5, height: 3.0 },
  { scene: "khandaq-trench", id: "st-khandaq-w3", unit: "W9", type: "structure", x: -40, z: -23, yaw: -0.3, width: 7, depth: 8, height: 3.3, courtyard: true },
  { scene: "khandaq-trench", id: "st-khandaq-w4", unit: "W9", type: "structure", x: -48, z: -30, yaw: -0.2, width: 6, depth: 7.5, height: 3.0 },
  { scene: "khandaq-trench", id: "st-khandaq-w5", unit: "W9", type: "structure", x: -51, z: -20, yaw: -0.5, width: 6, depth: 7, height: 3.2 },
  { scene: "khandaq-trench", id: "lp-khandaq-house-arab", unit: "W9", type: "glb", kind: "mud-house-arab", x: -31, z: -5, yaw: 0.5 },
  { scene: "khandaq-trench", id: "lp-khandaq-house-square", unit: "W9", type: "glb", kind: "mud-house-square", x: -20, z: -15, yaw: 0.8 },
  // W10 — desert-camp pack camel
  { scene: "desert-camp", id: "lp-camp-camel-single", unit: "W10", type: "glb", kind: "camel-single", x: 36, z: 32, yaw: 2.2 },
];

const GLB_RADIUS: Record<string, number> = {
  "mud-house-arab": 2.6,
  "mud-house-square": 2.8,
  "camel-single": 1.5,
  "camel-dromedary": 1.5,
  "camel-dromedary-lowpoly": 1.5,
  "camel-golden": 1.5,
  "camel-trio": 1.9,
  "horse-brown-standing": 1.2,
  "horse-chestnut": 1.2,
  "horse-piebald": 1.2,
  "horse-rearing": 1.4,
  "arabian-horse": 1.2,
  "horse-foal": 1.0,
  "black-horse": 1.2,
  "mountain-terrain": 5.0,
  "rugged-mountain": 5.0,
  "bedouin-tent": 2.6,
  "market-stall-carved": 2.5,
  "market-stall-striped": 2.5,
  "arabian-market": 2.5,
  "oasis-trading-post": 2.8,
  "desert-rock-formation": 3.0,
  "rock-singular": 1.8,
  "stone-piles": 1.6,
  "oasis-palm-water": 3.0,
  "palm-coconut": 1.6,
  "date-palm": 1.5,
  "pottery-jars": 0.9,
  "stylized-grass": 0.6,
  "lion-golden-far": 1.4,
  "kaaba-sanctuary": 7.5,
  sheep: 0.9,
  goat: 0.9,
  donkey: 1.0,
};

function glbRadius(kind: string): number {
  return GLB_RADIUS[kind] ?? 2.0;
}

function footprintRadius(c: Candidate): number {
  if (c.type === "glb") return glbRadius(c.kind ?? "");
  return Math.max(c.width ?? 5, c.depth ?? 6) / 2;
}

function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  if (len2 === 0) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function distToPolyline(px: number, pz: number, points: Array<[number, number]>): number {
  let best = Infinity;
  for (let i = 0; i + 1 < points.length; i += 1) {
    best = Math.min(best, distToSegment(px, pz, points[i][0], points[i][1], points[i + 1][0], points[i + 1][1]));
  }
  return best;
}

function rectCorners(x: number, z: number, yaw: number, width: number, depth: number): Array<[number, number]> {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const hw = width / 2;
  const hd = depth / 2;
  const local: Array<[number, number]> = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];
  return local.map(([lx, lz]) => [x + lx * c + lz * s, z - lx * s + lz * c] as [number, number]);
}

function polygonsOverlap(a: Array<[number, number]>, b: Array<[number, number]>): boolean {
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i += 1) {
      const [x1, y1] = poly[i];
      const [x2, y2] = poly[(i + 1) % poly.length];
      const nx = -(y2 - y1);
      const ny = x2 - x1;
      let minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity;
      for (const [px, py] of a) {
        const proj = px * nx + py * ny;
        minA = Math.min(minA, proj); maxA = Math.max(maxA, proj);
      }
      for (const [px, py] of b) {
        const proj = px * nx + py * ny;
        minB = Math.min(minB, proj); maxB = Math.max(maxB, proj);
      }
      if (maxA < minB || maxB < minA) return false;
    }
  }
  return true;
}

interface Violation {
  id: string;
  scene: string;
  rule: string;
  detail: string;
}

interface Existing {
  id: string;
  x: number;
  z: number;
  type: "structure" | "glb";
  width?: number;
  depth?: number;
  yaw?: number;
  kind?: string;
}

function runQa(): {
  violations: Violation[];
  checked: number;
  scenes: string[];
  perScene: Record<string, { glb: number; structures: number; units: string[] }>;
  perUnit: Record<string, number>;
} {
  const violations: Violation[] = [];
  const manifest = JSON.parse(
    readFileSync(`${process.cwd()}/client/public/assets/3d/living-world/manifest.json`, "utf8"),
  ) as { assets: Array<{ id: string; scenes: string[] }> };
  const manifestById = new Map(manifest.assets.map((a) => [a.id, a]));
  const sceneById = new Map(WORLD_SCENES.map((s) => [s.id, s]));

  const byScene = new Map<string, Candidate[]>();
  for (const c of CANDIDATES) {
    const list = byScene.get(c.scene);
    if (list) list.push(c);
    else byScene.set(c.scene, [c]);
  }

  const perScene: Record<string, { glb: number; structures: number; units: string[] }> = {};
  const perUnit: Record<string, number> = {};

  for (const [sceneId, candidates] of byScene) {
    const scene = sceneById.get(sceneId) as WorldSceneConfig | undefined;
    if (!scene) {
      violations.push({ id: sceneId, scene: sceneId, rule: "scene-exists", detail: "unknown scene" });
      continue;
    }
    perScene[sceneId] = {
      glb: candidates.filter((c) => c.type === "glb").length,
      structures: candidates.filter((c) => c.type === "structure").length,
      units: [...new Set(candidates.map((c) => c.unit))].sort(),
    };
    for (const c of candidates) perUnit[c.unit] = (perUnit[c.unit] ?? 0) + 1;

    const halfW = scene.bounds.width / 2;
    const halfD = scene.bounds.depth / 2;

    for (const c of candidates) {
      const r = footprintRadius(c);
      // 1) Bounds.
      if (c.type === "glb") {
        if (Math.abs(c.x) > halfW - 8 || Math.abs(c.z) > halfD - 8) {
          violations.push({ id: c.id, scene: sceneId, rule: "bounds", detail: `(${c.x},${c.z}) outside the 8 m margin` });
        }
      } else {
        for (const [cx, cz] of rectCorners(c.x, c.z, c.yaw ?? 0, c.width ?? 5, c.depth ?? 6)) {
          if (Math.abs(cx) > halfW - 2 || Math.abs(cz) > halfD - 2) {
            violations.push({ id: c.id, scene: sceneId, rule: "bounds", detail: `footprint corner (${cx.toFixed(1)},${cz.toFixed(1)}) at the scene edge` });
            break;
          }
        }
      }

      // 2) Roads.
      for (const path of scene.paths ?? []) {
        const points = (Array.isArray(path) ? path : (path as { points: Array<[number, number]> }).points) as Array<[number, number]>;
        const width = Array.isArray(path)
          ? 4.2
          : ((path as { width?: number; kind?: string }).width ?? ((path as { kind?: string }).kind === "footpath" ? 2 : 4.2));
        const need = width / 2 + 2.5 + (c.type === "structure" ? r * 0.5 : 0);
        const distance = distToPolyline(c.x, c.z, points);
        if (distance < need) {
          violations.push({ id: c.id, scene: sceneId, rule: "road", detail: `${distance.toFixed(2)} m from a road (needs >= ${need.toFixed(2)} m)` });
        }
      }

      // 3) Anchors (exits + interactions).
      for (const anchor of [...(scene.exits ?? []), ...(scene.interactions ?? [])]) {
        const distance = Math.hypot(c.x - anchor.position.x, c.z - anchor.position.z);
        const need = (anchor.radius ?? 3) + 2.5 + r;
        if (distance < need) {
          violations.push({ id: c.id, scene: sceneId, rule: "anchor", detail: `${distance.toFixed(2)} m from ${anchor.id} (needs >= ${need.toFixed(2)} m)` });
        }
      }

      // 4) Landmarks.
      for (const landmark of scene.landmarks ?? []) {
        const distance = Math.hypot(c.x - landmark.position.x, c.z - landmark.position.z);
        const need = (landmark.radius ?? 3) + 2.5 + r;
        if (distance < need) {
          violations.push({ id: c.id, scene: sceneId, rule: "landmark", detail: `${distance.toFixed(2)} m from ${landmark.id} (${landmark.kind}) (needs >= ${need.toFixed(2)} m)` });
        }
      }

      // 6) Authored props + imported props clearance.
      for (const p of [...(scene.props ?? []), ...(scene.importedProps ?? [])]) {
        const distance = Math.hypot(c.x - p.position.x, c.z - p.position.z);
        const need = r + 4;
        if (distance < need) {
          violations.push({ id: c.id, scene: sceneId, rule: "authored-prop", detail: `${distance.toFixed(2)} m from ${p.id} (needs >= ${need.toFixed(2)} m)` });
        }
      }

      // 7) Manifest declaration for GLB placements.
      if (c.type === "glb") {
        const entry = manifestById.get(c.kind ?? "");
        if (!entry) {
          violations.push({ id: c.id, scene: sceneId, rule: "manifest", detail: `asset ${c.kind} not in the manifest` });
        } else if (!entry.scenes.includes(sceneId)) {
          violations.push({ id: c.id, scene: sceneId, rule: "manifest", detail: `asset ${c.kind} does not declare ${sceneId}` });
        }
      }
    }

    // 5) Pairwise against existing + sibling candidates.
    const mirrored = new Set(candidates.map((c) => `${c.type}:${c.x}:${c.z}`));
    const existingStructures: Existing[] = (scene.structures ?? [])
      .map((s, i) => ({ id: `existing-structure-${i}`, x: s.x, z: s.z, yaw: s.yaw ?? 0, width: s.width, depth: s.depth, type: "structure" as const }))
      .filter((s) => !mirrored.has(`structure:${s.x}:${s.z}`));
    const existingProps: Existing[] = (scene.livingProps ?? [])
      .map((p) => ({ id: p.id, x: p.position.x, z: p.position.z, type: "glb" as const, kind: p.kind }))
      .filter((p) => !mirrored.has(`glb:${p.x}:${p.z}`));
    const all: Candidate[] = [...candidates, ...existingStructures, ...existingProps];

    for (let i = 0; i < candidates.length; i += 1) {
      for (let j = i + 1; j < all.length; j += 1) {
        const a = candidates[i];
        const b = all[j];
        if (a === b) continue;
        const dist = Math.hypot(a.x - b.x, a.z - b.z);
        const ra = footprintRadius(a);
        const rb = footprintRadius(b);
        const aRect = a.type === "structure" && a.width && a.depth ? rectCorners(a.x, a.z, a.yaw ?? 0, a.width, a.depth) : null;
        const bRect = b.type === "structure" && b.width && b.depth ? rectCorners(b.x, b.z, b.yaw ?? 0, b.width, b.depth) : null;
        if (aRect && bRect) {
          if (polygonsOverlap(aRect, bRect)) {
            violations.push({ id: `${a.id}<->${b.id}`, scene: sceneId, rule: "overlap", detail: "structure footprints overlap" });
          }
        } else if (dist < ra + rb + 0.8) {
          violations.push({ id: `${a.id}<->${b.id}`, scene: sceneId, rule: "overlap", detail: `${dist.toFixed(2)} m apart; radii ${ra.toFixed(2)}+${rb.toFixed(2)} need >= ${(ra + rb + 0.8).toFixed(2)} m` });
        }
        // W1 prop spacing rule: living props stay >= 5 m apart.
        if (a.type === "glb" && b.type === "glb" && dist < 5) {
          violations.push({ id: `${a.id}<->${b.id}`, scene: sceneId, rule: "prop-spacing", detail: `${dist.toFixed(2)} m < 5 m` });
        }
      }
    }
  }

  return {
    violations,
    checked: CANDIDATES.length,
    scenes: [...byScene.keys()],
    perScene,
    perUnit,
  };
}

const result = runQa();
const outArg = process.argv.indexOf("--out");
const out = outArg !== -1 && process.argv[outArg + 1]
  ? process.argv[outArg + 1]
  : "docs/evidence/world-living-20261219/w4-w11/placement-qa.json";
mkdirSync(dirname(out), { recursive: true });
writeFileSync(
  out,
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      unit: "W4-W11 remaining living-world placements",
      candidates: CANDIDATES.map((c) => ({ scene: c.scene, id: c.id, unit: c.unit, type: c.type, kind: c.kind, x: c.x, z: c.z })),
      ...result,
    },
    null,
    2,
  ),
);
console.log(`W4-W11 placement QA: ${result.checked} candidates across ${result.scenes.join(", ")}`);
console.log(`units: ${JSON.stringify(result.perUnit)}`);
console.log(`violations: ${result.violations.length}`);
for (const v of result.violations) console.log(`  x ${v.scene}/${v.id} [${v.rule}] ${v.detail}`);
console.log(`report: ${out}`);
process.exit(result.violations.length === 0 ? 0 : 1);
