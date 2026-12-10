import { test, expect, vi, beforeEach, afterEach } from 'vitest';
import { fetchLandmarks } from '../src/api/landmarks.js';
import { clearCache } from '../src/api/http.js';
import geo from './fixtures/wiki-geosearch.json';
import extracts from './fixtures/wiki-extracts.json';
import wikidata from './fixtures/wikidata-around.json';

const spot = { lat: 64, lng: -17 };
const reply = (body) => ({ ok: true, status: 200, json: async () => body });
const stubSeq = (...bodies) => {
  const f = vi.fn();
  bodies.forEach((b) => f.mockResolvedValueOnce(reply(b)));
  f.mockResolvedValue(reply({}));
  vi.stubGlobal('fetch', f);
  return f;
};
beforeEach(() => clearCache());
afterEach(() => vi.unstubAllGlobals());

test('geosearch results sorted with blurbs', async () => {
  const f = stubSeq(
    { query: { geosearch: [
      { pageid: 2, title: 'Far', dist: 2000 },
      { pageid: 1, title: 'Near', dist: 800 },
    ] } },
    { query: { pages: { 1: { pageid: 1, title: 'Near', extract: 'Near blurb.' }, 2: { pageid: 2, title: 'Far', extract: 'Far blurb.' } } } },
  );
  const l = await fetchLandmarks(spot);
  expect(l).toEqual([
    { title: 'Near', distanceM: 800, extract: 'Near blurb.', url: 'https://en.wikipedia.org/?curid=1' },
    { title: 'Far', distanceM: 2000, extract: 'Far blurb.', url: 'https://en.wikipedia.org/?curid=2' },
  ]);
  expect(f).toHaveBeenCalledTimes(2);
});
test('real wikipedia replies', async () => {
  stubSeq(geo, extracts);
  const l = await fetchLandmarks(spot);
  expect(l.map((x) => x.title)).toEqual(['Skaftafell', 'Svartifoss', 'Kristínartindar']);
  expect(l[0].extract).toMatch(/preservation area/);
  expect(l[2].extract).toBe('');
});
test('falls back to wikidata', async () => {
  const f = stubSeq({ query: { geosearch: [] } }, wikidata);
  const l = await fetchLandmarks({ lat: -20, lng: 130 });
  expect(new URL(f.mock.calls[1][0]).host).toBe('query.wikidata.org');
  expect(l.length).toBe(2); // duplicate item rows collapse
  expect(l[0]).toEqual({ title: 'Tanami Desert', distanceM: 0, extract: 'desert in Northern Australia', url: 'https://en.wikipedia.org/wiki/Tanami_Desert' });
  expect(l[1].distanceM).toBe(20459);
});
test('nothing anywhere', async () => {
  stubSeq({ query: { geosearch: [] } }, { results: { bindings: [] } });
  expect(await fetchLandmarks(spot)).toEqual([]);
});

test('skips articles sharing placeholder coordinates', async () => {
  // Real case near Indi, India: many village articles carry the town's coordinates.
  const at = (pageid, title, dist, lat, lon) => ({ pageid, title, dist, lat, lon });
  const f = stubSeq(
    { query: { geosearch: [
      at(1, 'Indi, Karnataka', 461, 17.168, 75.967),
      at(2, 'Atharga', 1199, 17.17, 75.96),
      at(3, 'Agarkhed', 1199, 17.17, 75.96),
      at(4, 'Hanjagi', 1199, 17.17, 75.96),
      at(5, 'Real temple', 3000, 17.19, 75.99),
    ] } },
    { query: { pages: {
      1: { pageid: 1, extract: 'Indi is a city.' },
      5: { pageid: 5, extract: 'A temple.' },
    } } },
  );
  const l = await fetchLandmarks(spot);
  expect(l.map((x) => x.title)).toEqual(['Indi, Karnataka', 'Real temple']);
  expect(f.mock.calls[1][0]).toContain('pageids=1%7C5');
});

test('two articles at one point are kept', async () => {
  const at = (pageid, title, dist) => ({ pageid, title, dist, lat: 10, lon: 10 });
  stubSeq(
    { query: { geosearch: [at(1, 'Museum', 100), at(2, 'Museum building', 100)] } },
    { query: { pages: {} } },
  );
  const l = await fetchLandmarks(spot);
  expect(l.map((x) => x.title)).toEqual(['Museum', 'Museum building']);
});
