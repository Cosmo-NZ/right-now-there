/** @typedef {{lat:number,lng:number}} Spot */

const R_KM = 6371;
const rad = (d) => (d * Math.PI) / 180;

/**
 * @param {Spot} a
 * @param {Spot} b
 * @returns {number} great-circle distance in km
 */
export function haversineKm(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * @param {Spot} spot
 * @param {number[][]} places [lat, lng] pairs
 * @returns {number} km to the nearest place, Infinity if none
 */
export function nearestPlaceKm(spot, places) {
  let best = Infinity;
  for (const [lat, lng] of places) {
    const d = haversineKm(spot, { lat, lng });
    if (d < best) best = d;
  }
  return best;
}
