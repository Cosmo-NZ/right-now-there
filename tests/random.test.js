import { test, expect, vi, afterEach } from 'vitest';
import { pickSurpriseSpot, loadPlaces } from '../src/random.js';

const seq = (...vals) => { let i = 0; return () => vals[Math.min(i++, vals.length - 1)]; };
const towns = [[40, 100], [-30, -60]];

afterEach(() => vi.unstubAllGlobals());

test('sometimes truly random', () => {
  const s = pickSurpriseSpot(towns, seq(0.05, 0.5, 0.5));
  expect(s.lat).toBeCloseTo(0, 5);
  expect(s.lng).toBeCloseTo(0, 5);
  for (const [la, ln] of towns) expect(Math.abs(s.lat - la) + Math.abs(s.lng - ln)).toBeGreaterThan(1);
});

test('usually a town', () => {
  const s = pickSurpriseSpot(towns, seq(0.9, 0));
  expect(Math.abs(s.lat - towns[0][0])).toBeLessThanOrEqual(0.03);
  expect(Math.abs(s.lng - towns[0][1])).toBeLessThanOrEqual(0.03);
});

test('town jitter stays in valid ranges at the edges', () => {
  for (const r of [0, 0.999999]) {
    const s = pickSurpriseSpot([[90, 180]], seq(0.9, 0, r, r));
    expect(s.lat).toBeLessThanOrEqual(90);
    expect(s.lng).toBeGreaterThan(-180);
    expect(s.lng).toBeLessThanOrEqual(180);
  }
});

test('uniform point is valid', () => {
  for (let i = 0; i < 1000; i++) {
    const { lat, lng } = pickSurpriseSpot(towns, Math.random);
    expect(lat).toBeGreaterThanOrEqual(-90);
    expect(lat).toBeLessThanOrEqual(90);
    expect(lng).toBeGreaterThanOrEqual(-180);
    expect(lng).toBeLessThanOrEqual(180);
  }
});

test('loadPlaces fetches once from BASE_URL', async () => {
  const f = vi.fn(async () => ({ ok: true, json: async () => towns }));
  vi.stubGlobal('fetch', f);
  const [a, b] = await Promise.all([loadPlaces(), loadPlaces()]);
  expect(a).toEqual(towns);
  expect(b).toBe(a);
  expect(f).toHaveBeenCalledTimes(1);
  expect(f).toHaveBeenCalledWith(`${import.meta.env.BASE_URL}places.json`);
});
