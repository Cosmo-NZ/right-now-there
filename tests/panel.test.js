import { test, expect, beforeEach } from 'vitest';
import { renderFeel, renderFacts, renderNearby, renderHolidays, formatLocalTime, initSheet, highlightNearby, formatDistance } from '../src/panel.js';

let el;
beforeEach(() => {
  document.body.innerHTML = '<section id="s"></section>';
  delete document.body.dataset.phase;
  el = document.getElementById('s');
});

const now = new Date('2026-12-10T06:00:00Z');
const weather = { tempC: -8, weatherCode: 71, windKph: 12, timezone: 'Europe/Oslo', utcOffsetSeconds: 3600 };
const mins = (m) => new Date(now.getTime() + m * 60000);

test('formats local time in Asia/Kathmandu', () =>
  expect(formatLocalTime(new Date('2026-12-10T00:00:00Z'), 'Asia/Kathmandu')).toBe('05:45 Thu · UTC+5:45'));

test('formats local time with a whole-hour offset and UTC itself', () => {
  expect(formatLocalTime(now, 'Europe/Oslo')).toBe('07:00 Thu · UTC+1');
  expect(formatLocalTime(now, 'UTC')).toBe('06:00 Thu · UTC');
  expect(formatLocalTime(now, 'America/New_York')).toBe('01:00 Thu · UTC−5');
});

test('feel sets the line and the phase', () => {
  renderFeel(el, 'Dawn in Tromsø. Light snow drifting down, −8°C.', 'dawn');
  expect(el.textContent).toBe('Dawn in Tromsø. Light snow drifting down, −8°C.');
  expect(document.body.dataset.phase).toBe('dawn');
  expect(el.classList.contains('loading')).toBe(false);
});

test('feel loading keeps its place with a quiet placeholder', () => {
  renderFeel(el, null, null);
  expect(el.classList.contains('loading')).toBe(true);
  const p = el.querySelector('p');
  expect(p.textContent).toBe('Looking…');
  expect(p.getAttribute('aria-hidden')).toBe('true');
  renderFeel(el, 'Dawn in X.', 'dawn');
  expect(el.textContent).toBe('Dawn in X.');
  expect(el.querySelector('[aria-hidden]')).toBeNull();
});

test('facts show temp and sunrise countdown', () => {
  renderFacts(el, weather, { sunrise: mins(160), sunset: mins(500) }, 'C', now);
  expect(el.textContent).toContain('−8°C');
  expect(el.textContent).toContain('light snow');
  expect(el.textContent).toContain('Sunrise in 2h 40m');
  expect(el.textContent).toContain('07:00 Thu · UTC+1');
  expect(el.textContent).toContain('12 km/h');
});

test('facts show sunset in minutes when it comes first', () => {
  renderFacts(el, weather, { sunrise: mins(900), sunset: mins(45) }, 'C', now);
  expect(el.textContent).toContain('Sunset in 45m');
});

test('facts handle polar night (no sun events)', () => {
  renderFacts(el, weather, { sunrise: null, sunset: null }, 'C', now);
  expect(el.textContent).toMatch(/sun/i);
  expect(el.textContent).not.toContain('null');
});

test('facts include a unit toggle showing the other unit', () => {
  renderFacts(el, weather, { sunrise: mins(160), sunset: null }, 'C', now);
  const btn = el.querySelector('[data-unit-toggle]');
  expect(btn.tagName).toBe('BUTTON');
  expect(btn.textContent).toBe('°F');
  renderFacts(el, weather, { sunrise: mins(160), sunset: null }, 'F', now);
  expect(el.querySelector('[data-unit-toggle]').textContent).toBe('°C');
  expect(el.textContent).toContain('18°F');
});

test('facts weather error fallback', () => {
  renderFacts(el, new Error('x'), { sunrise: mins(160), sunset: null }, 'C', now);
  expect(el.textContent).toContain("Couldn't reach the weather just now.");
  expect(el.textContent).toContain('Sunrise in 2h 40m');
});

test('nearby lists landmarks with links and distances', () => {
  renderNearby(el, [
    { title: 'Polaria', distanceM: 800, extract: 'An aquarium.', url: 'https://en.wikipedia.org/wiki/Polaria' },
    { title: 'Arctic <b>Cathedral</b>', distanceM: 2040, extract: 'A church.', url: 'https://en.wikipedia.org/wiki/Arctic_Cathedral' },
  ]);
  const links = el.querySelectorAll('a');
  expect(links.length).toBe(2);
  expect(links[0].target).toBe('_blank');
  expect(links[0].rel).toBe('noopener');
  expect(links[0].href).toBe('https://en.wikipedia.org/wiki/Polaria');
  expect(el.textContent).toContain('800 m');
  expect(el.textContent).toContain('2.0 km');
  expect(el.textContent).toContain('An aquarium.');
  expect(el.querySelector('b')).toBeNull();
  expect(links[1].textContent).toBe('Arctic <b>Cathedral</b>');
});

test('nearby empty fallback', () => {
  renderNearby(el, []);
  expect(el.textContent).toBe('NearbyNothing notable within 100 km. Just you and the weather.');
});

test('nearby error fallback', () => {
  renderNearby(el, new Error('x'));
  expect(el.textContent).toBe("NearbyCouldn't reach Wikipedia just now.");
});

test('holidays unsupported', () => {
  renderHolidays(el, { today: null, next: null, supported: false }, null);
  expect(el.textContent).toBe('HolidaysNo holidays out here.');
  renderHolidays(el, { today: null, next: null, supported: false }, 'Chad');
  expect(el.textContent).toBe('HolidaysNo holiday calendar for Chad yet.');
});

test('holidays today', () => {
  renderHolidays(el, { today: { date: '2026-12-25', localName: 'Første juledag', name: 'Christmas Day', isToday: true }, next: null, supported: true }, 'Norway');
  expect(el.textContent).toContain('Today: Første juledag');
  expect(el.textContent).toContain('Christmas Day');
  renderHolidays(el, { today: { date: '2026-12-25', localName: 'Christmas Day', name: 'Christmas Day', isToday: true }, next: null, supported: true }, 'Ireland');
  expect(el.textContent.match(/Christmas Day/g).length).toBe(1);
});

test('holidays next shows a friendly date', () => {
  renderHolidays(el, { today: null, next: { date: '2026-12-24', localName: 'Julaften', name: 'Christmas Eve', isToday: false }, supported: true }, 'Norway');
  expect(el.textContent).toContain('Next: Julaften');
  expect(el.textContent).toContain('Christmas Eve');
  expect(el.textContent).toContain('24 December');
});

test('loading state', () => {
  for (const render of [
    () => renderFacts(el, null, { sunrise: null, sunset: null }, 'C', now),
    () => renderNearby(el, null),
    () => renderHolidays(el, null, null),
  ]) {
    el.className = '';
    render();
    expect(el.classList.contains('loading')).toBe(true);
  }
  renderNearby(el, []);
  expect(el.classList.contains('loading')).toBe(false);
});

test('sheet handle toggles expanded', () => {
  document.body.innerHTML = '<aside id="panel"><button class="sheet-handle" type="button"></button></aside>';
  const panel = document.getElementById('panel');
  initSheet(panel);
  const handle = panel.querySelector('.sheet-handle');
  expect(handle.getAttribute('aria-expanded')).toBe('false');
  handle.click();
  expect(panel.classList.contains('expanded')).toBe(true);
  expect(handle.getAttribute('aria-expanded')).toBe('true');
  handle.click();
  expect(panel.classList.contains('expanded')).toBe(false);
});

test('formatLocalTime falls back to the UTC offset for an unknown zone', () => {
  const t = new Date('2026-12-10T00:00:00Z');
  expect(formatLocalTime(t, 'Mars/Olympus', 20700)).toBe('05:45 Thu · UTC+5:45');
  expect(formatLocalTime(t, 'Mars/Olympus', -18000)).toBe('19:00 Wed · UTC−5');
  expect(formatLocalTime(t, 'Mars/Olympus', 0)).toBe('00:00 Thu · UTC');
});

test('holidays shows the country wording for a failed place lookup', () => {
  const err = new Error('place lookup failed');
  err.kind = 'place';
  renderHolidays(el, err, null);
  expect(el.textContent).toBe("HolidaysCouldn't work out the country just now.");
});

test('nearby and holidays always keep their headings', () => {
  renderNearby(el, []);
  expect(el.querySelector('h2').textContent).toBe('Nearby');
  renderNearby(el, new Error('x'));
  expect(el.querySelector('h2').textContent).toBe('Nearby');
  renderHolidays(el, { today: null, next: null, supported: false }, null);
  expect(el.querySelector('h2').textContent).toBe('Holidays');
  renderHolidays(el, new Error('x'), null);
  expect(el.querySelector('h2').textContent).toBe('Holidays');
  const err = new Error('p'); err.kind = 'place';
  renderHolidays(el, err, null);
  expect(el.querySelector('h2').textContent).toBe('Holidays');
});

test('distances round before choosing the unit', () => {
  renderNearby(el, [{ title: 'A', distanceM: 999.6, extract: '', url: 'https://x.test/' }]);
  expect(el.textContent).toContain('1.0 km');
  expect(el.textContent).not.toContain('1000 m');
});

test('nearby items are numbered to match their map dots', () => {
  renderNearby(el, [
    { title: 'A', distanceM: 100, extract: '', url: 'https://x/a', lat: 1, lng: 2 },
    { title: 'B', distanceM: 200, extract: '', url: 'https://x/b' },
  ]);
  const items = el.querySelectorAll('li');
  expect(items[0].dataset.index).toBe('0');
  expect(items[0].querySelector('.dot-num').textContent).toBe('1');
  expect(items[1].querySelector('.dot-num')).toBeNull(); // no position, no dot
});

test('highlightNearby marks one list item', () => {
  renderNearby(el, [
    { title: 'A', distanceM: 100, extract: '', url: 'https://x/a', lat: 1, lng: 2 },
    { title: 'B', distanceM: 200, extract: '', url: 'https://x/b', lat: 1, lng: 2 },
  ]);
  highlightNearby(el, 1);
  const items = el.querySelectorAll('li');
  expect([...items].map((li) => li.classList.contains('active'))).toEqual([false, true]);
  highlightNearby(el, null);
  expect(el.querySelectorAll('li.active').length).toBe(0);
  expect(formatDistance(2040)).toBe('2.0 km');
});
