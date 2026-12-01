// weather/sky.js - the weather drawn: rain and snow, the seasons' ground cover, live weather (Open-Meteo), skyTick (sun, sky, fog, lamps, the road's grip); the time & weather menu (\). Uses: car, render, config, weather/state, world, settings, physics, ui, carpage, three.
import * as THREE from 'three';
import { setWet, setRoadMu } from '../physics/tyres.js';
import { gfx } from '../settings.js';
import { scene, camera, sun, hemi } from '../render.js';
import { nightLit } from '../world/lamps.js';
import { lands } from '../world/terrain.js';
import { kMats } from '../world/karak-tiles.js';
import { blob, car, envLit } from '../car/body.js';
import { frame } from '../carpage/frame.js';
import { panelOpen } from '../ui/panel.js';
import { country } from '../config.js';
import { weather, SEASONS, SKIES, sunAt, hhmm, saveWeather } from './state.js';
import { lampPools, lampGlows, nightLamps, nearLightsTick } from '../world/streetlights.js';
// rain (streaks) and snow (flakes): DROPS of them in a BOX x TALL m box that wraps round the camera, each fixed in the
// world as it falls, so they stream past a moving car
export const DROPS = 6000, BOX = 60, TALL = 30, FALL = { rain: 9, snow: 1.1 }, dropAt = Float32Array.from({ length: DROPS * 3 }, (_, i) => Math.random() * (i % 3 === 1 ? TALL : BOX));
export const rain = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(DROPS * 6), 3)),
  new THREE.LineBasicMaterial({ color: 0xaab4c0, transparent: true, opacity: 0.5 }));
export const snow = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(DROPS * 3), 3)),
  new THREE.PointsMaterial({ map: blob('rgba(255,255,255,1)'), size: 0.12, transparent: true, depthWrite: false }));
for (const o of [rain, snow]) o.frustumCulled = false, o.visible = false, scene.add(o);
export let fallT = 0;
export function precipitation(dt) {
  const p = weather.sky === 'rain' ? rain : weather.sky === 'snow' ? snow : null;
  rain.visible = p === rain;
  snow.visible = p === snow;
  if (!p) return;
  const c = camera.position, a = p.geometry.attributes.position.array, drop = FALL[weather.sky] * (fallT += dt), wrap = (v, m) => (v % m + m) % m;
  for (let i = 0, j = 0; i < DROPS; i++) {
    const x = c.x + wrap(dropAt[i * 3] + (p === snow ? Math.sin(fallT * 0.8 + i) * 0.6 : 0) - c.x, BOX) - BOX / 2;
    const y = c.y + wrap(dropAt[i * 3 + 1] - drop - c.y, TALL) - TALL / 2, z = c.z + wrap(dropAt[i * 3 + 2] - c.z, BOX) - BOX / 2;
    a[j++] = x; a[j++] = y; a[j++] = z;
    if (p === rain) a[j++] = x, a[j++] = y + 0.5, a[j++] = z; // a 0.5 m streak
  }
  p.geometry.attributes.position.needsUpdate = true;
}

// the season and snow on the land: the grass (the terrain's, the plain's, the verges', the island's), the trees, and
// the roads - darker wet, greyed by slush in snow - each from its dry summer colour
export const treeMeshes = [];
scene.traverse(o => { if (o.isInstancedMesh && o.geometry.type === 'ConeGeometry') treeMeshes.push(o); });
for (const t of treeMeshes) t.material.color.setHex(0xffffff), t.setColorAt(0, t.material.color); // the colour per tree (and in the shader from the start)
export const greens = [], asphalt = [];
(function sort(o) {
  if (o === car) return;
  const m = o.material, hsl = {};
  if (m?.isMeshLambertMaterial && !m.vertexColors && !m.map && !m.userData.dry) {
    m.color.getHSL(hsl, THREE.SRGBColorSpace);
    const green = hsl.h > 0.2 && hsl.h < 0.42 && hsl.s > 0.12 && hsl.s < 0.45, grey = hsl.s < 0.12 && hsl.l > 0.15 && hsl.l < 0.31;
    if (green || grey) (green ? greens : asphalt).push(m), m.userData.dry = m.color.clone();
  }
  o.children.forEach(sort);
})(scene);
for (const m of kMats.values()) { // (the run's tiles, built later)
  const hsl = {};
  if (!m.isMeshLambertMaterial || m.userData.dry) continue;
  m.color.getHSL(hsl, THREE.SRGBColorSpace);
  const green = hsl.h > 0.2 && hsl.h < 0.42 && hsl.s > 0.12 && hsl.s < 0.45, grey = hsl.s < 0.12 && hsl.l > 0.15 && hsl.l < 0.31;
  if (green || grey) (green ? greens : asphalt).push(m), m.userData.dry = m.color.clone();
}
export const hash = k => { const x = Math.sin(k * 12.9898) * 43758.5453; return x - Math.floor(x); }; // the same tree takes the same colour
export let groundKey = '';
export function groundCover() {
  const key = weather.season + weather.sky;
  if (key === groundKey) return;
  groundKey = key;
  const s = SEASONS[weather.season], snowy = weather.sky === 'snow', grass = new THREE.Color(s.grass), summer = new THREE.Color(SEASONS.summer.grass);
  const cover = new THREE.Color(0xeef1f4), slush = new THREE.Color(0x9a9ea2), shift = new THREE.Color(grass.r / summer.r, grass.g / summer.g, grass.b / summer.b);
  tone.green = m => m.color.copy(m.userData.dry).multiply(shift).lerp(cover, snowy ? 0.9 : 0);
  tone.grey = m => m.color.copy(m.userData.dry).multiplyScalar(weather.sky === 'rain' ? 0.7 : 1).lerp(slush, snowy ? 0.35 : 0);
  greens.forEach(tone.green);
  asphalt.forEach(tone.grey);
  const shade = [snowy ? cover : grass, new THREE.Color(0x7d776e).lerp(cover, snowy ? 0.4 : 0), new THREE.Color(0xf2f4f6)]; // grass, rock, the peaks' snow
  for (const land of lands) { // (core's part, the ring's)
    const kind = land.userData.kind, col = land.geometry.attributes.color;
    for (let i = 0; i < kind.length; i++) col.setXYZ(i, shade[kind[i]].r, shade[kind[i]].g, shade[kind[i]].b);
    col.needsUpdate = true;
  }
  const pal = (snowy ? [0xb8c4c0, 0xa9b8b2, 0x6f8478] : s.trees).map(h => new THREE.Color(h));
  for (const t of treeMeshes) {
    const k0 = t.userData.k0 ?? 0; // (a mesh of the terrain's trees: its first tree's number among them)
    for (let k = 0; k < t.count; k++) t.setColorAt(k, pal[Math.floor(hash(k0 + k) * pal.length)]);
    t.instanceColor.needsUpdate = true;
  }
}
// a material built later (world/stream.js: a streamed piece's): sorted as the page's own, coloured for the weather now
export const tone = { green: () => {}, grey: () => {} }; // (the season's and the sky's: groundCover)
export function groundMat(m) {
  const hsl = {};
  if (!m?.isMeshLambertMaterial || m.vertexColors || m.map || m.userData.dry) return;
  m.color.getHSL(hsl, THREE.SRGBColorSpace);
  const green = hsl.h > 0.2 && hsl.h < 0.42 && hsl.s > 0.12 && hsl.s < 0.45, grey = hsl.s < 0.12 && hsl.l > 0.15 && hsl.l < 0.31;
  if (green || grey) m.userData.dry = m.color.clone(), (green ? greens : asphalt).push(m), tone[green ? 'green' : 'grey'](m);
}
groundCover();

// Live: the country's clock and season (checked each minute) and the weather at its spot (every 15 minutes). A tropical
// country has no winter: Live keeps spring (its sun's 06:30-19:30 is near KL's all year) and its snow codes fall as rain
export const SEASON_OF = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'];
export const wmoSky = c => c <= 1 ? 'clear' : c <= 3 ? 'cloudy' : c === 45 || c === 48 ? 'fog' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'snow' : 'rain';
console.assert(wmoSky(0) === 'clear' && wmoSky(3) === 'cloudy' && wmoSky(48) === 'fog' && wmoSky(61) === 'rain' && wmoSky(73) === 'snow' &&
  wmoSky(86) === 'snow' && wmoSky(95) === 'rain' && wmoSky(81) === 'rain', 'WMO weather codes map to the skies');
export let liveTick = 0, liveAt = -Infinity, liveNote = '';
export function liveSync() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: country.tz, month: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
    .formatToParts(new Date()).map(x => [x.type, +x.value]));
  weather.hour = p.hour + p.minute / 60;
  weather.season = country.tropical ? 'spring' : SEASON_OF[p.month - 1];
  if (performance.now() - liveAt < 15 * 60e3) return;
  liveAt = performance.now();
  fetch(`https://api.open-meteo.com/v1/forecast?latitude=${country.wx[0]}&longitude=${country.wx[1]}&current=weather_code`).then(r => r.json()).then(j => {
    const c = j.current?.weather_code;
    if (!Number.isFinite(c)) throw new Error('no weather_code');
    if (weather.live) weather.sky = country.tropical && wmoSky(c) === 'snow' ? 'rain' : wmoSky(c);
    liveNote = '';
  }).catch(() => { liveNote = 'Live weather unavailable - the sky stays as it is'; }).finally(() => weatherEl.hidden || drawWeatherMenu());
}

// each frame: the clock, then the sun, sky, fog, lights and the falling rain or snow from it
export const NIGHT = new THREE.Color(0x0b1020), DAY = new THREE.Color(0x87a9c9), DUSK = new THREE.Color(0xd9825b), WARM = new THREE.Color(0xffb070),
  MOON = new THREE.Color(0x7080b0), WHITE = new THREE.Color(0xffffff), overcast = new THREE.Color(), wxNow = document.getElementById('wx-now');
export let wxShown = '';
export function skyTick(dt) {
  if (weather.live) { if ((liveTick -= dt) <= 0) liveTick = 60, liveSync(); else weather.hour = (weather.hour + dt / 3600) % 24; }
  else if (weather.run) weather.hour = (weather.hour + dt / 60) % 24; // an hour a minute
  const sk = SKIES[weather.sky], { el, az } = sunAt(weather.season, weather.hour), up = el * Math.PI / 180;
  const d = THREE.MathUtils.smoothstep(el, -6, 12), glow = (1 - Math.min(1, Math.abs(el) / 8)) * (1 - sk.k); // daylight 0-1; the dawn / dusk glow
  sun.position.set(Math.cos(up) * Math.sin(az), Math.sin(up), -Math.cos(up) * Math.cos(az)).multiplyScalar(100); // (real south is -z, west +x)
  sun.intensity = 1.5 * sk.sun * THREE.MathUtils.smoothstep(el, 0, 10);
  sun.color.copy(WHITE).lerp(WARM, 1 - THREE.MathUtils.smoothstep(el, 2, 20));
  hemi.intensity = 2 * Math.max(0.1, d) * (1 - 0.2 * sk.k);
  hemi.color.copy(MOON).lerp(WHITE, d);
  scene.background.copy(NIGHT).lerp(DAY, d).lerp(DUSK, glow * 0.45).lerp(overcast.setHex(sk.tint).multiplyScalar(0.12 + 0.88 * d), sk.k);
  scene.fog.color.copy(scene.background);
  scene.fog.near = sk.fog[0] * gfx.view; // (Settings: view distance)
  scene.fog.far = sk.fog[1] * gfx.view;
  scene.environmentIntensity = 0.05 + 0.95 * d * (1 - 0.5 * sk.k); // no daylight in the paint at night
  for (const [m, k] of envLit) m.envMapIntensity = k * scene.environmentIntensity;
  const lit = 1 - THREE.MathUtils.smoothstep(el, -4, 4); // the street lamps come on round sunset
  for (const o of nightLamps) o.visible = lit > 0.01; // (every piece's heads, pools and halos, the runway's lights)
  lampPools.material.opacity = lampGlows.material.opacity = lit;
  for (const [m, k] of nightLit) m.emissiveIntensity = k * lit;
  nearLightsTick(Math.max(lit, ugLit));
  rain.material.opacity = 0.25 + 0.3 * d;
  setWet(sk.grip);
  setRoadMu(sk.mu);
  groundCover();
  precipitation(dt);
  const shown = `${hhmm(weather.hour)} · ${SEASONS[weather.season].name} · ${sk.name}`;
  if (shown !== wxShown) wxNow.textContent = wxShown = shown;
}

// the menu: the time (each season's dawn and dusk are its own), the clock running or not, the season, the sky, Live
export const weatherEl = document.getElementById('weather'), weatherOpts = document.getElementById('weather-opts'), wxNote = document.getElementById('wx-note');
export const TIMES = [['Dawn', s => s.rise + 0.25], ['Day', () => 13], ['Dusk', s => s.set - 0.25], ['Night', () => 23]];
// the menu's choices, row by row - [set, v, on, name, small] - for it and the phone pad's Weather tab
export function wxMenu() {
  const s = SEASONS[weather.season];
  return { now: wxNow.textContent, note: liveNote || (weather.live ? `Following ${country.place ?? country.city}` : 'A day passes in 24 minutes'), rows: [
    [...TIMES.map(([name, at], n) => ['hour', n, false, name, hhmm(at(s))]), ['run', '', weather.run && !weather.live, 'Clock', weather.live ? 'real time' : weather.run ? 'running' : 'paused']],
    Object.entries(SEASONS).map(([k, v]) => ['season', k, k === weather.season, v.name, v.de]),
    Object.entries(SKIES).map(([k, v]) => ['sky', k, k === weather.sky, v.name, v.de]),
    [['live', '', weather.live, 'Live', `${country.place ?? country.city} now: ${country.name}'s clock, the season, the weather`]]] };
}
export function drawWeatherMenu() {
  const { rows, note } = wxMenu(), b = ([set, v, on, name, small]) => `<button data-set="${set}" data-v="${v}"${on ? ' class="on"' : ''}>${name}<small>${small}</small></button>`;
  weatherOpts.innerHTML = rows.map((r, n) => `<h3>${['Time', 'Season', 'Sky', 'Live weather'][n]}</h3><div class="wx-row">${r.map(b).join('')}</div>`).join('');
  wxNote.textContent = note;
}
// one choice, from the menu or the pad (checked: the pad's comes over the network)
export function pickWeather(set, v) {
  if (!(set === 'live' || set === 'run' || (set === 'hour' && Number.isInteger(+v) && TIMES[+v]) || (set === 'season' && Object.hasOwn(SEASONS, v)) || (set === 'sky' && Object.hasOwn(SKIES, v)))) return;
  if (set === 'live') weather.live = !weather.live, liveTick = 0, liveAt = -Infinity;
  else {
    weather.live = false;
    if (set === 'run') weather.run = !weather.run;
    else weather[set] = set === 'hour' ? TIMES[+v][1](SEASONS[weather.season]) : v;
  }
  saveWeather();
  drawWeatherMenu();
}
export function toggleWeather() {
  weatherEl.hidden = !weatherEl.hidden || panelOpen;
  if (!weatherEl.hidden) drawWeatherMenu();
}
wxNow.addEventListener('click', toggleWeather);
weatherEl.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if ('leave' in b.dataset) { weatherEl.hidden = true; frame.contentWindow.focus(); return; } // its keys work natively again
  pickWeather(b.dataset.set, b.dataset.v);
});
export let ugLit = 0; export const setUgLit = v => (ugLit = v);
