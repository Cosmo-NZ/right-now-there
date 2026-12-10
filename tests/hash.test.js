import { test, expect } from 'vitest';
import { parseHash, formatHash, wrapLng } from '../src/hash.js';

test('parses', () => expect(parseHash('#69.65,18.96')).toEqual({lat:69.65,lng:18.96}));
test('rejects junk', () => { expect(parseHash('#abc')).toBeNull(); expect(parseHash('#95,0')).toBeNull(); expect(parseHash('')).toBeNull(); });
test('formats to 2dp', () => expect(formatHash({lat:69.6512,lng:-18.9})).toBe('#69.65,-18.90'));
test('wraps longitude', () => { expect(wrapLng(190)).toBe(-170); expect(wrapLng(-540)).toBe(180); expect(wrapLng(45)).toBe(45); });
