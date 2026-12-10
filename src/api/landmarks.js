import { getJson } from './http.js';

const WIKI = 'https://en.wikipedia.org/w/api.php';
const SPARQL = 'https://query.wikidata.org/sparql';
const MAX = 5;

/** @typedef {{title:string, distanceM:number, extract:string, url:string, lat?:number, lng?:number}} Landmark */

const finite = (n) => typeof n === 'number' && Number.isFinite(n);
/** Adds lat/lng only when both are known, so the map can place a dot. */
const withPosition = (lm, lat, lng) => (finite(lat) && finite(lng) ? { ...lm, lat, lng } : lm);

// Some articles (e.g. many Indian villages) carry their district town's coordinates as a
// placeholder, so dozens share one exact point. Three or more at one point = placeholder.
const PLACEHOLDER_MIN = 3;
function withoutPlaceholders(hits) {
  const key = (h) => (h.lat == null || h.lon == null ? null : `${h.lat},${h.lon}`);
  const counts = new Map();
  for (const h of hits) if (key(h)) counts.set(key(h), (counts.get(key(h)) ?? 0) + 1);
  return hits.filter((h) => !key(h) || counts.get(key(h)) < PLACEHOLDER_MIN);
}

async function fromWikipedia({ lat, lng }) {
  const geoUrl = `${WIKI}?action=query&list=geosearch&gscoord=${lat}%7C${lng}&gsradius=10000&gslimit=20&format=json&origin=*`;
  const hits = withoutPlaceholders((await getJson(geoUrl))?.query?.geosearch ?? [])
    .sort((a, b) => a.dist - b.dist).slice(0, MAX);
  if (!hits.length) return [];
  const ids = hits.map((h) => h.pageid).join('%7C');
  const exUrl = `${WIKI}?action=query&prop=extracts&exintro=1&explaintext=1&exsentences=1&pageids=${ids}&format=json&origin=*`;
  const pages = (await getJson(exUrl))?.query?.pages ?? {};
  return hits.map((h) => withPosition({
    title: h.title,
    distanceM: Math.round(h.dist),
    extract: (pages[h.pageid]?.extract ?? '').trim(),
    url: `https://en.wikipedia.org/?curid=${h.pageid}`,
  }, h.lat, h.lon));
}

async function fromWikidata({ lat, lng }) {
  const query = `SELECT ?item ?itemLabel ?itemDescription ?article ?dist ?loc WHERE {
  SERVICE wikibase:around { ?item wdt:P625 ?loc . bd:serviceParam wikibase:center "Point(${lng} ${lat})"^^geo:wktLiteral . bd:serviceParam wikibase:radius "100" . bd:serviceParam wikibase:distance ?dist . }
  ?article schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> .
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
} ORDER BY ?dist LIMIT 10`;
  const url = `${SPARQL}?format=json&query=${encodeURIComponent(query)}`;
  const rows = (await getJson(url))?.results?.bindings ?? [];
  const seen = new Set();
  const out = [];
  for (const r of rows) {
    const link = r.article?.value;
    if (!link || seen.has(link)) continue; // an item can match once per coordinate
    seen.add(link);
    const [lng, lat] = (r.loc?.value.match(/Point\(([-\d.eE]+) ([-\d.eE]+)\)/) ?? []).slice(1).map(Number);
    out.push(withPosition({
      title: r.itemLabel?.value ?? decodeURIComponent(link.split('/wiki/')[1] ?? '').replace(/_/g, ' '),
      distanceM: Math.round(parseFloat(r.dist?.value) * 1000),
      extract: r.itemDescription?.value ?? '',
      url: link,
    }, lat, lng));
    if (out.length === MAX) break;
  }
  return out;
}

/** Up to 3 nearby landmarks, nearest first. @returns {Promise<Landmark[]>} */
export async function fetchLandmarks(spot) {
  const near = await fromWikipedia(spot);
  return near.length ? near : fromWikidata(spot);
}
