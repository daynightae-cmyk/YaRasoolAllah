import express, { type Express } from "express";
import { authenticateToken } from "./auth.js";
import { registerApiNotFound } from "./api-not-found.js";
import { errorHandler, requestLogging } from "./logging.js";
import { nativeShellCors } from "./native-shell-cors.js";
import { registerPublicContentRoutes } from "./public-route-contract.js";

function publicContentHeaders(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
): void {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
  res.setHeader("Cache-Control", "no-store");
  next();
}

export function createPublicContentApp(): Express {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "32kb" }));
  app.use(express.urlencoded({ extended: false, limit: "32kb" }));
  app.use(publicContentHeaders);
  app.use(nativeShellCors);
  app.use(requestLogging);

  // Islamic content reads remain public. Review writes must authenticate
  // in the Vercel content function exactly as they do in the self-hosted API.
  registerPublicContentRoutes(app, { requireAuth: authenticateToken });
  registerApiNotFound(app);

  app.use(errorHandler);
  return app;
}
