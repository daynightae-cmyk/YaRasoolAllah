/**
 * Legacy single-segment entry. The authoritative entry is `api/gateway.ts`,
 * reached through the `/api/:path*` rewrite. Re-exporting keeps this function
 * answering rather than drifting into a second, divergent copy of the wiring.
 */
export { default } from "../server/vercel-main-api-entry.js";
