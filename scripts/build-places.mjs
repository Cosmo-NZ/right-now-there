// Builds public/places.json from GeoNames cities1000.txt (download + unzip into scripts/ first):
//   https://download.geonames.org/export/dump/cities1000.zip
// Keeps the most populous town per grid cell, as [[lat,lng],…] rounded to 2 decimals.
import { createReadStream, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const GRID = Number(process.argv[2] ?? 0.5);
const input = fileURLToPath(new URL('./cities1000.txt', import.meta.url));
const output = fileURLToPath(new URL('../public/places.json', import.meta.url));

const cells = new Map();
for await (const line of createInterface({ input: createReadStream(input, 'utf8'), crlfDelay: Infinity })) {
  const c = line.split('\t');
  const lat = Number(c[4]);
  const lng = Number(c[5]);
  const pop = Number(c[14]) || 0;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
  const key = `${Math.floor(lat / GRID)},${Math.floor(lng / GRID)}`;
  const best = cells.get(key);
  if (!best || pop > best.pop) cells.set(key, { lat, lng, pop });
}

const places = [...cells.values()].map((p) => [Math.round(p.lat * 100) / 100, Math.round(p.lng * 100) / 100]);
writeFileSync(output, JSON.stringify(places));
console.log(`grid ${GRID}°: ${places.length} places`);
