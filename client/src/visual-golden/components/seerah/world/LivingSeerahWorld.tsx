/**
 * LivingSeerahWorld — The main walkable 3D world experience.
 *
 * Integrates all world systems on top of the shared ThreeRuntime (one rAF
 * scheduler, one renderer, one lifecycle owner):
 * - FirstPersonController for continuous movement + collision
 * - WorldTerrain for procedural ground (analytic height sampler)
 * - WorldAtmosphere for sky, fog, particles
 * - WorldLife for animated entities (with solid colliders)
 * - WorldAudio for opt-in synthesized spatial sound
 * - WorldInteraction for proximity interactions → governed content
 * - WorldHUD for in-world UI
 *
 * Entry: /seerah/world (with optional ?scene= query)
 * Exit: Returns to /seerah reading experience (wouter navigation).
 *
 * Religious guardrails: no depiction of the Prophet ﷺ or companions, no
 * fabricated quotes; every scene carries an artistic-reconstruction
 * disclosure and links only to governed Seerah records.
 */

import { useCallback, useEffect, useRef, useState, useMemo, Suspense, lazy, type ReactNode } from "react";
import * as THREE from "three";
import { ThreeRuntime, detectGraphicsTier, type ThreeRuntimeContext, type ThreeSceneAdapter } from "@/visual-golden/components/three/three-runtime";
import { useEffectiveMotion } from "@/visual-golden/lib/institution/effective-motion";
import { readDeviceCapacitySignals } from "@/visual-golden/lib/institution/device-capacity";
import {
  resolveWorldGraphicsProfile,
  type WorldGraphicsProfile,
} from "./world-graphics-profile";
import { FirstPersonController } from "./FirstPersonController";
import { generateWorldTerrain, sampleTerrainHeight } from "./WorldTerrain";
import { createWorldRoads } from "./WorldRoads";
import { createWorldLandmarks } from "./WorldLandmarks";
import {
  createSkyDome,
  createHorizonMeshes,
  setupFog,
  createSunLight,
  createSunGlow,
  createDustMotes,
  updateDustMotes,
  settleDustMotes,
  createHemisphereLight,
  createNightStars,
  updateNightStars,
  FootstepDust,
  WorldParticleSystem,
} from "./WorldAtmosphere";
import { WorldLife } from "./WorldLife";
import { createWorldImportedProps } from "./WorldImportedProps";
import { createWorldLivingProps } from "./WorldLivingProps";
import { WorldEnvironment, type WorldEnvironmentSnapshot } from "./WorldEnvironment";
import { WorldVitality, type WorldVitalitySnapshot } from "./WorldVitality";
import { WorldTouchControls } from "./WorldTouchControls";
import { createWorldDetails } from "./WorldDetails";
import { WorldAudio } from "./WorldAudio";
import { WorldInteraction, type InteractionPrompt } from "./WorldInteraction.tsx";
import { getWorldScene, DEFAULT_WORLD_SCENE } from "./WorldSceneRegistry";
import { applyWorldPresentation, type WorldPresentation } from "./world-presentation";
import { AmbientCrowdManager } from "./ambient/AmbientCrowdManager";
import { AMBIENT_SCENE_PRESETS } from "./ambient/AmbientPresetRegistry";
import { getSceneAudioProfile, resolveStepSurface } from "./population/AudioRegistry";
import { buildLandmarkInteractionBindings } from "./population/LandmarkInteractions";
import { getPopulationProfile } from "./population/PopulationRegistry";
import { subscribeRecitationYield } from "./population/recitationBus";
import type { AmbientPresetName, AmbientQualityTier } from "./ambient/AmbientTypes";
import type { WorldGraphicsTier, WorldPlayerState, WorldRuntimeContext, WorldSceneHandle } from "./world-types";
import { RenderBridge } from "@/visual-golden/universe/render-bridge";
import { FloatingOriginTracker } from "@/visual-golden/universe/floating-origin";
import { threePositionToWgs84 } from "@/visual-golden/universe/geo";
import { getSceneGeoAnchor } from "@/visual-golden/universe/scene-geo";
import { disposeSceneGraph } from "@/visual-golden/universe/scene-disposal";
import type { WorldRuntimeObserver } from "@/visual-golden/universe/world-core";
import styles from "./LivingSeerahWorld.module.css";

// Lazy-load HUD to reduce initial bundle.
const WorldHUDComponent = lazy(() => import("./WorldHUD").then((m) => ({ default: m.WorldHUD })));

/** Live state handed to an optional custom HUD/chrome renderer. */
export interface WorldChromeContext {
  playerState: WorldPlayerState;
  graphicsTier: WorldGraphicsTier;
  reducedMotion: boolean;
  prompt: InteractionPrompt | null;
  audio: { muted: boolean; volume: number } | null;
  worldNameAr: string;
  heading: number;
  environment: WorldEnvironmentSnapshot | null;
  vitality: WorldVitalitySnapshot | null;
  currentSceneId: string;
  onNavigate?: (url: string) => void;
  onExit: () => void;
  onToggleMute: () => void;
  onInteract: () => void;
  /** Witness Eye HUD state. */
  sensoryReduced?: boolean;
  onToggleSensoryReduced?: () => void;
  audioLayers?: Array<{ id: string; layer: string; gain: number }>;
  recitationYielding?: boolean;
  landmarkCard?: {
    title: string; subtitle: string; description: string; noteAr: string;
    eventTitle: string | null; eventText: string | null; chapterTitle: string | null; disclosure: string;
  } | null;
  onCloseLandmarkCard?: () => void;
}

interface LivingSeerahWorldProps {
  /** Scene ID to load (defaults to desert-camp). */
  sceneId?: string;
  /**
   * Optional lighting/atmosphere presentation applied to the scene without
   * cloning it. Stable object identity per stage is expected.
   */
  presentation?: WorldPresentation;
  /**
   * Optional custom HUD. When supplied it replaces the default WorldHUD and
   * receives live, throttled world state (the world engine is unchanged).
   */
  renderChrome?: (context: WorldChromeContext) => ReactNode;
  /** Hide the built-in reconstruction plaque (custom chrome owns it). */
  hideDisclosure?: boolean;
  /** Skip the built-in golden title card (custom chrome owns the reveal). */
  hideEntrance?: boolean;
  /** Stage identifier published for evidence (never used by the engine). */
  stageId?: string;
  /** Callback when user exits the world. */
  onExit: () => void;
  /** Callback when WebGL is unavailable. */
  onUnavailable: () => void;
  /** Navigate to governed content (wouter navigate from the host page). */
  onNavigate?: (url: string) => void;
  /** Full viewport immersive mode. */
  immersive?: boolean;
  /** Initial player position override. */
  initialPosition?: THREE.Vector3;
  /** Initial yaw override. */
  initialYaw?: number;
  /**
   * The authored vantage point the traveller opened the world at. Published
   * as a diagnostic so evidence and support can tell which view a capture
   * or a report refers to.
   */
  viewpointId?: string;
  /**
   * Arabic name of the scene the traveller came from. When present, the
   * world opens with a cinematic travel transition instead of the plain
   * title card.
   */
  travelFromAr?: string;
  /** Current scene id (used by the HUD station log). */
  onSceneVisited?: (sceneId: string) => void;
  /**
   * Cinematic Play-to-Enter flight: when present (and motion is full), the
   * camera starts at `from` with input locked, flies to the scene entry pose
   * over `duration` seconds with an ease-in-out arc, then hands control to
   * the player. Under reduced motion the flight is skipped and the world
   * opens directly at the entry pose.
   */
  entryFlight?: { from: THREE.Vector3; duration?: number };
  /** Called once the world build has finished and rendering has begun. */
  onReady?: () => void;
  /** Called when the entry flight begins. */
  onEntryFlightStart?: () => void;
  /** Called when the entry flight completes and input is handed over. */
  onEntryFlightComplete?: () => void;
  /**
   * Optional Eye P02 lifecycle sink (page-owned WorldCore). The legacy route
   * omits it; the universe shell supplies it to observe real build, ready,
   * unload and origin telemetry.
   */
  observer?: WorldRuntimeObserver;
}

/** Internal state of an in-progress Play-to-Enter camera flight. */
interface EntryFlightState {
  t: number;
  from: THREE.Vector3;
  to: THREE.Vector3;
  yaw: number;
  duration: number;
  arc: number;
}

/** HUD state is throttled — React must not re-render at frame rate. */
const HUD_UPDATE_INTERVAL = 0.12; // ~8 Hz
/** Keep discrete frames flowing briefly after input under reduced motion. */
const REDUCED_MOTION_GRACE_SECONDS = 0.7;
/** Base vertical field of view for the world camera. */
const BASE_FOV = 70;
/** Extra lens width while sprinting — the world opens up at speed. */
const SPRINT_FOV_BONUS = 9;
/** The widest the portrait lens may open before the view turns fish-eye. */
const MAX_PORTRAIT_FOV = 88;

/**
 * Open the lens on a portrait screen.
 *
 * A 70° vertical field on a 9:19.5 phone leaves barely a corridor of
 * horizontal view, so the traveller sees a wall instead of a place. The
 * vertical field widens until the horizontal one is usable again, with a
 * hard ceiling so the view never becomes a fish-eye.
 */
function fovForAspect(aspect: number): number {
  if (!Number.isFinite(aspect) || aspect <= 0) return BASE_FOV;
  if (aspect >= 1) return BASE_FOV;
  const half = Math.tan((BASE_FOV * Math.PI) / 360);
  const widened = (2 * Math.atan(half / aspect) * 180) / Math.PI;
  return Math.min(MAX_PORTRAIT_FOV, Math.max(BASE_FOV, widened));
}

/**
 * Resolve the world's quality policy for this session.
 *
 * The runtime resolves a general tier from CPU/memory/reduced-motion; the
 * world then adds the viewport shape and the phone-specific trade. Both
 * decisions are made from the same browser signals, once, so the renderer
 * budget and the geometry budget can never disagree.
 */
function resolveSessionWorldProfile(reducedMotion: boolean): WorldGraphicsProfile {
  if (typeof window === "undefined") {
    return resolveWorldGraphicsProfile({
      runtimeTier: "balanced",
      coarsePointer: false,
      viewportWidth: 1440,
      viewportHeight: 900,
    });
  }
  const signals = readDeviceCapacitySignals();
  const runtimeTier = detectGraphicsTier({ ...signals, reducedMotion });
  return resolveWorldGraphicsProfile({
    runtimeTier,
    coarsePointer: signals.coarsePointer === true,
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    hardwareConcurrency: signals.hardwareConcurrency,
    deviceMemory: signals.deviceMemory,
    saveData: signals.saveData,
    reducedMotion,
  });
}

const EMPTY_PLAYER_STATE: WorldPlayerState = {
  position: new THREE.Vector3(),
  velocity: new THREE.Vector3(),
  yaw: 0,
  pitch: 0,
  onGround: false,
  sprinting: false,
  crouching: false,
};

export function LivingSeerahWorld({
  sceneId = "desert-camp",
  presentation,
  renderChrome,
  hideDisclosure = false,
  hideEntrance = false,
  stageId,
  onExit,
  onUnavailable,
  onNavigate,
  immersive = true,
  initialPosition,
  initialYaw,
  viewpointId,
  travelFromAr,
  onSceneVisited,
  entryFlight,
  onReady,
  onEntryFlightStart,
  onEntryFlightComplete,
  observer,
}: LivingSeerahWorldProps) {
  const effectiveMotion = useEffectiveMotion();
  const reducedMotion = effectiveMotion === "reduced";

  const rootRef = useRef<HTMLElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const runtimeRef = useRef<ThreeRuntime | null>(null);
  /** Eye P02: per-scene resource ledger; finalized during runtime.stop(). */
  const bridgeRef = useRef<RenderBridge | null>(null);
  const loadTokenRef = useRef("");
  const observerRef = useRef(observer);
  observerRef.current = observer;

  // World systems (owned by the runtime build, released via registerDisposable).
  const controllerRef = useRef<FirstPersonController | null>(null);
  const audioRef = useRef<WorldAudio | null>(null);
  // Live handle on the interaction system so touch users can activate a
  // nearby point of interest without a physical keyboard.
  const interactionRef = useRef<WorldInteraction | null>(null);

  // HUD state (throttled snapshots — never per-frame setState).
  const [playerState, setPlayerState] = useState<WorldPlayerState>(EMPTY_PLAYER_STATE);
  const [graphicsTier, setGraphicsTier] = useState<WorldGraphicsTier>("balanced");
  const [worldNameAr, setWorldNameAr] = useState("");
  const [currentPrompt, setCurrentPrompt] = useState<InteractionPrompt | null>(null);
  const [audioState, setAudioState] = useState<{ muted: boolean; volume: number } | null>(null);
  /** Throttled environment snapshot (time, weather, wind) for the HUD. */
  const [environmentSnapshot, setEnvironmentSnapshot] = useState<WorldEnvironmentSnapshot | null>(null);
  const [vitalitySnapshot, setVitalitySnapshot] = useState<WorldVitalitySnapshot | null>(null);
  /** Witness Eye — Sensory reduced audio + live layer indicator + landmark card. */
  const [sensoryReduced, setSensoryReduced] = useState(false);
  const [audioLayers, setAudioLayers] = useState<Array<{ id: string; layer: string; gain: number }>>([]);
  const [recitationYielding, setRecitationYielding] = useState(false);
  const [landmarkCard, setLandmarkCard] = useState<{
    title: string; subtitle: string; description: string; noteAr: string;
    eventTitle: string | null; eventText: string | null; chapterTitle: string | null; disclosure: string;
  } | null>(null);
  const sensoryReducedRef = useRef(false);
  sensoryReducedRef.current = sensoryReduced;
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [entered, setEntered] = useState(false);
  const [entranceGone, setEntranceGone] = useState(false);
  // Travel veil: shown while the traveller arrives from another scene.
  const [travelVeil, setTravelVeil] = useState(() => Boolean(travelFromAr));

  // Travel arrival transition (reduced motion: no veil at all).
  useEffect(() => {
    if (!travelFromAr) {
      setTravelVeil(false);
      return;
    }
    if (reducedMotion) {
      setTravelVeil(false);
      return;
    }
    setTravelVeil(true);
    const timer = setTimeout(() => setTravelVeil(false), 2600);
    return () => clearTimeout(timer);
  }, [travelFromAr, reducedMotion]);

  // Scene config (stable per sceneId + presentation).
  const baseSceneConfig = useMemo(
    () => getWorldScene(sceneId) ?? DEFAULT_WORLD_SCENE,
    [sceneId],
  );
  const sceneConfig = useMemo(
    () => applyWorldPresentation(baseSceneConfig, presentation),
    [baseSceneConfig, presentation],
  );

  // Live refs so the adapter never depends on changing callbacks/state.
  const callbacksRef = useRef({ onExit, onUnavailable, onNavigate, onSceneVisited, onReady, onEntryFlightStart, onEntryFlightComplete });
  callbacksRef.current = { onExit, onUnavailable, onNavigate, onSceneVisited, onReady, onEntryFlightStart, onEntryFlightComplete };
  const motionRef = useRef(reducedMotion);
  motionRef.current = reducedMotion;
  const initialRef = useRef({ position: initialPosition, yaw: initialYaw });
  initialRef.current = { position: initialPosition, yaw: initialYaw };
  const viewpointRef = useRef(viewpointId ?? "entry");
  viewpointRef.current = viewpointId ?? "entry";
  const entryFlightRef = useRef(entryFlight);
  entryFlightRef.current = entryFlight;
  /** Active Play-to-Enter camera flight (null when idle or reduced motion). */
  const flightRef = useRef<EntryFlightState | null>(null);
  const gestureRef = useRef(false);
  const hudTimerRef = useRef(0);
  const reducedGraceRef = useRef(0);
  const dustMotesRef = useRef<THREE.Points | null>(null);
  const starsRef = useRef<THREE.Points | null>(null);
  const footDustRef = useRef<FootstepDust | null>(null);

  const threeSceneRef = useRef<THREE.Scene | null>(null);
  const threeCameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  /**
   * The world's own quality policy for this session. Resolved once from the
   * device before the runtime starts, then read by every subsystem during
   * the build. Kept in a ref so the adapter never rebuilds for it.
   */
  const profileRef = useRef<WorldGraphicsProfile | null>(null);

  /**
   * The session policy. Resolved from the same browser signals the runtime
   * reads, so the scene's geometry budget and the renderer's budget agree.
   * Recomputing on a motion change does not rebuild the world; the ref only
   * feeds the next build (the runtime applies motion live).
   */
  const worldProfile = useMemo(
    () => resolveSessionWorldProfile(reducedMotion),
    [reducedMotion],
  );
  profileRef.current = worldProfile;

  /**
   * Touch devices get the visible controls. The check is a one-time read:
   * a handset does not turn into a desktop mid-session, and a live media
   * query would only add work to the frame budget.
   */
  const touchMode = useMemo(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return false;
    }
    return window.matchMedia("(pointer: coarse)").matches;
  }, []);
  const touchModeRef = useRef(touchMode);
  touchModeRef.current = touchMode;
  /** The aspect-adjusted base lens, so the sprint bonus follows the screen. */
  const baseFovRef = useRef(BASE_FOV);

  const initializeWorld = useCallback(async (threeContext: ThreeRuntimeContext): Promise<WorldSceneHandle> => {
    const {
      renderer,
      graphicsTier: tier,
      shadowsEnabled,
      registerDisposable: runtimeRegisterDisposable,
      signal,
      host,
    } = threeContext;
    const config = sceneConfig;

    // Eye P02: one ledger per scene mount. The finalizer is registered first so
    // the runtime's reverse-order cleanup runs it after every scene resource.
    const loadToken = observerRef.current?.sceneBuildStarted(config.id) ?? "";
    loadTokenRef.current = loadToken;
    const bridge = new RenderBridge({ renderer, sceneId: config.id });
    bridgeRef.current = bridge;
    bridge.attachFinalizer(runtimeRegisterDisposable);
    const registerDisposable = bridge.wrapRegister(runtimeRegisterDisposable);
    const originTracker = new FloatingOriginTracker(config.id);
    // Resolved by the effect below before the runtime starts; every subsystem
    // below honours this single policy instead of inventing its own scales.
    const profile = profileRef.current as WorldGraphicsProfile;

    const scene = new THREE.Scene();
    threeSceneRef.current = scene;
    // The sky dome radius is max(bounds)*1.2 and it is centred on the origin,
    // so a spawn far from the origin can push its far surface past the far
    // plane (hijrah-road spawns at z=150 → 384 + 150 = 534m). Keep the far
    // plane beyond the dome plus the largest spawn offset so the sky never
    // clips into a background-coloured hole.
    const skyRadius = Math.max(config.bounds.width, config.bounds.depth) * 1.2;
    const spawnOffset = Math.max(config.entryPosition.length(), Math.max(config.bounds.width, config.bounds.depth) / 2);
    const initialAspect = Math.max(1, host.clientWidth) / Math.max(1, host.clientHeight);
    baseFovRef.current = fovForAspect(initialAspect);
    const camera = new THREE.PerspectiveCamera(baseFovRef.current, initialAspect, 0.1, skyRadius + spawnOffset + 120);
    threeCameraRef.current = camera;

    setGraphicsTier(tier);

    // Publish the resolved policy so browser evidence can explain exactly
    // which trade this device received, without reading scene internals.
    host.dataset.worldProfileTier = profile.tier;
    host.dataset.worldProfileHandheld = String(profile.handheld);
    host.dataset.worldProfileTablet = String(profile.tablet);
    host.dataset.worldProfilePixelRatio = profile.maxPixelRatio.toFixed(2);
    host.dataset.worldProfileFrameIntervalMs = profile.frameIntervalMs.toFixed(1);
    host.dataset.worldProfileDetailScale = profile.detailScale.toFixed(2);
    host.dataset.worldProfileParticleScale = profile.particleScale.toFixed(2);
    host.dataset.worldProfileAmbientScale = profile.ambientScale.toFixed(2);
    host.dataset.worldProfileTextureScale = profile.textureScale.toFixed(2);
    host.dataset.worldProfileReasons = profile.reasons.join(" | ");

    // Shared time + player view for subsystems (mutated per frame, no React).
    const timeState = { delta: 0, elapsed: 0 };
    const worldContext: WorldRuntimeContext = {
      renderer,
      host,
      scene,
      camera,
      graphicsTier: tier,
      shadowsEnabled,
      signal,
      invalidate: () => threeContext.invalidate(),
      registerDisposable,
      playerState: { ...EMPTY_PLAYER_STATE, position: new THREE.Vector3(), velocity: new THREE.Vector3() },
      get deltaTime() { return timeState.delta; },
      get elapsedTime() { return timeState.elapsed; },
    };

    // ---- CINEMATIC COLOR PIPELINE ----
    // ACES filmic tone mapping (same treatment as the Library halls and the
    // entrance door) — golden highlights roll off softly instead of clipping,
    // and shadow detail survives. Restored on dispose for the shared runtime.
    const prevToneMapping = renderer.toneMapping;
    const prevExposure = renderer.toneMappingExposure;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = presentation?.exposure ?? 1.15;
    registerDisposable(() => {
      renderer.toneMapping = prevToneMapping;
      renderer.toneMappingExposure = prevExposure;
    });

    // ---- ATMOSPHERE ----
    setupFog(scene, config);
    scene.background = new THREE.Color(config.skyColor);

    const skyDome = createSkyDome(config, tier);
    scene.add(skyDome);
    registerDisposable(() => {
      skyDome.geometry.dispose();
      (skyDome.material as THREE.Material).dispose();
    });

    const horizonGroup = createHorizonMeshes(config, tier, shadowsEnabled);
    scene.add(horizonGroup);
    registerDisposable(() => {
      horizonGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (obj.material instanceof THREE.Material) obj.material.dispose();
        }
      });
    });

    const sun = createSunLight(config, shadowsEnabled, tier === "high" ? 2048 : 1024);
    scene.add(sun);
    registerDisposable(() => { sun.shadow?.map?.dispose(); });

    const hemi = createHemisphereLight(config);
    scene.add(hemi);

    // Warm bounce fill from the anti-sun side (no shadows): rock faces turned
    // away from the sun keep a believable golden-hour bounce instead of
    // collapsing to black under ACES.
    const bounce = new THREE.DirectionalLight(
      new THREE.Color(config.sunColor).lerp(new THREE.Color(config.groundColor), 0.5),
      0.5,
    );
    bounce.position.copy(config.sunPosition.clone().negate().setY(Math.abs(config.sunPosition.y) * 0.6));
    scene.add(bounce);

    // ---- CINEMATIC SUN GLOW (camera-facing sprites, not a light source) ----
    const sunGlow = createSunGlow(config);
    scene.add(sunGlow);
    registerDisposable(() => {
      sunGlow.traverse((obj) => {
        if (obj instanceof THREE.Sprite) obj.material.dispose();
      });
      (sunGlow.userData.glowTexture as THREE.Texture | undefined)?.dispose();
    });

    // ---- DUST MOTES (GPU-animated; static under reduced motion) ----
    const dustMotes = createDustMotes(config, tier, profile.particleScale);
    dustMotesRef.current = dustMotes;
    scene.add(dustMotes);
    registerDisposable(() => {
      dustMotes.geometry.dispose();
      const m = dustMotes.material;
      if (Array.isArray(m)) m.forEach((x) => x.dispose());
      else m.dispose();
      if (dustMotesRef.current === dustMotes) dustMotesRef.current = null;
    });

    // ---- NIGHT STARS (the environment brings them out after dusk) ----
    // A moonless desert sky needs a real sky: hundreds of twinkling
    // points instead of a flat black gradient. The stars exist in every
    // world now; the environment fades them in with the night.
    const stars = createNightStars(config, tier, profile.particleScale);
    stars.visible = Boolean(config.night);
    starsRef.current = stars;
    scene.add(stars);
    registerDisposable(() => {
      stars.geometry.dispose();
      const m = stars.material;
      if (Array.isArray(m)) m.forEach((x) => x.dispose());
      else m.dispose();
      if (starsRef.current === stars) starsRef.current = null;
    });

    // ---- TERRAIN ----
    const { ground, collisionShapes, instances, structures, disposables: terrainDisposables } =
      generateWorldTerrain(config, tier, shadowsEnabled, profile.textureScale, profile.detailScale);
    scene.add(ground);
    for (const inst of instances) scene.add(inst);
    for (const structure of structures) scene.add(structure);
    for (const dispose of terrainDisposables) registerDisposable(dispose);

    // ---- ROADS ----
    // Real ribbons on the terrain: crowned carriageway, wheel ruts, graded
    // shoulders and loose stones. Built from the same paths the terrain
    // generator flattened, so the walking surface and the visible road agree.
    const roads = createWorldRoads(config, ground, tier, profile.textureScale);
    scene.add(roads.group);
    for (const dispose of roads.disposables) registerDisposable(dispose);
    host.dataset.worldRoadCount = String(roads.roadCount);
    host.dataset.worldRoadLength = String(Math.round(roads.totalLength));

    // ---- LANDMARKS ----
    // Mosques, market rows, cave mouths, cairns, groves, walls and outcrops:
    // authored places that give each world its identity.
    const landmarks = createWorldLandmarks(config, ground, tier, shadowsEnabled, profile.textureScale);
    scene.add(landmarks.group);
    for (const dispose of landmarks.disposables) registerDisposable(dispose);
    host.dataset.worldLandmarkCount = String(landmarks.group.children.length);
    // The vantage point this world was opened at — published for evidence.
    host.dataset.worldViewpoint = viewpointRef.current;
    host.dataset.worldStage = stageId ?? "";
    host.dataset.worldExposure = (presentation?.exposure ?? 1.15).toFixed(2);

    const groundHeightAt = (x: number, z: number) => sampleTerrainHeight(ground, x, z);
    const worldHalfSize = Math.max(config.bounds.width, config.bounds.depth) / 2;

    // ---- IMPORTED PROPS (owner-supplied GLB) ----
    // The carved atlas table and the scanned oasis palace. They load lazily
    // and fail safe: if the network or the decoder fails, the procedural
    // world stays exactly as it is.
    const importedProps = createWorldImportedProps(config.importedProps ?? [], ground, {
      shadowsEnabled,
      onSettled: (stats) => {
        host.dataset.worldImportedProps = `${stats.loaded}/${stats.requested}`;
        host.dataset.worldImportedPropsFailed = String(stats.failed);
      },
    });
    scene.add(importedProps.group);
    host.dataset.worldImportedProps = `0/${importedProps.stats.requested}`;
    registerDisposable(() => importedProps.dispose());

    // ---- LIVING PROPS (static GLB animals & palms) ----
    // Manifest-verified static meshes loaded lazily; a failed download leaves
    // the procedural world untouched.
    const livingProps = createWorldLivingProps(config.livingProps ?? [], ground, {
      shadowsEnabled,
      // W1 (2026-12-19): distance LOD for the manifest-verified GLB props.
      // The camera lives in this effect's scope; the resolver is pure and
      // contract-tested (scripts/world-assets.test.ts).
      getCameraPosition: () => camera.position,
      lodTier: profile.tier,
      onSettled: (stats) => {
        host.dataset.worldLivingScene = config.id;
        host.dataset.worldLivingProps = `${stats.loaded}/${stats.requested}`;
        host.dataset.worldLivingPropsFailed = String(stats.failed);
      },
    });
    scene.add(livingProps.group);
    // Tie asynchronous asset counts to the active scene so the evidence
    // harness cannot accidentally accept the previous scene's completed count.
    host.dataset.worldLivingScene = config.id;
    host.dataset.worldLivingProps = `0/${livingProps.stats.requested}`;
    host.dataset.worldLivingPropsFailed = "0";
    registerDisposable(() => livingProps.dispose());

    // ---- PARTICLES ----
    const particleSystems: WorldParticleSystem[] = [];
    for (const pConfig of config.particles) {
      const ps = new WorldParticleSystem(worldContext, pConfig, profile.particleScale);
      scene.add(ps.build());
      particleSystems.push(ps);
      registerDisposable(() => ps.dispose());
    }

    // ---- LIFE (with solid colliders) ----
    // Entities cluster around the scene's points of interest — the camp,
    // the well, the mosque yard — instead of scattering uniformly across
    // the map where a giant tent could land on the spawn point and stare
    // the player into a wall.
    const life = new WorldLife(worldContext, tier);
    const anchors = [...config.interactions, ...config.exits].map((p) => p.position);
    const ambientCoversCamels = (AMBIENT_SCENE_PRESETS[config.id] ?? [])
      .some((preset) => preset === "camp" || preset === "caravan" || preset === "market");
    for (const entityConfig of config.lifeEntities) {
      // Preserve the legacy creator, but do not render two uncoordinated
      // camel populations where the NavGrid caravan/camp preset owns them.
      if (ambientCoversCamels && entityConfig.id.includes("camel")) continue;
      const seed = hashString(entityConfig.id + config.seed.toString());
      const random = mulberry(seed);
      const anchor = anchors[Math.floor(random() * anchors.length)] ?? new THREE.Vector3();
      const angle = random() * Math.PI * 2;
      const radius = 5 + random() * 13;
      const position = entityConfig.position
        ? entityConfig.position.clone()
        : new THREE.Vector3(
            anchor.x + Math.cos(angle) * radius,
            0,
            anchor.z + Math.sin(angle) * radius,
          );
      position.y = groundHeightAt(position.x, position.z) + 0.1;

      if (entityConfig.id.includes("camel")) {
        life.createCamel(position, 1, seed);
      } else if (entityConfig.id.includes("tent")) {
        life.createTent(position, 1, seed);
      } else if (entityConfig.id.includes("awning")) {
        life.createAwning(position, 3, 2, seed);
      } else if (entityConfig.id.includes("palm")) {
        life.createPalm(position, 1, seed);
      }
    }
    life.setGroundSampler(groundHeightAt);
    registerDisposable(() => life.dispose());

    // ---- SCENE PROPS (well, campfire) ----
    // Authored props stand at exact positions (the camp well beside the
    // caravan road, the watch-fire on the trench edge) — the random
    // life-entity scatter would never land them beside their subject.
    for (const prop of config.props ?? []) {
      const propPosition = prop.position.clone();
      propPosition.y = groundHeightAt(propPosition.x, propPosition.z);
      if (prop.type === "well") {
        life.createWell(propPosition, prop.scale ?? 1, hashString(prop.id));
      } else if (prop.type === "campfire") {
        life.createCampfire(propPosition, prop.scale ?? 1, hashString(prop.id));
      }
    }

    // ---- GROUND DETAILS (the clutter you only notice on foot) ----
    // Loose stones, dry grass tufts and thorn scrub, all resting on the
    // real terrain height and all bending to the live wind field.
    const details = createWorldDetails({
      config,
      sampler: groundHeightAt,
      graphicsTier: tier,
      detailScale: profile.detailScale,
      wind: new THREE.Vector3(1, 0, 0),
    });
    scene.add(details.group);
    host.dataset.worldDetailCount = String(details.count);
    host.dataset.worldDetailBreakdown = `${details.breakdown.pebbles}:${details.breakdown.tufts}:${details.breakdown.shrubs}`;
    registerDisposable(() => {
      scene.remove(details.group);
      details.dispose();
    });

    // ---- LIVING ENVIRONMENT (clock, wind, weather) ----
    // The authored sun becomes the opening-hour sun; from there the sky,
    // the fog, the stars and the air move on their own.
    const waterSurfaces: THREE.Object3D[] = [];
    scene.traverse((object) => {
      if (object.userData?.waterSurface) waterSurfaces.push(object);
    });
    const environment = new WorldEnvironment(
      worldContext,
      config,
      {
        scene,
        sun,
        hemi,
        bounce,
        skyDome,
        sunGlow,
        stars,
        dustMotes,
        waterSurfaces,
      },
      config.environment ?? {},
    );
    environment.setReducedMotion(motionRef.current);
    details.setReducedMotion(motionRef.current);
    registerDisposable(() => environment.dispose());

    // ---- VITALITY (the small life the environment answers) ----
    // Flocks at first light, dust devils at midday, ground mist before
    // sunrise, meteors at night. All seeded, all released on teardown.
    const vitality = new WorldVitality(config, scene, groundHeightAt, tier, profile.ambientScale);
    vitality.setReducedMotion(motionRef.current);
    registerDisposable(() => vitality.dispose());
    let vitalityClock = environment.getSnapshot();

    // ---- FOOTSTEP DUST ----
    const footDust = new FootstepDust(worldContext, tier, profile.particleScale);
    footDustRef.current = footDust;

    // ---- AUDIO (opt-in; synthesized, no fetched assets) ----
    const audio = new WorldAudio();
    audioRef.current = audio;
    try {
      await audio.initialize({
        zones: config.audioZones,
        graphicsTier: tier,
        reducedMotion: motionRef.current,
        sceneId: config.id,
        audioProfile: getSceneAudioProfile(config.id),
      });
    } catch (e) {
      console.warn("[WorldAudio] Initialization failed:", e);
    }
    // Documented recitation/narration anywhere in the app yields the world to silence.
    const unsubscribeRecitation = subscribeRecitationYield(audio, (yielding) => {
      setRecitationYielding(yielding);
    });
    registerDisposable(() => {
      unsubscribeRecitation();
      audio.dispose();
      if (audioRef.current === audio) audioRef.current = null;
    });

    // ---- INTERACTION ----
    const interaction = new WorldInteraction(worldContext, { sceneId: config.id });
    // Every one of the 75 registered landmarks has a working interaction: authored
    // points keep priority; landmarks without one receive a real context card.
    const landmarkBindings = buildLandmarkInteractionBindings(config);
    const generatedPoints = landmarkBindings.map((binding) => ({
      ...binding.point,
      onInteract: () => {
        setLandmarkCard({
          title: binding.landmarkNameAr,
          subtitle: binding.point.labelAr,
          description: binding.point.descriptionAr,
          noteAr: binding.noteAr,
          eventTitle: binding.eventTitle,
          eventText: binding.eventDescription,
          chapterTitle: binding.chapterTitle,
          disclosure: config.disclosureAr,
        });
      },
    }));
    const authoredPoints = [...config.interactions, ...config.exits];
    const allPoints = [...authoredPoints, ...generatedPoints];
    for (const point of allPoints) interaction.addPoint(point);
    host.dataset.worldLandmarkInteractions = String(allPoints.length);
    host.dataset.worldLandmarkGenerated = String(generatedPoints.length);
    interaction.onPromptChange((prompt) => setCurrentPrompt(prompt));
    interaction.onInteract((result) => {
      if (result.success && result.action === "navigate" && result.url) {
        const navigate = callbacksRef.current.onNavigate;
        if (navigate) {
          navigate(result.url);
        } else {
          window.location.assign(result.url);
        }
      }
    });
    registerDisposable(() => {
      interaction.dispose();
      if (interactionRef.current === interaction) interactionRef.current = null;
    });
    interactionRef.current = interaction;

    // E activates interaction; the controller owns movement keys itself.
    const onInteractionKey = (event: KeyboardEvent) => {
      interaction.handleKeyDown(event);
    };
    window.addEventListener("keydown", onInteractionKey, { signal });

    // ---- FIRST PERSON CONTROLLER (new API) ----
    const staticCollisionShapes = collisionShapes
      .concat(landmarks.collisionShapes)
      .concat(life.getCollisionShapes())
      .concat(importedProps.collisionShapes)
      .concat(livingProps.collisionShapes);
    const startPos = initialRef.current.position ?? config.entryPosition;
    const startYaw = initialRef.current.yaw ?? config.entryYaw;
    const controller = new FirstPersonController(
      staticCollisionShapes,
      startPos,
      startYaw,
      {
        groundHeightAt,
        worldHalfSize,
        reducedMotion: motionRef.current,
        onFootstep: (pos) => {
          // Surface routing (sand/gravel/rock/mud/stone/wood/soil) — no hard-coded sand.
          void audio.playFootstep(pos, resolveStepSurface(config.id, pos.x, pos.z));
          // Dust intensity follows the actual speed — sprinting kicks up
          // a visible cloud, walking only a wisp.
          const speed = controllerRef.current?.getHorizontalSpeed() ?? 0;
          footDust.emit(pos, speed > 5 ? 1.4 : 0.85);
        },
        onInteractionEnter: (id) => {
          const point = allPoints.find((p) => p.id === id);
          if (point) void audio.playEnvironmental("cloth", point.position);
        },
        onMotionInput: () => {
          // Under reduced motion the runtime renders discrete frames only;
          // keep them flowing while the user-driven experience is moving.
          reducedGraceRef.current = REDUCED_MOTION_GRACE_SECONDS;
          threeContext.invalidate();
        },
      },
    );
    controllerRef.current = controller;
    // On a handset the visible stick and look pad own every touch; the
    // invisible half-screen fallback stays switched off.
    controller.setExternalTouch(touchModeRef.current);
    for (const point of allPoints) controller.addInteractionPoint(point.id, point.position, point.radius);
    registerDisposable(() => {
      controller.dispose();
      if (controllerRef.current === controller) controllerRef.current = null;
      flightRef.current = null;
    });

    // ---- PLAY-TO-ENTER ENTRY FLIGHT ----
    // The host (portal crossroads) hands us a start pose "at the portal";
    // the camera flies from there to the authored entry pose, then input is
    // handed over. Reduced motion skips the flight entirely.
    const flightSpec = entryFlightRef.current;
    if (flightSpec && !motionRef.current) {
      const from = flightSpec.from.clone();
      from.y = Math.max(from.y, groundHeightAt(from.x, from.z) + 0.5);
      const to = (initialRef.current.position ?? config.entryPosition).clone();
      const flightYaw = initialRef.current.yaw ?? config.entryYaw;
      controller.teleport(from, flightYaw);
      controller.state.position.y = from.y;
      controller.setInputEnabled(false);
      flightRef.current = {
        t: 0,
        from,
        to,
        yaw: flightYaw,
        duration: Math.max(0.8, flightSpec.duration ?? 2.8),
        arc: 3.2,
      };
      host.dataset.worldEntryFlight = "active";
      callbacksRef.current.onEntryFlightStart?.();
    } else {
      host.dataset.worldEntryFlight = flightSpec ? "skipped-reduced-motion" : "none";
    }

    // Publish the settled entry pose once. Under reduced motion the animated
    // HUD tick that normally owns these fields does not run, so a static scene
    // would otherwise expose no auditable player position.
    host.dataset.worldPlayerX = controller.state.position.x.toFixed(2);
    host.dataset.worldPlayerZ = controller.state.position.z.toFixed(2);
    host.dataset.worldPlayerYaw = controller.state.yaw.toFixed(3);

    // ---- OPTIONAL ANONYMOUS AMBIENT POPULATION ----
    // Construction is cheap, but NavGrid/entity creation starts only after the
    // essential scene and controls are ready. This manager owns no renderer or
    // animation loop; it is updated by the same ThreeRuntime frame below.
    const ambient = new AmbientCrowdManager({
      sceneConfig: config,
      context: worldContext,
      collisionShapes: staticCollisionShapes,
      groundHeightAt,
      densityScale: profile.ambientScale,
    });
    let ambientState: "scheduled" | "loading" | "ready" | "isolated-error" = "scheduled";
    ambient.setReducedMotion(motionRef.current);
    controller.setDynamicCollisionSource((position) => ambient.getCollisionShapesNear(position));
    host.dataset.worldAmbientState = ambientState;
    registerDisposable(() => {
      controller.setDynamicCollisionSource(null);
      ambient.dispose();
    });
    const ambientTimer = window.setTimeout(() => {
      void (async () => {
        try {
          ambientState = "loading";
          host.dataset.worldAmbientState = ambientState;
          await ambient.initialize(signal);
          const populationTier = tier === "high" ? "desktop-high" : tier === "low" ? "mobile-low" : "balanced";
          if (getPopulationProfile(config.id)) {
            // Anonymous contextual population: landmark zones + routes + animals +
            // distant gathering (five scenes only), deterministic per scene seed.
            await ambient.spawnScenePopulation(populationTier);
          } else {
            const presets = AMBIENT_SCENE_PRESETS[config.id] ?? [];
            for (let i = 0; i < presets.length; i++) {
              if (signal.aborted) return;
              await ambient.spawnPresetCrowd(presets[i], { append: i > 0 });
            }
          }
          if (signal.aborted) return;
          ambientState = "ready";
          host.dataset.worldAmbientState = ambientState;
        } catch (error) {
          // Optional population failure must never tear down the living world.
          if (signal.aborted) return;
          ambientState = "isolated-error";
          host.dataset.worldAmbientState = ambientState;
          console.warn("[AmbientWorld] Optional population isolated:", error);
        }
      })();
    }, 120);
    registerDisposable(() => window.clearTimeout(ambientTimer));

    // Camera starts at the player's eyes.
    camera.position.copy(controller.state.position);
    camera.position.y += controller.getEyeHeight();

    setWorldNameAr(config.nameAr);
    setLoading(false);
    callbacksRef.current.onReady?.();
    observerRef.current?.sceneReady(loadToken);
    setAudioState({ muted: audio.isMuted(), volume: audio.getMasterVolume() });
    // Record the visit so the station log can show the traveller's route.
    callbacksRef.current.onSceneVisited?.(config.id);

    // Cinematic entrance: brief golden title card, then fade out to reveal
    // the world. Reduced motion gets an immediate reveal (no timer drama).
    // A Play-to-Enter flight owns the reveal instead of the title card.
    if (motionRef.current || flightRef.current) {
      setEntered(true);
      setEntranceGone(true);
    } else {
      const entranceTimer = setTimeout(() => setEntered(true), 2200);
      const removeTimer = setTimeout(() => setEntranceGone(true), 3600);
      registerDisposable(() => { clearTimeout(entranceTimer); clearTimeout(removeTimer); });
    }

    // Pointer lock + audio unlock on canvas click (user gesture).
    const canvas = renderer.domElement;
    const requestLock = () => {
      // On a handset the look pad owns the gaze; pointer lock is unsupported or
      // flaky on iOS/Android and a stray tap locking it would fight the drag.
      // Skip the lock there, but still unlock audio (it needs the gesture).
      if (!touchModeRef.current) controller.requestPointerLock(canvas);
      if (!gestureRef.current) {
        gestureRef.current = true;
        audio.onUserGesture();
      }
    };
    canvas.addEventListener("click", requestLock, { signal });

    // Audio must not stay silent because the visitor clicked a HUD button, a
    // station chip or pressed a movement key instead of the bare canvas. Browsers
    // require a real user gesture; ANY first gesture inside the world counts.
    // Pointer lock stays canvas-only (touch keeps its own look pad), but the
    // audio unlock is deliberately global to the world host.
    const unlockAudioFromGesture = () => {
      if (gestureRef.current) return;
      gestureRef.current = true;
      audio.onUserGesture();
    };
    host.addEventListener("pointerdown", unlockAudioFromGesture, { signal, passive: true });
    const onAnyKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "Tab" || event.key === "Shift") return;
      unlockAudioFromGesture();
    };
    window.addEventListener("keydown", onAnyKey, { signal });

    // Single Escape owner: first press releases pointer lock (browser default
    // or explicit), a press while unlocked exits to the reading experience.
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (document.pointerLockElement) {
        document.exitPointerLock();
        return;
      }
      event.preventDefault();
      callbacksRef.current.onExit();
    };
    window.addEventListener("keydown", onEscape, { signal });

    // M toggles mute (HUD button does the same).
    const onMuteKey = (event: KeyboardEvent) => {
      if (event.code === "KeyM") {
        audio.setMuted(!audio.isMuted());
        setAudioState({ muted: audio.isMuted(), volume: audio.getMasterVolume() });
      }
    };
    window.addEventListener("keydown", onMuteKey, { signal });

    // Gamepad: feed analog state through the public API (no private hacks).
    let lastGamepadInteract = false;
    const pollGamepad = () => {
      const gp = navigator.getGamepads?.()[0];
      if (!gp) return;
      controller.setGamepadState(
        { x: gp.axes[0] ?? 0, y: gp.axes[1] ?? 0 },
        { x: gp.axes[2] ?? 0, y: gp.axes[3] ?? 0 },
        {
          sprint: Boolean(gp.buttons[6]?.pressed),
          crouch: Boolean(gp.buttons[7]?.pressed),
          jump: Boolean(gp.buttons[1]?.pressed),
        },
      );
      const interactPressed = Boolean(gp.buttons[0]?.pressed);
      if (interactPressed && !lastGamepadInteract) interaction.handleGamepadButtonPressed(0);
      lastGamepadInteract = interactPressed;
    };

    // Scratch objects reused per frame (no hot-path allocation).
    const playerPos = new THREE.Vector3();

    // Extend the opt-in diagnostics hook (?diag=1, installed by the effect
    // before build resolves) with subsystem handles so acceptance tests can
    // drive frames deterministically and inspect real state.
    const diagHost = (window as unknown as Record<string, unknown>).__seerahWorldDiag as
      | Record<string, unknown>
      | undefined;
    if (diagHost) {
      Object.assign(diagHost, {
        scene,
        camera,
        controller,
        audio,
        interaction,
        life,
        particleSystems,
        ambient,
        getAmbientStats: () => ambient.getAmbientStats(),
        getAmbientSnapshot: () => ambient.getDiagnosticSnapshot(),
        getAmbientState: () => ambientState,
        spawnPresetCrowd: (preset: AmbientPresetName) => {
          if (!(["market", "camp", "caravan", "march"] as string[]).includes(preset)) {
            return Promise.reject(new Error("Unknown ambient preset"));
          }
          return ambient.spawnPresetCrowd(preset);
        },
        setAmbientQuality: (tier: AmbientQualityTier) => {
          if (!(["low", "medium", "high"] as string[]).includes(tier)) throw new Error("Unknown ambient quality");
          ambient.setQuality(tier);
        },
        pauseAmbientWorld: () => ambient.pause(),
        resumeAmbientWorld: () => ambient.resume(),
        // Witness Eye diagnostics (opt-in ?diag=1 only).
        getPopulationProfile: () => getPopulationProfile(config.id),
        getAudioProfile: () => getSceneAudioProfile(config.id),
        getAudioLayers: () => audio.getActiveLayers(),
        getAudioState: () => audio.getState(),
        setSensoryReduced: (value: boolean) => {
          audio.setSensoryReduced(value);
          setSensoryReduced(value);
        },
        yieldToRecitation: (sourceId = "quran") => audio.yieldToRecitation(sourceId),
        releaseRecitationYield: (sourceId = "quran") => audio.releaseRecitationYield(sourceId),
        getLandmarkInteractionIds: () => landmarkBindings.map((binding) => binding.point.id),
      });
    }

    return {
      frame: (delta: number, elapsed: number) => {
        timeState.delta = delta;
        timeState.elapsed = elapsed;

        pollGamepad();
        // Play-to-Enter flight: drive the controller along an eased arc from
        // the portal pose to the entry pose; input stays locked until done.
        const flight = flightRef.current;
        if (flight) {
          flight.t += delta / flight.duration;
          const k = Math.min(1, flight.t);
          // easeInOutCubic
          const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
          playerPos.lerpVectors(flight.from, flight.to, e);
          playerPos.y += Math.sin(e * Math.PI) * flight.arc;
          controller.teleport(playerPos, flight.yaw);
          controller.state.position.y = playerPos.y;
          host.dataset.worldEntryFlight = k >= 1 ? "done" : "active";
          if (k >= 1) {
            flightRef.current = null;
            controller.setInputEnabled(true);
            callbacksRef.current.onEntryFlightComplete?.();
          }
        } else {
          controller.update(delta);
        }
        const state = controller.state;
        worldContext.playerState = state;
        playerPos.copy(state.position);
        // Eye P02: measure real displacement from the scene origin every frame.
        const originSample = originTracker.sample(state.position);

        life.update(delta, elapsed, playerPos);
        importedProps.update(delta, elapsed);
        livingProps.update(delta, elapsed);
        ambient.update(delta);
        // The environment owns the clock, the wind and the weather; life, the
        // dust, the cloth and the ground detail all read its wind so every
        // moving thing agrees. Compute it before the particles update so the
        // dust blows where the air actually is, not a frame behind.
        environment.update(delta, elapsed);
        const wind = environment.getWind();
        const windStrength = environment.getWindStrength();
        for (const ps of particleSystems) {
          ps.setWind(wind.x, wind.z, windStrength);
          ps.update(delta, elapsed, playerPos);
        }
        vitality.update(delta, elapsed, {
          hour: vitalityClock.hour,
          sunElevationDeg: vitalityClock.sunElevationDeg,
          weather: vitalityClock.weather,
          wind,
          windStrength,
          visibility: vitalityClock.visibility,
        });
        life.setWind(wind.x, wind.z, windStrength);
        details.update(delta, elapsed, wind);

        // ---- STREET AWNINGS ----
        // Street-front cloth awnings follow the live wind field so the
        // settlement reads as inhabited air, not a static film set. Each
        // house keeps its own rest pose; the wind moves them together.
        // Respect reduced motion: nothing here moves when the user asked
        // for stillness.
        if (!motionRef.current) {
          const awningTime = elapsed * 2;
          const sway = Math.sin(awningTime) * 0.04;
          threeSceneRef.current?.traverse((obj) => {
            const awnings = obj.userData?.streetAwnings;
            if (!awnings) return;
            for (const aw of awnings) {
              aw.mesh.rotation.x = aw.baseX + sway + wind.x * 0.02;
              aw.mesh.rotation.z = aw.baseZ + wind.z * 0.02;
            }
          });
        }
        if (dustMotesRef.current && !motionRef.current) {
          updateDustMotes(dustMotesRef.current, delta, elapsed);
        }
        if (starsRef.current && !motionRef.current) {
          updateNightStars(starsRef.current, elapsed);
        }
        footDustRef.current?.update(delta);

        audio.updateListener(state);
        audio.updateZones(state);
        // The wind bed follows the live wind field — the traveller hears the
        // air change a moment before the dust shows it.
        audio.setWindIntensity(windStrength);
        audio.update(delta);
        interaction.update(delta, state, camera);

        // ---- CAMERA: sprint FOV, breathing, sway ----
        // Running widens the lens the way human peripheral vision opens
        // up; breathing and the weight-shift sway keep the camera attached
        // to a body instead of a tripod.
        const targetFov =
          (state.sprinting ? baseFovRef.current + SPRINT_FOV_BONUS : baseFovRef.current);
        if (Math.abs(camera.fov - targetFov) > 0.01) {
          camera.fov += (targetFov - camera.fov) * Math.min(1, delta * 4.5);
          camera.updateProjectionMatrix();
        }

        const breath = controller.getBreathingOffset(elapsed);
        const sway = controller.getWalkSwayOffset(elapsed);
        const eye = controller.getEyeHeight() + controller.getHeadBobOffset() + breath;
        camera.position.set(
          state.position.x + sway * 0.35,
          state.position.y + eye,
          state.position.z,
        );
        const cosPitch = Math.cos(state.pitch);
        camera.lookAt(
          state.position.x - Math.sin(state.yaw) * cosPitch * 10,
          state.position.y + eye + Math.sin(state.pitch) * 10,
          state.position.z - Math.cos(state.yaw) * cosPitch * 10,
        );

        // Throttled HUD snapshot (~8 Hz) — clones so React sees new vectors.
        hudTimerRef.current += delta;
        if (hudTimerRef.current >= HUD_UPDATE_INTERVAL) {
          hudTimerRef.current = 0;
          setPlayerState({
            ...state,
            position: state.position.clone(),
            velocity: state.velocity.clone(),
          });
          // Bounded, non-sensitive diagnostics for browser evidence (same
          // pattern as ThreeRuntime's host dataset).
          host.dataset.worldPlayerX = state.position.x.toFixed(2);
          host.dataset.worldPlayerZ = state.position.z.toFixed(2);
          host.dataset.worldPlayerYaw = state.yaw.toFixed(3);
          host.dataset.worldOnGround = String(state.onGround);
          host.dataset.worldAudioZone = audio.getState().currentZone ?? "";
          host.dataset.worldAudioState = audio.getState().state;
          host.dataset.worldPrompt = interaction.getActivePrompt()?.point.id ?? "";
          const ambientStats = ambient.getAmbientStats();
          host.dataset.worldAmbientActive = String(ambientStats.activeEntities);
          host.dataset.worldAmbientVisible = String(ambientStats.visibleEntities);
          host.dataset.worldAmbientFallbacks = String(ambientStats.developmentFallbacks);
          host.dataset.worldAmbientQuality = ambientStats.qualityTier;
          host.dataset.worldAmbientDrawCalls = String(ambientStats.drawCalls);
          host.dataset.worldAmbientFrameMs = ambientStats.frameTimeMs?.toFixed(2) ?? "";
          host.dataset.worldPopulationPolicy = ambientStats.policy ?? "";
          host.dataset.worldPopulationHumans = String(ambientStats.humans);
          host.dataset.worldPopulationAnimals = String(ambientStats.camels + ambientStats.horses + ambientStats.otherAnimals);
          host.dataset.worldPopulationDistant = String(ambientStats.distantGatheringSilhouettes ?? 0);
          host.dataset.worldPopulationDistantId = ambientStats.distantGatheringId ?? "";
          // W2 grand crowd field (large-gathering scenes) — browser evidence.
          host.dataset.worldGrandCrowdId = ambientStats.grandCrowdId ?? "";
          host.dataset.worldGrandCrowdHumans = String(ambientStats.grandCrowdHumans ?? 0);
          host.dataset.worldGrandCrowdAnimals = String(ambientStats.grandCrowdAnimals ?? 0);
          host.dataset.worldGrandCrowdBanners = String(ambientStats.grandCrowdBanners ?? 0);
          host.dataset.worldGrandCrowdChunks = String(ambientStats.grandCrowdChunks ?? 0);
          const audioInfo = audio.getState();
          host.dataset.worldAudioBed = audioInfo.bedAssetId ?? "";
          host.dataset.worldAudioLayers = String(audioInfo.activeLayers);
          host.dataset.worldAudioSensory = String(audioInfo.sensoryReduced);
          host.dataset.worldAudioYielding = String(audioInfo.yielding);
          host.dataset.worldRealismProfile = config.id;
          const liveLayers = audio.getActiveLayers();
          setAudioLayers((previous) => {
            const next = liveLayers.map((l) => ({ id: l.id, layer: l.layer, gain: Number(l.gain.toFixed(2)) }));
            return JSON.stringify(previous) === JSON.stringify(next) ? previous : next;
          });
          // Environment diagnostics — the living world's own vital signs.
          const env = environment.getSnapshot();
          vitalityClock = env;
          setEnvironmentSnapshot(env);
          host.dataset.worldEnvPhase = env.phase;
          host.dataset.worldEnvHour = env.hour.toFixed(2);
          host.dataset.worldEnvWeather = env.weather;
          host.dataset.worldEnvWind = env.windSpeed.toFixed(2);
          host.dataset.worldEnvWindDirection = env.windDirectionAr;
          host.dataset.worldEnvTemperature = env.temperatureC.toFixed(1);
          host.dataset.worldEnvVisibility = env.visibility.toFixed(0);
          host.dataset.worldEnvSunElevation = env.sunElevationDeg.toFixed(1);
          host.dataset.worldEnvSandCurtain = env.sandCurtainDistance.toFixed(1);
          // Vitality diagnostics — what is alive in the scene right now.
          const vital = vitality.getSnapshot();
          setVitalitySnapshot(vital);
          host.dataset.worldVitality = vital.labelAr;
          host.dataset.worldVitalityBirds = String(vital.birds);
          host.dataset.worldVitalityDevils = String(vital.dustDevils);
          host.dataset.worldVitalityMist = String(vital.mist);
          host.dataset.worldVitalityMeteor = String(vital.shootingStar);
          // Eye P02: origin policy + coordinates, published at the same
          // throttled cadence as the rest of the world's diagnostics.
          const origin = originSample.snapshot;
          host.dataset.worldOriginMaxDistance = origin.maxDistanceMeters.toFixed(1);
          host.dataset.worldOriginTravelled = origin.travelledMeters.toFixed(1);
          host.dataset.worldOriginThreshold = String(origin.thresholdMeters);
          host.dataset.worldOriginRebases = String(origin.rebases);
          host.dataset.worldOriginX = origin.origin.x.toFixed(2);
          host.dataset.worldOriginZ = origin.origin.z.toFixed(2);
          const geoAnchor = getSceneGeoAnchor(config.id);
          if (geoAnchor) {
            const geo = threePositionToWgs84(state.position, geoAnchor);
            host.dataset.worldGeoAnchored = "true";
            host.dataset.worldGeoLat = geo.lat.toFixed(6);
            host.dataset.worldGeoLng = geo.lng.toFixed(6);
            host.dataset.worldGeoPrecision = geoAnchor.precision;
          } else {
            // Unanchored scenes must not inherit the previous scene's
            // coordinates; no anchor means no coordinate claim at all.
            host.dataset.worldGeoAnchored = "false";
            delete host.dataset.worldGeoLat;
            delete host.dataset.worldGeoLng;
            delete host.dataset.worldGeoPrecision;
          }
          observerRef.current?.originMeasured(loadToken, origin);
        }

        renderer.render(scene, camera);
        bridge.sampleFrame();

        // Reduced motion: keep discrete frames alive briefly after input.
        if (motionRef.current && reducedGraceRef.current > 0) {
          reducedGraceRef.current -= delta;
          threeContext.invalidate();
        }
      },
      resize: (width: number, height: number) => {
        const aspect = width / Math.max(1, height);
        camera.aspect = aspect;
        const fov = fovForAspect(aspect);
        baseFovRef.current = fov;
        camera.fov = fov;
        camera.updateProjectionMatrix();
      },
      setMotion: (motion: "full" | "reduced") => {
        const reduced = motion === "reduced";
        controller.setReducedMotion(reduced);
        life.setReducedMotion(reduced);
        importedProps.setReducedMotion(reduced);
        livingProps.setReducedMotion(reduced);
        ambient.setReducedMotion(reduced);
        environment.setReducedMotion(reduced);
        vitality.setReducedMotion(reduced);
        details.setReducedMotion(reduced);
        for (const ps of particleSystems) ps.setReducedMotion(reduced);
        audio.setReducedMotion(reduced);
        if (reduced && dustMotesRef.current) settleDustMotes(dustMotesRef.current);
      },
      dispose: () => {
        // Registered cleanups release their own systems; the traversal is the
        // backstop for anything still attached to the graph. The bridge
        // finalizer then reports the renderer's own counters.
        const summary = disposeSceneGraph(scene);
        host.dataset.worldDisposedObjects = String(summary.objects);
        host.dataset.worldDisposedGeometries = String(summary.geometries);
        host.dataset.worldDisposedMaterials = String(summary.materials);
        host.dataset.worldDisposedTextures = String(summary.textures);
      },
      getPlayerState: () => controller.state,
      setPlayerPosition: (pos: THREE.Vector3, yaw?: number) => controller.teleport(pos, yaw),
      setInputEnabled: (enabled: boolean) => controller.setInputEnabled(enabled),
    };
  }, [sceneConfig, presentation, stageId]);

  // Stable adapter — rebuilds only when the scene itself changes.
  const adapter = useMemo<ThreeSceneAdapter>(() => ({
    build: (context) => initializeWorld(context),
  }), [initializeWorld]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    setFailed(false);
    setLoading(true);
    setCurrentPrompt(null);
    gestureRef.current = false;

    const runtime = new ThreeRuntime({
      host,
      motion: effectiveMotion,
      adapter,
      // The world resolves its own budget; the runtime enforces it on this
      // instance only (no other scene inherits the phone trade).
      tierOverride: profileRef.current?.tier,
      pixelRatioCap: profileRef.current?.maxPixelRatio,
      frameIntervalMs: profileRef.current?.frameIntervalMs,
      // Cast shadows are the world's main depth cue, so a desktop-class
      // session asks for them. A handset never does: the low tier refuses.
      shadows: profileRef.current?.tier === "low" ? "off" : "on",
      onFallback: (error) => {
        if (disposed) return;
        observerRef.current?.sceneBuildFailed(loadTokenRef.current, error);
        console.warn("[LivingSeerahWorld] runtime fallback:", error);
        setFailed(true);
        callbacksRef.current.onUnavailable();
      },
    });
    runtimeRef.current = runtime;
    void runtime.start();

    // Opt-in diagnostics hook (?diag=1): exposes the runtime and scene handle
    // so acceptance tests can drive frames deterministically even when the
    // host window is occluded and Chromium throttles frame scheduling.
    // The opt-in is sticky for the browser session: a travel hop navigates to
    // a clean travel URL (scene/from only), and the acceptance run still needs
    // to observe the destination scene's runtime after the arrival.
    const DIAG_STORAGE_KEY = "seerah.world.diag";
    let diagOptIn = new URLSearchParams(window.location.search).get("diag") === "1";
    try {
      if (diagOptIn) window.sessionStorage.setItem(DIAG_STORAGE_KEY, "1");
      else diagOptIn = window.sessionStorage.getItem(DIAG_STORAGE_KEY) === "1";
    } catch {
      // Storage can be unavailable (private mode / sandboxed frames); the URL flag still works.
    }
    if (diagOptIn) {
      (window as unknown as Record<string, unknown>).__seerahWorldDiag = {
        runtime,
        getHandle: () => (runtime as unknown as { scene: WorldSceneHandle | null }).scene,
        getThreeScene: () => threeSceneRef.current,
        getCamera: () => threeCameraRef.current,
        getTHREE: () => THREE,
        // The interaction manager drives the world's own exit/transition system.
        // Acceptance tests need it to exercise a real travel hop instead of
        // driving the URL directly.
        getInteraction: () => interactionRef.current,
        // The authored scene configuration, so acceptance tests can read the
        // real exit points and their governed targets.
        getSceneConfig: () => sceneConfig,
      };
    }

    return () => {
      disposed = true;
      runtimeRef.current = null;
      runtime.stop();
      // Eye P02: the runtime has now released the scene and the bridge has
      // finalized its ledger. Hand the measured report to the page core.
      const report = bridgeRef.current?.report ?? null;
      observerRef.current?.sceneUnloaded(loadTokenRef.current, report);
      bridgeRef.current = null;
      loadTokenRef.current = "";
      const diagWindow = window as unknown as Record<string, unknown>;
      if (diagWindow.__seerahWorldDiag) delete diagWindow.__seerahWorldDiag;
    };
    // effectiveMotion changes are applied via setMotion below, not a rebuild.
  }, [adapter, sceneConfig]);

  // Motion sync without rebuilding the world.
  useEffect(() => {
    runtimeRef.current?.setMotion(effectiveMotion);
  }, [effectiveMotion]);

  // Focus management.
  useEffect(() => {
    const root = rootRef.current;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    root?.focus({ preventScroll: true });
    return () => {
      if (opener && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  const toggleMute = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.setMuted(!audio.isMuted());
    setAudioState({ muted: audio.isMuted(), volume: audio.getMasterVolume() });
  }, []);

  const toggleSensoryReduced = useCallback(() => {
    const audio = audioRef.current;
    const next = !sensoryReducedRef.current;
    audio?.setSensoryReduced(next);
    setSensoryReduced(next);
  }, []);

  if (failed) return null;

  return (
    <section
      ref={rootRef}
      className={`${styles.world} ${immersive ? styles.immersive : ""} ${reducedMotion ? styles.reducedMotion : ""}`}
      data-visual="living-seerah-world"
      data-scene={sceneConfig.id}
      data-stage={stageId ?? undefined}
      data-tier={graphicsTier}
      data-motion={reducedMotion ? "reduced" : "full"}
      aria-label={`العالم الحي: ${sceneConfig.nameAr}`}
      tabIndex={0}
    >
      <div ref={hostRef} className={styles.canvasHost} data-visual="world-canvas" />

      {/* Handset controls — visible stick, look pad and action buttons. */}
      {touchMode ? (
        <WorldTouchControls
          onMove={(x, y) => controllerRef.current?.setTouchMove(x, y)}
          onLook={(dx, dy) => controllerRef.current?.addTouchLook(dx, dy)}
          onSprint={(active) => controllerRef.current?.setTouchSprint(active)}
          onJump={(down) => controllerRef.current?.setTouchJump(down)}
          onInteract={() => interactionRef.current?.handleTouchInteraction()}
          canInteract={Boolean(currentPrompt)}
        />
      ) : null}

      {/* HUD Overlay — the default world HUD, or a custom stage chrome. */}
      {renderChrome ? (
        <div className={styles.hudOverlay}>
          <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
            {renderChrome({
              playerState,
              graphicsTier,
              reducedMotion,
              prompt: currentPrompt,
              audio: audioState,
              worldNameAr,
              heading: playerState.yaw,
              environment: environmentSnapshot,
              vitality: vitalitySnapshot,
              currentSceneId: sceneConfig.id,
              onNavigate,
              onExit,
              onToggleMute: toggleMute,
              onInteract: () => interactionRef.current?.handleTouchInteraction(),
              sensoryReduced,
              onToggleSensoryReduced: toggleSensoryReduced,
              audioLayers,
              recitationYielding,
              landmarkCard,
              onCloseLandmarkCard: () => setLandmarkCard(null),
            })}
          </div>
        </div>
      ) : (
        <div className={styles.hudOverlay}>
          <Suspense fallback={<div className={styles.hudLoading} aria-hidden="true" />}>
            <WorldHUDComponent
              playerState={playerState}
              graphicsTier={graphicsTier}
              reducedMotion={reducedMotion}
              prompt={currentPrompt}
              audio={audioState}
              worldNameAr={worldNameAr}
              heading={playerState.yaw}
              environment={environmentSnapshot}
              vitality={vitalitySnapshot}
              currentSceneId={sceneConfig.id}
              onNavigate={onNavigate}
              onExit={onExit}
              onToggleMute={toggleMute}
              onInteract={() => interactionRef.current?.handleTouchInteraction()}
              sensoryReduced={sensoryReduced}
              onToggleSensoryReduced={toggleSensoryReduced}
              audioLayers={audioLayers}
              recitationYielding={recitationYielding}
              landmarkCard={landmarkCard}
              onCloseLandmarkCard={() => setLandmarkCard(null)}
            />
          </Suspense>
        </div>
      )}

      {/* Loading Screen */}
      {loading && (
        <div className={styles.loadingScreen} data-visual="world-loading" role="status" aria-live="polite">
          <div className={styles.loadingSpinner} aria-hidden="true" />
          <p className={styles.loadingText}>يُبنى العالم الحي…</p>
          <p className={styles.loadingHint}>انقر للدخول · WASD للتحرك · ماوس للنظر · E للتفاعل · Esc للخروج</p>
        </div>
      )}

      {/* Cinematic entrance overlay — golden title card that fades away */}
      {!hideEntrance && !loading && !entranceGone && !travelVeil && (
        <div
          className={`${styles.entranceOverlay} ${entered ? styles.entranceOut : ""}`}
          data-visual="world-entrance"
          aria-hidden="true"
        >
          <div className={styles.entranceSun} aria-hidden="true" />
          <div className={styles.entranceRings} aria-hidden="true" />
          <div className={styles.entranceText}>
            <span className={styles.entranceTitle}>العالم الحي</span>
            <span className={styles.entranceSubtitle}>السيرة النبوية — إعادة بناء فنية</span>
          </div>
        </div>
      )}

      {/* Travel transition — the journey between two living-world scenes */}
      {travelVeil && (
        <div className={styles.travelVeil} data-visual="world-travel-transition" aria-hidden="true">
          <div className={styles.travelSweep} />
          <div className={styles.travelText}>
            <span className={styles.travelFrom}>{travelFromAr}</span>
            <span className={styles.travelArrow} aria-hidden="true">←</span>
            <span className={styles.travelTo}>{sceneConfig.nameAr}</span>
          </div>
        </div>
      )}

      {/* Reconstruction disclosure (always visible unless custom chrome owns it) */}
      {!hideDisclosure && (
        <div className={styles.disclosure} data-visual="world-disclosure">
          <span>{sceneConfig.disclosureAr}</span>
          <span className={styles.ambientAttribution} data-visual="ambient-development-fallback">
            حياة بشرية سياقية مجهولة الهوية (نماذج إجرائية مفصلية) وحيوانات ثابتة/إجرائية وأصوات بيئية مُولَّدة رقمياً — بلا أسماء ولا تمثيل للنبي ﷺ أو الصحابة ولا ظل/نور رمزي؛ إعادة بناء فنية تقريبية غير موثقة.
          </span>
        </div>
      )}
    </section>
  );
}

// Hash string to seed
function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

// Mulberry PRNG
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

LivingSeerahWorld.displayName = "LivingSeerahWorld";
