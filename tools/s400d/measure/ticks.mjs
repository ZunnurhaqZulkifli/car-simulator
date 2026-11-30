// Tick fit for one W222 dial: blobs.mjs outputs (several thresholds) merged, the scale's ticks picked by radius / size,
// an ellipse fitted to their OUTER ends (perspective squash), then every tick's angle in the un-squashed frame.
// usage: node ticks.mjs cx cy rMin rMax "a0-a1,a2-a3" blobsA.txt [blobsB.txt ...]   (angle ranges in raw degrees to KEEP)
import fs from 'fs';
import { ellipse } from '../../f80/measure/lib.mjs';
const [cx, cy, rMin, rMax, keep, ...files] = process.argv.slice(2);
const ranges = keep.split(',').map(s => s.split(':').map(Number));
const inR = d => ranges.some(([a, b]) => a <= b ? d >= a && d <= b : d >= a || d <= b);
let T = [];
for (const f of files) for (const o of fs.readFileSync(f, 'utf8').trim().split('\n').map(JSON.parse)) {
  if (!(o.a >= 25 && o.a <= 260 && o.len >= 11 && o.len <= 26)) continue;
  const dx = o.x - cx, dy = o.y - cy, r = Math.hypot(dx, dy), d = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;
  if (r < +rMin || r > +rMax || !inR(d)) continue;
  if (T.some(t => Math.hypot(t.x - o.x, t.y - o.y) < 4)) continue;
  T.push(o);
}
let e;
for (let it = 0; it < 5; it++) { e = ellipse(T.map(o => o.out)); const lim = Math.max(0.9, 2.5 * e.rms); T = T.filter((o, i) => Math.abs(e.res[i]) < lim); }
e = ellipse(T.map(o => o.out));
console.log(`n ${T.length} ellipse c ${e.cx.toFixed(2)} ${e.cy.toFixed(2)} axes ${e.r1.toFixed(2)} ${e.r2.toFixed(2)} th ${e.th.toFixed(2)} rms ${e.rms.toFixed(2)} ratio ${(Math.min(e.r1, e.r2) / Math.max(e.r1, e.r2)).toFixed(4)}`);
const th = e.th * Math.PI / 180, k = Math.max(e.r1, e.r2) / Math.min(e.r1, e.r2), shortIsR2 = e.r2 < e.r1;
export const un = ([x, y]) => { const dx = x - e.cx, dy = y - e.cy; let u = dx * Math.cos(th) + dy * Math.sin(th), v = -dx * Math.sin(th) + dy * Math.cos(th);
  if (shortIsR2) v *= k; else u *= k; return [u * Math.cos(th) - v * Math.sin(th), u * Math.sin(th) + v * Math.cos(th)]; };
const ang = ([dx, dy]) => (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;
const rows = T.map(o => { const a = un(o.out), b = un(o.in), c = un([o.x, o.y]); return { deg: ang(c), rOut: Math.hypot(...a), rIn: Math.hypot(...b), a: o.a, out: o.out, in: o.in }; }).sort((p, q) => ((p.deg + 180) % 360) - ((q.deg + 180) % 360));
for (const r of rows) console.log(r.deg.toFixed(2).padStart(7), r.rOut.toFixed(1), r.rIn.toFixed(1), r.a);
fs.writeFileSync(process.env.OUT || '/dev/null', JSON.stringify({ e, rows }));
