import { getPosition, getTimes } from 'suncalc';

/** @typedef {'night'|'dawn'|'sunrise'|'morning'|'midday'|'afternoon'|'golden-hour'|'sunset'|'dusk'|'polar-night'|'midnight-sun'} SunPhase */

const DEG = 180 / Math.PI;
const HORIZON = -0.833;
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

function altitudeDeg(date, lat, lng) {
  return getPosition(date, lat, lng).altitude * DEG;
}

/** Highest and lowest sun altitude over the 24 hours around `date`. */
function altitudeRange(date, lat, lng) {
  let min = Infinity;
  let max = -Infinity;
  for (let i = -24; i <= 24; i++) {
    const alt = altitudeDeg(new Date(date.getTime() + i * 0.5 * HOUR), lat, lng);
    if (alt < min) min = alt;
    if (alt > max) max = alt;
  }
  return { min, max };
}

/** Solar noon closest to `date`. */
function nearestSolarNoon(date, lat, lng) {
  let best = null;
  for (const d of [-1, 0, 1]) {
    const noon = getTimes(new Date(date.getTime() + d * DAY), lat, lng).solarNoon;
    if (!best || Math.abs(noon - date) < Math.abs(best - date)) best = noon;
  }
  return best;
}

/**
 * @param {Date} date
 * @param {number} lat
 * @param {number} lng
 * @returns {SunPhase}
 */
export function sunPhase(date, lat, lng) {
  const { min, max } = altitudeRange(date, lat, lng);
  if (max < HORIZON) return 'polar-night';
  if (min > HORIZON) return 'midnight-sun';

  const pos = getPosition(date, lat, lng);
  const alt = pos.altitude * DEG;
  const isMorning = pos.azimuth < 0; // azimuth is measured from south; negative is east

  if (alt < -6) return 'night';
  if (alt < HORIZON) return isMorning ? 'dawn' : 'dusk';
  if (alt < 2) return isMorning ? 'sunrise' : 'sunset';
  if (alt < 10) return isMorning ? 'morning' : 'golden-hour';
  if (Math.abs(date - nearestSolarNoon(date, lat, lng)) < HOUR) return 'midday';
  return isMorning ? 'morning' : 'afternoon';
}

/**
 * The next sunrise after `date`, scanning up to 190 days ahead.
 * @param {Date} date
 * @param {number} lat
 * @param {number} lng
 * @returns {Date|null}
 */
export function nextSunrise(date, lat, lng) {
  for (let i = 0; i <= 190; i++) {
    const t = getTimes(new Date(date.getTime() + i * DAY), lat, lng).sunrise;
    if (t instanceof Date && !isNaN(t) && t > date) return t;
  }
  return null;
}
