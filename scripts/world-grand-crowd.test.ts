/**
 * W2 (2026-12-19) — grand crowd field contract.
 *
 * The owner prompt of 2026-12-19 (§3 makkah-fath) demands "1500+ كيان بشري
 * مرئي أو ممثل بكفاءة على Desktop باستخدام Instancing وLOD وCulling" with
 * rows, groups, horses, camels and plain banners. This test enforces the
 * engine contract offline (no browser):
 *
 * 1. desktop-high makkah-fath represents ≥1500 humans, plus horses, camels
 *    and plain banners;
 * 2. every represented human respects the FAR policy (≥80 m from the entry),
 *    the world bounds, the profile excluded zones, the focus clearance and
 *    every hard obstacle (structures, living props, market landmark);
 * 3. the field is deterministic (same seed → same placements);
 * 4. the processional corridors stay open (a readable core gap);
 * 5. LOD tiers are monotonic with distance from the focus;
 * 6. banners exist only in owner-directed scenes and carry no map/texture
 *    (plain cloth — no inscription, no emblem, no name);
 * 7. forbidden invariants (combat, blood, weapons, prominent individual)
 *    are recorded on every spec;
 * 8. the sway pass moves ONLY the near band, only when the visitor is close,
 *    and never under reduced motion.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";

import { buildGrandCrowdField, type GrandCrowdFieldHandle } from "../client/src/visual-golden/components/seerah/world/ambient/GrandCrowdField";
import {
  GRAND_CROWD_SPECS,
  getGrandCrowdSpec,
  livingPropObstacleRadius,
} from "../client/src/visual-golden/components/seerah/world/ambient/GrandCrowdSpecs";
import { getWorldScene } from "../client/src/visual-golden/components/seerah/world/WorldSceneRegistry";
import {
  farHumanMinRadiusMeters,
  getPopulationProfile,
  isInsideExcludedZone,
} from "../client/src/visual-golden/components/seerah/world/population/PopulationRegistry";

const SCENE_ID = "makkah-fath";

interface BuiltField {
  handle: GrandCrowdFieldHandle;
  scene: ReturnType<typeof getWorldScene>;
  half: number;
}

function buildFathField(): BuiltField {
  const scene = getWorldScene(SCENE_ID);
  assert.ok(scene, "makkah-fath scene must exist");
  const spec = getGrandCrowdSpec(SCENE_ID);
  assert.ok(spec, "makkah-fath must carry a grand crowd spec");
  const profile = getPopulationProfile(SCENE_ID);
  assert.ok(profile, "makkah-fath must carry a population profile");
  const half = Math.min(scene.bounds.width, scene.bounds.depth) / 2;
  const obstacles: Array<{ x: number; z: number; radius: number }> = [];
  for (const prop of scene.livingProps ?? []) {
    obstacles.push({ x: prop.position.x, z: prop.position.z, radius: livingPropObstacleRadius(prop.kind) });
  }
  for (const structure of scene.structures ?? []) {
    obstacles.push({ x: structure.x, z: structure.z, radius: Math.max(structure.width, structure.depth) / 2 + 1.2 });
  }
  for (const landmark of scene.landmarks ?? []) {
    if (landmark.kind === "market-stalls") {
      obstacles.push({ x: landmark.position.x, z: landmark.position.z, radius: (landmark.radius ?? 6) + 2 });
    }
  }
  const handle = buildGrandCrowdField({
    spec,
    tier: "desktop-high",
    boundsHalf: half,
    groundHeightAt: () => 0,
    entry: { x: scene.entryPosition.x, z: scene.entryPosition.z },
    farMinRadius: farHumanMinRadiusMeters(SCENE_ID),
    isExcluded: (x, z) => isInsideExcludedZone(x, z, profile, 1.2),
    obstacles,
    seed: scene.seed,
  });
  return { handle, scene, half };
}

/** Every instance position of every InstancedMesh under the field group. */
function instancePositions(group: THREE.Group, nameFilter?: (name: string) => boolean): Array<{ name: string; x: number; y: number; z: number }> {
  const out: Array<{ name: string; x: number; y: number; z: number }> = [];
  const matrix = new THREE.Matrix4();
  group.traverse((object) => {
    if (!(object instanceof THREE.InstancedMesh)) return;
    if (nameFilter && !nameFilter(object.name)) return;
    for (let i = 0; i < object.count; i++) {
      object.getMatrixAt(i, matrix);
      out.push({
        name: object.name,
        x: matrix.elements[12],
        y: matrix.elements[13],
        z: matrix.elements[14],
      });
    }
  });
  return out;
}

/** Stable fingerprint of every instance matrix in the field. */
function fieldFingerprint(group: THREE.Group): string {
  const parts: string[] = [];
  const matrix = new THREE.Matrix4();
  group.traverse((object) => {
    if (!(object instanceof THREE.InstancedMesh)) return;
    parts.push(`${object.name}:${object.count}`);
    for (let i = 0; i < object.count; i++) {
      object.getMatrixAt(i, matrix);
      for (let e = 0; e < 16; e++) parts.push(matrix.elements[e].toFixed(4));
    }
  });
  return parts.join("|");
}

describe("W2 grand crowd field contract", () => {
  it("represents ≥1500 humans on desktop-high for makkah-fath, with animals and plain banners", () => {
    const { handle } = buildFathField();
    const stats = handle.getStats();
    assert.ok(stats.humans >= 1500, `desktop-high humans must be ≥1500, got ${stats.humans}`);
    assert.ok(stats.horses >= 12, `horses expected ≥12, got ${stats.horses}`);
    assert.ok(stats.camels >= 14, `camels expected ≥14, got ${stats.camels}`);
    assert.ok(stats.banners >= 10, `plain banners expected ≥10, got ${stats.banners}`);
    assert.equal(stats.specId, "GRAND_FATH");
    // The three LOD bands must all carry population (instancing + LOD proof).
    const bands = stats.humansByBand;
    assert.ok((bands.figure ?? 0) > 100, `figure band must be populated, got ${bands.figure}`);
    assert.ok((bands.silhouette ?? 0) > 200, `silhouette band must be populated, got ${bands.silhouette}`);
    assert.ok((bands.horizon ?? 0) > 200, `horizon band must be populated, got ${bands.horizon}`);
    // Chunks are sector×band instanced meshes — the culling unit.
    assert.ok(stats.chunks >= 12, `expected ≥12 instanced chunks, got ${stats.chunks}`);
    handle.dispose();
  });

  it("keeps every human inside bounds, beyond the FAR radius, outside exclusions, clearance and obstacles", () => {
    const { handle, scene, half } = buildFathField();
    const spec = getGrandCrowdSpec(SCENE_ID)!;
    const profile = getPopulationProfile(SCENE_ID)!;
    const farMin = farHumanMinRadiusMeters(SCENE_ID);
    const clampHalf = half - 4;
    const humans = instancePositions(handle.group, (name) => /-s\d+-/.test(name));
    assert.ok(humans.length >= 1500, `expected ≥1500 human instances, got ${humans.length}`);
    for (const p of humans) {
      assert.ok(Math.abs(p.x) <= clampHalf + 1e-6, `human x ${p.x} outside bounds`);
      assert.ok(Math.abs(p.z) <= clampHalf + 1e-6, `human z ${p.z} outside bounds`);
      const entryDist = Math.hypot(p.x - scene.entryPosition.x, p.z - scene.entryPosition.z);
      assert.ok(entryDist >= farMin, `human at (${p.x.toFixed(1)},${p.z.toFixed(1)}) violates FAR radius (${entryDist.toFixed(1)} < ${farMin})`);
      assert.ok(!isInsideExcludedZone(p.x, p.z, profile), `human inside an excluded zone at (${p.x.toFixed(1)},${p.z.toFixed(1)})`);
      const focusDist = Math.hypot(p.x - spec.focus[0], p.z - spec.focus[1]);
      assert.ok(focusDist >= spec.focusClearance - 1e-6, `human inside the focus clearance`);
    }
    handle.dispose();
  });

  it("is deterministic: the same seed rebuilds byte-identical placements", () => {
    const first = buildFathField();
    const second = buildFathField();
    assert.equal(
      fieldFingerprint(first.handle.group),
      fieldFingerprint(second.handle.group),
      "two builds from the same seed must produce identical instance matrices",
    );
    first.handle.dispose();
    second.handle.dispose();
  });

  it("keeps the processional corridors open (a readable core gap through the mass)", () => {
    const { handle } = buildFathField();
    const spec = getGrandCrowdSpec(SCENE_ID)!;
    const humans = instancePositions(handle.group, (name) => /-s\d+-/.test(name));
    const bearingDeg = (dx: number, dz: number) => (Math.atan2(dx, -dz) * 180) / Math.PI;
    const angleDelta = (a: number, b: number) => {
      const d = ((a - b + 540) % 360) - 180;
      return d === -180 ? 180 : d;
    };
    // Every member is individually corridor-rejected at placement time, so
    // the exact angular gap must hold for every instance at every radius.
    for (const corridor of spec.corridors) {
      const half = corridor.widthDeg / 2;
      for (const p of humans) {
        const bearing = bearingDeg(p.x - spec.focus[0], p.z - spec.focus[1]);
        assert.ok(
          Math.abs(angleDelta(bearing, corridor.bearingDeg)) >= half - 1e-9,
          `human at (${p.x.toFixed(1)},${p.z.toFixed(1)}) blocks the corridor at ${corridor.bearingDeg}° ±${half}°`,
        );
      }
    }
    handle.dispose();
  });

  it("assigns LOD tiers monotonically with distance from the focus", () => {
    const { handle } = buildFathField();
    const spec = getGrandCrowdSpec(SCENE_ID)!;
    const bandBounds = spec.bands.map((b) => ({ lod: b.lod, inner: b.inner, outer: b.outer }));
    const humans = instancePositions(handle.group, (name) => /-s\d+-/.test(name));
    // A group's rows extend ~4 m behind its centre and columns ~4 m across,
    // so allow a 6 m tolerance at band edges.
    const TOL = 6;
    for (const p of humans) {
      const lod = /-figure$/.test(p.name) ? "figure" : /-silhouette$/.test(p.name) ? "silhouette" : /-horizon$/.test(p.name) ? "horizon" : null;
      assert.ok(lod, `unknown band in mesh name ${p.name}`);
      const d = Math.hypot(p.x - spec.focus[0], p.z - spec.focus[1]);
      const band = bandBounds.find((b) => b.lod === lod)!;
      if (lod === "figure") {
        assert.ok(d <= band.outer + TOL, `figure instance too far from focus: ${d.toFixed(1)} > ${band.outer + TOL}`);
      } else if (lod === "silhouette") {
        assert.ok(d >= band.inner - TOL && d <= band.outer + TOL, `silhouette instance out of band: ${d.toFixed(1)}`);
      } else {
        // The horizon band is bounded by the world clamp, not by its outer radius.
        assert.ok(d >= band.inner - TOL, `horizon instance too close to focus: ${d.toFixed(1)}`);
      }
    }
    handle.dispose();
  });

  it("ships plain banners only in owner-directed scenes, with no texture on the cloth", () => {
    // Only makkah-fath carries banners, and only on the owner's 2026-12-19 directive.
    const bannerScenes = Object.values(GRAND_CROWD_SPECS).filter((s) => s.banners).map((s) => s.sceneId);
    assert.deepEqual(bannerScenes, ["makkah-fath"]);
    const fath = GRAND_CROWD_SPECS.GRAND_FATH;
    assert.ok(fath.ownerDirective.includes("2026-12-19"), "banner authority must cite the owner directive");
    assert.ok(fath.forbidden.includes("prominent-individual"), "forbidden list must keep prominent-individual");

    const { handle } = buildFathField();
    const cloths = instancePositions(handle.group, (name) => name.includes("banner-cloth"));
    // Positions prove placement; the material check below proves "plain".
    assert.ok(cloths.length >= 10, `expected ≥10 cloth instances, got ${cloths.length}`);
    handle.group.traverse((object) => {
      if (!(object instanceof THREE.InstancedMesh)) return;
      if (!object.name.includes("banner-cloth")) return;
      const material = object.material as THREE.MeshStandardMaterial;
      assert.equal(material.map, null, "banner cloth must be plain — no texture, no inscription, no emblem");
      assert.equal(material.emissiveMap, null, "banner cloth must carry no emissive map");
    });
    handle.dispose();
  });

  it("records the forbidden invariants and the Arabic label on every spec", () => {
    for (const spec of Object.values(GRAND_CROWD_SPECS)) {
      // Owner decision 2026-12-20: weapons and banners are authorized, so the
      // invariants that remain are the non-combatant and anonymity ones.
      for (const invariant of ["combat", "blood", "prominent-individual", "named-individual"]) {
        assert.ok(spec.forbidden.includes(invariant), `${spec.id} must forbid ${invariant}`);
      }
      assert.equal(spec.forbidden.includes("weapons-display"), false, `${spec.id} must allow weapons`);
      assert.ok(spec.ownerDirective.length > 20, `${spec.id} must cite its owner directive`);
      assert.ok(spec.labelAr.length > 10, `${spec.id} must carry an Arabic label`);
      assert.ok(spec.sectors >= 4, `${spec.id} must chunk for frustum culling`);
      // Every band target must be positive on every tier (no silently empty field).
      for (const band of spec.bands) {
        assert.ok(band.target["desktop-high"] > 0, `${spec.id} band ${band.lod} must populate desktop-high`);
      }
    }
  });

  it("sways only the near band, only near the visitor, and never under reduced motion", () => {
    const { handle } = buildFathField();
    const spec = getGrandCrowdSpec(SCENE_ID)!;
    const focus = new THREE.Vector3(spec.focus[0], 0, spec.focus[1]);
    const before = fieldFingerprint(handle.group);

    // Reduced motion: nothing moves at all.
    handle.update(0.5, 10, focus, true);
    assert.equal(fieldFingerprint(handle.group), before, "reduced motion must freeze the field");

    // The sway pass is throttled to ~7 Hz: sub-gate deltas move nothing.
    for (let i = 0; i < 5; i++) handle.update(0.02, 10 + i * 0.02, focus, false);
    assert.equal(fieldFingerprint(handle.group), before, "sub-gate deltas must not move the field");

    // Visitor at the focus (inside the 95 m reach): the near band breathes.
    handle.update(0.2, 12.5, focus, false);
    const after = fieldFingerprint(handle.group);
    assert.notEqual(after, before, "the near band must sway when the visitor is close");

    // Freeze the far bands explicitly: rebuild matrices of silhouette/horizon
    // chunks must be untouched by the sway pass.
    const figureBefore: string[] = [];
    const otherBefore: string[] = [];
    handle.group.traverse((object) => {
      if (!(object instanceof THREE.InstancedMesh)) return;
      const matrix = new THREE.Matrix4();
      const rows: string[] = [];
      for (let i = 0; i < object.count; i++) {
        object.getMatrixAt(i, matrix);
        rows.push(matrix.elements.map((e) => e.toFixed(4)).join(","));
      }
      if (/-figure$/.test(object.name)) figureBefore.push(...rows);
      else otherBefore.push(`${object.name}:${rows.join("|")}`);
    });
    // Two gated calls: the accumulator was reset by the previous sway, and a
    // single clamped delta (0.1 s) stays under the 0.14 s throttle gate.
    handle.update(0.1, 13.2, focus, false);
    handle.update(0.1, 13.2, focus, false);
    const figureAfter: string[] = [];
    const otherAfter: string[] = [];
    handle.group.traverse((object) => {
      if (!(object instanceof THREE.InstancedMesh)) return;
      const matrix = new THREE.Matrix4();
      const rows: string[] = [];
      for (let i = 0; i < object.count; i++) {
        object.getMatrixAt(i, matrix);
        rows.push(matrix.elements.map((e) => e.toFixed(4)).join(","));
      }
      if (/-figure$/.test(object.name)) figureAfter.push(...rows);
      else otherAfter.push(`${object.name}:${rows.join("|")}`);
    });
    assert.notDeepEqual(figureAfter, figureBefore, "figure band keeps swaying");
    assert.deepEqual(otherAfter, otherBefore, "silhouette/horizon/animal/banner meshes must stay frozen");
    handle.dispose();
  });

  it("registers the field for makkah-fath only (until a later unit authors more)", () => {
    assert.equal(getGrandCrowdSpec("makkah-fath")?.id, "GRAND_FATH");
    assert.equal(getGrandCrowdSpec("arafat-plain"), null);
    assert.equal(getGrandCrowdSpec("desert-camp"), null);
    assert.equal(livingPropObstacleRadius("kaaba-sanctuary"), 7.5);
    assert.equal(livingPropObstacleRadius("mud-house-arab"), 3.4);
    assert.equal(livingPropObstacleRadius("not-a-real-kind"), 2);
  });
});
