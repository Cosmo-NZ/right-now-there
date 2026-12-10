import { test, expect, vi, beforeEach, afterEach } from 'vitest';
import { fetchPlace, placeLabel } from '../src/api/place.js';
import { clearCache } from '../src/api/http.js';
import town from './fixtures/place-town.json';
import ocean from './fixtures/place-ocean.json';
import antarctica from './fixtures/place-antarctica.json';

const stub = (body) => vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => body })));
const spot = { lat: 0, lng: 0 };
beforeEach(() => clearCache());
afterEach(() => vi.unstubAllGlobals());

test('town point', async () => {
  stub({ city: 'Tromsø', countryName: 'Norway', countryCode: 'NO', principalSubdivision: 'Troms', localityInfo: { informative: [] } });
  const p = await fetchPlace(spot);
  expect(placeLabel(p)).toBe('Tromsø');
  expect(p.countryCode).toBe('NO');
  expect(p.region).toBe('Troms');
});
test('ocean point', async () => {
  stub({ city: '', locality: '', countryName: '', countryCode: '', localityInfo: { informative: [{ description: 'ocean', name: 'South Pacific Ocean' }] } });
  const p = await fetchPlace(spot);
  expect(p.ocean).toBe('South Pacific Ocean');
  expect(p.countryCode).toBeNull();
  expect(placeLabel(p)).toBe('the South Pacific Ocean');
});
test('nothing at all', async () => {
  stub({});
  expect(placeLabel(await fetchPlace(spot))).toBe('open water');
});
test('real town reply', async () => {
  stub(town);
  const p = await fetchPlace(spot);
  expect(p.name).toBe('Tromso');
  expect(p.ocean).toBeNull();
});
test('real ocean reply (locality "Polynesia" is dropped in favour of the ocean)', async () => {
  stub(ocean);
  const p = await fetchPlace(spot);
  expect(p.ocean).toBe('Pacific Ocean');
  expect(p.countryCode).toBeNull();
  expect(p.name).toBeNull();
  expect(placeLabel(p)).toBe('the Pacific Ocean');
});
test('real Antarctica reply gives a sensible label', async () => {
  stub(antarctica);
  const p = await fetchPlace(spot);
  expect(p.countryCode).toBe('AQ');
  expect(p.ocean).toBeNull();
  expect(placeLabel(p)).toBe('New Swabia');
  expect(placeLabel({ ...p, name: null })).toBe('Antarctica');
});
