import { createMainApiHandler } from "./vercel-main-api.js";

/**
 * Single entry point for every main-API route.
 *
 * Vercel does not give a plain `api/` directory the Next-style catch-all
 * semantics this project relied on: a filename like `api/[...path].ts` only
 * answered single-segment paths, so every nested route (`/api/auth/*`,
 * `/api/user/*`, ...) returned the platform 404 before any code ran. The
 * rewrite table in `vercel.json` therefore sends `/api/:path*` here, and this
 * module is the one place that wires the lazy app factory to the structured
 * 503 wrapper. `api/[...path].ts` re-exports it so older single-segment
 * requests keep working even if the rewrite is ever reordered.
 */
export default createMainApiHandler(async () => {
  // Vercel runs this file as native ESM. The specifier must be fully
  // resolvable at runtime; an extensionless "./create-app" fails with
  // ERR_MODULE_NOT_FOUND before the lazy 503 wrapper can start the app.
  const { createApiApp } = await import("./create-app.js");
  return createApiApp();
});
