// ui/telemetry.js - the telemetry panel: g-meter, pedals, temperatures, worn parts (drawTele, drawWear). Uses: physics/tyres, car/suspension, state, ui/panel, carpage/frame.
import '../world/terrain.js'; // (after its top-level await, as when drive.html was one script)
import { GRIP, roadGrip } from '../physics/tyres.js';
import { state } from '../state.js';
import { carPage } from '../carpage/frame.js';
import { panelOpen } from './panel.js';
import { sprung } from '../car/suspension.js';
// the worn-parts diagram, from the car page's servicing parts (0 as new .. 100 worn out): every Servicing group not
// drawn on its own is under the bonnet. A part tuned out of the car (catless, DPF delete) doesn't count
export const WEAR_OF = { 'Wheels & tyres': 'tyres', Brakes: 'brakes', Chassis: 'springs', Drivetrain: 'drivetrain' };
export const wearEls = [...document.querySelectorAll('#wear [data-wear]')];
export const tEl = Object.fromEntries(['tc', 'slip', 'lat', 'lon', 'peak', 'thr', 'brk', 'worst', 'oil', 'cool', 'brake', 'boost'].map(k => [k, document.getElementById('t-' + k)]));
export const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
export function drawWear(parts = []) {
  const worst = {};
  let top;
  for (const p of parts) {
    if (/^(Removed|Not fitted)$/.test(p.read?.(p.value))) continue;
    const k = WEAR_OF[p.group] || 'engine';
    worst[k] = Math.max(worst[k] || 0, p.value);
    if (!top || p.value > top.value) top = p;
  }
  for (const el of wearEls) {
    const v = Math.round(Math.min(100, worst[el.dataset.wear] || 0));
    if (el.wear === v) continue;
    el.wear = v;
    el.style.color = `hsl(0 ${v}% ${100 - v / 2}%)`; // white, through pink, to full red
  }
  put(tEl.worst, !top ? '' : top.value < 1 ? 'All parts as new' : `${top.label} ${Math.round(top.value)}%`);
}
// the g-g circle: the load the driver feels, from the body's own load transfer (sprung) - braking throws the dot up,
// pulling away down, a left-hander out to the right. Rings every 0.5 g, the dashed one the tyres' grip; the trail is
// the last 1.5 s, the peaks this drive's (not a wall's jolt). The rings, axes and labels are drawn once (ggBack)
export const GG = 200, G_MAX = Math.max(1.5, Math.ceil(GRIP / 9.81 * 2) / 2), GRIP_G = GRIP / 9.81, GG_R = GG / 2 - 6, GG_S = GG_R / G_MAX;
export const gg = document.getElementById('t-gg').getContext('2d'), ggBack = document.createElement('canvas').getContext('2d');
gg.canvas.width = gg.canvas.height = ggBack.canvas.width = ggBack.canvas.height = GG * devicePixelRatio;
{
  const c = ggBack, R = GG_R, s = GG_S;
  c.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, GG / 2 * devicePixelRatio, GG / 2 * devicePixelRatio); // from the middle
  c.lineWidth = 1;
  for (let r = 0.5; r <= G_MAX; r += 0.5) {
    c.strokeStyle = r % 1 ? 'rgba(255, 255, 255, .07)' : 'rgba(255, 255, 255, .2)';
    c.beginPath(); c.arc(0, 0, r * s, 0, Math.PI * 2); c.stroke();
  }
  c.strokeStyle = 'rgba(255, 255, 255, .1)';
  c.beginPath(); c.moveTo(-R, 0); c.lineTo(R, 0); c.moveTo(0, -R); c.lineTo(0, R); c.stroke();
  c.setLineDash([3, 4]);
  c.strokeStyle = 'rgba(255, 176, 32, .6)';
  c.beginPath(); c.arc(0, 0, GRIP_G * s, 0, Math.PI * 2); c.stroke();
  c.font = '600 9px system-ui, sans-serif';
  c.fillStyle = 'rgba(255, 255, 255, .4)';
  c.textAlign = 'right'; // along the right-hand axis, inside each whole-g ring
  c.textBaseline = 'bottom';
  for (let r = 1; r <= G_MAX; r++) c.fillText(r + 'g', r * s - 3, -2);
  c.textAlign = 'center';
  c.textBaseline = 'top';
  c.fillText('BRAKE', 0, -R + 2);
  c.textBaseline = 'bottom';
  c.fillText('ACCEL', 0, R - 2);
}
export const ggDot = (x, y, r) => { gg.moveTo(x + r, y); gg.arc(x, y, r, 0, Math.PI * 2); };
export const tele = { trail: [], lat: 0, brk: 0, acc: 0, quiet: 0, boost: 0, slow: 0 };
export const heat = (t, cold, warm, hot) => t < cold ? '#5aa9ff' : t >= hot ? '#ff4d3d' : t >= warm ? '#ffb020' : '#e9edf2'; // cold, fine, warm, too hot
export function tile(el, text, frac, color) { // one temperature: its value, a bar along its range, coloured by how hot it is
  el.hidden = text === undefined;
  if (el.hidden || el.dataset.v === text + color) return;
  el.dataset.v = text + color;
  el.querySelector('b').textContent = text;
  el.style.setProperty('--p', Math.round(Math.max(0, Math.min(1, frac || 0)) * 100) + '%');
  el.style.setProperty('--c', color);
}
export function pedal(el, f) {
  const v = Math.max(0, Math.min(1, f || 0)).toFixed(2);
  if (el.v !== v) el.style.transform = `scaleY(${el.v = v})`;
}
export function drawTele(w, dt) {
  const now = performance.now(), gx = sprung.side / 9.81, gy = sprung.accel / 9.81, g = Math.hypot(gx, gy), clip = Math.min(1, G_MAX / g);
  if (state.hit) tele.quiet = 0.8; // a knock on a wall jolts the eased accel far past anything the tyres can do
  if ((tele.quiet -= dt) <= 0 && !panelOpen && g < G_MAX) {
    tele.lat = Math.max(tele.lat, Math.abs(gx));
    tele.brk = Math.max(tele.brk, -gy);
    tele.acc = Math.max(tele.acc, gy);
  }
  const s = GG_S, dpr = devicePixelRatio, dx = gx * clip * s, dy = gy * clip * s, trail = tele.trail;
  if (!trail.length || now - trail.at(-1)[2] >= 33) trail.push([dx, dy, now]); // ~30 points a second, whatever the frame rate
  while (now - trail[0][2] > 1500) trail.shift();
  gg.setTransform(1, 0, 0, 1, 0, 0);
  gg.clearRect(0, 0, gg.canvas.width, gg.canvas.height);
  gg.drawImage(ggBack.canvas, 0, 0);
  gg.setTransform(dpr, 0, 0, dpr, GG / 2 * dpr, GG / 2 * dpr);
  gg.lineWidth = 2;
  gg.strokeStyle = '#5aa9ff';
  for (let i = 0; i < trail.length; i++) { // fading with age, the last stretch on to the dot
    const [ax, ay, at] = trail[i], b = trail[i + 1];
    gg.globalAlpha = 0.8 * (1 - (now - at) / 1500);
    gg.beginPath(); gg.moveTo(ax, ay); gg.lineTo(b ? b[0] : dx, b ? b[1] : dy); gg.stroke();
  }
  gg.globalAlpha = 1;
  gg.fillStyle = '#ffb020';
  gg.beginPath(); ggDot(tele.lat * s, 0, 2.5); ggDot(-tele.lat * s, 0, 2.5); ggDot(0, -tele.brk * s, 2.5); ggDot(0, tele.acc * s, 2.5); gg.fill();
  const use = g / roadGrip(Math.abs(state.speed)); // how much of the tyres' grip it's using (on this road, the tuned car, its downforce)
  gg.fillStyle = use > 0.95 ? '#ff4d3d' : use > 0.8 ? '#ffb020' : '#fff';
  gg.beginPath(); ggDot(dx, dy, 6); gg.fill();
  pedal(tEl.thr, carPage.throttle);
  pedal(tEl.brk, carPage.braking / 100);
  tEl.tc.classList.toggle('on', carPage.tc);
  tEl.slip.classList.toggle('on', carPage.spin > 0.25);
  if ((tele.slow -= dt) > 0) return;
  tele.slow = 0.1; // the numbers and the parts ten times a second: as readable, without relaying the panel out every frame
  drawWear(w.CarService?.parts);
  put(tEl.lat, Math.abs(gx).toFixed(2));
  put(tEl.lon, (Math.round(gy * 100) / 100 || 0).toFixed(2));
  put(tEl.peak, `Max  ${tele.lat.toFixed(2)} lat  ·  ${tele.brk.toFixed(2)} brake  ·  ${tele.acc.toFixed(2)} accel`);
  const oil = w.CarDyno?.ch?.oil, cool = carPage.coolant, disc = w.CarService?.brakeTemp?.(), fade = w.CarService?.brakeFade?.() ?? 450;
  const deg = t => t == null ? '–' : `${Math.round(t)}`;
  tile(tEl.oil, deg(oil), (oil - 30) / 130, heat(oil, 80, 130, 145));
  tile(tEl.cool, deg(cool), (cool - 30) / 100, heat(cool, 70, 108, 118));
  tile(tEl.brake, deg(disc), disc / (fade + 200), heat(disc, 150, fade - 80, fade)); // cold race pads bite less; past fade they go off
  tele.boost = Math.max(tele.boost, carPage.boost || 0); // shown once the car has made any (no tile on a car without a turbo)
  tile(tEl.boost, tele.boost > 0.1 ? Math.max(0, carPage.boost).toFixed(2) : undefined, carPage.boost / tele.boost, '#e9edf2');
}
