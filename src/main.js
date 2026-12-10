import './style.css';
import { createGlobe } from './globe.js';
import { parseHash, formatHash } from './hash.js';
import { defaultUnit } from './units.js';
import { fetchWeather } from './api/weather.js';
import { fetchPlace } from './api/place.js';
import { fetchLandmarks } from './api/landmarks.js';
import { fetchHolidays } from './api/holidays.js';
import { renderFeel, renderFacts, renderNearby, renderHolidays, initSheet } from './panel.js';
import { pickSurpriseSpot, loadPlaces } from './random.js';
import { createSpotController } from './spot.js';

const $ = (id) => document.getElementById(id);
const panel = $('panel');
const facts = $('facts');

function readUnit() {
  try {
    const saved = localStorage.getItem('rnt-unit');
    if (saved === 'C' || saved === 'F') return saved;
  } catch { /* storage unavailable */ }
  return defaultUnit(navigator.language);
}

let unit = readUnit();
let places = [];
let currentSpot = null;

const globe = createGlobe($('globe'), (spot) => {
  location.hash = formatHash(spot);
});

initSheet(panel);

const controller = createSpotController({
  fetchWeather,
  fetchPlace,
  fetchLandmarks,
  fetchHolidays,
  render: {
    feel: (line, phase) => renderFeel($('feel'), line, phase),
    facts: (weather, sun, u, now) => renderFacts(facts, weather, sun, u, now),
    nearby: (landmarks) => renderNearby($('nearby'), landmarks),
    holidays: (h, countryName) => renderHolidays($('holidays'), h, countryName),
  },
  get places() { return places; },
  unit: () => unit,
  now: () => new Date(),
});

function sync() {
  const spot = parseHash(location.hash);
  if (!spot) return;
  currentSpot = spot;
  globe.flyTo(spot);
  controller.show(spot).catch((err) => console.error(err));
}

function surprise() {
  location.hash = formatHash(pickSurpriseSpot(places));
}

facts.addEventListener('click', (e) => {
  if (!e.target.closest('[data-unit-toggle]')) return;
  unit = unit === 'C' ? 'F' : 'C';
  try { localStorage.setItem('rnt-unit', unit); } catch { /* ignore */ }
  if (currentSpot) controller.show(currentSpot).catch((err) => console.error(err));
});

$('surprise').addEventListener('click', surprise);
window.addEventListener('hashchange', sync);

(async () => {
  try {
    places = await loadPlaces();
  } catch {
    places = [];
  }
  if (parseHash(location.hash)) sync();
  else surprise(); // sets the hash; hashchange then runs sync
})();
