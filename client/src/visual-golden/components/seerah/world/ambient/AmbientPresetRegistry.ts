/** Deterministic anonymous population presets. No named participants, unit
 * counts, sacred routes, or re-enacted events are claimed by these layouts. */
import type { WorldSceneConfig } from "../world-types";
import type {
  AmbientBehaviorState,
  AmbientEntityDefinition,
  AmbientEntityKind,
  AmbientPresetName,
  AmbientQualityTier,
  AmbientRole,
} from "./AmbientTypes";

export const AMBIENT_SCENE_PRESETS: Record<string, AmbientPresetName[]> = {
  "desert-camp": ["camp", "caravan", "market"],
  "badr-valley": ["camp", "caravan"],
  "uhud-mountain": ["caravan"],
  "khandaq-trench": ["camp"],
  "madinah-walk": ["market", "camp", "caravan"],
  "hira-cave": ["visitor"],
  "hijrah-road": ["caravan", "camp"],
  "khaybar-oasis": ["oasis", "camp", "market"],
  "hunayn-valley": ["caravan"],
  "tabuk-plain": ["caravan", "camp"],
  "makkah-fath": ["market", "camp"],
  "makkah-dwellings": ["market", "camp"],
  "makkah-lanes": ["market"],
  "arafat-plain": ["camp", "caravan"],
  "madinah-closing": ["closing"],
};

const DENSITY = {
  // A market street with a handful of people is not a city, and a "column"
  // of ten figures is not an army. These are the authored ceilings: the
  // manager builds this layout once, then the active slice shrinks with the
  // device (densityScale) and with the live performance budget.
  low: { market: 16, camp: 10, caravan: 10, march: 8, oasis: 12, visitor: 1, closing: 2 },
  medium: { market: 38, camp: 22, caravan: 20, march: 18, oasis: 26, visitor: 1, closing: 3 },
  high: { market: 66, camp: 36, caravan: 30, march: 30, oasis: 44, visitor: 1, closing: 4 },
} as const;

function random(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function definition(
  preset: AmbientPresetName,
  kind: AmbientEntityKind,
  role: AmbientRole,
  state: AmbientBehaviorState,
  index: number,
  position: [number, number],
  waypoints: Array<[number, number]>,
  phase: number,
  speed = 1,
  scale?: number,
): AmbientEntityDefinition {
  const serial = String(index + 1).padStart(3, "0");
  return {
    id: `ambient_${role === "animal" ? kind : role}_${preset}_${serial}`,
    preset,
    role,
    kind,
    state,
    position,
    waypoints,
    speed: speed * (0.88 + (phase % 0.17)),
    scale: scale ?? (0.92 + (phase % 0.14)),
    phase: phase * Math.PI * 2,
  };
}

function market(count: number, rng: () => number, sceneId: string): AmbientEntityDefinition[] {
  const result: AmbientEntityDefinition[] = [];
  const roles: Array<{ role: AmbientRole; state: AmbientBehaviorState }> = [
    { role: "merchant", state: "gesture" },
    { role: "craftsman", state: "work" },
    { role: "porter", state: "walk" },
    { role: "traveler", state: "walk" },
    { role: "water_carrier", state: "walk" },
  ];
  if (sceneId === "madinah-walk") {
    // The street market: two counter-rows of traders facing each other along
    // the whole main street. The stalls line the shoulders, the carriageway
    // stays walkable, and the crowd thins naturally at the far gate. Vendors
    // stay at their canopies; porters, travellers and water-carriers carry
    // their loads up and down the street between them.
    const vendorCount = Math.max(4, Math.round(count * 0.58));
    const walkerCount = Math.max(2, Math.round(count * 0.28));
    const animalCount = Math.max(2, count - vendorCount - walkerCount);
    const zStart = 38;
    // Denser crowds must fill the same street, not extend it into the desert:
    // the row tightens as the count grows and never runs past the market gate.
    const zStep = Math.min(4.7, Math.max(2.0, 46 / Math.max(1, Math.ceil(vendorCount / 2))));
    for (let i = 0; i < vendorCount; i++) {
      const row = i % 2 === 0 ? 1 : -1;
      const x = row * 4.6;
      const z = zStart - Math.floor(i / 2) * zStep;
      const role = i % 3 === 2
        ? { role: "merchant" as AmbientRole, state: "gesture" as AmbientBehaviorState }
        : { role: "craftsman" as AmbientRole, state: "work" as AmbientBehaviorState };
      result.push(definition("market", "human", role.role, role.state, i, [x, z], [], rng(), 0.62));
    }
    for (let i = 0; i < walkerCount; i++) {
      const role: AmbientRole = i % 3 === 0 ? "porter" : i % 4 === 0 ? "water_carrier" : "traveler";
      const lane = i % 2 === 0 ? 2.5 : -2.5;
      const z = 40 - (i / Math.max(1, walkerCount - 1)) * 44;
      result.push(definition("market", "human", role, "walk", vendorCount + i,
        [lane, z],
        [[lane, z], [lane, z - 14], [lane + (i % 2 === 0 ? 1.6 : -1.6), z - 26]], rng(),
        role === "porter" ? 0.8 : 0.7));
    }
    // The load line: pack camels and horses parked on the east verge ahead of
    // the central stalls, clear of the walkway. Caravan animals on a city
    // street are as much of the scene as the canopies.
    for (let i = 0; i < animalCount; i++) {
      const kind: AmbientEntityKind = i % 3 === 1 ? "horse" : "camel";
      result.push(definition("market", kind, "animal", "idle", vendorCount + walkerCount + i,
        [7.6, 24 - (i / Math.max(1, animalCount - 1)) * 18], [], rng(), 0.42));
    }
    return result;
  }
  const cx = 0;
  const cz = 12;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const radius = 7 + (i % 4) * 2.6;
    const x = cx + Math.cos(angle) * radius;
    const z = cz + Math.sin(angle) * radius;
    const role = roles[i % roles.length];
    const stationary = role.state === "work" || role.state === "gesture";
    result.push(definition("market", "human", role.role, role.state, i, [x, z], stationary ? [] : [
      [x, z],
      [cx + Math.cos(angle + 1.4) * radius, cz + Math.sin(angle + 1.4) * radius],
      [cx + Math.cos(angle + 2.8) * (radius + 2), cz + Math.sin(angle + 2.8) * (radius + 2)],
    ], rng(), role.role === "porter" ? 0.82 : 0.68));
  }
  const packAnimals = Math.max(2, Math.round(count / 5));
  for (let i = 0; i < packAnimals; i++) {
    const kind: AmbientEntityKind = i % 3 === 0 ? "horse" : "camel";
    result.push(definition("market", kind, "animal", "idle", count + i,
      [cx + 14 + (i % 3) * 2.6, cz - 10 + Math.floor(i / 3) * 3.4], [], rng(), 0.42));
  }
  return result;
}

function camp(count: number, rng: () => number, sceneId: string): AmbientEntityDefinition[] {
  const result: AmbientEntityDefinition[] = [];
  // A camp sits beside the road, not on it. The desert stop keeps its
  // authored centre; the long Hijrah road gets its rest stop further from
  // the traveller's corridor.
  const anchorX = sceneId === "hijrah-road" ? 15 : 5;
  const anchorZ = sceneId === "hijrah-road" ? 16 : 12;
  for (let i = 0; i < count; i++) {
    const role: AmbientRole = i % 5 === 0 ? "water_carrier" : i % 4 === 0 ? "shepherd" : "caravan_worker";
    const state: AmbientBehaviorState = role === "water_carrier" ? "walk" : i % 3 === 0 ? "rest" : i % 3 === 1 ? "work" : "idle";
    const angle = (i / count) * Math.PI * 2;
    const radius = 7.5 + (i % 5) * 1.8;
    const x = anchorX + Math.cos(angle) * radius;
    const z = anchorZ + Math.sin(angle) * radius;
    result.push(definition("camp", "human", role, state, i, [x, z], state === "walk" ? [
      [x, z], [anchorX + 7, anchorZ - 4], [anchorX - 1, anchorZ - 10], [anchorX - 6, anchorZ + 2],
    ] : [], rng(), 0.62));
  }
  const animals = Math.max(4, Math.floor(count / 3));
  const animalKinds: AmbientEntityKind[] = ["goat", "sheep", "camel", "goat", "horse"];
  for (let i = 0; i < animals; i++) {
    const kind = animalKinds[i % animalKinds.length];
    const x = anchorX - 18 - (i % 4) * 2.8;
    const z = anchorZ - 7 + Math.floor(i / 4) * 3.6;
    result.push(definition("camp", kind, "animal", kind === "camel" || kind === "horse" ? "rest" : "walk", count + i,
      [x, z], kind === "camel" || kind === "horse" ? [] : [[x, z], [x - 5, z + 3], [x + 2, z + 6]], rng(), 0.34));
  }
  const birds = Math.max(1, Math.floor(count / 5));
  for (let i = 0; i < birds; i++) {
    const offset = i * 5;
    result.push(definition("camp", "bird", "animal", "walk", count + animals + i,
      [-8 + offset, 18], [[-8 + offset, 18], [8 + offset, 4], [18 - offset, -10], [-12, -2], [-8 + offset, 18]],
      rng(), 1.15));
  }
  // The picket line: the horses and camels of the camp itself, tethered in
  // the open beside the tents. These are the animals that make a camp read
  // as a working stop rather than a ring of people in a field.
  const mounts = count >= 18 ? 5 : count >= 10 ? 3 : 0;
  for (let i = 0; i < mounts; i++) {
    const kind: AmbientEntityKind = i % 2 === 0 ? "horse" : "camel";
    result.push(definition("camp", kind, "animal", "idle", count + animals + birds + i,
      [anchorX + 13 + (i % 2) * 2.1, anchorZ - 9 + Math.floor(i / 2) * 2.8], [], rng(), 0.38));
  }
  return result;
}

function caravan(count: number, rng: () => number, sceneId: string): AmbientEntityDefinition[] {
  const result: AmbientEntityDefinition[] = [];
  const distant = sceneId === "hira-cave";
  const route: Array<[number, number]> = distant
    ? [[42, 48], [48, 20], [43, -12], [50, -42], [42, 48]]
    : [[24, 52], [20, 28], [25, 2], [18, -26], [24, -52], [30, -24], [28, 8], [24, 52]];
  // A working caravan is mostly animals: camels carrying the loads, pack
  // horses, and a smaller number of people walking beside them.
  const humans = Math.max(2, Math.ceil(count * 0.4));
  for (let i = 0; i < count; i++) {
    const human = i < humans;
    const animalIndex = i - humans;
    const kind: AmbientEntityKind = human ? "human" : animalIndex % 4 === 3 ? "horse" : "camel";
    const role: AmbientRole = human ? (i % 3 === 0 ? "porter" : "caravan_worker") : "animal";
    const start = route[i % (route.length - 1)];
    const offset = (i % 3 - 1) * 2.3;
    result.push(definition("caravan", kind, role, "walk", i,
      [start[0] + offset, start[1] + Math.floor(i / route.length) * 3],
      route.map(([x, z]) => [x + offset, z] as [number, number]), rng(),
      human ? 0.72 : kind === "horse" ? 1.0 : 0.62));
  }
  return result;
}

/**
 * A living army column in open ground - not a flat grid, not a re-enacted
 * charge. The traveller walks up the wadi floor / the plain and the army
 * stands ahead of them:
 * - a vanguard rank nearest the visitor,
 * - the main body in staggered files behind it,
 * - cavalry wings on both flanks riding ahead of the body,
 * - sentinels watching the perimeter,
 * - a living supply train at the rear (camel, porter, pack animals).
 *
 * It is an artistic reconstruction - a generic, anonymous column in open
 * ground. No named units, no counted army, no banners bearing a sigil, no
 * re-enacted charge; the soldiers simply advance and re-form in a slow loop.
 * Each scene has its own ground, so the column is offset to a side that keeps
 * the road clear and stays off the authored mountains.
 * Every entity is anonymousEnvironmentalEntity: heads are veiled, banners are
 * blank cloth fields with no sigil or text, no faces are ever modelled.
 */
/**
 * A civilian traveller column (never soldiers): anonymous walkers, porters and
 * guides with pack camels and horses. No weapons, no formation, no banner —
 * Document E R-05 replaced the old military "march" preset.
 */
function march(count: number, rng: () => number, sceneId: string): AmbientEntityDefinition[] {
  const result: AmbientEntityDefinition[] = [];
  const baseZ = sceneId === "hira-cave" ? -40 : 34;
  const humans = Math.max(2, Math.ceil(count * 0.36));
  for (let i = 0; i < count; i++) {
    const human = i < humans;
    const kind: AmbientEntityKind = human ? "human" : i % 4 === 0 ? "horse" : "camel";
    const role: AmbientRole = human ? (i % 3 === 0 ? "traveller" : i % 3 === 1 ? "porter" : "caravan_guide") : "animal";
    const lane = ((i % 5) - 2) * 2.1;
    const z = baseZ - i * 1.4;
    result.push(definition("march", kind, role, human ? "walk" : "idle", i, [lane, z],
      human ? [[lane, z], [lane, z - 10], [lane + 1.2, z - 18]] : [], rng(), human ? 0.66 : 0.45));
  }
  return result;
}

/** Oasis life: gardeners, water carriers, traders and a few grazing animals. */
function oasis(count: number, rng: () => number, sceneId: string): AmbientEntityDefinition[] {
  const result: AmbientEntityDefinition[] = [];
  const roles: Array<{ role: AmbientRole; state: AmbientBehaviorState }> = [
    { role: "gardener", state: "work" },
    { role: "water_carrier", state: "walk" },
    { role: "merchant", state: "gesture" },
    { role: "herder", state: "idle" },
    { role: "porter", state: "walk" },
  ];
  const humans = Math.max(2, Math.round(count * 0.55));
  for (let i = 0; i < humans; i++) {
    const angle = (i / humans) * Math.PI * 2;
    const radius = 9 + (i % 4) * 2.4;
    const x = Math.cos(angle) * radius;
    const z = -8 + Math.sin(angle) * radius;
    const picked = roles[i % roles.length];
    result.push(definition("oasis", "human", picked.role, picked.state, i, [x, z],
      picked.state === "walk" ? [[x, z], [x * 0.7 + 1.5, z + 4], [x * 0.8, z - 3]] : [], rng(), 0.64));
  }
  const animals = Math.max(2, count - humans);
  const kinds: AmbientEntityKind[] = ["sheep", "goat", "camel", "bird"];
  for (let i = 0; i < animals; i++) {
    const kind = kinds[i % kinds.length];
    const angle = (i / animals) * Math.PI * 2 + 0.6;
    const radius = 15 + (i % 3) * 2;
    result.push(definition("oasis", kind, "animal", "idle", humans + i,
      [Math.cos(angle) * radius, -8 + Math.sin(angle) * radius], [], rng(), 0.4));
  }
  return result;
}

/** Hira approach: one distant silent visitor at most, plus far birds (no cave-side life). */
function visitor(count: number, rng: () => number, sceneId: string): AmbientEntityDefinition[] {
  const result: AmbientEntityDefinition[] = [];
  if (count >= 1) {
    result.push(definition("visitor", "human", "visitor", "idle", 0, [4, 13], [], rng(), 0.6));
  }
  result.push(definition("visitor", "bird", "animal", "idle", 1, [36, -34], [], rng(), 0.8));
  return result;
}

/** Madinah closing: a few quiet figures at the outer edge only (no centre, no lament). */
function closing(count: number, rng: () => number, sceneId: string): AmbientEntityDefinition[] {
  const result: AmbientEntityDefinition[] = [];
  const total = Math.min(4, Math.max(2, count));
  for (let i = 0; i < total; i++) {
    const angle = Math.PI * 0.75 + (i / total) * Math.PI * 0.9;
    const radius = 46 + (i % 2) * 3;
    const role: AmbientRole = i % 2 === 0 ? "visitor" : "mosque_visitor";
    result.push(definition("closing", "human", role, i % 2 === 0 ? "idle" : "walk", i,
      [Math.cos(angle) * radius, Math.sin(angle) * radius],
      i % 2 === 0 ? [] : [[Math.cos(angle) * radius, Math.sin(angle) * radius], [Math.cos(angle + 0.25) * (radius + 2), Math.sin(angle + 0.25) * (radius + 2)]],
      rng(), 0.52));
  }
  result.push(definition("closing", "bird", "animal", "idle", total, [24, -40], [], rng(), 0.7));
  return result;
}

export function createAmbientPresetDefinitions(
  scene: WorldSceneConfig,
  preset: AmbientPresetName,
  quality: AmbientQualityTier,
): AmbientEntityDefinition[] {
  const rng = random(scene.seed + preset.length * 7919 + DENSITY[quality][preset]);
  switch (preset) {
    case "market": return market(DENSITY[quality][preset], rng, scene.id);
    case "camp": return camp(DENSITY[quality][preset], rng, scene.id);
    case "caravan": return caravan(DENSITY[quality][preset], rng, scene.id);
    case "march": return march(DENSITY[quality][preset], rng, scene.id);
    case "oasis": return oasis(DENSITY[quality][preset], rng, scene.id);
    case "visitor": return visitor(DENSITY[quality][preset], rng, scene.id);
    case "closing": return closing(DENSITY[quality][preset], rng, scene.id);
  }
}

/**
 * Policy note: the old `no_people` filter was replaced on 2026-12-16 by the
 * owner-approved `anonymous-contextual` policy. The gate now lives in
 * `population/PopulationRegistry.ts` (`applySeerahPopulationPolicy`) and is
 * applied by AmbientCrowdManager, which requires a scene population profile,
 * a passed religious review, and no placement inside excluded zones.
 */
