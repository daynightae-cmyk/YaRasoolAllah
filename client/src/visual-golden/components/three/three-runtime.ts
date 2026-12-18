import * as THREE from "three";
import type { EffectiveMotion } from "@/visual-golden/lib/institution/effective-motion";
import {
  isLowCapacityDevice,
  readDeviceCapacitySignals,
  type DeviceCapacitySignals,
} from "@/visual-golden/lib/institution/device-capacity";

export type ThreeRuntimeState =
  | "idle"
  | "starting"
  | "running"
  | "paused"
  | "context-lost"
  | "fallback"
  | "stopped";

export type GraphicsTier = "low" | "balanced" | "high";

export interface ThreeRuntimeContext {
  renderer: THREE.WebGLRenderer;
  host: HTMLDivElement;
  motion: EffectiveMotion;
  graphicsTier: GraphicsTier;
  shadowsEnabled: boolean;
  signal: AbortSignal;
  /** Request one discrete frame. In reduced-motion mode this renders once. */
  invalidate(): void;
  /** Register cleanup that must run even when scene construction throws. */
  registerDisposable(dispose: () => void): () => void;
}

export interface ThreeSceneHandle {
  frame(deltaSeconds: number, elapsedSeconds: number): void;
  resize(width: number, height: number): void;
  dispose(): void;
  setMotion?(motion: EffectiveMotion): void;
}

export interface ThreeSceneAdapter {
  build(context: ThreeRuntimeContext): ThreeSceneHandle | Promise<ThreeSceneHandle>;
}

export interface ThreeRuntimeOptions {
  host: HTMLDivElement;
  adapter: ThreeSceneAdapter;
  active?: boolean;
  paused?: boolean;
  transparent?: boolean;
  motion?: EffectiveMotion;
  /**
   * Opt-in tier for this scene only.
   *
   * The runtime resolves a general device tier on its own. A scene that
   * knows more about its own budget — the Living World, for example, which
   * reads the viewport shape — may ask for a different tier here. Nothing
   * else in the app is affected: the override lives on this instance.
   */
  tierOverride?: GraphicsTier;
  /**
   * Upper bound for the renderer pixel ratio on this instance only.
   *
   * The world profile resolves a handset's pixel budget itself; the runtime
   * still owns adaptive resolution on top of this ceiling. Never raises the
   * tier's own cap - a scene may only ask for fewer pixels than the tier.
   */
  pixelRatioCap?: number;
  /**
   * Minimum interval between rendered frames on this instance only.
   *
   * An override may only relax the tier's cadence (run slower), never speed
   * it up: the tier's cadence is the budget the scene was measured against.
   */
  frameIntervalMs?: number;
  /**
   * Shadow policy for this scene only.
   *
   * "auto" (the default) keeps the tier's own rule: shadows on the high
   * tier only. A scene that knows its own budget - the Living World, which
   * reads the viewport, the pointer and the device - may ask for shadows on
   * a balanced machine, because a world without cast shadows loses its
   * depth. A handset still never gets them: the low tier refuses both.
   */
  shadows?: "auto" | "on" | "off";
  onStateChange?: (state: ThreeRuntimeState) => void;
  onFallback?: (error: unknown) => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

interface GraphicsSignals extends DeviceCapacitySignals {
  reducedMotion?: boolean;
}

/**
 * Resolve a conservative graphics tier from signals that are available in
 * browsers. The function is pure so the policy can be contract-tested without
 * creating a WebGL context.
 */
export function detectGraphicsTier(signals: GraphicsSignals = {}): GraphicsTier {
  const cores = signals.hardwareConcurrency ?? 4;
  const memory = signals.deviceMemory ?? 4;
  if (signals.reducedMotion || isLowCapacityDevice(signals)) return "low";
  if (cores >= 8 && memory >= 8) return "high";
  return "balanced";
}

function browserSignals(reducedMotion: boolean): GraphicsSignals {
  if (typeof navigator === "undefined") return { reducedMotion };
  return { ...readDeviceCapacitySignals(), reducedMotion };
}

const MIN_FRAME_INTERVAL: Record<GraphicsTier, number> = {
  low: 1000 / 30,
  balanced: 1000 / 45,
  high: 1000 / 60,
};

/**
 * RequestAnimationFrame timestamps jitter around the display refresh boundary.
 * Without a small tolerance a 30fps budget on a 60Hz display (2 x 16.667ms)
 * intermittently measures 33.332ms, skips the whole refresh and delivers
 * ~20-22fps instead of 30; a 60fps budget likewise loses every other frame.
 * The tolerance lets the intended refresh tick through while still skipping
 * frames when the budget is genuinely below the display rate.
 */
const FRAME_PACING_TOLERANCE_MS = 2;

/**
 * Decide whether a scheduled animation frame is due.
 *
 * Pure, so frame pacing against vsync jitter can be contract-tested without
 * a browser: the first frame is always due, and a frame timestamp within the
 * tolerance of the minimum interval counts as due instead of being pushed a
 * whole refresh period later.
 */
export function isFrameDue(
  lastRenderTimestamp: number,
  timestamp: number,
  minimumIntervalMs: number,
  toleranceMs = FRAME_PACING_TOLERANCE_MS,
): boolean {
  if (lastRenderTimestamp <= 0) return true;
  return timestamp - lastRenderTimestamp + toleranceMs >= minimumIntervalMs;
}

const MAX_PIXEL_RATIO: Record<GraphicsTier, number> = {
  low: 1,
  balanced: 1.25,
  high: 1.5,
};

/**
 * Adaptive resolution policy.
 *
 * A device that cannot hold the frame budget loses pixels first and keeps
 * its geometry — the world stays explorable instead of stuttering. The scale
 * is only reduced after a sustained slow period, and it is restored when the
 * device proves it can keep up again.
 */
const ADAPTIVE_SLOW_FRAME_MS = 26;
const ADAPTIVE_FAST_FRAME_MS = 15;
/** Scene work above this (ms) means the scene itself is eating the budget. */
const ADAPTIVE_HEAVY_WORK_MS = 12;
/** Scene work below this (ms) means the device has headroom to spare. */
const ADAPTIVE_LIGHT_WORK_MS = 7;
const ADAPTIVE_MIN_SCALE = 0.55;
const ADAPTIVE_SAMPLE_WINDOW = 45;
const ADAPTIVE_MIN_SAMPLES = 30;
const ADAPTIVE_CHECK_INTERVAL_MS = 1500;

/**
 * Resolve the next adaptive resolution scale.
 *
 * Pure policy, so the behaviour can be contract-tested without a WebGL
 * context: a device that cannot hold the frame budget loses pixels first and
 * keeps its geometry, and it earns the pixels back once it proves it can
 * keep up again.
 *
 * `averageFrameMs` is the wall-clock interval between rendered frames and
 * `averageWorkMs` is the time the scene itself spent building that frame.
 * Both are required: a display that is simply running at 30 Hz produces long
 * intervals with little scene work, and that device does not need fewer
 * pixels — only a device that is genuinely busy earns a downgrade.
 */
export function resolveAdaptiveScale(
  currentScale: number,
  averageFrameMs: number,
  averageWorkMs = Number.NaN,
): number {
  const heavyScene = Number.isFinite(averageWorkMs)
    ? averageWorkMs > ADAPTIVE_HEAVY_WORK_MS
    : averageFrameMs > ADAPTIVE_SLOW_FRAME_MS;
  const lightScene = Number.isFinite(averageWorkMs)
    ? averageWorkMs < ADAPTIVE_LIGHT_WORK_MS
    : averageFrameMs < ADAPTIVE_FAST_FRAME_MS;

  if (heavyScene && currentScale > ADAPTIVE_MIN_SCALE) {
    return Math.max(ADAPTIVE_MIN_SCALE, currentScale - 0.15);
  }
  if (lightScene && currentScale < 1) {
    return Math.min(1, currentScale + 0.1);
  }
  return currentScale;
}

/**
 * A bounded lifecycle owner for Three.js scenes.
 *
 * It owns exactly one animation-frame scheduler, the renderer, visibility and
 * intersection gating, resize handling, WebGL context-loss handling, and
 * idempotent cleanup. Scene adapters own only geometry, camera behaviour and
 * interaction.
 */
export class ThreeRuntime {
  private readonly options: ThreeRuntimeOptions;
  private readonly abortController = new AbortController();
  private readonly disposables = new Set<() => void>();
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: ThreeSceneHandle | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private intersectionObserver: IntersectionObserver | null = null;
  private frameId: number | null = null;
  private lastTimestamp = 0;
  private lastRenderTimestamp = 0;
  private elapsed = 0;
  private inView = true;
  private contextLost = false;
  private stopped = false;
  private active: boolean;
  private paused: boolean;
  private motion: EffectiveMotion;
  private state: ThreeRuntimeState = "idle";
  private graphicsTier: GraphicsTier = "balanced";
  /** Adaptive resolution scale applied on top of the tier pixel ratio. */
  private adaptiveScale = 1;
  /** Recent wall-clock frame intervals, used by the adaptive policy. */
  private frameIntervals: number[] = [];
  /** Recent scene work per frame (ms), used by the adaptive policy. */
  private frameWork: number[] = [];
  private lastAdaptiveCheck = 0;

  constructor(options: ThreeRuntimeOptions) {
    this.options = options;
    this.active = options.active ?? true;
    this.paused = options.paused ?? false;
    this.motion = options.motion ?? "full";
  }

  getState(): ThreeRuntimeState {
    return this.state;
  }

  async start(): Promise<void> {
    if (this.stopped || this.state !== "idle") return;
    this.setState("starting");

    try {
      this.graphicsTier =
        this.options.tierOverride ??
        detectGraphicsTier(browserSignals(this.motion === "reduced"));
      this.syncDiagnostics();
      const renderer = new THREE.WebGLRenderer({
        antialias: this.graphicsTier === "high",
        alpha: this.options.transparent ?? false,
        powerPreference: this.graphicsTier === "low" ? "low-power" : "default",
      });
      this.renderer = renderer;
      renderer.setPixelRatio(this.pixelRatio());
      renderer.shadowMap.enabled = this.shadowsEnabled();
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.domElement.setAttribute("aria-hidden", "true");
      renderer.domElement.style.touchAction = "none";
      this.options.host.appendChild(renderer.domElement);

      this.installContextHandlers(renderer);
      this.installObservers();

      // Live view of the runtime's motion — a plain snapshot would freeze
      // the adapter's reduced-motion branches at build time, so later
      // setMotion flips would never reach scene travel/lamp decisions.
      // The arrow captures this runtime instance without a `self` alias.
      const readMotion = () => this.motion;
      const context: ThreeRuntimeContext = {
        renderer,
        host: this.options.host,
        get motion() {
          return readMotion();
        },
        graphicsTier: this.graphicsTier,
        shadowsEnabled: this.shadowsEnabled(),
        signal: this.abortController.signal,
        invalidate: () => this.invalidate(),
        registerDisposable: (dispose) => this.registerDisposable(dispose),
      };

      const scene = await this.options.adapter.build(context);
      if (this.stopped) {
        scene.dispose();
        return;
      }
      this.scene = scene;
      this.resize();
      this.setState(this.controlledState());
      this.updateScheduling();
      if (this.motion === "reduced") this.invalidate();
    } catch (error) {
      // A component may unmount while an asynchronous adapter is still
      // building. The unmount path already owns cleanup, so do not replace its
      // terminal state with a fallback notification.
      if (this.stopped) return;
      this.fail(error);
    }
  }

  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    this.cancelFrame();
    this.abortController.abort();
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.intersectionObserver?.disconnect();
    this.intersectionObserver = null;

    try {
      this.scene?.dispose();
    } catch {
      // Cleanup is best-effort, but every registered resource is still tried.
    }
    this.scene = null;

    for (const dispose of [...this.disposables].reverse()) {
      try {
        dispose();
      } catch {
        // Continue releasing the remaining resources.
      }
    }
    this.disposables.clear();

    if (this.renderer) {
      const canvas = this.renderer.domElement;
      this.renderer.dispose();
      canvas.remove();
      this.renderer = null;
    }

    this.setState("stopped");
  }

  setActive(active: boolean): void {
    if (this.active === active) return;
    this.active = active;
    if (!active) this.cancelFrame();
    this.setState(this.controlledState());
    this.updateScheduling();
  }

  setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    if (paused) this.cancelFrame();
    this.setState(this.controlledState());
    this.updateScheduling();
  }

  setMotion(motion: EffectiveMotion): void {
    if (this.motion === motion) return;
    this.motion = motion;
    // A new motion mode rebuilds the scene: start from the full resolution
    // again and let the adaptive policy measure the fresh scene.
    this.adaptiveScale = 1;
    this.frameIntervals.length = 0;
    this.frameWork.length = 0;
    this.scene?.setMotion?.(motion);
    this.syncDiagnostics();
    if (this.renderer) {
      this.renderer.setPixelRatio(this.pixelRatio());
      this.renderer.shadowMap.enabled = this.shadowsEnabled();
    }
    if (motion === "reduced") this.cancelFrame();
    this.updateScheduling();
    if (motion === "reduced") this.invalidate();
  }

  /** Request a frame. Reduced-motion scenes render one discrete frame only. */
  invalidate(): void {
    if (!this.canRender()) return;
    if (this.motion === "full") {
      this.scheduleContinuous();
      return;
    }
    this.scheduleDiscrete();
  }

  private pixelRatio(): number {
    const deviceRatio = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
    // Reduced motion renders a single frame, so it never trades resolution.
    if (this.motion === "reduced") return Math.min(deviceRatio, 1);
    const tierCap = MAX_PIXEL_RATIO[this.graphicsTier];
    const requested = this.options.pixelRatioCap;
    const cap =
      typeof requested === "number" && Number.isFinite(requested) && requested > 0
        ? Math.min(tierCap, requested)
        : tierCap;
    return Math.min(deviceRatio, cap) * this.adaptiveScale;
  }

  /** The minimum interval between rendered frames for this instance. */
  private frameInterval(): number {
    const tierInterval = MIN_FRAME_INTERVAL[this.graphicsTier];
    const requested = this.options.frameIntervalMs;
    if (typeof requested !== "number" || !Number.isFinite(requested)) {
      return tierInterval;
    }
    return Math.max(tierInterval, requested);
  }

  /**
   * Feed the adaptive resolution policy with the measured frame cost.
   *
   * Sustained heavy scenes lower the resolution scale; a fast, stable device
   * earns the pixels back.
   */
  private trackFrameCost(intervalMs: number, workMs: number): void {
    if (intervalMs <= 0 || intervalMs > 500) return;
    this.frameIntervals.push(intervalMs);
    this.frameWork.push(Number.isFinite(workMs) ? workMs : 0);
    if (this.frameIntervals.length > ADAPTIVE_SAMPLE_WINDOW) {
      this.frameIntervals.shift();
      this.frameWork.shift();
    }
    if (this.frameIntervals.length < ADAPTIVE_MIN_SAMPLES) return;

    const now = typeof performance !== "undefined" ? performance.now() : 0;
    if (this.lastAdaptiveCheck && now - this.lastAdaptiveCheck < ADAPTIVE_CHECK_INTERVAL_MS) return;

    let sum = 0;
    for (const sample of this.frameIntervals) sum += sample;
    const averageFrameMs = sum / this.frameIntervals.length;

    let workSum = 0;
    for (const sample of this.frameWork) workSum += sample;
    const averageWorkMs = workSum / this.frameWork.length;

    const next = resolveAdaptiveScale(this.adaptiveScale, averageFrameMs, averageWorkMs);

    if (next !== this.adaptiveScale) {
      this.adaptiveScale = next;
      this.renderer?.setPixelRatio(this.pixelRatio());
      this.frameIntervals.length = 0;
      this.frameWork.length = 0;
      this.lastAdaptiveCheck = now;
      this.syncDiagnostics();
    }
  }

  private shadowsEnabled(): boolean {
    // Reduced motion and the low tier never cast shadows: a handset cannot
    // afford a second pass over the scene.
    if (this.motion === "reduced" || this.graphicsTier === "low") return false;
    if (this.options.shadows === "off") return false;
    if (this.options.shadows === "on") return true;
    return this.graphicsTier === "high";
  }

  private registerDisposable(dispose: () => void): () => void {
    // An asynchronous adapter can finish allocating after its component has
    // unmounted. Release such late resources immediately instead of adding
    // them to a collection that will never be iterated again.
    if (this.stopped) {
      try {
        dispose();
      } catch {
        // Cleanup remains best-effort.
      }
      return () => undefined;
    }
    this.disposables.add(dispose);
    return () => this.disposables.delete(dispose);
  }

  private controlledState(): ThreeRuntimeState {
    if (this.contextLost) return "context-lost";
    if (!this.active) return "paused";
    return this.paused ? "paused" : "running";
  }

  private setState(state: ThreeRuntimeState): void {
    if (this.state === state) return;
    this.state = state;
    this.options.onStateChange?.(state);
    this.syncDiagnostics();
  }

  /**
   * Publish bounded, non-sensitive runtime facts on the host element so
   * browser evidence can distinguish motion, visibility, and fallback states
   * without reaching into React internals or attaching a frame-by-frame
   * instrumentation cost.
   */
  private syncDiagnostics(): void {
    const host = this.options.host;
    host.dataset.threeRuntimeState = this.state;
    host.dataset.threeMotion = this.motion;
    host.dataset.threeGraphicsTier = this.graphicsTier;
    host.dataset.threeInView = String(this.inView);
    host.dataset.threeCanRender = String(this.canRender());
    // Published for runtime evidence: the effective resolution the device
    // actually received, including any adaptive downgrade.
    host.dataset.threePixelRatio = this.pixelRatio().toFixed(2);
    host.dataset.threeAdaptiveScale = this.adaptiveScale.toFixed(2);
    host.dataset.threeFrameIntervalMs = this.frameInterval().toFixed(1);
  }

  private fail(error: unknown): void {
    this.cancelFrame();
    this.abortController.abort();
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.intersectionObserver?.disconnect();
    this.intersectionObserver = null;

    try {
      this.scene?.dispose();
    } catch {
      // Continue with the remaining cleanup.
    }
    this.scene = null;
    for (const dispose of [...this.disposables].reverse()) {
      try {
        dispose();
      } catch {
        // Continue with the remaining cleanup.
      }
    }
    this.disposables.clear();
    if (this.renderer) {
      const canvas = this.renderer.domElement;
      this.renderer.dispose();
      canvas.remove();
      this.renderer = null;
    }

    this.stopped = true;
    this.setState("fallback");
    this.options.onFallback?.(error);
  }

  private installContextHandlers(renderer: THREE.WebGLRenderer): void {
    const canvas = renderer.domElement;
    const onLost = (event: Event) => {
      event.preventDefault();
      this.contextLost = true;
      this.cancelFrame();
      this.setState("context-lost");
      this.options.onContextLost?.();
    };
    const onRestored = () => {
      this.contextLost = false;
      this.renderer?.resetState();
      this.resize();
      this.setState(this.controlledState());
      this.options.onContextRestored?.();
      this.updateScheduling();
      this.invalidate();
    };
    canvas.addEventListener("webglcontextlost", onLost, { signal: this.abortController.signal });
    canvas.addEventListener("webglcontextrestored", onRestored, { signal: this.abortController.signal });
  }

  private installObservers(): void {
    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.options.host);
    } else {
      window.addEventListener("resize", this.resize, { signal: this.abortController.signal });
    }

    if (typeof IntersectionObserver !== "undefined") {
      this.intersectionObserver = new IntersectionObserver((entries) => {
        this.inView = entries[0]?.isIntersecting ?? true;
        if (!this.inView) this.cancelFrame();
        this.syncDiagnostics();
        this.updateScheduling();
      });
      this.intersectionObserver.observe(this.options.host);
    }

    document.addEventListener("visibilitychange", this.onVisibilityChange, {
      signal: this.abortController.signal,
    });
  }

  private readonly onVisibilityChange = () => {
    if (document.hidden) {
      this.cancelFrame();
    } else {
      this.lastTimestamp = 0;
    }
    this.syncDiagnostics();
    this.updateScheduling();
  };

  private readonly resize = () => {
    if (!this.renderer || !this.scene) return;
    const width = Math.max(1, this.options.host.clientWidth || 1);
    const height = Math.max(1, this.options.host.clientHeight || 1);
    this.renderer.setSize(width, height, false);
    this.scene.resize(width, height);
    this.invalidate();
  };

  private canRender(): boolean {
    return Boolean(
      this.renderer &&
      this.scene &&
      this.active &&
      !this.paused &&
      !this.contextLost &&
      !this.stopped &&
      !document.hidden &&
      this.inView,
    );
  }

  private updateScheduling(): void {
    if (!this.canRender()) {
      this.cancelFrame();
      return;
    }
    this.invalidate();
  }

  private scheduleContinuous(): void {
    if (this.frameId !== null || !this.canRender()) return;
    this.frameId = window.requestAnimationFrame(this.tick);
  }

  private scheduleDiscrete(): void {
    if (this.frameId !== null || !this.canRender()) return;
    this.frameId = window.requestAnimationFrame(this.tick);
  }

  private cancelFrame(): void {
    if (this.frameId === null) return;
    window.cancelAnimationFrame(this.frameId);
    this.frameId = null;
    this.lastTimestamp = 0;
  }

  private readonly tick = (timestamp: number) => {
    this.frameId = null;
    if (!this.canRender()) return;

    const minimumInterval = this.frameInterval();
    if (this.motion === "full" && !isFrameDue(this.lastRenderTimestamp, timestamp, minimumInterval)) {
      this.scheduleContinuous();
      return;
    }

    const delta = this.lastTimestamp
      ? Math.min(Math.max(0, (timestamp - this.lastTimestamp) / 1000), 0.05)
      : 0;
    const previousRenderTimestamp = this.lastRenderTimestamp;
    this.lastTimestamp = timestamp;
    this.lastRenderTimestamp = timestamp;
    this.elapsed += delta;

    try {
      const workStart = typeof performance !== "undefined" ? performance.now() : 0;
      this.scene?.frame(delta, this.elapsed);
      const workEnd = typeof performance !== "undefined" ? performance.now() : 0;
      if (this.motion === "full" && previousRenderTimestamp) {
        this.trackFrameCost(timestamp - previousRenderTimestamp, workEnd - workStart);
      }
    } catch (error) {
      this.fail(error);
      return;
    }

    if (this.motion === "full") this.scheduleContinuous();
  };
}
