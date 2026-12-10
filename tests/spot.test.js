import { describe, it, expect, vi } from 'vitest';
import { createSpotController } from '../src/spot.js';

const place = (name, countryCode = 'NO') => ({ name, region: null, country: 'Land', countryCode, ocean: null });
const weather = (timezone = 'UTC') => ({ tempC: 5, weatherCode: 0, windKph: 3, timezone, utcOffsetSeconds: 0 });

function setup(over = {}) {
  const calls = { feel: [], facts: [], nearby: [], holidays: [] };
  const deps = {
    fetchWeather: vi.fn(async () => weather()),
    fetchPlace: vi.fn(async (s) => place(`P${s.lat}`)),
    fetchLandmarks: vi.fn(async () => []),
    fetchHolidays: vi.fn(async () => ({ today: null, next: null, supported: true })),
    render: {
      feel: (...a) => calls.feel.push(a),
      facts: (...a) => calls.facts.push(a),
      nearby: (...a) => calls.nearby.push(a),
      holidays: (...a) => calls.holidays.push(a),
    },
    places: [[60, 10]],
    unit: () => 'C',
    now: () => new Date('2026-12-10T12:00:00Z'),
    ...over,
  };
  return { deps, calls, ctrl: createSpotController(deps) };
}

describe('createSpotController', () => {
  it('ignores stale responses', async () => {
    let resolveA;
    const fetchWeather = vi.fn((s) =>
      s.lat === 1 ? new Promise((r) => (resolveA = r)) : Promise.resolve(weather()));
    const { ctrl, calls } = setup({ fetchWeather });
    const a = ctrl.show({ lat: 1, lng: 1 });
    await ctrl.show({ lat: 2, lng: 2 });
    const countAfterB = calls.feel.length;
    resolveA(weather());
    await a;
    expect(calls.feel.length).toBe(countAfterB);
    const last = calls.feel.at(-1)[0];
    expect(last).toContain('P2');
    expect(last).not.toContain('P1');
  });

  it('one source failing leaves the others', async () => {
    const { ctrl, calls } = setup({ fetchLandmarks: vi.fn(async () => { throw new Error('x'); }) });
    await ctrl.show({ lat: 60, lng: 10 });
    expect(calls.nearby.at(-1)[0]).toBeInstanceOf(Error);
    expect(calls.feel.at(-1)[0]).toBeTruthy();
    expect(calls.facts.at(-1)[0]).toMatchObject({ tempC: 5 });
    expect(calls.holidays.at(-1)[0]).toMatchObject({ supported: true });
  });

  it('weather failing still gives a feel line', async () => {
    const { ctrl, calls } = setup({ fetchWeather: vi.fn(async () => { throw new Error('x'); }) });
    await ctrl.show({ lat: 60, lng: 10 });
    const line = calls.feel.at(-1)[0];
    expect(typeof line).toBe('string');
    expect(line.length).toBeGreaterThan(0);
    expect(calls.facts.at(-1)[0]).toBeInstanceOf(Error);
  });

  it('holidays get the local date', async () => {
    const { ctrl, deps } = setup({
      fetchWeather: vi.fn(async () => weather('Pacific/Kiritimati')),
      fetchPlace: vi.fn(async () => place('Kiritimati', 'KI')),
    });
    await ctrl.show({ lat: 1.87, lng: -157.4 });
    expect(deps.fetchHolidays).toHaveBeenCalledWith('KI', '2026-12-11');
  });

  it('a failed place lookup is not described as open water and skips holidays', async () => {
    const { ctrl, calls, deps } = setup({ fetchPlace: vi.fn(async () => { throw new Error('down'); }) });
    await ctrl.show({ lat: 69.6543, lng: 18.9567 });
    const line = calls.feel.at(-1)[0];
    expect(line).not.toMatch(/open water/i);
    expect(line).toContain('69.65°N, 18.96°E');
    expect(deps.fetchHolidays).not.toHaveBeenCalled();
    expect(calls.holidays.at(-1)[0]).toBeInstanceOf(Error);
  });

  it('rerender swaps the unit without fetching and keeps the same wording', async () => {
    let unit = 'C';
    const rng = vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const { ctrl, calls, deps } = setup({ unit: () => unit });
    await ctrl.show({ lat: 60, lng: 10 });
    rng.mockReturnValue(0.99); // a fresh pick would now choose a different template
    const before = calls.feel.at(-1)[0];
    const fetches = () => [deps.fetchWeather, deps.fetchPlace, deps.fetchLandmarks, deps.fetchHolidays].map((f) => f.mock.calls.length);
    const counts = fetches();
    const nearbyN = calls.nearby.length;
    unit = 'F';
    ctrl.rerender();
    rng.mockRestore();
    expect(fetches()).toEqual(counts);
    expect(calls.nearby.length).toBe(nearbyN);
    const after = calls.feel.at(-1)[0];
    expect(before).toContain('5°C');
    expect(after).toContain('41°F');
    expect(after.replace('41°F', '5°C')).toBe(before);
    expect(calls.facts.at(-1)[2]).toBe('F');
    expect(calls.facts.at(-1)[0]).toMatchObject({ tempC: 5 });
  });

  it('rerender does nothing before the first results or when superseded', async () => {
    let resolveW;
    const { ctrl, calls } = setup({ fetchWeather: vi.fn(() => new Promise((r) => (resolveW = r))) });
    expect(() => ctrl.rerender()).not.toThrow();
    const p = ctrl.show({ lat: 60, lng: 10 });
    const n = calls.feel.length;
    ctrl.rerender();
    expect(calls.feel.length).toBe(n);
    resolveW(weather());
    await p;
  });
});
