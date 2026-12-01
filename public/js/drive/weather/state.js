// weather/state.js - time and weather: SEASONS, SKIES, the weather picked (hour, season, sky; kept by this browser and ?hour= / ?season= / ?sky=), sunAt. Uses: config.
import '../world/country.js'; // (after the country's world, as when drive.html was one script)
import { query } from '../config.js';
// Time of day, the season and the weather. \ (or the clock in the help line) opens their menu; this browser remembers
// them, and ?hour= ?season= ?sky= set them for a probe. A day passes in 24 minutes - or at the real pace with Live, which
// also takes the country's clock, the season from the date and the sky from its weather now (Open-Meteo, every 15 min). The
// set of lights never changes (the headlights are only dark while they're off), so no shader is rebuilt mid-drive
export const SEASONS = { // sunrise and sunset at the Ring (h, on German clocks), the noon sun's height there (°, 50° N), the grass, the trees
  spring: { name: 'Spring', de: 'Frühling', rise: 6.5, set: 19.5, noon: 40, grass: 0x6a9a4a, trees: [0x3f7a34, 0x4f8a3a, 0x2f5a2a] },
  summer: { name: 'Summer', de: 'Sommer', rise: 5.3, set: 21.5, noon: 62, grass: 0x5a7a4a, trees: [0x2f5a2a, 0x2a5226, 0x355f2d] },
  autumn: { name: 'Autumn', de: 'Herbst', rise: 7.3, set: 18.5, noon: 30, grass: 0x7a7548, trees: [0x2f5a2a, 0x2a4f27, 0x2f5a2a, 0xc0622a, 0xd8a03a, 0x9c3b22] }, // the firs stay green
  winter: { name: 'Winter', de: 'Winter', rise: 8.3, set: 16.5, noon: 16, grass: 0x66705a, trees: [0x26402a, 0x2b4530] },
};
export const SKIES = { // tint: the overcast it greys to (by k), sun: the sunlight let through, fog: near / far (m), grip: the road's (mu: for the drift model)
  clear: { name: 'Clear', de: 'Sonnig', tint: 0x87a9c9, k: 0, sun: 1, fog: [150, 1600], grip: 1, mu: 1 },
  cloudy: { name: 'Cloudy', de: 'Bewölkt', tint: 0x9aa3ab, k: 0.7, sun: 0.35, fog: [120, 1300], grip: 1, mu: 1 },
  rain: { name: 'Rain', de: 'Regen', tint: 0x6f777f, k: 0.85, sun: 0.2, fog: [60, 600], grip: 0.72, mu: 0.65 },
  fog: { name: 'Fog', de: 'Nebel', tint: 0xb8bdc2, k: 0.95, sun: 0.15, fog: [10, 180], grip: 0.95, mu: 1 },
  snow: { name: 'Snow', de: 'Schnee', tint: 0xc8ccd2, k: 0.85, sun: 0.3, fog: [40, 450], grip: 0.38, mu: 0.28 },
};
export const weather = { hour: 13, season: 'summer', sky: 'clear', live: false, run: true };
try { Object.assign(weather, JSON.parse(localStorage.getItem('drive-weather'))); } catch {}
for (const k of ['hour', 'season', 'sky']) if (query.has(k)) weather[k] = k === 'hour' ? +query.get(k) : query.get(k), weather.live = false;
weather.hour = ((+weather.hour || 0) % 24 + 24) % 24;
if (!SEASONS[weather.season]) weather.season = 'summer';
if (!SKIES[weather.sky]) weather.sky = 'clear';
export const saveWeather = () => { try { localStorage.setItem('drive-weather', JSON.stringify(weather)); } catch {} };
addEventListener('pagehide', saveWeather);
export const hhmm = h => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')}`;

// the sun at hour h: its height (°) up from sunrise to noon's and down to sunset, then below the horizon - lowest at
// midnight, as far down as noon's is short of 80° - and az, round from south (0) towards west (+)
export function sunAt(season, h) {
  const s = SEASONS[season], day = s.set - s.rise, f = (h - s.rise) / day;
  if (f >= 0 && f <= 1) return { el: s.noon * Math.sin(Math.PI * f), az: (f - 0.5) * Math.PI };
  const g = ((h - s.set) % 24 + 24) % 24 / (24 - day);
  return { el: -(80 - s.noon) * Math.sin(Math.PI * g), az: Math.PI / 2 + g * Math.PI };
}
console.assert(sunAt('summer', 13.4).el > 55 && sunAt('winter', 12.4).el < 20 && sunAt('summer', 2).el < -6 && sunAt('winter', 17).el < 0 &&
  Math.abs(sunAt('spring', 6.5).az + Math.PI / 2) < 1e-9, 'the sun: high on a summer noon, low in winter, down at night, rising in the east');
