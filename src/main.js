import './style.css';
import { createGlobe } from './globe.js';
import { parseHash, formatHash } from './hash.js';

const globe = createGlobe(document.getElementById('globe'), (spot) => {
  location.hash = formatHash(spot);
});

function sync() {
  const spot = parseHash(location.hash);
  if (spot) globe.flyTo(spot);
}

window.addEventListener('hashchange', sync);
sync();
