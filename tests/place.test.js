import { test, expect, vi, beforeEach, afterEach } from 'vitest';
import { fetchPlace, placeLabel } from '../src/api/place.js';
import { clearCache } from '../src/api/http.js';
import { encodeRing } from '../src/polygon.js';

const square = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];

// Hand-made data in the same shape as public/geo/*.
const countries = [
  ['NO', [encodeRing(square(10, 60, 20, 70))]],
  ['AQ', [encodeRing(square(-180, -90, 180, -60))]],
];
const seas = [['Test Sea', [encodeRing(square(-40, 20, -30, 30))]]];
const tiles = {
  '65_15': [[69.65, 18.96, 'Tromsø', 'NO'], [65.02, 15, 'Edge', 'NO']],
  '-20_175': [[-17.8, 179.98, 'Dateline', 'FJ']],
};

let fetchMock;
const TILE_URL = /geo\/towns\/(-?\d+_-?\d+)\.json$/;
// Unknown URLs get a 404, or with spaFallback a 200 HTML page (Vite dev / SPA hosts), which isn't JSON.
function serve(overrides = {}, { spaFallback = false } = {}) {
  const files = { 'geo/countries.json': countries, 'geo/seas.json': seas, 'geo/towns/index.json': Object.keys(tiles), ...overrides };
  fetchMock = vi.fn(async (url) => {
    const tile = TILE_URL.exec(url);
    const key = Object.keys(files).find((k) => url.endsWith(k));
    const body = tile ? tiles[tile[1]] : key ? files[key] : undefined;
    if (body === undefined && spaFallback) {
      return { ok: true, status: 200, json: async () => JSON.parse('<!doctype html>') };
    }
    if (body === undefined || body === 500) return { ok: false, status: body === 500 ? 500 : 404, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => body };
  });
  vi.stubGlobal('fetch', fetchMock);
}
const tileRequests = () => fetchMock.mock.calls.map(([u]) => u).filter((u) => TILE_URL.test(u));

beforeEach(() => {
  clearCache();
  serve();
});
afterEach(() => vi.unstubAllGlobals());

test('a town within 15 km gives its name and country', async () => {
  const p = await fetchPlace({ lat: 69.7, lng: 18.9 });
  expect(p).toMatchObject({ name: 'Tromsø', countryCode: 'NO', country: 'Norway', ocean: null });
  expect(placeLabel(p)).toBe('Tromsø');
});

test('inland far from towns: country from the polygon, name from Intl', async () => {
  const p = await fetchPlace({ lat: 62, lng: 12 });
  expect(p).toMatchObject({ name: null, countryCode: 'NO', country: 'Norway', ocean: null });
  expect(placeLabel(p)).toBe('Norway');
});

test('a town more than 15 km away is ignored', async () => {
  const p = await fetchPlace({ lat: 69.65, lng: 19.5 });
  expect(p.name).toBeNull();
  expect(p.countryCode).toBe('NO');
});

test('a tile missing from the manifest is never fetched and means no towns', async () => {
  const p = await fetchPlace({ lat: 62, lng: 12 });
  expect(p.countryCode).toBe('NO');
  expect(tileRequests()).toEqual([]);
});

test('an SPA host answering unknown URLs with HTML still resolves a sea point', async () => {
  serve({}, { spaFallback: true });
  const p = await fetchPlace({ lat: 25, lng: -35 });
  expect(placeLabel(p)).toBe('the Test Sea');
});

test('a listed tile that is not JSON rejects (broken deploy)', async () => {
  serve({ 'geo/towns/index.json': ['60_10'] }, { spaFallback: true });
  await expect(fetchPlace({ lat: 62, lng: 12 })).rejects.toThrow();
});

test('in a sea polygon: ocean set, no country', async () => {
  const p = await fetchPlace({ lat: 25, lng: -35 });
  expect(p).toMatchObject({ name: null, countryCode: null, country: null, ocean: 'Test Sea' });
  expect(placeLabel(p)).toBe('the Test Sea');
});

test('nowhere at all is open water', async () => {
  const p = await fetchPlace({ lat: 0, lng: 0 });
  expect(p).toMatchObject({ name: null, countryCode: null, ocean: null });
  expect(placeLabel(p)).toBe('open water');
});

test('Antarctica gives AQ / Antarctica', async () => {
  const p = await fetchPlace({ lat: -80, lng: 0 });
  expect(p).toMatchObject({ countryCode: 'AQ', country: 'Antarctica' });
  expect(placeLabel(p)).toBe('Antarctica');
});

test('a town just across a tile edge is found via the neighbouring tile', async () => {
  const p = await fetchPlace({ lat: 64.98, lng: 15 });
  expect(p.name).toBe('Edge');
});

test('neighbouring tiles wrap across the antimeridian', async () => {
  const p = await fetchPlace({ lat: -17.8, lng: -179.98 });
  expect(p).toMatchObject({ name: 'Dateline', countryCode: 'FJ', country: 'Fiji' });
});

test('only the own tile is loaded when far from tile edges', async () => {
  await fetchPlace({ lat: 67.5, lng: 17.5 });
  expect(tileRequests()).toEqual([expect.stringMatching(/towns\/65_15\.json$/)]);
});

test('a failed data file rejects', async () => {
  serve({ 'geo/countries.json': 500 });
  await expect(fetchPlace({ lat: 62, lng: 12 })).rejects.toThrow();
});

test('placeLabel falls back name → ocean → country → open water', () => {
  const none = { name: null, region: null, country: null, countryCode: null, ocean: null };
  expect(placeLabel({ ...none, name: 'X', country: 'Y' })).toBe('X');
  expect(placeLabel({ ...none, ocean: 'Arctic Ocean' })).toBe('the Arctic Ocean');
  expect(placeLabel({ ...none, country: 'Chad' })).toBe('Chad');
  expect(placeLabel(none)).toBe('open water');
});
