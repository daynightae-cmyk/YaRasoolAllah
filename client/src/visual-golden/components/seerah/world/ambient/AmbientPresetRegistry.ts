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
  "desert-camp": ["camp", "caravan"],
  "madinah-walk": ["market", "caravan", "camp"],
  "badr-valley": ["march", "caravan"],
  "uhud-mountain": ["march"],
  "khandaq-trench": ["march", "camp"],

  "hijrah-road": ["caravan", "camp"],
  // Hira receives only a distant, generic travelling route; nothing enacts
  // revelation or assigns an identity to anyone near the cave.
  "hira-cave": ["caravan"],
};

const DENSITY = {
  // A market street with a handful of people is not a city, and a "column"
  // of ten figures is not an army. These are the authored ceilings: the
  // manager builds this layout once, then the active slice shrinks with the
  // device (densityScale) and with the live performance budget.
  low: { market: 16, camp: 10, caravan: 10, march: 22 },
  medium: { market: 38, camp: 22, caravan: 20, march: 56 },
  high: { market: 66, camp: 36, caravan: 30, march: 116 },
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
  const prefix = role === "infantry_unit" || role === "cavalry_unit" ? "army" : "ambient";
  return {
    id: `${prefix}_${role === "animal" ? kind : role}_${preset}_${serial}`,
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
function march(count: number, rng: () => number, sceneId: string): AmbientEntityDefinition[] {
  const result: AmbientEntityDefinition[] = [];
  const khandaq = sceneId === "khandaq-trench";
  // Column centre line, set off the road; the traveller walks up beside it.
  // The vanguard sits in the mid-ground of the spawn view (a wall of soldiers
  // ahead of the visitor) and the ranks extend back into the valley - not a
  // grid parked a kilometre away that the fog swallows.
  const columnX = khandaq ? -11 : sceneId === "uhud-mountain" ? -15 : -8;
  const frontZ = khandaq ? -8 : sceneId === "uhud-mountain" ? 6 : 28;
  const fileGap = 1.85; // spacing between files within a rank
  const rankGap = 2.7; // depth between ranks
  const files = count >= 60 ? 12 : count >= 30 ? 10 : 8; // men per rank

  const cavalryCount = Math.max(3, Math.round(count * 0.16)); // per wing
  const sentinelCount = Math.max(2, Math.round(count * 0.09)); // flank guards
  const supplyCount = Math.max(3, Math.round(count * 0.14)); // living logistics tail
  const infantryCount = Math.max(6, count - cavalryCount * 2 - sentinelCount - supplyCount);

  // ---- Main body: ranks of infantry advancing toward the visitor --------
  for (let i = 0; i < infantryCount; i += 1) {
    const rank = Math.floor(i / files);
    const file = i % files;
    const x = columnX + (file - (files - 1) / 2) * fileGap + (rank % 2) * 0.5;
    const z = frontZ - rank * rankGap;
    // A slow advance and re-form: each rank steps forward and drifts back to a
    // slightly offset footing so the column shimmers rather than marching in
    // lockstep, and no one ever visibly walks in reverse.
    const step = 4 + (rank % 3) * 1.4;
    const route: Array<[number, number]> = [
      [x, z],
      [x + 1.1, z + step],
      [x - 0.7, z + step * 0.35],
      [x, z],
    ];
    // Scale varies slightly per figure so ranks read as individuals, not clones.
    const scale = 0.9 + rng() * 0.16;
    result.push(definition("march", "human", "infantry_unit", "march", i, [x, z], route, rng(), 0.7, scale));
  }

  // ---- Vanguard: the front-most rank steps slightly ahead of the column ---
  // One file at the head reads as the point of the spear, nearer the visitor
  // than the rest - a visible lead without any named commander.
  for (let i = 0; i < files; i += 1) {
    const x = columnX + (i - (files - 1) / 2) * fileGap;
    const z = frontZ + 1.8;
    const route: Array<[number, number]> = [
      [x, z],
      [x + 0.9, z + 2.6],
      [x - 0.5, z + 2.6 * 0.5],
      [x, z],
    ];
    result.push(definition("march", "human", "infantry_unit", "march", i + 1000, [x, z], route, rng(), 0.75));
  }

  // ---- Cavalry wings: looser lines on BOTH flanks, riding ahead of the body ----
  // Left wing.
  for (let i = 0; i < cavalryCount; i += 1) {
    const x = columnX - (files * fileGap * 0.5) - 5 - i * 0.15;
    const z = frontZ + 3 - i * 3.0;
    const route: Array<[number, number]> = [
      [x, z],
      [x - 3.5, z + 8],
      [x + 2.5, z + 13],
      [x, z],
    ];
    result.push(definition("march", "horse", "cavalry_unit", "march", i + 2000, [x, z], route, rng(), 1.0));
  }
  // Right wing.
  for (let i = 0; i < cavalryCount; i += 1) {
    const x = columnX + (files * fileGap * 0.5) + 5 + i * 0.15;
    const z = frontZ + 3 - i * 3.0;
    const route: Array<[number, number]> = [
      [x, z],
      [x + 3.5, z + 8],
      [x - 2.5, z + 13],
      [x, z],
    ];
    result.push(definition("march", "horse", "cavalry_unit", "march", i + 3000, [x, z], route, rng(), 1.0));
  }

  // ---- Sentinels: guards watching the flanks of the column --------------
  // They stand off the line of march and watch the perimeter, moving in a
  // short slow loop so the army reads as alert, not just parked men.
  for (let i = 0; i < sentinelCount; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = columnX + side * (files * fileGap * 0.5 + 6);
    const z = frontZ - (i % 4) * 2.5;
    const route: Array<[number, number]> = [
      [x, z],
      [x + side * 2.2, z + 3],
      [x, z + 6],
      [x, z],
    ];
    result.push(definition("march", "human", "infantry_unit", "idle", i + 4000, [x, z], route, rng(), 0.5));
  }

  // ---- Supply train: a LIVING TAIL at the rear of the column ----
  // A line of loaded camels walking with the column, porters carrying loads,
  // and the spare mounts picketed behind them - the army's moving logistics
  // end, not just parked silhouettes. All generic, anonymous and faceless.
  const tailStartZ = frontZ - 2.5;
  const packCamels = Math.max(1, Math.round(supplyCount * 0.4));
  const packPorters = Math.max(1, Math.round(supplyCount * 0.25));
  const parkedCount = Math.max(0, supplyCount - packCamels - packPorters);
  for (let i = 0; i < packCamels; i += 1) {
    const x = columnX + 4.8 + (i % 2) * 1.2;
    const z = tailStartZ - i * 2.8;
    result.push(definition("march", "camel", "animal", "walk", 5000 + i,
      [x, z],
      [[x, z], [x + 0.6, z - 6], [x, z - 10], [x, z]],
      rng(), 0.55));
  }
  for (let i = 0; i < packPorters; i += 1) {
    const x = columnX - 4.6 - (i % 2) * 0.9;
    const z = tailStartZ - i * 2.4;
    result.push(definition("march", "human", "porter", "walk", 5100 + i,
      [x, z],
      [[x, z], [x, z - 7], [x, z]],
      rng(), 0.5));
  }
  for (let i = 0; i < parkedCount; i += 1) {
    const kind: AmbientEntityKind = i % 2 === 0 ? "camel" : "horse";
    result.push(definition("march", kind, "animal", "idle", 5200 + i,
      [columnX + 7.4 + (i % 2) * 1.5, tailStartZ - 7 - i * 3.1], [], rng(), 0.4));
  }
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
  }
}

/**
 * The Seerah experience is governed by the no_people policy. Keep authored
 * animal and environmental life, but never turn a historical environment
 * into a populated scene or a visual re-enactment.
 */
export function applySeerahNoPeoplePolicy(
  definitions: AmbientEntityDefinition[],
): AmbientEntityDefinition[] {
  return definitions.filter((definition) => definition.kind !== "human");
}
