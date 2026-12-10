# Right Now, There: Design

*Draft for approval, 2026-12-10*

## Intent

A small, free public website for fun: a window into any corner of the world, right now. Spin and zoom a detailed globe and click anywhere, or hit "Surprise me". The page tells you what it's like there at this moment. The point is delight and curiosity, not utility.

## Goals (version 1)

- A detailed 3D globe you can rotate and zoom down to street level, on desktop and phone.
- Pick a place by clicking it, or let "Surprise me" pick one and fly there.
- A panel for the chosen spot, in this order:
  1. **The feel:** one or two evocative lines, e.g. *"Dawn in Tromsø. Light snow drifting down, −8°C."*
  2. **The facts:** local time, temperature, conditions, sunrise/sunset (and how long ago or until), wind, plus day length if there's room.
  3. **Nearby landmarks:** the closest notable places, with distance, a short blurb and a link to Wikipedia.
  4. **Holidays and festivals:** today's public holiday if there is one, otherwise the next one coming up in that country.
- Never a blank panel. The open ocean, Antarctica and the Sahara all get a feel line and something to read.

## Non-goals (for now)

- News from the area (GDELT) and ticketed events (Ticketmaster). Planned for a later version.
- Satellite photo view. A possible later toggle with a free Esri key.
- Accounts, saving favourites, comments.

## Anti-goals (failure even if it works)

- Needing paid services, or keys that could run out or be abused when the site gets busy.
- A blank or "no data" panel.
- Feeling like a dashboard first. The feel line leads.
- Slow or clumsy on a phone.
- Ads or tracking.

## Constraints

- Free to run forever, and fine with lots of visitors.
- No server: a static site on free hosting.
- Every data source must be keyless and allow use straight from the browser (CORS).
- Required credits shown: OpenStreetMap / OpenFreeMap, Open-Meteo, Wikipedia.

## Approaches considered

| Option | Trade-off | Verdict |
|---|---|---|
| **A. MapLibre GL JS, globe view, OpenFreeMap tiles** | Detailed street map at any zoom, free with no key or limits, light. It's a map, not photos. | **Chosen** |
| B. CesiumJS + Cesium ion | Real satellite imagery on 3D terrain, beautiful. Needs an account; the free tier could run out on a public site; heavy on phones. | Rejected |
| C. Globe.gl (three.js) | Lovely stylised globe, but blurs when zoomed in, so it fails "detailed". | Rejected |

## How it works

| Need | Source | Notes |
|---|---|---|
| Globe and map | MapLibre GL JS (globe view) + OpenFreeMap vector tiles | Free, no key |
| Weather, local time zone, sunrise/sunset | Open-Meteo forecast API (`timezone=auto`) | Free, no key; gives the time zone and UTC offset too |
| Phase of the sun (night, dawn, golden hour…) | SunCalc library, computed in the browser | Works at sea and near the poles |
| Place name and country | Offline lookup in bundled data: GeoNames towns (5° tiles, nearest within 15 km), Natural Earth countries and marine polygons | No network service; names oceans and seas; Antarctica is AQ |
| Nearby landmarks | Wikipedia GeoSearch (10 km radius) | Fallback for remote spots: the nearest items with coordinates from Wikidata, wider radius |
| Holidays | Nager.Date public holidays API | Free, no key, by country code |
| "Surprise me" places | Bundled list of populated places (GeoNames, towns of 1,000+ people), lightly trimmed | Works offline |

**Feel line:** built from templates, with no AI. It combines the phase of the sun, the weather, the temperature, the place name and the season, with several wordings for each situation so it doesn't repeat. Examples:

- "Golden hour in Marrakesh. Clear skies, 24°C."
- "Middle of the night in the South Pacific. Open water, 18°C, the nearest land 900 km away."
- "Polar night in Longyearbyen. It's noon but the sun won't rise until February."

**Rough layout:**

```
┌───────────────────────────────────────────────┬──────────────────────┐
│                                               │ Dawn in Tromsø.      │
│                                               │ Light snow drifting  │
│          (globe: drag to spin,                │ down, −8°C.          │
│           scroll/pinch to zoom,               │──────────────────────│
│           click to choose)                    │ 07:12 Wed · UTC+1    │
│                                               │ ❄ −8°C, light snow   │
│                ●  ← chosen spot               │ Sunrise in 2h 40m    │
│                                               │──────────────────────│
│                                               │ Nearby               │
│                                               │ Arctic Cathedral 2km │
│                     [ Surprise me ]           │ Polaria  0.8km       │
│                                               │──────────────────────│
│                                               │ Holidays             │
│                                               │ Next: Christmas Eve  │
└───────────────────────────────────────────────┴──────────────────────┘
```

On a phone the panel becomes a bottom sheet you can drag up over the globe.

## My calls (check these)

1. **Surprise me goes mostly to towns, sometimes to the open sea.** About 1 in 8 picks lands at a truly random point (often ocean), for the occasional "you're nowhere" moment.
2. **Shareable links.** The address bar records the spot (e.g. `…/#69.65,18.96`), so people can send a place to a friend.
3. **Tech:** plain HTML/CSS/JavaScript built with Vite. Hosted on Cloudflare Pages or GitHub Pages, whichever you prefer when we get there.
4. **Festivals:** Nager.Date only covers *public holidays*. Festivals (carnivals, Diwali where it isn't an official holiday, local fairs) need another source, most likely Wikidata. Version 1 ships holidays and treats festivals as a stretch goal.
5. **Units:** °C or °F chosen from the visitor's own country, switchable with a tap.
6. **Look:** dark, calm and atmospheric. The panel colours shift with the phase of the sun at the chosen spot (deep blue at night, warm at golden hour).

## Left to the builder

- Exact template wording and how many variants to write.
- Caching and request de-duplication so fast clicking doesn't flood the APIs.
- The fly-to animation and the marker style.
- Loading states. Show the feel line as soon as the weather arrives; fill in landmarks and holidays after.
