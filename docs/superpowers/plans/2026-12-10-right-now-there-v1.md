# Right Now, There: Version 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A static website with a detailed, clickable MapLibre globe that shows the feel, facts, nearby landmarks and holidays for any spot on Earth, right now.

**Architecture:** A Vite-built static site with no server. Pure logic (sun phase, feel line, random pick, units, URL hash) lives in small modules with unit tests. Each data source has a thin `api/` module that returns normalised objects and is tested against a stubbed `fetch`. `main.js` wires the globe's click and "Surprise me" to a `showSpot()` flow that renders the panel progressively.

**Tech Stack:** Vite, vanilla JavaScript (ES modules, JSDoc types), MapLibre GL JS ≥ 5 (globe projection), SunCalc, Vitest + jsdom.

**Spec:** `docs/design.md`

## Global Constraints

- Free to run forever. **No API keys, no server.** Every source must be keyless and allow browser requests (CORS).
- Map: OpenFreeMap style `https://tiles.openfreemap.org/styles/liberty`, globe projection.
- Weather: `https://api.open-meteo.com/v1/forecast` with `timezone=auto`.
- Place: `https://api.bigdatacloud.net/data/reverse-geocode-client`.
- Landmarks: Wikipedia GeoSearch (`https://en.wikipedia.org/w/api.php`, `origin=*`, radius 10000 m), with a Wikidata SPARQL fallback (`https://query.wikidata.org/sparql`, 100 km).
- Holidays: `https://date.nager.at/api/v3/PublicHolidays/{year}/{countryCode}`.
- Panel order: **feel → facts → nearby → holidays**. The feel line leads.
- Never a blank panel. Every section has a written fallback line.
- Visible credits: © OpenStreetMap contributors, OpenFreeMap, Open-Meteo, Wikipedia, Nager.Date.
- No ads, no analytics, no tracking.
- °C/°F defaults from the visitor's locale and can be toggled. The choice is saved in `localStorage` under `rnt-unit`.
- Spot is kept in the URL hash as `#lat,lng`, with 2 decimals.
- "Surprise me": 1 in 8 picks is a uniformly random point on the sphere; the rest are bundled towns.
- Look: dark, calm. Panel accent colour follows the sun phase.
- Works on phones: below 720 px wide the panel is a bottom sheet.

## Review Focus

1. **Rapid clicking:** a slow reply for an earlier spot must never overwrite the panel for a newer spot. → Task 7 test `ignores stale responses`.
2. **Local time uses the place's time zone, not the visitor's,** including half-hour and 45-minute offsets (India UTC+5:30, Nepal UTC+5:45). → Task 5 test `formats local time in Asia/Kathmandu`.
3. **Ocean, Antarctica, no country:** reverse geocoding gives no country. The holiday section must say so, not error, and the feel line must still name the place (ocean name or "open water"). → Task 3 test `ocean point`, Task 4 test `no country code`, Task 2 test `open water line`.
4. **Network failure in any one source:** the other sections still render, and the failed one shows its fallback line. → Task 7 test `one source failing leaves the others`.
5. **Clicks near the date line and poles:** MapLibre can report longitudes beyond ±180. They must be wrapped before use, and polar night or midnight sun must produce a sensible phase. → Task 1 test `wraps longitude`, Task 2 tests `polar night` and `midnight sun`.

---

## File Structure

```
index.html                 page shell, panel markup, credits
src/main.js                wiring: globe ↔ hash ↔ showSpot()
src/style.css              layout, dark theme, phase accent colours, bottom sheet
src/globe.js               MapLibre setup, click → callback, flyTo + marker
src/panel.js               render functions for each panel section
src/spot.js                showSpot(): fetches in parallel, guards stale replies
src/hash.js                parse/format #lat,lng; wrap longitude
src/units.js               defaultUnit(), formatTemp()
src/geo.js                 haversineKm(), nearestPlaceKm()
src/sun.js                 sunPhase(), nextSunrise()
src/feel.js                feelLine(), weatherPhrase()
src/random.js              pickSurpriseSpot()
src/api/http.js            getJson() with timeout + in-memory cache
src/api/weather.js         fetchWeather()
src/api/place.js           fetchPlace()
src/api/landmarks.js       fetchLandmarks()
src/api/holidays.js        fetchHolidays()
scripts/build-places.mjs   GeoNames cities1000 → public/places.json
public/places.json         [[lat,lng],…] towns, generated, committed
tests/*.test.js            one test file per src module
```

### Shared types (JSDoc, defined in the module named)

```js
/** @typedef {{lat:number,lng:number}} Spot                                   // hash.js */
/** @typedef {'night'|'dawn'|'sunrise'|'morning'|'midday'|'afternoon'|'golden-hour'|'sunset'|'dusk'|'polar-night'|'midnight-sun'} SunPhase  // sun.js */
/** @typedef {{tempC:number,weatherCode:number,windKph:number,timezone:string,utcOffsetSeconds:number}} Weather  // api/weather.js */
/** @typedef {{name:string|null,region:string|null,country:string|null,countryCode:string|null,ocean:string|null}} Place  // api/place.js */
/** @typedef {{title:string,distanceM:number,extract:string,url:string}} Landmark  // api/landmarks.js */
/** @typedef {{date:string,localName:string,name:string,isToday:boolean}} Holiday  // api/holidays.js */
```

---

### Task 1: Project skeleton, URL hash, units, and a spinning globe

**Files:**
- Create: `package.json`, `vite.config.js`, `index.html`, `src/main.js`, `src/style.css`, `src/globe.js`, `src/hash.js`, `src/units.js`, `.gitignore`
- Test: `tests/hash.test.js`, `tests/units.test.js`

**Interfaces:**
- Produces: `parseHash(hash: string): Spot|null`, `formatHash(spot: Spot): string`, `wrapLng(lng: number): number` (hash.js)
- Produces: `defaultUnit(locale: string): 'C'|'F'`, `formatTemp(tempC: number, unit: 'C'|'F'): string` (units.js)
- Produces: `createGlobe(container: HTMLElement, onPick: (spot: Spot) => void): { flyTo(spot: Spot): void }` (globe.js)

- [ ] **Step 1:** `git init`; `npm init -y`; `npm i maplibre-gl suncalc`; `npm i -D vite vitest jsdom`. Add scripts `dev`, `build`, `preview`, `test` (`vitest run`). Set `test.environment = 'jsdom'` in `vite.config.js`. `.gitignore` covers `node_modules` and `dist`.
- [ ] **Step 2: Write failing tests**

```js
// tests/hash.test.js
test('parses', () => expect(parseHash('#69.65,18.96')).toEqual({lat:69.65,lng:18.96}));
test('rejects junk', () => { expect(parseHash('#abc')).toBeNull(); expect(parseHash('#95,0')).toBeNull(); expect(parseHash('')).toBeNull(); });
test('formats to 2dp', () => expect(formatHash({lat:69.6512,lng:-18.9})).toBe('#69.65,-18.90'));
test('wraps longitude', () => { expect(wrapLng(190)).toBe(-170); expect(wrapLng(-540)).toBe(180); expect(wrapLng(45)).toBe(45); });
// tests/units.test.js
test('US is F', () => expect(defaultUnit('en-US')).toBe('F'));
test('UK is C', () => expect(defaultUnit('en-GB')).toBe('C'));
test('formats', () => { expect(formatTemp(-8.4,'C')).toBe('−8°C'); expect(formatTemp(0,'F')).toBe('32°F'); });
```

(`F` regions: US, LR, MM, BS, BZ, KY, PW, FM, MH. `formatTemp` rounds and uses a true minus sign U+2212.)

- [ ] **Step 3:** Run `npm test`. Expected: FAIL (modules missing).
- [ ] **Step 4:** Implement `hash.js` and `units.js` to pass the tests.
- [ ] **Step 5:** Implement `globe.js`. Use `new maplibregl.Map({style: OpenFreeMap liberty, projection: 'globe', center:[0,20], zoom:1.5})`. If the style object lacks `projection`, call `map.setProjection({type:'globe'})` on `style.load`. A click calls `onPick({lat, lng: wrapLng(lng)})`. `flyTo` places a single reused marker and calls `map.flyTo({center, zoom: max(current, 5), speed: 0.8})`. In `index.html`, the panel has empty `<section>`s with ids `feel`, `facts`, `nearby`, `holidays`, plus a `#surprise` button and a credits footer. In `main.js`, a pick sets `location.hash`; on `hashchange` and on load, call `globe.flyTo`.
- [ ] **Step 6:** Run `npm test` (PASS) and `npm run dev`. Check in a browser: the globe spins and zooms to street detail, a click moves the marker and updates the address bar, and reloading the page returns to the spot.
- [ ] **Step 7:** Commit: `feat: globe with clickable spot and shareable hash`.

---

### Task 2: Sun phase and the feel line

**Files:**
- Create: `src/sun.js`, `src/feel.js`, `src/geo.js`
- Test: `tests/sun.test.js`, `tests/feel.test.js`, `tests/geo.test.js`

**Interfaces:**
- Produces: `sunPhase(date: Date, lat: number, lng: number): SunPhase`, `nextSunrise(date: Date, lat: number, lng: number): Date|null` (scans up to 190 days) (sun.js)
- Produces: `haversineKm(a: Spot, b: Spot): number`, `nearestPlaceKm(spot: Spot, places: number[][]): number` (geo.js)
- Produces: `weatherPhrase(code: number): string`, `feelLine(ctx: FeelContext, rng?: () => number): string` (feel.js), where
  `FeelContext = {phase: SunPhase, placeLabel: string, isWater: boolean, weather: Weather|null, unit: 'C'|'F', nearestTownKm: number|null, nextSunrise: Date|null, now: Date}`

**Phase rules** (sun altitude from `SunCalc.getPosition`, in degrees; morning or evening from whether local solar time is before noon):
- If the sun stays below −0.833° all day → `polar-night`. If it never sets → `midnight-sun`.
- Below −6° → `night`. −6° to −0.833° → `dawn` before noon, `dusk` after.
- −0.833° to 2° → `sunrise` / `sunset`. 2° to 10° → `morning` / `golden-hour`.
- Above 10°: within 1 hour of solar noon → `midday`; otherwise `morning` before noon, `afternoon` after.

- [ ] **Step 1: Write failing tests**

```js
// sun.test.js: fixed instants, reasoned from SunCalc
test('midday in Quito', () => expect(sunPhase(new Date('2026-03-20T17:15:00Z'), -0.18, -78.47)).toBe('midday'));
test('night in Sydney', () => expect(sunPhase(new Date('2026-06-21T14:00:00Z'), -33.87, 151.21)).toBe('night'));
test('polar night', () => expect(sunPhase(new Date('2026-12-21T11:00:00Z'), 78.22, 15.65)).toBe('polar-night'));
test('midnight sun', () => expect(sunPhase(new Date('2026-06-21T22:00:00Z'), 78.22, 15.65)).toBe('midnight-sun'));
test('next sunrise in polar night is in February', () => expect(nextSunrise(new Date('2026-12-21T11:00:00Z'), 78.22, 15.65).getUTCMonth()).toBe(1));
// geo.test.js
test('London–Paris ≈ 344 km', () => expect(haversineKm({lat:51.507,lng:-0.128},{lat:48.857,lng:2.352})).toBeCloseTo(344, -1));
// feel.test.js (rng = () => 0 for determinism)
test('town line', () => expect(feelLine({phase:'golden-hour', placeLabel:'Marrakesh', isWater:false, weather:{tempC:24,weatherCode:0,windKph:5}, unit:'C', nearestTownKm:0, nextSunrise:null, now:new Date()}, () => 0)).toMatch(/^Golden hour in Marrakesh\. .*24°C/));
test('open water line', () => expect(feelLine({phase:'night', placeLabel:'the South Pacific', isWater:true, weather:{tempC:18,weatherCode:2,windKph:30}, unit:'C', nearestTownKm:912, nextSunrise:null, now:new Date()}, () => 0)).toMatch(/South Pacific.*910 km/));
test('polar night mentions the return of the sun', () => expect(feelLine({phase:'polar-night', placeLabel:'Longyearbyen', isWater:false, weather:null, unit:'C', nearestTownKm:0, nextSunrise:new Date('2027-02-16'), now:new Date('2026-12-21')}, () => 0)).toMatch(/February/));
test('no weather still gives a line', () => expect(feelLine({phase:'dawn', placeLabel:'Somewhere', isWater:false, weather:null, unit:'C', nearestTownKm:null, nextSunrise:null, now:new Date()}, () => 0)).toMatch(/^Dawn/));
test('every WMO code has a phrase', () => [0,1,2,3,45,48,51,53,55,56,57,61,63,65,66,67,71,73,75,77,80,81,82,85,86,95,96,99].forEach(c => expect(weatherPhrase(c)).not.toBe('')));
```

- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement `sun.js` and `geo.js`.
- [ ] **Step 4:** Implement `feel.js`. Give each phase at least 3 opening templates, chosen by `rng`. The second sentence is the weather phrase plus the temperature (`formatTemp`). On water, add "the nearest town is about N km away" when `nearestTownKm > 50`, rounded to 10 km. Polar night adds "the sun returns in <Month>". Midnight sun adds "the sun won't set tonight". If there's no weather, leave out the second sentence.
- [ ] **Step 5:** Run `npm test`. Expected: PASS.
- [ ] **Step 6:** Commit: `feat: sun phase and feel line`.

---

### Task 3: Data sources: weather and place

**Files:**
- Create: `src/api/http.js`, `src/api/weather.js`, `src/api/place.js`
- Test: `tests/weather.test.js`, `tests/place.test.js`

**Interfaces:**
- Produces: `getJson(url: string, {timeoutMs = 8000, signal}?): Promise<any>`. Caches by URL in a `Map` for 10 minutes, and throws on a non-2xx response or a timeout.
- Produces: `fetchWeather(spot: Spot): Promise<Weather>`. Requests `current=temperature_2m,weather_code,wind_speed_10m&timezone=auto` and maps `utc_offset_seconds` and `timezone`.
- Produces: `fetchPlace(spot: Spot): Promise<Place>`. `name` = `city || locality`. Set `ocean` from the first `localityInfo.informative[].description` that matches `/ocean|sea|gulf|bay/i` when `countryCode` is empty.
- Produces: `placeLabel(place: Place): string`, using name → ocean → country → `"open water"`.

- [ ] **Step 1: Write failing tests** with `vi.stubGlobal('fetch', …)` returning fixture JSON:
  - `weather maps fields`: fixture `{timezone:'Europe/Oslo', utc_offset_seconds:3600, current:{temperature_2m:-8.2, weather_code:71, wind_speed_10m:12}}` → `{tempC:-8.2, weatherCode:71, windKph:12, timezone:'Europe/Oslo', utcOffsetSeconds:3600}`. Assert the URL contains `timezone=auto`.
  - `town point`: `{city:'Tromsø', countryName:'Norway', countryCode:'NO', principalSubdivision:'Troms', localityInfo:{informative:[]}}` → `placeLabel` is `'Tromsø'`, `countryCode` is `'NO'`.
  - `ocean point`: `{city:'', locality:'', countryName:'', countryCode:'', localityInfo:{informative:[{description:'ocean', name:'South Pacific Ocean'}]}}` → `ocean === 'South Pacific Ocean'`, `countryCode === null`.
  - `nothing at all`: `{}` → `placeLabel` is `'open water'`.
  - `getJson caches`: two calls with the same URL → `fetch` called once.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Before writing the field mapping in `place.js`, make one real request each for an ocean point (`-30,-140`), Antarctica (`-80,0`) and a town, and save the replies as the test fixtures. If the real reply differs from the assumed shape, adjust both the mapping and the fixtures.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: weather and place sources`.

---

### Task 4: Data sources: landmarks and holidays

**Files:**
- Create: `src/api/landmarks.js`, `src/api/holidays.js`
- Test: `tests/landmarks.test.js`, `tests/holidays.test.js`

**Interfaces:**
- Produces: `fetchLandmarks(spot: Spot): Promise<Landmark[]>` (up to 3, nearest first). First Wikipedia `list=geosearch&gsradius=10000&gslimit=10`, then one `prop=extracts&exintro&explaintext&exsentences=1` call for the chosen page IDs. If that finds nothing, use the Wikidata SPARQL `wikibase:around` with a 100 km radius, limit 3, requiring an English Wikipedia sitelink. Returns `[]` if both find nothing.
- Produces: `fetchHolidays(countryCode: string|null, localDate: string /* YYYY-MM-DD */): Promise<{today: Holiday|null, next: Holiday|null, supported: boolean}>`. A `null` code returns `{today:null, next:null, supported:false}` without fetching. If nothing is left this year, it fetches next year. A 404 or 204 response means `supported:false`.

- [ ] **Step 1: Write failing tests** (stubbed `fetch`):
  - `geosearch results sorted with blurbs`: two geosearch hits at 800 m and 2000 m, plus the extracts reply → 2 landmarks, nearest first, `url` = `https://en.wikipedia.org/?curid=<id>`.
  - `falls back to wikidata`: an empty geosearch, then a SPARQL binding → 1 landmark; assert the second URL host is `query.wikidata.org`.
  - `nothing anywhere`: both empty → `[]`.
  - `no country code`: `fetchHolidays(null,'2026-12-10')` → `supported:false`, `fetch` not called.
  - `today and next`: a list with `2026-12-10` and `2026-12-25` → `today.localName` is set, `next.date === '2026-12-25'`.
  - `rolls into next year`: local date `2026-12-30` with the 2026 list ending on `12-26` → fetches `/2027/`.
  - `unsupported country`: a 404 → `supported:false`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: landmark and holiday sources`.

---

### Task 5: Panel rendering

**Files:**
- Create: `src/panel.js`; modify: `src/style.css`, `index.html`
- Test: `tests/panel.test.js` (jsdom)

**Interfaces:**
- Consumes: `formatTemp`, `weatherPhrase`, all the types above.
- Produces (each one replaces its section's contents; `null` data means loading, an `Error` means failed):
  - `renderFeel(el, line: string, phase: SunPhase)`. Also sets `document.body.dataset.phase = phase` for the accent colour.
  - `renderFacts(el, weather: Weather|Error|null, sun: {sunrise:Date|null, sunset:Date|null}, unit, now: Date)`
  - `renderNearby(el, landmarks: Landmark[]|Error|null)`
  - `renderHolidays(el, h: {today,next,supported}|Error|null, countryName: string|null)`
  - `formatLocalTime(now: Date, timeZone: string): string`. Uses `Intl.DateTimeFormat`, e.g. `"07:12 Wed · UTC+1"`.

- [ ] **Step 1: Write failing tests**
  - `formats local time in Asia/Kathmandu`: `formatLocalTime(new Date('2026-12-10T00:00:00Z'),'Asia/Kathmandu')` → `'05:45 Thu · UTC+5:45'`.
  - `facts show temp and sunrise countdown`: with weather −8°C and sunrise 2h40m from now, the section text includes `−8°C` and `Sunrise in 2h 40m`.
  - `nearby empty fallback`: `renderNearby(el, [])` → text is `Nothing notable within 100 km. Just you and the weather.`
  - `nearby error fallback`: an `Error` → `Couldn't reach Wikipedia just now.`
  - `holidays unsupported`: `supported:false, countryName:null` → `No holidays out here.`; with `countryName:'Chad'` → `No holiday calendar for Chad yet.`
  - `holidays today`: shows `Today: <localName>` and, when it differs, the English name.
  - `loading state`: `null` → the section has the class `loading`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement `panel.js`. Build the DOM with `textContent` only, never `innerHTML` with API text. Landmark links use `target="_blank" rel="noopener"`.
- [ ] **Step 4:** Styling in `style.css`: dark background `#0b0f17`; panel 360 px on the right; the feel line in a large serif (`Georgia`, 1.5rem). Define one `--accent` value for each phase via `body[data-phase=…]`: night `#4a6fa5`, dawn/dusk `#8e7cc3`, sunrise/sunset/golden-hour `#e8a15c`, day phases `#6fb3d2`, polar-night `#3d4f7a`, midnight-sun `#f2d06b`. Below 720 px the panel becomes a bottom sheet, 40 vh tall, that expands to 85 vh when its handle is tapped. Loading sections show a soft pulse.
- [ ] **Step 5:** Run. Expected: PASS.
- [ ] **Step 6:** Commit: `feat: panel sections and styling`.

---

### Task 6: Surprise me (bundled towns)

**Files:**
- Create: `scripts/build-places.mjs`, `public/places.json`, `src/random.js`
- Test: `tests/random.test.js`

**Interfaces:**
- Produces: `pickSurpriseSpot(places: number[][], rng = Math.random): Spot`. If `rng() < 1/8`, it picks a uniform point on the sphere (`lat = asin(2u−1)`, `lng = 360v−180`). Otherwise it picks a random town and jitters it by up to ±0.02°.
- Produces: `loadPlaces(): Promise<number[][]>` (fetches `/places.json` once).

- [ ] **Step 1:** Write `scripts/build-places.mjs`. It reads a local `cities1000.txt`, which you download from `https://download.geonames.org/export/dump/cities1000.zip` and unzip into `scripts/` (keep it out of git). It keeps one place per 0.5° grid cell (the most populous one), rounds to 2 decimals, and writes `public/places.json` as `[[lat,lng],…]`. Target: under 600 KB. If it's bigger, use a 1° grid.
- [ ] **Step 2: Write failing tests**
  - `sometimes truly random`: with rng returning `0.05` then `0.5, 0.5` → the result is not near any town in a 2-town fixture.
  - `usually a town`: with rng `0.9, 0` → within 0.03° of `places[0]`.
  - `uniform point is valid`: 1000 calls with `Math.random` → every lat is in [−90, 90] and every lng in [−180, 180].
- [ ] **Step 3:** Run. Expected: FAIL. Implement. Run. Expected: PASS.
- [ ] **Step 4:** Run `node scripts/build-places.mjs`. Check the size of `public/places.json`.
- [ ] **Step 5:** Commit: `feat: surprise me`.

---

### Task 7: showSpot flow and wiring

**Files:**
- Create: `src/spot.js`; modify: `src/main.js`
- Test: `tests/spot.test.js`

**Interfaces:**
- Consumes: everything above.
- Produces: `createSpotController(deps: {fetchWeather, fetchPlace, fetchLandmarks, fetchHolidays, render: {feel, facts, nearby, holidays}, places: number[][], unit: () => 'C'|'F', now: () => Date}): { show(spot: Spot): Promise<void> }`.

**Flow for `show(spot)`:** set every section to loading. Start the weather, place and landmark requests in parallel, each one settled on its own. Once weather and place are both settled, work out the phase, the next sunrise, the nearest town and the label, then render the feel line and facts. Landmarks render as soon as they settle. Holidays start once the place settles (they need the country code and today's local date from the weather's time zone, falling back to UTC). Every render first checks that the request token is still the latest one, and skips if not.

- [ ] **Step 1: Write failing tests** (deps are `vi.fn()`s; renders are recorded):
  - `ignores stale responses`: `show(A)`, then `show(B)`. A's weather resolves *after* B's. The last `feel` render is for B's label, and none for A happen after B's.
  - `one source failing leaves the others`: `fetchLandmarks` rejects → `nearby` receives an `Error`, while `feel`, `facts` and `holidays` still render with data.
  - `weather failing still gives a feel line`: `fetchWeather` rejects → `feel` still renders a non-empty string, and `facts` receives an `Error`.
  - `holidays get the local date`: weather timezone `Pacific/Kiritimati`, `now` `2026-12-10T12:00:00Z` → `fetchHolidays` is called with `('KI','2026-12-11')`.
- [ ] **Step 2:** Run. Expected: FAIL. Implement. Run. Expected: PASS.
- [ ] **Step 3:** Wire up `main.js`. On `hashchange` and on load, run `globe.flyTo` and `controller.show`. `#surprise` sets the hash to `pickSurpriseSpot`. The °C/°F toggle in the facts section updates `localStorage['rnt-unit']` and re-renders. With no hash on load, run a surprise pick so the first visit is never empty.
- [ ] **Step 4:** Run `npm test` (all PASS), then `npm run build && npm run preview`. Check by hand in a desktop browser and a phone-sized window:
  - Tromsø `#69.65,18.96`
  - Kathmandu `#27.72,85.32`
  - South Pacific `#-30.00,-140.00`
  - Antarctica `#-80.00,0.00`
  - Longyearbyen `#78.22,15.65`
  - Click quickly 5 times in a row
  - "Surprise me" 10 times

  Every panel should fill in, and none should be blank.
- [ ] **Step 5:** Commit: `feat: wire spot flow end to end`.

---

### Task 8: Ready to publish

**Files:**
- Modify: `index.html` (title, description, social preview meta, credits), create `README.md`

- [ ] **Step 1:** Add `<title>Right Now, There</title>` and a meta description. Check the credits footer lists every source from Global Constraints.
- [ ] **Step 2:** Run `npm run build` and check that `dist/` serves correctly from a sub-path (set `base: './'` in `vite.config.js`).
- [ ] **Step 3:** Write `README.md`: what it is, `npm i && npm run dev`, how to regenerate `places.json`, and the data sources and their licences.
- [ ] **Step 4:** Commit: `chore: publish-ready build`. Actual deployment (Cloudflare Pages or GitHub Pages) waits for the owner to pick a host.
