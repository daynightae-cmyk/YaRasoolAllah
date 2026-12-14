import { Redirect, useSearch } from "wouter";
import { SeerahWorldPage } from "./SeerahWorldPage";
import { isSeerahUniverseShellEnabled } from "@/visual-golden/services/seerah-universe-shell";

/**
 * P01 opt-in Living Seerah Universe shell.
 *
 * This is deliberately an integration layer over the working world, not a
 * second renderer or a claim that later scene/asset systems already exist.
 * Scene, Map and Record links preserve the selected historical context.
 */
export function SeerahUniversePage() {
  const search = useSearch();
  if (!isSeerahUniverseShellEnabled(search)) {
    const params = new URLSearchParams(search);
    params.delete("universe");
    const query = params.toString();
    return <Redirect to={`/seerah/world${query ? `?${query}` : ""}`} />;
  }
  return <SeerahWorldPage basePath="/seerah/universe" universeShell />;
}

SeerahUniversePage.displayName = "SeerahUniversePage";
