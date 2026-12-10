import { haversineKm } from '../geo.js';
import { wrapLng } from '../hash.js';
import { findContaining } from '../polygon.js';
import { loadCountries, loadSeas, loadTownIndex, loadTownTile } from './geodata.js';

/** @typedef {import('../hash.js').Spot} Spot */
/** @typedef {{name:string|null, region:string|null, country:string|null, countryCode:string|null, ocean:string|null}} Place */

/** A town within this distance names the spot. */
const TOWN_KM = 15;
/** Town tiles are TILE° × TILE°, named by their south-west corner ("65_15"). */
const TILE = 5;
const KM_PER_DEG = 111.19;

/**
 * Keys of the tile holding the spot plus any neighbour within TOWN_KM, wrapping at the antimeridian.
 * Only direct neighbours are considered (enough everywhere below ~88° latitude; no towns lie beyond).
 */
export function townTiles(lat, lng) {
  const dLat = TOWN_KM / KM_PER_DEG;
  const dLng = Math.min(TILE, TOWN_KM / (KM_PER_DEG * Math.max(Math.cos((lat * Math.PI) / 180), 1e-6)));
  const row = Math.floor(lat / TILE);
  const col = Math.floor(lng / TILE);
  const rows = [row];
  if (lat - dLat < row * TILE && row > -90 / TILE) rows.push(row - 1);
  if (lat + dLat >= (row + 1) * TILE && row + 1 < 90 / TILE) rows.push(row + 1);
  const cols = [col];
  if (lng - dLng < col * TILE) cols.push(col - 1);
  if (lng + dLng >= (col + 1) * TILE) cols.push(col + 1);
  const n = 360 / TILE;
  const wrap = (c) => ((((c + n / 2) % n) + n) % n) - n / 2;
  return rows.flatMap((r) => cols.map((c) => `${r * TILE}_${wrap(c) * TILE}`));
}

const displayNames = new Intl.DisplayNames(['en'], { type: 'region' });
function countryName(code) {
  try {
    const name = displayNames.of(code);
    return name && name !== code ? name : null;
  } catch {
    return null;
  }
}

/** Offline reverse geocoding from the bundled GeoNames towns and Natural Earth shapes. Rejects if the data can't load. @param {Spot} spot @param {{signal?:AbortSignal}} [opts] @returns {Promise<Place>} */
export async function fetchPlace({ lat, lng }, opts = {}) {
  let x = wrapLng(lng);
  if (x >= 180) x -= 360;
  const [index, countries] = await Promise.all([loadTownIndex(opts), loadCountries(opts)]);
  const tiles = await Promise.all(townTiles(lat, x).filter((k) => index.has(k)).map((k) => loadTownTile(k, opts)));

  let town = null;
  let best = TOWN_KM;
  for (const t of tiles.flat()) {
    const d = haversineKm({ lat, lng: x }, { lat: t[0], lng: t[1] });
    if (d <= best) {
      best = d;
      town = t;
    }
  }

  const countryCode = town ? town[3] : findContaining(countries, x, lat);
  const ocean = countryCode ? null : findContaining(await loadSeas(opts), x, lat);
  return {
    name: town ? town[2] : null,
    region: null,
    country: countryCode ? countryName(countryCode) : null,
    countryCode,
    ocean,
  };
}

/** Never empty; reads naturally after "in". @param {Place} place */
export function placeLabel(place) {
  if (place.name) return place.name;
  if (place.ocean) return `the ${place.ocean}`;
  if (place.country) return place.country;
  return 'open water';
}
