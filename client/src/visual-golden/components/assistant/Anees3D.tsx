import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  ThreeRuntime,
  type ThreeRuntimeContext,
  type ThreeSceneHandle,
} from "@/visual-golden/components/three/three-runtime";
import { useEffectiveMotion } from "@/visual-golden/lib/institution/effective-motion";
import { isLowCapacityDevice, readDeviceCapacitySignals } from "@/visual-golden/lib/institution/device-capacity";
import { AneesMascot } from "./AneesMascot";
import styles from "./Anees3D.module.css";

interface Anees3DProps {
  /** Rendered square size in pixels. */
  size?: number;
  className?: string;
  ariaLabel?: string;
  /** Quieter motion for inline, non-hero placements. */
  calm?: boolean;
  /** Livelier motion while Anees is composing a reply. */
  thinking?: boolean;
  /** Clicking the charm (a desktop-pet interaction) opens the chat. */
  onActivate?: () => void;
  /** Golden feathered wings + halo + orbiting light motes (the «نور» form). */
  winged?: boolean;
  /** Short celebration: faster wing beats, a happy spin and a brighter spark. */
  celebrating?: boolean;
}

interface AneesParts {
  root: THREE.Group;
  sway: THREE.Group;
  spark: THREE.Mesh;
  sparkMaterial: THREE.MeshStandardMaterial;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  leftPupil: THREE.Mesh;
  rightPupil: THREE.Mesh;
  rightArm: THREE.Group;
  leftArm: THREE.Group;
}

/**
 * «أنيس» — the same cheerful robot-child, now a real, freely-rotating 3D
 * companion rendered with Three.js.
 *
 * It reuses the platform's bounded ThreeRuntime (one gated rAF scheduler,
 * visibility + intersection gating, WebGL context-loss recovery, adaptive
 * resolution and a reduced-motion single-frame path), so this small always-on
 * charm stays cheap: no scene-owned rAF, no direct WebGLRenderer, no
 * matchMedia. On a low-capacity device or when WebGL is unavailable it falls
 * back to the original 2D SVG charm, so Anees is never missing.
 *
 * The robot is drawn procedurally from primitives (emerald body, gold
 * accents, crescent spark) — never a screenshot, and never a traced reference.
 */
export function Anees3D({
  size = 56,
  className,
  ariaLabel,
  calm = false,
  thinking = false,
  onActivate,
  winged = true,
  celebrating = false,
}: Anees3DProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const runtimeRef = useRef<ThreeRuntime | null>(null);
  const effectiveMotion = useEffectiveMotion();
  const [webglFailed, setWebglFailed] = useState(false);
  // Wings need room to read; the tiny inline avatars keep the classic silhouette.
  const showWings = winged && size >= 64;
  const moodRef = useRef<{ thinking: boolean; calm: boolean; celebrating: boolean }>({ thinking, calm, celebrating });
  moodRef.current = { thinking, calm, celebrating };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    // A weak device never gets a live WebGL canvas: the SVG charm is the charm.
    if (isLowCapacityDevice(readDeviceCapacitySignals())) {
      setWebglFailed(true);
      return undefined;
    }

    let runtime: ThreeRuntime | null = null;
    runtime = new ThreeRuntime({
      host,
      transparent: true,
      shadows: "off",
      pixelRatioCap: 1.5,
      motion: effectiveMotion,
      adapter: {
        build: (context: ThreeRuntimeContext) => buildAnees(context, moodRef, { winged: showWings }),
      },
      onStateChange: (state) => {
        if (state === "running" || state === "paused") setWebglFailed(false);
        if (state === "context-lost" || state === "fallback") setWebglFailed(true);
      },
      onFallback: () => setWebglFailed(true),
      onContextRestored: () => setWebglFailed(false),
    });
    runtimeRef.current = runtime;
    void runtime.start();

    return () => {
      runtime?.stop();
      runtimeRef.current = null;
    };
  }, [effectiveMotion, showWings]);

  const interactive = Boolean(onActivate);
  return (
    <span
      className={[className, styles.host, interactive ? styles.interactive : ""].filter(Boolean).join(" ")}
      style={{ width: size, height: size }}
      role={interactive ? "button" : "img"}
      tabIndex={interactive ? 0 : undefined}
      aria-label={ariaLabel}
      aria-hidden={ariaLabel ? undefined : true}
      onClick={interactive ? onActivate : undefined}
      onKeyDown={
        interactive
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onActivate?.();
              }
            }
          : undefined
      }
    >
      <div ref={hostRef} className={styles.canvasHost} aria-hidden="true" />
      {webglFailed ? (
        <span className={styles.fallback} aria-hidden="true">
          <AneesMascot size={Math.round(size * 0.92)} thinking={thinking} calm={calm} winged={showWings} />
        </span>
      ) : null}
    </span>
  );
}

/** A single tapered, gently curved feather, reused for every wing feather. */
function createFeatherGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.15, 0.07, 0.23, 0.34, 0.16, 0.7);
  shape.bezierCurveTo(0.12, 0.92, 0.05, 1.02, 0, 1.06);
  shape.bezierCurveTo(-0.05, 0.95, -0.1, 0.74, -0.1, 0.5);
  shape.bezierCurveTo(-0.1, 0.26, -0.06, 0.08, 0, 0);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.007,
    bevelSegments: 2,
    curveSegments: 12,
  });
  geometry.translate(0, 0, -0.008);
  return geometry;
}

function buildAnees(
  context: ThreeRuntimeContext,
  mood: { current: { thinking: boolean; calm: boolean; celebrating: boolean } },
  options: { winged: boolean } = { winged: false },
): ThreeSceneHandle {
  let reducedMotion = context.motion === "reduced";
  const { renderer } = context;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 30);
  camera.position.set(0, 0.12, 2.7);
  camera.lookAt(0, 0.02, 0);

  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  // Brand palette: emerald body, warm gold trim, ivory face.
  const emerald = new THREE.MeshStandardMaterial({
    color: 0x125741,
    roughness: 0.32,
    metalness: 0.28,
    emissive: 0x0a2e23,
    emissiveIntensity: 0.4,
  });
  const emeraldDeep = new THREE.MeshStandardMaterial({
    color: 0x0c3f2e,
    roughness: 0.4,
    metalness: 0.24,
    emissive: 0x072a1f,
    emissiveIntensity: 0.35,
  });
  const gold = new THREE.MeshStandardMaterial({
    color: 0xe8c547,
    roughness: 0.22,
    metalness: 0.92,
    emissive: 0x6b4500,
    emissiveIntensity: 0.5,
  });
  const ivory = new THREE.MeshStandardMaterial({
    color: 0xfbf7ea,
    roughness: 0.35,
    metalness: 0.05,
    emissive: 0x5a4e2a,
    emissiveIntensity: 0.12,
  });
  const visor = new THREE.MeshStandardMaterial({
    color: 0x06221a,
    roughness: 0.15,
    metalness: 0.4,
    emissive: 0x0a352a,
    emissiveIntensity: 0.5,
  });
  const pupil = new THREE.MeshStandardMaterial({
    color: 0x0b1f1a,
    roughness: 0.3,
    metalness: 0.1,
  });
  const sparkMaterial = new THREE.MeshStandardMaterial({
    color: 0xf6e6a8,
    roughness: 0.2,
    metalness: 0.6,
    emissive: 0xf6d86b,
    emissiveIntensity: 1.1,
  });

  const root = new THREE.Group();
  const sway = new THREE.Group();
  root.add(sway);
  scene.add(root);

  // Head --------------------------------------------------------------------
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.56, 40, 32), emerald);
  head.scale.set(1, 0.94, 0.96);
  head.position.set(0, 0.42, 0);
  sway.add(head);

  const headSheen = new THREE.Mesh(
    new THREE.SphereGeometry(0.562, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({
      color: 0x2fae7d,
      roughness: 0.2,
      metalness: 0.35,
      transparent: true,
      opacity: 0.22,
    }),
  );
  headSheen.scale.set(1, 0.94, 0.96);
  headSheen.position.set(0, 0.42, 0);
  sway.add(headSheen);

  // Visor + face ------------------------------------------------------------
  const facePlate = new THREE.Mesh(new THREE.SphereGeometry(0.44, 36, 24), visor);
  facePlate.scale.set(1, 0.78, 0.62);
  facePlate.position.set(0, 0.34, 0.24);
  sway.add(facePlate);

  const eyeGeometry = new THREE.SphereGeometry(0.105, 20, 16);
  const leftEye = new THREE.Mesh(eyeGeometry, ivory);
  leftEye.position.set(-0.17, 0.4, 0.5);
  const rightEye = new THREE.Mesh(eyeGeometry, ivory);
  rightEye.position.set(0.17, 0.4, 0.5);
  const leftPupil = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 12), pupil);
  leftPupil.position.set(-0.17, 0.39, 0.585);
  const rightPupil = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 12), pupil);
  rightPupil.position.set(0.17, 0.39, 0.585);
  sway.add(leftEye, rightEye, leftPupil, rightPupil);

  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.13, 0.018, 10, 24, Math.PI * 0.9),
    gold,
  );
  smile.position.set(0, 0.28, 0.5);
  smile.rotation.set(0.12, 0, Math.PI + Math.PI * 0.05);
  sway.add(smile);

  // Ears (little gold discs) -------------------------------------------------
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 24), gold);
    ear.rotation.z = Math.PI / 2;
    ear.position.set(side * 0.56, 0.44, 0);
    sway.add(ear);
  }

  // Antenna + crescent spark ------------------------------------------------
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.34, 12), gold);
  antenna.position.set(0, 1.02, 0);
  sway.add(antenna);
  const spark = new THREE.Mesh(new THREE.IcosahedronGeometry(0.085, 1), sparkMaterial);
  spark.position.set(0, 1.22, 0);
  sway.add(spark);

  // Body --------------------------------------------------------------------
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 36, 28), emeraldDeep);
  body.scale.set(1, 1.02, 0.9);
  body.position.set(0, -0.14, 0);
  sway.add(body);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 18), gold);
  chest.scale.set(1.15, 1, 0.6);
  chest.position.set(0, -0.08, 0.3);
  sway.add(chest);
  for (const side of [-1, 1]) {
    const button = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), ivory);
    button.position.set(side * 0.12, -0.2, 0.34);
    sway.add(button);
  }

  // Arms (pivot at the shoulder so the wave reads) --------------------------
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.4, -0.02, 0.04);
  const leftArmMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.26, 6, 12), gold);
  leftArmMesh.position.set(0, -0.16, 0);
  leftArmMesh.rotation.z = 0.16;
  leftArm.add(leftArmMesh);
  sway.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.4, -0.02, 0.04);
  const rightArmMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.26, 6, 12), gold);
  rightArmMesh.position.set(0, -0.16, 0);
  rightArmMesh.rotation.z = -0.16;
  rightArm.add(rightArmMesh);
  sway.add(rightArm);

  // Hovering feet -----------------------------------------------------------
  for (const side of [-1, 1]) {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14), gold);
    foot.scale.set(1, 0.55, 1.25);
    foot.position.set(side * 0.2, -0.56, 0.02);
    sway.add(foot);
  }

  // «نور» form: feathered wings, a floating halo and orbiting light motes ----
  const wings: THREE.Group[] = [];
  const motes: THREE.Mesh[] = [];
  let halo: THREE.Mesh | null = null;
  if (options.winged) {
    const featherGeometry = createFeatherGeometry();
    const goldFeather = new THREE.MeshStandardMaterial({
      color: 0xf3d87e,
      roughness: 0.28,
      metalness: 0.72,
      emissive: 0x8a5f14,
      emissiveIntensity: 0.42,
      side: THREE.DoubleSide,
    });
    const ivoryFeather = new THREE.MeshStandardMaterial({
      color: 0xfdf6e2,
      roughness: 0.42,
      metalness: 0.22,
      emissive: 0x6b5a2a,
      emissiveIntensity: 0.28,
      side: THREE.DoubleSide,
    });

    for (const side of [-1, 1]) {
      const wing = new THREE.Group();
      wing.position.set(0.3, 0.02, -0.26);
      wing.scale.x = side;
      const featherCount = 6;
      for (let i = 0; i < featherCount; i += 1) {
        const t = i / (featherCount - 1);
        const feather = new THREE.Mesh(featherGeometry, i % 2 === 0 ? ivoryFeather : goldFeather);
        feather.scale.set(0.5 + t * 0.28, 0.44 + t * 0.42, 0.6);
        feather.position.set(0.02 + t * 0.1, -0.04 + t * 0.05, -0.012 * i);
        feather.rotation.z = -(0.28 + t * 0.95);
        feather.rotation.y = 0.22;
        wing.add(feather);
      }
      sway.add(wing);
      wings.push(wing);
    }

    halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.3, 0.011, 8, 48),
      new THREE.MeshStandardMaterial({
        color: 0xfbe9a2,
        roughness: 0.18,
        metalness: 0.85,
        emissive: 0xf6d86b,
        emissiveIntensity: 1.15,
      }),
    );
    halo.position.set(0, 1.44, 0);
    halo.rotation.x = Math.PI / 2.1;
    sway.add(halo);

    const moteGeometry = new THREE.IcosahedronGeometry(0.026, 0);
    for (let i = 0; i < 7; i += 1) {
      const mote = new THREE.Mesh(moteGeometry, sparkMaterial);
      root.add(mote);
      motes.push(mote);
    }
  }

  // Lighting ----------------------------------------------------------------
  scene.add(new THREE.AmbientLight(0xfff4dc, 0.55));
  const keyLight = new THREE.DirectionalLight(0xffe3b0, 1.7);
  keyLight.position.set(2.2, 3.4, 3);
  scene.add(keyLight);
  const rimLight = new THREE.PointLight(0x2fae7d, 6, 14, 2);
  rimLight.position.set(-2.4, 0.6, -1.6);
  scene.add(rimLight);
  const goldLight = new THREE.PointLight(0xf6d86b, 3, 10, 2);
  goldLight.position.set(0, 0.4, 2.2);
  scene.add(goldLight);

  // Cleanup -----------------------------------------------------------------
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const disposeScene = () => {
    scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        geometries.add(object.geometry);
        const material = object.material;
        if (Array.isArray(material)) material.forEach((item) => materials.add(item));
        else materials.add(material);
      }
    });
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
  };
  context.registerDisposable(disposeScene);

  const parts: AneesParts = {
    root,
    sway,
    spark,
    sparkMaterial,
    leftEye,
    rightEye,
    leftPupil,
    rightPupil,
    rightArm,
    leftArm,
  };

  let celebrationSpin = 0;
  const frame = (delta: number, time: number) => {
    const { thinking, calm, celebrating } = mood.current;
    const excited = celebrating ? 2.4 : thinking ? 1.85 : 1;
    const gentle = calm && !celebrating ? 0.5 : 1;
    const motion = reducedMotion ? 0 : 1;

    // Idle hop: a soft vertical bob plus a subtle squash at the feet.
    const hop = motion * Math.sin(time * 2.3 * excited * gentle);
    root.position.y = hop * 0.05;
    const squash = 1 + motion * hop * -0.012;
    sway.scale.y = squash;

    // Gentle side-to-side sway.
    sway.rotation.z = motion * Math.sin(time * 1.15 * gentle) * 0.07;
    sway.rotation.x = motion * Math.sin(time * 0.8 * gentle) * 0.03;

    // Blink: briefly flatten both eyes and pupils together.
    const blinkPhase = (time * (thinking ? 0.7 : 1)) % 4.6;
    const blinking = blinkPhase > 4.3 && blinkPhase < 4.5;
    const eyeScale = blinking ? 0.12 : 1;
    parts.leftEye.scale.y = eyeScale;
    parts.rightEye.scale.y = eyeScale;
    parts.leftPupil.scale.y = eyeScale;
    parts.rightPupil.scale.y = eyeScale;
    // Look gently toward the camera when Anees is active.
    const look = thinking ? 0.05 : 0.02;
    parts.leftPupil.position.x = -0.17 + look;
    parts.rightPupil.position.x = 0.17 + look;

    // The raised arm waves hello, quicker while thinking.
    const wave = motion * (Math.sin(time * (thinking ? 7 : 3.4) * gentle) * 0.5 + 0.5);
    parts.rightArm.rotation.z = -0.16 - wave * 0.7;
    parts.leftArm.rotation.z = 0.16 + motion * Math.sin(time * 1.6 * gentle) * 0.05;

    // Crescent spark pulses (and spins a touch) — brighter and quicker when busy.
    parts.spark.rotation.y = time * (thinking ? 2.4 : 0.9);
    parts.sparkMaterial.emissiveIntensity =
      0.9 + motion * (Math.sin(time * (thinking ? 9 : 3)) * 0.5 + 0.5) * (thinking ? 0.9 : 0.4);
    const sparkScale = 1 + motion * Math.sin(time * (thinking ? 9 : 3)) * 0.08;
    parts.spark.scale.setScalar(sparkScale);

    // Wing beats: the two wings mirror each other, and a celebration makes
    // Anees flutter like a little lantern-bird instead of a hovering robot.
    if (wings.length === 2) {
      const beat = Math.sin(time * (celebrating ? 11 : thinking ? 6.5 : 3.1));
      const lift = Math.cos(time * (celebrating ? 11 : thinking ? 6.5 : 3.1));
      const amplitude = celebrating ? 0.62 : thinking ? 0.42 : 0.3;
      wings.forEach((wing, index) => {
        const side = index === 0 ? -1 : 1;
        const flap = reducedMotion ? 0 : beat * amplitude;
        wing.rotation.y = side * (0.18 + flap);
        wing.rotation.z = side * (0.06 + (reducedMotion ? 0 : lift * 0.12));
      });
    }

    if (halo) {
      halo.rotation.z = reducedMotion ? 0 : time * 0.35;
      halo.position.y = 1.44 + motion * Math.sin(time * 1.6) * 0.02;
    }

    motes.forEach((mote, index) => {
      const angle = (reducedMotion ? 0 : time * (celebrating ? 1.9 : 0.75)) + (index * Math.PI * 2) / motes.length;
      const radius = 0.92 + Math.sin(time * 0.9 + index) * 0.06;
      mote.position.set(
        Math.cos(angle) * radius,
        0.24 + Math.sin(angle * 1.4 + index) * 0.42,
        Math.sin(angle) * radius * 0.55,
      );
      mote.scale.setScalar(0.7 + (Math.sin(time * 2.4 + index) * 0.5 + 0.5) * (celebrating ? 1.1 : 0.6));
    });

    // A very slow, free turn so the charm reads as a real 3D object, not a
    // flat icon. It never stops (hence "freely rotating") but stays subtle.
    if (celebrating && !reducedMotion) celebrationSpin += delta * 5.2;
    else celebrationSpin *= Math.max(0, 1 - delta * 2.4);
    if (!reducedMotion) root.rotation.y = Math.sin(time * 0.35) * 0.32 + celebrationSpin;
    else root.rotation.y = 0;

    void delta;
    renderer.render(scene, camera);
  };

  const resize = (width: number, height: number) => {
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  };

  return {
    frame,
    resize,
    setMotion(motion) {
      reducedMotion = motion === "reduced";
      context.invalidate();
    },
    dispose: disposeScene,
  } satisfies ThreeSceneHandle;
}

Anees3D.displayName = "Anees3D";
