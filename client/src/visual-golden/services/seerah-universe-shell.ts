/**
 * P01 experience-shell feature flag.
 *
 * Default: off. `/seerah/world` remains the production experience.
 * Preview opt-in: `/seerah/universe?scene=badr-valley&universe=1`.
 * Explicit `universe=0` wins over the build-time switch and rolls back to the
 * legacy route without changing any world, hub, or navigation code.
 */
export const SEERAH_UNIVERSE_SHELL_ROUTE = "/seerah/universe";
export const SEERAH_UNIVERSE_LEGACY_ROUTE = "/seerah/world";

export function isSeerahUniverseShellEnabled(
  search: string,
  buildTimeValue: string | boolean | undefined = import.meta.env?.VITE_SEERAH_UNIVERSE_SHELL,
): boolean {
  const queryValue = new URLSearchParams(search).get("universe")?.toLowerCase();
  if (queryValue === "0" || queryValue === "false" || queryValue === "off") return false;
  if (queryValue === "1" || queryValue === "true" || queryValue === "on") return true;
  return buildTimeValue === true || buildTimeValue === "1" || buildTimeValue === "true";
}
