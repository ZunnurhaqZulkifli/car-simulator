// Overlay residual: tick outer ends found in the photo vs in a 1:1 render of the cluster (s_ov.mjs SQ=1), both through
// blobs.mjs. Each photo tick is paired with the nearest render tick; prints rms / max distance in photo px.
// usage: node resid.mjs photo.txt render.txt dx dy rMin rMax   (render.txt in render px; dx dy = the render's origin in photo px)
import fs from 'fs';
const [pf, rf, dx, dy, rMin, rMax] = process.argv.slice(2);
const load = (f, ox, oy) => fs.readFileSync(f, 'utf8').trim().split('\n').map(JSON.parse).filter(o => o.r >= +rMin && o.r <= +rMax && o.a >= 15).map(o => [o.out[0] + ox, o.out[1] + oy]);
const P = load(pf, 0, 0), R = load(rf, +dx, +dy);
const pairs = P.map(p => { const q = R.reduce((b, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < Math.hypot(p[0] - b[0], p[1] - b[1]) ? q : b, R[0]); return [q[0] - p[0], q[1] - p[1]]; }).filter(v => Math.hypot(...v) < 8); // unmatched (needle glare) left out
const d = pairs.map(v => Math.hypot(...v)), mx = pairs.reduce((s, v) => s + v[0], 0)/pairs.length, my = pairs.reduce((s, v) => s + v[1], 0)/pairs.length;
console.log(`mean offset (render - photo) ${mx.toFixed(2)} ${my.toFixed(2)} px`);
console.log(`ticks ${d.length}/${P.length}  rms ${Math.sqrt(d.reduce((s, v) => s + v*v, 0)/d.length).toFixed(2)} px  max ${Math.max(...d).toFixed(2)} px  median ${d.sort((a, b) => a - b)[d.length >> 1].toFixed(2)}`);
