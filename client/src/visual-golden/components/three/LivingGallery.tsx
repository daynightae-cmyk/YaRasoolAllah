import { useEffect, useRef, useState, type CSSProperties } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { useEffectiveMotion } from "@/visual-golden/lib/institution/effective-motion";
import { ThreeRuntime, type ThreeSceneHandle, type ThreeRuntimeState } from "./three-runtime";
import styles from "./LivingGallery.module.css";

export interface GalleryCard {
  id: string;
  src: string;
  titleAr: string;
  titleEn: string;
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  scale: number;
}

/** 43 owner-approved RAR reference images as live, walkable, interactive 3D planes. */
const CARDS: GalleryCard[] = [
  { id: "rar-01", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 22, 2026, 07_44_10 AM-1.png", titleAr: "خيمة القيادة — الغزاوات", titleEn: "Command Tent — Campaigns", x: -14, y: 1, z: -6, rx: -0.28, ry: 0.18, rz: -0.06, scale: 2.6 },
  { id: "rar-02", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 22, 2026, 07_44_13 AM-2.png", titleAr: "سوق المدينة — life and trade", titleEn: "Madinah Market", x: -8, y: 1.4, z: -2, rx: -0.12, ry: 0.34, rz: 0.04, scale: 2.7 },
  { id: "rar-03", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 22, 2026, 07_44_16 AM-3.png", titleAr: "أفنية المدينة ليلًا", titleEn: "Madinah Courtyards by Night", x: -2, y: 1, z: -4, rx: -0.2, ry: 0.05, rz: -0.1, scale: 2.6 },
  { id: "rar-04", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 22, 2026, 07_44_19 AM-4.png", titleAr: "حصن بدر — السطح الدفاعي", titleEn: "Badr Fortress — Defensive Wall", x: 4, y: 1.2, z: -6, rx: -0.14, ry: -0.16, rz: 0.08, scale: 2.7 },
  { id: "rar-05", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 22, 2026, 07_44_25 AM-5.png", titleAr: "ثكنة Uhud — المراقبة الجبلية", titleEn: "Uhud Outpost — Mountain Watch", x: 11, y: 1, z: -2, rx: -0.18, ry: -0.3, rz: 0.12, scale: 2.6 },
  { id: "rar-06", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 22, 2026, 07_44_31 AM-6.png", titleAr: "المخيم الليلي — Desert Camp Night", titleEn: "Desert Camp Under Moon", x: 14, y: 0.6, z: -8, rx: -0.24, ry: -0.04, rz: -0.14, scale: 2.7 },
  { id: "rar-07", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 22, 2026, 07_44_33 AM-7.png", titleAr: "الهجرة — القافلة الصحراوية", titleEn: "Hijrah — Desert Caravan", x: -16, y: 0.8, z: -14, rx: -0.16, ry: 0.42, rz: 0.02, scale: 2.8 },
  { id: "rar-08", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 22, 2026, 07_44_42 AM-8.png", titleAr: "خندق المدينة — حفر اليرموك", titleEn: "Khandaq Trench — Digging", x: -9, y: 0.4, z: -16, rx: -0.22, ry: 0.28, rz: -0.08, scale: 2.7 },
  { id: "rar-09", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 22, 2026, 07_45_36 AM-9.png", titleAr: "معسكر الغزاوات —備ات", titleEn: "Campaign Encampment", x: -2, y: 0.6, z: -16, rx: -0.14, ry: 0.38, rz: 0.1, scale: 2.6 },
  { id: "rar-10", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 22, 2026, 07_45_46 AM-10.png", titleAr: "محور غزوة الخندق", titleEn: "Khandaq Axis", x: 6, y: 0.8, z: -14, rx: -0.1, ry: -0.24, rz: -0.06, scale: 2.7 },
  { id: "rar-11", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_29_23 AM-1.png", titleAr: "الخطيبタイムلاين — timeline portal", titleEn: "Seerah Timeline Portal", x: 13, y: 1, z: -12, rx: -0.18, ry: -0.18, rz: 0.04, scale: 2.8 },
  { id: "rar-12", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_29_25 AM-2.png", titleAr: "محراب المدينة — Madinah Mihrab", titleEn: "Madinah Mihrab", x: 7, y: 1.2, z: -18, rx: -0.2, ry: -0.1, rz: 0.12, scale: 2.6 },
  { id: "rar-13", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_29_27 AM-3.png", titleAr: "مشهد الغار — Hira", titleEn: "Cave Scene — Hira", x: -4, y: 0.8, z: -20, rx: -0.16, ry: 0.32, rz: -0.08, scale: 2.7 },
  { id: "rar-14", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_29_28 AM-4.png", titleAr: "القيادة والسجلات — ledger", titleEn: "Leadership & Records", x: 3, y: 1, z: -20, rx: -0.22, ry: 0.04, rz: 0.1, scale: 2.6 },
  { id: "rar-15", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_29_30 AM-5.png", titleAr: "الوحي — revelation moment", titleEn: "Revelation Moment", x: 9, y: 0.6, z: -20, rx: -0.18, ry: -0.34, rz: 0.02, scale: 2.7 },
  { id: "rar-16", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_29_31 AM-6.png", titleAr: "البيعة — pledge scene", titleEn: "Pledge Scene", x: 14, y: 0.8, z: -18, rx: -0.14, ry: -0.22, rz: -0.12, scale: 2.8 },
  { id: "rar-17", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_29_32 AM-7.png", titleAr: "الرسول والمركز — center hub", titleEn: "Prophetic Center Hub", x: -16, y: 1, z: -22, rx: -0.2, ry: 0.5, rz: 0.04, scale: 2.7 },
  { id: "rar-18", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_29_33 AM-8.png", titleAr: "البرازخ — threshold", titleEn: "Threshold Barzakh", x: -9, y: 1, z: -22, rx: -0.24, ry: 0.36, rz: -0.06, scale: 2.6 },
  { id: "rar-19", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_29_34 AM-9.png", titleAr: "المهاجرون والأنصار", titleEn: "Muhajirun & Ansar", x: -2, y: 1, z: -22, rx: -0.18, ry: 0.24, rz: 0.1, scale: 2.7 },
  { id: "rar-20", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_29_35 AM-10.png", titleAr: "الب遇 — encounter", titleEn: "Encounter", x: 6, y: 1, z: -22, rx: -0.22, ry: 0.08, rz: -0.1, scale: 2.6 },
  { id: "rar-21", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_29_44 AM-1.png", titleAr: "الصداقة — companionship", titleEn: "Companionship", x: 13, y: 1, z: -22, rx: -0.16, ry: -0.28, rz: 0.04, scale: 2.7 },
  { id: "rar-22", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_29_45 AM-2.png", titleAr: "الفرار — night flight", titleEn: "Night Flight", x: -15, y: 0.6, z: -26, rx: -0.28, ry: 0.44, rz: -0.08, scale: 2.8 },
  { id: "rar-23", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_29_46 AM-3.png", titleAr: "القهقرة — dawn break", titleEn: "Dawn Break", x: -8, y: 0.6, z: -26, rx: -0.2, ry: 0.3, rz: 0.02, scale: 2.6 },
  { id: "rar-24", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_29_48 AM-4.png", titleAr: "النخل — palm oasis", titleEn: "Palm Oasis", x: -1, y: 0.8, z: -26, rx: -0.16, ry: 0.18, rz: -0.12, scale: 2.7 },
  { id: "rar-25", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_29_49 AM-5.png", titleAr: "البئر — the well", titleEn: "The Well", x: 5, y: 0.6, z: -26, rx: -0.14, ry: 0.04, rz: 0.1, scale: 2.6 },
  { id: "rar-26", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_29_51 AM-6.png", titleAr: "الخيمة — tent", titleEn: "The Tent", x: 11, y: 0.8, z: -26, rx: -0.18, ry: -0.16, rz: -0.02, scale: 2.7 },
  { id: "rar-27", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_29_58 AM-7.png", titleAr: "النار — campfire", titleEn: "Campfire", x: 15, y: 0.6, z: -24, rx: -0.22, ry: -0.3, rz: 0.06, scale: 2.6 },
  { id: "rar-28", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_30_00 AM-8.png", titleAr: "الرحيل — departure", titleEn: "Departure", x: -16, y: 0.8, z: -30, rx: -0.24, ry: 0.5, rz: 0.04, scale: 2.8 },
  { id: "rar-29", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_30_02 AM-9.png", titleAr: "ال 도달 — arrival", titleEn: "Arrival", x: -9, y: 0.8, z: -30, rx: -0.18, ry: 0.38, rz: -0.08, scale: 2.6 },
  { id: "rar-30", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_30_04 AM-10.png", titleAr: "المعاد — return", titleEn: "Return", x: -2, y: 0.6, z: -30, rx: -0.2, ry: 0.26, rz: 0.1, scale: 2.7 },
  { id: "rar-31", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_30_52 AM.png", titleAr: "البُعد الروحي — spiritual depth", titleEn: "Spiritual Depth", x: 5, y: 0.8, z: -30, rx: -0.16, ry: 0.12, rz: -0.12, scale: 2.6 },
  { id: "rar-32", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_31_13 AM.png", titleAr: "النور — divine light", titleEn: "Divine Light", x: 11, y: 0.6, z: -30, rx: -0.22, ry: -0.18, rz: 0.02, scale: 2.7 },
  { id: "rar-33", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_31_22 AM.png", titleAr: "الهداية — guidance", titleEn: "Guidance", x: 15, y: 0.8, z: -28, rx: -0.18, ry: -0.28, rz: -0.06, scale: 2.6 },
  { id: "rar-34", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_34_54 AM-1.png", titleAr: "البيان — statement", titleEn: "The Statement", x: -15, y: 1, z: -34, rx: -0.2, ry: 0.56, rz: 0.04, scale: 2.8 },
  { id: "rar-35", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_35_32 AM-2.png", titleAr: "البركة — blessing", titleEn: "Blessing", x: -8, y: 1, z: -34, rx: -0.16, ry: 0.44, rz: -0.1, scale: 2.6 },
  { id: "rar-36", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_35_36 AM-3.png", titleAr: "الصدق — truthfulness", titleEn: "Truthfulness", x: -1, y: 0.8, z: -34, rx: -0.18, ry: 0.32, rz: 0.12, scale: 2.7 },
  { id: "rar-37", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_35_39 AM-4.png", titleAr: "الصبر — patience", titleEn: "Patience", x: 5, y: 0.6, z: -34, rx: -0.2, ry: 0.2, rz: -0.04, scale: 2.6 },
  { id: "rar-38", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_35_46 AM-5.png", titleAr: "الشكر — gratitude", titleEn: "Gratitude", x: 11, y: 0.8, z: -34, rx: -0.14, ry: 0.08, rz: 0.1, scale: 2.7 },
  { id: "rar-39", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_35_52 AM-6.png", titleAr: "التوبة — repentance", titleEn: "Repentance", x: 15, y: 0.6, z: -34, rx: -0.16, ry: -0.12, rz: -0.12, scale: 2.6 },
  { id: "rar-40", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_35_54 AM-7.png", titleAr: "الصلاة — prayer", titleEn: "Prayer", x: -16, y: 0.8, z: -38, rx: -0.22, ry: 0.62, rz: 0.04, scale: 2.8 },
  { id: "rar-41", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_35_59 AM-8.png", titleAr: "الصيام — fasting", titleEn: "Fasting", x: -9, y: 0.6, z: -38, rx: -0.18, ry: 0.5, rz: -0.08, scale: 2.6 },
  { id: "rar-42", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_36_03 AM-9.png", titleAr: "الحج — pilgrimage", titleEn: "Pilgrimage", x: -2, y: 0.8, z: -38, rx: -0.2, ry: 0.38, rz: 0.12, scale: 2.7 },
  { id: "rar-43", src: "/visual-golden/art/rar-living-gallery/ChatGPT Image Nov 25, 2026, 01_36_06 AM-10.png", titleAr: "الوداع — farewell", titleEn: "Farewell Pilgrimage", x: 4, y: 1, z: -38, rx: -0.16, ry: 0.26, rz: -0.12, scale: 2.6 },
];

export default function LivingGallery() {
  const hostRef = useRef<HTMLDivElement>(null);
  const runtimeRef = useRef<ThreeRuntime | null>(null);
  const sceneRef = useRef<ThreeSceneHandle | null>(null);
  const cardMeshesRef = useRef<Map<string, THREE.Mesh>>(new Map());
  const motion = useEffectiveMotion();
  const [state, setState] = useState<ThreeRuntimeState>("idle");
  const [hovered, setHovered] = useState<string | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const runtime = new ThreeRuntime({
      host,
      motion,
      onStateChange: setState,
      adapter: {
        build({ renderer, invalidate }) {
          const scene = new THREE.Scene();
          scene.background = new THREE.Color("#0a1210");
          renderer.toneMapping = THREE.ACESFilmicToneMapping;
          renderer.toneMappingExposure = 1.05;
          renderer.outputColorSpace = THREE.SRGBColorSpace;

          const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
          // Frame the gallery wall (cards live around z ≈ -22), not the empty
          // origin — otherwise the constellation renders as distant specks.
          camera.position.set(0, 3.2, 1.5);

          const orbit = new OrbitControls(camera, renderer.domElement);
          orbit.enablePan = true;
          orbit.target.set(0, 1.1, -22);
          orbit.minDistance = 5;
          orbit.maxDistance = 46;
          orbit.minPolarAngle = Math.PI * 0.12;
          orbit.maxPolarAngle = Math.PI * 0.72;
          orbit.addEventListener("change", invalidate);
          orbit.update();

          const ambient = new THREE.AmbientLight("#e8f0e4", 1.15);
          scene.add(ambient);
          const key = new THREE.DirectionalLight("#ffe6b8", 2.2);
          key.position.set(-10, 18, 8);
          if (motion === "full") key.castShadow = true;
          scene.add(key);
          const fill = new THREE.PointLight("#8fd6ff", 1.6, 80);
          fill.position.set(12, 6, -10);
          scene.add(fill);
          const rim = new THREE.PointLight("#d4a373", 1.1, 90);
          rim.position.set(0, 4, 6);
          scene.add(rim);

          const raycaster = new THREE.Raycaster();
          const pointer = new THREE.Vector2();
          const originals = new Map<string, { pos: THREE.Vector3; rot: THREE.Euler; sca: number }>();

          const loader = new THREE.TextureLoader();
          const geometry = new THREE.PlaneGeometry(1, 1);
          const edgeGlow = new THREE.MeshBasicMaterial({ color: "#d4a373", transparent: true, opacity: 0 });
          const planeMaterial = (texture: THREE.Texture) =>
            new THREE.MeshStandardMaterial({ map: texture, roughness: 0.55, metalness: 0.05 });

          CARDS.forEach((card) => {
            const texture = loader.load(card.src, invalidate);
            texture.colorSpace = THREE.SRGBColorSpace;
            texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
            const mat = planeMaterial(texture);
            const mesh = new THREE.Mesh(geometry, mat);
            mesh.position.set(card.x, card.y, card.z);
            mesh.rotation.set(card.rx, card.ry, card.rz);
            mesh.scale.set(card.scale, card.scale * 0.72, 1);
            mesh.userData = { id: card.id, hoverable: true };
            mesh.receiveShadow = true;
            mesh.castShadow = true;
            scene.add(mesh);
            cardMeshesRef.current.set(card.id, mesh);
            originals.set(card.id, {
              pos: mesh.position.clone(),
              rot: mesh.rotation.clone(),
              sca: card.scale,
            });
            const glow = new THREE.Mesh(new THREE.PlaneGeometry(card.scale + 0.35, (card.scale * 0.72) + 0.28), edgeGlow);
            glow.position.copy(mesh.position);
            glow.rotation.copy(mesh.rotation);
            glow.renderOrder = 1;
            scene.add(glow);
            (mesh.userData as any).glow = glow;
          });

          const floor = new THREE.Mesh(
            new THREE.PlaneGeometry(220, 220),
            new THREE.MeshStandardMaterial({ color: "#0b1612", roughness: 0.9, metalness: 0.1 }),
          );
          floor.rotation.x = -Math.PI / 2;
          floor.receiveShadow = true;
          scene.add(floor);

          const onPointerMove = (event: PointerEvent) => {
            const rect = renderer.domElement.getBoundingClientRect();
            pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
            pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
          };
          renderer.domElement.addEventListener("pointermove", onPointerMove);

          const handleClick = (event: MouseEvent) => {
            const rect = renderer.domElement.getBoundingClientRect();
            pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
            pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
            raycaster.setFromCamera(pointer, camera);
            const hits = raycaster.intersectObjects([...cardMeshesRef.current.values()]);
            if (hits.length > 0) {
              const id = (hits[0].object as THREE.Mesh).userData.id as string;
              const card = CARDS.find((c) => c.id === id);
              if (card) {
                window.open(card.src, "_blank", "noopener,noreferrer");
              }
            }
          };
          renderer.domElement.addEventListener("click", handleClick);

          const hoverCard = (id: string | null) => {
            if (hovered === id) return;
            setHovered(id);
            cardMeshesRef.current.forEach((mesh, cid) => {
              const g = originals.get(cid)!;
              const glow = (mesh.userData as any).glow as THREE.Mesh;
              const active = cid === id;
              mesh.scale.set(g.sca * (active ? 1.12 : 1), (g.sca * 0.72) * (active ? 1.12 : 1), 1);
              (glow.material as THREE.MeshBasicMaterial).opacity = active ? 0.55 : 0;
              mesh.rotation.x = THREE.MathUtils.lerp(mesh.rotation.x, g.rot.x + (active ? 0.06 : 0), 0.15);
              mesh.rotation.y = THREE.MathUtils.lerp(mesh.rotation.y, g.rot.y, 0.15);
              mesh.rotation.z = THREE.MathUtils.lerp(mesh.rotation.z, g.rot.z, 0.15);
            });
            invalidate();
          };

          let hoverFrame = 0;
          const checkHover = () => {
            raycaster.setFromCamera(pointer, camera);
            const hits = raycaster.intersectObjects([...cardMeshesRef.current.values()]);
            const id = hits.length > 0 ? ((hits[0].object as THREE.Mesh).userData.id as string) : null;
            hoverCard(id);
            hoverFrame = requestAnimationFrame(checkHover);
          };
          hoverFrame = requestAnimationFrame(checkHover);

          const handle: ThreeSceneHandle = {
            frame() {
              const time = performance.now() * 0.001;
              cardMeshesRef.current.forEach((mesh, id) => {
                const g = originals.get(id)!;
                const active = hovered === id;
                const float = Math.sin(time * 1.2 + mesh.position.x) * 0.04;
                mesh.position.y = g.pos.y + float;
                if (active) {
                  mesh.rotation.z = g.rot.z + Math.sin(time * 2) * 0.02;
                }
              });
              renderer.render(scene, camera);
            },
            resize(width, height) {
              camera.aspect = width / Math.max(1, height);
              camera.updateProjectionMatrix();
            },
            dispose() {
              cancelAnimationFrame(hoverFrame);
              renderer.domElement.removeEventListener("pointermove", onPointerMove);
              renderer.domElement.removeEventListener("click", handleClick);
              orbit.dispose();
              geometry.dispose();
              cardMeshesRef.current.forEach((mesh) => {
                mesh.geometry.dispose();
                (mesh.material as THREE.Material).dispose();
              });
              sceneRef.current = null;
            },
          };
          sceneRef.current = handle;
          return handle;
        },
      },
    });
    runtimeRef.current = runtime;
    void runtime.start();
    return () => {
      runtime.stop();
      runtimeRef.current = null;
    };
  }, [motion]);

  useEffect(() => {
    runtimeRef.current?.setMotion(motion);
  }, [motion]);

  const cardStyle = (card: GalleryCard): CSSProperties => ({
    transform: `translate3d(${card.x * 4.6}px, ${-card.y * 34}px, 0)`,
    opacity: hovered === card.id ? 1 : 0.55,
    filter: hovered === card.id ? "drop-shadow(0 0 14px rgba(212,163,115,0.55))" : "none",
    transition: "opacity 0.25s ease, filter 0.25s ease, transform 0.35s cubic-bezier(.2,.8,.2,1)",
  });

  return (
    <section className={styles.galleryWrap} data-gallery={state} aria-label="معرض الصور الحية — السيرة النبوية">
      <div ref={hostRef} className={styles.canvas} aria-hidden="true" />
      <nav className={styles.hud} aria-label="بطاقات المعرض">
        {CARDS.map((card) => (
          <button
            key={card.id}
            type="button"
            className={`${styles.card} ${hovered === card.id ? styles.cardActive : ""}`}
            style={cardStyle(card)}
            onClick={() => window.open(card.src, "_blank", "noopener,noreferrer")}
            onPointerEnter={() => setHovered(card.id)}
            onPointerLeave={() => setHovered(null)}
            title={card.titleAr}
          >
            <span className={styles.cardId}>#{card.id.slice(-2)}</span>
            <span className={styles.cardTitle}>{card.titleAr}</span>
            <span className={styles.cardEn}>{card.titleEn}</span>
          </button>
        ))}
      </nav>
      <p className={styles.hint} aria-live="polite">
        اسحب بالماوس للتنقل بين الصور الثلاثية — انقر على بطاقة لفتح الصورة بحجمها الكامل
      </p>
    </section>
  );
}
