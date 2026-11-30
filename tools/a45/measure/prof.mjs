// Mean RGB along the radius of a round (unsq.mjs) dial image, averaged over angle ranges. usage: node prof.mjs d.ppm a0-a1,... r0 r1 [dr]
import { ppm } from '../../f80/measure/lib.mjs';
const [f, rng, r0, r1, dr = 1] = process.argv.slice(2);
const P = ppm(f), c = P.W / 2, R = rng.split(',').map(s => s.split('-').map(Number));
for (let r = +r0; r <= +r1; r += +dr) {
  const s = [0, 0, 0]; let n = 0;
  for (const [a0, a1] of R) for (let a = a0; a <= a1; a += 0.5) { const x = c + r * Math.sin(a * Math.PI / 180), y = c - r * Math.cos(a * Math.PI / 180); for (let k = 0; k < 3; k++) s[k] += P.bil(x, y, k); n++; }
  console.log(String(r).padStart(5), s.map(v => Math.round(v / n)).join(' '));
}
