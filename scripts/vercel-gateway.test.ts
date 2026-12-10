import assert from "node:assert/strict";
import test from "node:test";
import { reconstructMainApiUrl } from "../api/gateway";

/**
 * Vercel replaces the request URL with the rewrite destination, so the
 * gateway reads the original path from `__api_path` and rebuilds the URL the
 * Express app routes on. Without this, every nested API route would answer as
 * `/api/gateway` instead of its real endpoint.
 */
test("gateway restores a nested API path and keeps the original query", () => {
  assert.equal(
    reconstructMainApiUrl("/api/gateway?__api_path=auth%2Fmethods&lang=ar"),
    "/api/auth/methods?lang=ar",
  );
  assert.equal(
    reconstructMainApiUrl("/api/gateway?__api_path=user%2Fprofile"),
    "/api/user/profile",
  );
  assert.equal(
    reconstructMainApiUrl("/api/gateway?__api_path=content%2Fquran%2Ftafsir&surah=1&ayah=1"),
    "/api/content/quran/tafsir?surah=1&ayah=1",
  );
});

test("gateway strips duplicate slashes and the bridge parameter", () => {
  assert.equal(
    reconstructMainApiUrl("/api/gateway?__api_path=%2Fhealth%2F"),
    "/api/health",
  );
});

test("gateway rejects empty and traversal paths", () => {
  assert.equal(reconstructMainApiUrl("/api/gateway"), null);
  assert.equal(reconstructMainApiUrl("/api/gateway?__api_path="), null);
  assert.equal(reconstructMainApiUrl("/api/gateway?__api_path=..%2Fsecret"), null);
});
