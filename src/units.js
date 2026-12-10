const F_REGIONS = new Set(['US', 'LR', 'MM', 'BS', 'BZ', 'KY', 'PW', 'FM', 'MH']);

export function defaultUnit(locale) {
  let region = '';
  try {
    region = new Intl.Locale(locale).maximize().region || '';
  } catch {
    region = String(locale).split('-')[1] || '';
  }
  return F_REGIONS.has(region.toUpperCase()) ? 'F' : 'C';
}

export function formatTemp(tempC, unit) {
  const v = Math.round(unit === 'F' ? (tempC * 9) / 5 + 32 : tempC);
  const s = v < 0 ? `−${-v}` : String(v === 0 ? 0 : v);
  return `${s}°${unit}`;
}
