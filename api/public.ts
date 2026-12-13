import type { IncomingMessage, ServerResponse } from "node:http";
import { resolveDatabaseUrl, resolvePersistenceMode } from "../server/env.js";

/**
 * Vercel public-content function (`/api/content/:path*` is rewritten here).
 *
 * Cold-start contract: importing this module must NEVER throw. The app
 * factory and the content seed are resolved lazily inside the first request,
 * so a missing runtime configuration becomes a structured, secret-free 503
 * instead of an opaque `FUNCTION_INVOCATION_FAILED` 500 that hides the cause
 * (the same pattern `api/gateway.ts` uses through vercel-main-api-entry).
 *
 * When no database URL is configured at all, the read-only governed content
 * is served from the bundled, provenance-documented seed in memory and the
 * status route reports `persistence: "memory"` honestly. Auth/user data is
 * unaffected: the main API still fails closed via assertRuntimeConfig().
 */

type PublicContentApp = import("express").Express;

let appPromise: Promise<PublicContentApp> | null = null;

function loadApp(): Promise<PublicContentApp> {
  if (!appPromise) {
    appPromise = import("../server/create-public-content-app.js").then(
      ({ createPublicContentApp }) => createPublicContentApp(),
    );
  }
  return appPromise;
}

/**
 * The serverless function has no long-lived process, so the content store is
 * (re)built on the first request of each cold start. The seed is idempotent
 * and reads the bundled, provenance-documented sources. Postgres mode also
 * applies the idempotent DDL first; the bundled-memory mode seeds directly.
 */
let ready: Promise<void> | null = null;
function ensureSeeded(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      const [{ ensureDatabaseSchema }, { seedDatabase }, { storage }] =
        await Promise.all([
          import("../server/schema-bootstrap.js"),
          import("../server/seed.js"),
          import("../server/storage.js"),
        ]);
      if (resolveDatabaseUrl()) {
        await ensureDatabaseSchema();
      }
      await seedDatabase(storage);
    })().catch((error: unknown) => {
      ready = null;
      throw error;
    });
  }
  return ready;
}

export function reconstructContentApiUrl(requestUrl: string | undefined): string | null {
  const url = new URL(requestUrl || "/api/public", "http://localhost");
  const path = url.searchParams.get("__content_path")?.replace(/^\/+|\/+$/g, "") ?? "";
  if (!path || path.includes("..")) return null;

  url.searchParams.delete("__content_path");
  const query = url.searchParams.toString();
  return `/api/content/${path}${query ? `?${query}` : ""}`;
}

function sendJson(
  res: ServerResponse,
  statusCode: number,
  payload: Record<string, unknown>,
): void {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(payload));
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const target = reconstructContentApiUrl(req.url);
  if (!target) {
    sendJson(res, 404, { message: "مسار محتوى غير صالح." });
    return;
  }

  req.url = target;

  let app: PublicContentApp;
  try {
    await ensureSeeded();
    app = await loadApp();
  } catch (error: unknown) {
    const rawDetail = error instanceof Error ? error.message : String(error);
    const cause = error instanceof Error ? error.cause : undefined;
    const causeMessage =
      cause instanceof Error ? cause.message : cause ? String(cause) : undefined;
    console.error("[content-api] startup failed:", error, cause ?? "");
    // A raw Drizzle error carries the whole statement and every seeded row;
    // that stays in the function log, not in a public response.
    sendJson(res, 503, {
      status: "unavailable",
      code: resolveDatabaseUrl() ? "CONTENT_SEED_FAILED" : "RUNTIME_CONFIG_MISSING",
      persistence: resolvePersistenceMode(),
      message: resolveDatabaseUrl()
        ? "تعذّر تجهيز المحتوى من قاعدة البيانات."
        : "The public content API has no database configured; it serves the bundled governed content only.",
      detail: rawDetail.startsWith("Failed query")
        ? "The database rejected the seed query."
        : rawDetail,
      ...(causeMessage ? { cause: causeMessage } : {}),
    });
    return;
  }

  try {
    await app(req, res);
  } catch (error: unknown) {
    console.error("[content-api] request failed:", error);
    if (!res.headersSent) {
      sendJson(res, 500, { message: "حدث خطأ في خادم المحتوى." });
    } else {
      res.end();
    }
  }
}
