/**
 * kids-worlds/three/world-scene — genuine Three.js worlds for the eight
 * children's worlds (owner directive 2026-12-30: every kids section must be a
 * real 3D world, not a flat gate).
 *
 * One engine, one mood per world, all built on the project's bounded runtime
 * (`ThreeRuntime`). Each world has its own palette (worlds.config theme) and
 * its own sculpted scene:
 *
 *   quran     oasis pond · palms · lily flowers · fireflies
 *   prophets  story cabinet · glowing drawers · scrolls · lantern
 *   seerah    illuminated manuscript · glowing stations · hanging lanterns
 *   games     caravan market · striped canopies · date baskets
 *   creative  ornament workshop · rotating eight-point girih tile · tiles
 *   values    orchard · trees · glowing fruit lanterns
 *   sounds    night sky of remembrance · crescent · hanging lanterns · dome
 *   rewards   trail of milestones climbing to the golden star
 *
 * Rules: no human figure, no text painted into a texture, no audio. Reduced
 * motion renders one calm settled frame. Every resource is tracked through
 * `context.registerDisposable`.
 */
import * as THREE from "three";
import type {
  ThreeRuntimeContext,
  ThreeSceneHandle,
} from "@/visual-golden/components/three/three-runtime";

export type KidsWorldId =
  | "quran"
  | "prophets"
  | "seerah"
  | "games"
  | "creative"
  | "values"
  | "sounds"
  | "rewards";

interface WorldPalette {
  bg: number;
  bg2: number;
  ink: number;
  accent: number;
  ground: number;
  /** Dark worlds (seerah/sounds) get luminescent stars and a darker ground. */
  dark: boolean;
}

const PALETTE: Record<KidsWorldId, WorldPalette> = {
  quran: { bg: 0xeaf6e4, bg2: 0xcfe9c6, ink: 0x1d3a22, accent: 0x2f7d3a, ground: 0x9fd39a, dark: false },
  prophets: { bg: 0xf3e4c6, bg2: 0xe3c99a, ink: 0x3b2410, accent: 0x9a5b1f, ground: 0xd9b97f, dark: false },
  seerah: { bg: 0x0e1a33, bg2: 0x142547, ink: 0xf6eedc, accent: 0xc9a24b, ground: 0x0a1226, dark: true },
  games: { bg: 0xffe9c7, bg2: 0xffd08a, ink: 0x4a2b10, accent: 0xf08a3c, ground: 0xe8b96f, dark: false },
  creative: { bg: 0xede6fa, bg2: 0xd8ccf2, ink: 0x2a1f4a, accent: 0x6b49c0, ground: 0xc4b3e8, dark: false },
  values: { bg: 0xe6f4ec, bg2: 0xc9e7d5, ink: 0x123b30, accent: 0x0f5b4a, ground: 0x93d1ae, dark: false },
  sounds: { bg: 0x0b1330, bg2: 0x1b2a5c, ink: 0xeaf0ff, accent: 0x9fb7ff, ground: 0x0a1230, dark: true },
  rewards: { bg: 0xfff3d6, bg2: 0xf5d98f, ink: 0x4a3910, accent: 0x24739b, ground: 0xe8cf8a, dark: false },
};

function mulberry(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = Math.imul(value ^ (value >>> 15), value | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function starLoopPoints(outer: number, inner: number, z = 0): number[] {
  const pts: number[] = [];
  for (let i = 0; i <= 16; i += 1) {
    const angle = (i * Math.PI) / 8 - Math.PI / 2;
    const radius = i % 2 === 0 ? outer : inner;
    pts.push(Math.cos(angle) * radius, Math.sin(angle) * radius, z);
  }
  return pts;
}

function starShape(outer: number, inner: number): THREE.ShapeGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 16; i += 1) {
    const angle = (i * Math.PI) / 8 - Math.PI / 2;
    const radius = i % 2 === 0 ? outer : inner;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}

export interface KidsWorldHandle extends ThreeSceneHandle {
  setPointer(x: number, y: number): void;
  /** Pure raycast (hover): the station under NDC coordinates, no side effects. */
  pick(x: number, y: number): string | null;
  /** Tap/click: runs the in-scene mini-game action and returns the page id. */
  click(x: number, y: number): string | null;
  /** Highlight (hover) one station by id. */
  setHover(id: string | null): void;
}

export interface KidsWorldControls {
  setPointer(x: number, y: number): void;
}

function buildWorld(world: KidsWorldId, context: ThreeRuntimeContext): KidsWorldHandle {
  const palette = PALETTE[world];
  const reduced = context.motion === "reduced";
  const { renderer } = context;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(palette.bg);
  scene.fog = new THREE.FogExp2(palette.bg, palette.dark ? 0.028 : 0.018);

  const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 80);
  camera.position.set(0, 1.9, 6.4);
  camera.lookAt(0, 1.35, 0);

  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = palette.dark ? 1.15 : 1.05;

  scene.add(new THREE.AmbientLight(palette.dark ? 0x3a4a8a : 0xffffff, palette.dark ? 1.0 : 0.9));
  const hemi = new THREE.HemisphereLight(palette.bg, palette.ground, palette.dark ? 0.6 : 0.75);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(palette.dark ? 0xbfd0ff : 0xfff2d8, palette.dark ? 0.7 : 1.5);
  sun.position.set(3.5, 6, 4);
  scene.add(sun);
  const glow = new THREE.PointLight(palette.accent, palette.dark ? 2.2 : 0.8, 16, 2);
  glow.position.set(0, 2.2, 1.2);
  scene.add(glow);

  const tracked: Array<{ dispose(): void }> = [];
  const track = <T extends { dispose(): void }>(item: T): T => {
    tracked.push(item);
    return item;
  };

  // Raycast pickables: every interactive station of this world. A pick returns
  // the station id so the page can open its real card/game (same handlers the
  // DOM map used).
  const pickables: Array<{ id: string; object: THREE.Object3D; baseScale: number; hover: number }> = [];
  const addPickable = (id: string, object: THREE.Object3D) => {
    object.traverse((child) => {
      child.userData.kidsPick = id;
    });
    pickables.push({ id, object, baseScale: object.scale.x || 1, hover: 0 });
    return object;
  };
  // Optional in-scene mini-game click handler: receives the clicked station id
  // and returns the id the page should receive (or null to swallow the click).
  let clickHandler: ((id: string) => string | null) | null = null;

  /** A soft radial glow sprite (canvas texture, no external asset). */
  function glowSprite(color: number, scale: number, opacity = 0.9): THREE.Sprite {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      const c = new THREE.Color(color);
      const rgb = `${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)}`;
      const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, `rgba(${rgb},1)`);
      grad.addColorStop(0.4, `rgba(${rgb},0.35)`);
      grad.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
    }
    const tex = track(new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = track(
      new THREE.SpriteMaterial({ map: tex, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    const sprite = new THREE.Sprite(mat);
    sprite.scale.setScalar(scale);
    return sprite;
  }

  /** Faceted star field / fireflies. */
  function particles(count: number, seed: number, color: number, size: number, box: [number, number, number]): THREE.Points {
    const rng = mulberry(seed);
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      pos[i * 3] = (rng() - 0.5) * box[0];
      pos[i * 3 + 1] = rng() * box[1];
      pos[i * 3 + 2] = (rng() - 0.5) * box[2] - 1;
    }
    const geo = track(new THREE.BufferGeometry());
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = track(
      new THREE.PointsMaterial({
        color,
        size,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
      }),
    );
    return new THREE.Points(geo, mat);
  }

  const world3d = new THREE.Group();
  scene.add(world3d);

  /* -------------------------------------------------- ground */
  const ground = new THREE.Mesh(
    track(new THREE.CircleGeometry(14, 48)),
    track(new THREE.MeshStandardMaterial({ color: palette.ground, roughness: 0.95, metalness: 0.02 })),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  world3d.add(ground);

  /* -------------------------------------------------- per-world bodies */
  const animate: Array<(t: number) => void> = [];

  // Dynamic ambient glow: a pulsing point light near the center adds life to
  // every world without new assets.
  const pulseGlow = new THREE.PointLight(palette.accent, 0.6, 12, 2);
  pulseGlow.position.set(0, 2.5, 2);
  scene.add(pulseGlow);
  animate.push((t) => {
    pulseGlow.intensity = 0.5 + Math.sin(t * 0.7) * 0.25;
  });

  // Subtle sparkle dust floating throughout the scene (more visible in dark worlds).
  const sparkle = particles(35, 97, palette.accent, 0.035, [12, 4.5, 10]);
  sparkle.position.y = 1;
  world3d.add(sparkle);
  animate.push((t) => {
    sparkle.rotation.y = t * 0.03;
  });

  if (world === "quran") {
    // Oasis pond + palms + lily flowers + fireflies.
    const pond = new THREE.Mesh(
      track(new THREE.CircleGeometry(2.4, 40)),
      track(new THREE.MeshStandardMaterial({ color: 0x6fc7d6, roughness: 0.15, metalness: 0.35, transparent: true, opacity: 0.92 })),
    );
    pond.rotation.x = -Math.PI / 2;
    pond.position.set(0, 0.02, 0.3);
    world3d.add(pond);
    const ring = new THREE.Mesh(
      track(new THREE.RingGeometry(2.4, 2.62, 40)),
      track(new THREE.MeshStandardMaterial({ color: 0x9fd39a, roughness: 0.9 })),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.015, 0.3);
    world3d.add(ring);

    const rng = mulberry(7);
    // Palms stand at the sides and the back of the oasis — never in front of
    // the gate text (the camera looks from +Z toward the pond).
    const palmAngles = [0.0, Math.PI, Math.PI + 0.55, Math.PI + 1.05, 2 * Math.PI - 1.05, 2 * Math.PI - 0.55];
    for (let i = 0; i < 6; i += 1) {
      const angle = palmAngles[i];
      const r = 3.6 + rng() * 0.7;
      const palm = new THREE.Group();
      const trunk = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.11, 0.17, 2.3, 8)),
        track(new THREE.MeshStandardMaterial({ color: 0x8a6238, roughness: 0.9 })),
      );
      trunk.position.y = 1.15;
      palm.add(trunk);
      for (let f = 0; f < 6; f += 1) {
        const frond = new THREE.Mesh(
          track(new THREE.ConeGeometry(0.14, 1.5, 4)),
          track(new THREE.MeshStandardMaterial({ color: 0x2f7d3a, roughness: 0.8 })),
        );
        frond.position.set(Math.cos((f / 6) * Math.PI * 2) * 0.42, 2.5, Math.sin((f / 6) * Math.PI * 2) * 0.42);
        frond.rotation.z = Math.cos((f / 6) * Math.PI * 2) * -0.9;
        frond.rotation.x = Math.sin((f / 6) * Math.PI * 2) * 0.9;
        palm.add(frond);
      }
      palm.position.set(Math.cos(angle) * r, 0, Math.sin(angle) * r);
      palm.rotation.y = rng() * Math.PI;
      world3d.add(palm);
    }
    // Six clickable garden gates: one glowing flower per short surah. Clicking a
    // flower opens that surah's reading card (the same openSurah handler).
    const quranIds = ["1", "103", "108", "112", "113", "114"];
    quranIds.forEach((surahId, i) => {
      const angle = Math.PI * (0.1 + (i / (quranIds.length - 1)) * 0.8);
      const gate = new THREE.Group();
      const flower = new THREE.Mesh(
        track(starShape(0.3, 0.3 * 0.765)),
        track(new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xffd76a : 0xff9fb8, side: THREE.DoubleSide })),
      );
      gate.add(flower);
      const halo = glowSprite(i % 2 === 0 ? 0xffd76a : 0xff9fb8, 1.1, 0.55);
      halo.position.z = -0.05;
      gate.add(halo);
      gate.position.set(Math.cos(angle) * 1.9, 0.82, Math.sin(angle) * 1.7 + 0.2);
      gate.lookAt(0, 1.6, 6);
      world3d.add(gate);
      addPickable(surahId, gate);
      animate.push((t) => {
        gate.position.y = 0.82 + Math.sin(t * 1.4 + i) * 0.06;
      });
    });
    const flies = particles(70, 11, 0xfff2a8, 0.05, [9, 3.2, 7]);
    flies.position.y = 0.4;
    world3d.add(flies);

    // Mini-game: seven golden dhikr leaves float over the oasis. Tapping each
    // collects it; collecting all seven opens a special morning-azkar card.
    const leafPositions: Array<[number, number, number]> = [
      [-1.8, 1.1, 1.4],
      [1.6, 1.35, 1.9],
      [-0.9, 0.95, 2.1],
      [0.5, 1.5, 1.2],
      [2.1, 1.2, 0.8],
      [-2.2, 1.4, 0.5],
      [0, 1.6, 0.9],
    ];
    const leafMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffd76a,
        emissive: 0xffc125,
        emissiveIntensity: 0.55,
        roughness: 0.4,
        metalness: 0.3,
        side: THREE.DoubleSide,
      }),
    );
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.quadraticCurveTo(0.18, 0.32, 0, 0.55);
    leafShape.quadraticCurveTo(-0.18, 0.32, 0, 0);
    const leafGeo = track(new THREE.ShapeGeometry(leafShape));
    const leaves: THREE.Group[] = [];
    leafPositions.forEach((pos, i) => {
      const leafGroup = new THREE.Group();
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.scale.set(1.8, 1.8, 1);
      leafGroup.add(leaf);
      const halo = glowSprite(0xffd76a, 1.1, 0.6);
      leafGroup.add(halo);
      leafGroup.position.set(pos[0], pos[1], pos[2]);
      leafGroup.rotation.set(0.3 + i * 0.15, i * 0.7, 0.2);
      world3d.add(leafGroup);
      addPickable(`dhikr-leaf-${i + 1}`, leafGroup);
      leaves.push(leafGroup);
      animate.push((t) => {
        leafGroup.position.y = pos[1] + Math.sin(t * 1.3 + i * 1.7) * 0.12;
        leafGroup.rotation.y += 0.003;
      });
    });
    let collectedLeaves = 0;
    clickHandler = (id) => {
      if (!id.startsWith("dhikr-leaf-")) return id; // passa surah ids through
      const index = pickables.findIndex((p) => p.id === id);
      if (index < 0) return null;
      const [picked] = pickables.splice(index, 1);
      picked.object.visible = false;
      collectedLeaves += 1;
      if (collectedLeaves >= 7) return "dhikr-collected";
      return null;
    };

    animate.push((t) => {
      flies.rotation.y = t * 0.05;
      pond.scale.setScalar(1 + Math.sin(t * 0.9) * 0.008);
    });
  }

  if (world === "prophets") {
    // Story cabinet: a wooden cabinet with lit drawers, scrolls and a lantern.
    const wood = track(new THREE.MeshStandardMaterial({ color: 0x8a5a24, roughness: 0.72 }));
    const woodLight = track(new THREE.MeshStandardMaterial({ color: 0xb7823c, roughness: 0.65 }));
    const cabinet = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 3.3, 0.9)), wood);
    cabinet.position.set(0, 1.75, -0.6);
    world3d.add(cabinet);
    const rng = mulberry(23);
    // Eight clickable drawers: seven prophet stories + the hidden drawer.
    const drawerIds = ["adam", "nuh", "ibrahim", "musa", "isa", "yunus", "yusuf", "hidden"];
    let drawerIndex = 0;
    for (let row = 0; row < 5; row += 1) {
      for (let col = 0; col < 3; col += 1) {
        const drawerId = drawerIds[drawerIndex] ?? null;
        drawerIndex += 1;
        const group = new THREE.Group();
        const pulled = drawerId === "hidden";
        const drawer = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.86, 0.46, 0.12)),
          woodLight,
        );
        drawer.position.set(-1.02 + col * 1.02, 0.48 + row * 0.6, pulled ? 0.15 : 0.5);
        group.add(drawer);
        const knob = new THREE.Mesh(
          track(new THREE.SphereGeometry(0.06, 12, 10)),
          track(new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 0.7, roughness: 0.3 })),
        );
        knob.position.copy(drawer.position).add(new THREE.Vector3(0, 0, 0.09));
        group.add(knob);
        if (pulled) {
          const light = glowSprite(0xffd27a, 1.4, 0.8);
          light.position.copy(drawer.position).add(new THREE.Vector3(0, 0.05, 0.2));
          group.add(light);
        }
        world3d.add(group);
        if (drawerId) addPickable(drawerId, group);
      }
    }
    // A rolled scroll resting by the cabinet.
    const scroll = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.13, 0.13, 1.3, 16)),
      track(new THREE.MeshStandardMaterial({ color: 0xf2e6c8, roughness: 0.85 })),
    );
    scroll.rotation.z = Math.PI / 2;
    scroll.rotation.y = 0.4;
    scroll.position.set(1.6, 0.14, 0.6);
    world3d.add(scroll);
    // A hanging lantern.
    const lantern = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.16, 18, 14)),
      track(new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffb347, emissiveIntensity: 1.3 })),
    );
    lantern.position.set(-1.5, 2.9, 0.6);
    world3d.add(lantern);
    const lanternHalo = glowSprite(0xffc46b, 1.6, 0.75);
    lanternHalo.position.copy(lantern.position);
    world3d.add(lanternHalo);
    const dust = particles(40, 31, 0xffe8b8, 0.04, [8, 3.6, 6]);
    world3d.add(dust);
    animate.push((t) => {
      lantern.position.y = 2.9 + Math.sin(t * 0.8) * 0.05;
      dust.rotation.y = t * 0.03;
    });
  }

  if (world === "seerah") {
    // The illuminated manuscript: a parchment scroll with glowing stations.
    const parchment = track(new THREE.MeshStandardMaterial({ color: 0xe9d8b0, roughness: 0.85, side: THREE.DoubleSide }));
    const geo = track(new THREE.PlaneGeometry(5.4, 2.5, 36, 10));
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      pos.setZ(i, Math.sin((x + 2.7) * 1.5) * 0.12 + (y > 0 ? Math.pow(y / 1.25, 2) * 0.25 : 0));
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    const scrollMesh = new THREE.Mesh(geo, parchment);
    scrollMesh.rotation.x = -0.35;
    scrollMesh.position.set(0, 2.05, -0.4);
    world3d.add(scrollMesh);

    // Gold rails at the scroll's ends (the rolled dowels).
    for (const x of [-2.8, 2.8]) {
      const dowel = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.12, 0.12, 2.7, 16)),
        track(new THREE.MeshStandardMaterial({ color: 0xc9a24b, metalness: 0.7, roughness: 0.35 })),
      );
      dowel.rotation.x = Math.PI / 2 - 0.35;
      dowel.position.set(x, 2.05, -0.4);
      world3d.add(dowel);
    }
    // Seven clickable manuscript stations (each opens its Seerah station card).
    const stationIds = [
      "year-of-elephant",
      "first-revelation",
      "taif-journey",
      "entry-madinah",
      "badr",
      "uhud",
      "mecca-conquest",
    ];
    const rng = mulberry(41);
    stationIds.forEach((stationId, i) => {
      const x = -2.05 + i * 0.68;
      const group = new THREE.Group();
      const star = new THREE.Mesh(
        track(starShape(0.19, 0.19 * 0.765)),
        track(new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xffe8a8 : 0xc9a24b, side: THREE.DoubleSide })),
      );
      group.add(star);
      const halo = glowSprite(0xffe2a0, 0.95, 0.5);
      halo.position.z = -0.05;
      group.add(halo);
      group.position.set(x, 2.2 + Math.sin(i) * 0.16 + rng() * 0.05, -0.22);
      group.rotation.x = -0.35;
      group.rotation.y = -x * 0.12;
      world3d.add(group);
      addPickable(stationId, group);
      animate.push((t) => {
        const s = 1 + Math.sin(t * 1.6 + i) * 0.06;
        star.scale.setScalar(s);
      });
    });
    // Hanging lanterns above the manuscript.
    for (let i = 0; i < 5; i += 1) {
      const lx = -2.4 + i * 1.2;
      const lantern = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.1, 14, 12)),
        track(new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffb347, emissiveIntensity: 1.4 })),
      );
      lantern.position.set(lx, 3.6 + (i % 2) * 0.3, 0.4);
      world3d.add(lantern);
      const halo = glowSprite(0xffc46b, 0.9, 0.7);
      halo.position.copy(lantern.position);
      world3d.add(halo);
    }
    const stars = particles(160, 47, 0xfff0c8, 0.045, [22, 11, 16]);
    stars.position.y = 1.5;
    world3d.add(stars);
    animate.push((t) => {
      stars.rotation.y = t * 0.012;
    });
  }

  if (world === "games") {
    // Caravan market: striped canopy stalls and date baskets.
    // Four clickable stalls — each opens its real little game (STALL_IDS).
    const paletteStall = [0xf08a3c, 0x2f8f83, 0xc9523a, 0x8a5fc0];
    const stallIds = ["memory", "riddles", "letters", "dates"];
    const rng = mulberry(53);
    for (let i = 0; i < 4; i += 1) {
      const angle = -0.9 + i * 0.6;
      const stall = new THREE.Group();
      const color = paletteStall[i % paletteStall.length];
      for (const px of [-0.7, 0.7]) {
        for (const pz of [-0.45, 0.45]) {
          const pole = new THREE.Mesh(
            track(new THREE.CylinderGeometry(0.045, 0.045, 1.7, 8)),
            track(new THREE.MeshStandardMaterial({ color: 0x6b4a24, roughness: 0.8 })),
          );
          pole.position.set(px, 0.85, pz);
          stall.add(pole);
        }
      }
      const canopy = new THREE.Mesh(
        track(new THREE.ConeGeometry(1.5, 0.85, 4)),
        track(new THREE.MeshStandardMaterial({ color, roughness: 0.6, side: THREE.DoubleSide })),
      );
      canopy.rotation.y = Math.PI / 4;
      canopy.position.y = 2.12;
      stall.add(canopy);
      const counter = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.5, 0.5, 0.9)),
        track(new THREE.MeshStandardMaterial({ color: 0xb7823c, roughness: 0.75 })),
      );
      counter.position.y = 0.25;
      stall.add(counter);
      for (let b = 0; b < 3; b += 1) {
        const basket = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.17, 0.13, 0.22, 14)),
          track(new THREE.MeshStandardMaterial({ color: 0xc49a5a, roughness: 0.85 })),
        );
        basket.position.set(-0.45 + b * 0.45, 0.6, rng() * 0.2 - 0.1);
        stall.add(basket);
        for (let d = 0; d < 4; d += 1) {
          const date = new THREE.Mesh(
            track(new THREE.SphereGeometry(0.055, 10, 8)),
            track(new THREE.MeshStandardMaterial({ color: 0x7a3b18, roughness: 0.5 })),
          );
          date.position.set(-0.45 + b * 0.45 + (rng() - 0.5) * 0.16, 0.74, (rng() - 0.5) * 0.16);
          stall.add(date);
        }
      }
      stall.position.set(Math.sin(angle) * 3.4, 0, Math.cos(angle) * 2.4 - 2.2);
      stall.rotation.y = -angle;
      stall.scale.setScalar(0.85 + rng() * 0.2);
      world3d.add(stall);
      addPickable(stallIds[i], stall);
    }

    // Deep 3D mini-game: five glowing date seeds hover over the plaza. Tapping
    // them collects each one; collecting all five opens the date-counting stall.
    const dateSpots: Array<[number, number, number]> = [
      [-2.1, 1.1, 1.6],
      [0.2, 1.45, 2.05],
      [2.3, 1.05, 1.4],
      [-1.2, 1.9, 0.6],
      [1.4, 1.85, 0.8],
    ];
    const dateMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffb347,
        emissive: 0xff8a3c,
        emissiveIntensity: 0.9,
        roughness: 0.35,
      }),
    );
    dateSpots.forEach((pos, i) => {
      const dateGroup = new THREE.Group();
      const seed = new THREE.Mesh(track(new THREE.SphereGeometry(0.17, 16, 12)), dateMat);
      dateGroup.add(seed);
      const halo = glowSprite(0xffc46b, 0.95, 0.6);
      dateGroup.add(halo);
      dateGroup.position.set(pos[0], pos[1], pos[2]);
      world3d.add(dateGroup);
      addPickable(`date-${i + 1}`, dateGroup);
      animate.push((t) => {
        dateGroup.position.y = pos[1] + Math.sin(t * 1.6 + i) * 0.1;
      });
    });
    let collectedDates = 0;
    clickHandler = (id) => {
      if (!id.startsWith("date-")) return id;
      const index = pickables.findIndex((p) => p.id === id);
      if (index < 0) return null;
      const [picked] = pickables.splice(index, 1);
      picked.object.visible = false;
      collectedDates += 1;
      if (collectedDates >= 5) return "dates";
      return null;
    };

    const dust = particles(50, 59, 0xffe2a8, 0.045, [11, 4, 9]);
    dust.position.y = 0.5;
    world3d.add(dust);
    animate.push((t) => {
      dust.rotation.y = t * 0.04;
    });
  }

  if (world === "creative") {
    // Ornament workshop: a rotating eight-point girih tile with loose tiles.
    const table = new THREE.Mesh(
      track(new THREE.CylinderGeometry(2.6, 2.6, 0.18, 40)),
      track(new THREE.MeshStandardMaterial({ color: 0x4a3a8a, roughness: 0.7 })),
    );
    table.position.y = 0.09;
    world3d.add(table);
    const tile = new THREE.Group();
    const outerMat = track(
      new THREE.MeshStandardMaterial({ color: 0x6b49c0, roughness: 0.4, metalness: 0.25, side: THREE.DoubleSide }),
    );
    const outer = new THREE.Mesh(track(starShape(0.95, 0.95 * 0.765)), outerMat);
    outer.rotation.x = -0.5;
    outer.position.set(-1.55, 0, 0);
    tile.add(outer);
    const innerMat = track(
      new THREE.MeshStandardMaterial({ color: 0xf2c14e, roughness: 0.35, metalness: 0.55, side: THREE.DoubleSide }),
    );
    const inner = new THREE.Mesh(track(starShape(0.8, 0.8 * 0.765)), innerMat);
    inner.rotation.x = -0.5;
    inner.position.set(0, 0.08, 0.06);
    tile.add(inner);
    const jewelMat = track(
      new THREE.MeshStandardMaterial({ color: 0x2f8f83, roughness: 0.35, metalness: 0.45, side: THREE.DoubleSide }),
    );
    const jewel = new THREE.Mesh(track(starShape(0.68, 0.68 * 0.765)), jewelMat);
    jewel.rotation.x = -0.5;
    jewel.position.set(1.55, 0.16, 0.12);
    tile.add(jewel);
    // Three separate ornamental tiles float in a row in front of the child.
    tile.position.set(0, 1.3, 1.5);
    world3d.add(tile);

    // Direct colouring on the 3D tile: tap a ring to cycle its colour; once
    // all three rings are coloured the studio celebrates (id "tile-colored").
    const ringPalette = [0x6b49c0, 0xf2c14e, 0x2f8f83, 0xe86a8a, 0x8a5fc0, 0x4fb3d9, 0xff9f43];
    const ringIds = ["ring-outer", "ring-inner", "ring-core"];
    const ringMats = [outerMat, innerMat, jewelMat];
    const ringIdx = [0, 0, 0];
    const coloured = new Set<number>();
    let tileAnnounced = false;
    addPickable("ring-outer", outer);
    addPickable("ring-inner", inner);
    addPickable("ring-core", jewel);
    clickHandler = (id) => {
      const ring = ringIds.indexOf(id);
      if (ring < 0) return id;
      ringIdx[ring] = (ringIdx[ring] + 1) % ringPalette.length;
      ringMats[ring].color.setHex(ringPalette[ringIdx[ring]]);
      coloured.add(ring);
      context.host.dataset.kidsColoured = String(coloured.size);
      if (coloured.size === 3 && !tileAnnounced) {
        tileAnnounced = true;
        return "tile-colored";
      }
      return null;
    };
    // A floating ring of small ornaments (children's colour tiles).
    const colors = [0xf2c14e, 0x2f8f83, 0xd8ccf2, 0x6b49c0, 0xe86a8a];
    for (let i = 0; i < 12; i += 1) {
      const angle = (i / 12) * Math.PI * 2;
      const chip = new THREE.Mesh(
        track(starShape(0.16, 0.16 * 0.765)),
        track(new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.4, metalness: 0.3, side: THREE.DoubleSide })),
      );
      chip.rotation.x = -Math.PI / 2;
      chip.position.set(Math.cos(angle) * 2.05, 0.55 + Math.sin(i * 1.3) * 0.12, Math.sin(angle) * 2.05);
      world3d.add(chip);
    }
    const sparkle = particles(60, 61, 0xfff2c8, 0.05, [8, 3.6, 8]);
    sparkle.position.y = 0.4;
    world3d.add(sparkle);
    animate.push((t) => {
      // Each tile sways on its own axis (the row itself stays put so every
      // tile is an easy, steady target for a child's tap).
      outer.rotation.y = Math.sin(t * 0.8) * 0.3;
      inner.rotation.y = Math.sin(t * 0.8 + 1.2) * 0.3;
      jewel.rotation.y = Math.sin(t * 0.8 + 2.4) * 0.3;
      outer.position.y = Math.sin(t * 1.3) * 0.06;
      inner.position.y = 0.08 + Math.sin(t * 1.3 + 1) * 0.06;
      jewel.position.y = 0.16 + Math.sin(t * 1.3 + 2) * 0.06;
      sparkle.rotation.y = -t * 0.05;
    });
  }

  if (world === "values") {
    // Orchard: trees whose fruit lanterns glow with each value.
    const rng = mulberry(67);
    const fruitColors = [0xffb347, 0xff7a7a, 0xf2c14e, 0x7ad3a2, 0x9fb7ff, 0xf5a6c8];
    // Trees stand at the sides and the back of the orchard, leaving the gate
    // text and button clear in the middle of the frame.
    const valueIds = ["truth", "mercy", "thanks", "patience", "ihsan", "trust", "parents"];
    const treeAngles = [
      0.0,
      Math.PI,
      Math.PI + 0.45,
      Math.PI + 0.95,
      Math.PI + 1.45,
      2 * Math.PI - 1.1,
      2 * Math.PI - 0.55,
    ];
    for (let i = 0; i < valueIds.length; i += 1) {
      const angle = treeAngles[i];
      const r = 2.8 + (i % 2) * 1.2;
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.12, 0.2, 1.8, 8)),
        track(new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: 0.9 })),
      );
      trunk.position.y = 0.9;
      tree.add(trunk);
      const crown = new THREE.Mesh(
        track(new THREE.SphereGeometry(1.05, 18, 14)),
        track(new THREE.MeshStandardMaterial({ color: 0x2f8f5a, roughness: 0.85 })),
      );
      crown.position.y = 2.45;
      crown.scale.set(1, 0.85, 1);
      tree.add(crown);
      for (let f = 0; f < 4; f += 1) {
        const fruit = new THREE.Mesh(
          track(new THREE.SphereGeometry(0.11, 14, 10)),
          track(
            new THREE.MeshStandardMaterial({
              color: fruitColors[(i + f) % fruitColors.length],
              emissive: fruitColors[(i + f) % fruitColors.length],
              emissiveIntensity: 0.55,
              roughness: 0.35,
            }),
          ),
        );
        fruit.position.set((rng() - 0.5) * 1.5, 2.1 + rng() * 0.8, (rng() - 0.5) * 1.5);
        tree.add(fruit);
      }
      tree.position.set(Math.cos(angle) * r, 0, Math.sin(angle) * r - 0.4);
      tree.scale.setScalar(0.82 + (i % 3) * 0.12);
      world3d.add(tree);
      addPickable(valueIds[i], tree);
    }
    const flies = particles(55, 71, 0xfff2b8, 0.045, [9, 3.2, 8]);
    flies.position.y = 0.5;
    world3d.add(flies);
    animate.push((t) => {
      flies.rotation.y = t * 0.04;
    });
  }

  if (world === "sounds") {
    // Sky of remembrance: stars, a crescent, hanging lanterns and a dome.
    const stars = particles(190, 73, 0xeaf0ff, 0.05, [24, 12, 16]);
    stars.position.y = 1.2;
    world3d.add(stars);
    // Crescent from two overlapping discs (a golden crescent moon).
    const moon = new THREE.Group();
    const disc = new THREE.Mesh(
      track(new THREE.CircleGeometry(1.15, 48)),
      track(new THREE.MeshBasicMaterial({ color: 0xffe9a8 })),
    );
    moon.add(disc);
    const cut = new THREE.Mesh(
      track(new THREE.CircleGeometry(0.98, 48)),
      track(new THREE.MeshBasicMaterial({ color: palette.bg, fog: false })),
    );
    cut.position.set(0.42, 0.18, 0.01);
    moon.add(cut);
    moon.position.set(2.6, 4.3, -3.4);
    world3d.add(moon);
    const moonHalo = glowSprite(0xffe9a8, 3.2, 0.35);
    moonHalo.position.copy(moon.position);
    world3d.add(moonHalo);
    // Hanging lanterns of remembrance. The first five are clickable stations
    // ("1".."5" = the governed azkar ids); the other two are pure sky.
    for (let i = 0; i < 7; i += 1) {
      const lx = -3.2 + i * 1.07;
      const ly = 3.1 + Math.sin(i * 1.7) * 0.45;
      const group = new THREE.Group();
      const lantern = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.14, 16, 12)),
        track(new THREE.MeshStandardMaterial({ color: 0xffe7b0, emissive: 0xffb347, emissiveIntensity: 1.6 })),
      );
      group.add(lantern);
      const halo = glowSprite(0xffc46b, 1.2, 0.7);
      group.add(halo);
      const chain = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.006, 0.006, 1.2, 5)),
        track(new THREE.MeshBasicMaterial({ color: 0x8a7a55 })),
      );
      chain.position.set(0, 0.6, 0);
      group.add(chain);
      group.position.set(lx, ly, 0.2 + Math.cos(i) * 0.4);
      world3d.add(group);
      if (i < 5) addPickable(String(i + 1), group);
    }
    // The dome of the sky: a faint wireframe hemisphere above the garden.
    const dome = new THREE.Mesh(
      track(new THREE.SphereGeometry(7.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2)),
      track(new THREE.MeshBasicMaterial({ color: 0x9fb7ff, wireframe: true, transparent: true, opacity: 0.09 })),
    );
    dome.position.y = 0.2;
    world3d.add(dome);
    animate.push((t) => {
      stars.rotation.y = t * 0.02;
      dome.rotation.y = -t * 0.01;
    });
  }

  if (world === "rewards") {
    // Trail of achievement: stepping-stone path climbing to the golden star.
    // The first seven stones are the real trail stations (one per world) —
    // tapping a stone walks the child to that world.
    const trailIds = ["quran", "prophets", "seerah", "games", "creative", "values", "sounds"];
    const rng = mulberry(79);
    const path = new THREE.Group();
    for (let i = 0; i < 9; i += 1) {
      const t = i / 8;
      const stone = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.42 - t * 0.1, 0.48 - t * 0.1, 0.12, 8)),
        track(new THREE.MeshStandardMaterial({ color: i === 8 ? 0xf2c14e : 0xd7b978, roughness: 0.55, metalness: i === 8 ? 0.5 : 0.1 })),
      );
      stone.position.set(Math.sin(t * Math.PI * 1.35) * 1.9, 0.1 + t * 2.2, 2.4 - t * 4.8);
      stone.rotation.y = rng() * Math.PI;
      path.add(stone);
      if (i < trailIds.length) addPickable(trailIds[i], stone);
      if (i > 0) {
        const lantern = new THREE.Mesh(
          track(new THREE.SphereGeometry(0.08, 12, 10)),
          track(new THREE.MeshStandardMaterial({ color: 0xffe7b0, emissive: 0xffb347, emissiveIntensity: 1.2 })),
        );
        lantern.position.copy(stone.position).add(new THREE.Vector3(0.42, 0.16, 0));
        path.add(lantern);
      }
    }
    const star = new THREE.Mesh(
      track(new THREE.ExtrudeGeometry(
        (() => {
          const shape = new THREE.Shape();
          for (let i = 0; i < 16; i += 1) {
            const angle = (i * Math.PI) / 8 - Math.PI / 2;
            const r = i % 2 === 0 ? 0.62 : 0.62 * 0.765;
            const x = Math.cos(angle) * r;
            const y = Math.sin(angle) * r;
            if (i === 0) shape.moveTo(x, y);
            else shape.lineTo(x, y);
          }
          shape.closePath();
          return shape;
        })(),
        { depth: 0.16, bevelEnabled: false },
      )),
      track(new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 0.6, roughness: 0.3, emissive: 0x8a6a1a, emissiveIntensity: 0.55 })),
    );
    star.position.set(Math.sin(1.35 * Math.PI) * 1.9, 2.75, 2.4 - 4.8);
    path.add(star);
    const starHalo = glowSprite(0xffe08a, 2.4, 0.6);
    starHalo.position.copy(star.position);
    path.add(starHalo);
    world3d.add(path);
    const dust = particles(55, 83, 0xfff0b8, 0.045, [11, 4, 10]);
    dust.position.y = 0.4;
    world3d.add(dust);
    animate.push((t) => {
      star.rotation.y = t * 0.5;
      dust.rotation.y = t * 0.03;
    });
  }

  context.registerDisposable(() => {
    for (const item of tracked) item.dispose();
  });

  /* -------------------------------------------------- pointer + camera */
  const pointer = { x: 0, y: 0 };
  let elapsed = 0;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let hoveredId: string | null = null;

  const pick = (x: number, y: number): string | null => {
    if (pickables.length === 0) return null;
    ndc.set(x, y);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(
      pickables.map((p) => p.object),
      true,
    );
    if (hits.length === 0) return null;
    let node: THREE.Object3D | null = hits[0].object;
    while (node) {
      if (typeof node.userData.kidsPick === "string") {
        return node.userData.kidsPick as string;
      }
      node = node.parent;
    }
    return null;
  };

  // A tap/click runs the in-scene mini-game action (colour a ring, collect a
  // date) and returns the id the page should react to (or null to swallow it).
  const click = (x: number, y: number): string | null => {
    const id = pick(x, y);
    if (!id) return null;
    context.host.dataset.kidsLastPick = id;
    return clickHandler ? clickHandler(id) : id;
  };

  const frame = (delta: number, t: number) => {
    elapsed = t;
    // Hover feedback: the station under the finger / pointer leans forward.
    for (const p of pickables) {
      const target = p.id === hoveredId ? 1 : 0;
      p.hover += (target - p.hover) * Math.min(1, delta * 8);
      p.object.scale.setScalar(p.baseScale * (1 + p.hover * 0.16));
    }
    if (!reduced) {
      for (const fn of animate) fn(t);
      // Gentle camera breath + pointer lean.
      camera.position.x += (pointer.x * 0.55 + Math.sin(t * 0.25) * 0.18 - camera.position.x) * Math.min(1, delta * 2.5);
      camera.position.y += (1.9 + pointer.y * -0.2 + Math.sin(t * 0.35) * 0.08 - camera.position.y) * Math.min(1, delta * 2.5);
      camera.lookAt(0, 1.35, 0);
    }
    // Intro settle: the world rises into place once.
    const settle = reduced ? 1 : Math.min(1, elapsed / 1.1);
    const eased = 1 - Math.pow(1 - settle, 3);
    world3d.scale.setScalar(0.86 + eased * 0.14);
    world3d.position.y = (1 - eased) * -0.25;
    renderer.render(scene, camera);
  };

  const resize = (width: number, height: number) => {
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  };

  const dispose = () => {
    for (const item of tracked) item.dispose();
  };

  return {
    frame,
    resize,
    dispose,
    pick,
    click,
    setHover(id: string | null) {
      hoveredId = id;
    },
    setPointer(x: number, y: number) {
      pointer.x = Math.max(-1, Math.min(1, x));
      pointer.y = Math.max(-1, Math.min(1, y));
    },
  };
}

export function kidsWorldAdapter(world: KidsWorldId) {
  return {
    build(context: ThreeRuntimeContext): ThreeSceneHandle {
      return buildWorld(world, context);
    },
  };
}

export function kidsWorldPalette(world: KidsWorldId): { bg: string; accent: string } {
  const p = PALETTE[world];
  return {
    bg: `#${p.bg.toString(16).padStart(6, "0")}`,
    accent: `#${p.accent.toString(16).padStart(6, "0")}`,
  };
}

export const KIDS_WORLD_IDS: KidsWorldId[] = [
  "quran",
  "prophets",
  "seerah",
  "games",
  "creative",
  "values",
  "sounds",
  "rewards",
];

/** Keep the star helpers referenced for future scene extensions. */
export const __sceneHelpers = { starLoopPoints };
