import { getJson } from './http.js';

/** @typedef {import('../hash.js').Spot} Spot */
/** @typedef {{tempC:number, weatherCode:number, windKph:number, timezone:string, utcOffsetSeconds:number}} Weather */

/** @param {Spot} spot @param {{signal?:AbortSignal}} [opts] @returns {Promise<Weather>} */
export async function fetchWeather({ lat, lng }, opts = {}) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,weather_code,wind_speed_10m&timezone=auto`;
  const j = await getJson(url, opts);
  return {
    tempC: j.current.temperature_2m,
    weatherCode: j.current.weather_code,
    windKph: j.current.wind_speed_10m, // Open-Meteo default unit is km/h
    timezone: j.timezone,
    utcOffsetSeconds: j.utc_offset_seconds,
  };
}
