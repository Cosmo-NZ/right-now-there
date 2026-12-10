import { wrapLng } from './hash.js';

/** @typedef {import('./hash.js').Spot} Spot */

const JITTER = 0.02;

/**
 * Usually a town (jittered slightly), 1 time in 8 a uniform point on the sphere.
 * @param {number[][]} places [[lat,lng],…]
 * @param {() => number} rng
 * @returns {Spot}
 */
export function pickSurpriseSpot(places, rng = Math.random) {
  if (!places.length || rng() < 1 / 8) {
    const lat = (Math.asin(2 * rng() - 1) * 180) / Math.PI;
    return { lat, lng: 360 * rng() - 180 };
  }
  const [lat, lng] = places[Math.floor(rng() * places.length)];
  const jitter = () => (rng() * 2 - 1) * JITTER;
  return {
    lat: Math.max(-90, Math.min(90, lat + jitter())),
    lng: wrapLng(lng + jitter()),
  };
}

let placesPromise;

/** Fetches the bundled towns once. @returns {Promise<number[][]>} */
export function loadPlaces() {
  placesPromise ??= fetch(`${import.meta.env.BASE_URL}places.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`places.json: ${r.status}`);
      return r.json();
    })
    .catch((e) => {
      placesPromise = undefined;
      throw e;
    });
  return placesPromise;
}
