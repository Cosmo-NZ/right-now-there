import { test, expect } from 'vitest';
import { encodeRing, decodeRing, pointInRings, prepareShapes, findContaining } from '../src/polygon.js';

const square = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
const flat = (ring) => ring.flat();

test('encodeRing stores hundredths as deltas; decodeRing restores degrees', () => {
  const enc = encodeRing([[10, 60], [20.004, 60], [20, 70.016]]);
  expect(enc).toEqual([1000, 6000, 1000, 0, 0, 1002]);
  expect(decodeRing(enc)).toEqual([10, 60, 20, 60, 20, 70.02]);
});

test('point in a simple square', () => {
  const rings = [flat(square(0, 0, 10, 10))];
  expect(pointInRings(5, 5, rings)).toBe(true);
  expect(pointInRings(15, 5, rings)).toBe(false);
  expect(pointInRings(-1, -1, rings)).toBe(false);
});

test('a hole is outside', () => {
  const rings = [flat(square(0, 0, 10, 10)), flat(square(4, 4, 6, 6))];
  expect(pointInRings(5, 5, rings)).toBe(false);
  expect(pointInRings(2, 2, rings)).toBe(true);
});

test('multipolygon: either part counts', () => {
  const rings = [flat(square(0, 0, 1, 1)), flat(square(5, 5, 6, 6))];
  expect(pointInRings(0.5, 0.5, rings)).toBe(true);
  expect(pointInRings(5.5, 5.5, rings)).toBe(true);
  expect(pointInRings(3, 3, rings)).toBe(false);
});

test('concave polygon', () => {
  // A "U": the notch between the arms is outside.
  const u = [[0, 0], [3, 0], [3, 3], [2, 3], [2, 1], [1, 1], [1, 3], [0, 3]];
  expect(pointInRings(1.5, 2, [flat(u)])).toBe(false);
  expect(pointInRings(0.5, 2, [flat(u)])).toBe(true);
});

test('findContaining returns the first matching label, else null', () => {
  const shapes = prepareShapes([
    ['small', [encodeRing(square(2, 2, 3, 3))]],
    ['big', [encodeRing(square(0, 0, 10, 10))]],
  ]);
  expect(findContaining(shapes, 2.5, 2.5)).toBe('small');
  expect(findContaining(shapes, 8, 8)).toBe('big');
  expect(findContaining(shapes, 20, 20)).toBeNull();
});

test('parts split at the antimeridian match on both sides', () => {
  const shapes = prepareShapes([
    ['FJ', [encodeRing(square(177, -19, 180, -16)), encodeRing(square(-180, -19, -178, -16))]],
  ]);
  expect(findContaining(shapes, 179.5, -17)).toBe('FJ');
  expect(findContaining(shapes, -179.5, -17)).toBe('FJ');
  expect(findContaining(shapes, 0, -17)).toBeNull();
});
