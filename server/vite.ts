import express, { type Express } from "express";
import fs from "fs";
import path from "path";
import { createServer as createViteServer, createLogger, type ServerOptions } from "vite";
import { type Server } from "http";
import viteConfig from "../vite.config.js";
import { log } from "./logging.js";
import { isKnownAppRoute, looksLikeAssetPath } from "../shared/app-routes.js";

export { log };

const viteLogger = createLogger();

export async function setupVite(app: Express, server: Server) {
  const serverOptions: ServerOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true,
  };

  const vite = await createViteServer({
    ...viteConfig,
    configFile: false,
    customLogger: {
      ...viteLogger,
      error: (msg, options) => {
        viteLogger.error(msg, options);
        process.exit(1);
      },
    },
    server: serverOptions,
    appType: "custom",
  });

  app.use(vite.middlewares);
  app.use("*", async (req, res, next) => {
    const url = req.originalUrl;

    try {
      const clientTemplate = path.resolve(
        import.meta.dirname,
        "..",
        "client",
        "index.html",
      );

      // always reload the index.html file from disk incase it changes
      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${Date.now().toString(36)}"`,
      );
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });
}

/**
 * Cache policy for files served from the build output (P0 immutable-caching).
 *
 * `immutable` is reserved for files whose name carries a real content hash —
 * Vite emits them flat under /assets/ as `<name>-<8 chars>.<ext>`. Everything
 * else (GLB models, knowledge markdown, index.html, manifests) is mutable:
 * one hour with must-revalidate and the usual ETag revalidation. Never derive
 * policy from the folder alone: /assets/ mixes hashed and unhashed files.
 */
const HASHED_FILENAME = /[A-Za-z0-9_-]+-[A-Za-z0-9_-]{8}\.(?:js|mjs|css|map|woff2?|ttf|otf|png|jpe?g|svg|webp|avif|gif|ico|json)$/;

const MUTABLE_ENTRYPOINT = /(?:^|\/)(?:index\.html|sw\.js|manifest\.webmanifest|manus-routes\.json)$/;

export function assetCachePolicy(filePath: string): string | undefined {
  const normalized = filePath.replace(/\\/g, "/");
  if (MUTABLE_ENTRYPOINT.test(normalized)) {
    return "no-cache";
  }
  if (HASHED_FILENAME.test(normalized)) {
    return "public, max-age=31536000, immutable";
  }
  return "public, max-age=3600, must-revalidate";
}

export function serveStatic(app: Express) {
  const distPath = path.resolve(import.meta.dirname, "public");

  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }

  // `redirect: false` is deliberate. Public asset folders sit at the same
  // paths as live SPA routes (`/kids`, `/hadith`), and express.static would
  // otherwise answer those routes with a 301 to `/kids/`, which strips the
  // route from the URL and breaks deep links. Files inside the folders are
  // still served normally; a bare route falls through to the SPA.
  app.use(express.static(distPath, {
    redirect: false,
    setHeaders: (res, filePath) => {
      res.setHeader("Cache-Control", assetCachePolicy(filePath) ?? "no-cache");
    },
  }));

  // fall through to index.html if the file doesn't exist. T-005: an unknown
  // pathname answers a real HTTP 404 (the SPA still renders its not-found page)
  // instead of a soft 404 with status 200; missing asset-like paths are 404 too.
  app.use("*", (req, res) => {
    const pathname = req.originalUrl.split("?")[0] || "/";
    const known = isKnownAppRoute(pathname);
    const assetLike = looksLikeAssetPath(pathname);
    const status = known ? 200 : 404;
    if (assetLike && !known) {
      res.status(404).type("text/plain").send("Not Found");
      return;
    }
    res.status(status).sendFile(path.resolve(distPath, "index.html"));
  });
}
