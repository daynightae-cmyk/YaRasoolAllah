/**
 * Eye of the Witness — P02 navigation continuity.
 *
 * P01 mounted the working world under `/seerah/universe` behind an explicit
 * `universe=1` flag. Authored travel links still point at `/seerah/world`, and
 * the universe flag is not part of the travel network. Navigating one of those
 * links dropped the traveller out of the universe shell and back onto the
 * legacy route.
 *
 * This module rewrites only the URLs that belong to the world network. It
 * never touches governed-content links (chapter, atlas, records) and it
 * honours an explicit `universe=0` opt-out.
 */

export interface WorldNavigationContext {
  basePath: string;
  universeShell: boolean;
}

export const WORLD_ROUTE = "/seerah/world";
export const UNIVERSE_ROUTE = "/seerah/universe";

const EXPLICIT_OFF = new Set(["0", "false", "off"]);

export function rewriteWorldNavigation(url: string, context: WorldNavigationContext): string {
  if (!context.universeShell || context.basePath !== UNIVERSE_ROUTE) return url;
  if (!url.startsWith(WORLD_ROUTE) && !url.startsWith(UNIVERSE_ROUTE)) return url;

  const hashIndex = url.indexOf("#");
  const hash = hashIndex === -1 ? "" : url.slice(hashIndex);
  const withoutHash = hashIndex === -1 ? url : url.slice(0, hashIndex);
  const queryIndex = withoutHash.indexOf("?");
  const pathname = queryIndex === -1 ? withoutHash : withoutHash.slice(0, queryIndex);
  const query = queryIndex === -1 ? "" : withoutHash.slice(queryIndex + 1);

  if (pathname !== WORLD_ROUTE && pathname !== UNIVERSE_ROUTE) return url;

  const params = new URLSearchParams(query);
  if (EXPLICIT_OFF.has((params.get("universe") ?? "").toLowerCase())) return url;
  if (!params.has("universe")) params.set("universe", "1");

  return `${UNIVERSE_ROUTE}?${params.toString()}${hash}`;
}
