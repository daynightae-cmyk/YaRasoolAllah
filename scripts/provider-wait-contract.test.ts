/**
 * Provider wait contract.
 *
 * Every content surface that reads from a third-party provider goes through
 * one bounded fetch helper. The previous code awaited the provider for as
 * long as the socket lived, so an unreachable upstream left the reader on
 * "جارٍ تحميل…" forever. This suite proves the bound behaviourally (with a
 * stub fetch) and locks the call sites so a future provider call cannot
 * bypass it.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  fetchProviderJson,
  PROVIDER_WAIT_MS,
  ProviderResponseError,
  ProviderTimeoutError,
} from "../client/src/visual-golden/services/provider-fetch";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

/** A fetch that mirrors the browser: it rejects once its signal aborts. */
function abortAwareFetch() {
  return (_url: string, init?: { signal?: AbortSignal }) =>
    new Promise((_resolve, reject) => {
      const signal = init?.signal;
      const fail = () => reject(new DOMException("Aborted", "AbortError"));
      // A browser rejects immediately when the signal is already aborted.
      if (!signal) return; // never settles on purpose
      if (signal.aborted) return fail();
      signal.addEventListener("abort", fail);
    });
}

test("the wait bound is a finite, short number of milliseconds", () => {
  assert.equal(Number.isFinite(PROVIDER_WAIT_MS), true);
  assert.ok(PROVIDER_WAIT_MS > 0 && PROVIDER_WAIT_MS <= 20_000, String(PROVIDER_WAIT_MS));
});

test("a provider that never answers fails into an explicit timeout", async () => {
  const original = globalThis.fetch;
  (globalThis as { fetch: unknown }).fetch = abortAwareFetch();
  try {
    await assert.rejects(
      () => fetchProviderJson("https://provider.invalid/slow", undefined, 25),
      (error: unknown) => error instanceof ProviderTimeoutError,
    );
  } finally {
    (globalThis as { fetch: unknown }).fetch = original;
  }
});

test("the reader leaving the surface stays an abort, never a timeout", async () => {
  const original = globalThis.fetch;
  (globalThis as { fetch: unknown }).fetch = abortAwareFetch();
  const controller = new AbortController();
  controller.abort();
  try {
    await assert.rejects(
      () => fetchProviderJson("https://provider.invalid/x", controller.signal, 5_000),
      (error: unknown) => !(error instanceof ProviderTimeoutError),
    );
  } finally {
    (globalThis as { fetch: unknown }).fetch = original;
  }
});

test("a real answer passes through, and a provider error is surfaced", async () => {
  const original = globalThis.fetch;
  try {
    (globalThis as { fetch: unknown }).fetch = async () => ({
      ok: true,
      json: async () => ({ answered: true }),
    });
    assert.deepEqual(await fetchProviderJson("https://provider.invalid/ok"), {
      answered: true,
    });

    (globalThis as { fetch: unknown }).fetch = async () => ({
      ok: false,
      status: 503,
      json: async () => ({ message: "المصدر غير متاح." }),
    });
    await assert.rejects(() => fetchProviderJson("https://provider.invalid/down"), /المصدر غير متاح/);
  } finally {
    (globalThis as { fetch: unknown }).fetch = original;
  }
});

test("an HTML answer never leaks the browser parser error", async () => {
  const original = globalThis.fetch;
  try {
    (globalThis as { fetch: unknown }).fetch = async () => ({
      ok: true,
      json: async () => {
        throw new SyntaxError("Unexpected token '<', \"<!DOCTYPE \"... is not valid JSON");
      },
    });
    await assert.rejects(
      () => fetchProviderJson("https://provider.invalid/html"),
      (error: unknown) =>
        error instanceof ProviderResponseError
        && /تعذر قراءة استجابة المصدر/.test(error.message)
        && !/Unexpected token/.test(error.message),
    );
  } finally {
    (globalThis as { fetch: unknown }).fetch = original;
  }
});

test("every provider-backed client service routes through the bounded helper", () => {
  const services = [
    "client/src/visual-golden/services/quran-tafsir.ts",
    "client/src/visual-golden/services/quran-translations.ts",
    "client/src/visual-golden/services/quranenc-translations.ts",
    "client/src/visual-golden/services/quran-recitation.ts",
    "client/src/visual-golden/services/hadith.ts",
    "client/src/visual-golden/services/assistant.ts",
  ];
  for (const file of services) {
    const source = read(file);
    assert.match(source, /fetchProviderJson/, `${file} must use the bounded helper`);
    // The native-aware origin helper is still built at the call site, so a
    // packaged shell addresses the governed content origin, not its WebView.
    assert.match(
      source,
      /import \{ apiUrl \} from "@\/lib\/api-origin"/,
      `${file} must build its URL through apiUrl`,
    );
    // Remove the helper's own call sites, then no bare fetch may remain.
    const withoutHelper = source.split("fetchProviderJson").join("");
    assert.equal(
      /[^.\w]fetch\(/.test(withoutHelper),
      false,
      `${file} still calls fetch() directly`,
    );
  }
});
