import type { IncomingMessage, ServerResponse } from "node:http";
import mainApi from "../server/vercel-main-api-entry.js";

/**
 * A rewrite replaces the request URL with the destination, so the original
 * path has to travel in the query string and be restored here. This is the
 * same bridge the public-content function uses (`__content_path`), and it is
 * what makes nested routes such as `/api/auth/methods` reachable at all: a
 * plain `api/` directory on Vercel has no Next-style catch-all routing.
 */
export function reconstructMainApiUrl(requestUrl: string | undefined): string | null {
  const url = new URL(requestUrl || "/api/gateway", "http://localhost");
  const path = url.searchParams.get("__api_path")?.replace(/^\/+|\/+$/g, "") ?? "";
  if (!path || path.includes("..")) return null;

  url.searchParams.delete("__api_path");
  const query = url.searchParams.toString();
  return `/api/${path}${query ? `?${query}` : ""}`;
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  const target = reconstructMainApiUrl(req.url);
  if (target) req.url = target;
  await mainApi(req, res);
}
