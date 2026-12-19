/**
 * W3 (2026-12-19) — Makkah settlement placement QA.
 *
 * Validates every candidate W3 placement (connected mud-house rows for
 * makkah-dwellings / makkah-lanes + the four W3-owned GLB pairs) against the
 * same rules W1 enforced on its placements, PLUS the checks structures need:
 *
 *  1. bounds margin ≥ 8 m (GLB) / full footprint inside bounds (structures);
 *  2. ≥ road width/2 + 2.5 m from every authored path polyline;
 *  3. ≥ anchor radius + 2.5 m from every exit/interaction anchor;
 *  4. ≥ landmark radius + margin from every landmark (structures add half
 *     their footprint; GLB adds its base radius);
 *  5. no footprint overlap between structures (OBB separating-axis test),
 *     no GLB-inside-structure overlap (conservative circle clearance),
 *     GLB siblings ≥ 5 m apart;
 *  6. manifest declaration: every GLB placement is inside the asset's
 *     declared scenes (read from the live manifest).
 *
 * Usage:
 *   npx tsx scripts/witness-eye/w3-placement-qa.ts [--out <json>]
 * Exit code 0 = zero violations (the evidence file records the full report).
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { readFileSync } from "node:fs";
import { WORLD_SCENES } from "../../client/src/visual-golden/components/seerah/world/WorldSceneRegistry";
import type { WorldSceneConfig } from "../../client/src/visual-golden/components/seerah/world/world-types";

interface Candidate {
  scene: string;
  id: string;
  /** "structure" (procedural house) or "glb" (manifest living prop). */
  type: "structure" | "glb";
  /** GLB asset id (manifest kind) for type="glb". */
  kind?: string;
  x: number;
  z: number;
  yaw?: number;
  /** Structure footprint (metres). */
  width?: number;
  depth?: number;
  courtyard?: boolean;
  height?: number;
}

// ---- W3 candidate set (authored; the script is the QA authority) ------------
const CANDIDATES: Candidate[] = [
  // makkah-dwellings — north-west neighborhood terrace (rows face the market)
  { scene: "makkah-dwellings", id: "st-dw-nw1", type: "structure", x: -20, z: -30, yaw: 0.1, width: 6, depth: 7, height: 3.2 },
  { scene: "makkah-dwellings", id: "st-dw-nw2", type: "structure", x: -13, z: -31, yaw: -0.05, width: 5.5, depth: 6.5, height: 3.0 },
  { scene: "makkah-dwellings", id: "st-dw-nw3", type: "structure", x: -26.5, z: -29, yaw: 0.15, width: 6, depth: 7, height: 3.3 },
  { scene: "makkah-dwellings", id: "st-dw-nw4", type: "structure", x: -19, z: -39, yaw: 0.05, width: 7, depth: 8, height: 3.4, courtyard: true },
  { scene: "makkah-dwellings", id: "st-dw-nw5", type: "structure", x: -11.5, z: -40, yaw: -0.1, width: 6, depth: 7, height: 3.1 },
  // makkah-dwellings — north-east neighborhood (behind the branch road)
  { scene: "makkah-dwellings", id: "st-dw-ne1", type: "structure", x: 18, z: -23, yaw: -0.5, width: 6, depth: 7, height: 3.2 },
  { scene: "makkah-dwellings", id: "st-dw-ne2", type: "structure", x: 23, z: -17, yaw: -0.6, width: 5.5, depth: 6.5, height: 3.0 },
  { scene: "makkah-dwellings", id: "st-dw-ne3", type: "structure", x: 18, z: -32, yaw: -0.3, width: 6.5, depth: 7.5, height: 3.3 },
  { scene: "makkah-dwellings", id: "st-dw-ne4", type: "structure", x: 11, z: -35, yaw: -0.2, width: 6, depth: 7, height: 3.1, courtyard: true },
  // makkah-dwellings — south-west neighborhood (along the west branch)
  { scene: "makkah-dwellings", id: "st-dw-sw1", type: "structure", x: -28, z: 21, yaw: -0.9, width: 6, depth: 7, height: 3.2 },
  { scene: "makkah-dwellings", id: "st-dw-sw2", type: "structure", x: -12, z: 27, yaw: -1.1, width: 5.5, depth: 6.5, height: 3.0 },
  { scene: "makkah-dwellings", id: "st-dw-sw3", type: "structure", x: -30, z: 31, yaw: -0.8, width: 6, depth: 7, height: 3.3 },
  { scene: "makkah-dwellings", id: "st-dw-sw4", type: "structure", x: -18, z: 35, yaw: -1.0, width: 6.5, depth: 7.5, height: 3.2 },
  // makkah-dwellings — GLB neighborhood anchors (the W3-owned manifest pairs)
  { scene: "makkah-dwellings", id: "lp-dwellings-house-arab", type: "glb", kind: "mud-house-arab", x: -16, z: -24, yaw: 0.4 },
  { scene: "makkah-dwellings", id: "lp-dwellings-house-square", type: "glb", kind: "mud-house-square", x: 10, z: -24, yaw: -0.4 },
  { scene: "makkah-dwellings", id: "lp-dwellings-stall-nw", type: "glb", kind: "market-stall-striped", x: -22, z: -20, yaw: 2.2 },

  // makkah-lanes — west alley row (houses open onto the narrow lane)
  { scene: "makkah-lanes", id: "st-ln-w1", type: "structure", x: -16, z: -18, yaw: -1.4, width: 5, depth: 7, height: 2.9 },
  { scene: "makkah-lanes", id: "st-ln-w2", type: "structure", x: -13, z: -26, yaw: -1.3, width: 4.5, depth: 6, height: 2.8 },
  { scene: "makkah-lanes", id: "st-ln-w3", type: "structure", x: -11, z: -34, yaw: -1.2, width: 5, depth: 7, height: 2.9 },
  // makkah-lanes — north-east row (behind the branch road, east of the lane)
  { scene: "makkah-lanes", id: "st-ln-ne1", type: "structure", x: 16, z: -22, yaw: -0.7, width: 5.5, depth: 7, height: 3.0 },
  { scene: "makkah-lanes", id: "st-ln-ne2", type: "structure", x: 24, z: -16, yaw: -0.6, width: 5, depth: 6.5, height: 2.8 },
  { scene: "makkah-lanes", id: "st-ln-ne3", type: "structure", x: 21, z: -30, yaw: -0.4, width: 6, depth: 7, height: 3.0 },
  { scene: "makkah-lanes", id: "st-ln-e1", type: "structure", x: 14, z: -8, yaw: -0.2, width: 5, depth: 6.5, height: 2.9 },
  // makkah-lanes — GLB neighborhood anchors (the W3-owned manifest pairs)
  { scene: "makkah-lanes", id: "lp-lanes-house-arab", type: "glb", kind: "mud-house-arab", x: -20, z: -24, yaw: 0.5 },
  { scene: "makkah-lanes", id: "lp-lanes-house-square", type: "glb", kind: "mud-house-square", x: 12, z: -30, yaw: -0.5 },
];

/** Conservative base radius for a GLB house footprint (m). */
function glbBaseRadius(kind: string): number {
  if (kind === "mud-house-arab") return 2.6;
  if (kind === "mud-house-square") return 2.8;
  return 2.5;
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

/** Corners of a yaw-rotated footprint rectangle. */
function rectCorners(x: number, z: number, yaw: number, width: number, depth: number): Array<[number, number]> {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const hw = width / 2;
  const hd = depth / 2;
  const local: Array<[number, number]> = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];
  return local.map(([lx, lz]) => [x + lx * c + lz * s, z - lx * s + lz * c] as [number, number]);
}

/** SAT overlap test for two convex polygons (2D). */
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

function footprintRadius(c: Candidate): number {
  if (c.type === "glb") return glbBaseRadius(c.kind ?? "");
  return Math.max(c.width ?? 5, c.depth ?? 6) / 2;
}

interface Violation {
  id: string;
  scene: string;
  rule: string;
  detail: string;
}

function runQa(): { violations: Violation[]; checked: number; scenes: string[] } {
  const violations: Violation[] = [];
  const manifest = JSON.parse(
    readFileSync(join(process.cwd(), "client/public/assets/3d/living-world/manifest.json"), "utf8"),
  ) as { assets: Array<{ id: string; scenes: string[] }> };
  const manifestById = new Map(manifest.assets.map((a) => [a.id, a]));
  const sceneById = new Map(WORLD_SCENES.map((s) => [s.id, s]));

  // Group candidates per scene for pairwise checks.
  const byScene = new Map<string, Candidate[]>();
  for (const c of CANDIDATES) {
    const list = byScene.get(c.scene);
    if (list) list.push(c);
    else byScene.set(c.scene, [c]);
  }

  for (const [sceneId, candidates] of byScene) {
    const scene = sceneById.get(sceneId) as WorldSceneConfig | undefined;
    if (!scene) {
      violations.push({ id: sceneId, scene: sceneId, rule: "scene-exists", detail: "unknown scene" });
      continue;
    }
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
          violations.push({ id: c.id, scene: sceneId, rule: "road", detail: `${distance.toFixed(2)} m from a road (needs ≥ ${need.toFixed(2)} m)` });
        }
      }

      // 3) Anchors (exits + interactions).
      for (const anchor of [...(scene.exits ?? []), ...(scene.interactions ?? [])]) {
        const distance = Math.hypot(c.x - anchor.position.x, c.z - anchor.position.z);
        const need = (anchor.radius ?? 3) + 2.5 + r;
        if (distance < need) {
          violations.push({ id: c.id, scene: sceneId, rule: "anchor", detail: `${distance.toFixed(2)} m from ${anchor.id} (needs ≥ ${need.toFixed(2)} m)` });
        }
      }

      // 4) Landmarks.
      for (const landmark of scene.landmarks ?? []) {
        const distance = Math.hypot(c.x - landmark.position.x, c.z - landmark.position.z);
        const need = (landmark.radius ?? 3) + 2.5 + r;
        if (distance < need) {
          violations.push({ id: c.id, scene: sceneId, rule: "landmark", detail: `${distance.toFixed(2)} m from ${landmark.id} (${landmark.kind}) (needs ≥ ${need.toFixed(2)} m)` });
        }
      }

      // 6) Manifest declaration for GLB placements.
      if (c.type === "glb") {
        const entry = manifestById.get(c.kind ?? "");
        if (!entry) {
          violations.push({ id: c.id, scene: sceneId, rule: "manifest", detail: `asset ${c.kind} not in the manifest` });
        } else if (!entry.scenes.includes(sceneId)) {
          violations.push({ id: c.id, scene: sceneId, rule: "manifest", detail: `asset ${c.kind} does not declare ${sceneId}` });
        }
      }
    }

    // 5) Pairwise footprint checks inside the scene (candidates + existing).
    // Once the W3 set lands in the registry, each candidate has an exact
    // registry twin; those mirrors are excluded so a placement is never
    // compared against itself.
    const mirrored = new Set(candidates.map((c) => `${c.type}:${c.x}:${c.z}`));
    const existingStructures = (scene.structures ?? [])
      .map((s, i) => ({
        id: `existing-structure-${i}`,
        x: s.x,
        z: s.z,
        yaw: s.yaw ?? 0,
        width: s.width,
        depth: s.depth,
        type: "structure" as const,
      }))
      .filter((s) => !mirrored.has(`structure:${s.x}:${s.z}`));
    const existingProps = (scene.livingProps ?? [])
      .map((p) => ({
        id: p.id,
        x: p.position.x,
        z: p.position.z,
        type: "glb" as const,
        kind: p.kind,
      }))
      .filter((p) => !mirrored.has(`glb:${p.x}:${p.z}`));
    const all = [...candidates, ...existingStructures, ...existingProps];

    for (let i = 0; i < candidates.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i];
        const b = all[j];
        if (a === b) continue;
        const aIsCandidate = candidates.includes(a);
        const bIsCandidate = candidates.includes(b);
        if (!aIsCandidate && !bIsCandidate) continue; // only new-vs-everything
        const dist = Math.hypot(a.x - b.x, a.z - b.z);
        const ra = footprintRadius(a as Candidate);
        const rb = footprintRadius(b as Candidate);
        const aRect = a.type === "structure" && a.width && a.depth ? rectCorners(a.x, a.z, (a as { yaw?: number }).yaw ?? 0, a.width, a.depth) : null;
        const bRect = b.type === "structure" && b.width && b.depth ? rectCorners(b.x, b.z, (b as { yaw?: number }).yaw ?? 0, b.width, b.depth) : null;
        if (aRect && bRect) {
          if (polygonsOverlap(aRect, bRect)) {
            violations.push({ id: `${a.id}↔${b.id}`, scene: sceneId, rule: "overlap", detail: "structure footprints overlap" });
          }
        } else if (dist < ra + rb + (a.type === "glb" || b.type === "glb" ? 0.8 : 0)) {
          violations.push({ id: `${a.id}↔${b.id}`, scene: sceneId, rule: "overlap", detail: `${dist.toFixed(2)} m apart; radii ${ra.toFixed(2)}+${rb.toFixed(2)} need ≥ ${(ra + rb + 0.8).toFixed(2)} m` });
        }
      }
      // GLB sibling spacing (the W1 rule) among candidates.
      const self = candidates[i];
      if (self.type === "glb") {
        for (const other of candidates) {
          if (other === self || other.type !== "glb") continue;
          const dist = Math.hypot(self.x - other.x, self.z - other.z);
          if (dist < 5) {
            violations.push({ id: `${self.id}↔${other.id}`, scene: sceneId, rule: "prop-spacing", detail: `${dist.toFixed(2)} m < 5 m` });
          }
        }
      }
    }
  }

  return { violations, checked: CANDIDATES.length, scenes: [...byScene.keys()] };
}

const result = runQa();
const outArg = process.argv.indexOf("--out");
const out = outArg !== -1 && process.argv[outArg + 1]
  ? process.argv[outArg + 1]
  : "docs/evidence/world-living-20261219/w3/placement-qa.json";
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify({ generatedAt: new Date().toISOString(), unit: "W3 Makkah settlement", ...result }, null, 2));
console.log(`W3 placement QA: ${result.checked} candidates across ${result.scenes.join(", ")}`);
console.log(`violations: ${result.violations.length}`);
for (const v of result.violations) console.log(`  ✖ ${v.scene}/${v.id} [${v.rule}] ${v.detail}`);
console.log(`report: ${out}`);
process.exit(result.violations.length === 0 ? 0 : 1);
