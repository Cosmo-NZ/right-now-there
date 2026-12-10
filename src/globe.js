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
  /** @type {(maplibregl.Marker|null)[]} */
  let dots = [];
  // At wide zooms the dots would just pile onto the pin; show them once zoomed in.
  const showDots = () => container.classList.toggle('dots-hidden', map.getZoom() < 10);
  map.on('zoom', showDots);
  showDots();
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
    /**
     * Small numbered dots for the Nearby places (replacing any earlier ones).
     * @param {{title:string, lat?:number, lng?:number}[]} landmarks
     */
    setLandmarks(landmarks) {
      for (const d of dots) d?.remove();
      dots = landmarks.map((lm, i) => {
        if (lm.lat == null || lm.lng == null) return null;
        const el = document.createElement('div');
        el.className = 'landmark-dot';
        el.textContent = String(i + 1);
        el.title = lm.title;
        return new maplibregl.Marker({ element: el }).setLngLat([lm.lng, lm.lat]).addTo(map);
      });
    },
    /** Makes one dot stand out (null for none). */
    highlightLandmark(index) {
      dots.forEach((d, i) => d?.getElement().classList.toggle('active', i === index));
    },
    /** Keeps the picked spot centred in the uncovered part of the map when the sheet changes height. */
    setBottomPadding(bottomPx) {
      map.easeTo({ ...(center && { center }), padding: { bottom: bottomPx }, duration: 300 });
    },
  };
}
