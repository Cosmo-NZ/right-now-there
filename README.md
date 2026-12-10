# Right Now, There

A free, fun static site: spin a detailed globe, click anywhere (or hit "Surprise me"), and a panel tells you what it's like there right now: a feel line, the facts, nearby landmarks and holidays. No server, no API keys, no tracking.

## Run it

```
npm i && npm run dev
```

Other scripts: `npm test`, `npm run build` (output in `dist/`, uses relative paths so it works from any sub-path), `npm run preview`.

## Regenerating `places.json`

The "Surprise me" town list comes from GeoNames:

```
cd scripts
curl -O https://download.geonames.org/export/dump/cities1000.zip
unzip cities1000.zip
cd ..
node scripts/build-places.mjs
```

## Data sources and licences

- Map data: © OpenStreetMap contributors (ODbL)
- Map tiles: OpenFreeMap (OpenMapTiles schema)
- Weather: Open-Meteo (CC BY 4.0)
- Place names: BigDataCloud free client-side reverse geocoding
- Landmarks: Wikipedia / Wikidata (CC BY-SA / CC0)
- Holidays: Nager.Date (MIT)
- Towns: GeoNames cities1000 (CC BY 4.0)
