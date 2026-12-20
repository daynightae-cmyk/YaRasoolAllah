/**
 * Seerah ambient governance — anonymous-contextual policy (owner directive 2026-12-16).
 *
 * Replaces the former no_people contract. The world now hosts ordinary anonymous
 * people; this suite proves the religious and behavioural boundaries:
 *  - every human definition carries religiousReview === "PASS" and an anonymous role;
 *  - nobody stands inside an excluded zone (hira cave 20 m, rocks, walls, pool, fire);
 *  - hira-cave keeps zero humans/animals within 20 m of the cave mouth;
 *  - madinah-closing keeps 2–4 quiet figures at the background/edge only;
 *  - no individual is prominent at the centre/front of any crowd;
 *  - distant gatherings exist in five scenes only, at ≥80 m, with no combat/flags;
 *  - the old no_people filter no longer removes people from registered worlds.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { WORLD_SCENES } from "../client/src/visual-golden/components/seerah/world/WorldSceneRegistry";
import {
  AMBIENT_SCENE_PRESETS,
  createAmbientPresetDefinitions,
} from "../client/src/visual-golden/components/seerah/world/ambient/AmbientPresetRegistry";
import {
  DISTANT_GATHERINGS,
  NPC_ARCHETYPES,
  SCENE_HUMAN_POLICY,
  SCENE_POPULATION_PROFILES,
  applySeerahPopulationPolicy,
  createScenePopulationDefinitions,
  farHumanMinRadiusMeters,
  getArrivalFloor,
  getDistantGathering,
  getPopulationProfile,
  isInsideExcludedZone,
  resolveSceneHumanPolicy,
  validateNoProminentIndividual,
} from "../client/src/visual-golden/components/seerah/world/population/PopulationRegistry";
import type { PopulationTier } from "../client/src/visual-golden/components/seerah/world/population/population-types";

const TIERS: PopulationTier[] = ["desktop-high", "balanced", "mobile-low"];

describe("Seerah anonymous-contextual ambient governance", () => {
  it("keeps the legacy preset builders deterministic, neutral and free of named figures", () => {
    const scenes = new Map(WORLD_SCENES.map((scene) => [scene.id, scene]));
    let presetCount = 0;
    for (const [sceneId, presets] of Object.entries(AMBIENT_SCENE_PRESETS)) {
      const scene = scenes.get(sceneId);
      assert.ok(scene, `ambient scene preset must reference a registered world: ${sceneId}`);
      for (const preset of presets) {
        presetCount += 1;
        const a = createAmbientPresetDefinitions(scene!, preset, "high");
        const b = createAmbientPresetDefinitions(scene!, preset, "high");
        assert.deepEqual(a, b, `${sceneId}/${preset} must be deterministic`);
        assert.ok(a.length > 0, `${sceneId}/${preset} must author entities`);
        assert.equal(new Set(a.map((e) => e.id)).size, a.length, "ids unique");
        assert.ok(a.every((e) => !e.asset), "no unreviewed asset mapping is invented");
        assert.doesNotMatch(JSON.stringify(a), /prophet|companion/i);
      }
    }
    assert.equal(presetCount, 27, "all 15 scenes are covered by ambient presets");
    assert.deepEqual(Object.keys(AMBIENT_SCENE_PRESETS).sort(), [...scenes.keys()].sort(), "presets cover all 15 registered scenes");
  });

  it("covers all 15 scenes and all 75 landmarks with a population profile and caps", () => {
    assert.equal(Object.keys(SCENE_POPULATION_PROFILES).length, 15);
    let landmarkCaps = 0;
    for (const scene of WORLD_SCENES) {
      const profile = getPopulationProfile(scene.id);
      assert.ok(profile, `profile missing for ${scene.id}`);
      assert.equal(profile!.policy, "anonymous-contextual");
      assert.equal(profile!.noProminentIndividual, true);
      for (const lm of scene.landmarks ?? []) {
        assert.ok(profile!.landmarkCaps[lm.id], `${scene.id}/${lm.id} must have a landmarkCap`);
        landmarkCaps += 1;
      }
    }
    assert.equal(landmarkCaps, 75);
  });

  it("instantiates anonymous people with a passed religious review and caps every tier", () => {
    for (const scene of WORLD_SCENES) {
      const profile = getPopulationProfile(scene.id)!;
      for (const tier of TIERS) {
        const defs = createScenePopulationDefinitions(scene, tier);
        const a = createScenePopulationDefinitions(scene, tier);
        assert.deepEqual(defs, a, `${scene.id}/${tier} deterministic`);
        const humans = defs.filter((d) => d.kind === "human");
        assert.ok(humans.length <= profile.tiers[tier].maxHumans, `${scene.id}/${tier}: ${humans.length} > cap ${profile.tiers[tier].maxHumans}`);
        for (const human of humans) {
          assert.equal(human.religiousReview, "PASS", `${human.id} must carry a passed religious review`);
          assert.ok(human.role && human.role !== "animal", "human role must be functional");
          assert.equal(isInsideExcludedZone(human.position[0], human.position[1], profile), false, `${human.id} inside an excluded zone`);
        }
        const verdict = validateNoProminentIndividual(defs, profile);
        assert.deepEqual(verdict.violations, [], `${scene.id}/${tier} prominent-individual check`);
      }
    }
  });

  it("places zero humans or animals within 20 m of the Hira cave mouth", () => {
    const scene = WORLD_SCENES.find((s) => s.id === "hira-cave")!;
    const cave = scene.landmarks!.find((l) => l.kind === "cave-entrance")!;
    const profile = getPopulationProfile("hira-cave")!;
    const quiet = profile.excludedZones.find((z) => z.reason === "sacred_quiet" && z.landmarkId === cave.id);
    assert.ok(quiet && quiet.radius >= 20, "hira cave must have a 20 m sacred-quiet excluded zone");
    for (const tier of TIERS) {
      const defs = createScenePopulationDefinitions(scene, tier);
      for (const d of defs) {
        if (d.kind === "human" || d.role === "animal") {
          const dist = Math.hypot(d.position[0] - cave.position.x, d.position[1] - cave.position.z);
          assert.ok(dist >= 20, `${d.id} is ${dist.toFixed(1)} m from the cave (must be ≥20 m)`);
        }
      }
      const humans = defs.filter((d) => d.kind === "human");
      assert.ok(humans.length <= 1, "at most one distant visitor");
      if (humans[0]) {
        const dist = Math.hypot(humans[0].position[0] - cave.position.x, humans[0].position[1] - cave.position.z);
        assert.ok(dist >= 25, `distant visitor must stand ≥25 m from the cave (got ${dist.toFixed(1)} m)`);
        assert.equal(humans[0].role, "visitor");
      }
    }
    assert.equal(createScenePopulationDefinitions(scene, "mobile-low").length, 0, "mobile-low keeps the cave approach empty");
  });

  it("keeps the closing scene to 2–4 quiet figures: edge background plus authored mosque enter/exit walkers", () => {
    const scene = WORLD_SCENES.find((s) => s.id === "madinah-closing")!;
    const profile = getPopulationProfile("madinah-closing")!;
    assert.equal(profile.backgroundOnly, true);
    assert.ok((profile.backgroundMinRadius ?? 0) >= 40);
    for (const tier of TIERS) {
      const defs = createScenePopulationDefinitions(scene, tier);
      const humans = defs.filter((d) => d.kind === "human");
      assert.ok(humans.length >= 2 && humans.length <= 4, `${tier}: closing humans ${humans.length} must be 2–4`);
      const mosqueWalkers = humans.filter((h) => h.zoneId === "mosque-enter-exit");
      assert.ok(mosqueWalkers.length <= 2, `${tier}: at most 2 authored mosque walkers`);
      for (const h of humans) {
        assert.ok(["visitor", "mosque_visitor", "resident"].includes(h.role as string));
        assert.ok(["idle", "walk", "rest"].includes(h.state as string), "quiet states only (no lament / sermon)");
        if (h.zoneId === "mosque-enter-exit") {
          // Owner exception: these walk to the mosque arcade and back out.
          assert.equal(h.role, "mosque_visitor");
          assert.ok(h.waypoints.length >= 2, "mosque walkers must walk a there-and-back path");
          const mosque = scene.landmarks!.find((l) => l.kind === "mosque-arcade")!;
          const nearest = Math.min(...h.waypoints.map(([x, z]) => Math.hypot(x - mosque.position.x, z - mosque.position.z)));
          assert.ok(nearest <= 12, `mosque walker must reach the arcade (nearest ${nearest.toFixed(1)} m)`);
        } else {
          const r = Math.hypot(h.position[0], h.position[1]);
          assert.ok(r >= (profile.backgroundMinRadius ?? 36), `${h.id} stands at ${r.toFixed(1)} m — must be in the background/edge`);
        }
      }
    }
    // No fire emitter in the closing scene.
    assert.equal((scene.props ?? []).some((p) => p.type === "campfire"), false);
  });

  it("keeps the mosque open: people enter/leave madinah-walk near the mosque naturally", () => {
    const scene = WORLD_SCENES.find((s) => s.id === "madinah-walk")!;
    const mosque = scene.landmarks!.find((l) => l.kind === "mosque-arcade")!;
    const profile = getPopulationProfile("madinah-walk")!;
    assert.equal(profile.excludedZones.some((z) => z.landmarkId === mosque.id), false, "the mosque must not be an excluded zone");
    const defs = createScenePopulationDefinitions(scene, "desktop-high");
    const nearMosque = defs.filter((d) => d.kind === "human" && Math.hypot(d.position[0] - mosque.position.x, d.position[1] - mosque.position.z) <= 18);
    assert.ok(nearMosque.length >= 1, "people should be present around the mosque");
    assert.ok(defs.some((d) => d.kind === "human" && d.role === "mosque_visitor"), "mosque visitor role present");
  });

  it("rejects humans without a passed review or inside an excluded zone (policy gate)", () => {
    const scene = WORLD_SCENES.find((s) => s.id === "badr-valley")!;
    const profile = getPopulationProfile("badr-valley")!;
    const marker = scene.landmarks!.find((l) => l.kind === "rock-outcrop")!;
    const base = createScenePopulationDefinitions(scene, "desktop-high");
    const sample = base.find((d) => d.kind === "human")!;
    const unreviewed = { ...sample, id: "test-unreviewed", religiousReview: undefined };
    const inside = { ...sample, id: "test-inside", position: [marker.position.x, marker.position.z] as [number, number] };
    const filtered = applySeerahPopulationPolicy([sample, unreviewed, inside], scene.id, profile);
    assert.ok(filtered.some((d) => d.id === sample.id));
    assert.equal(filtered.some((d) => d.id === "test-unreviewed"), false, "unreviewed human is rejected");
    assert.equal(filtered.some((d) => d.id === "test-inside"), false, "human inside an excluded zone is rejected");
  });

  it("keeps distant gatherings in their scenes with honest distance, gain and the no-combat/no-blood contract", () => {
    const allowed = [
      "badr-valley", "uhud-mountain", "khandaq-trench", "makkah-fath", "arafat-plain",
      "hijrah-road", "hunayn-valley", "tabuk-plain",
    ];
    assert.deepEqual(Object.values(DISTANT_GATHERINGS).map((g) => g.sceneId).sort(), [...allowed].sort());
    for (const scene of WORLD_SCENES) {
      const gathering = getDistantGathering(scene.id);
      if (allowed.includes(scene.id)) {
        assert.ok(gathering, `${scene.id} must define a distant gathering`);
        assert.ok(gathering!.distanceMeters[0] >= 80, "distance ≥80 m");
        assert.ok(gathering!.presentation.maxGain <= 0.25, "far bed gain ≤0.25");
        // Owner decision 2026-12-20: weapons and banners are authorized world
        // elements; combat, blood and a prominent individual stay forbidden.
        assert.deepEqual([...gathering!.forbidden].sort(), ["blood", "combat", "prominent-individual"]);
        for (const tier of TIERS) {
          assert.ok(gathering!.countRange[tier][0] >= 0 && gathering!.countRange[tier][1] <= 40);
        }
      } else {
        assert.equal(gathering, null, `${scene.id} must not have a distant gathering`);
      }
    }
  });

  it("keeps NPC archetypes anonymous, functional and free of named historical figures", () => {
    const json = JSON.stringify(NPC_ARCHETYPES);
    assert.doesNotMatch(json, /historicalName|prophet|companion|صحاب|نبي/i);
    assert.doesNotMatch(json, /محمد|أحمد|أبو بكر|عمر بن|عثمان|علي بن|حمزة|خديجة|عائشة|فاطمة/);
    for (const archetype of Object.values(NPC_ARCHETYPES)) {
      assert.equal(archetype.religiousReview, "PASS");
      assert.equal(archetype.noProminentIndividual, true);
      assert.equal(archetype.motionMode, "procedural-rig");
      assert.ok(archetype.clips.idle && archetype.clips.walk);
    }
  });

  // ---- SCENE_HUMAN_POLICY (owner decision 2026-12-16, final prompt §3) ----

  it("defaults SCENE_HUMAN_POLICY to OFF for any unlisted scene and matches the owner table", () => {
    const sceneIds = WORLD_SCENES.map((s) => s.id);
    assert.equal(resolveSceneHumanPolicy("not-a-scene"), "OFF");
    assert.equal(resolveSceneHumanPolicy(""), "OFF");
    // Every registered scene must be listed explicitly — no silent drift.
    for (const id of sceneIds) {
      assert.ok(id in SCENE_HUMAN_POLICY, `${id} must appear in SCENE_HUMAN_POLICY`);
    }
    assert.deepEqual(
      Object.entries(SCENE_HUMAN_POLICY).filter(([, p]) => p === "CIVIL").map(([id]) => id).sort(),
      [
        "arafat-plain",
        "badr-valley",
        "desert-camp",
        "hijrah-road",
        "hunayn-valley",
        "khandaq-trench",
        "khaybar-oasis",
        "madinah-closing",
        "madinah-walk",
        "makkah-dwellings",
        "makkah-fath",
        "makkah-lanes",
        "tabuk-plain",
        "uhud-mountain",
      ].sort(),
    );
    // The hira cave keeps its guard: the cave is tied to the Prophet ﷺ, so
    // people stay beyond the far radius and never approach the cave mouth.
    assert.deepEqual(
      Object.entries(SCENE_HUMAN_POLICY).filter(([, p]) => p === "FAR").map(([id]) => id).sort(),
      ["hira-cave"],
    );
  });

  it("enforces the policy per scene: OFF has no humans, FAR keeps them beyond the radius, CIVIL has near people", () => {
    for (const scene of WORLD_SCENES) {
      const policy = resolveSceneHumanPolicy(scene.id);
      const profile = getPopulationProfile(scene.id);
      assert.ok(profile, `${scene.id} needs a population profile`);
      for (const tier of TIERS) {
        const definitions = createScenePopulationDefinitions(scene, tier);
        const humans = definitions.filter((d) => d.kind === "human");
        if (policy === "OFF") {
          assert.equal(humans.length, 0, `${scene.id}/${tier}: OFF scene must have zero humans`);
          continue;
        }
        if (policy === "FAR") {
          const origin = scene.id === "hira-cave"
            ? (scene.landmarks ?? []).find((l) => l.kind === "cave-entrance")?.position ?? scene.entryPosition
            : scene.entryPosition;
          const minR = farHumanMinRadiusMeters(scene.id);
          for (const h of humans) {
            const dist = Math.hypot(h.position[0] - origin.x, h.position[1] - origin.z);
            assert.ok(
              dist >= minR,
              `${scene.id}/${tier}: human ${h.id} at ${dist.toFixed(1)} m violates FAR minimum ${minR} m`,
            );
          }
        }
        if (policy === "CIVIL" && tier === "balanced") {
          assert.ok(humans.length > 0, `${scene.id}: CIVIL scene must host near people`);
        }
      }
    }
  });

  it("carries mosque enter/exit movement in madinah-walk and madinah-closing only", () => {
    for (const scene of WORLD_SCENES) {
      const definitions = createScenePopulationDefinitions(scene, "balanced");
      const mosqueWalkers = definitions.filter((d) => d.zoneId === "mosque-enter-exit");
      if (scene.id === "madinah-walk" || scene.id === "madinah-closing") {
        assert.ok(mosqueWalkers.length > 0, `${scene.id} must host mosque enter/exit walkers`);
        for (const w of mosqueWalkers) {
          assert.equal(w.role, "mosque_visitor");
          assert.equal(w.religiousReview, "PASS");
          assert.ok(w.waypoints.length >= 2, "enter/exit walkers must walk a there-and-back path");
        }
      } else {
        assert.equal(mosqueWalkers.length, 0, `${scene.id} must not host authored mosque walkers`);
      }
    }
  });

  it("carries no name-like field on any generated figure", () => {
    for (const scene of WORLD_SCENES) {
      const definitions = createScenePopulationDefinitions(scene, "balanced");
      for (const d of definitions) {
        assert.equal("historicalName" in d, false, `${scene.id}/${d.id} must not carry historicalName`);
        assert.ok(!/narrator|hero|قائد|بطل/i.test(d.id), `${d.id} must not suggest a specific person`);
      }
    }
  });

  // ---- Owner arrival-floor table (correction brief §5, 2026-12-17) ----

  it("meets the owner arrival-floor table within 100 m of entry at the balanced tier", () => {
    for (const scene of WORLD_SCENES) {
      const floor = getArrivalFloor(scene.id);
      if (!floor) continue;
      const definitions = createScenePopulationDefinitions(scene, "balanced");
      const origin = scene.entryPosition;
      const within100 = (d: { position: readonly [number, number] }) =>
        Math.hypot(d.position[0] - origin.x, d.position[1] - origin.z) <= 100;
      if (floor.humans) {
        const humans = definitions.filter((d) => d.kind === "human" && within100(d));
        assert.ok(
          humans.length >= floor.humans,
          `${scene.id}: arrival floor ${floor.humans} humans within 100 m — got ${humans.length}`,
        );
        // FAR scenes: every human must also honor the far minimum radius.
        if (resolveSceneHumanPolicy(scene.id) === "FAR") {
          const minR = farHumanMinRadiusMeters(scene.id);
          for (const h of humans) {
            const dist = Math.hypot(h.position[0] - origin.x, h.position[1] - origin.z);
            assert.ok(dist >= minR, `${scene.id}: far human ${h.id} at ${dist.toFixed(1)} m violates FAR ${minR} m`);
          }
        }
      }
      for (const [species, minimum] of Object.entries(floor.animals ?? {})) {
        const count = definitions.filter((d) => d.species === species && within100(d)).length;
        assert.ok(
          count >= (minimum ?? 0),
          `${scene.id}: arrival floor ${minimum} ${species} within 100 m — got ${count}`,
        );
      }
    }
  });

  it("keeps arrival-floor rings inside their policy bands (FAR ≥86 m, CIVIL ≤68 m)", () => {
    for (const scene of WORLD_SCENES) {
      const definitions = createScenePopulationDefinitions(scene, "balanced");
      const origin = scene.entryPosition;
      const policy = resolveSceneHumanPolicy(scene.id);
      for (const d of definitions) {
        if (d.kind !== "human") continue;
        const dist = Math.hypot(d.position[0] - origin.x, d.position[1] - origin.z);
        if (d.zoneId === "arrival-far-ring") {
          assert.ok(dist >= 86 && dist <= 98, `${scene.id}: far-ring ${d.id} at ${dist.toFixed(1)} m outside the 86–98 m band`);
        }
        if (d.zoneId === "arrival-civil-ring") {
          assert.ok(dist >= 16 && dist <= 68, `${scene.id}: civil-ring ${d.id} at ${dist.toFixed(1)} m outside the 16–68 m band`);
          assert.equal(policy, "CIVIL", `${scene.id}: a civil ring must not exist under ${policy} policy`);
        }
      }
    }
  });
});
