import { test, expect, vi, beforeEach, afterEach } from 'vitest';
import { fetchHolidays } from '../src/api/holidays.js';
import { clearCache } from '../src/api/http.js';

const h = (date, localName) => ({ date, localName, name: localName + ' EN', countryCode: 'NO' });
const ok = (body) => ({ ok: true, status: 200, json: async () => body });
beforeEach(() => clearCache());
afterEach(() => vi.unstubAllGlobals());

test('no country code', async () => {
  const f = vi.fn();
  vi.stubGlobal('fetch', f);
  expect(await fetchHolidays(null, '2026-12-10')).toEqual({ today: null, next: null, supported: false });
  expect(f).not.toHaveBeenCalled();
});
test('today and next', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ok([h('2026-05-17', 'Nasjonaldag'), h('2026-12-10', 'Dagen'), h('2026-12-25', 'Første juledag')])));
  const r = await fetchHolidays('NO', '2026-12-10');
  expect(r.supported).toBe(true);
  expect(r.today).toEqual({ date: '2026-12-10', localName: 'Dagen', name: 'Dagen EN', isToday: true });
  expect(r.next.date).toBe('2026-12-25');
  expect(r.next.isToday).toBe(false);
});
test('no holiday today', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ok([h('2026-12-25', 'X')])));
  const r = await fetchHolidays('NO', '2026-12-10');
  expect(r.today).toBeNull();
  expect(r.next.date).toBe('2026-12-25');
});
test('rolls into next year', async () => {
  const f = vi.fn(async (url) => ok(url.includes('/2027/') ? [h('2027-01-01', 'Nyttår')] : [h('2026-12-26', 'Andre juledag')]));
  vi.stubGlobal('fetch', f);
  const r = await fetchHolidays('NO', '2026-12-30');
  expect(f.mock.calls.some(([u]) => u.includes('/PublicHolidays/2027/NO'))).toBe(true);
  expect(r.next.date).toBe('2027-01-01');
});
test('unsupported country (404)', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404, json: async () => ({}) })));
  expect(await fetchHolidays('AQ', '2026-12-10')).toEqual({ today: null, next: null, supported: false });
});
test('204 means unsupported', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 204, json: async () => { throw new Error('no body'); } })));
  expect((await fetchHolidays('XX', '2026-12-10')).supported).toBe(false);
});
test('other errors propagate', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 500, json: async () => ({}) })));
  await expect(fetchHolidays('NO', '2026-12-10')).rejects.toThrow();
});

test('regional holidays are not national: skipped for today and next', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ok([
    { ...h('2026-12-10', 'Regional'), global: false, counties: ['NO-03'] },
    { ...h('2026-12-12', 'RegionalNext'), global: false },
    { ...h('2026-12-25', 'National'), global: true },
  ])));
  const r = await fetchHolidays('NO', '2026-12-10');
  expect(r.today).toBeNull();
  expect(r.next.localName).toBe('National');
});
