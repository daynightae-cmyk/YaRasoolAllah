import { useEffect, useMemo } from "react";
import { Redirect, useSearch } from "wouter";
import { SeerahWorldPage } from "./SeerahWorldPage";
import { isSeerahUniverseShellEnabled } from "@/visual-golden/services/seerah-universe-shell";
import { WorldCore } from "@/visual-golden/universe/world-core";

const DIAGNOSTICS_KEY = "__seerahUniverseP02";
const FINAL_KEY = "__seerahUniverseP02Final";

/**
 * P01 opt-in Living Seerah Universe shell.
 *
 * P02 adds the world core: one page-owned lifecycle that observes the real
 * build, ready, unload and disposal of every scene, plus the measured origin
 * and coordinate telemetry published by the world. The working world remains
 * the only renderer.
 */
export function SeerahUniversePage() {
  const search = useSearch();
  const enabled = isSeerahUniverseShellEnabled(search);
  const core = useMemo(() => new WorldCore(), []);

  useEffect(() => {
    if (!enabled) return;
    const diagnostics = Object.freeze({
      version: 1,
      snapshot: () => core.snapshot(),
      events: () => core.events(),
      lastReport: () => core.snapshot().lastReport,
    });
    (window as unknown as Record<string, unknown>)[DIAGNOSTICS_KEY] = diagnostics;
    return () => {
      // Child effect cleanup (the world's final unload report) must run before
      // the core closes. A microtask runs after the whole unmount commit.
      queueMicrotask(() => {
        core.dispose();
        // Leave one bounded final snapshot for evidence after the shell exits.
        (window as unknown as Record<string, unknown>)[FINAL_KEY] = Object.freeze({
          snapshot: core.snapshot(),
          events: core.events(),
        });
        delete (window as unknown as Record<string, unknown>)[DIAGNOSTICS_KEY];
      });
    };
  }, [core, enabled]);

  if (!enabled) {
    const params = new URLSearchParams(search);
    params.delete("universe");
    const query = params.toString();
    return <Redirect to={`/seerah/world${query ? `?${query}` : ""}`} />;
  }
  return <SeerahWorldPage basePath="/seerah/universe" universeShell worldCore={core} />;
}

SeerahUniversePage.displayName = "SeerahUniversePage";
