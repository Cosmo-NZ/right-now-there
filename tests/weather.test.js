import { test, expect, vi, beforeEach, afterEach } from 'vitest';
import { fetchWeather } from '../src/api/weather.js';
import { clearCache } from '../src/api/http.js';
import fixture from './fixtures/weather-tromso.json';

beforeEach(() => clearCache());
afterEach(() => vi.unstubAllGlobals());

test('weather maps fields', async () => {
  const f = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ timezone: 'Europe/Oslo', utc_offset_seconds: 3600, current: { temperature_2m: -8.2, weather_code: 71, wind_speed_10m: 12 } }) }));
  vi.stubGlobal('fetch', f);
  expect(await fetchWeather({ lat: 69.65, lng: 18.96 })).toEqual({ tempC: -8.2, weatherCode: 71, windKph: 12, timezone: 'Europe/Oslo', utcOffsetSeconds: 3600 });
  expect(f.mock.calls[0][0]).toContain('timezone=auto');
  expect(f.mock.calls[0][0]).toContain('current=temperature_2m,weather_code,wind_speed_10m');
});
test('maps a real Open-Meteo reply', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => fixture })));
  expect(await fetchWeather({ lat: 69.65, lng: 18.96 })).toEqual({ tempC: -1.4, weatherCode: 3, windKph: 15.5, timezone: 'Europe/Oslo', utcOffsetSeconds: 3600 });
});
