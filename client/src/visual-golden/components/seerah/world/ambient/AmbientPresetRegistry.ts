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

  "hijrah-road": ["caravan"],
  // Hira receives only a distant, generic travelling route; nothing enacts
  // revelation or assigns an identity to anyone near the cave.
  "hira-cave": ["caravan"],
};

const DENSITY = {
  low: { market: 6, camp: 5, caravan: 5, march: 10 },
  medium: { market: 11, camp: 9, caravan: 8, march: 18 },
  high: { market: 17, camp: 14, caravan: 12, march: 28 },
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
    // The street market: two counter-rows of traders facing each other across
    // the main street, one beside each line of stall canopies. A ring of
    // vendors in open ground put half the crowd inside a wall; two rows keep
    // the carriageway walkable and the street reads as a market, not dirt.
    // Vendors (gesture/work) stay put at their stalls; a few porters,
    // travellers and water-carriers carry their loads along the street.
    const zStart = 29.5;
    const zStep = 4.4;
    for (let i = 0; i < count; i++) {
      const row = i % 2 === 0 ? 1 : -1;
      const x = row * 4.4;
      const z = zStart + Math.floor(i / 2) * zStep;
      const role = roles[i % roles.length];
      const stationary = role.state === "work" || role.state === "gesture";
      result.push(definition("market", "human", role.role, role.state, i, [x, z], stationary ? [] : [
        [x, z],
        [x, z - 12],
        [x, z - 22],
      ], rng(), role.role === "porter" ? 0.82 : 0.68));
    }
    // The load line: pack camels and one horse led in, parked on the east
    // verge ahead of the stalls so the walkway stays clear.
    for (let i = 0; i < 3; i++) {
      const kind: AmbientEntityKind = i === 2 ? "horse" : "camel";
      result.push(definition("market", kind, "animal", "idle", count + i,
        [6.8, 21 - i * 3.4], [], rng(), 0.45));
    }
    return result;
  }
  const cx = 0;
  const cz = 12;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const radius = 7 + (i % 3) * 3;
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
  const packAnimals = Math.max(1, Math.floor(count / 5));
  for (let i = 0; i < packAnimals; i++) {
    const kind: AmbientEntityKind = i % 2 === 0 ? "camel" : "horse";
    result.push(definition("market", kind, "animal", "idle", count + i,
      [cx + 15 + i * 3, cz - 8], [], rng(), 0.45));
  }
  return result;
}

function camp(count: number, rng: () => number): AmbientEntityDefinition[] {
  const result: AmbientEntityDefinition[] = [];
  for (let i = 0; i < count; i++) {
    const role: AmbientRole = i % 5 === 0 ? "water_carrier" : i % 4 === 0 ? "shepherd" : "caravan_worker";
    const state: AmbientBehaviorState = role === "water_carrier" ? "walk" : i % 3 === 0 ? "rest" : i % 3 === 1 ? "work" : "idle";
    const angle = (i / count) * Math.PI * 2;
    const radius = 8 + (i % 4) * 2;
    const x = 5 + Math.cos(angle) * radius;
    const z = 12 + Math.sin(angle) * radius;
    result.push(definition("camp", "human", role, state, i, [x, z], state === "walk" ? [
      [x, z], [12, 8], [4, 2], [-4, 14],
    ] : [], rng(), 0.62));
  }
  const animals = Math.max(2, Math.floor(count / 3));
  for (let i = 0; i < animals; i++) {
    const kind: AmbientEntityKind = i % 3 === 0 ? "goat" : i % 3 === 1 ? "sheep" : "camel";
    const x = -13 - (i % 3) * 3;
    const z = 5 + Math.floor(i / 3) * 4;
    result.push(definition("camp", kind, "animal", kind === "camel" ? "rest" : "walk", count + i,
      [x, z], kind === "camel" ? [] : [[x, z], [x - 5, z + 3], [x + 2, z + 6]], rng(), 0.34));
  }
  const birds = Math.max(1, Math.floor(count / 5));
  for (let i = 0; i < birds; i++) {
    const offset = i * 5;
    result.push(definition("camp", "bird", "animal", "walk", count + animals + i,
      [-8 + offset, 18], [[-8 + offset, 18], [8 + offset, 4], [18 - offset, -10], [-12, -2], [-8 + offset, 18]],
      rng(), 1.15));
  }
  return result;
}

function caravan(count: number, rng: () => number, sceneId: string): AmbientEntityDefinition[] {
  const result: AmbientEntityDefinition[] = [];
  const distant = sceneId === "hira-cave";
  const route: Array<[number, number]> = distant
    ? [[42, 48], [48, 20], [43, -12], [50, -42], [42, 48]]
    : [[24, 52], [20, 28], [25, 2], [18, -26], [24, -52], [30, -24], [28, 8], [24, 52]];
  const humans = Math.max(2, Math.ceil(count * 0.55));
  for (let i = 0; i < count; i++) {
    const human = i < humans;
    const role: AmbientRole = human ? (i % 3 === 0 ? "porter" : "caravan_worker") : "animal";
    const start = route[i % (route.length - 1)];
    const offset = (i % 3 - 1) * 2.2;
    result.push(definition("caravan", human ? "human" : "camel", role, "walk", i,
      [start[0] + offset, start[1] + Math.floor(i / route.length) * 3],
      route.map(([x, z]) => [x + offset, z] as [number, number]), rng(), human ? 0.72 : 0.62));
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
  const fileGap = 1.9; // spacing between files within a rank
  const rankGap = 2.4; // depth between ranks
  const files = 8; // men per rank

  const cavalryCount = Math.max(3, Math.round(count * 0.22)); // both wings
  const sentinelCount = Math.max(2, Math.round(count * 0.08)); // flank guards
  const supplyCount = Math.max(2, Math.round(count * 0.14)); // living logistics tail
  const infantryCount = Math.max(6, count - cavalryCount - sentinelCount - supplyCount);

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

  // ---- Supply train: a SHORT, LIVING TAIL at the rear of the column ----
  // A camel walking the road, a porter carrying a load, and a camels parked in
  // the shade - so the column has a moving logistics end, not just parked
  // animals. All generic, anonymous and faceless.
  const tailStartZ = frontZ - 2.5;
  result.push(definition("march", "camel", "animal", "walk", 200,
    [columnX + 3.5, tailStartZ],
    [[columnX + 3.5, tailStartZ], [columnX + 3.5, tailStartZ - 6], [columnX + 3.5, tailStartZ - 2], [columnX + 3.5, tailStartZ]],
    rng(), 0.55));
  result.push(definition("march", "human", "porter", "walk", 201,
    [columnX - 3.5, tailStartZ + 0.5],
    [[columnX - 3.5, tailStartZ + 0.5], [columnX - 3.5, tailStartZ - 5.5], [columnX - 3.5, tailStartZ + 0.5]],
    rng(), 0.5));
  for (let i = 0; i < Math.max(0, supplyCount - 2); i += 1) {
    const z = tailStartZ - 5 - i * 3;
    const parked = i % 2 === 0;
    result.push(definition("march", parked ? "camel" : "horse", "animal", "idle", 202 + i,
      [columnX + (parked ? 5 : 4.5), z], [], rng(), 0.4));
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
    case "camp": return camp(DENSITY[quality][preset], rng);
    case "caravan": return caravan(DENSITY[quality][preset], rng, scene.id);
    case "march": return march(DENSITY[quality][preset], rng, scene.id);
  }
}
