/**
 * ceremony-scene — the genuine-3D arrival engine shared by every entrance
 * ceremony (owner directive 2026-12-30: the flat SVG ceremony is retired in
 * favour of a real, slow, admired 3D thread the visitor sees before anything
 * else).
 *
 * One engine, three moods, all built on the project's own bounded runtime
 * (`ThreeRuntime`):
 *
 *  - `portal`  — the adult «رحمةً للعالمين» ceremony: a mihrab niche drawn in
 *    real extruded stone, a lamp descending on a chain, rings of eight-point
 *    mercy stars waking as the phases pass, then an eight-point aperture that
 *    opens onto the application.
 *  - `loader`  — the boot loader: the same niche, but eight pearls arc around
 *    it and light ONLY as real boot milestones arrive, and the centre pearl
 *    grows with genuine progress; the gates open on `done`.
 *  - `dawn`    — the kids' Dawn Thread: a night horizon, a dawn thread that
 *    widens, and an eight-point star drawn as two progressive line loops
 *    (the 3D counterpart of the old two stroke-dashoffset paths).
 *
 * Rules inherited from the retired scenes and the contract tests:
 *  - no human figure, no created being, no text painted into a texture
 *    (governed words stay in the callers' DOM);
 *  - no audio, no video;
 *  - reduced motion renders one calm static frame (the runtime's `reduced`
 *    mode calls `invalidate()` once; the engine settles every target);
 *  - every resource is tracked through `context.registerDisposable`.
 *
 * Engine rules (three-runtime-contract): no renderer creation, no rAF, no
 * matchMedia here — ThreeRuntime owns scheduling, visibility and cleanup.
 */

import * as THREE from "three";
import type {
  ThreeRuntimeContext,
  ThreeSceneHandle,
} from "@/visual-golden/components/three/three-runtime";

export type CeremonyMode = "portal" | "loader" | "dawn";

export type CeremonyPhase =
  | "night"
  | "lamp"
  | "arch"
  | "mercy"
  | "name"
  | "verse"
  | "salat"
  | "aperture";

/** Palette locked to the mihrab token sheet (never red, gentle amber only). */
const COLOR = {
  night: 0x070b1f,
  nightDeep: 0x020a07,
  dawn: 0x0b1330,
  gold: 0xe6c577,
  goldSoft: 0xffc46b,
  amber: 0xffab3d,
  pearl: 0xfff9ee,
  emerald: 0x0b3224,
} as const;

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function easeOut(value: number): number {
  const t = clamp01(value);
  return 1 - Math.pow(1 - t, 3);
}

/** Deterministic randomness so the star field is identical every visit. */
function mulberry(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = Math.imul(value ^ (value >>> 15), value | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A soft radial glow sprite texture (canvas, no external asset). */
function glowTexture(inner: string, outer: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    gradient.addColorStop(0, inner);
    gradient.addColorStop(0.45, outer);
    gradient.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** A vertical night gradient used as the scene backdrop plane. */
function nightTexture(top: string, bottom: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 8;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const gradient = ctx.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, top);
    gradient.addColorStop(1, bottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 8, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** The eight-point star outline as a closed line loop (16 vertices). */
function starLoop(outer: number, inner: number): THREE.BufferGeometry {
  const points: number[] = [];
  for (let i = 0; i <= 16; i += 1) {
    const angle = (i * Math.PI) / 8 - Math.PI / 2;
    const radius = i % 2 === 0 ? outer : inner;
    points.push(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  return geometry;
}

/** A filled eight-point star shape (for the aperture mesh). */
function starShapeGeometry(outer: number, inner: number): THREE.ShapeGeometry {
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

/** Pointed (ogee-simplified) arch wall: real extruded stone with a hole. */
function archWallGeometry(span: number, height: number, depth: number, frame: number): THREE.ExtrudeGeometry {
  const outer = new THREE.Shape();
  outer.moveTo(-span / 2, 0);
  outer.lineTo(span / 2, 0);
  outer.lineTo(span / 2, height);
  outer.lineTo(-span / 2, height);
  outer.closePath();
  const half = span / 2 - frame;
  const spring = height * 0.5;
  const apex = height - frame;
  const hole = new THREE.Path();
  hole.moveTo(-half, 0);
  hole.lineTo(-half, spring);
  hole.quadraticCurveTo(-half, apex * 0.9, 0, apex);
  hole.quadraticCurveTo(half, apex * 0.9, half, spring);
  hole.lineTo(half, 0);
  hole.closePath();
  outer.holes.push(hole);
  const geometry = new THREE.ExtrudeGeometry(outer, { depth, bevelEnabled: false });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

export interface CeremonySceneControls {
  /** Drive the ceremony phases (portal mode). */
  setPhase(phase: CeremonyPhase): void;
  /** Drive real boot progress 0..1 (loader mode). */
  setProgress(value: number): void;
  /** Open the aperture / gates onto the application. */
  setOpen(open: boolean): void;
  /** Pointer parallax in [-1,1]; ignored under reduced motion. */
  setPointer(x: number, y: number): void;
  /** Flip to a settled static frame (reduced motion). */
  setReduced(reduced: boolean): void;
}

export interface CeremonySceneHandle extends ThreeSceneHandle, CeremonySceneControls {}

function buildScene(mode: CeremonyMode, context: ThreeRuntimeContext): CeremonySceneHandle {
  const { renderer } = context;
  let reduced = context.motion === "reduced";
  let phase: CeremonyPhase = "night";
  let progress = 0;
  let open = false;
  let openT = 0;
  const pointer = { x: 0, y: 0 };

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(mode === "dawn" ? COLOR.dawn : COLOR.night);
  scene.fog = new THREE.FogExp2(mode === "dawn" ? COLOR.dawn : COLOR.night, 0.05);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60);
  camera.position.set(0, 1.62, 4.7);
  camera.lookAt(0, 1.66, 0);

  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  /* -------------------------------------------------- backdrop + ground */
  const backdropTex = nightTexture(
    mode === "dawn" ? "#16224d" : "#0b1230",
    mode === "dawn" ? "#2a1a3a" : "#020a07",
  );
  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 22),
    new THREE.MeshBasicMaterial({ map: backdropTex, fog: false, depthWrite: false }),
  );
  backdrop.position.set(0, 6, -14);
  scene.add(backdrop);
  context.registerDisposable(() => backdropTex.dispose());

  const glowTex = glowTexture("rgba(255,214,140,0.9)", "rgba(255,171,61,0.25)");
  context.registerDisposable(() => glowTex.dispose());
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  halo.scale.setScalar(6);
  halo.position.set(0, 1.8, -1.2);
  scene.add(halo);

  /* -------------------------------------------------- lighting */
  scene.add(new THREE.AmbientLight(0x3a4a7a, 1.15));
  const hemi = new THREE.HemisphereLight(0x2a3a6a, 0x0b3224, 0.9);
  scene.add(hemi);
  const key = new THREE.PointLight(0xffd9a0, 0, 14, 2);
  key.position.set(0, 2.4, 1.6);
  scene.add(key);
  // A warm light inside the niche so the stone reads as lit emerald/navy.
  const nicheGlow = new THREE.PointLight(0xffc46b, 0.9, 6, 2);
  nicheGlow.position.set(0, 1.7, 0.4);
  scene.add(nicheGlow);
  const rim = new THREE.DirectionalLight(0x8fb0ff, 0.5);
  rim.position.set(-3, 4, 2);
  scene.add(rim);

  /* -------------------------------------------------- star field */
  const starCount = context.graphicsTier === "low" ? 320 : 760;
  const starRandom = mulberry(0x51a1f3);
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i += 1) {
    starPositions[i * 3] = (starRandom() - 0.5) * 26;
    starPositions[i * 3 + 1] = starRandom() * 12 + 0.5;
    starPositions[i * 3 + 2] = -starRandom() * 16 - 2;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xfff2cf,
    size: 0.035,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);
  context.registerDisposable(() => starGeo.dispose());
  context.registerDisposable(() => starMat.dispose());

  /* -------------------------------------------------- mode-specific bodies */
  const disposables: Array<{ dispose(): void }> = [];
  const track = <T extends { dispose(): void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Shared: the lamp (a hanging light, never a being).
  let lamp: THREE.Group | null = null;
  let lampCore: THREE.Mesh | null = null;
  let lampGlow: THREE.Sprite | null = null;
  if (mode !== "dawn") {
    lamp = new THREE.Group();
    const chain = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.008, 0.008, 1.5, 6)),
      track(new THREE.MeshStandardMaterial({ color: 0x8a7440, roughness: 0.6, metalness: 0.5 })),
    );
    chain.position.y = 0.75;
    lamp.add(chain);
    const body = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.14, 20, 16)),
      track(new THREE.MeshStandardMaterial({ color: 0x8a6a2f, roughness: 0.3, metalness: 0.85, emissive: 0x2a1c08, emissiveIntensity: 0.6 })),
    );
    lamp.add(body);
    lampCore = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.085, 16, 12)),
      track(new THREE.MeshBasicMaterial({ color: 0xffe2a0 })),
    );
    lamp.add(lampCore);
    lampGlow = new THREE.Sprite(
      track(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })),
    );
    lampGlow.scale.setScalar(1.6);
    lamp.add(lampGlow);
    lamp.position.set(0, 3.4, 0.4);
    scene.add(lamp);
  }

  // Portal + loader: the niche wall, gold trim, mercy stars, pearls.
  let arch: THREE.Mesh | null = null;
  let trim: THREE.Mesh | null = null;
  const mercyStars: Array<{ mesh: THREE.Line; delay: number; lit: number }> = [];
  const pearls: Array<{ mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }> = [];
  let centrePearl: THREE.Mesh | null = null;
  let centreMat: THREE.MeshStandardMaterial | null = null;
  if (mode !== "dawn") {
    const stoneTex = glowTexture("rgba(230,197,119,0.16)", "rgba(230,197,119,0.02)");
    track(stoneTex);
    arch = new THREE.Mesh(
      track(archWallGeometry(3.4, 3.6, 0.34, 0.42)),
      track(
        new THREE.MeshStandardMaterial({
          color: 0x1d3a5f,
          roughness: 0.8,
          metalness: 0.15,
          emissive: 0x0b1230,
          emissiveIntensity: 0.55,
          map: stoneTex,
        }),
      ),
    );
    arch.position.set(0, 0, -0.4);
    scene.add(arch);
    trim = new THREE.Mesh(
      track(archWallGeometry(3.7, 3.85, 0.12, 0.16)),
      track(new THREE.MeshStandardMaterial({ color: COLOR.gold, roughness: 0.35, metalness: 0.8, emissive: 0x3a2c10 })),
    );
    trim.position.set(0, -0.05, -0.62);
    scene.add(trim);

    // Mercy rings: eight-point star outlines around the niche.
    for (let i = 0; i < 22; i += 1) {
      const angle = (i / 22) * Math.PI * 2;
      const radius = 2.5 + (i % 3) * 0.5;
      const mesh = new THREE.Line(
        track(starLoop(0.16, 0.16 * 0.765)),
        track(new THREE.LineBasicMaterial({ color: COLOR.gold, transparent: true, opacity: 0.0 })),
      );
      mesh.position.set(Math.cos(angle) * radius, 1.8 + Math.sin(angle) * radius * 0.7, -1.4);
      scene.add(mesh);
      mercyStars.push({ mesh, delay: (i / 22) * 1.6, lit: 0 });
    }

    // Eight pearls arcing over the niche (loader) — also present, dim, in portal.
    for (let i = 0; i < 8; i += 1) {
      const angle = Math.PI * (0.15 + (i / 7) * 0.7);
      const mat = track(
        new THREE.MeshStandardMaterial({ color: COLOR.pearl, emissive: 0x000000, roughness: 0.25, metalness: 0.1 }),
      );
      const mesh = new THREE.Mesh(track(new THREE.SphereGeometry(0.07, 14, 12)), mat);
      mesh.position.set(Math.cos(angle) * 1.7, 1.2 + Math.sin(angle) * 1.7, -0.2);
      scene.add(mesh);
      pearls.push({ mesh, mat });
    }

    centrePearl = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.3, 24, 20)),
      (centreMat = track(
        new THREE.MeshStandardMaterial({ color: COLOR.pearl, emissive: 0x000000, roughness: 0.2, metalness: 0.05 }),
      )),
    );
    centrePearl.position.set(0, 1.7, -0.1);
    scene.add(centrePearl);
  }

  // Dawn: horizon thread + two progressive star loops.
  let thread: THREE.Mesh | null = null;
  let threadMat: THREE.MeshBasicMaterial | null = null;
  const dawnLoops: Array<{ line: THREE.Line; geo: THREE.BufferGeometry; total: number }> = [];
  if (mode === "dawn") {
    const threadTex = glowTexture("rgba(255,222,150,0.95)", "rgba(255,196,107,0.35)");
    track(threadTex);
    threadMat = track(
      new THREE.MeshBasicMaterial({ map: threadTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    thread = new THREE.Mesh(track(new THREE.PlaneGeometry(1, 1)), threadMat);
    thread.scale.set(0.001, 0.001, 1);
    thread.position.set(0, 1.35, -1.0);
    scene.add(thread);

    for (const [outer, inner] of [
      [0.9, 0.9 * 0.765],
      [0.62, 0.62 * 0.765],
    ] as const) {
      const geo = track(starLoop(outer, inner));
      const line = new THREE.Line(
        geo,
        track(new THREE.LineBasicMaterial({ color: COLOR.goldSoft, transparent: true, opacity: 0.9 })),
      );
      line.position.set(0, 2.0, -1.1);
      geo.setDrawRange(0, 0);
      scene.add(line);
      dawnLoops.push({ line, geo, total: 17 });
    }
  }

  // The aperture mesh (portal + loader open, dawn horizon open).
  const aperture = new THREE.Mesh(
    track(starShapeGeometry(1, 0.765)),
    track(new THREE.MeshBasicMaterial({ color: 0xfff4dc, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })),
  );
  aperture.position.set(0, 1.7, 1.4);
  aperture.scale.setScalar(0.001);
  aperture.renderOrder = 10;
  scene.add(aperture);

  for (const item of disposables) context.registerDisposable(() => item.dispose());

  const applyReduced = () => {
    if (!reduced) return;
    // Settle every target so the single rendered frame is the final calm one.
    if (arch) (arch.material as THREE.MeshStandardMaterial).opacity = 1;
    for (const star of mercyStars) star.lit = 1;
    for (const pearl of pearls) {
      pearl.mat.emissive.setHex(0xffc46b);
      pearl.mat.emissiveIntensity = 0.6;
    }
    if (centreMat) {
      centreMat.emissive.setHex(0xffc46b);
      centreMat.emissiveIntensity = 0.8;
    }
    for (const loop of dawnLoops) loop.geo.setDrawRange(0, loop.total);
    if (threadMat) threadMat.opacity = 0.9;
    if (thread) thread.scale.set(9, 0.06, 1);
  };
  applyReduced();

  let elapsed = 0;
  const frame = (delta: number, t: number) => {
    elapsed = t;
    const pushIn = reduced ? 0 : clamp01(t / 14);

    // Camera: slow dolly-in + pointer parallax; through the arch when open.
    const baseZ = mode === "loader" ? 4.3 : 4.7;
    const targetZ = baseZ - pushIn * 0.5 - openT * 3.4;
    camera.position.z += (targetZ - camera.position.z) * Math.min(1, delta * 4);
    const px = reduced ? 0 : pointer.x * 0.22;
    const py = reduced ? 0 : pointer.y * 0.12;
    camera.position.x += (px - camera.position.x) * Math.min(1, delta * 3);
    camera.position.y += (1.62 + py - camera.position.y) * Math.min(1, delta * 3);
    camera.lookAt(0, 1.66, 0);

    // Star field shimmer + slow drift.
    if (!reduced) {
      stars.rotation.y = t * 0.01;
      starMat.opacity = 0.6 + Math.sin(t * 1.7) * 0.15;
    }

    // Lamp: descend + sway + breathe; light follows it.
    if (lamp && lampCore && lampGlow) {
      const descend = mode === "loader" ? 0 : phase === "night" ? 0 : 1;
      const targetY = 3.4 - descend * 1.15;
      lamp.position.y += (targetY - lamp.position.y) * Math.min(1, delta * 2.2);
      if (!reduced) {
        lamp.rotation.z = Math.sin(t * 0.9) * 0.05;
        lamp.position.x = Math.sin(t * 0.6) * 0.06 + pointer.x * 0.1;
      }
      const breathe = 1 + (reduced ? 0 : Math.sin(t * 2.2) * 0.08);
      lampGlow.scale.setScalar(1.6 * breathe * (descend ? 1 : 0.4));
      (lampCore.material as THREE.MeshBasicMaterial).color.setHex(descend ? 0xffe2a0 : 0x6a5a3a);
      key.intensity = descend ? 2.4 : 0.2;
      key.position.set(lamp.position.x, lamp.position.y, lamp.position.z + 0.6);
    }

    // Mercy stars wake with a distance-based delay once phase >= mercy.
    const mercyOn = phase !== "night" && phase !== "lamp";
    for (const star of mercyStars) {
      const want = mercyOn ? 1 : 0;
      if (!reduced) {
        star.lit += (want - star.lit) * Math.min(1, delta * (1.2 + star.delay));
      } else star.lit = want;
      const mat = star.mesh.material as THREE.LineBasicMaterial;
      mat.opacity = star.lit * 0.55;
      star.mesh.rotation.z = reduced ? 0 : t * 0.1 * (star.delay + 0.4);
    }

    // Halo breathes with the lamp / progress.
    const haloWant = mode === "loader" ? 0.25 + progress * 0.7 : mercyOn ? 0.8 : 0.3;
    halo.material.opacity += (haloWant * (reduced ? 1 : 0.85 + Math.sin(t * 1.3) * 0.1) - halo.material.opacity) * Math.min(1, delta * 2);

    // Mode bodies.
    if (mode === "loader") {
      const lit = Math.min(8, Math.floor(progress * 8));
      pearls.forEach((pearl, index) => {
        const on = index < lit;
        const mat = pearl.mat;
        mat.emissive.setHex(on ? 0xffc46b : 0x000000);
        mat.emissiveIntensity += ((on ? 1.4 : 0.25) - mat.emissiveIntensity) * Math.min(1, delta * 5);
        const s = on ? 1.25 : 1;
        pearl.mesh.scale.setScalar(s);
      });
      if (centreMat) {
        centreMat.emissive.setHex(0xffc46b);
        centreMat.emissiveIntensity = 0.3 + progress * 1.5;
      }
      if (centrePearl) centrePearl.scale.setScalar(1 + progress * 0.25);
    } else if (mode === "portal") {
      if (centreMat) {
        centreMat.emissive.setHex(0xffc46b);
        centreMat.emissiveIntensity = mercyOn ? 1.2 : 0.25;
      }
      for (const pearl of pearls) {
        pearl.mat.emissive.setHex(mercyOn ? 0xffc46b : 0x000000);
        pearl.mat.emissiveIntensity = mercyOn ? 0.8 : 0.2;
      }
    } else {
      // dawn: thread widens, star loops draw themselves.
      const dawnOn = phase !== "night";
      const widen = reduced ? 1 : clamp01((dawnOn ? 1 : 0));
      if (thread && threadMat) {
        const sx = 9 * widen;
        thread.scale.x += (Math.max(0.001, sx) - thread.scale.x) * Math.min(1, delta * 2);
        thread.scale.y = 0.06;
        threadMat.opacity = 0.2 + widen * 0.7;
      }
      dawnLoops.forEach((loop, index) => {
        const drawn = reduced ? loop.total : Math.floor(clamp01((dawnOn ? 1 : 0) * (t * 0.5 - index * 0.4)) * loop.total);
        loop.geo.setDrawRange(0, drawn);
      });
    }

    // Open: the aperture star grows over the frame and the night lifts.
    openT += ((open ? 1 : 0) - openT) * Math.min(1, delta * (reduced ? 100 : 2.2));
    const a = easeOut(openT);
    aperture.material.opacity = a;
    aperture.scale.setScalar(0.001 + a * 26);
    (scene.background as THREE.Color).lerpColors(
      new THREE.Color(mode === "dawn" ? COLOR.dawn : COLOR.night),
      new THREE.Color(0xfff4dc),
      a,
    );
    if (scene.fog instanceof THREE.FogExp2) scene.fog.density = 0.05 * (1 - a) + 0.001;
    renderer.toneMappingExposure = 1.05 + a * 0.6;

    // The runtime owns scheduling; the scene owns the actual draw call.
    renderer.render(scene, camera);
  };

  const resize = (width: number, height: number) => {
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  };

  const dispose = () => {
    for (const item of disposables) item.dispose();
  };

  return {
    frame,
    resize,
    dispose,
    setPhase(next: CeremonyPhase) {
      phase = next;
      if (reduced) frame(0.016, elapsed);
    },
    setProgress(value: number) {
      progress = clamp01(value);
      if (reduced) frame(0.016, elapsed);
    },
    setOpen(value: boolean) {
      open = value;
    },
    setPointer(x: number, y: number) {
      pointer.x = clamp01((x + 1) / 2) * 2 - 1;
      pointer.y = clamp01((y + 1) / 2) * 2 - 1;
    },
    setReduced(value: boolean) {
      reduced = value;
      applyReduced();
      frame(0.016, elapsed);
    },
  };
}

/** Build a `ThreeRuntime` adapter for a ceremony mood. */
export function ceremonyAdapter(mode: CeremonyMode) {
  return {
    build(context: ThreeRuntimeContext): ThreeSceneHandle {
      return buildScene(mode, context);
    },
  };
}
