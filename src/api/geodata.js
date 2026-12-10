// Loads the bundled offline place data from public/geo/ (built by scripts/build-geo.mjs).
import { getJson } from './http.js';
import { prepareShapes } from '../polygon.js';

/** @typedef {[number, number, string, string]} Town [lat, lng, name, countryCode] */

const url = (path) => `${import.meta.env.BASE_URL}geo/${path}`;
const prepared = new WeakMap();

async function loadShapes(path, opts) {
  const raw = await getJson(url(path), opts);
  if (!prepared.has(raw)) prepared.set(raw, prepareShapes(raw));
  return prepared.get(raw);
}

/** Country shapes labelled with ISO 3166-1 alpha-2 codes. */
export const loadCountries = (opts) => loadShapes('countries.json', opts);
/** Marine shapes labelled with sea/ocean names, most specific first. */
export const loadSeas = (opts) => loadShapes('seas.json', opts);

/**
 * Keys of the town tiles that exist. Only listed tiles are requested: a missing file can't be
 * told apart from an SPA host's HTML fallback, so the client never relies on a 404.
 * @returns {Promise<Set<string>>}
 */
export async function loadTownIndex(opts) {
  const raw = await getJson(url('towns/index.json'), opts);
  if (!prepared.has(raw)) prepared.set(raw, new Set(raw));
  return prepared.get(raw);
}

/** Towns in one listed tile; any failure (including a non-JSON reply) rejects. @returns {Promise<Town[]>} */
export async function loadTownTile(key, opts) {
  return (await getJson(url(`towns/${key}.json`), opts)) ?? [];
}
