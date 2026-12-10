import { test, expect } from 'vitest';
import { defaultUnit, formatTemp } from '../src/units.js';

test('US is F', () => expect(defaultUnit('en-US')).toBe('F'));
test('UK is C', () => expect(defaultUnit('en-GB')).toBe('C'));
test('formats', () => { expect(formatTemp(-8.4,'C')).toBe('−8°C'); expect(formatTemp(0,'F')).toBe('32°F'); });
