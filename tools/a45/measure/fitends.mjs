// Ellipse / circle fit to the tick marks' OUTER ends (blobs.mjs with a centre), outliers rejected; then each tick's angle
// in the un-squashed frame. usage: node fitends.mjs blobs.txt rMin rMax [minArea]
import fs from 'fs';
import { ellipse, circle } from '../../f80/measure/lib.mjs';
const [file, rMin, rMax, minA = 20] = process.argv.slice(2);
let T = fs.readFileSync(file, 'utf8').trim().split('\n').map(JSON.parse).filter(o => o.r >= +rMin && o.r <= +rMax && o.a >= +minA);
let e;
for (let it = 0; it < 4; it++) { e = ellipse(T.map(o => o.out)); const lim = Math.max(0.6, 2.5 * e.rms); T = T.filter((o, i) => Math.abs(e.res[i]) < lim); }
e = ellipse(T.map(o => o.out)); const c = circle(T.map(o => o.out));
console.log(`n ${T.length} circle ${c.cx.toFixed(2)} ${c.cy.toFixed(2)} R ${c.R.toFixed(2)} rms ${c.rms.toFixed(2)}`);
console.log(`ellipse ${e.cx.toFixed(2)} ${e.cy.toFixed(2)} axes ${e.r1.toFixed(2)} ${e.r2.toFixed(2)} th ${e.th.toFixed(1)} rms ${e.rms.toFixed(2)} ratio ${(Math.min(e.r1, e.r2) / Math.max(e.r1, e.r2)).toFixed(4)}`);
const th = e.th * Math.PI / 180, k = Math.max(e.r1, e.r2) / Math.min(e.r1, e.r2), shortIsR2 = e.r2 < e.r1;
const un = ([x, y]) => { const dx = x - e.cx, dy = y - e.cy; let u = dx * Math.cos(th) + dy * Math.sin(th), v = -dx * Math.sin(th) + dy * Math.cos(th);
  if (shortIsR2) v *= k; else u *= k; return [u * Math.cos(th) - v * Math.sin(th), u * Math.sin(th) + v * Math.cos(th)]; };
const ang = ([dx, dy]) => (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;
const S = process.env.CIRCLE ? ([x, y]) => [x - c.cx, y - c.cy] : un;
for (const o of T) { const a = S(o.out), b = S(o.in); console.log(ang(a).toFixed(2).padStart(7), Math.hypot(...a).toFixed(2), Math.hypot(...b).toFixed(2), o.a); }
