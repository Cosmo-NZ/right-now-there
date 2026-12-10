import { getTimes } from 'suncalc';
import { sunPhase, nextSunrise } from './sun.js';
import { nearestPlaceKm } from './geo.js';
import { feelLine } from './feel.js';
import { placeLabel } from './api/place.js';

/** @typedef {import('./hash.js').Spot} Spot */

const settle = (p) => p.then((value) => ({ value }), (error) => ({ error: error instanceof Error ? error : new Error(String(error)) }));
/** Coordinates like "69.65°N, 18.96°E", used when the place lookup failed. */
function coordLabel({ lat, lng }) {
  return `${Math.abs(lat).toFixed(2)}°${lat < 0 ? 'S' : 'N'}, ${Math.abs(lng).toFixed(2)}°${lng < 0 ? 'W' : 'E'}`;
}
const validDate = (d) => (d instanceof Date && !isNaN(d) ? d : null);

function localDate(now, timeZone) {
  const fmt = (tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  try {
    return fmt(timeZone || 'UTC');
  } catch {
    return fmt('UTC');
  }
}

/**
 * Fetches everything for a spot and renders each panel section as its data settles.
 * Each show() takes a token; renders from superseded calls are dropped.
 */
export function createSpotController(deps) {
  const { fetchWeather, fetchPlace, fetchLandmarks, fetchHolidays, render, unit, now } = deps;
  let token = 0;
  let settled = null; // draws feel + facts from the last results; set once they arrive

  async function show(spot) {
    const mine = ++token;
    settled = null;
    const current = () => mine === token;
    const when = now();

    // Sun data is computed locally, so it is available even while the network sections load.
    const phase = sunPhase(when, spot.lat, spot.lng);
    const times = getTimes(when, spot.lat, spot.lng);
    let sunrise = validDate(times.sunrise);
    const sunset = validDate(times.sunset);
    const upcoming = nextSunrise(when, spot.lat, spot.lng);
    if (!sunrise && phase === 'polar-night') sunrise = upcoming;
    const sun = { sunrise, sunset };

    render.feel(null, null);
    render.facts(null, sun, unit(), when);
    render.nearby(null);
    render.holidays(null, null);

    const weatherP = settle(fetchWeather(spot));
    const placeP = settle(fetchPlace(spot));
    const landmarksP = settle(fetchLandmarks(spot));

    const nearbyDone = landmarksP.then((r) => {
      if (current()) render.nearby(r.error ?? r.value);
    });

    const mainDone = Promise.all([weatherP, placeP]).then(([w, p]) => {
      if (!current()) return;
      const weather = w.error ? null : w.value;
      const place = p.error ? null : p.value;
      // Water = place lookup succeeded and found no country. A failed lookup is not assumed to be water.
      const isWater = !!place && !place.countryCode;
      // A failed lookup says nothing about the terrain, so fall back to coordinates rather than "open water".
      const label = place ? placeLabel(place) : coordLabel(spot);
      const km = nearestPlaceKm(spot, deps.places);
      // One roll per spot, so a unit change keeps the same wording.
      const roll = Math.random();
      const draw = () => {
        const line = feelLine({
          phase, placeLabel: label, isWater, weather, unit: unit(),
          nearestTownKm: Number.isFinite(km) ? km : null, nextSunrise: upcoming, now: when,
        }, () => roll);
        render.feel(line, phase);
        render.facts(w.error ?? w.value, sun, unit(), when);
      };
      settled = { token: mine, draw };
      draw();
    });

    const holidaysDone = Promise.all([weatherP, placeP]).then(async ([w, p]) => {
      if (!current()) return;
      const place = p.error ? null : p.value;
      const date = localDate(when, w.error ? 'UTC' : w.value.timezone);
      let result;
      if (p.error) {
        // Without a place we don't know the country; don't pretend it's ocean.
        const err = new Error('place lookup failed');
        err.kind = 'place';
        if (current()) render.holidays(err, null);
        return;
      }
      try {
        result = await fetchHolidays(place?.countryCode ?? null, date);
      } catch (e) {
        result = e instanceof Error ? e : new Error(String(e));
      }
      if (current()) render.holidays(result, place?.country ?? null);
    });

    await Promise.all([nearbyDone, mainDone, holidaysDone]);
  }

  /** Re-draws feel + facts from the last results (e.g. after a unit change). No fetching. */
  function rerender() {
    if (settled && settled.token === token) settled.draw();
  }

  return { show, rerender };
}
