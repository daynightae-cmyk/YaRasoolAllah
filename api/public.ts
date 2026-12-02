import type { IncomingMessage, ServerResponse } from "node:http";
import { createPublicContentApp } from "../server/create-public-content-app.js";
import { ensureDatabaseSchema } from "../server/schema-bootstrap.js";
import { seedDatabase } from "../server/seed.js";
import { storage } from "../server/storage.js";

const app = createPublicContentApp();

/**
 * The serverless function has no long-lived process, so the content store
 * is (re)built on the first request of each cold start. The seed is
 * idempotent and reads the bundled, provenance-documented sources.
 */
let ready: Promise<void> | null = null;
function ensureSeeded(): Promise<void> {
  if (!ready) {
    ready = ensureDatabaseSchema()
      .then(() => seedDatabase(storage))
      .catch((error: unknown) => {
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

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const target = reconstructContentApiUrl(req.url);
  if (!target) {
    res.statusCode = 404;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify({ message: "مسار محتوى غير صالح." }));
    return;
  }

  try {
    await ensureSeeded();
  } catch (error: unknown) {
    const cause = error instanceof Error ? error.cause : undefined;
    const causeMessage =
      cause instanceof Error ? cause.message : cause ? String(cause) : undefined;
    const rawDetail = error instanceof Error ? error.message : String(error);
    console.error("[content-api] seed failed:", error, cause ?? "");
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(
      JSON.stringify({
        message: "تعذّر تجهيز المحتوى.",
        // A raw Drizzle error carries the whole statement and every seeded
        // row; that stays in the server log, not in a public response.
        detail: rawDetail.startsWith("Failed query")
          ? "The database rejected the seed query."
          : rawDetail,
        ...(causeMessage ? { cause: causeMessage } : {}),
      }),
    );
    return;
  }

  req.url = target;
  return app(req, res);
}
