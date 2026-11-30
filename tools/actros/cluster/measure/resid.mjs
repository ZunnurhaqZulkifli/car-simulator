// node resid.mjs <render.ppm (demo.html shot at DSF so 1 photo px = 4 render px)> <photo x4 ppm (de-rotated)> - how far the
// render's labels and ticks sit from the photo's: each label's ink box (white blobs in its box +-3 px, both images at the
// same 50% threshold) and each dial's pivot / tick angles / radii from the tick-line fit
import fs from 'node:fs';
import { ppm, solve } from '../../../f80/measure/lib.mjs';
const [rf, pf] = process.argv.slice(2), here = new URL('.', import.meta.url).pathname;
const { VB, LABELS, SP, TA, AIR, SP_T, TA_T } = JSON.parse(fs.readFileSync(here + 'labels.json', 'utf8'));
const R = ppm(rf), Ph = ppm(pf);
const rp = (x, y) => R.px((x - VB[0]) * 4, (y - VB[1]) * 4), pp = (x, y) => Ph.px(x * 4, y * 4);
const white = th => ([r, g, b]) => r > th && g > th && b > th;
const box = (px, x0, y0, x1, y1, th) => { let a = [1e9, 1e9, -1e9, -1e9]; for (let y = y0 - 3; y <= y1 + 3; y += 0.25) for (let x = x0 - 3; x <= x1 + 3; x += 0.25) if (white(th)(px(x, y))) { a = [Math.min(a[0], x), Math.min(a[1], y), Math.max(a[2], x + 0.25), Math.max(a[3], y + 0.25)]; } return a; };
let se = 0, n = 0;
console.log('label        dx0    dy0    dx1    dy1   (render - photo box, photo px)');
for (const [t, w, x0, y0, x1, y1] of LABELS) {
  if (t === 'SERVICES' || t === 'min' || t === 'x100' || t === 'bar' || t === 'P 10.0' || t === 'km/h') continue; // (glare / text runs into neighbours)
  const a = box(rp, x0, y0, x1, y1, 165), b = box(pp, x0, y0, x1, y1, 150);
  const d = [a[0] - b[0], a[1] - b[1], a[2] - b[2], a[3] - b[3]];
  d.forEach(v => { se += v * v; n++; });
  console.log(t.padEnd(10), d.map(v => v.toFixed(2).padStart(6)).join(' '));
}
console.log('label edges rms', Math.sqrt(se / n).toFixed(2), 'px');
// ticks: the render's tick lines, fitted like the photo's (pivot.mjs) - the needles left out by their colour
const ticks = (px, c, rIn, rOut, vals, angle, th) => vals.map(v => {
  const a = angle(v) * Math.PI / 180, ux = Math.sin(a), uy = -Math.cos(a); let sx = 0, sy = 0, m = 0, r0 = 1e9, r1 = -1e9;
  for (let r = rIn - 2; r <= rOut + 2; r += 0.25) for (let o = -3; o <= 3; o += 0.25) { const x = c.cx + ux * r - uy * o, y = c.cy + uy * r + ux * o, q = px(x, y);
    if (white(th)(q) && !(q[0] > q[2] + 60)) { sx += x; sy += y; m++; r0 = Math.min(r0, r); r1 = Math.max(r1, r); } }
  return { v, x: sx / m, y: sy / m, r0, r1 }; });
const tab = T => v => { for (let i = 1; i < T.length; i++) if (v <= T[i][0]) return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * (v - T[i - 1][0]) / (T[i][0] - T[i - 1][0]); };
for (const [name, c, vals, T] of [['speedo', SP, [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140], SP_T], ['tach', TA, Array.from({ length: 29 }, (_, i) => i + 1), TA_T]]) {
  const A = ticks(rp, c, 43.3, 56, vals, tab(T), 165), B = ticks(pp, c, 43.3, 56, vals, tab(T), 150);
  const ang = (o) => Math.atan2(o.x - c.cx, -(o.y - c.cy)) * 180 / Math.PI;
  const dA = A.map((o, i) => ang(o) - ang(B[i])), dOut = A.map((o, i) => o.r1 - B[i].r1), dIn = A.map((o, i) => o.r0 - B[i].r0);
  const rms = l => Math.sqrt(l.filter(Number.isFinite).reduce((s, v) => s + v * v, 0) / l.filter(Number.isFinite).length).toFixed(2);
  console.log(name, 'tick angle rms', rms(dA), 'deg (x r 50 =', (rms(dA) * 50 * Math.PI / 180).toFixed(2), 'px), outer end rms', rms(dOut), 'px, inner', rms(dIn), 'px');
  console.log('  per tick dAngle:', dA.map(v => v.toFixed(1)).join(' '));
}
