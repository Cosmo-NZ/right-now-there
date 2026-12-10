import { test, expect } from 'vitest';
import { haversineKm, nearestPlaceKm } from '../src/geo.js';

test('London–Paris ≈ 344 km', () => expect(haversineKm({lat:51.507,lng:-0.128},{lat:48.857,lng:2.352})).toBeCloseTo(344, -1));
test('nearest place picks the closest', () => expect(nearestPlaceKm({lat:51.507,lng:-0.128}, [[48.857,2.352],[51.5,-0.1]])).toBeLessThan(5));
test('nearest place with none is Infinity', () => expect(nearestPlaceKm({lat:0,lng:0}, [])).toBe(Infinity));
