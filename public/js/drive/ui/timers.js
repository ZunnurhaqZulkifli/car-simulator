// ui/timers.js - the Nordschleife lap timer and its leaderboard, the drift mode switch on the HUD, the drag strip timer. Uses: roads, config, cars, physics, state, ui/map, three.
import * as THREE from 'three';
import { CARS } from '../cars/index.js';
import { CAR } from '../config.js';
import { driftOnEl, driftMode, setDriftMode } from '../physics/tyres.js';
import { nearestSample } from '../roads/core.js';
import { NR, RIG, tNR, DRAG } from '../world/country.js';
import { state } from '../state.js';
import { mapView } from './map.js';
// Nordschleife lap timer (/ turns it on and off; this browser remembers that, and each car's best lap): it follows
// the car along the track and times a lap from the start line round to it again, past a third and two thirds of the
// way in that order. A lap through the pit lane counts; 30 m off the track (the pit garage), or a teleport, calls it
// off. Timed on the drive's own clock, the moment over the line found between frames
export const lapEl = document.getElementById('laptime'), lapNow = document.getElementById('lap-now'), lapLast = document.getElementById('lap-last'), lapBest = document.getElementById('lap-best');
export const LINE = NR?.P[RIG], LINE_T = NR && new THREE.Vector2(tNR.x, tNR.z).normalize(); // (the country's Nordschleife: Germany's - none, and the timer never shows)
export const lap = { on: true, best: {}, clock: 0, i: -1, s: 0, start: null, thirds: 0, look: 0, shown: '' };
try { lap.on = localStorage.getItem('drive-laptimer') !== 'off'; lap.best = JSON.parse(localStorage.getItem('drive-ring-best')) || {}; } catch {}
export const lapFmt = (t, dp = 3) => { const k = 10 ** dp, u = Math.floor(t * k), m = Math.floor(u / (60 * k)); return `${m}:${(u / k - m * 60).toFixed(dp).padStart(dp + 3, '0')}`; };
console.assert(lapFmt(478.4129) === '7:58.412' && lapFmt(65.05, 1) === '1:05.0' && lapFmt(59.9999) === '0:59.999', 'lap times read m:ss.mmm');
lapBest.textContent = lap.best[CAR.page] ? lapFmt(lap.best[CAR.page]) : '-';
// the leaderboard under it: every drivable car with its best lap (this browser's), fastest first, then the ones
// still without a lap; the car being driven in blue
export const lapBoard = document.getElementById('lap-board');
export function drawLapBoard() {
  const cars = [...new Map(Object.values(CARS).map(c => [c.page, c])).values()]
    .sort((a, b) => (lap.best[a.page] ?? Infinity) - (lap.best[b.page] ?? Infinity) || 0);
  lapBoard.replaceChildren(...cars.map((c, n) => {
    const li = document.createElement('li'), t = lap.best[c.page], el = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
    li.className = (c.page === CAR.page ? 'me' : '') + (t ? '' : ' none');
    li.append(el('small', t ? n + 1 : ''), el('em', c.name), el('i', t ? lapFmt(t) : '-'));
    li.title = c.name;
    return li;
  }));
}
drawLapBoard();
document.getElementById('lap-on').textContent = lap.on ? 'on' : 'off';
export function lapReset() { lap.i = -1; lap.start = null; }
driftOnEl.textContent = driftMode ? 'on' : 'off';
driftOnEl.addEventListener('click', () => setDriftMode(!driftMode));
export function setLapTimer(on) {
  lap.on = on;
  lapReset();
  try { localStorage.setItem('drive-laptimer', on ? 'on' : 'off'); } catch {}
  document.getElementById('lap-on').textContent = on ? 'on' : 'off';
}
// the drag strip's timer: from crossing its start line northbound in either lane to crossing the finish, each crossing
// timed between frames; the time and the speed at the line, the best per car (this browser)
export const drag = { t: -1, z: 0, shown: 0 }, dragEl = document.getElementById('drag'), dragNow = document.getElementById('drag-now');
export let dragBest = {};
try { dragBest = JSON.parse(localStorage.getItem('drive-drag-best')) || {}; } catch {}
document.getElementById('drag-best').textContent = dragBest[CAR.page]?.toFixed(3) ?? '-';
export function dragTimer(dt) {
  if (!DRAG) return; // (a country with no drag strip)
  const lane = Math.abs(state.x - DRAG.x) < 7, z = state.z, past = line => (z - line) / (z - drag.z); // the share of this frame past the line
  if (drag.t >= 0) drag.t += dt;
  if (lane && drag.z < DRAG.z0 && z >= DRAG.z0) drag.t = dt * past(DRAG.z0);
  else if (drag.t >= 0 && lane && drag.z < DRAG.z1 && z >= DRAG.z1) {
    const t = drag.t - dt * past(DRAG.z1), best = Math.min(t, dragBest[CAR.page] ?? Infinity);
    document.getElementById('drag-last').textContent = `${t.toFixed(3)} s · ${Math.round(state.speed * 3.6)} km/h`;
    document.getElementById('drag-best').textContent = best.toFixed(3);
    try { localStorage.setItem('drive-drag-best', JSON.stringify(dragBest = { ...dragBest, [CAR.page]: best })); } catch {}
    dragNow.textContent = t.toFixed(3);
    drag.t = -1;
    drag.shown = 10;
  } else if (drag.t >= 0 && (!lane || z < drag.z || drag.t > 60)) drag.t = -1, dragNow.textContent = '-.---'; // off the strip, backing up, or given up
  drag.z = z;
  if (drag.t >= 0) dragNow.textContent = drag.t.toFixed(3), drag.shown = 10;
  dragEl.hidden = (drag.shown -= dt) <= 0;
}
export function lapTimer(dt) {
  lap.clock += dt;
  lapEl.hidden = !lap.on || mapView.at?.name !== 'Nordschleife';
  if (lapEl.hidden) return lapReset();
  const N = NR.N, along = () => (state.x - LINE.x) * LINE_T.x + (state.z - LINE.z) * LINE_T.y; // + past the line
  if (lap.i < 0) { // finding the car on the track, 4 times a second
    if ((lap.look -= dt) > 0) return;
    lap.look = 0.25;
    const i = nearestSample(NR, state.x, state.z);
    if (Math.hypot(NR.P[i].x - state.x, NR.P[i].z - state.z) > 30) return;
    lap.i = i;
    lap.s = along();
  }
  let i = lap.i, near = Infinity;
  for (let k = lap.i - 20; k <= lap.i + 60; k++) { const j = (k + N) % N, e = (NR.P[j].x - state.x) ** 2 + (NR.P[j].z - state.z) ** 2; if (e < near) near = e, i = j; }
  if (near > 30 * 30) return lapReset();
  lap.i = i;
  const d = (i - RIG + N) % N, s = along();
  if (Math.abs(d - N / 3) < 30) lap.thirds |= 1;
  if (Math.abs(d - 2 * N / 3) < 30) lap.thirds |= (lap.thirds & 1) * 2; // only after the first
  if (lap.s < 0 && s >= 0 && (d < 60 || d > N - 60)) { // over the line
    const at = lap.clock - dt * s / (s - lap.s);
    if (lap.start !== null && lap.thirds === 3) lapDone(at - lap.start);
    lap.start = at;
    lap.thirds = 0;
  }
  lap.s = s;
  const text = lap.start === null ? '-:--.-' : lapFmt(lap.clock - lap.start, 1);
  if (text !== lap.shown) lapNow.textContent = lap.shown = text;
}
export function lapDone(t) {
  const best = !(lap.best[CAR.page] <= t);
  lapLast.textContent = lapFmt(t);
  lapLast.classList.toggle('best', best);
  if (!best) return;
  lap.best[CAR.page] = t;
  lapBest.textContent = lapFmt(t);
  try { localStorage.setItem('drive-ring-best', JSON.stringify(lap.best)); } catch {}
  drawLapBoard();
}
