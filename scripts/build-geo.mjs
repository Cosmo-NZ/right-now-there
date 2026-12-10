// Builds the offline place data in public/geo/ (see README "Regenerating the bundled data"):
//   towns/<lat>_<lng>.json  5° tiles of GeoNames towns, [[lat, lng, name, countryCode], …]
//   towns/index.json        keys of the tiles that exist (the client only requests listed tiles)
//   countries.json          Natural Earth 1:50m admin-0, [[ISO alpha-2, [encoded ring, …]], …]
//   seas.json               Natural Earth 1:50m marine polys, [[name, [encoded ring, …]], …], smallest first
// Inputs: scripts/cities1000.txt and scripts/naturalearth/*.geojson.
// Natural Earth splits shapes at ±180°, so no ring crosses the antimeridian (checked below; an edge
// along a pole, as in the Arctic Ocean and Antarctica, is fine).
import { createReadStream, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { encodeRing } from '../src/polygon.js';
import { haversineKm } from '../src/geo.js';

const TILE = 5;
const DISTRICT_KM = 15;
const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const outDir = here('../public/geo/');
// Historical, abandoned or destroyed places, and neighbourhoods (so a spot in a city gets the city's name).
const SKIP_FEATURES = new Set(['PPLH', 'PPLQ', 'PPLW', 'PPLCH', 'PPLX']);
// Admin-0 features with no ISO code in ISO_A2 or ISO_A2_EH.
const CODE_FALLBACK = { SOL: 'SO', CYN: 'CY', KAS: 'IN' };

// --- towns ---
const all = [];
const byName = new Map();
for await (const line of createInterface({ input: createReadStream(here('./cities1000.txt'), 'utf8'), crlfDelay: Infinity })) {
  const c = line.split('\t');
  const town = { name: c[1], lat: Number(c[4]), lng: Number(c[5]), cc: c[8], pop: Number(c[14]) || 0 };
  if (!town.name || !town.cc || !Number.isFinite(town.lat) || !Number.isFinite(town.lng) || SKIP_FEATURES.has(c[7])) continue;
  all.push(town);
  if (!byName.has(town.name)) byName.set(town.name, []);
  byName.get(town.name).push(town);
}
// A district named after a bigger town nearby ("Paris 04 Hôtel-de-Ville", "Lyon 03") gives way to that town.
const isDistrict = (t) =>
  [...t.name.matchAll(/ /g)].some(({ index }) =>
    (byName.get(t.name.slice(0, index)) ?? []).some((big) => big.pop > t.pop && haversineKm(t, big) < DISTRICT_KM));
const tiles = new Map();
let towns = 0;
for (const t of all) {
  if (isDistrict(t)) continue;
  const key = `${Math.floor(t.lat / TILE) * TILE}_${Math.floor(t.lng / TILE) * TILE}`;
  if (!tiles.has(key)) tiles.set(key, []);
  tiles.get(key).push([Math.round(t.lat * 100) / 100, Math.round(t.lng * 100) / 100, t.name, t.cc]);
  towns++;
}
rmSync(`${outDir}towns`, { recursive: true, force: true });
mkdirSync(`${outDir}towns`, { recursive: true });
let biggest = ['', 0];
let total = 0;
for (const [key, list] of tiles) {
  const json = JSON.stringify(list);
  writeFileSync(`${outDir}towns/${key}.json`, json);
  total += Buffer.byteLength(json);
  if (Buffer.byteLength(json) > biggest[1]) biggest = [key, Buffer.byteLength(json)];
}
const index = JSON.stringify([...tiles.keys()].sort());
writeFileSync(`${outDir}towns/index.json`, index);
console.log(`towns/index.json: ${kb(Buffer.byteLength(index))}`);
console.log(`towns: ${towns} in ${tiles.size} tiles, ${kb(total)} total, largest ${biggest[0]} ${kb(biggest[1])}`);

// --- shapes ---
/** Douglas–Peucker on a ring; tiny rings that would collapse are kept as they are. */
function simplify(ring, tol) {
  if (ring.length <= 4) return ring;
  const keep = new Uint8Array(ring.length);
  keep[0] = keep[ring.length - 1] = 1;
  const stack = [[0, ring.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [x1, y1] = ring[a];
    const dx = ring[b][0] - x1;
    const dy = ring[b][1] - y1;
    const len = dx * dx + dy * dy;
    let far = -1;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const [x, y] = ring[i];
      const t = len ? Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / len)) : 0;
      const d = (x - x1 - t * dx) ** 2 + (y - y1 - t * dy) ** 2;
      if (d > far) [far, at] = [d, i];
    }
    if (far > tol * tol) {
      keep[at] = 1;
      stack.push([a, at], [at, b]);
    }
  }
  const out = ring.filter((_, i) => keep[i]);
  return out.length >= 4 ? out : ring;
}

function rings(geometry) {
  const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  return polys.flat();
}

function area(rs) {
  let a = 0;
  for (const r of rs) for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]);
  return Math.abs(a / 2);
}

function shapes(file, tol, label) {
  const { features } = JSON.parse(readFileSync(here(`./naturalearth/${file}`), 'utf8'));
  return features.map((f) => {
    const rs = rings(f.geometry);
    for (const r of rs) {
      if (r.some((p, i) => i && Math.abs(p[0] - r[i - 1][0]) > 180 && Math.abs(p[1]) !== 90)) console.warn(`${file}: ${label(f.properties)} crosses the antimeridian`);
    }
    return { label: label(f.properties), area: area(rs), rings: rs.map((r) => encodeRing(simplify(r, tol))).filter((r) => r.length >= 6) };
  });
}

const code = (p) => [p.ISO_A2_EH, p.ISO_A2].find((c) => /^[A-Z]{2}$/.test(c)) ?? CODE_FALLBACK[p.ADM0_A3] ?? null;
const countries = shapes('ne_50m_admin_0_countries.geojson', 0.05, code);
for (const c of countries) if (!c.label) console.warn('country without a code dropped');
write('countries.json', countries.filter((c) => c.label).map((c) => [c.label, c.rings]));

// English names, but keep the more specific "South Pacific Ocean" over "Pacific Ocean".
const seaName = (p) => (p.name_en && !p.name.endsWith(p.name_en) ? p.name_en : p.name);
const seas = shapes('ne_50m_geography_marine_polys.geojson', 0.1, seaName);
write('seas.json', seas.sort((a, b) => a.area - b.area).map((s) => [s.label, s.rings]));

function write(name, data) {
  const json = JSON.stringify(data);
  writeFileSync(`${outDir}${name}`, json);
  console.log(`${name}: ${data.length} shapes, ${kb(Buffer.byteLength(json))}`);
}
function kb(n) {
  return `${Math.round(n / 1024)} KB`;
}
