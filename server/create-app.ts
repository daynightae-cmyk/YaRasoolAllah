import express, { type Express } from "express";
import { registerAuthRoutes } from "./auth-routes.js";
import { registerApiNotFound } from "./api-not-found.js";
import { authenticateToken } from "./auth.js";
import { assertRuntimeConfig } from "./env.js";
import { errorHandler, requestLogging } from "./logging.js";
import { nativeShellCors } from "./native-shell-cors.js";
import { registerPublicContentRoutes } from "./public-route-contract.js";
import { registerRoutes } from "./routes.js";
import { registerFamilyCircleRoutes } from "./family-circle.js";
import { registerKidsCoreRoutes } from "./kids-core.js";
import { registerMihrabHifzRoutes } from "./mihrab-hifz.js";
import { registerMihrabContentRoutes } from "./mihrab-content.js";

function securityHeaders(req: express.Request, res: express.Response, next: express.NextFunction): void {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(self)");
  if (req.path.startsWith("/api")) {
    res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
    res.setHeader("Cache-Control", "no-store");
  }
  next();
}

/**
 * Native-shell CORS - the Capacitor Android WebView (and packaged desktop
 * shells) serve the bundled client from a local origin, so governed public
 * content endpoints must accept those exact origins. Allowlist only; no
 * credentials, no wildcard, GET/OPTIONS only.
 *
 * The policy itself lives in `server/native-shell-cors.ts` because the Vercel
 * public-content function serves the same `/api/content/*` routes and must
 * answer a native shell with the identical allowlist.
 */

export function createApiApp(): Express {
  assertRuntimeConfig();

  const app = express();
  app.disable("x-powered-by");
  // The account personal-state mirror carries the khatma plan and the kids
  // ledgers (up to 2,000 progress events) beside the institution store, so
  // that single route gets a larger body; every other route stays 64kb.
  // Mounted first: body-parser skips an already-parsed body downstream.
  app.use("/api/user/state", express.json({ limit: "512kb" }));
  // 64kb (not the default 32) because the account personal-state mirror
  // (favorites/notes/journey/reading progress) is one bounded JSON document.
  app.use(express.json({ limit: "64kb" }));
  app.use(express.urlencoded({ extended: false, limit: "64kb" }));
  app.use(securityHeaders);
  app.use(nativeShellCors);
  app.use(requestLogging);

  // Shared public content contract. `registerRoutes` mounts the content routes
  // for this app, so the contract only adds the provider routes here.
  registerPublicContentRoutes(app, { requireAuth: authenticateToken, contentRoutes: false });
  registerAuthRoutes(app);
  registerFamilyCircleRoutes(app, authenticateToken);
  registerKidsCoreRoutes(app, authenticateToken);
  registerMihrabHifzRoutes(app, authenticateToken);
  registerMihrabContentRoutes(app, authenticateToken);
  registerRoutes(app);
  registerApiNotFound(app);
  app.use(errorHandler);

  return app;
}
