// node tools/m140/rhd-wheel.mjs <in.glb> <out.glb> [reach = 0.8] [raise = 0.045] - the M140i model is right-hand drive as built (its own wheel and
// binnacle on -x); the 320d wheel fitted for it (wheel.mjs) went in on the left, for the old mirrored cabin. Moves it across
// and deletes the interior's pieces centred within reach x the wheel's width of it (its own low-poly wheel, and the column shroud that rose over the cluster)
import { readGlb, writeGlb, meshNodes } from '../rs6/drive/glb.mjs';
const [src, out, reach = 0.8, raise = 0.045] = process.argv.slice(2), { json, bin } = readGlb(src);
const n = json.nodes.findIndex(x => x.name === 'cabin_steering'), nodes = meshNodes(json, bin);
const box = pts => { const lo = [Infinity, Infinity, Infinity], hi = lo.map(v => -v); for (const q of pts) for (let a = 0; a < 3; a++) lo[a] = Math.min(lo[a], q[a]), hi[a] = Math.max(hi[a], q[a]); return [lo, hi]; };
const of = (p, i) => [p.pos[3 * i], p.pos[3 * i + 1], p.pos[3 * i + 2]];
const wheel = box(nodes.filter(m => json.nodes[n].children.includes(m.node)).flatMap(m => m.prims.flatMap(p => Array.from({ length: p.pos.length / 3 }, (_, i) => of(p, i)))));
if (wheel[0][0] + wheel[1][0] < 0) throw new Error('already on the right');
json.nodes[n].matrix[12] -= wheel[0][0] + wheel[1][0]; // its centre x to -x (the model is centred on x = 0)
const at = [-(wheel[0][0] + wheel[1][0]) / 2, (wheel[0][1] + wheel[1][1]) / 2, (wheel[0][2] + wheel[1][2]) / 2], r = reach * (wheel[1][0] - wheel[0][0]);
// raised (car metres, the car 4.324 m long) to sit like the other cars: hood - wheel centre 0.14 m, as the M5, F80 and X3
const zs = nodes.flatMap(m => m.prims.flatMap(p => p.pos.filter((_, i) => i % 3 === 2))), zSpan = Math.max(...zs) - Math.min(...zs);
json.nodes[n].matrix[13] += raise * zSpan / 4.324;
// the interior's connected pieces (welded by position); drop the ones centred near the wheel
const m = nodes.find(x => /^i:Interior/.test(x.name)), p = m.prims[0], nv = p.pos.length / 3, par = [...Array(nv).keys()], weld = new Map();
const f = x => par[x] === x ? x : (par[x] = f(par[x])), join = (a, b) => { par[f(a)] = f(b); };
for (let i = 0; i < nv; i++) { const k = of(p, i).map(v => Math.round(v * 1e6)).join(); weld.has(k) ? join(i, weld.get(k)) : weld.set(k, i); }
for (let t = 0; t < p.idx.length; t += 3) join(p.idx[t], p.idx[t + 1]), join(p.idx[t], p.idx[t + 2]);
const pieces = new Map();
for (let t = 0; t < p.idx.length; t += 3) { const k = f(p.idx[t]); pieces.set(k, [...(pieces.get(k) || []), t]); }
const gone = new Set();
for (const [k, ts] of pieces) {
  const [lo, hi] = box(ts.flatMap(t => [0, 1, 2].map(j => of(p, p.idx[t + j]))));
  if (Math.hypot(...lo.map((v, a) => (v + hi[a]) / 2 - at[a])) < r) { gone.add(k); console.log(`dropped a piece of ${ts.length} triangles`); }
}
const keep = p.idx.filter((_, i) => !gone.has(f(p.idx[i - i % 3]))), acc = json.accessors[p.prim.indices];
const base = (json.bufferViews[acc.bufferView].byteOffset || 0) + (acc.byteOffset || 0);
keep.forEach((v, i) => bin.writeUInt32LE(v, base + 4 * i)); // (uint32 indices) in place, the accessor shortened
acc.count = keep.length;
writeGlb(out, json, bin);
