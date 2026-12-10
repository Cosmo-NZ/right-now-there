import { getJson } from './http.js';

/** @typedef {import('../hash.js').Spot} Spot */
/** @typedef {{name:string|null, region:string|null, country:string|null, countryCode:string|null, ocean:string|null}} Place */

const WATER = /ocean|sea|gulf|bay/i;
const orNull = (s) => (typeof s === 'string' && s.trim() !== '' ? s : null);

/** @param {Spot} spot @param {{signal?:AbortSignal}} [opts] @returns {Promise<Place>} */
export async function fetchPlace({ lat, lng }, opts = {}) {
  const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`;
  const j = (await getJson(url, opts)) || {};
  const countryCode = orNull(j.countryCode);
  let ocean = null;
  if (!countryCode) {
    const info = j.localityInfo?.informative ?? [];
    const hit = info.find((i) => WATER.test(i.description ?? ''));
    ocean = orNull(hit?.name);
  }
  // Over open water, a region-like "locality" (e.g. Polynesia) is less useful than the ocean's name.
  const name = ocean ? null : orNull(j.city) ?? orNull(j.locality);
  return { name, region: orNull(j.principalSubdivision), country: orNull(j.countryName), countryCode, ocean };
}

/** Never empty; reads naturally after "in". @param {Place} place */
export function placeLabel(place) {
  if (place.name) return place.name;
  if (place.ocean) return `the ${place.ocean}`;
  if (place.country) return place.country;
  return 'open water';
}
