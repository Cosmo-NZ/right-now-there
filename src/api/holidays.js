import { getJson } from './http.js';

/** @typedef {{date:string, localName:string, name:string, isToday:boolean}} Holiday */

async function loadYear(year, code) {
  try {
    return await getJson(`https://date.nager.at/api/v3/PublicHolidays/${year}/${code}`);
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
}

const shape = (h, localDate) => ({ date: h.date, localName: h.localName, name: h.name, isToday: h.date === localDate });

/**
 * @param {string|null} countryCode
 * @param {string} localDate YYYY-MM-DD
 * @returns {Promise<{today: Holiday|null, next: Holiday|null, supported: boolean}>}
 */
export async function fetchHolidays(countryCode, localDate) {
  const none = { today: null, next: null, supported: false };
  if (!countryCode) return none;
  const year = Number(localDate.slice(0, 4));
  const list = await loadYear(year, countryCode);
  if (!Array.isArray(list)) return none;
  // Nager.Date flags regional holidays with global:false; only nationwide ones count.
  const national = list.filter((h) => h.global !== false);
  const sorted = (l) => l.filter((h) => h.global !== false).slice().sort((a, b) => a.date.localeCompare(b.date));
  const today = national.find((h) => h.date === localDate);
  let next = sorted(list).find((h) => h.date > localDate);
  if (!next) {
    const following = await loadYear(year + 1, countryCode);
    next = Array.isArray(following) ? sorted(following).find((h) => h.date > localDate) : undefined;
  }
  return {
    today: today ? shape(today, localDate) : null,
    next: next ? shape(next, localDate) : null,
    supported: true,
  };
}
