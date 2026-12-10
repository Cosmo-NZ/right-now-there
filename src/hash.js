/** @typedef {{lat:number,lng:number}} Spot */

const NUM = /^-?\d+(\.\d+)?$/;

/** Wrap a longitude into (-180, 180]. */
export function wrapLng(lng) {
  return 180 - ((((180 - lng) % 360) + 360) % 360);
}

/** @returns {Spot|null} */
export function parseHash(hash) {
  const m = String(hash || '').replace(/^#/, '').split(',');
  if (m.length !== 2 || !m.every((s) => NUM.test(s.trim()))) return null;
  const lat = Number(m[0]);
  const lng = Number(m[1]);
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

/** @param {Spot} spot */
export function formatHash({ lat, lng }) {
  return `#${lat.toFixed(2)},${lng.toFixed(2)}`;
}
