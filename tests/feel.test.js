import { test, expect } from 'vitest';
import { feelLine, weatherPhrase } from '../src/feel.js';

test('town line', () => expect(feelLine({phase:'golden-hour', placeLabel:'Marrakesh', isWater:false, weather:{tempC:24,weatherCode:0,windKph:5}, unit:'C', nearestTownKm:0, nextSunrise:null, now:new Date()}, () => 0)).toMatch(/^Golden hour in Marrakesh\. .*24°C/));
test('open water line', () => expect(feelLine({phase:'night', placeLabel:'the South Pacific', isWater:true, weather:{tempC:18,weatherCode:2,windKph:30}, unit:'C', nearestTownKm:912, nextSunrise:null, now:new Date()}, () => 0)).toMatch(/South Pacific.*910 km/));
test('polar night mentions the return of the sun', () => expect(feelLine({phase:'polar-night', placeLabel:'Longyearbyen', isWater:false, weather:null, unit:'C', nearestTownKm:0, nextSunrise:new Date('2027-02-16'), now:new Date('2026-12-21')}, () => 0)).toMatch(/February/));
test('no weather still gives a line', () => expect(feelLine({phase:'dawn', placeLabel:'Somewhere', isWater:false, weather:null, unit:'C', nearestTownKm:null, nextSunrise:null, now:new Date()}, () => 0)).toMatch(/^Dawn/));
test('midnight sun says it will not set', () => expect(feelLine({phase:'midnight-sun', placeLabel:'Tromsø', isWater:false, weather:null, unit:'C', nearestTownKm:0, nextSunrise:null, now:new Date()}, () => 0)).toMatch(/won't set/));
test('every phase has 3+ variants', () => {
  const phases = ['night','dawn','sunrise','morning','midday','afternoon','golden-hour','sunset','dusk','polar-night','midnight-sun'];
  for (const phase of phases) {
    const lines = new Set([0, 0.4, 0.99].map(r => feelLine({phase, placeLabel:'X', isWater:false, weather:null, unit:'C', nearestTownKm:0, nextSunrise:new Date('2027-02-16'), now:new Date('2026-12-21')}, () => r)));
    expect(lines.size, phase).toBeGreaterThanOrEqual(3);
  }
});
test('every WMO code has a phrase', () => [0,1,2,3,45,48,51,53,55,56,57,61,63,65,66,67,71,73,75,77,80,81,82,85,86,95,96,99].forEach(c => { expect(weatherPhrase(c)).not.toBe(''); expect(weatherPhrase(c)).not.toBe('unsettled weather'); }));
test('infinite nearest town distance is left out', () => {
  const line = feelLine({phase:'night', placeLabel:'the South Pacific', isWater:true, weather:null, unit:'C', nearestTownKm:Infinity, nextSunrise:null, now:new Date()}, () => 0);
  expect(line).not.toMatch(/Infinity|nearest town/);
});
