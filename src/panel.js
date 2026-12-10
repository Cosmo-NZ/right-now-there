import { formatTemp } from './units.js';
import { weatherPhrase } from './feel.js';

function h(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function reset(el, loading) {
  el.replaceChildren();
  el.classList.toggle('loading', loading);
}

function offsetLabel(seconds) {
  if (!seconds) return 'UTC';
  const abs = Math.abs(Math.round(seconds / 60));
  const hh = Math.floor(abs / 60);
  const mm = abs % 60;
  return `UTC${seconds < 0 ? '−' : '+'}${hh}${mm ? `:${String(mm).padStart(2, '0')}` : ''}`;
}

function formatFromOffset(now, utcOffsetSeconds) {
  const shifted = new Date(now.getTime() + utcOffsetSeconds * 1000);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short',
  }).formatToParts(shifted);
  const get = (type) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('hour')}:${get('minute')} ${get('weekday')} · ${offsetLabel(utcOffsetSeconds)}`;
}

/** Falls back to utcOffsetSeconds when the browser doesn't know the time zone. */
export function formatLocalTime(now, timeZone, utcOffsetSeconds) {
  try {
    return formatInZone(now, timeZone);
  } catch (err) {
    if (err instanceof RangeError && Number.isFinite(utcOffsetSeconds)) return formatFromOffset(now, utcOffsetSeconds);
    throw err;
  }
}

function formatInZone(now, timeZone) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short', timeZoneName: 'shortOffset',
  }).formatToParts(now);
  const get = (type) => parts.find((p) => p.type === type)?.value ?? '';
  const offset = get('timeZoneName').replace(/^GMT/, 'UTC').replace(/^UTC[+-]0$/, 'UTC').replace('-', '−');
  return `${get('hour')}:${get('minute')} ${get('weekday')} · ${offset}`;
}

function duration(ms) {
  const totalMin = Math.round(Math.abs(ms) / 60000);
  const d = Math.floor(totalMin / 1440);
  const hrs = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  if (d) return `${d}d ${hrs}h`;
  if (hrs) return `${hrs}h ${m}m`;
  return `${m}m`;
}

function sunLine({ sunrise, sunset }, now) {
  const events = [['Sunrise', sunrise], ['Sunset', sunset]]
    .filter(([, t]) => t instanceof Date)
    .map(([label, t]) => [label, t.getTime() - now.getTime()]);
  if (!events.length) return "The sun won't cross the horizon today.";
  const future = events.filter(([, ms]) => ms >= 0).sort((a, b) => a[1] - b[1]);
  const [label, ms] = future[0] ?? events.sort((a, b) => b[1] - a[1])[0];
  if (Math.abs(ms) < 60000) return `${label} any moment now`;
  return ms >= 0 ? `${label} in ${duration(ms)}` : `${label} ${duration(ms)} ago`;
}

export function renderFeel(el, line, phase) {
  reset(el, line == null);
  if (phase) document.body.dataset.phase = phase;
  if (line == null) {
    // Holds the section's place so the feel line doesn't push the panel down when it arrives.
    const placeholder = h('p', 'Looking…', 'feel-line');
    placeholder.setAttribute('aria-hidden', 'true'); // keep the live region quiet until there is a real line
    el.append(placeholder);
  } else {
    el.append(h('p', line, 'feel-line'));
  }
}

export function renderFacts(el, weather, sun, unit, now) {
  reset(el, weather == null);
  if (weather == null) {
    el.append(h('p', 'Checking the sky…'));
  } else if (weather instanceof Error) {
    el.append(h('p', "Couldn't reach the weather just now."));
  } else {
    el.append(h('p', formatLocalTime(now, weather.timezone, weather.utcOffsetSeconds), 'local-time'));
    const temp = h('p', `${formatTemp(weather.tempC, unit)}, ${weatherPhrase(weather.weatherCode)} `, 'conditions');
    const toggle = h('button', unit === 'F' ? '°C' : '°F', 'unit-toggle');
    toggle.type = 'button';
    toggle.dataset.unitToggle = '';
    toggle.setAttribute('aria-label', `Show temperatures in ${unit === 'F' ? 'Celsius' : 'Fahrenheit'}`);
    temp.append(toggle);
    el.append(temp);
  }
  el.append(h('p', sunLine(sun, now), 'sun'));
  if (weather && !(weather instanceof Error)) {
    const wind = unit === 'F' ? `${Math.round(weather.windKph * 0.621371)} mph` : `${Math.round(weather.windKph)} km/h`;
    el.append(h('p', `Wind ${wind}`, 'wind'));
  }
}

export function formatDistance(m) {
  const rounded = Math.round(m);
  return rounded < 1000 ? `${rounded} m` : `${(rounded / 1000).toFixed(1)} km`;
}

export function renderNearby(el, landmarks) {
  reset(el, landmarks == null);
  if (landmarks == null) return el.append(h('h2', 'Nearby'), h('p', 'Looking around…'));
  if (landmarks instanceof Error) return el.append(h('h2', 'Nearby'), h('p', "Couldn't reach Wikipedia just now."));
  if (!landmarks.length) return el.append(h('h2', 'Nearby'), h('p', 'Nothing notable within 100 km. Just you and the weather.'));
  const list = h('ul', null, 'landmarks');
  landmarks.forEach((lm, i) => {
    const item = h('li');
    item.dataset.index = String(i);
    // Same number as this place's dot on the map (only places with a position get one).
    if (lm.lat != null && lm.lng != null) {
      const num = h('span', String(i + 1), 'dot-num');
      num.setAttribute('aria-hidden', 'true');
      item.append(num);
    }
    const link = h('a', lm.title);
    link.href = lm.url;
    link.target = '_blank';
    link.rel = 'noopener';
    item.append(link, h('span', formatDistance(lm.distanceM), 'distance'));
    if (lm.extract) item.append(h('p', lm.extract, 'blurb'));
    list.append(item);
  });
  el.append(h('h2', 'Nearby'), list);
}

/** Highlights the Nearby list item whose map dot is hovered (null clears). */
export function highlightNearby(el, index) {
  for (const li of el.querySelectorAll('li[data-index]')) li.classList.toggle('active', Number(li.dataset.index) === index);
}

function friendlyDate(iso) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'long' })
    .format(new Date(`${iso}T00:00:00Z`));
}

function holidayLine(prefix, holiday, withDate) {
  const p = h('p', `${prefix}: ${holiday.localName}`, 'holiday');
  if (holiday.name && holiday.name !== holiday.localName) p.append(' ', h('span', `(${holiday.name})`, 'secondary'));
  if (withDate) p.append(h('span', friendlyDate(holiday.date), 'when'));
  return p;
}

export function renderHolidays(el, hol, countryName) {
  reset(el, hol == null);
  if (hol == null) return el.append(h('h2', 'Holidays'), h('p', 'Checking the calendar…'));
  if (hol instanceof Error) {
    return el.append(h('h2', 'Holidays'), h('p', hol.kind === 'place' ? "Couldn't work out the country just now." : "Couldn't reach the holiday calendar just now."));
  }
  if (!hol.supported) {
    return el.append(h('h2', 'Holidays'), h('p', countryName ? `No holiday calendar for ${countryName} yet.` : 'No holidays out here.'));
  }
  el.append(h('h2', 'Holidays'));
  if (hol.today) el.append(holidayLine('Today', hol.today, false));
  else if (hol.next) el.append(holidayLine('Next', hol.next, true));
  else el.append(h('p', 'No public holidays coming up.'));
}

export function initSheet(panelEl) {
  const handle = panelEl.querySelector('.sheet-handle');
  if (!handle) return;
  handle.setAttribute('aria-expanded', 'false');
  handle.addEventListener('click', () => {
    const expanded = panelEl.classList.toggle('expanded');
    handle.setAttribute('aria-expanded', String(expanded));
  });
}
