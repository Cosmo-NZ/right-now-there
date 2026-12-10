// Point-in-polygon on lng/lat rings, plus the compact ring encoding used by public/geo/*.json.
// A shape's rings are all treated alike with the even-odd rule, so holes and multipolygon parts
// need no special handling. Polygons that cross the antimeridian must be split into parts at ±180.

/**
 * [[lng,lat],…] → [x0,y0,dx1,dy1,…] in integer hundredths of a degree (repeated points dropped).
 * @param {number[][]} ring
 * @returns {number[]}
 */
export function encodeRing(ring) {
  const out = [];
  let px = 0;
  let py = 0;
  for (const [lng, lat] of ring) {
    const x = Math.round(lng * 100);
    const y = Math.round(lat * 100);
    if (out.length && x === px && y === py) continue;
    out.push(x - px, y - py);
    px = x;
    py = y;
  }
  return out;
}

/** @param {number[]} enc @returns {number[]} flat [lng,lat,…] in degrees */
export function decodeRing(enc) {
  const out = new Array(enc.length);
  let x = 0;
  let y = 0;
  for (let i = 0; i < enc.length; i += 2) {
    x += enc[i];
    y += enc[i + 1];
    out[i] = x / 100;
    out[i + 1] = y / 100;
  }
  return out;
}

/**
 * Even-odd test over all rings (closing edge implied).
 * @param {number} x lng @param {number} y lat @param {number[][]} rings flat [lng,lat,…] rings
 */
export function pointInRings(x, y, rings) {
  let inside = false;
  for (const r of rings) {
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      const xi = r[i], yi = r[i + 1], xj = r[j], yj = r[j + 1];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

/** @typedef {{label:string, rings:number[][], bbox:number[]}} Shape */

/** @param {[string, number[][]][]} entries [label, encoded rings] @returns {Shape[]} */
export function prepareShapes(entries) {
  return entries.map(([label, encRings]) => {
    const rings = encRings.map(decodeRing);
    const bbox = [Infinity, Infinity, -Infinity, -Infinity];
    for (const r of rings) {
      for (let i = 0; i < r.length; i += 2) {
        bbox[0] = Math.min(bbox[0], r[i]);
        bbox[1] = Math.min(bbox[1], r[i + 1]);
        bbox[2] = Math.max(bbox[2], r[i]);
        bbox[3] = Math.max(bbox[3], r[i + 1]);
      }
    }
    return { label, rings, bbox };
  });
}

/** Label of the first shape containing the point, or null. @param {Shape[]} shapes */
export function findContaining(shapes, x, y) {
  for (const { label, rings, bbox } of shapes) {
    if (x < bbox[0] || x > bbox[2] || y < bbox[1] || y > bbox[3]) continue;
    if (pointInRings(x, y, rings)) return label;
  }
  return null;
}
