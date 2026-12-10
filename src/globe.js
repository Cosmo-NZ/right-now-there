import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { wrapLng } from './hash.js';

// maplibre-gl v6 ships its worker as a separate module; Vite must bundle and emit it.
maplibregl.setWorkerUrl(workerUrl);

/** @typedef {import('./hash.js').Spot} Spot */

/**
 * @param {HTMLElement} container
 * @param {(spot: Spot) => void} onPick
 */
export function createGlobe(container, onPick) {
  const map = new maplibregl.Map({
    container,
    style: 'https://tiles.openfreemap.org/styles/liberty',
    projection: 'globe',
    center: [0, 20],
    zoom: 1.5,
    attributionControl: { compact: true },
  });
  map.on('style.load', () => map.setProjection({ type: 'globe' }));

  let marker = null;
  let center = null;
  map.on('click', (e) => onPick({ lat: e.lngLat.lat, lng: wrapLng(e.lngLat.lng) }));

  return {
    /**
     * @param {Spot} spot
     * @param {number} [bottomPx] height of anything covering the bottom of the map (the phone sheet)
     */
    flyTo(spot, bottomPx = 0) {
      center = [spot.lng, spot.lat];
      if (!marker) marker = new maplibregl.Marker().setLngLat(center).addTo(map);
      else marker.setLngLat(center);
      map.flyTo({ center, zoom: Math.max(map.getZoom(), 5), speed: 0.8, padding: { bottom: bottomPx } });
    },
    /** Keeps the picked spot centred in the uncovered part of the map when the sheet changes height. */
    setBottomPadding(bottomPx) {
      map.easeTo({ ...(center && { center }), padding: { bottom: bottomPx }, duration: 300 });
    },
  };
}
