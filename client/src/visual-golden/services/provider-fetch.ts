/**
 * Provider-backed content endpoints are proxied to third-party services. A
 * hung upstream socket used to leave the reader on "جارٍ تحميل…" for as long
 * as the request lived — and a spinner is not an answer. Every provider call
 * now settles within a bounded wait and fails into the honest boundary the
 * surface already knows how to render.
 */
export const PROVIDER_WAIT_MS = 12_000;

export class ProviderTimeoutError extends Error {
  readonly code = "PROVIDER_TIMEOUT";
  constructor(
    readonly url: string,
    readonly waitedMs: number,
  ) {
    super("انتهت مدة انتظار المصدر دون رد.");
    this.name = "ProviderTimeoutError";
  }
}

/**
 * Fetch a provider-backed endpoint with a bounded wait.
 *
 * The caller's signal still wins: if the reader leaves the surface, the
 * request is aborted immediately and no state is written.
 */
export async function fetchProviderJson<T>(
  url: string,
  signal?: AbortSignal,
  waitMs: number = PROVIDER_WAIT_MS,
): Promise<T> {
  const controller = new AbortController();
  const onAbort = () => controller.abort(signal?.reason);
  if (signal) {
    if (signal.aborted) controller.abort(signal.reason);
    else signal.addEventListener("abort", onAbort, { once: true });
  }

  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, waitMs);

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { message?: string };
      throw new Error(body.message || `HTTP ${response.status}`);
    }
    return (await response.json()) as T;
  } catch (error) {
    // Only convert our own timeout; a caller abort must stay an abort.
    if (timedOut) throw new ProviderTimeoutError(url, waitMs);
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}
