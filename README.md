# Right Now, There

A free, fun static site: spin a detailed globe, click anywhere (or hit "Surprise me"), and a panel tells you what it's like there right now: a feel line, the facts, nearby landmarks and holidays. No server, no API keys, no tracking.

**Try it: [cosmo-nz.github.io/right-now-there](https://cosmo-nz.github.io/right-now-there/)**

## Run it

```
npm i && npm run dev
```

Other scripts: `npm test`, `npm run build` (output in `dist/`, uses relative paths so it works from any sub-path), `npm run preview`.

## Regenerating the bundled data

`public/places.json` ("Surprise me" towns) and `public/geo/` (offline place lookup: town tiles, countries, seas) are built from GeoNames and Natural Earth. The downloads are git-ignored.

```
cd scripts
curl -O https://download.geonames.org/export/dump/cities1000.zip
unzip cities1000.zip
mkdir -p naturalearth && cd naturalearth
for f in ne_50m_admin_0_countries ne_50m_geography_marine_polys; do
  curl -LO "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/$f.geojson"
done
cd ../..
node scripts/build-places.mjs
node scripts/build-geo.mjs
```

## Data sources and licences

- Map data: © OpenStreetMap contributors (ODbL)
- Map tiles: OpenFreeMap (OpenMapTiles schema)
- Weather: Open-Meteo (CC BY 4.0)
- Landmarks: Wikipedia / Wikidata (CC BY-SA / CC0)
- Holidays: Nager.Date (MIT)
- Towns: GeoNames cities1000 (CC BY 4.0)
- Countries and seas: Natural Earth 1:50m admin-0 countries and marine polygons (public domain)
