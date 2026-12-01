// One homography for the whole screen plane: both dials' tick outer ends (ticks.mjs OUT json, with each tick's value)
// fitted as points on true circles with linear scales, seen through a perspective camera. Design frame: the speedo's
// centre at (0,0), its tick outer radius RS, the tach's centre level with it (the dials sit side by side) at (tx, 0).
// usage: node homog.mjs sp.json ta.json [RS]  -> H (design -> photo), tach centre / radius, both scales, residuals
import fs from 'fs';
import { solve } from '../../f80/measure/lib.mjs';
const [spF, taF, RS = 250] = process.argv.slice(2);
const sp = JSON.parse(fs.readFileSync(spF)).rows, ta = JSON.parse(fs.readFileSync(taF)).rows;
// values: speedo every 10 km/h from 0, tach every 200 rpm from 0 (gaps where a tick hid: the next row's angle decides)
const val = (rows, a0, step, per) => rows.map(r => ({ ...r, v: Math.round(((r.deg - a0 + 360) % 360)/per)*step }));
const S = val(sp, sp[0].deg, 10, 9.8), Tt = val(ta.filter(r => !(r.a > 120 && r.a < 170)), ta[0].deg, 200, 8.45);
const H = p => [[p[0], p[1], p[2]], [p[3], p[4], p[5]], [p[6], p[7], 1]];
const proj = (h, [x, y]) => { const w = h[2][0]*x + h[2][1]*y + 1; return [(h[0][0]*x + h[0][1]*y + h[0][2])/w, (h[1][0]*x + h[1][1]*y + h[1][2])/w]; };
const pol = (cx, cy, r, deg) => [cx + r*Math.sin(deg*Math.PI/180), cy - r*Math.cos(deg*Math.PI/180)];
// p: h(8), tx, RT, a0s, ks, a0t, kt
function resid(p){
  const h = H(p), out = [];
  for (const t of S){ const q = proj(h, pol(0, 0, +RS, p[10] + p[11]*t.v)); out.push(q[0] - t.out[0], q[1] - t.out[1]); }
  for (const t of Tt){ const q = proj(h, pol(p[8], 0, p[9], p[12] + p[13]*t.v/1000)); out.push(q[0] - t.out[0], q[1] - t.out[1]); }
  return out;
}
// start: an affine guess from the two ellipse centres
let p = [1, 0, 511.5, 0, 1, 854.8, 0, 0, 943, 290, 234, 0.98, 235, 42.6];
let lam = 1e-3, r = resid(p), cost = r.reduce((s, v) => s + v*v, 0);
for (let it = 0; it < 400; it++){
  const J = p.map((_, j) => { const d = Math.max(1e-7, Math.abs(p[j])*1e-6), q = p.slice(); q[j] += d; return resid(q).map((v, i) => (v - r[i])/d); });
  const n = p.length, A = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, k) => J[i].reduce((s, v, m) => s + v*J[k][m], 0)));
  const g = J.map(c => c.reduce((s, v, m) => s + v*r[m], 0));
  for (let i = 0; i < n; i++) A[i][i] *= 1 + lam;
  const dp = solve(A, g.map(v => -v)), q = p.map((v, i) => v + dp[i]), rq = resid(q), cq = rq.reduce((s, v) => s + v*v, 0);
  if (cq < cost){ p = q; r = rq; lam = Math.max(1e-9, lam/3); if (cost - cq < 1e-9) { cost = cq; break; } cost = cq; } else lam *= 4;
}
const h = H(p), n = S.length + Tt.length;
console.log('rms px', Math.sqrt(cost/n).toFixed(3), 'n', n);
console.log('H', JSON.stringify(h.map(r => r.map(v => +v.toPrecision(8)))));
console.log(`speedo: 0 at ${p[10].toFixed(3)} deg, ${p[11].toFixed(5)} deg per km/h -> 260 at ${(p[10] + 260*p[11]).toFixed(2)}`);
console.log(`tach: centre (${p[8].toFixed(2)}, 0) R ${p[9].toFixed(2)} (speedo ${RS}); 0 at ${p[12].toFixed(3)} deg, ${p[13].toFixed(4)} per 1000 -> 6 at ${(p[12] + 6*p[13]).toFixed(2)}`);
console.log('hubs in the photo: speedo', proj(h, [0, 0]).map(v => v.toFixed(1)).join(','), 'tach', proj(h, [p[8], 0]).map(v => v.toFixed(1)).join(','));
const per = [...S.map(t => ['S', t.v]), ...Tt.map(t => ['T', t.v])].map((k, i) => [k.join(''), Math.hypot(r[2*i], r[2*i+1]).toFixed(2)]);
console.log(per.map(x => x.join(':')).join(' '));
fs.writeFileSync(process.env.OUT || '/dev/null', JSON.stringify({ H: h, tx: p[8], RT: p[9], RS: +RS, a0s: p[10], ks: p[11], a0t: p[12], kt: p[13] }));
