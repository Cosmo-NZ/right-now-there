import { test, expect } from 'vitest';
import { sunPhase, nextSunrise } from '../src/sun.js';

test('midday in Quito', () => expect(sunPhase(new Date('2026-03-20T17:15:00Z'), -0.18, -78.47)).toBe('midday'));
test('night in Sydney', () => expect(sunPhase(new Date('2026-06-21T14:00:00Z'), -33.87, 151.21)).toBe('night'));
test('polar night', () => expect(sunPhase(new Date('2026-12-21T11:00:00Z'), 78.22, 15.65)).toBe('polar-night'));
test('midnight sun', () => expect(sunPhase(new Date('2026-06-21T22:00:00Z'), 78.22, 15.65)).toBe('midnight-sun'));
test('next sunrise in polar night is in February', () => expect(nextSunrise(new Date('2026-12-21T11:00:00Z'), 78.22, 15.65).getUTCMonth()).toBe(1));
