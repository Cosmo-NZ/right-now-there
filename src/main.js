import './style.css';
import { createGlobe } from './globe.js';
import { parseHash, formatHash } from './hash.js';
import { defaultUnit } from './units.js';
import { fetchWeather } from './api/weather.js';
import { fetchPlace } from './api/place.js';
import { fetchLandmarks } from './api/landmarks.js';
import { fetchHolidays } from './api/holidays.js';
import { renderFeel, renderFacts, renderNearby, renderHolidays, initSheet, highlightNearby, formatDistance } from './panel.js';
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

// A pick acts on the exact point, then records it in the address bar. The link keeps
// 2 decimals (~1 km), so when zoomed in, many clicks round to the current hash and
// would never fire hashchange if the hash drove the update.
// Hovering a place (its map dot or its list entry) highlights both.
function highlightPlace(index) {
  globe.highlightLandmark(index);
  highlightNearby($('nearby'), index);
}
const globe = createGlobe($('globe'), (spot) => goTo(spot), (i) => highlightPlace(i));

initSheet(panel);

const controller = createSpotController({
  fetchWeather,
  fetchPlace,
  fetchLandmarks,
  fetchHolidays,
  render: {
    feel: (line, phase) => renderFeel($('feel'), line, phase),
    facts: (weather, sun, u, now) => renderFacts(facts, weather, sun, u, now),
    nearby: (landmarks) => {
      renderNearby($('nearby'), landmarks);
      const list = Array.isArray(landmarks) ? landmarks : [];
      globe.setLandmarks(list.map((lm) => ({ ...lm, label: `${lm.title} · ${formatDistance(lm.distanceM)}` })));
    },
    holidays: (h, countryName) => renderHolidays($('holidays'), h, countryName),
  },
  get places() { return places; },
  unit: () => unit,
  now: () => new Date(),
});

// On phones the panel is a bottom sheet over the map; on desktop it sits beside it.
const sheetHeight = () => (matchMedia('(max-width: 720px)').matches ? panel.offsetHeight : 0);
panel.addEventListener('transitionend', (e) => {
  if (e.target === panel && e.propertyName === 'height') globe.setBottomPadding(sheetHeight());
});
panel.querySelector('.sheet-handle')?.addEventListener('click', () => {
  // With reduced motion the height snaps and no transitionend fires.
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) globe.setBottomPadding(sheetHeight());
});

function show(spot) {
  currentSpot = spot;
  globe.flyTo(spot, sheetHeight());
  controller.show(spot).catch((err) => console.error(err));
}

function goTo(spot) {
  show(spot);
  const hash = formatHash(spot);
  if (location.hash !== hash) history.pushState(null, '', hash);
}

// Address bar changed by the visitor (typed, pasted link, back/forward).
function sync() {
  const spot = parseHash(location.hash);
  if (!spot) return;
  if (currentSpot && formatHash(currentSpot) === location.hash) return; // already showing it
  show(spot);
}

function surprise() {
  goTo(pickSurpriseSpot(places));
}

facts.addEventListener('click', (e) => {
  if (!e.target.closest('[data-unit-toggle]')) return;
  unit = unit === 'C' ? 'F' : 'C';
  try { localStorage.setItem('rnt-unit', unit); } catch { /* ignore */ }
  controller.rerender();
});

// Hovering or focusing a Nearby place highlights its dot on the map.
const nearbyIndex = (e) => {
  const li = e.target.closest?.('li[data-index]');
  return li ? Number(li.dataset.index) : null;
};
for (const type of ['mouseover', 'focusin']) $('nearby').addEventListener(type, (e) => highlightPlace(nearbyIndex(e)));
for (const type of ['mouseleave', 'focusout']) $('nearby').addEventListener(type, () => highlightPlace(null));

$('surprise').addEventListener('click', surprise);
window.addEventListener('hashchange', sync);
window.addEventListener('popstate', sync);

(async () => {
  try {
    places = await loadPlaces();
  } catch {
    places = [];
  }
  if (parseHash(location.hash)) sync();
  else surprise();
})();
