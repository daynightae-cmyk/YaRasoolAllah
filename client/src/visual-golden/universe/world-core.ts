/**
 * Eye of the Witness — P02 world core.
 *
 * One explicit lifecycle for entering, leaving and failing a Living Seerah
 * World scene. The core is deliberately renderer-free: the React page owns an
 * instance, the world component reports real build/ready/unload events into
 * it, and node tests can drive the same transitions without a browser.
 *
 * Loads carry a token. A scene built after its traveller already moved on is
 * stale: its late `ready` or `unloaded` call cannot rewrite the current state,
 * but its disposal report is still retained for evidence.
 */

import type { FloatingOriginSnapshot } from "./floating-origin";
import type { SceneDisposalReport } from "./render-bridge";

export type WorldScenePhase = "idle" | "loading" | "ready" | "error" | "unloaded" | "disposed";

export interface WorldCoreSnapshot {
  phase: WorldScenePhase;
  sceneId: string | null;
  previousSceneId: string | null;
  activeToken: string | null;
  generation: number;
  loadCount: number;
  readyCount: number;
  unloadCount: number;
  errorCount: number;
  startedAt: number | null;
  readyAt: number | null;
  unloadedAt: number | null;
  disposedAt: number | null;
  readyLatencyMs: number | null;
  lastError: string | null;
  lastReport: SceneDisposalReport | null;
  disposals: SceneDisposalReport[];
  origin: FloatingOriginSnapshot | null;
}

export type WorldCoreEventType =
  | "load-started"
  | "scene-ready"
  | "scene-failed"
  | "scene-unloaded"
  | "origin-measured"
  | "origin-rebased"
  | "disposed";

export interface WorldCoreEvent {
  type: WorldCoreEventType;
  at: number;
  snapshot: WorldCoreSnapshot;
  error?: string;
}

export interface WorldRuntimeObserver {
  /** Returns the token the world must present on later lifecycle calls. */
  sceneBuildStarted(sceneId: string): string;
  sceneReady(token: string): void;
  sceneBuildFailed(token: string, error: unknown): void;
  sceneUnloaded(token: string, report: SceneDisposalReport | null): void;
  originMeasured(token: string, snapshot: FloatingOriginSnapshot): void;
}

/** Keep evidence bounded: the last N scene disposals are retained. */
const MAX_DISPOSALS = 20;

export class WorldCore implements WorldRuntimeObserver {
  private readonly now: () => number;
  private listeners = new Set<(event: WorldCoreEvent) => void>();

  private phase: WorldScenePhase = "idle";
  private sceneId: string | null = null;
  private previousSceneId: string | null = null;
  private activeToken: string | null = null;
  private generation = 0;

  private loadCount = 0;
  private readyCount = 0;
  private unloadCount = 0;
  private errorCount = 0;

  private startedAt: number | null = null;
  private readyAt: number | null = null;
  private unloadedAt: number | null = null;
  private disposedAt: number | null = null;

  private lastError: string | null = null;
  private lastReport: SceneDisposalReport | null = null;
  private disposals: SceneDisposalReport[] = [];
  private origin: FloatingOriginSnapshot | null = null;
  private lastOriginRebases = 0;
  private history: WorldCoreEvent[] = [];
  /** Bounded lifecycle log, including events before any subscriber attached. */
  private static readonly MAX_HISTORY = 100;

  constructor(options: { now?: () => number } = {}) {
    this.now = options.now ?? (() => Date.now());
  }

  sceneBuildStarted(sceneId: string): string {
    if (this.phase === "disposed") return "";
    if (this.sceneId && this.sceneId !== sceneId) this.previousSceneId = this.sceneId;
    this.sceneId = sceneId;
    this.phase = "loading";
    this.generation += 1;
    this.loadCount += 1;
    this.activeToken = `${sceneId}#${this.generation}`;
    this.startedAt = this.now();
    this.readyAt = null;
    this.unloadedAt = null;
    this.lastError = null;
    this.emit("load-started");
    return this.activeToken;
  }

  sceneReady(token: string): void {
    if (!this.accepts(token)) return;
    if (this.phase !== "loading") return;
    this.phase = "ready";
    this.readyAt = this.now();
    this.readyCount += 1;
    this.emit("scene-ready");
  }

  sceneBuildFailed(token: string, error: unknown): void {
    if (!this.accepts(token)) return;
    if (this.phase !== "loading") return;
    this.phase = "error";
    this.errorCount += 1;
    this.lastError = error instanceof Error ? error.message : String(error);
    this.emit("scene-failed", this.lastError);
  }

  sceneUnloaded(token: string, report: SceneDisposalReport | null): void {
    // A late unmount from a superseded scene still carries real evidence.
    if (report) {
      this.disposals.push(report);
      if (this.disposals.length > MAX_DISPOSALS) this.disposals.shift();
      if (token === this.activeToken) this.lastReport = report;
    }
    if (this.phase === "disposed" || !this.accepts(token)) return;
    if (this.phase === "unloaded") return;
    this.phase = "unloaded";
    this.unloadedAt = this.now();
    this.unloadCount += 1;
    this.emit("scene-unloaded");
  }

  originMeasured(token: string, snapshot: FloatingOriginSnapshot): void {
    if (!this.accepts(token)) return;
    const first = this.origin === null;
    this.origin = snapshot;
    if (first) {
      this.emit("origin-measured");
      this.lastOriginRebases = snapshot.rebases;
      return;
    }
    if (snapshot.rebases > this.lastOriginRebases) {
      this.lastOriginRebases = snapshot.rebases;
      this.emit("origin-rebased");
    }
  }

  subscribe(listener: (event: WorldCoreEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Full bounded lifecycle history (safe to expose in diagnostics). */
  events(): WorldCoreEvent[] {
    return this.history.slice();
  }

  snapshot(): WorldCoreSnapshot {
    return {
      phase: this.phase,
      sceneId: this.sceneId,
      previousSceneId: this.previousSceneId,
      activeToken: this.activeToken,
      generation: this.generation,
      loadCount: this.loadCount,
      readyCount: this.readyCount,
      unloadCount: this.unloadCount,
      errorCount: this.errorCount,
      startedAt: this.startedAt,
      readyAt: this.readyAt,
      unloadedAt: this.unloadedAt,
      disposedAt: this.disposedAt,
      readyLatencyMs:
        this.startedAt !== null && this.readyAt !== null
          ? Math.max(0, this.readyAt - this.startedAt)
          : null,
      lastError: this.lastError,
      lastReport: this.lastReport,
      disposals: this.disposals.slice(),
      origin: this.origin ? { ...this.origin, origin: { ...this.origin.origin } } : null,
    };
  }

  dispose(): void {
    if (this.phase === "disposed") return;
    this.phase = "disposed";
    this.disposedAt = this.now();
    this.emit("disposed");
    this.listeners.clear();
  }

  private accepts(token: string): boolean {
    return (
      this.phase !== "disposed" && token !== "" && this.activeToken !== null && token === this.activeToken
    );
  }

  private emit(type: WorldCoreEventType, error?: string): void {
    const event: WorldCoreEvent = {
      type,
      at: this.now(),
      snapshot: this.snapshot(),
      ...(error ? { error } : {}),
    };
    this.history.push(event);
    if (this.history.length > WorldCore.MAX_HISTORY) this.history.shift();
    for (const listener of [...this.listeners]) {
      try {
        listener(event);
      } catch {
        // Diagnostics must never break the world.
      }
    }
  }
}
