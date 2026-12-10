import { formatTemp } from './units.js';

/** @typedef {import('./sun.js').SunPhase} SunPhase */
/**
 * @typedef {object} FeelContext
 * @property {SunPhase} phase
 * @property {string} placeLabel
 * @property {boolean} isWater
 * @property {{tempC:number, weatherCode:number}|null} weather
 * @property {'C'|'F'} unit
 * @property {number|null} nearestTownKm
 * @property {Date|null} nextSunrise
 * @property {Date} now
 */

const PHRASES = {
  0: 'clear skies', 1: 'mostly clear skies', 2: 'patchy cloud', 3: 'overcast skies',
  45: 'fog', 48: 'freezing fog',
  51: 'light drizzle', 53: 'drizzle', 55: 'heavy drizzle', 56: 'light freezing drizzle', 57: 'freezing drizzle',
  61: 'light rain', 63: 'steady rain', 65: 'heavy rain', 66: 'light freezing rain', 67: 'freezing rain',
  71: 'light snow', 73: 'steady snow', 75: 'heavy snow', 77: 'snow grains',
  80: 'light rain showers', 81: 'rain showers', 82: 'violent rain showers',
  85: 'light snow showers', 86: 'heavy snow showers',
  95: 'thunderstorms', 96: 'thunderstorms with hail', 99: 'thunderstorms with heavy hail',
};

/** @param {number} code WMO weather code */
export function weatherPhrase(code) {
  return PHRASES[code] ?? 'unsettled weather';
}

const TEMPLATES = {
  night: ['Night in {p}.', 'It is the dead of night in {p}.', 'Dark and quiet in {p}.'],
  dawn: ['Dawn in {p}.', 'First light is creeping over {p}.', 'The sky is just starting to pale in {p}.'],
  sunrise: ['Sunrise in {p}.', 'The sun is breaking the horizon in {p}.', 'A new day is lifting over {p}.'],
  morning: ['Morning in {p}.', 'The day is getting going in {p}.', 'A fresh morning in {p}.'],
  midday: ['Midday in {p}.', 'The sun is high over {p}.', 'It is the bright middle of the day in {p}.'],
  afternoon: ['Afternoon in {p}.', 'The long afternoon rolls on in {p}.', 'The day is leaning toward evening in {p}.'],
  'golden-hour': ['Golden hour in {p}.', 'Warm, low light over {p}.', 'The light is turning to gold in {p}.'],
  sunset: ['Sunset in {p}.', 'The sun is slipping below the horizon in {p}.', 'The day is ending in {p}.'],
  dusk: ['Dusk in {p}.', 'The last light is fading over {p}.', 'Twilight is settling over {p}.'],
  'polar-night': ['Polar night in {p}.', 'The sun is nowhere to be seen in {p}.', 'It is dark all day in {p}.'],
  'midnight-sun': ['Midnight sun in {p}.', 'The sun never dips below the horizon in {p}.', 'It is daylight around the clock in {p}.'],
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Month (0-11) of a date in the given IANA zone, falling back to UTC. */
function monthIndex(date, timeZone) {
  try {
    if (timeZone) return Number(new Intl.DateTimeFormat('en-US', { timeZone, month: 'numeric' }).format(date)) - 1;
  } catch { /* unknown zone */ }
  return date.getUTCMonth();
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * @param {FeelContext} ctx
 * @param {() => number} [rng]
 * @returns {string}
 */
export function feelLine(ctx, rng = Math.random) {
  const { phase, placeLabel, isWater, weather, unit, nearestTownKm, nextSunrise } = ctx;
  const options = TEMPLATES[phase] ?? TEMPLATES.morning;
  const idx = Math.min(options.length - 1, Math.floor(rng() * options.length));
  const parts = [options[idx].replace('{p}', () => placeLabel)];

  if (weather) {
    parts.push(`${cap(weatherPhrase(weather.weatherCode))}, ${formatTemp(weather.tempC, unit)}.`);
  }

  if (phase === 'polar-night' && nextSunrise) {
    parts.push(`The sun returns in ${MONTHS[monthIndex(nextSunrise, weather?.timezone)]}.`);
  } else if (phase === 'midnight-sun') {
    parts.push("The sun won't set tonight.");
  }

  if (isWater && Number.isFinite(nearestTownKm) && nearestTownKm > 50) {
    parts.push(`The nearest town is about ${Math.round(nearestTownKm / 10) * 10} km away.`);
  }

  return parts.join(' ');
}
