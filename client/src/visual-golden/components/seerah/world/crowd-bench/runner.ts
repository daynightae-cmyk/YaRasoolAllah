/**
 * Crowd-benchmark runner (browser side) — P05a.
 *
 * Hosts a deterministic Three.js scene, instantiate a candidate technique, and
 * exposes a small, stable API on `window.__seerahCrowdBench` that the Playwright
 * harness drives. The runner performs no timing policy of its own: it warms up
 * and samples exactly the number of frames the harness asks for, and returns
 * raw per-frame counters untouched.
 */
import * as THREE from "three";
import { createT1SkinnedMixer } from "./techniques/t1-skinned-mixer";
import type { CrowdTechnique, TechniqueContext } from "./technique";

export interface CrowdBenchSample {
  tMs: number;
  intervalMs: number;
  drawCalls: number | null;
  triangles: number | null;
  geometries: number | null;
  textures: number | null;
  programs: number | null;
  heapBytes: number | null;
  population: number;
}

interface CrowdBenchApi {
  version: string;
  ready: boolean;
  candidates: Array<{ id: string; name: string; implementationStatus: "IMPLEMENTED" | "NOT_IMPLEMENTED" }>;
  init(options: { candidateId: string; population: number; seed?: number; areaMeters?: number }): { ok: boolean; error?: string };
  setPopulation(population: number): { ok: boolean; error?: string };
  warmup(frames: number): Promise<{ frames: number }>;
  measure(frames: number): Promise<{ samples: CrowdBenchSample[]; info: BenchInfo }>;
  diagnostics(): Record<string, unknown>;
  dispose(): void;
}

const BENCH_VERSION = "1.0.0";
const CANDIDATES: CrowdBenchApi["candidates"] = [
  { id: "T1", name: "SkinnedMesh per entity + AnimationMixer", implementationStatus: "IMPLEMENTED" },
  { id: "T2", name: "Vertex Animation Textures (InstancedMesh)", implementationStatus: "NOT_IMPLEMENTED" },
  { id: "T3", name: "Bone-matrix-texture skinning", implementationStatus: "NOT_IMPLEMENTED" },
  { id: "T4", name: "WebGPU compute skinning", implementationStatus: "NOT_IMPLEMENTED" },
  { id: "T5", name: "WebGL2 transform-feedback skinning", implementationStatus: "NOT_IMPLEMENTED" },
];

interface BenchInfo {
  capturedAt: string;
  userAgent: string;
  hardwareConcurrency: number | null;
  deviceMemory: number | null;
  drawingBuffer: { width: number; height: number };
  pixelRatio: number;
  shadowMapEnabled: boolean;
  gl: {
    vendor: string;
    renderer: string;
    version: string;
    shadingLanguageVersion: string;
    isWebgl2: boolean;
    maxTextureSize: number | null;
  } | null;
  webgpuAvailable: boolean;
  diagnostics: Record<string, unknown>;
}

function makeTechnique(candidateId: string): CrowdTechnique {
  switch (candidateId) {
    case "T1":
      return createT1SkinnedMixer();
    default:
      throw new Error(`technique ${candidateId} is registered but not implemented in this build`);
  }
}

function install(): void {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const params = new URLSearchParams(window.location.search);
  const shadowsEnabled = params.get("shadows") !== "0";
  const shadowMapSize = Math.max(256, Number(params.get("shadowSize") ?? 1024));
  renderer.shadowMap.enabled = shadowsEnabled;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  document.body.appendChild(renderer.domElement);
  const creationLost = renderer.getContext().isContextLost();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#20242c");
  scene.add(new THREE.HemisphereLight(0xdfe9ff, 0x2a1c0c, 0.9));
  const sun = new THREE.DirectionalLight(0xfff2dd, 2.6);
  sun.position.set(-60, 90, 60);
  sun.castShadow = shadowsEnabled;
  sun.shadow.mapSize.set(shadowMapSize, shadowMapSize);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 400;
  sun.shadow.camera.left = -120;
  sun.shadow.camera.right = 120;
  sun.shadow.camera.top = 120;
  sun.shadow.camera.bottom = -120;
  scene.add(sun);
  scene.add(new THREE.DirectionalLight(0xa8c4ff, 0.7).translateX(80));

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ color: 0x9a7d5c, roughness: 0.96 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 800);
  camera.position.set(0, 12, 34);
  camera.lookAt(0, 1.2, 0);

  let technique: CrowdTechnique | null = null;
  let population = 0;
  let elapsedMs = 0;
  let renderFrames = 0;

  const glInfo = (): BenchInfo["gl"] => {
    const gl = renderer.getContext();
    if (!gl) return null;
    const debug = gl.getExtension("WEBGL_debug_renderer_info");
    return {
      vendor: debug ? gl.getParameter(debug.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
      renderer: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      version: gl.getParameter(gl.VERSION),
      shadingLanguageVersion: gl.getParameter(gl.SHADING_LANGUAGE_VERSION),
      isWebgl2: typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext,
      maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
    };
  };

  const info = (): BenchInfo => ({
    capturedAt: new Date().toISOString(),
    userAgent: navigator.userAgent,
    hardwareConcurrency: navigator.hardwareConcurrency ?? null,
    deviceMemory: (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? null,
    drawingBuffer: { width: renderer.domElement.width, height: renderer.domElement.height },
    pixelRatio: renderer.getPixelRatio(),
    shadowMapEnabled: renderer.shadowMap.enabled,
    gl: glInfo(),
    webgpuAvailable: typeof (navigator as unknown as { gpu?: unknown }).gpu !== "undefined",
    diagnostics: { creationLost, postSetupLost, postRenderLost, runtimeLost: renderer.getContext().isContextLost(), ...(technique?.diagnostics() ?? {}) },
  });

  const sample = (intervalMs: number, tMs: number): CrowdBenchSample => ({
    tMs,
    intervalMs,
    drawCalls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
    programs: renderer.info.programs?.length ?? null,
    heapBytes: (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? null,
    population,
  });

  function frame(deltaMs: number): void {
    technique?.update(deltaMs, elapsedMs);
    renderer.render(scene, camera);
    renderFrames += 1;
  }

  const api: CrowdBenchApi = {
    version: BENCH_VERSION,
    ready: true,
    candidates: CANDIDATES,
    init(options) {
      try {
        technique?.dispose();
        technique = makeTechnique(options.candidateId);
        const context: TechniqueContext = { scene, seed: options.seed ?? 1234, areaMeters: options.areaMeters ?? 24 };
        const result = technique.init(context);
        if (result instanceof Promise) return { ok: false, error: "async technique init is not supported by this harness" };
        population = options.population;
        technique.setPopulation(options.population);
        return { ok: true };
      } catch (error) {
        technique = null;
        return { ok: false, error: (error as Error).message };
      }
    },
    setPopulation(next) {
      try {
        technique?.setPopulation(next);
        population = next;
        return { ok: true };
      } catch (error) {
        return { ok: false, error: (error as Error).message };
      }
    },
    async warmup(frames) {
      await new Promise<void>((resolveFrame) => {
        let remaining = frames;
        let last = performance.now();
        const tick = (now: number) => {
          const delta = now - last;
          last = now;
          elapsedMs += delta;
          frame(delta);
          remaining -= 1;
          if (remaining <= 0) resolveFrame();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      return { frames };
    },
    async measure(frames) {
      if (renderer.getContext().isContextLost()) throw new Error("WebGL context is lost; measurement aborted");
      const samples: CrowdBenchSample[] = [];
      let last = performance.now();
      await new Promise<void>((resolveFrame) => {
        let count = 0;
        const watchdog = setTimeout(() => resolveFrame(), 240000);
        const tick = (now: number) => {
          const delta = now - last;
          last = now;
          elapsedMs += delta;
          frame(delta);
          samples.push(sample(delta, performance.now()));
          count += 1;
          if (count >= frames) {
            clearTimeout(watchdog);
            resolveFrame();
          } else {
            requestAnimationFrame(tick);
          }
        };
        requestAnimationFrame(tick);
      });
      return { samples, info: info() };
    },
    diagnostics() {
      return { ...info().diagnostics, renderFrames, population, elapsedMs: Math.round(elapsedMs) };
    },
    dispose() {
      technique?.dispose();
      technique = null;
      ground.geometry.dispose();
      (ground.material as THREE.Material).dispose();
      renderer.dispose();
      window.removeEventListener("resize", onResize);
    },
  };

  function onResize(): void {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", onResize);

  // Keep-alive: a headless page that goes idle can have its WebGL context
  // reclaimed between harness round-trips. A cheap GL call every second keeps
  // the context active without rendering frames (so it cannot skew timings).
  const keepAlive = window.setInterval(() => {
    try {
      renderer.getContext().getError();
    } catch {
      /* context already gone; the next measure() reports it honestly */
    }
  }, 1000);
  const originalDispose = api.dispose;
  api.dispose = () => {
    window.clearInterval(keepAlive);
    originalDispose();
  };

  // Initial idle render so the page paints before the harness drives it.
  const postSetupLost = renderer.getContext().isContextLost();
  renderer.render(scene, camera);
  const postRenderLost = renderer.getContext().isContextLost();
  (window as unknown as Record<string, unknown>).__seerahCrowdBench = api;
  const hud = document.getElementById("hud");
  if (hud) hud.textContent = `crowd-bench harness v${BENCH_VERSION} · candidates: ${CANDIDATES.map((c) => c.id).join(",")} · postSetupLost=${postSetupLost} postRenderLost=${postRenderLost}`;
}

try {
  install();
} catch (error) {
  const err = document.getElementById("err");
  if (err) {
    err.style.display = "grid";
    err.textContent = `crowd-bench failed to initialise:\n${(error as Error).message}`;
  }
  (window as unknown as Record<string, unknown>).__seerahCrowdBench = { ready: false, error: (error as Error).message };
}
