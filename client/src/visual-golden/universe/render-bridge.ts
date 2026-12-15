/**
 * Eye of the Witness — P02 render bridge.
 *
 * The world already owns a mature Three.js lifecycle (`ThreeRuntime`). The
 * bridge does not replace it: it wraps the runtime's disposable registration
 * so a scene unload can be checked against the renderer's own resource
 * counters instead of being asserted in prose.
 *
 * What is recorded per scene mount:
 * - how many cleanup callbacks the world registered and how many actually ran;
 * - GPU-resident geometries/textures before the build and after the release;
 * - frames rendered, peak draw calls and peak triangles.
 *
 * The report is emitted before `renderer.dispose()`, which is the only point
 * where the scene's own counters still describe the scene.
 */

export interface RendererInfoLike {
  memory: { geometries: number; textures: number };
  render: { calls: number; triangles: number };
  programs?: unknown[] | null;
}

export interface RendererLike {
  info: RendererInfoLike;
}

export interface RendererMemorySnapshot {
  geometries: number;
  textures: number;
  programs: number;
}

export interface SceneDisposalReport {
  sceneId: string;
  trackedResources: number;
  disposedResources: number;
  failedDisposals: number;
  memoryAtStart: RendererMemorySnapshot;
  memoryAtEnd: RendererMemorySnapshot;
  residualGeometries: number;
  residualTextures: number;
  framesRendered: number;
  peakDrawCalls: number;
  peakTriangles: number;
  durationMs: number;
  clean: boolean;
  lastError: string | null;
}

function readMemory(renderer: RendererLike): RendererMemorySnapshot {
  return {
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
    programs: renderer.info.programs?.length ?? 0,
  };
}

export class RenderBridge {
  private readonly renderer: RendererLike;
  private readonly sceneId: string;
  private readonly now: () => number;
  private readonly startedAt: number;
  private readonly memoryAtStart: RendererMemorySnapshot;

  private tracked = 0;
  private disposed = 0;
  private failed = 0;
  private frames = 0;
  private peakDrawCalls = 0;
  private peakTriangles = 0;
  private lastError: string | null = null;
  private reportValue: SceneDisposalReport | null = null;

  constructor(options: { renderer: RendererLike; sceneId: string; now?: () => number }) {
    this.renderer = options.renderer;
    this.sceneId = options.sceneId;
    this.now = options.now ?? (() => Date.now());
    this.startedAt = this.now();
    this.memoryAtStart = readMemory(options.renderer);
  }

  /** Wrap the runtime's `registerDisposable` so every cleanup is counted. */
  wrapRegister(
    register: (dispose: () => void) => () => void,
  ): (dispose: () => void) => () => void {
    return (dispose) => {
      this.tracked += 1;
      let ran = false;
      const guarded = () => {
        if (ran) return;
        ran = true;
        try {
          dispose();
          this.disposed += 1;
        } catch (error) {
          this.failed += 1;
          this.lastError = error instanceof Error ? error.message : String(error);
        }
      };
      return register(guarded);
    };
  }

  /**
   * Register the bridge's own finalizer through the *original* registrar.
   * Register it first so, under the runtime's reverse-order cleanup, it runs
   * after every scene resource has been released.
   */
  attachFinalizer(register: (dispose: () => void) => () => void): void {
    register(() => this.finalize());
  }

  /** Sample renderer counters after a frame; cheap and monotonic. */
  sampleFrame(): void {
    this.frames += 1;
    const render = this.renderer.info.render;
    if (render.calls > this.peakDrawCalls) this.peakDrawCalls = render.calls;
    if (render.triangles > this.peakTriangles) this.peakTriangles = render.triangles;
  }

  /** Finalize once; later calls return the same report. */
  finalize(): SceneDisposalReport {
    if (this.reportValue) return this.reportValue;
    const memoryAtEnd = readMemory(this.renderer);
    const residualGeometries = Math.max(0, memoryAtEnd.geometries - this.memoryAtStart.geometries);
    const residualTextures = Math.max(0, memoryAtEnd.textures - this.memoryAtStart.textures);
    this.reportValue = {
      sceneId: this.sceneId,
      trackedResources: this.tracked,
      disposedResources: this.disposed,
      failedDisposals: this.failed,
      memoryAtStart: this.memoryAtStart,
      memoryAtEnd,
      residualGeometries,
      residualTextures,
      framesRendered: this.frames,
      peakDrawCalls: this.peakDrawCalls,
      peakTriangles: this.peakTriangles,
      durationMs: Math.max(0, this.now() - this.startedAt),
      clean:
        this.failed === 0 &&
        this.tracked === this.disposed &&
        residualGeometries === 0 &&
        residualTextures === 0,
      lastError: this.lastError,
    };
    return this.reportValue;
  }

  get report(): SceneDisposalReport | null {
    return this.reportValue;
  }

  get stats(): { tracked: number; disposed: number; failed: number; frames: number } {
    return { tracked: this.tracked, disposed: this.disposed, failed: this.failed, frames: this.frames };
  }
}
