import express, { type Express } from "express";
import { registerContentRoutes } from "./content-routes.js";
import { authenticateToken } from "./auth.js";
import { registerMp3QuranCatalogRoutes } from "./mp3quran-catalog.js";
import { registerOpenItiReaderRoutes } from "./openiti-reader.js";
import { registerOpenLibraryRoutes } from "./open-library.js";
import { registerIiifRoutes } from "./iiif.js";
import { registerQuranTranslationRoutes } from "./quran-translations.js";
import { registerQuranTafsirRoutes } from "./quran-tafsir.js";
import { registerHadithStatusRoutes } from "./hadith.js";
import { registerAssistantRoutes } from "./assistant.js";
import { registerApiNotFound } from "./api-not-found.js";
import { errorHandler, requestLogging } from "./logging.js";
import { nativeShellCors } from "./native-shell-cors.js";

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

  registerOpenLibraryRoutes(app);
  registerIiifRoutes(app);
  registerMp3QuranCatalogRoutes(app);
  registerQuranTranslationRoutes(app);
  registerQuranTafsirRoutes(app);
  registerHadithStatusRoutes(app);
  registerOpenItiReaderRoutes(app);
  registerAssistantRoutes(app);
  // Islamic content reads remain public. Review writes must authenticate
  // in the Vercel content function exactly as they do in the self-hosted API.
  registerContentRoutes(app, { requireAuth: authenticateToken });
  registerApiNotFound(app);

  app.use(errorHandler);
  return app;
}
