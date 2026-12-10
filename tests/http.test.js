import { test, expect, vi, beforeEach, afterEach } from 'vitest';
import { getJson, clearCache } from '../src/api/http.js';

const ok = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
beforeEach(() => clearCache());
afterEach(() => vi.unstubAllGlobals());

test('getJson caches by url', async () => {
  const f = vi.fn(async () => ok({ a: 1 }));
  vi.stubGlobal('fetch', f);
  await getJson('https://x.test/a');
  await getJson('https://x.test/a');
  expect(f).toHaveBeenCalledTimes(1);
});
test('204 returns null', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 204, json: async () => { throw new Error('no body'); } })));
  expect(await getJson('https://x.test/204')).toBeNull();
});
test('non-2xx throws with err.status', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ok({}, 429)));
  await expect(getJson('https://x.test/429')).rejects.toMatchObject({ status: 429 });
});
test('failed requests are not cached', async () => {
  const f = vi.fn().mockResolvedValueOnce(ok({}, 500)).mockResolvedValueOnce(ok({ a: 2 }));
  vi.stubGlobal('fetch', f);
  await expect(getJson('https://x.test/r')).rejects.toThrow();
  expect(await getJson('https://x.test/r')).toEqual({ a: 2 });
});
test('times out via abort', async () => {
  vi.stubGlobal('fetch', vi.fn((u, { signal }) => new Promise((_, rej) => signal.addEventListener('abort', () => rej(new Error('aborted'))))));
  await expect(getJson('https://x.test/slow', { timeoutMs: 20 })).rejects.toThrow();
});
