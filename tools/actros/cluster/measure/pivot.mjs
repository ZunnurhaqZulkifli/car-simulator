// A dial's pivot: the point nearest (least squares) to every tick's long axis - ticks are radial. Then each tick's
// angle (deg clockwise from 12 o'clock) and its inner / outer radius from that pivot, in photo px (x4 / 4).
// usage: node blobs.mjs ... | node pivot.mjs "x,y;x,y;..." (the ticks' x4 centroids, ~3 px tolerance) [labels]
import fs from 'fs';
import { solve } from '../../../f80/measure/lib.mjs';
const B = fs.readFileSync(0, 'utf8').trim().split('\n').map(JSON.parse);
const want = process.argv[2].split(';').map(s => s.split(',').map(Number)), labels = (process.argv[3] || '').split(',');
const T = want.map(([x, y]) => B.find(o => Math.hypot(o.x - x, o.y - y) < 4)).filter(Boolean);
if (T.length !== want.length) throw new Error('missing ticks: ' + want.filter(([x, y]) => !B.find(o => Math.hypot(o.x - x, o.y - y) < 4)).join(' '));
const fit = list => { const A = [[0, 0], [0, 0]], b = [0, 0]; // sum over lines of (I - u u^T)(p - c)
  for (const o of list) { const n = [-o.uy, o.ux], w = o.len; for (let i = 0; i < 2; i++) { for (let j = 0; j < 2; j++) A[i][j] += w * n[i] * n[j]; b[i] += w * n[i] * (n[0] * o.x + n[1] * o.y); } }
  return solve(A, b); };
const [px, py] = fit(T);
const rms = Math.sqrt(T.reduce((s, o) => s + ((o.x - px) * -o.uy + (o.y - py) * o.ux) ** 2, 0) / T.length);
console.log(`pivot x4 ${px.toFixed(2)} ${py.toFixed(2)} = photo ${(px / 4).toFixed(3)} ${(py / 4).toFixed(3)}  line rms ${(rms / 4).toFixed(3)} photo px`);
T.forEach((o, k) => { const r = e => Math.hypot(e[0] - px, e[1] - py), [a, b] = r(o.e0) > r(o.e1) ? [o.e0, o.e1] : [o.e1, o.e0];
  const deg = (Math.atan2(o.x - px, -(o.y - py)) * 180 / Math.PI + 360) % 360;
  console.log((labels[k] ?? k).toString().padStart(4), 'deg', (deg > 180 ? deg - 360 : deg).toFixed(2).padStart(8), 'rOut', (r(a) / 4).toFixed(2), 'rIn', (r(b) / 4).toFixed(2), 'wid', (o.wid / 4).toFixed(2)); });
