/**
 * Public route contract — the one list of governed public content routes.
 *
 * Both app factories mount this, so a route can never exist on the self-hosted
 * API and 404 on the Vercel public-content function (or the reverse). The
 * registration order matters: provider routes first, then the content routes,
 * and the factories mount the JSON 404 (`registerApiNotFound`) after this.
 *
 * Anything deliberately *not* here must have a documented reason:
 * - auth, health, profile and the quarantined legacy 410s stay on `createApiApp`
 *   only, because they need the runtime config and the session secrets.
 */
import type { Express, Request, Response } from "express";
import { registerAssistantRoutes } from "./assistant.js";
import { registerContentMirrorRoutes } from "./content-mirror/routes.js";
import { registerContentRoutes } from "./content-routes.js";
import { registerContentStatusRoutes } from "./content-status.js";
import { registerHadithStatusRoutes } from "./hadith.js";
import { registerIiifRoutes } from "./iiif.js";
import { registerMp3QuranCatalogRoutes } from "./mp3quran-catalog.js";
import { registerOpenItiReaderRoutes } from "./openiti-reader.js";
import { registerOpenLibraryRoutes } from "./open-library.js";
import { registerQuranEncTranslationRoutes } from "./quranenc-translations.js";
import { registerQuranTafsirRoutes } from "./quran-tafsir.js";
import { registerQuranTranslationRoutes } from "./quran-translations.js";

type RequireAuth = (req: Request, res: Response, next: () => void) => void;

export interface PublicRouteContractOptions {
  /** Guard for the review-write route inside the content routes. */
  requireAuth: RequireAuth;
  /**
   * `createApiApp` already mounts the content routes through `registerRoutes`,
   * so it opts out here rather than registering the same handlers twice.
   */
  contentRoutes?: boolean;
}

export function registerPublicContentRoutes(app: Express, options: PublicRouteContractOptions): void {
  registerOpenLibraryRoutes(app);
  registerIiifRoutes(app);
  registerMp3QuranCatalogRoutes(app);
  registerQuranTranslationRoutes(app);
  registerQuranEncTranslationRoutes(app);
  registerQuranTafsirRoutes(app);
  registerContentStatusRoutes(app);
  registerHadithStatusRoutes(app);
  registerContentMirrorRoutes(app);
  registerOpenItiReaderRoutes(app);
  registerAssistantRoutes(app);

  if (options.contentRoutes !== false) {
    registerContentRoutes(app, { requireAuth: options.requireAuth });
  }
}
