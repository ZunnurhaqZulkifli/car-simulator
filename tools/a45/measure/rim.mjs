// The dial's chrome rim: per ray from a guessed centre, the brightest low-saturation sample between r0 and r1 (sub-pixel
// peak), then ellipse + circle fits with outlier rejection. usage: node rim.mjs ppm cx cy r0 r1 [skip a0-a1,...]
import { ppm, ellipse, circle } from '../../f80/measure/lib.mjs';
const [file, cx, cy, r0, r1, skip = ''] = process.argv.slice(2);
const P = ppm(file), SK = skip ? skip.split(',').map(s => s.split('-').map(Number)) : [];
let pts = [];
for (let a = 0; a < 360; a += 1) {
  if (SK.some(([s, e]) => a >= s && a <= e)) continue;
  const ux = Math.sin(a * Math.PI / 180), uy = -Math.cos(a * Math.PI / 180);
  let best = -1, br = 0;
  const v = r => { const x = +cx + ux * r, y = +cy + uy * r, R = P.bil(x, y, 0), G = P.bil(x, y, 1), B = P.bil(x, y, 2); const mx = Math.max(R, G, B), mn = Math.min(R, G, B); return mx - mn < 45 ? (R + G + B) / 3 : 0; };
  for (let r = +r0; r <= +r1; r += 0.25) { const L = v(r); if (L > best) { best = L; br = r; } }
  if (best < 60) continue;
  // parabolic refine
  const a1 = v(br - 0.5), a2 = v(br), a3 = v(br + 0.5), d = a1 - 2 * a2 + a3; if (d < 0) br += 0.25 * (a1 - a3) / d;
  pts.push([+cx + ux * br, +cy + uy * br, a, best]);
}
for (let it = 0; it < 4; it++) { const e = ellipse(pts.map(p => [p[0], p[1]])); const lim = Math.max(0.8, 2.5 * e.rms); pts = pts.filter((p, i) => Math.abs(e.res[i]) < lim); }
const e = ellipse(pts.map(p => [p[0], p[1]])), c = circle(pts.map(p => [p[0], p[1]]));
console.log(`n ${pts.length} circle ${c.cx.toFixed(2)} ${c.cy.toFixed(2)} R ${c.R.toFixed(2)} rms ${c.rms.toFixed(2)}`);
console.log(`ellipse ${e.cx.toFixed(2)} ${e.cy.toFixed(2)} axes ${e.r1.toFixed(2)} ${e.r2.toFixed(2)} th ${e.th.toFixed(1)} rms ${e.rms.toFixed(2)} ratio ${(Math.min(e.r1, e.r2) / Math.max(e.r1, e.r2)).toFixed(4)}`);
if (process.env.DUMP) for (const p of pts) console.log(p.map(v => +v.toFixed(2)).join(' '));
