/**
 * TerrainTheatre3D — genuine 3D observer terrain for Seerah battle events.
 *
 * Builds real Three.js geometry (procedural heightfield, rocks, trench cut,
 * palm groves, fort blocks) on the bounded ThreeRuntime. The visitor is a
 * neutral observer who:
 * - drags to look around from the current station,
 * - travels between linked observer nodes via the node rail / travel buttons /
 *   keyboard (ArrowLeft/ArrowRight in RTL, Home/End), or by clicking a beacon,
 * - reads an educational note per station,
 * - exits back to the reading surface at any time (button or Escape).
 *
 * Honesty: no people, no portraits, no combat, no gore, no gameplay — only
 * landscape, camp props and anonymous mounts. Never the Prophet ﷺ, never a
 * companion, never a named person. Every scene declares itself an artistic
 * interpretation. Reduced motion renders discrete frames and instant node
 * jumps; WebGL failure falls back to the caller's plate.
 *
 * Engine rules (three-runtime-contract): no renderer creation, no rAF, no
 * matchMedia here — ThreeRuntime owns scheduling, visibility and cleanup.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Compass, LogOut, RotateCcw } from "lucide-react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  ThreeRuntime,
  type ThreeRuntimeContext,
  type ThreeSceneHandle,
} from "@/visual-golden/components/three/three-runtime";
import { useEffectiveMotion } from "@/visual-golden/lib/institution/effective-motion";
import type { TerrainSceneConfig, TerrainNode } from "@/visual-golden/services/seerah-terrain";
import styles from "./TerrainTheatre3D.module.css";

interface TerrainTheatre3DProps {
  scene: TerrainSceneConfig;
  onExit: () => void;
  /** Called when WebGL cannot run; caller shows its plate fallback. */
  onUnavailable: () => void;
  /** Full-viewport studio mode: fills its container instead of banner height. */
  immersive?: boolean;
}

/* ------------------------------------------------------------------ */
/* Deterministic noise                                                 */
/* ------------------------------------------------------------------ */

function mulberry(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth value noise over a seeded lattice — cheap, deterministic, no deps. */
function makeNoise(seed: number) {
  const random = mulberry(seed);
  const size = 64;
  const lattice = new Float32Array(size * size);
  for (let i = 0; i < lattice.length; i += 1) lattice[i] = random();
  const at = (x: number, y: number) =>
    lattice[(((y % size) + size) % size) * size + (((x % size) + size) % size)];
  const smooth = (t: number) => t * t * (3 - 2 * t);
  return (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const tx = smooth(x - xi);
    const ty = smooth(y - yi);
    const a = at(xi, yi);
    const b = at(xi + 1, yi);
    const c = at(xi, yi + 1);
    const d = at(xi + 1, yi + 1);
    return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
  };
}

/* ------------------------------------------------------------------ */
/* Heightfield per terrain kind                                        */
/* ------------------------------------------------------------------ */

const WORLD_SIZE = 90;

function heightFactory(scene: TerrainSceneConfig): (x: number, z: number) => number {
  const noise = makeNoise(scene.seed);
  const fbm = (x: number, z: number) =>
    noise(x * 0.045, z * 0.045) * 0.62 +
    noise(x * 0.11, z * 0.11) * 0.26 +
    noise(x * 0.28, z * 0.28) * 0.12;

  switch (scene.kind) {
    case "mountain": {
      // A granite massif rising toward -z with a pass near x≈8.
      return (x, z) => {
        const ridge = Math.max(0, (-z - 2) / 34);
        const passDip = Math.exp(-((x - 8) ** 2) / 60) * ridge * 5;
        return fbm(x, z) * 3.2 + ridge * ridge * 22 - passDip;
      };
    }
    case "trench": {
      // Flat approach ground with a defensive cut running along x at z≈0.
      return (x, z) => {
        const base = fbm(x, z) * 1.1;
        const dist = Math.abs(z);
        if (dist < 3.2) return base - 3.6 + dist * 0.18; // inside the cut
        if (dist < 5.2) return base + (5.2 - dist) * 0.55; // spoil banks
        return base;
      };
    }
    case "oasis-forts": {
      // Gentle basin; fort mesas are added as geometry, not heightfield.
      return (x, z) => fbm(x, z) * 1.6 - Math.exp(-(x * x + z * z) / 900) * 0.8;
    }
    case "valley": {
      // Narrow corridor along z with steep walls on both sides.
      return (x, z) => {
        const wall = Math.max(0, Math.abs(x) - 7) / 10;
        return fbm(x, z) * 2 + wall * wall * 16;
      };
    }
    case "arid-plain": {
      // Long low dunes and near-flat distance.
      return (x, z) =>
        fbm(x, z) * 1.4 + Math.sin(x * 0.09 + z * 0.05) * 0.55 + Math.max(0, -z - 20) * 0.06;
    }
    case "settlement": {
      // Gentle inhabited basin ringed by low rocky rises.
      return (x, z) => {
        const rim = Math.max(0, Math.hypot(x, z) - 26) / 12;
        return fbm(x, z) * 1.5 + rim * rim * 9;
      };
    }
    case "lanes": {
      // Flat valley floor; the lane walls are geometry, not heightfield.
      return (x, z) => fbm(x, z) * 0.9 + Math.max(0, Math.abs(x) - 12) * 0.22;
    }
    case "mountain-cave": {
      // Steep massif toward -z with the cave chamber near (10, -18).
      return (x, z) => {
        const ridge = Math.max(0, (-z - 2) / 26);
        const shoulder = Math.exp(-((x - 10) ** 2) / 220) * ridge * 3;
        return fbm(x, z) * 3 + ridge * ridge * 26 + shoulder;
      };
    }
  }
}

/* ------------------------------------------------------------------ */
/* Atmosphere & surface craft                                          */
/* ------------------------------------------------------------------ */

/** Back-side sphere painted with a vertical gradient. Vertex colours keep the
 *  renderer's colour management intact (no custom shader colour drift). */
function createSkyDome(config: TerrainSceneConfig) {
  const radius = 170;
  const geometry = new THREE.SphereGeometry(radius, 40, 24);
  const pos = geometry.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const sky = new THREE.Color(config.sky);
  const horizon = new THREE.Color(config.fog).lerp(new THREE.Color(config.sun), 0.34);
  const zenith = sky.clone().multiplyScalar(0.58);
  const tint = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    const normalizedY = Math.max(0, pos.getY(i) / radius);
    tint
      .copy(horizon)
      .lerp(sky, Math.pow(normalizedY, 0.42))
      .lerp(zenith, Math.pow(normalizedY, 1.8) * 0.55);
    colors[i * 3] = tint.r;
    colors[i * 3 + 1] = tint.g;
    colors[i * 3 + 2] = tint.b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return { mesh, geometry, material };
}

/** Soft radial sprite shared by the sun disc and the dust motes. */
function createGlowTexture() {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.18, "rgba(255,246,220,0.92)");
    gradient.addColorStop(0.55, "rgba(255,226,170,0.28)");
    gradient.addColorStop(1, "rgba(255,210,150,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Grain and wind-streak sand map. Values stay close to white so the map
 *  modulates the vertex-coloured ground instead of replacing its hue. */
function createSandTexture(seed: number) {
  const size = 256;
  const noise = makeNoise(seed);
  const random = mulberry(seed + 21);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const image = ctx.createImageData(size, size);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const grain =
          noise(x * 0.18, y * 0.18) * 0.55 +
          noise(x * 0.62, y * 0.62) * 0.3 +
          random() * 0.15;
        const streak = Math.sin(y * 0.16 + noise(x * 0.05, y * 0.05) * 7) * 0.05;
        const value = Math.max(0.78, Math.min(1, 0.8 + grain * 0.22 + streak));
        const channel = Math.round(value * 255);
        const index = (y * size + x) * 4;
        image.data[index] = channel;
        image.data[index + 1] = Math.round(channel * 0.985);
        image.data[index + 2] = Math.round(channel * 0.955);
        image.data[index + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(14, 14);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/* ------------------------------------------------------------------ */
/* Scene adapter                                                       */
/* ------------------------------------------------------------------ */

interface TerrainCallbacks {
  onNodeArrive: (nodeId: string) => void;
  onTravelState: (traveling: boolean) => void;
}

type TerrainEngineHandle = ThreeSceneHandle & {
  goToNode(index: number): void;
  resetView(): void;
};

function buildTerrainScene(
  context: ThreeRuntimeContext,
  config: TerrainSceneConfig,
  callbacks: TerrainCallbacks,
): TerrainEngineHandle {
  const renderer = context.renderer;
  const scene3 = new THREE.Scene();
  scene3.background = new THREE.Color(config.sky);
  scene3.fog = new THREE.Fog(new THREE.Color(config.fog), 26, 82);

  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 220);
  const height = heightFactory(config);

  /* Every observer station gets a small clearing. The marker slots are
     schematic; left alone, a rank of mounts or a tent lands exactly on top of
     the view point and the first frame is the inside of a horse. Excluding
     scenery within this radius keeps the station in open ground while the
     camp stays dense all around it. Terrain, rocks and light are untouched. */
  const STATION_CLEARING = 4;
  const clearOfStations = (x: number, z: number) =>
    config.nodes.every(
      (node) => Math.hypot(node.position[0] - x, node.position[2] - z) > STATION_CLEARING,
    );

  /* Living-world registries (populated by the battle-array builder below):
     mounts that idle-sway while still — presence, never combat — and the
     camp torch flames that breathe with the wind. */
  const swayMounts: Array<{
    head: THREE.Group;
    tail: THREE.Mesh;
    headBase: number;
    tailBase: number;
    phase: number;
    speed: number;
    ax: number;
    ay: number;
  }> = [];
  const flames: Array<{ mesh: THREE.Mesh; phase: number; sx: number; sy: number; sz: number }> = [];
  const smokePuffs: Array<{ mesh: THREE.Mesh; phase: number; speed: number; x: number; y: number; z: number }> = [];

  /* Sky: gradient dome plus a sun disc anchored to the key light. */
  const skyDome = createSkyDome(config);
  scene3.add(skyDome.mesh);
  const glowTexture = createGlowTexture();
  const sunDirection = new THREE.Vector3(-0.58, 0.36, 0.72).normalize();
  const sunSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture,
      color: new THREE.Color(config.sun),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
  );
  sunSprite.position.copy(sunDirection).multiplyScalar(150);
  sunSprite.scale.setScalar(34);
  const sunHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture,
      color: new THREE.Color(config.sun),
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
  );
  sunHalo.position.copy(sunSprite.position);
  sunHalo.scale.setScalar(96);
  scene3.add(sunSprite, sunHalo);
  context.registerDisposable(() => {
    skyDome.geometry.dispose();
    skyDome.material.dispose();
    glowTexture.dispose();
    (sunSprite.material as THREE.SpriteMaterial).dispose();
    (sunHalo.material as THREE.SpriteMaterial).dispose();
  });

  /* Lighting: warm raking key from behind-left, cool fill from the observer
     side, and a sky/ground hemisphere so shadows never go pitch black. */
  const skyHsl = { h: 0, s: 0, l: 0 };
  new THREE.Color(config.sky).getHSL(skyHsl);
  const nightScene = skyHsl.l < 0.12;
  const sun = new THREE.DirectionalLight(new THREE.Color(config.sun), nightScene ? 1.2 : 2.4);
  sun.position.copy(sunDirection).multiplyScalar(60);
  if (context.shadowsEnabled && !nightScene) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -40;
    sun.shadow.camera.right = 40;
    sun.shadow.camera.top = 40;
    sun.shadow.camera.bottom = -40;
  }
  scene3.add(sun);
  const fill = new THREE.DirectionalLight(
    new THREE.Color(config.fog).lerp(new THREE.Color("#9fb6c8"), 0.45),
    nightScene ? 0.4 : 0.6,
  );
  fill.position.set(28, 16, 34);
  scene3.add(fill);
  scene3.add(
    new THREE.HemisphereLight(new THREE.Color(config.sky), new THREE.Color(config.ground), 1.05),
  );
  // Night scenes (Khandaq, Tabuk) have almost no sky energy; a cool ambient
  // keeps the trench walls and dune troughs readable instead of black voids.
  const ambient = new THREE.AmbientLight(
    new THREE.Color(config.fog).lerp(new THREE.Color(config.sun), 0.4),
    nightScene ? 2.2 : 0.22,
  );
  scene3.add(ambient);

  /* Ground heightfield with vertex-colour variation and a sand surface. */
  const segments = context.graphicsTier === "low" ? 96 : 140;
  const groundGeo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segments, segments);
  groundGeo.rotateX(-Math.PI / 2);
  const pos = groundGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const base = new THREE.Color(config.ground);
  const rockC = new THREE.Color(config.rock);
  const tint = new THREE.Color();
  const noise = makeNoise(config.seed + 7);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = height(x, z);
    pos.setY(i, y);
    const mix = Math.min(1, Math.max(0, y / 14 + noise(x * 0.2, z * 0.2) * 0.35));
    tint.copy(base).lerp(rockC, mix);
    colors[i * 3] = tint.r;
    colors[i * 3 + 1] = tint.g;
    colors[i * 3 + 2] = tint.b;
  }
  groundGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  groundGeo.computeVertexNormals();
  const sandTexture = createSandTexture(config.seed + 31);
  sandTexture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const groundMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: sandTexture,
    bumpMap: sandTexture,
    bumpScale: 0.35,
    roughness: 0.96,
    metalness: 0,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = context.shadowsEnabled;
  scene3.add(ground);
  context.registerDisposable(() => {
    groundGeo.dispose();
    groundMat.dispose();
    sandTexture.dispose();
  });

  /* Scatter rocks; instanced for one draw call, tinted per instance so the
     field reads as a varied scree slope rather than repeated d20s. */
  const random = mulberry(config.seed + 13);
  const rockGeo = new THREE.IcosahedronGeometry(1, 1);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.96,
    flatShading: true,
    bumpMap: sandTexture,
    bumpScale: 0.22,
  });
  const rockCount = context.graphicsTier === "low" ? 54 : 120;
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const matrix = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const rockTint = new THREE.Color();
  for (let i = 0; i < rockCount; i += 1) {
    // Keep the immediate foreground clear: scree starts 13m out so no boulder
    // can swallow a third of the opening vista.
    const angle = random() * Math.PI * 2;
    const radius = 13 + random() * 31;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const s = 0.3 + random() * (config.kind === "mountain" ? 1.15 : 0.8);
    euler.set(random() * Math.PI, random() * Math.PI, random() * Math.PI);
    quat.setFromEuler(euler);
    matrix.compose(
      new THREE.Vector3(x, height(x, z) + s * 0.25, z),
      quat,
      new THREE.Vector3(s, s * (0.6 + random() * 0.7), s),
    );
    rocks.setMatrixAt(i, matrix);
    rockTint.copy(rockC).multiplyScalar(0.9 + random() * 0.32);
    rocks.setColorAt(i, rockTint);
  }
  rocks.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  rocks.castShadow = context.shadowsEnabled;
  scene3.add(rocks);
  context.registerDisposable(() => {
    rockGeo.dispose();
    rockMat.dispose();
  });

  /* Suspended dust: slow-drifting motes catch the low sun. */
  const dustCount = context.graphicsTier === "low" ? 220 : 420;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i += 1) {
    dustPositions[i * 3] = (random() - 0.5) * 74;
    dustPositions[i * 3 + 1] = 0.8 + random() * 11;
    dustPositions[i * 3 + 2] = (random() - 0.5) * 74;
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
  const dustMaterial = new THREE.PointsMaterial({
    map: glowTexture,
    color: new THREE.Color(config.sun).lerp(new THREE.Color(config.fog), 0.45),
    // Constant screen-space size: dust stays a speck even an arm's length away.
    size: 2.2,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dust = new THREE.Points(dustGeometry, dustMaterial);
  dust.frustumCulled = false;
  scene3.add(dust);
  context.registerDisposable(() => {
    dustGeometry.dispose();
    dustMaterial.dispose();
  });

  /* Kind-specific set dressing. */
  const dressingDisposables: Array<() => void> = [];
  if (config.kind === "oasis-forts") {
    // Fort mesas: stacked stone blocks on plinths — generic, not a documented fort.
    const fortMat = new THREE.MeshStandardMaterial({ color: rockC.clone().multiplyScalar(0.85), roughness: 0.95 });
    const fortGeo = new THREE.BoxGeometry(1, 1, 1);
    const forts: Array<[number, number, number, number]> = [
      [-12, -12, 7, 6],
      [9, -18, 5.5, 5],
      [-20, 4, 4.5, 4],
    ];
    for (const [fx, fz, w, h] of forts) {
      const plinth = new THREE.Mesh(fortGeo, fortMat);
      plinth.scale.set(w + 2, 1.2, w + 2);
      plinth.position.set(fx, height(fx, fz) + 0.6, fz);
      const tower = new THREE.Mesh(fortGeo, fortMat);
      tower.scale.set(w, h, w);
      tower.position.set(fx, height(fx, fz) + 1.2 + h / 2, fz);
      const crown = new THREE.Mesh(fortGeo, fortMat);
      crown.scale.set(w * 0.7, 1, w * 0.7);
      crown.position.set(fx, height(fx, fz) + 1.2 + h + 0.5, fz);
      for (const mesh of [plinth, tower, crown]) {
        mesh.castShadow = context.shadowsEnabled;
        scene3.add(mesh);
      }
    }
    dressingDisposables.push(() => {
      fortGeo.dispose();
      fortMat.dispose();
    });
    // Palm groves: one trunk draw + one fan-of-fronds draw.
    const trunkGeo = new THREE.CylinderGeometry(0.14, 0.22, 3.4, 5);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a4326, roughness: 1 });
    const frondGeo = new THREE.ConeGeometry(0.26, 2.0, 4);
    frondGeo.translate(0, 1.0, 0);
    const frondMat = new THREE.MeshStandardMaterial({ color: 0x2e5d34, roughness: 0.9 });
    const palmCount = context.graphicsTier === "low" ? 18 : 34;
    const frondsPerPalm = 6;
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palmCount);
    const fronds = new THREE.InstancedMesh(frondGeo, frondMat, palmCount * frondsPerPalm);
    const frondEuler = new THREE.Euler();
    for (let i = 0; i < palmCount; i += 1) {
      const angle = random() * Math.PI * 2;
      const radius = 6 + random() * 22;
      const x = Math.cos(angle) * radius + 8;
      const z = Math.sin(angle) * radius - 2;
      const y = height(x, z);
      const lean = (random() - 0.5) * 0.16;
      euler.set(lean, random() * Math.PI, lean);
      quat.setFromEuler(euler);
      matrix.compose(new THREE.Vector3(x, y + 1.7, z), quat, new THREE.Vector3(1, 0.85 + random() * 0.4, 1));
      trunks.setMatrixAt(i, matrix);
      for (let f = 0; f < frondsPerPalm; f += 1) {
        frondEuler.set(0, (f / frondsPerPalm) * Math.PI * 2 + i * 0.7, Math.PI * (0.56 + (f % 3) * 0.07));
        quat.setFromEuler(frondEuler);
        matrix.compose(
          new THREE.Vector3(x, y + 3.58, z),
          quat,
          new THREE.Vector3(1, 0.88 + (f % 2) * 0.24, 1),
        );
        fronds.setMatrixAt(i * frondsPerPalm + f, matrix);
      }
    }
    trunks.castShadow = context.shadowsEnabled;
    scene3.add(trunks, fronds);
    dressingDisposables.push(() => {
      trunkGeo.dispose();
      trunkMat.dispose();
      frondGeo.dispose();
      frondMat.dispose();
    });
  }
  if (config.kind === "trench") {
    // Spoil-bank stones along both lips so the cut reads clearly at night.
    const bankMat = new THREE.MeshStandardMaterial({ color: rockC.clone().multiplyScalar(1.1), roughness: 1 });
    const bankGeo = new THREE.DodecahedronGeometry(0.5, 0);
    const bankCount = 60;
    const banks = new THREE.InstancedMesh(bankGeo, bankMat, bankCount);
    for (let i = 0; i < bankCount; i += 1) {
      const x = (i / bankCount - 0.5) * 60 + (random() - 0.5) * 2;
      const side = i % 2 === 0 ? 1 : -1;
      const z = side * (4.4 + random() * 0.8);
      const s = 0.24 + random() * 0.38;
      euler.set(random() * 3, random() * 3, random() * 3);
      quat.setFromEuler(euler);
      matrix.compose(new THREE.Vector3(x, height(x, z) + 0.2, z), quat, new THREE.Vector3(s, s * 0.6, s));
      banks.setMatrixAt(i, matrix);
    }
    scene3.add(banks);
    dressingDisposables.push(() => {
      bankGeo.dispose();
      bankMat.dispose();
    });

    // Camp-overlook markers: a banner post, an abstract shield, supply crates.
    // Generic geometry only — no figures, no combat depiction.
    const campMat = new THREE.MeshStandardMaterial({ color: 0x8a5a2e, roughness: 1 });
    const bannerPoleGeo = new THREE.CylinderGeometry(0.05, 0.05, 4, 6);
    const bannerGeo = new THREE.PlaneGeometry(1.6, 1.1);
    const shieldGeo = new THREE.CircleGeometry(0.7, 16);
    const crateGeo = new THREE.BoxGeometry(0.9, 0.7, 0.9);

    const bannerPost = new THREE.Mesh(bannerPoleGeo, campMat);
    bannerPost.position.set(9.5, height(9.5, 7) + 2, 7);
    bannerPost.castShadow = context.shadowsEnabled;
    scene3.add(bannerPost);

    const banner = new THREE.Mesh(bannerGeo, campMat);
    banner.position.set(9.5, height(9.5, 7) + 4, 7);
    banner.rotation.x = Math.PI / 2;
    banner.rotation.z = Math.PI / 6;
    banner.castShadow = context.shadowsEnabled;
    scene3.add(banner);

    const shield = new THREE.Mesh(shieldGeo, campMat);
    shield.position.set(11.5, height(11.5, 5) + 0.8, 5);
    shield.rotation.x = Math.PI / 2;
    shield.castShadow = context.shadowsEnabled;
    scene3.add(shield);

    const crateMat = new THREE.MeshStandardMaterial({ color: 0x6b5a42, roughness: 1 });
    const crates: [number, number][] = [
      [10.5, 6.5], [11.2, 7.2], [9.8, 5.8], [12.0, 5.4],
    ];
    for (const [cx, cz] of crates) {
      const crate = new THREE.Mesh(crateGeo, crateMat);
      crate.position.set(cx, height(cx, cz) + 0.35, cz);
      crate.castShadow = context.shadowsEnabled;
      scene3.add(crate);
    }

    dressingDisposables.push(() => {
      bannerPoleGeo.dispose();
      bannerGeo.dispose();
      shieldGeo.dispose();
      crateGeo.dispose();
      campMat.dispose();
      crateMat.dispose();
    });
  }
  if (config.kind === "arid-plain" && config.eventId === "hijra-start") {
    // Hijrah-night camp lanterns. The caravan itself is built later from the
    // shared mount factory, so there is one camel language in the scene.
    const lanternMat = new THREE.MeshStandardMaterial({
      color: config.sun,
      emissive: config.sun,
      emissiveIntensity: 0.6,
      roughness: 1,
    });
    const lanternGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.1, 6);
    const lanternGlass = new THREE.SphereGeometry(0.22, 8, 8);

    const lanternSites: [number, number][] = [
      [-6, -4],
      [2, 2],
      [6, -6],
      [-4, 6],
    ];
    for (const [lx, lz] of lanternSites) {
      const ly = height(lx, lz);
      const pole = new THREE.Mesh(lanternGeo, lanternMat);
      pole.position.set(lx, ly + 0.55, lz);
      pole.castShadow = context.shadowsEnabled;
      scene3.add(pole);
      const glass = new THREE.Mesh(lanternGlass, lanternMat);
      glass.position.set(lx, ly + 1.25, lz);
      glass.castShadow = context.shadowsEnabled;
      scene3.add(glass);
    }

    dressingDisposables.push(() => {
      lanternGeo.dispose();
      lanternGlass.dispose();
      lanternMat.dispose();
    });
  }
  if (config.kind === "settlement" || config.kind === "lanes") {
    // Historically plausible generic dwellings: mud/stone blocks with flat
    // roofs and timber lintels. No documented house is claimed; no people.
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x9a7d5c, roughness: 0.97 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x6b5138, roughness: 0.95 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5a4326, roughness: 1 });
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const dwellings: Array<[number, number, number, number, number]> = [];
    if (config.kind === "settlement") {
      dwellings.push(
        [-10, -6, 4, 2.6, 3.4],
        [-4, -12, 3.4, 2.2, 3],
        [6, -8, 4.4, 2.8, 3.6],
        [12, -14, 3.2, 2.2, 2.8],
        [-14, 6, 3.6, 2.4, 3.2],
        [8, 4, 3.8, 2.5, 3.4],
        [0, -18, 5, 3, 4],
        [-8, 14, 3.2, 2.2, 3],
      );
    } else {
      // Lane walls: two staggered rows forming a narrow winding passage.
      for (let i = 0; i < 7; i += 1) {
        const z = 18 - i * 6;
        const wobble = Math.sin(i * 1.7) * 1.4;
        dwellings.push([-6 + wobble, z, 3.6, 3.4 + (i % 3) * 0.5, 5.2]);
        dwellings.push([6 - wobble, z - 2.5, 3.8, 3.1 + ((i + 1) % 3) * 0.6, 5.4]);
      }
    }
    for (const [dx, dz, w, h, d] of dwellings) {
      const body = new THREE.Mesh(boxGeo, wallMat);
      body.scale.set(w, h, d);
      body.position.set(dx, height(dx, dz) + h / 2, dz);
      const parapet = new THREE.Mesh(boxGeo, darkMat);
      parapet.scale.set(w + 0.3, 0.35, d + 0.3);
      parapet.position.set(dx, height(dx, dz) + h + 0.17, dz);
      const door = new THREE.Mesh(boxGeo, darkMat);
      door.scale.set(0.9, 1.6, 0.15);
      door.position.set(dx, height(dx, dz) + 0.8, dz + d / 2 + 0.06);
      const lintel = new THREE.Mesh(boxGeo, woodMat);
      lintel.scale.set(1.2, 0.18, 0.25);
      lintel.position.set(dx, height(dx, dz) + 1.72, dz + d / 2 + 0.1);
      for (const mesh of [body, parapet, door, lintel]) {
        mesh.castShadow = context.shadowsEnabled;
        scene3.add(mesh);
      }
    }
    dressingDisposables.push(() => {
      boxGeo.dispose();
      wallMat.dispose();
      darkMat.dispose();
      woodMat.dispose();
    });
    // Palms around settlements: instanced trunks plus a fan of fronds each.
    const trunkGeo = new THREE.CylinderGeometry(0.14, 0.22, 3.4, 5);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a4326, roughness: 1 });
    const frondGeo = new THREE.ConeGeometry(0.26, 2.0, 4);
    frondGeo.translate(0, 1.0, 0);
    const frondMat = new THREE.MeshStandardMaterial({ color: 0x2e5d34, roughness: 0.9 });
    const palmCount = context.graphicsTier === "low" ? 14 : 26;
    const frondsPerPalm = 6;
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palmCount);
    const fronds = new THREE.InstancedMesh(frondGeo, frondMat, palmCount * frondsPerPalm);
    const frondEuler = new THREE.Euler();
    for (let i = 0; i < palmCount; i += 1) {
      const angle = random() * Math.PI * 2;
      const radius = 10 + random() * 18;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = height(x, z);
      const lean = (random() - 0.5) * 0.16;
      euler.set(lean, random() * Math.PI, lean);
      quat.setFromEuler(euler);
      matrix.compose(new THREE.Vector3(x, y + 1.7, z), quat, new THREE.Vector3(1, 0.85 + random() * 0.4, 1));
      trunks.setMatrixAt(i, matrix);
      for (let f = 0; f < frondsPerPalm; f += 1) {
        frondEuler.set(0, (f / frondsPerPalm) * Math.PI * 2 + i * 0.7, Math.PI * (0.56 + (f % 3) * 0.07));
        quat.setFromEuler(frondEuler);
        matrix.compose(
          new THREE.Vector3(x, y + 3.58, z),
          quat,
          new THREE.Vector3(1, 0.88 + (f % 2) * 0.24, 1),
        );
        fronds.setMatrixAt(i * frondsPerPalm + f, matrix);
      }
    }
    trunks.castShadow = context.shadowsEnabled;
    scene3.add(trunks, fronds);
    dressingDisposables.push(() => {
      trunkGeo.dispose();
      trunkMat.dispose();
      frondGeo.dispose();
      frondMat.dispose();
    });
    if (config.kind === "lanes") {
      // Simple market awnings: timber posts + fabric canopy (generic stalls).
      const postGeo = new THREE.CylinderGeometry(0.07, 0.09, 2.1, 5);
      const canopyGeo = new THREE.BoxGeometry(2.6, 0.08, 1.8);
      const canopyMat = new THREE.MeshStandardMaterial({ color: 0x8a4f2e, roughness: 0.92 });
      const stalls: Array<[number, number]> = [
        [3, 2],
        [-3, -4],
        [2.5, -9],
      ];
      for (const [sx, sz] of stalls) {
        const y = height(sx, sz);
        const canopy = new THREE.Mesh(canopyGeo, canopyMat);
        canopy.position.set(sx, y + 2.1, sz);
        canopy.rotation.z = 0.06;
        scene3.add(canopy);
        for (const ox of [-1.1, 1.1]) {
          for (const oz of [-0.7, 0.7]) {
            const post = new THREE.Mesh(postGeo, woodMat);
            post.position.set(sx + ox, y + 1.05, sz + oz);
            scene3.add(post);
          }
        }
      }
      dressingDisposables.push(() => {
        postGeo.dispose();
        canopyGeo.dispose();
        canopyMat.dispose();
      });
    }
    if (config.eventId === "arrival-madinah") {
      // First-mosque idea: open courtyard with palm-trunk columns and a
      // frond roof on one side — the sources' description, artistically.
      const colGeo = new THREE.CylinderGeometry(0.16, 0.2, 2.6, 6);
      const roofGeo = new THREE.BoxGeometry(8, 0.25, 4);
      const roofMat = new THREE.MeshStandardMaterial({ color: 0x4c6b35, roughness: 1 });
      const courtX = -10;
      const courtZ = -10;
      const y0 = height(courtX, courtZ);
      for (let cx = 0; cx < 4; cx += 1) {
        for (let cz = 0; cz < 2; cz += 1) {
          const col = new THREE.Mesh(colGeo, trunkMat);
          col.position.set(courtX - 3 + cx * 2, y0 + 1.3, courtZ - 1.4 + cz * 2.8);
          col.castShadow = context.shadowsEnabled;
          scene3.add(col);
        }
      }
      const roof = new THREE.Mesh(roofGeo, roofMat);
      roof.position.set(courtX, y0 + 2.75, courtZ);
      roof.castShadow = context.shadowsEnabled;
      scene3.add(roof);
      dressingDisposables.push(() => {
        colGeo.dispose();
        roofGeo.dispose();
        roofMat.dispose();
      });
    }
  }

  // Uhud mountain: abstract cairn + banner on a rocky outcrop (geometry only).
  if (config.kind === "mountain") {
    const cairnMat = new THREE.MeshStandardMaterial({
      color: rockC.clone().multiplyScalar(0.85),
      roughness: 1,
    });
    const bannerMat = new THREE.MeshStandardMaterial({
      color: 0x2e5d34,
      roughness: 1,
    });
    const poleGeo = new THREE.CylinderGeometry(0.04, 0.04, 3.2, 6);
    const flagGeo = new THREE.PlaneGeometry(1.4, 0.9);
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);

    const cairnSites: [number, number][] = [
      [-12, -10],
      [14, -16],
    ];
    for (const [rx, rz] of cairnSites) {
      const ry = height(rx, rz);
      const base = new THREE.Mesh(rockGeo, cairnMat);
      base.scale.set(1.6, 1.6, 1.6);
      base.position.set(rx, ry + 0.8, rz);
      base.castShadow = context.shadowsEnabled;
      scene3.add(base);
      const top = new THREE.Mesh(rockGeo, cairnMat);
      top.scale.set(1.1, 1.1, 1.1);
      top.position.set(rx, ry + 2.0, rz);
      top.castShadow = context.shadowsEnabled;
      scene3.add(top);
    }

    const bannerSite: [number, number] = [10, -6];
    const [bx, bz] = bannerSite;
    const by = height(bx, bz);
    const pole = new THREE.Mesh(poleGeo, bannerMat);
    pole.position.set(bx, by + 1.6, bz);
    pole.castShadow = context.shadowsEnabled;
    scene3.add(pole);
    const flag = new THREE.Mesh(flagGeo, bannerMat);
    flag.position.set(bx, by + 3.4, bz);
    flag.rotation.x = Math.PI / 2;
    flag.rotation.z = Math.PI / 8;
    flag.castShadow = context.shadowsEnabled;
    scene3.add(flag);

    dressingDisposables.push(() => {
      poleGeo.dispose();
      flagGeo.dispose();
      rockGeo.dispose();
      cairnMat.dispose();
      bannerMat.dispose();
    });
  }

  // Khaybar oasis camp: pitched tents + water vessels (geometry only).
  if (config.kind === "oasis-forts" && config.eventId === "khaybar") {
    const tentMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 1 });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x8a5a2e,
      roughness: 0.95,
    });
    const postGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.0, 6);
    // Four-sided cone = a pitched tent roof, not a floating slab.
    const canopyGeo = new THREE.ConeGeometry(2.5, 1.15, 4);
    const vesselGeo = new THREE.CylinderGeometry(0.5, 0.55, 1.1, 12);
    const vesselMat = new THREE.MeshStandardMaterial({
      color: 0x5c4a38,
      roughness: 1,
    });

    const tentSites: [number, number][] = [
      [-6, 6],
      [8, -4],
      [-10, -8],
    ];
    for (const [tx, tz] of tentSites) {
      const ty = height(tx, tz);
      for (const [ox, oz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) {
        const post = new THREE.Mesh(postGeo, tentMat);
        post.position.set(tx + ox, ty + 1.0, tz + oz);
        post.castShadow = context.shadowsEnabled;
        scene3.add(post);
      }
      const canopy = new THREE.Mesh(canopyGeo, canopyMat);
      canopy.position.set(tx, ty + 2.42, tz);
      canopy.rotation.y = Math.PI / 4;
      canopy.castShadow = context.shadowsEnabled;
      scene3.add(canopy);
    }

    const vesselSites: [number, number][] = [
      [4, 2],
      [-4, -6],
    ];
    for (const [vx, vz] of vesselSites) {
      const vy = height(vx, vz);
      const vessel = new THREE.Mesh(vesselGeo, vesselMat);
      vessel.position.set(vx, vy + 0.55, vz);
      vessel.castShadow = context.shadowsEnabled;
      scene3.add(vessel);
    }

    dressingDisposables.push(() => {
      postGeo.dispose();
      canopyGeo.dispose();
      vesselGeo.dispose();
      tentMat.dispose();
      canopyMat.dispose();
      vesselMat.dispose();
    });
  }

  // Tabuk road: compass dial + astrolabe ring + banner on rocky outcrop
  // (geometry only — navigation instruments, no people).
  if (config.kind === "arid-plain" && config.eventId === "tabuk") {
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xc9a227,
      roughness: 0.4,
      metalness: 0.6,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x3d2b14, roughness: 1 });
    const poleGeo = new THREE.CylinderGeometry(0.05, 0.05, 3, 6);
    const flagGeo = new THREE.PlaneGeometry(1.2, 0.8);
    const dialGeo = new THREE.CircleGeometry(0.7, 32);
    const needleGeo = new THREE.BoxGeometry(0.1, 1.1, 0.06);
    const astroGeo = new THREE.TorusGeometry(0.75, 0.05, 16, 100);

    const instrumentSites: [number, number][] = [
      [-8, 4],
      [6, -8],
    ];
    for (const [ix, iz] of instrumentSites) {
      const iy = height(ix, iz);
      const dial = new THREE.Mesh(dialGeo, brassMat);
      dial.position.set(ix, iy + 0.35, iz);
      dial.rotation.x = Math.PI / 2;
      dial.castShadow = context.shadowsEnabled;
      scene3.add(dial);
      const needle = new THREE.Mesh(needleGeo, darkMat);
      needle.position.set(ix, iy + 0.36, iz);
      needle.rotation.z = 0.45;
      scene3.add(needle);
      const astro = new THREE.Mesh(astroGeo, brassMat);
      astro.position.set(ix + 1.1, iy + 0.5, iz);
      astro.rotation.x = Math.PI / 2 - 0.2;
      astro.castShadow = context.shadowsEnabled;
      scene3.add(astro);
    }

    const bannerSite: [number, number] = [2, 10];
    const [tb, bz] = bannerSite;
    const by = height(tb, bz);
    const pole = new THREE.Mesh(poleGeo, brassMat);
    pole.position.set(tb, by + 1.5, bz);
    pole.castShadow = context.shadowsEnabled;
    scene3.add(pole);
    const flag = new THREE.Mesh(flagGeo, brassMat);
    flag.position.set(tb, by + 3.1, bz);
    flag.rotation.x = Math.PI / 2;
    flag.rotation.z = -Math.PI / 10;
    flag.castShadow = context.shadowsEnabled;
    scene3.add(flag);

    dressingDisposables.push(() => {
      poleGeo.dispose();
      flagGeo.dispose();
      dialGeo.dispose();
      needleGeo.dispose();
      astroGeo.dispose();
      brassMat.dispose();
      darkMat.dispose();
    });
  }
  if (config.kind === "mountain-cave") {
    // Cave chamber near (10, -18): rock shell with an opening facing +z.
    const caveMat = new THREE.MeshStandardMaterial({ color: rockC.clone().multiplyScalar(0.7), roughness: 1, side: THREE.DoubleSide });
    const chamberGeo = new THREE.SphereGeometry(3.4, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const cx = 10;
    const cz = -18;
    const cy = height(cx, cz);
    const chamber = new THREE.Mesh(chamberGeo, caveMat);
    chamber.position.set(cx, cy + 0.4, cz);
    chamber.scale.set(1.15, 0.85, 1.25);
    scene3.add(chamber);
    // Boulder lips framing the mouth (opening toward +z where the lookout is).
    const lipGeo = new THREE.DodecahedronGeometry(1.4, 0);
    const lips: Array<[number, number, number]> = [
      [cx - 2.6, cy + 1, cz + 3.2],
      [cx + 2.6, cy + 1.2, cz + 3.2],
      [cx, cy + 3.1, cz + 3.4],
      [cx - 3.4, cy + 0.6, cz + 1],
      [cx + 3.4, cy + 0.8, cz + 1],
    ];
    for (const [lx, ly, lz] of lips) {
      const lip = new THREE.Mesh(lipGeo, caveMat);
      lip.position.set(lx, ly, lz);
      lip.rotation.set(random() * 3, random() * 3, random() * 3);
      lip.castShadow = context.shadowsEnabled;
      scene3.add(lip);
    }
    // Stepping stones up the approach path (artistic, not the actual route).
    const stepGeo = new THREE.BoxGeometry(1.6, 0.22, 1.1);
    for (let i = 0; i < 9; i += 1) {
      const t = i / 8;
      const sx = 1 + t * 8;
      const sz = 16 - t * 28;
      const step = new THREE.Mesh(stepGeo, caveMat);
      step.position.set(sx, height(sx, sz) + 0.12, sz);
      step.rotation.y = (random() - 0.5) * 0.4;
      scene3.add(step);
    }
    dressingDisposables.push(() => {
      chamberGeo.dispose();
      lipGeo.dispose();
      stepGeo.dispose();
      caveMat.dispose();
    });
  }

  /* ------------------------------------------------------------------ */
  /* Life in the scene: mounts and camp props, never a person.          */
  /*                                                                    */
  /* The approved art direction is non-figurative: no human silhouette,  */
  /* no portrait, no named person, never the Prophet ﷺ and never a       */
  /* companion. Horses and camels are riderless scenery; the sacred      */
  /* focus of every station stays empty.                                */
  /* ------------------------------------------------------------------ */

  const earthMat = new THREE.MeshStandardMaterial({ color: 0x6b543c, roughness: 1 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: config.sun,
    emissive: config.sun,
    emissiveIntensity: 0.55,
    roughness: 1,
  });

  const lampPostGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.9, 5);
  const lampGlassGeo = new THREE.SphereGeometry(0.17, 7, 7);
  const cairnGeo = new THREE.DodecahedronGeometry(0.3, 0);
  const bundleGeo = new THREE.BoxGeometry(0.78, 0.42, 0.54);
  const palmTrunkGeo = new THREE.CylinderGeometry(0.1, 0.16, 2.5, 6);
  // Fronds pivot at the crown, so tilting them fans outward instead of
  // spinning a cone around its own midpoint (which read as a propeller).
  const palmFrondGeo = new THREE.ConeGeometry(0.13, 1.5, 4);
  palmFrondGeo.translate(0, 0.75, 0);
  const palmCoreGeo = new THREE.SphereGeometry(0.17, 6, 5);
  const palmMat = new THREE.MeshStandardMaterial({ color: 0x2f4a2a, roughness: 1 });

  // A diorama where every horse is the same brown and every camel the same
  // tan reads as duplicated props. Coats are drawn from small shared
  // palettes, so the herd varies without a material per animal.
  const horseCoats = [0x5d4a38, 0x7a4a2a, 0x3a312b, 0x8a7a64, 0x6b4a2f].map(
    (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9 }),
  );
  const camelCoats = [0x9a805c, 0x8b6f4e, 0xb09a72, 0x7d6448].map(
    (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.94 }),
  );
  const mountDarkMat = new THREE.MeshStandardMaterial({ color: 0x3a2d21, roughness: 0.95 });
  const mountBlanketMat = new THREE.MeshStandardMaterial({ color: 0x7c4a3a, roughness: 0.97 });
  // Barrel torso along +z; low-poly but rounded, never a crate.
  const mountTorsoGeo = new THREE.CylinderGeometry(0.27, 0.29, 1.5, 8);
  mountTorsoGeo.rotateX(Math.PI / 2);
  const mountNeckGeo = new THREE.CylinderGeometry(0.1, 0.22, 0.7, 6);
  const mountHeadGeo = new THREE.BoxGeometry(0.19, 0.24, 0.44);
  const mountMuzzleGeo = new THREE.BoxGeometry(0.13, 0.15, 0.16);
  const mountEarGeo = new THREE.ConeGeometry(0.045, 0.14, 4);
  const mountLegGeo = new THREE.CylinderGeometry(0.085, 0.07, 0.78, 5);
  const mountTailGeo = new THREE.ConeGeometry(0.09, 0.62, 5);
  const mountHumpGeo = new THREE.SphereGeometry(0.34, 8, 6);
  const mountManeGeo = new THREE.BoxGeometry(0.06, 0.42, 0.1);
  const mountBlanketGeo = new THREE.BoxGeometry(0.64, 0.07, 0.74);
  const mountRollGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.66, 6);

  /**
   * Horse or camel, low-poly and quiet — a mount, never a rider.
   * `sway: true` registers the group for the ambient idle sway (a held
   * breath: head, ears and tail drift a few degrees) — presence, not
   * locomotion; in reduced-motion the sway never runs at all.
   */
  const makeMount = (
    kind: "horse" | "camel",
    x: number,
    z: number,
    facing: number,
    opts: { sway?: boolean } = {},
  ) => {
    if (!clearOfStations(x, z)) return;
    const group = new THREE.Group();
    const camel = kind === "camel";
    const palette = camel ? camelCoats : horseCoats;
    const coatIndex = Math.abs(Math.round(x * 13 + z * 7 + (camel ? 3 : 0))) % palette.length;
    const mountMat = palette[coatIndex];
    const legHeight = camel ? 1.14 : 0.82;
    const bodyY = legHeight + 0.28;
    const neckLength = camel ? 1.0 : 0.62;
    // Measured from vertical: the camel neck is long and shallow, the horse
    // neck rises at a steeper angle.
    const neckTilt = camel ? Math.PI * 0.11 : Math.PI * 0.21;
    const neckBase = new THREE.Vector3(0, bodyY + 0.18, camel ? 0.66 : 0.62);

    const body = new THREE.Mesh(mountTorsoGeo, mountMat);
    body.position.set(0, bodyY, 0);
    if (camel) body.scale.set(1.04, 1.08, 1.1);
    body.castShadow = context.shadowsEnabled;
    group.add(body);

    for (const lx of [-0.22, 0.22]) {
      for (const lz of [-0.56, 0.56]) {
        const leg = new THREE.Mesh(mountLegGeo, mountDarkMat);
        leg.scale.y = legHeight / 0.78;
        leg.position.set(lx, legHeight / 2, lz);
        leg.castShadow = context.shadowsEnabled;
        group.add(leg);
      }
    }

    // Neck and head share one axis so the animal stays coherent from any angle.
    const neckDir = new THREE.Vector3(0, Math.cos(neckTilt), Math.sin(neckTilt));
    const neck = new THREE.Mesh(mountNeckGeo, mountMat);
    neck.position.copy(neckBase).addScaledVector(neckDir, neckLength * 0.5);
    neck.rotation.x = -neckTilt;
    neck.scale.y = neckLength / 0.7;
    neck.castShadow = context.shadowsEnabled;
    group.add(neck);

    const headAnchor = neckBase.clone().addScaledVector(neckDir, neckLength + 0.08);
    // Head and ears share one pivot so the muzzle always follows the neck.
    const headGroup = new THREE.Group();
    headGroup.position.copy(headAnchor);
    headGroup.rotation.x = camel ? 0.68 : 0.44;
    const head = new THREE.Mesh(mountHeadGeo, mountMat);
    head.castShadow = context.shadowsEnabled;
    const muzzle = new THREE.Mesh(mountMuzzleGeo, mountDarkMat);
    muzzle.position.set(0, -0.05, 0.23);
    headGroup.add(head, muzzle);
    for (const ex of [-0.07, 0.07]) {
      const ear = new THREE.Mesh(mountEarGeo, mountDarkMat);
      ear.position.set(ex, 0.15, -0.13);
      ear.rotation.x = -0.22;
      headGroup.add(ear);
    }
    group.add(headGroup);

    const tail = new THREE.Mesh(mountTailGeo, mountDarkMat);
    tail.position.set(0, bodyY - 0.14, -0.8);
    tail.rotation.x = Math.PI * 0.88;
    group.add(tail);

    if (camel) {
      const hump = new THREE.Mesh(mountHumpGeo, mountMat);
      hump.position.set(0, bodyY + 0.38, -0.12);
      hump.scale.set(1, 1.1, 1.34);
      hump.castShadow = context.shadowsEnabled;
      group.add(hump);
    } else {
      const mane = new THREE.Mesh(mountManeGeo, mountDarkMat);
      mane.position
        .copy(neckBase)
        .addScaledVector(neckDir, neckLength * 0.55)
        .add(new THREE.Vector3(0, 0.02, 0.08));
      mane.rotation.x = -neckTilt;
      group.add(mane);
    }

    // Tack: a folded blanket over the horse's back, a rolled load over the
    // camel's hump. Neutral cloth, no rider and no markings.
    if (camel) {
      const roll = new THREE.Mesh(mountRollGeo, mountBlanketMat);
      roll.rotation.z = Math.PI / 2;
      roll.position.set(0, bodyY + 0.76, -0.12);
      roll.castShadow = context.shadowsEnabled;
      group.add(roll);
    } else {
      const blanket = new THREE.Mesh(mountBlanketGeo, mountBlanketMat);
      blanket.position.set(0, bodyY + 0.29, -0.02);
      blanket.castShadow = context.shadowsEnabled;
      group.add(blanket);
    }

    group.position.set(x, height(x, z), z);
    group.rotation.y = facing;
    scene3.add(group);
    if (opts.sway) {
      swayMounts.push({
        head: headGroup,
        tail,
        headBase: headGroup.rotation.x,
        tailBase: tail.rotation.x,
        phase: ((Math.abs(x * 13 + z * 7) % 628) / 100) * Math.PI,
        speed: 0.35 + (((x * 7 + z * 13) % 17 + 17) % 17) / 17 * 0.3,
        ax: 0.06 + (((x * 3 + z * 11) % 7 + 7) % 7) / 7 * 0.04,
        ay: 0.05,
      });
    }
    return group;
  };

  const lampSites: Array<[number, number]> = [];
  const cairnSites: Array<[number, number]> = [];
  const bundleSites: Array<[number, number]> = [];
  const palmSites: Array<[number, number]> = [];

  if (config.kind === "trench" && config.eventId === "khandaq") {
    // Trench-side camp: lamps along the lip, supplies behind, and riderless
    // mounts at the rim. No person stands in the scene.
    lampSites.push([6, 8], [-7, 6], [2, 12]);
    bundleSites.push([10, 4], [11, 3.2], [-5, -7]);
    // A tethered horse to the right keeps the near lip from reading empty.
    makeMount("horse", 3.5, 6.2, Math.PI * 0.62);
    // Across the cut: mounts far enough to stay silhouettes.
    makeMount("camel", 7.0, -4.0, 2.2);
    makeMount("horse", -7.2, -7.0, 0.9);
  }
  if (config.kind === "oasis-forts" && config.eventId === "khaybar") {
    // Oasis groves, irrigation edges, and a small riderless caravan resting
    // in the open sand of the opening view.
    palmSites.push([4, 10], [-6, 4], [10, -6], [-9, -4], [6, 12]);
    lampSites.push([2, 6], [-4, -2]);
    makeMount("camel", 7.6, -5.2, 2.2);
    makeMount("camel", 3.4, 12.6, 2.5);
    makeMount("horse", -4.6, 12.2, -2.4);
  }
  if (config.kind === "arid-plain" && config.eventId === "hijra-start") {
    // A road with waymarks, lamps and a caravan resting far from the camp.
    cairnSites.push([-8, 14], [-4, 9], [0, 5], [4, 1], [8, -3]);
    lampSites.push([2, 8], [-12, 2]);
    makeMount("camel", -9.2, 16.0, 0.5);
    makeMount("camel", -10.4, 17.4, 0.56);
    makeMount("horse", 9.2, -6.2, 2.6);
  }
  if (config.kind === "arid-plain" && config.eventId === "tabuk") {
    cairnSites.push([-8, 12], [-3, 7], [3, 3], [9, -1]);
    lampSites.push([2, 8], [-9, 2]);
    makeMount("horse", 3.4, 9.4, 0.2);
    makeMount("camel", -8.6, 1.6, 1.4);
  }
  if (config.kind === "settlement" && config.eventId === "arrival-madinah") {
    palmSites.push([-6, 14], [8, 2], [-10, 4]);
    lampSites.push([2, 8], [-4, -6], [8, -4]);
    makeMount("camel", 9.4, 1.2, -0.9);
  }

  // Every other observatory scene with open ground gets its own animals, so
  // horses and camels are part of the whole platform, not only the battle
  // dioramas that already carried a caravan. Positions sit clear of the
  // authored dwellings, cairns and station nodes; the mounts stay riderless.
  const extraMountSites: Record<string, Array<["horse" | "camel", number, number, number]>> = {
    uhud: [["horse", -6, 12, 1.1], ["camel", 9, 10, 2.4], ["horse", 16, 3, -1.2]],
    hunayn: [["horse", 7, 10, 1.3], ["camel", -7, 12, 2.2], ["horse", -8, 4, 0.6]],
    birth: [["camel", 3, 7, 2.3], ["horse", -4, 10, 0.7]],
    "arrival-quba": [["camel", 3, 7, 2.3], ["horse", -4, 10, 0.7]],
    "mecca-conquest": [["camel", 3, 8, 2.2], ["horse", -5, 10, 0.8]],
    "farewell-hajj": [["camel", 7, 9, 2.4], ["horse", -8, 8, 0.9], ["horse", 0, -8, -0.5]],
    "final-illness": [["camel", 2, 8, 2.2], ["horse", -4, 10, 0.8]],
    "secret-dawah": [["camel", 0.5, 12, 2.1]],
  };
  for (const [kind, x, z, facing] of extraMountSites[config.eventId] ?? []) {
    makeMount(kind, x, z, facing, { sway: true });
  }

  /* ================================================================== */
  /* Living battle worlds — the standing armies                          */
  /*                                                                     */
  /* One shared army language for every ghazwah terrain: two host camps, */
  /* each with dense ranks of riderless mounts (horses + camels) facing  */
  /* each other across open ground, supply baggage trains, rock lines,   */
  /* camp fires and large encampments of tents and mud houses on the     */
  /* flanks — a held breath of two worlds facing one another.            */
  /*                                                                     */
  /* Honesty: no riders, no warriors, no combat, no blood, no banners    */
  /* with text. Mounts are scenery; the only living motion is ambient    */
  /* idle sway (head/tail), torch flame, smoke and dust — frozen         */
  /* entirely under reduced motion. Nothing claims a documented army     */
  /* placement: it reads as *the kind of place* the sources describe,    */
  /* exactly like the terrain itself.                                    */
  /* ================================================================== */

  interface BattleSide {
    /** Centre of this host's camp. */
    cx: number;
    cz: number;
    /** Rank rows and mounts per rank. */
    rows: number;
    perRow: number;
    /** Row spacing along the facing axis, mount spacing along the rank. */
    rowGap: number;
    mountGap: number;
    /** The other side's centre, used for facing/aiming. */
    other: [number, number];
  }

  interface BattleConfig {
    left: BattleSide;
    right: BattleSide;
    /** Encampment tents per flank. */
    tentsPerSide: number;
    /** Mud houses per flank. */
    housesPerSide: number;
    /** Baggage camels per side behind the ranks. */
    baggagePerSide: number;
    /** Rock line between the hosts: [x, z, scale][] */
    rocks: Array<[number, number, number]>;
    /** Camp fires: [x, z][] */
    fires: [number, number][];
  }

  const BATTLE_CONFIGS: Record<string, BattleConfig> = {
    badr: {
      left: { cx: -11, cz: 0, rows: 4, perRow: 7, rowGap: 2.5, mountGap: 2.1, other: [11, 0] },
      right: { cx: 11, cz: 0, rows: 4, perRow: 7, rowGap: 2.5, mountGap: 2.1, other: [-11, 0] },
      tentsPerSide: 9,
      housesPerSide: 4,
      baggagePerSide: 3,
      rocks: [[0, -10, 1.3], [-2, -3, 1.0], [1.5, 3, 1.4], [-1, 10, 0.9], [3, -6, 0.8], [-3, 6, 0.85]],
      fires: [[-13.5, -9], [13.5, -9], [-13.5, 9], [13.5, 9]],
    },
    uhud: {
      left: { cx: -9, cz: 17, rows: 3, perRow: 6, rowGap: 2.5, mountGap: 2.1, other: [2, 4] },
      right: { cx: 2, cz: 4, rows: 3, perRow: 5, rowGap: 2.5, mountGap: 2.1, other: [-9, 17] },
      tentsPerSide: 6,
      housesPerSide: 2,
      baggagePerSide: 2,
      rocks: [[-4, 11, 1.2], [5, 9, 0.9], [-7, 22, 1.0]],
      fires: [[-12, 24], [7, 7]],
    },
    khandaq: {
      left: { cx: 0, cz: 16, rows: 3, perRow: 6, rowGap: 2.6, mountGap: 2.2, other: [0, -10] },
      right: { cx: 0, cz: -14, rows: 3, perRow: 6, rowGap: 2.6, mountGap: 2.2, other: [0, 10] },
      tentsPerSide: 8,
      housesPerSide: 3,
      baggagePerSide: 3,
      rocks: [[8, 13, 1.1], [-8, 13, 0.9]],
      fires: [[-14, 13], [14, 13], [-14, -13], [14, -13]],
    },
    hunayn: {
      left: { cx: -8, cz: 14, rows: 3, perRow: 6, rowGap: 2.5, mountGap: 2.1, other: [6, -4] },
      right: { cx: 6, cz: -4, rows: 3, perRow: 5, rowGap: 2.5, mountGap: 2.1, other: [-8, 14] },
      tentsPerSide: 6,
      housesPerSide: 2,
      baggagePerSide: 2,
      rocks: [[-2, 6, 1.2], [4, 10, 0.9], [-4, -8, 1.0]],
      fires: [[-11, 20], [9, -9]],
    },
    "mecca-conquest": {
      left: { cx: 0, cz: 20, rows: 4, perRow: 8, rowGap: 2.5, mountGap: 2.1, other: [0, -4] },
      right: { cx: -16, cz: -6, rows: 3, perRow: 5, rowGap: 2.5, mountGap: 2.1, other: [0, 8] },
      tentsPerSide: 10,
      housesPerSide: 2,
      baggagePerSide: 4,
      rocks: [[12, 10, 1.0], [-8, 12, 0.8]],
      fires: [[12, 24], [-22, 2], [20, -4]],
    },
    tabuk: {
      left: { cx: -10, cz: -4, rows: 4, perRow: 7, rowGap: 2.6, mountGap: 2.2, other: [14, 2] },
      right: { cx: 14, cz: 2, rows: 3, perRow: 6, rowGap: 2.6, mountGap: 2.2, other: [-10, -4] },
      tentsPerSide: 10,
      housesPerSide: 2,
      baggagePerSide: 4,
      rocks: [[2, -2, 1.1], [10, -8, 0.9], [-4, 6, 1.0]],
      fires: [[-15, -10], [19, -6], [-15, 4], [19, 8]],
    },
  };

  const battle = BATTLE_CONFIGS[config.eventId];
  if (battle) {
    const isLow = context.graphicsTier === "low";
    const scale = isLow ? 0.7 : 1;
    const armyRand = mulberry(config.seed + 9091);

    /* ---- Shared army geometry (unit 1.0, merged where possible) ---- */

    const torsoGeo = new THREE.CylinderGeometry(0.3, 0.32, 1.7, 7);
    torsoGeo.rotateX(Math.PI / 2);
    const neckGeo = new THREE.CylinderGeometry(0.11, 0.24, 0.8, 5);
    const headGeo = new THREE.BoxGeometry(0.2, 0.26, 0.48);
    const earGeo = new THREE.ConeGeometry(0.05, 0.15, 4);
    const legGeo = new THREE.CylinderGeometry(0.09, 0.075, 0.85, 4);
    const tailGeo = new THREE.ConeGeometry(0.1, 0.7, 4);
    const humpGeo = new THREE.SphereGeometry(0.36, 7, 5);
    const maneGeo = new THREE.BoxGeometry(0.07, 0.45, 0.11);
    const blanketGeo = new THREE.BoxGeometry(0.7, 0.08, 0.82);
    const rollGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.72, 5);
    const saddleGeo = new THREE.BoxGeometry(0.36, 0.18, 0.6);

    const coatMat = new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: 0.92 });
    const blanketMat = new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: 0.96 });

    const buildMountGeometry = (camel: boolean) => {
      const parts: THREE.BufferGeometry[] = [];
      // Compose T·R per part: rotate about the part's own centre, then move
      // it into place (translate-then-rotate would orbit the whole part).
      const add = (geo: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0) => {
        const m = new THREE.Matrix4().makeTranslation(x, y, z);
        if (rx) m.multiply(new THREE.Matrix4().makeRotationX(rx));
        geo.applyMatrix4(m);
        parts.push(geo);
      };
      const bodyY = camel ? 1.5 : 1.1;
      add(torsoGeo.clone().scale(camel ? 1.05 : 0.95, camel ? 1.1 : 0.95, camel ? 1.15 : 0.95), 0, bodyY, 0);
      add(neckGeo.clone().scale(1, camel ? 1.5 : 1, 1), 0, bodyY + 0.45, 0.85, 0.55);
      add(headGeo.clone(), 0, bodyY + 0.75, 1.05, camel ? 0.3 : 0.25);
      add(earGeo.clone(), 0.08, bodyY + 0.98, 0.92, -0.2);
      add(earGeo.clone(), -0.08, bodyY + 0.98, 0.92, -0.2);
      const legScaleY = camel ? 1.4 : 1;
      const legLegH = camel ? 0.56 : 0.42;
      add(legGeo.clone().scale(1, legScaleY, 1), -0.25, legLegH, 0.65);
      add(legGeo.clone().scale(1, legScaleY, 1), 0.25, legLegH, 0.65);
      add(legGeo.clone().scale(1, legScaleY, 1), -0.25, legLegH, -0.65);
      add(legGeo.clone().scale(1, legScaleY, 1), 0.25, legLegH, -0.65);
      add(tailGeo.clone(), 0, bodyY - 0.1, -0.95, 2.6);
      if (camel) {
        add(humpGeo.clone().scale(1, 1.15, 1.35), 0, bodyY + 0.55, -0.15);
        const roll = rollGeo.clone();
        roll.rotateZ(Math.PI / 2);
        add(roll, 0, bodyY + 1.0, -0.15);
      } else {
        add(maneGeo.clone(), 0, bodyY + 0.5, 1.0, -0.35);
        add(saddleGeo.clone(), 0, bodyY + 0.32, -0.05);
        add(blanketGeo.clone(), 0, bodyY + 0.42, -0.05);
      }
      const merged = mergeGeometries(parts)!;
      parts.forEach((g) => g.dispose());
      return merged;
    };

    const horseGeo = buildMountGeometry(false);
    const camelGeo = buildMountGeometry(true);

    const maxHorses = 300;
    const maxCamels = 240;
    const horseMesh = new THREE.InstancedMesh(horseGeo, coatMat, maxHorses);
    const camelMesh = new THREE.InstancedMesh(camelGeo, coatMat, maxCamels);
    horseMesh.count = 0;
    camelMesh.count = 0;
    horseMesh.castShadow = context.shadowsEnabled;
    camelMesh.castShadow = context.shadowsEnabled;
    const iMatrix = new THREE.Matrix4();
    const iQuat = new THREE.Quaternion();
    const iEuler = new THREE.Euler();
    const iScale = new THREE.Vector3();
    const iPos = new THREE.Vector3();

    const placeMount = (kind: "horse" | "camel", x: number, z: number, facing: number) => {
      if (!clearOfStations(x, z)) return;
      const mesh = kind === "horse" ? horseMesh : camelMesh;
      if (mesh.count >= mesh.instanceMatrix.count) return;
      iEuler.set(0, facing, 0);
      iQuat.setFromEuler(iEuler);
      iPos.set(x, height(x, z) - 0.05, z);
      iScale.setScalar(0.92 + armyRand() * 0.16);
      iMatrix.compose(iPos, iQuat, iScale);
      mesh.setMatrixAt(mesh.count, iMatrix);
      mesh.count += 1;
    };

    /* Camp dressing geometry + materials. */
    const tentGeo = new THREE.ConeGeometry(1.1, 2.3, 4);
    const tentMat = new THREE.MeshStandardMaterial({ color: 0x7c5a3a, roughness: 0.97 });
    const hutBodyGeo = new THREE.BoxGeometry(2.2, 1.7, 2.0);
    const hutMat = new THREE.MeshStandardMaterial({ color: 0x9a7d5c, roughness: 0.98 });
    const hutRoofGeo = new THREE.BoxGeometry(2.5, 0.3, 2.3);
    const hutRoofMat = new THREE.MeshStandardMaterial({ color: 0x6b5138, roughness: 0.96 });
    const crateGeo = new THREE.BoxGeometry(1.0, 0.8, 1.0);
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x6b5a42, roughness: 1 });
    const campPoleGeo = new THREE.CylinderGeometry(0.07, 0.09, 1.6, 5);
    const stoneMat = new THREE.MeshStandardMaterial({ color: rockC.clone().multiplyScalar(1.05), roughness: 1 });
    const fireCoreGeo = new THREE.SphereGeometry(0.34, 8, 6);
    const flameGeo = new THREE.ConeGeometry(0.26, 0.8, 5);
    const flameMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(config.sun).lerp(new THREE.Color("#ff7a2a"), 0.35),
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const fireMat = new THREE.MeshStandardMaterial({
      color: config.sun,
      emissive: config.sun,
      emissiveIntensity: 1.6,
      roughness: 1,
    });
    const smokeGeo = new THREE.SphereGeometry(0.3, 6, 5);
    const smokeMat = new THREE.MeshBasicMaterial({
      color: 0x8a8a8a,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });

    const tents = new THREE.InstancedMesh(tentGeo, tentMat, battle.tentsPerSide * 2 + 8);
    tents.count = 0;
    tents.castShadow = context.shadowsEnabled;
    const huts = new THREE.InstancedMesh(hutBodyGeo, hutMat, battle.housesPerSide * 2 + 4);
    huts.count = 0;
    huts.castShadow = context.shadowsEnabled;
    const roofs = new THREE.InstancedMesh(hutRoofGeo, hutRoofMat, battle.housesPerSide * 2 + 4);
    roofs.count = 0;
    const crates = new THREE.InstancedMesh(crateGeo, crateMat, 32);
    crates.count = 0;
    const campPoles = new THREE.InstancedMesh(campPoleGeo, earthMat, 32);
    campPoles.count = 0;
    scene3.add(horseMesh, camelMesh, tents, huts, roofs, crates, campPoles);

    const placeTent = (x: number, z: number, s = 1) => {
      if (!clearOfStations(x, z)) return;
      if (tents.count >= tents.instanceMatrix.count) return;
      iEuler.set(0, (Math.floor(armyRand() * 8) * Math.PI) / 4, 0);
      iQuat.setFromEuler(iEuler);
      iPos.set(x, height(x, z) + 0.04, z);
      iScale.set(s, s * (0.9 + armyRand() * 0.25), s);
      iMatrix.compose(iPos, iQuat, iScale);
      tents.setMatrixAt(tents.count, iMatrix);
      tents.count += 1;
    };
    const placeHut = (x: number, z: number, s = 1) => {
      if (!clearOfStations(x, z)) return;
      if (huts.count >= huts.instanceMatrix.count) return;
      iEuler.set(0, (Math.floor(armyRand() * 4) * Math.PI) / 2, 0);
      iQuat.setFromEuler(iEuler);
      iPos.set(x, height(x, z) + 0.85 * s, z);
      iScale.setScalar(s);
      iMatrix.compose(iPos, iQuat, iScale);
      huts.setMatrixAt(huts.count, iMatrix);
      huts.count += 1;
      if (roofs.count < roofs.instanceMatrix.count) {
        iPos.set(x, height(x, z) + 1.85 * s, z);
        iMatrix.compose(iPos, iQuat, iScale);
        roofs.setMatrixAt(roofs.count, iMatrix);
        roofs.count += 1;
      }
    };
    const placeCrate = (x: number, z: number, s = 1) => {
      if (!clearOfStations(x, z)) return;
      if (crates.count >= crates.instanceMatrix.count) return;
      iEuler.set(0, armyRand() * Math.PI, 0);
      iQuat.setFromEuler(iEuler);
      iPos.set(x, height(x, z) + 0.4 * s, z);
      iScale.setScalar(s);
      iMatrix.compose(iPos, iQuat, iScale);
      crates.setMatrixAt(crates.count, iMatrix);
      crates.count += 1;
    };
    const placePole = (x: number, z: number) => {
      if (!clearOfStations(x, z)) return;
      if (campPoles.count >= campPoles.instanceMatrix.count) return;
      iEuler.set(0, 0, 0);
      iQuat.setFromEuler(iEuler);
      iPos.set(x, height(x, z) + 0.8, z);
      iScale.setScalar(1);
      iMatrix.compose(iPos, iQuat, iScale);
      campPoles.setMatrixAt(campPoles.count, iMatrix);
      campPoles.count += 1;
    };

    /* ---- Build both hosts ---- */
    for (const side of [battle.left, battle.right]) {
      const [ox, oz] = side.other;
      const base = Math.atan2(ox - side.cx, oz - side.cz);
      const rightX = Math.cos(base);
      const rightZ = -Math.sin(base);
      const rows = Math.max(1, Math.round(side.rows * scale));
      for (let r = 0; r < rows; r += 1) {
        const along = (r - (rows - 1) / 2) * side.rowGap;
        for (let m = 0; m < side.perRow; m += 1) {
          const across = (m - (side.perRow - 1) / 2) * side.mountGap;
          const x = side.cx - Math.sin(base) * along + rightX * across + (armyRand() - 0.5) * 0.5;
          const z = side.cz - Math.cos(base) * along + rightZ * across + (armyRand() - 0.5) * 0.5;
          const kind = r === 0 ? (m % 2 === 0 ? "horse" : "camel") : (m + r) % 3 === 0 ? "camel" : "horse";
          placeMount(kind, x, z, base + (armyRand() - 0.5) * 0.3);
        }
      }
      // Baggage train behind the ranks: loaded camels + supply crates.
      const behindX = side.cx + Math.sin(base) * (rows * side.rowGap + 4);
      const behindZ = side.cz + Math.cos(base) * (rows * side.rowGap + 4);
      const baggage = Math.max(1, Math.round(battle.baggagePerSide * scale));
      for (let b = 0; b < baggage; b += 1) {
        const x = behindX + rightX * (b - (baggage - 1) / 2) * 1.8;
        const z = behindZ + rightZ * (b - (baggage - 1) / 2) * 1.8;
        placeMount("camel", x, z, base + (armyRand() - 0.5) * 0.5);
        if (b % 2 === 0) placeCrate(x + rightX * 1.1, z + rightZ * 1.1);
      }
      // Large encampment on the flank: dense tent rows + mud houses,
      // market poles — a lived-in world, generic, never documented.
      const campDir = rightX * Math.sin(base) + rightZ * -Math.cos(base) >= 0 ? 1 : -1;
      for (let t = 0; t < battle.tentsPerSide; t += 1) {
        const row = Math.floor(t / 3);
        const col = t % 3;
        const x = side.cx + rightX * campDir * (10 + row * 3) + Math.sin(base) * (col - 1) * 3;
        const z = side.cz + rightZ * campDir * (10 + row * 3) + -Math.cos(base) * (col - 1) * 3;
        placeTent(x, z, 0.9 + armyRand() * 0.4);
      }
      for (let hIdx = 0; hIdx < battle.housesPerSide; hIdx += 1) {
        const x = side.cx + rightX * campDir * (16 + hIdx * 3.4) + (armyRand() - 0.5) * 3;
        const z = side.cz + rightZ * campDir * (16 + hIdx * 3.4) + (armyRand() - 0.5) * 3;
        placeHut(x, z, 0.85 + armyRand() * 0.4);
        if (hIdx % 2 === 1) placeCrate(x + 1.8, z + 1.2, 0.8);
      }
      for (let pIdx = 0; pIdx < 3; pIdx += 1) {
        const x = side.cx + rightX * campDir * (12 + pIdx * 2.2) - Math.sin(base) * 4.5;
        const z = side.cz + rightZ * campDir * (12 + pIdx * 2.2) + Math.cos(base) * 4.5;
        placePole(x, z);
      }
    }

    /* Front watch: individual mounts (not instances) hold the open ground
       in front of each host's ranks. These are the nearest living things to
       the observer — heads, ears and tails drift in a slow idle sway, a
       held breath of two armies facing one another. */
    for (let sideIndex = 0; sideIndex < 2; sideIndex += 1) {
      const side = sideIndex === 0 ? battle.left : battle.right;
      const [ox, oz] = side.other;
      const base = Math.atan2(ox - side.cx, oz - side.cz);
      const perpX = Math.cos(base);
      const perpZ = -Math.sin(base);
      const aheadX = -Math.sin(base);
      const aheadZ = -Math.cos(base);
      for (let wIdx = 0; wIdx < 2; wIdx += 1) {
        const wx = side.cx + aheadX * 5.5 + perpX * (wIdx === 0 ? -3.2 : 3.2);
        const wz = side.cz + aheadZ * 5.5 + perpZ * (wIdx === 0 ? -3.2 : 3.2);
        const kind = (wIdx + sideIndex) % 2 === 0 ? "horse" : "camel";
        makeMount(kind, wx, wz, base + (wIdx === 0 ? 0.15 : -0.15), { sway: true });
      }
    }

    /* Rock line between the hosts. */
    for (const [rx, rz, rs] of battle.rocks) {
      if (!clearOfStations(rx, rz)) continue;
      const rock = new THREE.Mesh(cairnGeo, stoneMat);
      rock.position.set(rx, height(rx, rz) + 0.3, rz);
      rock.scale.set(rs, rs * 0.7, rs);
      rock.rotation.y = armyRand() * Math.PI;
      rock.castShadow = context.shadowsEnabled;
      scene3.add(rock);
      // Companion boulder so no gap reads empty.
      const boulder = new THREE.Mesh(cairnGeo, stoneMat);
      boulder.position.set(rx + 1.6, height(rx + 1.6, rz) + 0.2, rz + 0.8);
      boulder.scale.setScalar(rs * 0.55);
      boulder.castShadow = context.shadowsEnabled;
      scene3.add(boulder);
    }

    /* Camp fires: ember core + flame + rising smoke puffs. */
    for (const [fx, fz] of battle.fires) {
      if (!clearOfStations(fx, fz)) continue;
      const fy = height(fx, fz);
      // Ring of stones.
      for (let sIdx = 0; sIdx < 6; sIdx += 1) {
        const angle = (sIdx / 6) * Math.PI * 2;
        const stone = new THREE.Mesh(cairnGeo, stoneMat);
        stone.position.set(fx + Math.cos(angle) * 0.55, fy + 0.1, fz + Math.sin(angle) * 0.55);
        stone.scale.setScalar(0.32);
        stone.castShadow = context.shadowsEnabled;
        scene3.add(stone);
      }
      const ember = new THREE.Mesh(fireCoreGeo, fireMat);
      ember.position.set(fx, fy + 0.18, fz);
      scene3.add(ember);
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(fx, fy + 0.62, fz);
      scene3.add(flame);
      flames.push({
        mesh: flame,
        phase: fx * 0.7 + fz * 0.3,
        sx: 0.8 + ((Math.abs(fx) % 3) + 1) * 0.08,
        sy: 0.9 + ((Math.abs(fz) % 3) + 1) * 0.08,
        sz: 0.8 + ((Math.abs(fx) % 2) + 1) * 0.08,
      });
      if (!isLow) {
        for (let pIdx = 0; pIdx < 3; pIdx += 1) {
          const puff = new THREE.Mesh(smokeGeo, smokeMat);
          const px = fx + (armyRand() - 0.5) * 0.4;
          const py = fy + 1.1 + pIdx * 0.9;
          const pz = fz + (armyRand() - 0.5) * 0.4;
          puff.position.set(px, py, pz);
          puff.scale.setScalar(0.5 + pIdx * 0.35);
          scene3.add(puff);
          smokePuffs.push({ mesh: puff, phase: pIdx * 1.7 + fx * 0.5, speed: 0.22 + armyRand() * 0.12, x: px, y: py - 0.9, z: pz });
        }
      }
    }

    horseMesh.instanceMatrix.needsUpdate = true;
    camelMesh.instanceMatrix.needsUpdate = true;
    tents.instanceMatrix.needsUpdate = true;
    huts.instanceMatrix.needsUpdate = true;
    roofs.instanceMatrix.needsUpdate = true;
    crates.instanceMatrix.needsUpdate = true;
    campPoles.instanceMatrix.needsUpdate = true;

    dressingDisposables.push(() => {
      horseMesh.dispose();
      camelMesh.dispose();
      tents.dispose();
      huts.dispose();
      roofs.dispose();
      crates.dispose();
      campPoles.dispose();
      horseGeo.dispose();
      camelGeo.dispose();
      coatMat.dispose();
      blanketMat.dispose();
      tentGeo.dispose();
      tentMat.dispose();
      hutBodyGeo.dispose();
      hutMat.dispose();
      hutRoofGeo.dispose();
      hutRoofMat.dispose();
      crateGeo.dispose();
      crateMat.dispose();
      campPoleGeo.dispose();
      stoneMat.dispose();
      fireCoreGeo.dispose();
      flameGeo.dispose();
      flameMat.dispose();
      fireMat.dispose();
      smokeGeo.dispose();
      smokeMat.dispose();
    });
  }

  for (const [lx, lz] of lampSites) {
    const ly = height(lx, lz);
    const post = new THREE.Mesh(lampPostGeo, earthMat);
    post.position.set(lx, ly + 0.45, lz);
    post.castShadow = context.shadowsEnabled;
    const glass = new THREE.Mesh(lampGlassGeo, lampMat);
    glass.position.set(lx, ly + 1.0, lz);
    scene3.add(post, glass);
  }

  for (const [cx, cz] of cairnSites) {
    const cy = height(cx, cz);
    for (let i = 0; i < 3; i += 1) {
      const stone = new THREE.Mesh(cairnGeo, earthMat);
      stone.scale.setScalar(1 - i * 0.22);
      stone.position.set(cx + (i - 1) * 0.12, cy + 0.18 + i * 0.3, cz);
      stone.castShadow = context.shadowsEnabled;
      scene3.add(stone);
    }
  }

  for (const [bx, bz] of bundleSites) {
    const bundle = new THREE.Mesh(bundleGeo, earthMat);
    bundle.position.set(bx, height(bx, bz) + 0.21, bz);
    bundle.rotation.y = bx * 0.3;
    bundle.castShadow = context.shadowsEnabled;
    scene3.add(bundle);
  }

  for (const [px, pz] of palmSites) {
    const py = height(px, pz);
    const trunk = new THREE.Mesh(palmTrunkGeo, earthMat);
    trunk.position.set(px, py + 1.25, pz);
    trunk.castShadow = context.shadowsEnabled;
    scene3.add(trunk);

    // Crown: a drooping fan of fronds, so the grove reads as date palms
    // instead of a row of cones.
    const crownY = py + 2.52;
    const core = new THREE.Mesh(palmCoreGeo, palmMat);
    core.position.set(px, crownY, pz);
    scene3.add(core);
    const fronds = 7;
    for (let f = 0; f < fronds; f += 1) {
      const frond = new THREE.Mesh(palmFrondGeo, palmMat);
      const angle = (f / fronds) * Math.PI * 2 + px * 0.3;
      // Vary droop and length so the crown breaks out of a plain cone.
      const droop = Math.PI * (0.55 + (f % 3) * 0.055);
      frond.position.set(px, crownY, pz);
      frond.rotation.order = "YXZ";
      frond.rotation.y = -angle;
      frond.rotation.z = droop;
      frond.scale.set(1, 0.85 + (f % 2) * 0.3, 1);
      frond.castShadow = context.shadowsEnabled;
      scene3.add(frond);
    }
  }

  dressingDisposables.push(() => {
    earthMat.dispose();
    lampMat.dispose();
    palmMat.dispose();
    horseCoats.forEach((material) => material.dispose());
    camelCoats.forEach((material) => material.dispose());
    mountDarkMat.dispose();
    mountBlanketMat.dispose();
    lampPostGeo.dispose();
    lampGlassGeo.dispose();
    cairnGeo.dispose();
    bundleGeo.dispose();
    palmTrunkGeo.dispose();
    palmFrondGeo.dispose();
    palmCoreGeo.dispose();
    mountTorsoGeo.dispose();
    mountNeckGeo.dispose();
    mountHeadGeo.dispose();
    mountMuzzleGeo.dispose();
    mountEarGeo.dispose();
    mountLegGeo.dispose();
    mountTailGeo.dispose();
    mountHumpGeo.dispose();
    mountManeGeo.dispose();
    mountBlanketGeo.dispose();
    mountRollGeo.dispose();
  });

  /* ------------------------------------------------------------------ */
  /* Ambient sound: procedural wind only, gated behind a user gesture so */
  /* nothing plays automatically. No hooves, no crowd, no battle noise.  */
  /* ------------------------------------------------------------------ */

  let audioCtx: AudioContext | null = null;
  let windGain: GainNode | null = null;
  let soundStarted = false;

  const startAmbientSound = () => {
    if (soundStarted || typeof window === "undefined") return;
    try {
      audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      if (audioCtx.state === "suspended") void audioCtx.resume();

      // Wind: low-passed noise + slow LFO for gust feeling.
      const windNoise = audioCtx.createBufferSource();
      const bufferSize = audioCtx.sampleRate * 2;
      const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i += 1) data[i] = Math.random() * 2 - 1;
      windNoise.buffer = buffer;
      windNoise.loop = true;

      const windFilter = audioCtx.createBiquadFilter();
      windFilter.type = "lowpass";
      windFilter.frequency.value = 400;
      windFilter.Q.value = 1;

      const windLFO = audioCtx.createOscillator();
      windLFO.frequency.value = 0.25;
      const windLFOGain = audioCtx.createGain();
      windLFOGain.gain.value = 150;
      windLFO.connect(windLFOGain);
      windLFOGain.connect(windFilter.frequency);
      windLFO.start();

      windGain = audioCtx.createGain();
      windGain.gain.value = config.kind === "arid-plain" || config.kind === "trench" ? 0.14 : 0.08;

      windNoise.connect(windFilter).connect(windGain).connect(audioCtx.destination);
      windNoise.start();

      soundStarted = true;
      context.signal.addEventListener("abort", stopAmbientSound, { once: true });
    } catch {
      // Audio is optional enhancement; scene remains fully usable without it.
    }
  };

  const stopAmbientSound = () => {
    soundStarted = false;
    if (!audioCtx) {
      windGain = null;
      return;
    }
    try {
      windGain?.gain.setTargetAtTime(0, audioCtx.currentTime, 0.3);
      setTimeout(() => {
        void audioCtx?.close();
      }, 400);
    } catch {
      // Ignore teardown errors.
    }
    audioCtx = null;
    windGain = null;
  };

  // Start on first user interaction (pointer down / key travel) — gesture-gated.
  const enableSoundOnce = () => {
    startAmbientSound();
    renderer.domElement.removeEventListener("pointerdown", enableSoundOnce);
    window.removeEventListener("keydown", enableSoundOnce);
  };
  renderer.domElement.addEventListener("pointerdown", enableSoundOnce, { once: true });
  window.addEventListener("keydown", enableSoundOnce, { once: true });

  context.registerDisposable(() => {
    for (const dispose of dressingDisposables) dispose();
  });
  context.registerDisposable(() => {
    stopAmbientSound();
    renderer.domElement.removeEventListener("pointerdown", enableSoundOnce);
    window.removeEventListener("keydown", enableSoundOnce);
  });

  /* ------------------------------------------------------------------ */
  /* Ambient visual life: dust motes, lantern glows, solar pulse.       */
  /* Pure geometry + materials — no faces, no persons, no depiction.    */
  /* ------------------------------------------------------------------ */

  /* Dust motes: slow-drifting specks that catch the low sun, keyed to
     scene palette so they read as part of the atmosphere, not noise.   */
  const moteCount = context.graphicsTier === "low" ? 180 : 340;
  const motePositions = new Float32Array(moteCount * 3);
  const moteOffsets = new Float32Array(moteCount);
  const moteSpeeds = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i += 1) {
    motePositions[i * 3] = (random() - 0.5) * 86;
    motePositions[i * 3 + 1] = 1.2 + random() * 10;
    motePositions[i * 3 + 2] = (random() - 0.5) * 86;
    moteOffsets[i] = random() * Math.PI * 2;
    moteSpeeds[i] = 0.06 + random() * 0.14;
  }
  const moteGeometry = new THREE.BufferGeometry();
  moteGeometry.setAttribute("position", new THREE.BufferAttribute(motePositions, 3));
  const moteMaterial = new THREE.PointsMaterial({
    map: glowTexture,
    color: new THREE.Color(config.sun).lerp(new THREE.Color(config.fog), 0.35),
    size: 2.4,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(moteGeometry, moteMaterial);
  motes.frustumCulled = false;
  scene3.add(motes);
  context.registerDisposable(() => {
    moteGeometry.dispose();
    moteMaterial.dispose();
  });

  /* Lantern glows: warm soft orbs hanging above camp markers where they
     exist, purely atmospheric — no functional light claim.             */
  const lanternSites: [number, number][] =
    config.eventId === "khandaq"
      ? [[9.5, 7], [11.5, 5]]
      : config.eventId === "khaybar"
      ? [[-6, 6], [8, -4]]
      : config.eventId === "hijra-start" || config.eventId === "tabuk"
      ? [[-6, -4], [2, 2], [6, -6]]
      : [];
  const lanternGeo = new THREE.SphereGeometry(0.15, 10, 10);
  const lanternMat = new THREE.MeshStandardMaterial({
    color: config.sun,
    emissive: config.sun,
    emissiveIntensity: 0.5,
    roughness: 1,
    transparent: true,
    opacity: 0.8,
  });
  const lanterns: THREE.Mesh[] = [];
  const nearStation = (lx: number, lz: number) =>
    config.nodes.some(
      (node) => Math.hypot(node.position[0] - lx, node.position[2] - lz) < 4.2,
    );
  for (const [lx, lz] of lanternSites) {
    // A glowing orb right on top of a station fills the screen with a white
    // disc; those sites simply stay unlit.
    if (nearStation(lx, lz)) continue;
    const ly = height(lx, lz);
    const orb = new THREE.Mesh(lanternGeo, lanternMat);
    orb.position.set(lx, ly + 1.95, lz);
    orb.castShadow = context.shadowsEnabled;
    scene3.add(orb);
    lanterns.push(orb);
  }
  context.registerDisposable(() => {
    lanternGeo.dispose();
    lanternMat.dispose();
  });

  /* Solar pulse: a slow gentle throb on the sun sprite so daylight
     scenes feel alive without animation gameplay. */
  let sunPulseT = 0;
  const sunPulse = (delta: number) => {
    sunPulseT += delta * 0.5;
    const k = 0.88 + Math.sin(sunPulseT) * 0.06;
    sunSprite.scale.setScalar(34 * k);
    sunHalo.scale.setScalar(96 * k);
    moteMaterial.opacity = 0.35 + Math.abs(Math.sin(sunPulseT * 0.7)) * 0.18;
    moteMaterial.needsUpdate = true;
    lanterns.forEach((lantern) => {
      const breathe = 0.92 + Math.sin(sunPulseT + lantern.position.x) * 0.08;
      lantern.scale.setScalar(breathe);
    });
  };

  context.registerDisposable(() => {
    for (const dispose of dressingDisposables) dispose();
  });

  /* Observer-node beacons: a brass ring + light column per station. */
  const beaconGeo = new THREE.TorusGeometry(0.72, 0.05, 8, 40);
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xd4a017,
    emissive: 0x8a6a10,
    emissiveIntensity: 0.55,
    roughness: 0.4,
    metalness: 0.6,
  });
  const beamGeo = new THREE.CylinderGeometry(0.03, 0.07, 1.6, 6, 1, true);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xe8c547, transparent: true, opacity: 0.18, depthWrite: false });
  const beacons: THREE.Mesh[] = [];
  const beams: THREE.Mesh[] = [];
  const beaconGroup = new THREE.Group();
  for (const node of config.nodes) {
    const [x, , z] = node.position;
    const y = height(x, z);
    const ring = new THREE.Mesh(beaconGeo, beaconMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, y + 0.12, z);
    ring.userData.nodeId = node.id;
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(x, y + 1.7, z);
    beaconGroup.add(ring, beam);
    beacons.push(ring);
    beams.push(beam);
  }
  scene3.add(beaconGroup);
  context.registerDisposable(() => {
    beaconGeo.dispose();
    beaconMat.dispose();
    beamGeo.dispose();
    beamMat.dispose();
  });

  /* Camera state: station-anchored look-around + eased node travel. */
  let currentIndex = 0;
  let yaw = 0;
  let pitch = 0;
  let travel: {
    from: THREE.Vector3;
    to: THREE.Vector3;
    lookFrom: THREE.Vector3;
    lookTo: THREE.Vector3;
    t: number;
    index: number;
  } | null = null;
  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  const nodeEye = (node: TerrainNode) => {
    const [x, dy, z] = node.position;
    return new THREE.Vector3(x, height(x, z) + dy, z);
  };
  const applyStation = (index: number) => {
    const node = config.nodes[index];
    eye.copy(nodeEye(node));
    look.set(...node.lookAt);
    tmp.copy(look).sub(eye);
    yaw = Math.atan2(-tmp.x, -tmp.z);
    pitch = Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z));
    // Standing close to a beacon would fill the frame with a giant ring and a
    // light column: light only the stations still worth walking to.
    beacons.forEach((ring, i) => {
      const node = config.nodes[i];
      const far = Math.hypot(node.position[0] - eye.x, node.position[2] - eye.z) > 6;
      ring.visible = far;
      beams[i].visible = far;
    });
  };
  applyStation(0);

  const goTo = (index: number) => {
    const clamped = Math.min(Math.max(0, index), config.nodes.length - 1);
    if (clamped === currentIndex && !travel) return;
    const node = config.nodes[clamped];
    if (context.motion === "reduced") {
      currentIndex = clamped;
      travel = null;
      applyStation(clamped);
      callbacks.onNodeArrive(node.id);
      context.invalidate();
      return;
    }
    travel = {
      from: eye.clone(),
      to: nodeEye(node),
      lookFrom: look.clone(),
      lookTo: new THREE.Vector3(...node.lookAt),
      t: 0,
      index: clamped,
    };
    callbacks.onTravelState(true);
    context.invalidate();
  };

  /* Drag-to-look (pointer) — bounded pitch, no free flight. */
  const canvas = renderer.domElement;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  const onPointerDown = (event: PointerEvent) => {
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    // Synthetic pointers (tests/automation) have no active pointer to capture.
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // Drag-look still works without capture.
    }
  };
  const onPointerMove = (event: PointerEvent) => {
    if (!dragging || travel) return;
    yaw -= (event.clientX - lastX) * 0.0042;
    pitch = Math.min(1.15, Math.max(-1.15, pitch + (event.clientY - lastY) * 0.0032));
    lastX = event.clientX;
    lastY = event.clientY;
    context.invalidate();
  };
  const onPointerUp = (event: PointerEvent) => {
    dragging = false;
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
  };
  canvas.addEventListener("pointerdown", onPointerDown, { signal: context.signal });
  canvas.addEventListener("pointermove", onPointerMove, { signal: context.signal });
  canvas.addEventListener("pointerup", onPointerUp, { signal: context.signal });
  canvas.addEventListener("pointercancel", onPointerUp, { signal: context.signal });

  /* Click a beacon to travel to its station. */
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const onClick = (event: MouseEvent) => {
    const rect = canvas.getBoundingClientRect();
    pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(beacons, false);
    const nodeId = hits[0]?.object.userData.nodeId as string | undefined;
    if (!nodeId) return;
    const index = config.nodes.findIndex((node) => node.id === nodeId);
    if (index >= 0) goTo(index);
  };
  canvas.addEventListener("click", onClick, { signal: context.signal });

  const easeInOut = (t: number) => t * t * (3 - 2 * t);

  return {
    frame(delta, sceneTime) {
      dust.rotation.y += delta * 0.008;
      sunPulse(delta);
      /* Living camps: torch flames breathe, smoke rises and sways, mounts
         hold a slow idle sway — a world that is *alive while still*.
         In reduced-motion the runtime only renders discrete frames on
         user interaction, so this drifts only when the visitor moves —
         the same contract as the dust field above. */
      for (const f of flames) {
        const t = f.phase + sceneTime;
        f.mesh.scale.set(f.sx * (0.92 + Math.sin(t * 6.3) * 0.08), f.sy * (1 + Math.sin(t * 7.7) * 0.14), f.sz * (0.92 + Math.cos(t * 5.9) * 0.08));
        f.mesh.rotation.y = Math.sin(t * 2.1) * 0.3;
      }
      for (const puff of smokePuffs) {
        const t = puff.phase + sceneTime * puff.speed;
        puff.mesh.position.y = puff.y + ((t * 1.4) % 3.2);
        puff.mesh.position.x = puff.x + Math.sin(t * 2.2) * 0.35;
        puff.mesh.position.z = puff.z + Math.cos(t * 1.7) * 0.25;
        puff.mesh.scale.setScalar(0.5 + ((t * 1.4) % 3.2) * 0.35);
      }
      for (const sway of swayMounts) {
        const t = sway.phase + sceneTime * sway.speed;
        sway.head.rotation.x = sway.headBase + Math.sin(t) * sway.ax;
        sway.head.rotation.y = Math.sin(t * 0.6) * sway.ay;
        sway.tail.rotation.x = sway.tailBase + Math.sin(t * 0.8 + 1.2) * sway.ax * 0.8;
      }
      const mpos = moteGeometry.attributes.position.array as Float32Array;
      const sunDir = new THREE.Vector3(-0.58, 0.36, 0.72).normalize();
      for (let i = 0; i < moteCount; i += 1) {
        // Slow drift along wind direction with gentle vertical sway.
        mpos[i * 3] += sunDir.x * moteSpeeds[i] * delta * 6;
        mpos[i * 3 + 2] += sunDir.z * moteSpeeds[i] * delta * 6;
        mpos[i * 3 + 1] += Math.sin(sunPulseT + moteOffsets[i]) * delta * 0.12;
        // Wrap around the scene so the field never empties.
        if (mpos[i * 3] > 44) mpos[i * 3] = -44;
        if (mpos[i * 3] < -44) mpos[i * 3] = 44;
        if (mpos[i * 3 + 2] > 44) mpos[i * 3 + 2] = -44;
        if (mpos[i * 3 + 2] < -44) mpos[i * 3 + 2] = 44;
        if (mpos[i * 3 + 1] < 0.6) mpos[i * 3 + 1] = 11.2;
      }
      moteGeometry.attributes.position.needsUpdate = true;
      if (travel) {
        travel.t = Math.min(1, travel.t + delta / 1.6);
        const k = easeInOut(travel.t);
        eye.lerpVectors(travel.from, travel.to, k);
        // Arc the path slightly upward so travel reads as movement, not a slide.
        eye.y += Math.sin(k * Math.PI) * 1.4;
        look.lerpVectors(travel.lookFrom, travel.lookTo, k);
        if (travel.t >= 1) {
          currentIndex = travel.index;
          travel = null;
          applyStation(currentIndex);
          callbacks.onTravelState(false);
          callbacks.onNodeArrive(config.nodes[currentIndex].id);
        }
      }
      const cosPitch = Math.cos(pitch);
      camera.position.copy(eye);
      camera.lookAt(
        eye.x - Math.sin(yaw) * cosPitch * 10,
        eye.y + Math.sin(pitch) * 10,
        eye.z - Math.cos(yaw) * cosPitch * 10,
      );
      renderer.render(scene3, camera);
    },
    resize(width, heightPx) {
      camera.aspect = width / heightPx;
      camera.updateProjectionMatrix();
      context.invalidate();
    },
    setMotion(motion) {
      if (motion === "reduced" && travel) {
        currentIndex = travel.index;
        travel = null;
        applyStation(currentIndex);
        callbacks.onTravelState(false);
        callbacks.onNodeArrive(config.nodes[currentIndex].id);
      }
      context.invalidate();
    },
    dispose() {
      scene3.clear();
    },
    goToNode: goTo,
    resetView() {
      applyStation(currentIndex);
      context.invalidate();
    },
  };
}

/* ------------------------------------------------------------------ */
/* React shell — one runtime, engine captured in the adapter closure   */
/* ------------------------------------------------------------------ */

export function TerrainTheatre3D({ scene: config, onExit, onUnavailable, immersive = false }: TerrainTheatre3DProps) {
  const effectiveMotion = useEffectiveMotion();
  const rootRef = useRef<HTMLElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const runtimeRef = useRef<ThreeRuntime | null>(null);
  const engineRef = useRef<TerrainEngineHandle | null>(null);
  const [nodeIndex, setNodeIndex] = useState(0);
  const [traveling, setTraveling] = useState(false);
  const [failed, setFailed] = useState(false);
  const unavailableRef = useRef(onUnavailable);
  unavailableRef.current = onUnavailable;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    setNodeIndex(0);
    setTraveling(false);
    const runtime = new ThreeRuntime({
      host,
      motion: effectiveMotion,
      adapter: {
        build: (context) => {
          const handle = buildTerrainScene(context, config, {
            onNodeArrive: (nodeId) => {
              if (disposed) return;
              const index = config.nodes.findIndex((node) => node.id === nodeId);
              if (index >= 0) setNodeIndex(index);
            },
            onTravelState: (isTraveling) => {
              if (!disposed) setTraveling(isTraveling);
            },
          });
          engineRef.current = handle;
          return handle;
        },
      },
      onFallback: () => {
        if (disposed) return;
        setFailed(true);
        unavailableRef.current();
      },
    });
    runtimeRef.current = runtime;
    void runtime.start();
    return () => {
      disposed = true;
      engineRef.current = null;
      runtimeRef.current = null;
      runtime.stop();
    };
    // Motion is synced through the effect below; rebuilding on motion change
    // would tear down live geometry for no benefit.
  }, [config.eventId]);

  useEffect(() => {
    runtimeRef.current?.setMotion(effectiveMotion);
  }, [effectiveMotion]);

  /* Take focus (and therefore arrow/Escape keys) as soon as the theatre
     mounts, and give it back to the entering control when it unmounts. */
  useEffect(() => {
    const root = rootRef.current;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    root?.focus({ preventScroll: true });
    return () => {
      if (opener && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  /* Global Escape: the theatre is a full-screen studio, so the key must close
     it even when focus sits on a HUD chip or inside the WebGL canvas. */
  useEffect(() => {
    const onWindowKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      onExit();
    };
    window.addEventListener("keydown", onWindowKeyDown);
    return () => window.removeEventListener("keydown", onWindowKeyDown);
  }, [onExit]);

  const goTo = useCallback(
    (index: number) => {
      const engine = engineRef.current;
      if (!engine) return;
      const clamped = Math.min(Math.max(0, index), config.nodes.length - 1);
      setNodeIndex(clamped);
      engine.goToNode(clamped);
    },
    [config.nodes.length],
  );

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      goTo(nodeIndex + 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      goTo(nodeIndex - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      goTo(0);
    } else if (event.key === "End") {
      event.preventDefault();
      goTo(config.nodes.length - 1);
    }
  };

  const node = config.nodes[nodeIndex];

  if (failed) return null;

  return (
    <section
      ref={rootRef}
      className={styles.theatre}
      data-visual="seerah-terrain-theatre"
      data-terrain={config.eventId}
      data-node={node.id}
      data-immersive={immersive ? "true" : undefined}
      aria-label={`بيئة ${config.titleAr ?? config.eventId} ثلاثية الأبعاد — مراقب محايد`}
      onKeyDown={onKeyDown}
      tabIndex={0}
    >
      <div ref={hostRef} className={styles.canvasHost} data-visual="seerah-terrain-canvas" />

      <div className={styles.hud} data-terrain-hud>
        <div className={styles.hudTop}>
          <span className={styles.badge} data-visual="seerah-terrain-badge" data-terrain-hud>
            <Compass size={13} aria-hidden /> بيئة ثلاثية الأبعاد — مراقب محايد
            <span className={styles.badgeIndex}>
              {nodeIndex + 1}/{config.nodes.length}
            </span>
          </span>
          <div className={styles.hudActions} data-terrain-hud>
            <button
              type="button"
              className={styles.hudButton}
              onClick={() => engineRef.current?.resetView()}
              aria-label="إعادة ضبط النظر"
            >
              <RotateCcw size={14} aria-hidden />
            </button>
            <button
              type="button"
              className={styles.hudButton}
              data-visual="seerah-terrain-exit"
              onClick={onExit}
              aria-label="الخروج إلى القراءة"
            >
              <LogOut size={14} aria-hidden /> خروج
            </button>
          </div>
        </div>

        <div className={styles.hudBottom}>
          <div className={styles.stationNote} aria-live="polite" data-terrain-station={node.id}>
            <strong>{node.labelAr}</strong>
            <p>{node.noteAr}</p>
          </div>

          <div className={styles.travelRow}>
          <button
            type="button"
            className={styles.travelButton}
            data-visual="seerah-terrain-prev"
            onClick={() => goTo(nodeIndex - 1)}
            disabled={nodeIndex === 0 || traveling}
            aria-label="المحطة السابقة"
          >
            <ChevronRight size={16} aria-hidden /> السابقة
          </button>
          <div className={styles.nodeRail} role="tablist" aria-label="محطات المراقبة">
            {config.nodes.map((candidate, index) => (
              <button
                key={candidate.id}
                type="button"
                role="tab"
                aria-selected={index === nodeIndex}
                className={`${styles.nodeChip} ${index === nodeIndex ? styles.nodeChipOn : ""}`}
                onClick={() => goTo(index)}
                disabled={traveling}
              >
                {candidate.labelAr}
              </button>
            ))}
          </div>
          <button
            type="button"
            className={styles.travelButton}
            data-visual="seerah-terrain-next"
            onClick={() => goTo(nodeIndex + 1)}
            disabled={nodeIndex === config.nodes.length - 1 || traveling}
            aria-label="المحطة التالية"
          >
            التالية <ChevronLeft size={16} aria-hidden />
          </button>
          </div>

          <p className={styles.disclosure}>{config.disclosureAr}</p>
          <p className={styles.hint}>اسحب للنظر حولك · الأسهم للتنقل · انقر الحلقة النحاسية للانتقال · Esc للخروج</p>
        </div>
      </div>
    </section>
  );
}

TerrainTheatre3D.displayName = "TerrainTheatre3D";
