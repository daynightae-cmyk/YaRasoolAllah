import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Compass,
  Gamepad2,
  Loader2,
  MousePointer2,
  RotateCcw,
  Sparkles,
  Star,
  Trees,
  X,
} from "lucide-react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  ThreeRuntime,
  type ThreeRuntimeContext,
  type ThreeSceneHandle,
} from "@/visual-golden/components/three/three-runtime";
import { useEffectiveMotion } from "@/visual-golden/lib/institution/effective-motion";
import {
  ageBandLabel,
  type KidsStory,
  type KidsTopic,
  type KidsTopicId,
} from "@/visual-golden/services/kids";
import {
  KIDS_STORY_GARDEN,
  buildKidsStoryGarden,
  gardenFocusCamera,
  gardenOverviewCamera,
  paletteHex,
  type GardenBookSlot,
  type GardenKiosk,
  type KidsStoryGardenLayout,
} from "@/visual-golden/services/kids-story-garden";
import styles from "./KidsStoryGarden3D.module.css";

interface KidsStoryGarden3DProps {
  paused?: boolean;
  seenIds: readonly string[];
  storyOfTheDay: KidsStory | null;
  onOpenStory: (story: KidsStory) => void;
  onOpenActivity: (topic: KidsTopic) => void;
}

interface HoverBook {
  kind: "book";
  book: GardenBookSlot;
  x: number;
  y: number;
}

interface HoverKiosk {
  kind: "kiosk";
  kiosk: GardenKiosk;
  x: number;
  y: number;
}

type HoverState = HoverBook | HoverKiosk;

interface SceneCallbacks {
  onHoverBook: (book: GardenBookSlot | null, x: number, y: number) => void;
  onHoverKiosk: (kiosk: GardenKiosk | null, x: number, y: number) => void;
  onSelectKiosk: (kiosk: GardenKiosk | null) => void;
  onOpenStory: (story: KidsStory) => void;
}

interface GardenSceneController extends ThreeSceneHandle {
  focusKiosk: (topicId: KidsTopicId | null) => void;
  resetView: () => void;
}

/* -------------------------------------------------------------------------- */
/* Procedural textures                                                         */
/* -------------------------------------------------------------------------- */

function seededRandom(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function canvasTexture(
  width: number,
  height: number,
  paint: (context: CanvasRenderingContext2D) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context) paint(context);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function ornamentTexture(): THREE.CanvasTexture {
  return canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = "#2e2e2e";
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = "#d9d9d9";
    ctx.lineWidth = 5;
    ctx.strokeRect(14, 14, 228, 228);
    ctx.lineWidth = 3;
    ctx.strokeRect(25, 25, 206, 206);

    // Eight-point star, drawn tone-on-tone so the kiosk pigment can tint it.
    ctx.save();
    ctx.translate(128, 116);
    ctx.beginPath();
    for (let index = 0; index < 16; index += 1) {
      const radius = index % 2 === 0 ? 62 : 32;
      const angle = -Math.PI / 2 + (index * Math.PI) / 8;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#d0d0d0";
    ctx.fillRect(36, 205, 184, 8);
    ctx.fillRect(60, 222, 136, 4);

    const random = seededRandom(29);
    for (let index = 0; index < 26; index += 1) {
      const x = 32 + random() * 192;
      const y = 32 + random() * 148;
      ctx.globalAlpha = 0.18 + random() * 0.24;
      ctx.fillRect(x, y, 2.5, 2.5);
    }
    ctx.globalAlpha = 1;
  });
}

function backPanelTexture(): THREE.CanvasTexture {
  return canvasTexture(512, 512, (ctx) => {
    const base = ctx.createLinearGradient(0, 0, 0, 512);
    base.addColorStop(0, "#2c1e11");
    base.addColorStop(0.5, "#231709");
    base.addColorStop(1, "#191006");
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);

    const slatWidth = 512 / 8;
    for (let index = 0; index < 8; index += 1) {
      const x = index * slatWidth;
      const shade = ctx.createLinearGradient(x, 0, x + slatWidth, 0);
      shade.addColorStop(0, "rgba(0,0,0,0.46)");
      shade.addColorStop(0.12, "rgba(255,226,170,0.1)");
      shade.addColorStop(0.52, "rgba(255,226,170,0.02)");
      shade.addColorStop(0.88, "rgba(0,0,0,0.2)");
      shade.addColorStop(1, "rgba(0,0,0,0.52)");
      ctx.fillStyle = shade;
      ctx.fillRect(x, 0, slatWidth, 512);
    }

    const random = seededRandom(83);
    ctx.strokeStyle = "rgba(0,0,0,0.16)";
    ctx.lineWidth = 1;
    for (let index = 0; index < 46; index += 1) {
      const x = random() * 512;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + 8, 170, x - 8, 340, x + 3, 512);
      ctx.stroke();
    }

    ctx.strokeStyle = "rgba(212,160,23,0.24)";
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, 500, 500);
  });
}

/**
 * A shared transparent emblem for the outward face of every kiosk. The
 * overview camera always sees the backs of the far kiosks, so they carry the
 * same deliberate ornament language as the reading face instead of reading as
 * blank crates. Tinted per kiosk with the topic accent.
 */
function backEmblemTexture(): THREE.CanvasTexture {
  return canvasTexture(256, 256, (ctx) => {
    ctx.clearRect(0, 0, 256, 256);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(128, 128, 88, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(128, 128, 74, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let index = 0; index < 16; index += 1) {
      const radius = index % 2 === 0 ? 54 : 27;
      const angle = -Math.PI / 2 + (index * Math.PI) / 8;
      const x = 128 + Math.cos(angle) * radius;
      const y = 128 + Math.sin(angle) * radius;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();

    for (let index = 0; index < 12; index += 1) {
      const angle = (index * Math.PI) / 6;
      ctx.beginPath();
      ctx.arc(
        128 + Math.cos(angle) * 99,
        128 + Math.sin(angle) * 99,
        2.4,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = "#ffffff";
      ctx.fill();
    }
  });
}

function glowTexture(): THREE.CanvasTexture {
  return canvasTexture(128, 128, (ctx) => {
    const gradient = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.25, "rgba(255,244,206,0.9)");
    gradient.addColorStop(0.6, "rgba(255,210,128,0.28)");
    gradient.addColorStop(1, "rgba(255,190,96,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  });
}

function plaqueTexture(kiosk: GardenKiosk): THREE.CanvasTexture {
  return canvasTexture(1024, 128, (ctx) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, 128);
    gradient.addColorStop(0, "#0a1d18");
    gradient.addColorStop(0.55, "#071410");
    gradient.addColorStop(1, "#030b09");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1024, 128);
    ctx.strokeStyle = "#d4a017";
    ctx.lineWidth = 5;
    ctx.strokeRect(7, 7, 1010, 114);
    ctx.strokeStyle = "rgba(232,197,71,0.34)";
    ctx.lineWidth = 2;
    ctx.strokeRect(17, 17, 990, 94);

    ctx.direction = "rtl";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fef7df";
    ctx.font = "700 54px Cairo, 'Segoe UI', sans-serif";
    ctx.fillText(kiosk.topic.labelAr, 512, 50, 940);
    ctx.fillStyle = kiosk.palette.accentCss;
    ctx.font = "600 30px Cairo, 'Segoe UI', sans-serif";
    ctx.fillText(kiosk.plaqueCountAr, 512, 92, 940);

    ctx.fillStyle = "rgba(232,197,71,0.9)";
    for (const x of [40, 984]) {
      ctx.beginPath();
      ctx.arc(x, 64, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function groundTexture(layout: KidsStoryGardenLayout): THREE.CanvasTexture {
  return canvasTexture(1024, 1024, (ctx) => {
    const gradient = ctx.createRadialGradient(512, 512, 40, 512, 512, 512);
    gradient.addColorStop(0, "#12352a");
    gradient.addColorStop(0.34, "#0c2a21");
    gradient.addColorStop(0.72, "#071b16");
    gradient.addColorStop(1, "#03100d");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1024, 1024);

    const random = seededRandom(71);
    for (let index = 0; index < 280; index += 1) {
      const angle = random() * Math.PI * 2;
      const radius = Math.sqrt(random()) * 500;
      const x = 512 + Math.cos(angle) * radius;
      const y = 512 + Math.sin(angle) * radius;
      ctx.globalAlpha = 0.04 + random() * 0.16;
      ctx.fillStyle = random() > 0.5 ? "#d9c98a" : "#8fd9c2";
      const size = 1 + random() * 2.4;
      ctx.fillRect(x, y, size, size);
    }
    ctx.globalAlpha = 1;

    ctx.strokeStyle = "rgba(212,160,23,0.16)";
    ctx.lineWidth = 2;
    for (const radius of [110, 190, 300, 410, 500]) {
      ctx.beginPath();
      ctx.arc(512, 512, radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.strokeStyle = "rgba(212,160,23,0.2)";
    ctx.lineWidth = 3;
    for (const kiosk of layout.kiosks) {
      const x = 512 + Math.sin(kiosk.angle) * 500;
      const y = 512 + Math.cos(kiosk.angle) * 500;
      ctx.beginPath();
      ctx.moveTo(512, 512);
      ctx.lineTo(x, y);
      ctx.stroke();
    }

    ctx.strokeStyle = "rgba(232,197,71,0.28)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(512, 512, 96, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(110,231,183,0.22)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(512, 512, 118, 0, Math.PI * 2);
    ctx.stroke();
  });
}

/* -------------------------------------------------------------------------- */
/* Scene                                                                       */
/* -------------------------------------------------------------------------- */

function createGardenScene(
  context: ThreeRuntimeContext,
  layout: KidsStoryGardenLayout,
  callbacks: SceneCallbacks,
): GardenSceneController {
  const renderer = context.renderer;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04100d);
  scene.fog = new THREE.FogExp2(0x04100d, 0.019);

  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 120);
  const overview = gardenOverviewCamera(layout);
  camera.position.set(overview.position.x, overview.position.y, overview.position.z);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(overview.target.x, overview.target.y, overview.target.z);
  controls.enablePan = false;
  controls.enableDamping = context.motion !== "reduced";
  controls.dampingFactor = 0.065;
  controls.rotateSpeed = 0.62;
  controls.zoomSpeed = 0.7;
  controls.minDistance = 7.2;
  controls.maxDistance = 20;
  controls.minPolarAngle = 0.32;
  controls.maxPolarAngle = 1.36;
  controls.update();

  let reducedMotion = context.motion === "reduced";

  const shared = {
    box: new THREE.BoxGeometry(1, 1, 1),
    wood: new THREE.MeshStandardMaterial({ color: 0x2b1d12, roughness: 0.86, metalness: 0.04 }),
    woodLight: new THREE.MeshStandardMaterial({ color: 0x4a321d, roughness: 0.8, metalness: 0.05 }),
    stone: new THREE.MeshStandardMaterial({ color: 0x26332e, roughness: 0.95, metalness: 0.02 }),
    gold: new THREE.MeshStandardMaterial({
      color: 0xd4a017,
      roughness: 0.32,
      metalness: 0.72,
      emissive: 0x3a2600,
      emissiveIntensity: 0.35,
    }),
    page: new THREE.MeshStandardMaterial({ color: 0xf3e7c8, roughness: 0.92, metalness: 0 }),
  };
  const glow = glowTexture();

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(14, 96),
    new THREE.MeshStandardMaterial({
      map: groundTexture(layout),
      roughness: 0.96,
      metalness: 0.02,
    }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = context.shadowsEnabled;
  scene.add(ground);

  /* Central story tree ------------------------------------------------------ */
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.36, 2.5, 9),
    new THREE.MeshStandardMaterial({ color: 0x4a321d, roughness: 0.9 }),
  );
  trunk.position.y = 1.35;
  trunk.castShadow = context.shadowsEnabled;
  tree.add(trunk);

  const canopyMaterial = new THREE.MeshStandardMaterial({
    color: 0x14523b,
    roughness: 0.82,
    metalness: 0.02,
    emissive: 0x0a2a1e,
    emissiveIntensity: 0.28,
    flatShading: true,
  });
  const canopyGeometry = new THREE.IcosahedronGeometry(1, 1);
  const canopyParts: Array<[number, number, number, number]> = [
    [0, 3.16, 0, 1.46],
    [0.98, 2.88, 0.34, 0.92],
    [-0.94, 2.94, -0.3, 0.86],
    [0.24, 3.62, -0.74, 0.8],
    [-0.38, 3.5, 0.82, 0.78],
  ];
  const canopy = new THREE.Group();
  for (const [x, y, z, scale] of canopyParts) {
    const part = new THREE.Mesh(canopyGeometry, canopyMaterial);
    part.position.set(x, y, z);
    part.scale.setScalar(scale);
    part.castShadow = context.shadowsEnabled;
    canopy.add(part);
  }
  tree.add(canopy);

  const lanternMaterial = new THREE.MeshStandardMaterial({
    color: 0xffe3a3,
    emissive: 0xffc46b,
    emissiveIntensity: 2.4,
    roughness: 0.4,
  });
  const lanternGeometry = new THREE.SphereGeometry(0.11, 12, 10);
  const cordGeometry = new THREE.CylinderGeometry(0.007, 0.007, 1, 6);
  const lanternSprites: THREE.Sprite[] = [];
  const treeLanterns: Array<[number, number, number]> = [
    [1.15, 2.5, 0.4],
    [-1.1, 2.62, 0.18],
    [0.2, 2.42, -1.05],
    [-0.42, 2.5, 1.02],
  ];
  for (const [x, y, z] of treeLanterns) {
    const cord = new THREE.Mesh(cordGeometry, shared.wood);
    cord.position.set(x, y + 0.32, z);
    cord.scale.y = 0.62;
    tree.add(cord);
    const bulb = new THREE.Mesh(lanternGeometry, lanternMaterial);
    bulb.position.set(x, y, z);
    tree.add(bulb);
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glow,
        color: 0xffcf7a,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(0.95);
    tree.add(sprite);
    lanternSprites.push(sprite);
  }
  scene.add(tree);

  /* Kiosks ------------------------------------------------------------------ */
  const pickMeshes: THREE.Mesh[] = [];
  const bookMeshes: THREE.InstancedMesh[] = [];
  const kioskBookMesh = new Map<number, THREE.InstancedMesh>();
  const kioskQuaternions = new Map<number, THREE.Quaternion>();
  const plaqueTextures: THREE.CanvasTexture[] = [];
  const ornament = ornamentTexture();
  const backEmblem = backEmblemTexture();
  const backEmblemGeometry = new THREE.PlaneGeometry(1.08, 1.08);
  const backPanelMaterial = new THREE.MeshStandardMaterial({
    map: backPanelTexture(),
    roughness: 0.86,
    metalness: 0.04,
  });

  for (const kiosk of layout.kiosks) {
    const group = new THREE.Group();
    group.position.set(kiosk.position.x, 0, kiosk.position.z);
    group.rotation.y = kiosk.angle;
    const quaternion = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, kiosk.angle, 0));
    kioskQuaternions.set(kiosk.index, quaternion);

    const addBox = (
      material: THREE.Material | THREE.Material[],
      scale: [number, number, number],
      position: [number, number, number],
      rotation?: [number, number, number],
      shadows = true,
    ) => {
      const mesh = new THREE.Mesh(shared.box, material);
      mesh.scale.set(scale[0], scale[1], scale[2]);
      mesh.position.set(position[0], position[1], position[2]);
      if (rotation) mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
      mesh.castShadow = context.shadowsEnabled && shadows;
      mesh.receiveShadow = context.shadowsEnabled && shadows;
      group.add(mesh);
      return mesh;
    };

    addBox(shared.stone, [3.72, 0.18, 1.02], [0, 0.09, 0.06]);
    addBox(backPanelMaterial, [3.35, 2.56, 0.13], [0, 1.58, -0.3]);
    addBox(shared.gold, [3.46, 0.05, 0.05], [0, 2.79, -0.38], undefined, false);
    addBox(shared.gold, [3.46, 0.05, 0.05], [0, 0.36, -0.38], undefined, false);

    const emblem = new THREE.Mesh(
      backEmblemGeometry,
      new THREE.MeshBasicMaterial({
        map: backEmblem,
        color: kiosk.palette.glow,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    emblem.position.set(0, 1.68, -0.394);
    emblem.rotation.y = Math.PI;
    group.add(emblem);

    const backCord = new THREE.Mesh(cordGeometry, shared.wood);
    backCord.position.set(0, 2.62, -0.5);
    backCord.scale.y = 0.3;
    group.add(backCord);
    const backBulb = new THREE.Mesh(lanternGeometry, lanternMaterial);
    backBulb.position.set(0, 2.46, -0.5);
    group.add(backBulb);
    const backGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glow,
        color: kiosk.palette.lantern,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    backGlow.position.set(0, 2.46, -0.5);
    backGlow.scale.setScalar(0.72);
    group.add(backGlow);
    lanternSprites.push(backGlow);
    addBox(shared.woodLight, [0.1, 2.92, 0.56], [-1.67, 1.46, 0]);
    addBox(shared.woodLight, [0.1, 2.92, 0.56], [1.67, 1.46, 0]);
    for (const shelfY of KIDS_STORY_GARDEN.shelfYs) {
      addBox(shared.woodLight, [3.3, 0.07, 0.4], [0, shelfY - 0.035, 0.05]);
    }
    addBox(shared.wood, [3.82, 0.09, 1.02], [0, 3.0, 0.08], [-0.075, 0, 0]);

    const accentMaterial = new THREE.MeshStandardMaterial({
      color: kiosk.palette.glow,
      emissive: kiosk.palette.glow,
      emissiveIntensity: 0.9,
      roughness: 0.38,
      metalness: 0.25,
    });
    addBox(accentMaterial, [0.035, 2.2, 0.035], [-1.61, 1.55, 0.29], undefined, false);
    addBox(accentMaterial, [0.035, 2.2, 0.035], [1.61, 1.55, 0.29], undefined, false);

    const plaque = plaqueTexture(kiosk);
    plaqueTextures.push(plaque);
    const plaqueMaterial = new THREE.MeshStandardMaterial({
      map: plaque,
      emissive: 0xffffff,
      emissiveMap: plaque,
      emissiveIntensity: 0.38,
      roughness: 0.6,
      metalness: 0.08,
    });
    const plaqueBox = new THREE.Mesh(shared.box, [
      shared.wood,
      shared.wood,
      shared.wood,
      shared.wood,
      plaqueMaterial,
      shared.wood,
    ]);
    plaqueBox.scale.set(3.82, 0.46, 0.07);
    plaqueBox.position.set(0, 2.72, 0.57);
    plaqueBox.castShadow = context.shadowsEnabled;
    group.add(plaqueBox);

    // Canopy lanterns.
    for (const side of [-1, 1] as const) {
      const cord = new THREE.Mesh(cordGeometry, shared.wood);
      cord.position.set(side * 1.45, 2.72, 0.48);
      cord.scale.y = 0.34;
      group.add(cord);
      const bulb = new THREE.Mesh(lanternGeometry, lanternMaterial);
      bulb.position.set(side * 1.45, 2.55, 0.48);
      group.add(bulb);
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glow,
          color: kiosk.palette.lantern,
          transparent: true,
          opacity: 0.5,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      sprite.position.set(side * 1.45, 2.55, 0.48);
      sprite.scale.setScalar(0.82);
      group.add(sprite);
      lanternSprites.push(sprite);
    }

    const pickMaterial = new THREE.MeshBasicMaterial({ visible: false });
    const pick = new THREE.Mesh(
      new THREE.CylinderGeometry(1.78, 1.78, 3.05, 12),
      pickMaterial,
    );
    pick.position.set(0, 1.52, 0.12);
    pick.userData.kioskIndex = kiosk.index;
    group.add(pick);
    pickMeshes.push(pick);

    scene.add(group);

    if (kiosk.books.length > 0) {
      const coverMaterial = new THREE.MeshStandardMaterial({
        color: kiosk.palette.cover,
        map: ornament,
        roughness: 0.62,
        metalness: 0.18,
        emissive: kiosk.palette.glow,
        emissiveIntensity: 0.055,
      });
      const sideMaterial = new THREE.MeshStandardMaterial({
        color: kiosk.palette.side,
        roughness: 0.74,
        metalness: 0.1,
      });
      const materials = [
        sideMaterial,
        sideMaterial,
        shared.page,
        sideMaterial,
        coverMaterial,
        coverMaterial,
      ];
      const mesh = new THREE.InstancedMesh(shared.box, materials, kiosk.books.length);
      mesh.userData.topicId = kiosk.topic.id;
      mesh.userData.kioskIndex = kiosk.index;
      mesh.castShadow = context.shadowsEnabled;
      mesh.receiveShadow = false;
      const matrix = new THREE.Matrix4();
      const bandMatrix = new THREE.Matrix4();
      const bandMesh = new THREE.InstancedMesh(shared.box, shared.gold, kiosk.books.length);
      bandMesh.castShadow = context.shadowsEnabled;
      bandMesh.receiveShadow = false;
      for (let index = 0; index < kiosk.books.length; index += 1) {
        const book = kiosk.books[index];
        matrix.compose(
          new THREE.Vector3(book.world.x, book.world.y, book.world.z),
          quaternion,
          new THREE.Vector3(book.width, book.height, book.depth),
        );
        mesh.setMatrixAt(index, matrix);
        bandMatrix.compose(
          new THREE.Vector3(
            book.world.x,
            book.world.y - book.height * 0.31,
            book.world.z,
          ),
          quaternion,
          new THREE.Vector3(book.width * 1.012, 0.026, book.depth * 1.02),
        );
        bandMesh.setMatrixAt(index, bandMatrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      bandMesh.instanceMatrix.needsUpdate = true;
      scene.add(mesh, bandMesh);
      bookMeshes.push(mesh);
      kioskBookMesh.set(kiosk.index, mesh);
    }
  }

  /* Lantern strings between the kiosks -------------------------------------- */
  const stringVertices: number[] = [];
  const stringBulbs: number[] = [];
  const stringSteps = 16;
  for (let index = 0; index < layout.kiosks.length; index += 1) {
    const from = layout.kiosks[index];
    const to = layout.kiosks[(index + 1) % layout.kiosks.length];
    if (!from || !to) continue;
    let previousX = 0;
    let previousY = 0;
    let previousZ = 0;
    let hasPrevious = false;
    for (let step = 0; step <= stringSteps; step += 1) {
      const t = step / stringSteps;
      const x = from.position.x + (to.position.x - from.position.x) * t;
      const z = from.position.z + (to.position.z - from.position.z) * t;
      const y = 3.18 - Math.sin(t * Math.PI) * 0.46;
      if (hasPrevious) {
        stringVertices.push(previousX, previousY, previousZ, x, y, z);
      }
      previousX = x;
      previousY = y;
      previousZ = z;
      hasPrevious = true;
      if (step > 0 && step < stringSteps && step % 4 === 0) {
        stringBulbs.push(x, y - 0.07, z);
      }
    }
  }
  const stringGeometry = new THREE.BufferGeometry();
  stringGeometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(stringVertices, 3),
  );
  scene.add(
    new THREE.LineSegments(
      stringGeometry,
      new THREE.LineBasicMaterial({
        color: 0x8a6a2f,
        transparent: true,
        opacity: 0.6,
      }),
    ),
  );

  const bulbGeometry = new THREE.BufferGeometry();
  bulbGeometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(stringBulbs, 3),
  );
  scene.add(
    new THREE.Points(
      bulbGeometry,
      new THREE.PointsMaterial({
        color: 0xffd9a0,
        map: glow,
        size: 0.17,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
      }),
    ),
  );

  /* Sky, stars and fireflies ------------------------------------------------ */
  const starRandom = seededRandom(137);
  const starPositions = new Float32Array(220 * 3);
  for (let index = 0; index < 220; index += 1) {
    const theta = starRandom() * Math.PI * 2;
    const phi = Math.acos(1 - starRandom() * 0.92);
    const radius = 30 + starRandom() * 16;
    starPositions[index * 3] = Math.sin(phi) * Math.cos(theta) * radius;
    starPositions[index * 3 + 1] = Math.cos(phi) * radius + 1.5;
    starPositions[index * 3 + 2] = Math.sin(phi) * Math.sin(theta) * radius;
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
  const stars = new THREE.Points(
    starGeometry,
    new THREE.PointsMaterial({
      color: 0xd9f2e7,
      map: glow,
      size: 0.16,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    }),
  );
  scene.add(stars);

  const fireflyCount = context.graphicsTier === "low" ? 42 : context.graphicsTier === "balanced" ? 72 : 104;
  const fireflyRandom = seededRandom(211);
  const fireflyBase = new Float32Array(fireflyCount * 3);
  const fireflyPhase = new Float32Array(fireflyCount);
  const fireflyPositions = new Float32Array(fireflyCount * 3);
  for (let index = 0; index < fireflyCount; index += 1) {
    const angle = fireflyRandom() * Math.PI * 2;
    const radius = 1.4 + Math.sqrt(fireflyRandom()) * 9.2;
    fireflyBase[index * 3] = Math.cos(angle) * radius;
    fireflyBase[index * 3 + 1] = 0.45 + fireflyRandom() * 3.1;
    fireflyBase[index * 3 + 2] = Math.sin(angle) * radius;
    fireflyPhase[index] = fireflyRandom() * Math.PI * 2;
    fireflyPositions[index * 3] = fireflyBase[index * 3];
    fireflyPositions[index * 3 + 1] = fireflyBase[index * 3 + 1];
    fireflyPositions[index * 3 + 2] = fireflyBase[index * 3 + 2];
  }
  const fireflyGeometry = new THREE.BufferGeometry();
  fireflyGeometry.setAttribute("position", new THREE.BufferAttribute(fireflyPositions, 3));
  const fireflies = new THREE.Points(
    fireflyGeometry,
    new THREE.PointsMaterial({
      color: 0xffe6a0,
      map: glow,
      size: 0.2,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    }),
  );
  scene.add(fireflies);

  /* Lights ------------------------------------------------------------------ */
  scene.add(new THREE.AmbientLight(0x9fc7b8, 0.6));
  scene.add(new THREE.HemisphereLight(0x3f6f7a, 0x0a1a14, 0.95));
  const key = new THREE.DirectionalLight(0xffe0aa, 2.1);
  key.position.set(6, 11, 7);
  key.castShadow = context.shadowsEnabled;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -14;
  key.shadow.camera.right = 14;
  key.shadow.camera.top = 14;
  key.shadow.camera.bottom = -14;
  key.shadow.bias = -0.0004;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x6ee7b7, 0.8);
  rim.position.set(-7, 7, -8);
  scene.add(rim);
  const centerLight = new THREE.PointLight(0xffc46b, 30, 22, 2);
  centerLight.position.set(0, 3.5, 0);
  scene.add(centerLight);

  /* Focus ring and hover outline ------------------------------------------- */
  const focusRing = new THREE.Mesh(
    new THREE.RingGeometry(1.58, 1.76, 56),
    new THREE.MeshBasicMaterial({
      color: 0xf2c96b,
      transparent: true,
      opacity: 0.58,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  focusRing.rotation.x = -Math.PI / 2;
  focusRing.position.y = 0.035;
  focusRing.visible = false;
  scene.add(focusRing);

  const hoverOutline = new THREE.Mesh(
    shared.box,
    new THREE.MeshBasicMaterial({
      color: 0xffe08a,
      wireframe: true,
      transparent: true,
      opacity: 0.9,
      depthTest: false,
    }),
  );
  hoverOutline.renderOrder = 10;
  hoverOutline.visible = false;
  scene.add(hoverOutline);

  /* Interaction ------------------------------------------------------------- */
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const rect = () => renderer.domElement.getBoundingClientRect();
  const canvas = renderer.domElement;
  let pointerDownX = 0;
  let pointerDownY = 0;
  let pointerDownAt = 0;
  let lastHoverAt = 0;
  let hoveredBookId: string | null = null;
  let hoveredKioskIndex: number | null = null;
  let focusedKioskIndex: number | null = null;

  const pickBook = (clientX: number, clientY: number): GardenBookSlot | null => {
    const bounds = rect();
    pointer.x = ((clientX - bounds.left) / bounds.width) * 2 - 1;
    pointer.y = -((clientY - bounds.top) / bounds.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(bookMeshes, false);
    const hit = hits[0];
    if (!hit) return null;
    const mesh = hit.object as THREE.InstancedMesh;
    const kioskIndex = mesh.userData.kioskIndex as number;
    const kiosk = layout.kiosks[kioskIndex];
    const instanceId = hit.instanceId;
    if (!kiosk || typeof instanceId !== "number") return null;
    return kiosk.books[instanceId] ?? null;
  };

  const pickKiosk = (clientX: number, clientY: number): GardenKiosk | null => {
    const bounds = rect();
    pointer.x = ((clientX - bounds.left) / bounds.width) * 2 - 1;
    pointer.y = -((clientY - bounds.top) / bounds.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(pickMeshes, false);
    const hit = hits[0];
    if (!hit) return null;
    const kioskIndex = hit.object.userData.kioskIndex as number;
    return layout.kiosks[kioskIndex] ?? null;
  };

  const setRingFor = (kioskIndex: number | null) => {
    if (kioskIndex === null) {
      focusRing.visible = false;
      return;
    }
    const kiosk = layout.kiosks[kioskIndex];
    if (!kiosk) {
      focusRing.visible = false;
      return;
    }
    focusRing.position.set(kiosk.position.x, 0.035, kiosk.position.z);
    focusRing.visible = true;
  };

  const clearHover = () => {
    hoverOutline.visible = false;
    hoveredBookId = null;
    hoveredKioskIndex = null;
    canvas.style.cursor = "grab";
    callbacks.onHoverBook(null, 0, 0);
    callbacks.onHoverKiosk(null, 0, 0);
    setRingFor(focusedKioskIndex);
  };

  const hoverPosition = (clientX: number, clientY: number) => {
    const bounds = rect();
    return {
      x: Math.min(Math.max(clientX - bounds.left, 96), Math.max(96, bounds.width - 96)),
      y: Math.min(Math.max(clientY - bounds.top, 96), Math.max(96, bounds.height - 24)),
    };
  };

  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
    const now = performance.now();
    if (now - lastHoverAt < 50) return;
    lastHoverAt = now;

    const book = pickBook(event.clientX, event.clientY);
    if (book) {
      const kioskIndex = layout.kiosks.findIndex((kiosk) => kiosk.topic.id === book.topicId);
      const kiosk = layout.kiosks[kioskIndex];
      const position = hoverPosition(event.clientX, event.clientY);
      hoverOutline.position.set(book.world.x, book.world.y, book.world.z);
      hoverOutline.rotation.set(0, book.rotationY, 0);
      hoverOutline.scale.set(book.width + 0.035, book.height + 0.035, book.depth + 0.035);
      hoverOutline.visible = true;
      canvas.style.cursor = "pointer";
      setRingFor(kioskIndex >= 0 ? kioskIndex : focusedKioskIndex);
      if (hoveredBookId !== book.story.adaptationId || hoveredKioskIndex !== null) {
        hoveredBookId = book.story.adaptationId;
        hoveredKioskIndex = null;
        callbacks.onHoverKiosk(null, 0, 0);
      }
      callbacks.onHoverBook(book, position.x, position.y);
      return;
    }

    const kiosk = pickKiosk(event.clientX, event.clientY);
    if (kiosk) {
      const position = hoverPosition(event.clientX, event.clientY);
      hoverOutline.visible = false;
      hoveredBookId = null;
      canvas.style.cursor = "pointer";
      setRingFor(kiosk.index);
      if (hoveredKioskIndex !== kiosk.index) {
        hoveredKioskIndex = kiosk.index;
        callbacks.onHoverBook(null, 0, 0);
      }
      callbacks.onHoverKiosk(kiosk, position.x, position.y);
      return;
    }

    clearHover();
  };

  const onPointerLeave = () => clearHover();

  const onPointerDown = (event: PointerEvent) => {
    pointerDownX = event.clientX;
    pointerDownY = event.clientY;
    pointerDownAt = performance.now();
  };

  const onPointerUp = (event: PointerEvent) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const moved = Math.hypot(event.clientX - pointerDownX, event.clientY - pointerDownY);
    if (moved > 8 || performance.now() - pointerDownAt > 750) return;
    const book = pickBook(event.clientX, event.clientY);
    if (book) {
      callbacks.onOpenStory(book.story);
      return;
    }
    const kiosk = pickKiosk(event.clientX, event.clientY);
    if (kiosk) {
      callbacks.onSelectKiosk(kiosk);
      return;
    }
    if (focusedKioskIndex !== null) callbacks.onSelectKiosk(null);
  };

  const onPointerCancel = () => clearHover();

  canvas.style.cursor = "grab";
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerleave", onPointerLeave);
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerCancel);

  /* Camera focus ------------------------------------------------------------ */
  let focusAnimation:
    | {
        fromPosition: THREE.Vector3;
        toPosition: THREE.Vector3;
        fromTarget: THREE.Vector3;
        toTarget: THREE.Vector3;
        startedAt: number;
        duration: number;
      }
    | null = null;

  const animateCamera = (
    toPosition: THREE.Vector3,
    toTarget: THREE.Vector3,
    duration = 950,
  ) => {
    if (reducedMotion) {
      focusAnimation = null;
      camera.position.copy(toPosition);
      controls.target.copy(toTarget);
      controls.update();
      context.invalidate();
      return;
    }
    focusAnimation = {
      fromPosition: camera.position.clone(),
      toPosition,
      fromTarget: controls.target.clone(),
      toTarget,
      startedAt: performance.now(),
      duration,
    };
    context.invalidate();
  };

  const focusKiosk = (topicId: KidsTopicId | null) => {
    if (!topicId) {
      resetView();
      return;
    }
    const kiosk = layout.kiosks.find((candidate) => candidate.topic.id === topicId);
    if (!kiosk) {
      resetView();
      return;
    }
    focusedKioskIndex = kiosk.index;
    controls.enableRotate = false;
    controls.minDistance = 2.8;
    controls.maxDistance = 6.4;
    setRingFor(kiosk.index);
    const view = gardenFocusCamera(kiosk);
    animateCamera(
      new THREE.Vector3(view.position.x, view.position.y, view.position.z),
      new THREE.Vector3(view.target.x, view.target.y, view.target.z),
    );
  };

  const resetView = () => {
    focusedKioskIndex = null;
    controls.enableRotate = true;
    controls.minDistance = 7.2;
    controls.maxDistance = 20;
    setRingFor(null);
    const view = gardenOverviewCamera(layout);
    animateCamera(
      new THREE.Vector3(view.position.x, view.position.y, view.position.z),
      new THREE.Vector3(view.target.x, view.target.y, view.target.z),
      1050,
    );
  };

  const cancelFocus = () => {
    focusAnimation = null;
  };
  controls.addEventListener("start", cancelFocus);
  controls.addEventListener("change", context.invalidate);

  /* Frame ------------------------------------------------------------------- */
  const frame = (_delta: number, elapsed: number) => {
    if (focusAnimation) {
      const progress = Math.min(
        1,
        (performance.now() - focusAnimation.startedAt) / focusAnimation.duration,
      );
      const eased =
        progress < 0.5
          ? 4 * progress * progress * progress
          : 1 - Math.pow(-2 * progress + 2, 3) / 2;
      camera.position.lerpVectors(
        focusAnimation.fromPosition,
        focusAnimation.toPosition,
        eased,
      );
      controls.target.lerpVectors(
        focusAnimation.fromTarget,
        focusAnimation.toTarget,
        eased,
      );
      if (progress >= 1) focusAnimation = null;
    }

    controls.update();

    if (!reducedMotion) {
      const position = fireflyGeometry.getAttribute("position") as THREE.BufferAttribute;
      for (let index = 0; index < fireflyCount; index += 1) {
        const phase = fireflyPhase[index];
        position.setXYZ(
          index,
          fireflyBase[index * 3] + Math.sin(elapsed * 0.5 + phase) * 0.34,
          fireflyBase[index * 3 + 1] + Math.sin(elapsed * 0.72 + phase * 1.4) * 0.22,
          fireflyBase[index * 3 + 2] + Math.cos(elapsed * 0.43 + phase) * 0.34,
        );
      }
      position.needsUpdate = true;

      canopy.rotation.y = Math.sin(elapsed * 0.12) * 0.025;
      for (let index = 0; index < lanternSprites.length; index += 1) {
        const sprite = lanternSprites[index];
        const pulse = 0.5 + Math.sin(elapsed * 1.35 + index * 0.9) * 0.1;
        sprite.material.opacity = pulse;
        sprite.scale.setScalar(0.78 + pulse * 0.22);
      }
      if (hoverOutline.visible) {
        (hoverOutline.material as THREE.MeshBasicMaterial).opacity =
          0.62 + Math.sin(elapsed * 4.2) * 0.24;
      }
      if (focusRing.visible) {
        const pulse = 1 + Math.sin(elapsed * 2.1) * 0.035;
        focusRing.scale.set(pulse, pulse, pulse);
        (focusRing.material as THREE.MeshBasicMaterial).opacity =
          0.45 + Math.sin(elapsed * 2.1) * 0.12;
      }
      stars.rotation.y = elapsed * 0.006;
    }

    renderer.render(scene, camera);
  };

  const resize = (width: number, height: number) => {
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  };

  const dispose = () => {
    canvas.removeEventListener("pointermove", onPointerMove);
    canvas.removeEventListener("pointerleave", onPointerLeave);
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointerup", onPointerUp);
    canvas.removeEventListener("pointercancel", onPointerCancel);
    controls.removeEventListener("start", cancelFocus);
    controls.removeEventListener("change", context.invalidate);
    controls.dispose();

    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (mesh.geometry) geometries.add(mesh.geometry);
      const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(material)) {
        for (const item of material) materials.add(item);
      } else if (material) {
        materials.add(material);
      }
      const points = object as THREE.Points;
      if (points.geometry) geometries.add(points.geometry);
      if (points.material) materials.add(points.material as THREE.Material);
      const sprite = object as THREE.Sprite;
      if (sprite.material) materials.add(sprite.material);
    });
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value && (value as THREE.Texture).isTexture) {
          textures.add(value as THREE.Texture);
        }
      }
      material.dispose();
    }
    for (const texture of textures) texture.dispose();
    for (const geometry of geometries) geometry.dispose();
    for (const texture of plaqueTextures) texture.dispose();
    glow.dispose();
    ornament.dispose();
    scene.clear();
    kioskBookMesh.clear();
    kioskQuaternions.clear();
    lanternSprites.length = 0;
  };

  return {
    frame,
    resize,
    dispose,
    focusKiosk,
    resetView,
    setMotion(motion) {
      reducedMotion = motion === "reduced";
      controls.enableDamping = !reducedMotion;
      if (reducedMotion) focusAnimation = null;
      context.invalidate();
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Component                                                                   */
/* -------------------------------------------------------------------------- */

export function KidsStoryGarden3D({
  paused = false,
  seenIds,
  storyOfTheDay,
  onOpenStory,
  onOpenActivity,
}: KidsStoryGarden3DProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<GardenSceneController | null>(null);
  const runtimeRef = useRef<ThreeRuntime | null>(null);
  const effectiveMotion = useEffectiveMotion();
  const layout = useMemo(() => buildKidsStoryGarden(), []);
  const callbacksRef = useRef<SceneCallbacks>({
    onHoverBook: () => undefined,
    onHoverKiosk: () => undefined,
    onSelectKiosk: () => undefined,
    onOpenStory: () => undefined,
  });

  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [focusedId, setFocusedId] = useState<KidsTopicId | null>(null);
  const [hover, setHover] = useState<HoverState | null>(null);
  const [announcement, setAnnouncement] = useState("");

  callbacksRef.current.onHoverBook = (book, x, y) => {
    setHover(book ? { kind: "book", book, x, y } : null);
  };
  callbacksRef.current.onHoverKiosk = (kiosk, x, y) => {
    if (kiosk) setHover({ kind: "kiosk", kiosk, x, y });
    else setHover((current) => (current?.kind === "kiosk" ? null : current));
  };
  callbacksRef.current.onSelectKiosk = (kiosk) => {
    if (!kiosk) {
      setFocusedId(null);
      setAnnouncement("عادت الكاميرا إلى الحديقة كاملة.");
      return;
    }
    setFocusedId(kiosk.topic.id);
    setAnnouncement(
      `فُتح جناح ${kiosk.topic.labelAr}، وفيه ${kiosk.bookCount} حكاية مسجلة.`,
    );
  };
  callbacksRef.current.onOpenStory = (story) => onOpenStory(story);

  useEffect(() => {
    if (!hostRef.current) return undefined;
    let disposed = false;
    let runtime: ThreeRuntime | null = null;

    const start = () => {
      if (disposed || !hostRef.current) return;
      runtime = new ThreeRuntime({
        host: hostRef.current,
        adapter: {
          build: (context) => {
            const controller = createGardenScene(context, layout, callbacksRef.current);
            controllerRef.current = controller;
            return controller;
          },
        },
        active: true,
        paused: false,
        motion: effectiveMotion,
        onStateChange: (state) => {
          if (state === "running" || state === "paused") {
            setReady(true);
            setFailed(false);
          }
          if (state === "context-lost" || state === "fallback") {
            setReady(true);
            setFailed(true);
          }
        },
        onFallback: () => {
          setReady(true);
          setFailed(true);
        },
        onContextRestored: () => {
          setFailed(false);
          setReady(true);
        },
      });
      runtimeRef.current = runtime;
      void runtime.start();
    };

    if (document.fonts?.status === "loaded") start();
    else void document.fonts.ready.then(start);

    return () => {
      disposed = true;
      runtime?.stop();
      runtimeRef.current = null;
      controllerRef.current = null;
    };
  }, [effectiveMotion, layout]);

  useEffect(() => {
    runtimeRef.current?.setPaused(paused);
  }, [paused]);

  useEffect(() => {
    if (!ready) return;
    controllerRef.current?.focusKiosk(focusedId);
  }, [focusedId, ready]);

  useEffect(() => {
    if (!focusedId) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFocusedId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [focusedId]);

  const focusedKiosk = useMemo(
    () => layout.kiosks.find((kiosk) => kiosk.topic.id === focusedId) ?? null,
    [focusedId, layout.kiosks],
  );

  const scrollToIndex = () => {
    document.getElementById("kids-garden-index")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div
      className={styles.scene}
      data-visual="kids-story-garden-3d"
      data-garden-state={!ready ? "loading" : failed ? "fallback" : "ready"}
    >
      <div ref={hostRef} className={styles.canvasHost} aria-hidden="true" />
      <div className={styles.vignette} aria-hidden="true" />

      <div className={styles.topBar}>
        <div className={styles.identity}>
          <span className={styles.eyebrow}>
            <Sparkles size={12} aria-hidden="true" /> حديقة الحكايات
          </span>
          <strong className={styles.title}>
            {focusedKiosk ? focusedKiosk.topic.labelAr : "شجرة الحكايات"}
          </strong>
          <span className={styles.subtitle}>
            {focusedKiosk
              ? `${focusedKiosk.bookCount} حكاية مسجلة على رفّ هذا الجناح`
              : `${layout.kioskCount} جناحًا · ${layout.bookCount} حكاية من فهرس الأطفال`}
          </span>
        </div>
        <div className={styles.actions}>
          {storyOfTheDay ? (
            <button
              type="button"
              className={styles.todayButton}
              onClick={() => onOpenStory(storyOfTheDay)}
            >
              <Star size={14} aria-hidden="true" /> حكاية اليوم
            </button>
          ) : null}
          {focusedId ? (
            <button
              type="button"
              className={styles.roundButton}
              onClick={() => setFocusedId(null)}
              aria-label="العودة إلى الحديقة كاملة"
            >
              <RotateCcw size={16} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      <p className={styles.hint}>
        <Compass size={13} aria-hidden="true" />
        <span className={styles.hintDesktop}>
          اسحب لتدوير الحديقة · مرّر للاقتراب · اضغط جناحًا أو كتابًا
        </span>
        <span className={styles.hintMobile}>
          اضغط جناحًا لفتح رفّه، ثم اختر حكاية من القائمة
        </span>
      </p>

      {hover ? (
        <div
          className={styles.hoverCard}
          style={{ left: hover.x, top: hover.y }}
          aria-hidden="true"
        >
          {hover.kind === "book" ? (
            <>
              <span className={styles.hoverEyebrow}>{hover.book.story.titleAr}</span>
              <strong>{ageBandLabel(hover.book.story.ageBand)}</strong>
              <small>
                {layout.kiosks.find((kiosk) => kiosk.topic.id === hover.book.topicId)?.topic.labelAr}
                {" · "}اضغط لفتح الحكاية
              </small>
            </>
          ) : (
            <>
              <span className={styles.hoverEyebrow}>{hover.kiosk.topic.labelAr}</span>
              <strong>{hover.kiosk.bookCount} حكاية على الرف</strong>
              <small>اضغط لفتح الجناح</small>
            </>
          )}
        </div>
      ) : null}

      {!ready ? (
        <div className={styles.loading} role="status">
          <Loader2 size={20} className={styles.spin} aria-hidden="true" />
          <span>تُفتح الحديقة…</span>
        </div>
      ) : null}

      {failed ? (
        <div className={styles.fallbackPanel} role="status">
          <MousePointer2 size={20} aria-hidden="true" />
          <strong>تعذّر تشغيل المشهد ثلاثي الأبعاد في هذا المتصفح</strong>
          <p>
            فهرس الحكايات الكامل أسفل الصفحة يعمل دون WebGL، وفيه كل الأجنحة
            والحكايات المسجلة.
          </p>
          <button type="button" onClick={scrollToIndex}>
            اذهب إلى فهرس الحكايات
          </button>
        </div>
      ) : null}

      {focusedKiosk ? (
        <section className={styles.tray} aria-label={`حكايات ${focusedKiosk.topic.labelAr}`}>
          <header className={styles.trayHead}>
            <div>
              <span className={styles.trayEyebrow}>
                {focusedKiosk.bookCount} حكاية · جناح {focusedKiosk.index + 1}
              </span>
              <h3>{focusedKiosk.topic.labelAr}</h3>
              <p>{focusedKiosk.topic.descriptionAr}</p>
            </div>
            <button
              type="button"
              className={styles.trayClose}
              onClick={() => setFocusedId(null)}
              aria-label="إغلاق الجناح"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </header>

          {focusedKiosk.books.length > 0 ? (
            <ul className={styles.trayList}>
              {focusedKiosk.books.map((book) => {
                const seen = seenIds.includes(book.story.adaptationId);
                return (
                  <li key={book.story.adaptationId}>
                    <button
                      type="button"
                      className={styles.storyButton}
                      data-seen={seen}
                      onClick={() => onOpenStory(book.story)}
                    >
                      <span className={styles.storyTitle}>{book.story.titleAr}</span>
                      <small>
                        {ageBandLabel(book.story.ageBand)}
                        {seen ? " · فُتحت على هذا الجهاز" : ""}
                      </small>
                      <BookOpen size={14} aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className={styles.trayEmpty}>
              لا تكييفات مسجلة في هذا الجناح بعد؛ النشاط المحلي متاح.
            </p>
          )}

          {focusedKiosk.topic.activity ? (
            <button
              type="button"
              className={styles.activityButton}
              onClick={() => onOpenActivity(focusedKiosk.topic)}
            >
              <Gamepad2 size={15} aria-hidden="true" />
              افتح {focusedKiosk.topic.labelAr}
            </button>
          ) : null}
        </section>
      ) : null}

      <nav className={styles.rail} aria-label="أجنحة حديقة الحكايات">
        <div className={styles.railTrack}>
          <button
            type="button"
            className={!focusedId ? styles.railActive : styles.railChip}
            aria-pressed={!focusedId}
            onClick={() => setFocusedId(null)}
          >
            <Trees size={14} aria-hidden="true" />
            كل الحديقة
          </button>
          {layout.kiosks.map((kiosk) => (
            <button
              key={kiosk.topic.id}
              type="button"
              className={focusedId === kiosk.topic.id ? styles.railActive : styles.railChip}
              aria-pressed={focusedId === kiosk.topic.id}
              onClick={() => {
                setFocusedId(kiosk.topic.id);
                setAnnouncement(
                  `فُتح جناح ${kiosk.topic.labelAr}، وفيه ${kiosk.bookCount} حكاية مسجلة.`,
                );
              }}
            >
              <span
                className={styles.railDot}
                style={{ background: kiosk.palette.accentCss }}
                aria-hidden="true"
              />
              {kiosk.topic.labelAr}
              <small>{kiosk.bookCount}</small>
            </button>
          ))}
        </div>
      </nav>

      <p className={styles.srOnly} aria-live="polite">
        {announcement}
      </p>
      <p className={styles.dataNote}>
        المحتوى من فهرس تكييفات الأطفال المحكوم؛ العمارة والنجوم والفراشات زخرفية.
      </p>
      <span className={styles.srOnly}>
        <ArrowLeft aria-hidden="true" /> للعودة إلى واحة الأطفال استخدم رابط
        «واحة الأطفال» أعلى الصفحة.
      </span>
    </div>
  );
}
