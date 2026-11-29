import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  DoorOpen,
  Eye,
  Layers3,
  LocateFixed,
  Move3d,
  X,
} from "lucide-react";
import { Link } from "wouter";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  canReadTextInside,
  displayAuthor,
  displayTitle,
  hashWorkId,
  type CatalogWork,
} from "@/visual-golden/services/catalog-library";
import { categoryLabel } from "@/visual-golden/services/library-catalog-presentation";
import {
  ThreeRuntime,
  type ThreeRuntimeContext,
  type ThreeSceneHandle,
} from "@/visual-golden/components/three/three-runtime";
import { useEffectiveMotion } from "@/visual-golden/lib/institution/effective-motion";
import {
  buildLibraryHallShelves,
  type LibraryHallDefinition,
  type LibraryHallShelf,
} from "@/visual-golden/services/library-3d";
import {
  layoutStackBands,
  pickStack,
  stackBandHeight,
  stackSlot,
  STACK_GEOMETRY,
  type StackBand,
  type StackHit,
} from "@/visual-golden/services/library-stacks";
import styles from "./Library3D.module.css";

interface Library3DProps {
  works: CatalogWork[];
  lang: "ar" | "en" | "fr" | "ur";
  paused?: boolean;
  onOpenWork: (work: CatalogWork) => void;
  onBrowseShelves: (category?: string) => void;
}

interface HoverState {
  work: CatalogWork;
  x: number;
  y: number;
}

interface LibrarySceneController extends ThreeSceneHandle {
  focusHall: (index: number) => void;
  resetView: () => void;
  pullBookForward: (work: CatalogWork | null) => void;
}

interface SceneCallbacks {
  onHover: (work: CatalogWork | null, x: number, y: number) => void;
  onSelect: (work: CatalogWork | null) => void;
}

const RAIL_PAGE_SIZE = 60;
const ARCH_RIBS = [-10.4, -5.2, 0, 5.2, 10.4];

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
  return texture;
}

function woodTexture() {
  return canvasTexture(512, 1024, (ctx) => {
    const random = seededRandom(11);
    const gradient = ctx.createLinearGradient(0, 0, 512, 0);
    gradient.addColorStop(0, "#2a1a0c");
    gradient.addColorStop(0.35, "#4a3018");
    gradient.addColorStop(0.62, "#382410");
    gradient.addColorStop(1, "#1b1007");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 512, 1024);
    for (let index = 0; index < 260; index += 1) {
      const x = random() * 512;
      const alpha = 0.025 + random() * 0.075;
      ctx.strokeStyle = `rgba(${random() > 0.5 ? "244, 208, 150" : "4, 2, 1"}, ${alpha})`;
      ctx.lineWidth = 0.6 + random() * 2.2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      for (let y = 0; y <= 1024; y += 80) {
        ctx.lineTo(x + Math.sin(y * 0.007 + index) * (1.5 + random() * 5), y);
      }
      ctx.stroke();
    }
  });
}

function leatherTexture() {
  return canvasTexture(512, 1024, (ctx) => {
    const random = seededRandom(77);
    // Base leather gradient: dark brown to worn tan
    const gradient = ctx.createLinearGradient(0, 0, 512, 1024);
    gradient.addColorStop(0, "#3d2a18");
    gradient.addColorStop(0.4, "#5d4037");
    gradient.addColorStop(0.7, "#4a3728");
    gradient.addColorStop(1, "#2a1b0e");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 512, 1024);
    // Leather grain: fine random scratches and grain variation
    for (let index = 0; index < 400; index += 1) {
      const x = random() * 512;
      const y = random() * 1024;
      const len = 2 + random() * 12;
      const alpha = 0.03 + random() * 0.08;
      ctx.strokeStyle = `rgba(120, 80, 50, ${alpha})`;
      ctx.lineWidth = 0.4 + random() * 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(random() * Math.PI * 2) * len, y + Math.sin(random() * Math.PI * 2) * len);
      ctx.stroke();
    }
    // Scuff marks
    for (let index = 0; index < 60; index += 1) {
      const x = random() * 512;
      const y = random() * 1024;
      const r = 4 + random() * 20;
      const alpha = 0.05 + random() * 0.1;
      ctx.fillStyle = `rgba(100, 70, 40, ${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Edge wear
    for (let index = 0; index < 30; index += 1) {
      const x = random() * 512;
      const y = random() * 1024;
      const alpha = 0.1 + random() * 0.15;
      ctx.fillStyle = `rgba(160, 120, 80, ${alpha})`;
      ctx.fillRect(x, y, 3 + random() * 6, 1 + random() * 3);
    }
    // Page edges: cream bands at top and bottom of spine
    ctx.fillStyle = "rgba(220, 210, 180, 0.85)";
    ctx.fillRect(0, 0, 512, 14);
    ctx.fillRect(0, 1024 - 14, 512, 14);
    // Page edge wear
    for (let index = 0; index < 20; index += 1) {
      const x = random() * 512;
      const alpha = 0.3 + random() * 0.4;
      ctx.fillStyle = `rgba(200, 180, 140, ${alpha})`;
      ctx.fillRect(x, 0, 3 + random() * 8, 8);
      ctx.fillRect(x, 1024 - 8, 3 + random() * 8, 8);
    }
  });
}

function stoneTexture() {
  const texture = canvasTexture(512, 512, (ctx) => {
    const random = seededRandom(29);
    ctx.fillStyle = "#161a13";
    ctx.fillRect(0, 0, 512, 512);
    const cell = 128;
    for (let row = 0; row < 4; row += 1) {
      for (let column = 0; column < 4; column += 1) {
        const shade = 24 + Math.floor(random() * 12);
        ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade - 2})`;
        ctx.fillRect(column * cell + 3, row * cell + 3, cell - 6, cell - 6);
        for (let speck = 0; speck < 34; speck += 1) {
          const alpha = 0.02 + random() * 0.045;
          ctx.fillStyle = random() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
          ctx.fillRect(column * cell + random() * cell, row * cell + random() * cell, 1 + random() * 3, 1 + random() * 3);
        }
      }
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(5, 10);
  return texture;
}

function plasterTexture() {
  const texture = canvasTexture(512, 512, (ctx) => {
    const random = seededRandom(53);
    ctx.fillStyle = "#20251c";
    ctx.fillRect(0, 0, 512, 512);
    for (let index = 0; index < 1800; index += 1) {
      const alpha = 0.012 + random() * 0.035;
      ctx.fillStyle = random() > 0.55 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
      ctx.fillRect(random() * 512, random() * 512, 1 + random() * 4, 1 + random() * 4);
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 3);
  return texture;
}

function carpetTexture() {
  const texture = canvasTexture(512, 1024, (ctx) => {
    ctx.fillStyle = "#09291f";
    ctx.fillRect(0, 0, 512, 1024);
    ctx.strokeStyle = "rgba(212, 160, 23, 0.62)";
    ctx.lineWidth = 6;
    ctx.strokeRect(28, 26, 456, 972);
    ctx.strokeStyle = "rgba(232, 197, 71, 0.24)";
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 46, 416, 932);
    for (let y = 100; y < 960; y += 84) {
      ctx.save();
      ctx.translate(256, y);
      ctx.strokeStyle = "rgba(212, 160, 23, 0.2)";
      ctx.lineWidth = 2;
      for (let index = 0; index < 8; index += 1) {
        ctx.beginPath();
        ctx.moveTo(0, -28);
        ctx.lineTo(20, 0);
        ctx.lineTo(0, 28);
        ctx.lineTo(-20, 0);
        ctx.closePath();
        ctx.stroke();
        ctx.rotate(Math.PI / 4);
      }
      ctx.restore();
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 4);
  return texture;
}

function mashrabiyaTexture() {
  return canvasTexture(512, 512, (ctx) => {
    const gradient = ctx.createRadialGradient(256, 250, 20, 256, 256, 350);
    gradient.addColorStop(0, "#f5d489");
    gradient.addColorStop(0.24, "#b47a20");
    gradient.addColorStop(0.62, "#4a2c0a");
    gradient.addColorStop(1, "#160d04");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = "rgba(255, 232, 170, 0.55)";
    ctx.lineWidth = 3;
    for (let row = -1; row < 8; row += 1) {
      for (let column = -1; column < 8; column += 1) {
        const cx = column * 74 + (row % 2 === 0 ? 37 : 0);
        const cy = row * 64;
        ctx.beginPath();
        for (let point = 0; point < 8; point += 1) {
          const angle = (point * Math.PI) / 4 + Math.PI / 8;
          const x = cx + Math.cos(angle) * 34;
          const y = cy + Math.sin(angle) * 34;
          if (point === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
  });
}

function plaqueTexture(
  hall: LibraryHallDefinition,
  total: number,
  readable: number,
  lang: "ar" | "en" | "fr" | "ur",
) {
  return canvasTexture(1024, 256, (ctx) => {
    ctx.fillStyle = "#06100c";
    ctx.fillRect(0, 0, 1024, 256);
    const gradient = ctx.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, "rgba(212, 160, 23, 0.16)");
    gradient.addColorStop(0.5, "rgba(0, 0, 0, 0)");
    gradient.addColorStop(1, "rgba(212, 160, 23, 0.08)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1024, 256);
    ctx.strokeStyle = "rgba(232, 197, 71, 0.65)";
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, 996, 228);
    ctx.strokeStyle = "rgba(232, 197, 71, 0.24)";
    ctx.lineWidth = 2;
    ctx.strokeRect(28, 28, 968, 200);

    const drawStar = (cx: number, cy: number, radius: number) => {
      ctx.beginPath();
      for (let point = 0; point < 16; point += 1) {
        const angle = (point * Math.PI) / 8 - Math.PI / 2;
        const r = point % 2 === 0 ? radius : radius * 0.44;
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        if (point === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    };
    ctx.strokeStyle = "rgba(232, 197, 71, 0.7)";
    ctx.lineWidth = 3;
    drawStar(104, 128, 44);
    drawStar(920, 128, 44);

    ctx.direction = "rtl";
    ctx.textAlign = "center";
    ctx.fillStyle = "#f3df9a";
    ctx.font = '700 72px "Amiri", "Traditional Arabic", "Noto Naskh Arabic", serif';
    ctx.fillText(lang === "ar" ? hall.titleAr : hall.titleEn, 512, 96);
    ctx.fillStyle = "rgba(246, 239, 220, 0.6)";
    ctx.font = '600 24px "Cairo", "Segoe UI", sans-serif';
    ctx.fillText(lang === "ar" ? hall.titleEn.toUpperCase() : hall.titleAr, 512, 132);
    ctx.fillStyle = "rgba(232, 197, 71, 0.86)";
    ctx.font = '700 28px "Cairo", "Segoe UI", sans-serif';
    const count = new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US").format(total);
    ctx.fillText(
      lang === "ar"
        ? `${count} عملاً على هذا الجدار`
        : `${count} works on this wall`,
      512,
      178,
    );
    if (readable > 0) {
      const readableCount = new Intl.NumberFormat(
        lang === "ar" ? "ar-EG" : "en-US",
      ).format(readable);
      ctx.fillStyle = "rgba(246, 239, 220, 0.72)";
      ctx.font = '600 22px "Cairo", "Segoe UI", sans-serif';
      ctx.fillText(
        lang === "ar"
          ? `${readableCount} منها بنص قابل للقراءة داخل المنصة`
          : `${readableCount} cleared for in-app reading`,
        512,
        218,
      );
    }
  });
}

function entrancePlaqueTexture(lang: "ar" | "en" | "fr" | "ur") {
  return canvasTexture(1024, 192, (ctx) => {
    ctx.clearRect(0, 0, 1024, 192);
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(243, 223, 154, 0.94)";
    ctx.font = '700 74px "Amiri", "Traditional Arabic", serif';
    ctx.fillText(lang === "ar" ? "المكتبة الكبرى" : "THE GRAND LIBRARY", 512, 92);
    ctx.fillStyle = "rgba(232, 197, 71, 0.6)";
    ctx.font = '600 26px "Cairo", "Segoe UI", sans-serif';
    ctx.fillText(lang === "ar" ? "THE GRAND LIBRARY" : "المكتبة الكبرى", 512, 140);
  });
}

/* -------------------------------------------------------------------------- */
/* Geometry                                                                    */
/* -------------------------------------------------------------------------- */

function archShape(width: number, height: number) {
  const radius = width / 2;
  const spring = height - radius;
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(width / 2, spring);
  shape.absarc(0, spring, radius, 0, Math.PI, false);
  shape.lineTo(-width / 2, 0);
  shape.closePath();
  return shape;
}

/* -------------------------------------------------------------------------- */
/* Scene                                                                       */
/* -------------------------------------------------------------------------- */

function createLibraryScene(
  context: ThreeRuntimeContext,
  shelves: LibraryHallShelf[],
  lang: "ar" | "en" | "fr" | "ur",
  callbacks: SceneCallbacks,
): LibrarySceneController {
  const { renderer } = context;
  let reducedMotion = context.motion === "reduced";

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070b08);
  scene.fog = new THREE.FogExp2(0x070b08, 0.017);

  const camera = new THREE.PerspectiveCamera(54, 1, 0.1, 70);
  camera.position.set(0, 2.42, 7.2);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 2.05, -2.5);
  controls.enableDamping = !reducedMotion;
  controls.dampingFactor = 0.055;
  controls.enablePan = false;
  controls.minDistance = 2.1;
  controls.maxDistance = 8.6;
  controls.minPolarAngle = 0.72;
  controls.maxPolarAngle = Math.PI / 2 - 0.04;
  controls.rotateSpeed = -0.42;
  controls.zoomSpeed = 0.7;

  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  const textures: THREE.Texture[] = [];
  let disposed = false;
  let detachInteraction = () => undefined;
  const disposeScene = () => {
    if (disposed) return;
    disposed = true;
    detachInteraction();
    controls.dispose();
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    scene.traverse((object) => {
      if (
        object instanceof THREE.Mesh ||
        object instanceof THREE.LineSegments ||
        object instanceof THREE.Points
      ) {
        geometries.add(object.geometry);
        const material = object.material;
        if (Array.isArray(material)) material.forEach((item) => materials.add(item));
        else materials.add(material);
      }
    });
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
    textures.forEach((texture) => texture.dispose());
  };
  // If a later geometry allocation throws, the runtime can still release the
  // partially-built scene through this registration.
  context.registerDisposable(disposeScene);

  const wood = woodTexture();
  const stone = stoneTexture();
  const plaster = plasterTexture();
  const carpet = carpetTexture();
  const mashrabiya = mashrabiyaTexture();
  const leather = leatherTexture();
  textures.push(wood, stone, plaster, carpet, mashrabiya, leather);

  const woodMaterial = new THREE.MeshStandardMaterial({
    map: wood,
    color: 0x8a6238,
    roughness: 0.62,
    metalness: 0.1,
  });
  const darkWoodMaterial = new THREE.MeshStandardMaterial({
    map: wood,
    color: 0x4b3620,
    roughness: 0.7,
    metalness: 0.06,
  });
  const goldMaterial = new THREE.MeshStandardMaterial({
    color: 0xc9a227,
    roughness: 0.28,
    metalness: 0.88,
    emissive: 0x2a1b00,
    emissiveIntensity: 0.45,
  });
  const brassMaterial = new THREE.MeshStandardMaterial({
    color: 0x8f6c2c,
    roughness: 0.38,
    metalness: 0.82,
  });
  const wallMaterial = new THREE.MeshStandardMaterial({
    map: plaster,
    color: 0x5c6352,
    roughness: 0.94,
    metalness: 0.02,
  });
  const stoneMaterial = new THREE.MeshStandardMaterial({
    map: stone,
    color: 0x73786a,
    roughness: 0.85,
    metalness: 0.04,
  });
  const carpetMaterial = new THREE.MeshStandardMaterial({
    map: carpet,
    color: 0xb8b2a0,
    roughness: 0.95,
    metalness: 0.01,
  });
  const bookMaterial = new THREE.MeshStandardMaterial({
    map: leather,
    color: 0xffffff,
    roughness: 0.75,
    metalness: 0.05,
  });

  // Shell ------------------------------------------------------------------
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 26), stoneMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const runner = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 20.5), carpetMaterial);
  runner.rotation.x = -Math.PI / 2;
  runner.position.set(0, 0.012, 0);
  runner.receiveShadow = true;
  scene.add(runner);

  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 5.8), wallMaterial);
    wall.rotation.y = side * (Math.PI / 2);
    wall.position.set(side * 5.98, 2.9, 0);
    wall.receiveShadow = true;
    scene.add(wall);

    const wainscot = new THREE.Mesh(
      new THREE.BoxGeometry(26, 1.22, 0.12),
      darkWoodMaterial,
    );
    wainscot.position.set(side * 5.88, 0.61, 0);
    wainscot.receiveShadow = true;
    scene.add(wainscot);

    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(26, 0.045, 0.18),
      goldMaterial,
    );
    rail.position.set(side * 5.8, 1.24, 0);
    scene.add(rail);

    const cornice = new THREE.Mesh(
      new THREE.BoxGeometry(26, 0.16, 0.3),
      darkWoodMaterial,
    );
    cornice.position.set(side * 5.86, 5.45, 0);
    scene.add(cornice);
  }

  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 26),
    new THREE.MeshStandardMaterial({ color: 0x10140e, roughness: 0.98 }),
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 5.8;
  scene.add(ceiling);

  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(12, 5.8), wallMaterial);
  backWall.position.set(0, 2.9, -12.98);
  backWall.receiveShadow = true;
  scene.add(backWall);

  const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(12, 5.8), wallMaterial);
  frontWall.rotation.y = Math.PI;
  frontWall.position.set(0, 2.9, 12.98);
  scene.add(frontWall);

  // Focal arch at the far end ------------------------------------------------
  const archGeometry = new THREE.ShapeGeometry(archShape(4.2, 5.0), 48);
  const arch = new THREE.Mesh(
    archGeometry,
    new THREE.MeshBasicMaterial({
      map: mashrabiya,
      color: 0xffe6ae,
      toneMapped: false,
    }),
  );
  arch.position.set(0, 0.34, -12.92);
  scene.add(arch);

  const archOutline = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.ShapeGeometry(archShape(4.34, 5.12), 48)),
    new THREE.LineBasicMaterial({ color: 0xd4a017, transparent: true, opacity: 0.75 }),
  );
  archOutline.position.set(0, 0.28, -12.9);
  scene.add(archOutline);

  const archLight = new THREE.PointLight(0xffd58c, 26, 17, 2);
  archLight.position.set(0, 2.4, -11.6);
  scene.add(archLight);

  const entrancePlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(6.4, 1.2),
    new THREE.MeshBasicMaterial({
      map: entrancePlaqueTexture(lang),
      transparent: true,
      toneMapped: false,
    }),
  );
  entrancePlaque.position.set(0, 5.05, -12.9);
  scene.add(entrancePlaque);
  textures.push(entrancePlaque.material.map as THREE.Texture);

  // Architectural ribs ------------------------------------------------------
  for (const z of ARCH_RIBS) {
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(5.65, 0.1, 8, 40, Math.PI),
      darkWoodMaterial,
    );
    rib.position.set(0, 0.1, z);
    scene.add(rib);

    const trim = new THREE.Mesh(
      new THREE.TorusGeometry(5.48, 0.015, 6, 40, Math.PI),
      goldMaterial,
    );
    trim.position.set(0, 0.1, z);
    scene.add(trim);
  }

  // Chandeliers -------------------------------------------------------------
  for (const z of [-6.2, 3.2]) {
    const chain = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 1.5, 6),
      brassMaterial,
    );
    chain.position.set(0, 5.0, z);
    scene.add(chain);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.035, 8, 32),
      brassMaterial,
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 4.22, z);
    scene.add(ring);

    for (let index = 0; index < 8; index += 1) {
      const angle = (index * Math.PI) / 4;
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xffe2a4, toneMapped: false }),
      );
      bulb.position.set(Math.cos(angle) * 0.62, 4.25, z + Math.sin(angle) * 0.62);
      scene.add(bulb);
    }

    const light = new THREE.PointLight(0xffd18a, 18, 14, 2);
    light.position.set(0, 3.95, z);
    scene.add(light);
  }

  // Reading table -----------------------------------------------------------
  // A plain warm walnut rather than the near-black architectural wood, so the
  // table reads as a lit surface under the lamps instead of a dark void.
  const tableMaterial = new THREE.MeshStandardMaterial({
    color: 0x9a6a3c,
    roughness: 0.44,
    metalness: 0.06,
    emissive: 0x241407,
    emissiveIntensity: 0.32,
  });
  const tableTop = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, 0.065, 0.82),
    tableMaterial,
  );
  tableTop.position.set(0, 0.68, -1.55);
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  scene.add(tableTop);

  for (const x of [-0.86, 0.86]) {
    for (const z of [-1.82, -1.28]) {
      const leg = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.66, 0.08),
        darkWoodMaterial,
      );
      leg.position.set(x, 0.33, z);
      scene.add(leg);
    }
  }

  for (const x of [-0.52, 0.52]) {
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.05, 0.62, 10),
      brassMaterial,
    );
    stem.position.set(x, 1.01, -1.55);
    scene.add(stem);
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.2, 20, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0x184a38,
        roughness: 0.5,
        metalness: 0.25,
        emissive: 0x2a6b4c,
        emissiveIntensity: 0.55,
        side: THREE.DoubleSide,
      }),
    );
    shade.position.set(x, 1.43, -1.55);
    scene.add(shade);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffe4ad, toneMapped: false }),
    );
    bulb.position.set(x, 1.32, -1.55);
    scene.add(bulb);
    const lampLight = new THREE.PointLight(0xffc87a, 9, 5.5, 2);
    lampLight.position.set(x, 1.34, -1.55);
    scene.add(lampLight);
  }

  // Stack walls -------------------------------------------------------------
  // Every titled catalog work stands on these shelves. Halls are continuous
  // runs of shelving sized from their real catalog counts, so the arcade shows
  // the whole catalog instead of a readable-only excerpt. Readable works come
  // first in each run and carry a gold spine band; catalog records are shelved
  // in a muted binding and never pretend to be openable.
  const bands = layoutStackBands(shelves);
  const bookMeshes: THREE.InstancedMesh[] = [];
  const bandMeshByHall = new Map<number, THREE.InstancedMesh>();
  const stackGeometry = new THREE.BoxGeometry(1, 1, 1);
  const stackMatrix = new THREE.Matrix4();
  const stackPosition = new THREE.Vector3();
  const stackQuaternion = new THREE.Quaternion();
  const stackScale = new THREE.Vector3();

  for (const band of bands) {
    const length = band.zEnd - band.zStart;
    const height = stackBandHeight(band);
    const shelf = shelves[band.hallIndex];

    const back = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, height + 0.18, length + 0.1),
      darkWoodMaterial,
    );
    back.position.set(
      band.side * (STACK_GEOMETRY.wallX - 0.02),
      STACK_GEOMETRY.baseY + height / 2,
      band.centerZ,
    );
    back.receiveShadow = true;
    scene.add(back);

    for (const z of [band.zStart, band.zEnd]) {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, height + 0.22, 0.1),
        woodMaterial,
      );
      post.position.set(
        band.side * (STACK_GEOMETRY.wallX - 0.23),
        STACK_GEOMETRY.baseY + height / 2,
        z,
      );
      post.castShadow = true;
      scene.add(post);
    }

    for (let row = 0; row < band.rows; row += 1) {
      const shelfY = STACK_GEOMETRY.baseY + row * band.rowPitch;
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(0.52, 0.035, length + 0.04),
        woodMaterial,
      );
      board.position.set(
        band.side * (STACK_GEOMETRY.wallX - 0.26),
        shelfY - 0.028,
        band.centerZ,
      );
      board.receiveShadow = true;
      scene.add(board);

      const lip = new THREE.Mesh(
        new THREE.BoxGeometry(0.02, 0.012, length + 0.02),
        goldMaterial,
      );
      lip.position.set(
        band.side * (STACK_GEOMETRY.wallX - 0.5),
        shelfY + 0.004,
        band.centerZ,
      );
      scene.add(lip);
    }

    const count = band.works.length;
    const bookMesh = new THREE.InstancedMesh(stackGeometry, bookMaterial, count);
    bookMesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    bookMesh.frustumCulled = true;
    bookMesh.receiveShadow = true;
    bookMesh.userData.hallIndex = band.hallIndex;

    const readableMesh = new THREE.InstancedMesh(
      stackGeometry,
      goldMaterial,
      Math.max(0, band.readableCount),
    );
    readableMesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    readableMesh.frustumCulled = true;

    for (let index = 0; index < count; index += 1) {
      const work = band.works[index];
      const slot = stackSlot(band, index);
      const seed = hashWorkId(work.id);

      stackPosition.set(slot.x, slot.y, slot.z);
      stackScale.set(
        STACK_GEOMETRY.bookDepth,
        band.bookHeight,
        band.bookWidth,
      );
      stackMatrix.compose(stackPosition, stackQuaternion, stackScale);
      bookMesh.setMatrixAt(index, stackMatrix);

      const color = new THREE.Color();
      color.setHSL(
        (seed % 360) / 360,
        0.32 + ((seed >>> 5) % 22) / 100,
        0.2 + ((seed >>> 10) % 14) / 100,
      );
      color.offsetHSL(0, -0.14, 0);
      if (index < band.readableCount) {
        // The readable copy is the same book, lit by the reading room.
        color.offsetHSL(0, 0.06, 0.16);
      }
      bookMesh.setColorAt(index, color);

      if (index < band.readableCount) {
        stackPosition.set(
          slot.x - band.side * (STACK_GEOMETRY.bookDepth / 2 + 0.007),
          slot.y + band.bookHeight * 0.26,
          slot.z,
        );
        stackScale.set(0.014, 0.024, band.bookWidth * 0.82);
        stackMatrix.compose(stackPosition, stackQuaternion, stackScale);
        readableMesh.setMatrixAt(index, stackMatrix);
      }
    }
    if (bookMesh.instanceColor) bookMesh.instanceColor.needsUpdate = true;
    bookMesh.instanceMatrix.needsUpdate = true;
    readableMesh.instanceMatrix.needsUpdate = true;

    scene.add(bookMesh);
    if (band.readableCount > 0) scene.add(readableMesh);
    bookMeshes.push(bookMesh);
    bandMeshByHall.set(band.hallIndex, bookMesh);

    // Hall plaque above the run
    const plaqueMap = plaqueTexture(
      shelf.hall,
      shelf.catalogTotal,
      shelf.total,
      lang,
    );
    textures.push(plaqueMap);
    const plaqueWidth = Math.min(length * 0.78, 3.4);
    const plaqueHeight = plaqueWidth * 0.22;
    const plaqueY = Math.min(
      STACK_GEOMETRY.baseY + height + 0.52,
      STACK_GEOMETRY.topY - 0.18,
    );
    const plaqueBack = new THREE.Mesh(
      new THREE.BoxGeometry(plaqueWidth + 0.12, plaqueHeight + 0.12, 0.06),
      darkWoodMaterial,
    );
    plaqueBack.position.set(
      band.side * (STACK_GEOMETRY.wallX - 0.36),
      plaqueY,
      band.centerZ,
    );
    plaqueBack.rotation.y = band.side > 0 ? -Math.PI / 2 : Math.PI / 2;
    scene.add(plaqueBack);

    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(plaqueWidth, plaqueHeight),
      new THREE.MeshBasicMaterial({ map: plaqueMap, toneMapped: false }),
    );
    plaque.position.set(
      band.side * (STACK_GEOMETRY.wallX - 0.4),
      plaqueY,
      band.centerZ,
    );
    plaque.rotation.y = band.side > 0 ? -Math.PI / 2 : Math.PI / 2;
    scene.add(plaque);

    // A brass rail and a reading ladder on the tall runs
    if (band.rows >= 10) {
      const rail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, height, 8),
        brassMaterial,
      );
      rail.position.set(
        band.side * (STACK_GEOMETRY.wallX - 0.52),
        STACK_GEOMETRY.baseY + height / 2,
        band.centerZ + length / 2 - 0.5,
      );
      scene.add(rail);

      const ladder = new THREE.Group();
      ladder.position.set(
        band.side * (STACK_GEOMETRY.wallX - 0.66),
        0,
        band.centerZ + length / 2 - 0.5,
      );
      ladder.rotation.z = band.side * 0.16;
      for (const x of [-0.2, 0.2]) {
        const stile = new THREE.Mesh(
          new THREE.BoxGeometry(0.05, height * 0.92, 0.05),
          woodMaterial,
        );
        stile.position.set(x, height * 0.46, 0);
        ladder.add(stile);
      }
      const rungCount = Math.max(3, Math.floor(height * 2.2));
      for (let rung = 0; rung < rungCount; rung += 1) {
        const rungMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.44, 0.03, 0.04),
          brassMaterial,
        );
        rungMesh.position.set(0, 0.3 + (rung * height * 0.88) / rungCount, 0);
        ladder.add(rungMesh);
      }
      scene.add(ladder);
    }
  }
  scene.updateMatrixWorld(true);
  bookMeshes.forEach((mesh) => mesh.computeBoundingSphere());

  // Hover outline ----------------------------------------------------------
  const outline = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
    new THREE.LineBasicMaterial({ color: 0xffe19a, transparent: true, opacity: 0.95 }),
  );
  outline.visible = false;
  outline.renderOrder = 4;
  scene.add(outline);

  // Dust -------------------------------------------------------------------
  const dustCount = context.graphicsTier === "low" ? 80 : context.graphicsTier === "balanced" ? 160 : 260;
  const dustPositions = new Float32Array(dustCount * 3);
  const random = seededRandom(97);
  for (let index = 0; index < dustCount; index += 1) {
    dustPositions[index * 3] = (random() - 0.5) * 10.5;
    dustPositions[index * 3 + 1] = random() * 4.8;
    dustPositions[index * 3 + 2] = (random() - 0.5) * 23;
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
  const dust = new THREE.Points(
    dustGeometry,
    new THREE.PointsMaterial({
      color: 0xffdf9e,
      size: 0.018,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  scene.add(dust);

  // Lights -----------------------------------------------------------------
  scene.add(new THREE.AmbientLight(0xfff1d6, 0.72));
  const hemisphere = new THREE.HemisphereLight(0x6f7d66, 0x171208, 1.0);
  scene.add(hemisphere);

  const key = new THREE.DirectionalLight(0xffe0aa, 2.45);
  key.position.set(4.5, 7, 5);
  key.castShadow = context.shadowsEnabled;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -7;
  key.shadow.camera.right = 7;
  key.shadow.camera.top = 7;
  key.shadow.camera.bottom = -7;
  key.shadow.bias = -0.0004;
  scene.add(key);

  // Interaction ------------------------------------------------------------
  // The stacks are planar grids, so picking is analytic: intersect the ray
  // with the two spine planes and read the shelf cell. No ray-cast against
  // thousands of instanced boxes, and the same maths serves mouse and touch.
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const rect = () => renderer.domElement.getBoundingClientRect();
  let hovered = false;
  let lastHoverAt = 0;
  let pointerDownX = 0;
  let pointerDownY = 0;
  let pointerDownAt = 0;

  const pickAt = (clientX: number, clientY: number): StackHit | null => {
    const bounds = rect();
    pointer.x = ((clientX - bounds.left) / bounds.width) * 2 - 1;
    pointer.y = -((clientY - bounds.top) / bounds.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    return pickStack(bands, raycaster.ray.origin, raycaster.ray.direction);
  };

  /** The currently pulled-forward book, if any. */
  let selectedBook: {
    band: StackBand;
    mesh: THREE.InstancedMesh;
    index: number;
    baseMatrix: THREE.Matrix4;
    targetOffset: number;
    currentOffset: number;
  } | null = null;

  const pullMatrix = new THREE.Matrix4();

  /** Pull the selected book gently forward from its shelf (or restore it). */
  const pullBookForward = (work: CatalogWork | null) => {
    if (selectedBook) {
      selectedBook.mesh.setMatrixAt(selectedBook.index, selectedBook.baseMatrix);
      selectedBook.mesh.instanceMatrix.needsUpdate = true;
      selectedBook = null;
    }
    if (!work) return;
    const band = bands.find((candidate) =>
      candidate.works.some((item) => item.id === work.id),
    );
    if (!band) return;
    const mesh = bandMeshByHall.get(band.hallIndex);
    if (!mesh) return;
    const index = band.works.findIndex((item) => item.id === work.id);
    if (index < 0) return;
    const base = new THREE.Matrix4();
    mesh.getMatrixAt(index, base);
    selectedBook = {
      band,
      mesh,
      index,
      baseMatrix: base,
      targetOffset: -band.side * 0.17,
      currentOffset: 0,
    };
  };

  const clearHover = () => {
    if (!hovered) return;
    hovered = false;
    outline.visible = false;
    renderer.domElement.style.cursor = "grab";
    callbacks.onHover(null, 0, 0);
  };

  const setOutlineFor = (hit: StackHit) => {
    outline.position.set(
      hit.band.side * STACK_GEOMETRY.spineX,
      hit.slot.y,
      hit.slot.z,
    );
    outline.scale.set(
      0.02,
      hit.band.bookHeight + 0.012,
      hit.band.bookWidth + 0.008,
    );
    outline.visible = true;
  };

  const onPointerMove = (event: PointerEvent) => {
    // Mouse hover paints the outline; touch taps are handled on pointerUp so a
    // single finger still selects a book while dragging still rotates the hall.
    if (event.pointerType === "touch") return;
    if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
    const now = performance.now();
    if (now - lastHoverAt < 55) return;
    lastHoverAt = now;
    const hit = pickAt(event.clientX, event.clientY);
    if (!hit) {
      clearHover();
      return;
    }
    const bounds = rect();
    hovered = true;
    setOutlineFor(hit);
    renderer.domElement.style.cursor = "pointer";
    callbacks.onHover(
      hit.band.works[hit.index],
      event.clientX - bounds.left,
      event.clientY - bounds.top,
    );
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
    if (moved > 7 || performance.now() - pointerDownAt > 700) return;
    const hit = pickAt(event.clientX, event.clientY);
    callbacks.onSelect(hit ? hit.band.works[hit.index] : null);
  };

  const canvas = renderer.domElement;
  canvas.style.cursor = "grab";
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerleave", onPointerLeave);
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", clearHover);
  detachInteraction = () => {
    canvas.removeEventListener("pointermove", onPointerMove);
    canvas.removeEventListener("pointerleave", onPointerLeave);
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointerup", onPointerUp);
    canvas.removeEventListener("pointercancel", clearHover);
  };

  // Camera focus animation ---------------------------------------------------
  const overviewPosition = new THREE.Vector3(0, 2.42, 7.2);
  const overviewTarget = new THREE.Vector3(0, 2.05, -2.5);
  let focusAnimation:
    | {
        fromPosition: THREE.Vector3;
        toPosition: THREE.Vector3;
        fromTarget: THREE.Vector3;
        toTarget: THREE.Vector3;
        startedAt: number;
      }
    | null = null;

  const animateCamera = (toPosition: THREE.Vector3, toTarget: THREE.Vector3) => {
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
    };
    context.invalidate();
  };

  const focusHall = (index: number) => {
    const band = bands.find((candidate) => candidate.hallIndex === index);
    if (!band) {
      resetView();
      return;
    }
    const eyeY = Math.min(
      2.6,
      Math.max(1.55, STACK_GEOMETRY.baseY + stackBandHeight(band) * 0.42),
    );
    animateCamera(
      new THREE.Vector3(band.side * 2.05, eyeY, band.centerZ + 1.9),
      new THREE.Vector3(band.side * STACK_GEOMETRY.spineX, eyeY, band.centerZ),
    );
  };

  const resetView = () => {
    animateCamera(overviewPosition.clone(), overviewTarget.clone());
  };

  const cancelFocus = () => {
    focusAnimation = null;
  };
  controls.addEventListener("start", cancelFocus);
  controls.addEventListener("change", context.invalidate);

  const frame = (_delta: number, elapsed: number) => {
    if (focusAnimation) {
      const progress = Math.min(1, (performance.now() - focusAnimation.startedAt) / 950);
      const eased = 1 - Math.pow(1 - progress, 3);
      camera.position.lerpVectors(
        focusAnimation.fromPosition,
        focusAnimation.toPosition,
        eased,
      );
      controls.target.lerpVectors(focusAnimation.fromTarget, focusAnimation.toTarget, eased);
      if (progress >= 1) focusAnimation = null;
    }

    if (selectedBook) {
      const next = THREE.MathUtils.lerp(
        selectedBook.currentOffset,
        selectedBook.targetOffset,
        0.16,
      );
      selectedBook.currentOffset = next;
      pullMatrix.copy(selectedBook.baseMatrix);
      pullMatrix.elements[12] += next;
      selectedBook.mesh.setMatrixAt(selectedBook.index, pullMatrix);
      selectedBook.mesh.instanceMatrix.needsUpdate = true;
    }

    controls.update();
    // Keep the visitor inside the architectural shell.
    camera.position.x = THREE.MathUtils.clamp(camera.position.x, -4.55, 4.55);
    camera.position.y = THREE.MathUtils.clamp(camera.position.y, 0.85, 4.55);
    camera.position.z = THREE.MathUtils.clamp(camera.position.z, -11.6, 11.6);

    if (!reducedMotion) {
      dust.rotation.y = elapsed * 0.008;
      dust.position.y = Math.sin(elapsed * 0.2) * 0.05;
    }

    renderer.render(scene, camera);
  };

  const resize = (width: number, height: number) => {
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  };

  return {
    frame,
    resize,
    focusHall,
    resetView,
    setMotion(motion) {
      reducedMotion = motion === "reduced";
      controls.enableDamping = !reducedMotion;
      if (reducedMotion) focusAnimation = null;
      context.invalidate();
    },
    dispose: disposeScene,
    pullBookForward,
  };
}

/* -------------------------------------------------------------------------- */
/* Component                                                                   */
/* -------------------------------------------------------------------------- */

export function Library3D({
  works,
  lang,
  paused = false,
  onOpenWork,
  onBrowseShelves,
}: Library3DProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<LibrarySceneController | null>(null);
  const runtimeRef = useRef<ThreeRuntime | null>(null);
  const effectiveMotion = useEffectiveMotion();
  const callbacksRef = useRef<SceneCallbacks>({
    onHover: () => undefined,
    onSelect: () => undefined,
  });

  const shelves = useMemo(() => buildLibraryHallShelves(works, 90), [works]);
  const [activeHall, setActiveHall] = useState(0);
  const [selected, setSelected] = useState<CatalogWork | null>(null);
  const [hover, setHover] = useState<HoverState | null>(null);
  const [ready, setReady] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [railPage, setRailPage] = useState(0);
  const [railOpen, setRailOpen] = useState(
    () => typeof window === "undefined" || window.innerWidth >= 900,
  );

  callbacksRef.current = {
    onHover: (work, x, y) => setHover(work ? { work, x, y } : null),
    onSelect: (work) => {
      if (work) {
        setSelected(work);
        const hallIndex = shelves.findIndex((shelf) =>
          shelf.catalogWorks.some((item) => item.id === work.id),
        );
        if (hallIndex >= 0) {
          setActiveHall(hallIndex);
          const position = shelves[hallIndex].catalogWorks.findIndex(
            (item) => item.id === work.id,
          );
          if (position >= 0) {
            setRailPage(Math.floor(position / RAIL_PAGE_SIZE));
          }
        }
      } else {
        setSelected(null);
      }
    },
  };

  useEffect(() => {
    if (!works.length || !hostRef.current) {
      // An empty catalog must not leave the visitor staring at a spinner.
      if (!works.length) setReady(true);
      return undefined;
    }
    let disposed = false;
    let runtime: ThreeRuntime | null = null;

    const start = () => {
      if (disposed || !hostRef.current) return;
      runtime = new ThreeRuntime({
        host: hostRef.current,
        adapter: {
          build: (context) => {
            const controller = createLibraryScene(context, shelves, lang, callbacksRef.current);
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
            setWebglFailed(false);
          }
          if (state === "context-lost") {
            setReady(true);
            setWebglFailed(true);
          }
          if (state === "fallback") {
            setReady(true);
            setWebglFailed(true);
          }
        },
        onFallback: () => {
          setReady(true);
          setWebglFailed(true);
        },
        onContextRestored: () => {
          setWebglFailed(false);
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
  }, [effectiveMotion, lang, shelves, works.length]);

  useEffect(() => {
    runtimeRef.current?.setPaused(paused || Boolean(selected));
  }, [paused, selected]);

  useEffect(() => {
    if (!controllerRef.current) return;
    controllerRef.current.pullBookForward(selected);
  }, [selected]);

  // The initial camera is the architectural overview. Hall chips call
  // `focusHall` directly, so mounting the scene must not jump the visitor into
  // a close-up of the first bookcase before they have chosen anything.

  useEffect(() => {
    if (!selected) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selected]);

  const activeShelf = shelves[activeHall] ?? shelves[0];
  const copy = lang === "ar"
    ? {
        eyebrow: "قاعة الأروقة",
        title: activeShelf?.hall.titleAr ?? "المكتبة الكبرى",
        subtitle: activeShelf?.hall.eyebrowAr ?? "بوابة المعرفة",
        halls: "أروقة المكتبة",
        hint: "اسحب لتدوير القاعة · مرّر للاقتراب · اضغط كتابًا لاختياره",
        dataNote: "الكتب والأعداد من الفهرس المحمّل؛ العمارة والمؤثرات زخرفية.",
        reset: "إعادة المشهد",
        shelf: "رف هذا الجناح",
        shelfCount: (all: number, readable: number) =>
          `${all.toLocaleString("ar-EG")} كتابًا على هذا الجدار · ${readable.toLocaleString("ar-EG")} منها بنص قابل للقراءة`,
        legend: "الشريط الذهبي على كعب الكتاب = نص قابل للقراءة داخل المنصة.",
        collapse: "طيّ الرف",
        expand: "عرض الرف",
        open: "افتح في غرفة القراءة",
        openRecord: "عرض سجل الكتاب",
        browse: "استعرض رفوف الجناح",
        close: "إغلاق",
        loading: "يُفتح رواق المكتبة…",
        empty: "لم يصل الفهرس بعد. بقية المكتبة تعمل من تبويب الرفوف.",
        fallback: "تعذّر تشغيل المشهد ثلاثي الأبعاد في هذا المتصفح. رف الكتب أدناه يعمل بالكامل.",
        authorUnknown: "المؤلف غير مثبت",
        readable: "نص كامل قابل للقراءة",
        catalogOnly: "سجل فهرسي موثق — لا توجد نسخة نصية قابلة للقراءة داخل المنصة بعد.",
        readableShort: "قابل للقراءة",
        catalogShort: "سجل فهرسي",
        pagePrev: "الصفحة السابقة من الرف",
        pageNext: "الصفحة التالية من الرف",
        pageOf: (page: number, pages: number) =>
          `صفحة ${page.toLocaleString("ar-EG")} من ${pages.toLocaleString("ar-EG")}`,
        hintMobile: "اضغط كتابًا لاختياره",
      }
    : {
        eyebrow: "The Arcade",
        title: activeShelf?.hall.titleEn ?? "The Grand Library",
        subtitle: activeShelf?.hall.eyebrowEn ?? "Gateway of Knowledge",
        halls: "Library halls",
        hint: "Drag to turn the hall · scroll to approach · select a book",
        dataNote: "Books and counts come from the loaded catalog; the architecture and effects are decorative.",
        reset: "Reset view",
        shelf: "This wing's shelf",
        shelfCount: (all: number, readable: number) =>
          `${all.toLocaleString("en-US")} books on this wall · ${readable.toLocaleString("en-US")} with readable text`,
        legend: "A gold band on the spine marks a text the reader can open inside.",
        collapse: "Collapse shelf",
        expand: "Show shelf",
        open: "Open in reading chamber",
        openRecord: "View the catalog record",
        browse: "Browse this wing's shelves",
        close: "Close",
        loading: "Opening the Library arcade…",
        empty: "The catalog has not arrived yet. The Shelves tab still works.",
        fallback: "The 3D scene is unavailable in this browser. The book shelf below still works.",
        authorUnknown: "Author not established",
        readable: "Full text readable",
        catalogOnly: "A documented catalog record — no readable text copy is available inside yet.",
        readableShort: "Readable",
        catalogShort: "Catalog record",
        pagePrev: "Previous shelf page",
        pageNext: "Next shelf page",
        pageOf: (page: number, pages: number) =>
          `Page ${page.toLocaleString("en-US")} of ${pages.toLocaleString("en-US")}`,
        hintMobile: "Select a book to begin",
      };

  const toneHex = activeShelf
    ? `#${activeShelf.hall.tone.toString(16).padStart(6, "0")}`
    : "#0d3a31";
  const activeCatalog = activeShelf?.catalogWorks ?? [];
  const railPageCount = Math.max(
    1,
    Math.ceil(activeCatalog.length / RAIL_PAGE_SIZE),
  );
  const safeRailPage = Math.min(railPage, railPageCount - 1);
  const visibleWorks = activeCatalog.slice(
    safeRailPage * RAIL_PAGE_SIZE,
    (safeRailPage + 1) * RAIL_PAGE_SIZE,
  );
  const selectedHall = selected
    ? shelves.find((shelf) =>
        shelf.catalogWorks.some((item) => item.id === selected.id),
      )
    : undefined;

  return (
    <div
      className={styles.scene}
      data-visual="library-3d"
      data-library-3d-state={ready ? "ready" : "loading"}
    >
      <div ref={hostRef} className={styles.canvasHost} aria-hidden="true" />
      <div className={styles.sceneVignette} aria-hidden="true" />

      <div className={styles.topOverlay}>
        <div className={styles.sceneIdentity}>
          <span className={styles.sceneEyebrow}>{copy.eyebrow}</span>
          <strong className={styles.sceneTitle}>{copy.title}</strong>
          <span className={styles.sceneSubtitle}>{copy.subtitle}</span>
          <small className={styles.sceneDataNote}>{copy.dataNote}</small>
        </div>
        <div className={styles.sceneActions}>
          <button
            type="button"
            className={styles.roundButton}
            onClick={() => {
              setSelected(null);
              controllerRef.current?.resetView();
            }}
            aria-label={copy.reset}
            title={copy.reset}
          >
            <LocateFixed size={17} />
          </button>
          <div className={styles.exitHall}>
            <DoorOpen size={14} aria-hidden="true" />
            <Link
              href="/library?view=shelves"
              data-visual="library-exit-hall"
              title="الإقامة في قاعة الرفوف بدل التجوال"
            >
              إلى الرفوف
            </Link>
          </div>
          <button
            type="button"
            className={styles.roundButton}
            onClick={() => onBrowseShelves(activeShelf?.hall.categories[0])}
            aria-label={copy.browse}
            title={copy.browse}
          >
            <Layers3 size={17} />
          </button>
        </div>
      </div>

      <div
        className={styles.hallRail}
        data-visual={ready ? "library-domains" : undefined}
        role="navigation"
        aria-label={copy.halls}
      >
        {shelves.map((shelf, index) => (
          <button
            key={shelf.hall.key}
            type="button"
            className={`${styles.hallChip} ${index === activeHall ? styles.hallChipOn : ""}`}
            onClick={() => {
              setActiveHall(index);
              setSelected(null);
              setRailPage(0);
              controllerRef.current?.focusHall(index);
            }}
            aria-pressed={index === activeHall}
            title={
              lang === "ar"
                ? `${shelf.catalogTotal.toLocaleString("ar-EG")} عملاً على الجدار · ${shelf.total.toLocaleString("ar-EG")} قابل للقراءة`
                : `${shelf.catalogTotal.toLocaleString("en-US")} works on the wall · ${shelf.total.toLocaleString("en-US")} readable`
            }
            style={{ "--hall-accent": shelf.hall.accent } as CSSProperties}
          >
            <span>{lang === "ar" ? shelf.hall.titleAr : shelf.hall.titleEn}</span>
            <small>
              {shelf.catalogTotal.toLocaleString(lang === "ar" ? "ar-EG" : "en-US")}
            </small>
          </button>
        ))}
      </div>

      <div className={styles.sceneHint} aria-hidden="true">
        <Move3d size={14} />
        <span>{copy.hintMobile}</span>
      </div>

      {!ready ? (
        <div className={styles.loading} role="status">
          <span className={styles.loadingMark} aria-hidden="true" />
          <span>{copy.loading}</span>
        </div>
      ) : null}

      {webglFailed ? (
        <div className={styles.fallbackPanel} role="status">
          <Layers3 size={22} />
          <p>{copy.fallback}</p>
        </div>
      ) : null}

      {hover && !selected ? (
        <div
          className={styles.hoverTip}
          style={{ left: hover.x, top: hover.y }}
          aria-hidden="true"
        >
          <strong>{displayTitle(hover.work, lang)}</strong>
          <span>{displayAuthor(hover.work, lang)}</span>
        </div>
      ) : null}

      {selected ? (
        <aside className={styles.detailPanel} aria-label={displayTitle(selected, lang)}>
          <button
            type="button"
            className={styles.detailClose}
            onClick={() => setSelected(null)}
            aria-label={copy.close}
          >
            <X size={16} />
          </button>
          <span className={styles.detailEyebrow}>
            {categoryLabel(selected.category, lang)}
          </span>
          <h3>{displayTitle(selected, lang)}</h3>
          <p className={styles.detailAuthor}>
            {displayAuthor(selected, lang)}
            {selected.deathHijri ? ` · ${selected.deathHijri} هـ` : ""}
          </p>
          <p className={styles.detailAvailability}>
            <Eye size={14} aria-hidden="true" />
            {canReadTextInside(selected) ? copy.readable : copy.catalogOnly}
          </p>
          <div className={styles.detailActions}>
            <button
              type="button"
              className={styles.primaryAction}
              onClick={() => onOpenWork(selected)}
            >
              <BookOpen size={16} aria-hidden="true" />
              {canReadTextInside(selected) ? copy.open : copy.openRecord}
            </button>
            <button
              type="button"
              className={styles.secondaryAction}
              onClick={() =>
                onBrowseShelves(selected.category ?? selectedHall?.hall.categories[0])
              }
            >
              <ArrowUpRight size={15} aria-hidden="true" />
              {copy.browse}
            </button>
          </div>
        </aside>
      ) : null}

      <section
        className={`${styles.bookRail} ${railOpen ? "" : styles.bookRailClosed}`}
        aria-label={copy.shelf}
      >
        <header className={styles.railHeader}>
          <div>
            <span className={styles.railEyebrow}>{copy.shelf}</span>
            <strong>
              {copy.shelfCount(activeCatalog.length, activeShelf?.total ?? 0)}
            </strong>
            <p className={styles.railLegend}>{copy.legend}</p>
          </div>
          <div className={styles.railHeaderActions}>
            {railPageCount > 1 ? (
              <div className={styles.railPager}>
                <button
                  type="button"
                  className={styles.railPageButton}
                  onClick={() =>
                    setRailPage((value) => Math.max(0, value - 1))
                  }
                  disabled={safeRailPage <= 0}
                  aria-label={copy.pagePrev}
                  title={copy.pagePrev}
                >
                  <ChevronRight size={14} />
                </button>
                <span>{copy.pageOf(safeRailPage + 1, railPageCount)}</span>
                <button
                  type="button"
                  className={styles.railPageButton}
                  onClick={() =>
                    setRailPage((value) =>
                      Math.min(railPageCount - 1, value + 1),
                    )
                  }
                  disabled={safeRailPage >= railPageCount - 1}
                  aria-label={copy.pageNext}
                  title={copy.pageNext}
                >
                  <ChevronLeft size={14} />
                </button>
              </div>
            ) : null}
            <button
              type="button"
              className={styles.railToggle}
              onClick={() => setRailOpen((value) => !value)}
              aria-expanded={railOpen}
            >
              {railOpen ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
              {railOpen ? copy.collapse : copy.expand}
            </button>
          </div>
        </header>
        {railOpen ? (
          <div className={styles.railTrack}>
            {visibleWorks.map((work) => {
              const seed = hashWorkId(work.id);
              const readable = canReadTextInside(work);
              return (
                <button
                  key={work.id}
                  type="button"
                  className={`${styles.bookCard} ${readable ? styles.bookCardReadable : styles.bookCardCatalog} ${selected?.id === work.id ? styles.bookCardOn : ""}`}
                  data-readable={readable ? "1" : "0"}
                  onClick={() => {
                    setSelected(work);
                    runtimeRef.current?.setPaused(true);
                  }}
                  style={
                    {
                      "--spine": `hsl(${(seed % 360)}, 26%, ${18 + (seed % 10)}%)`,
                    } as CSSProperties
                  }
                >
                  <span className={styles.spine} aria-hidden="true" />
                  <span className={styles.bookMeta}>
                    <strong>{displayTitle(work, lang)}</strong>
                    <small>{displayAuthor(work, lang)}</small>
                    <span
                      className={
                        readable ? styles.readableTag : styles.catalogTag
                      }
                    >
                      {readable ? copy.readableShort : copy.catalogShort}
                    </span>
                  </span>
                </button>
              );
            })}
            {activeCatalog.length === 0 ? (
              <p className={styles.emptyRail}>{copy.empty}</p>
            ) : null}
          </div>
        ) : null}
      </section>
    </div>
  );
}

Library3D.displayName = "Library3D";
