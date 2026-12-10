const TTL_MS = 10 * 60 * 1000;
const cache = new Map();

export function clearCache() { cache.clear(); }

/**
 * GET a URL as JSON. Cached by URL for 10 minutes (successes only).
 * Returns null for 204; throws Error with `.status` on other non-2xx; throws on timeout.
 */
export async function getJson(url, { timeoutMs = 8000, signal } = {}) {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const onAbort = () => ctrl.abort();
  if (signal) {
    if (signal.aborted) ctrl.abort();
    else signal.addEventListener('abort', onAbort, { once: true });
  }
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (res.status === 204) return null;
    if (!res.ok) {
      const err = new Error(`HTTP ${res.status} for ${url}`);
      err.status = res.status;
      throw err;
    }
    const value = await res.json();
    cache.set(url, { at: Date.now(), value });
    return value;
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onAbort);
  }
}
