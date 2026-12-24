import { WORLD_LIST, type WorldId } from "@/visual-golden/kids-worlds/core/worlds.config";

/**
 * Children's surface predicates (T-004).
 *
 * Every route that renders inside KidsShell (no adult chrome):
 *  - `/kids` and `/kids/*` (e.g. `/kids/library`);
 *  - the eight worlds `/*-kids` (e.g. `/quran-kids`, `/games-kids`);
 *  - `/children-tv` (the children's channel alias of the kids hub).
 */
export function isKidsShellPath(pathname: string): boolean {
  const path = (pathname || "/").split(/[?#]/)[0] || "/";
  return (
    path === "/kids" ||
    path.startsWith("/kids/") ||
    path.endsWith("-kids") ||
    path === "/children-tv"
  );
}

/** The children's world id for a path, or null when the path is the hub/garden. */
export function isKidsWorldPath(pathname: string): WorldId | null {
  const path = (pathname || "/").split(/[?#]/)[0] || "/";
  const world = WORLD_LIST.find((item) => item.route === path);
  return world ? world.id : null;
}
