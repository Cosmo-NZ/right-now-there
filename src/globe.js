import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { wrapLng } from './hash.js';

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
  });
  map.on('style.load', () => map.setProjection({ type: 'globe' }));

  let marker = null;
  map.on('click', (e) => onPick({ lat: e.lngLat.lat, lng: wrapLng(e.lngLat.lng) }));

  return {
    /** @param {Spot} spot */
    flyTo(spot) {
      const center = [spot.lng, spot.lat];
      if (!marker) marker = new maplibregl.Marker().setLngLat(center).addTo(map);
      else marker.setLngLat(center);
      map.flyTo({ center, zoom: Math.max(map.getZoom(), 5), speed: 0.8 });
    },
  };
}
