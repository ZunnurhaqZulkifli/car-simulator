// Resample a dial into its un-squashed (round) frame: the ellipse fitted to its tick ends (fitends.mjs) is stretched
// along its short axis to a circle. Output PPM: size x size, the dial centre in the middle, 1 px = 1 photo px of the long axis.
// usage: node unsq.mjs in.ppm out.ppm cx cy r1 r2 thDeg size
import fs from 'fs'; import { ppm } from '../../f80/measure/lib.mjs';
const [f, out, cx, cy, r1, r2, thD, size] = process.argv.slice(2).map((v, i) => i > 1 ? +v : v);
const P = ppm(f), th = thD * Math.PI / 180, k = Math.min(r1, r2) / Math.max(r1, r2), shortIsR2 = r2 < r1, o = Buffer.alloc(size * size * 3), h = size / 2;
// design (dx, dy) -> photo: rotate into the axes, shrink the short one by k, rotate back
export const toPhoto = (dx, dy) => { let u = dx * Math.cos(th) + dy * Math.sin(th), v = -dx * Math.sin(th) + dy * Math.cos(th); if (shortIsR2) v *= k; else u *= k;
  return [cx + u * Math.cos(th) - v * Math.sin(th), cy + u * Math.sin(th) + v * Math.cos(th)]; };
for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const [x, y] = toPhoto(i - h + 0.5, j - h + 0.5); for (let c = 0; c < 3; c++) o[(j * size + i) * 3 + c] = Math.round(P.bil(x, y, c)); }
fs.writeFileSync(out, Buffer.concat([Buffer.from(`P6\n${size} ${size}\n255\n`), o]));
// the matrix photo = M * design + C, for SVG: matrix(a b c d e f) about the centre
const [ax, ay] = [toPhoto(1, 0)[0] - cx, toPhoto(1, 0)[1] - cy], [bx, by] = [toPhoto(0, 1)[0] - cx, toPhoto(0, 1)[1] - cy];
console.log(`matrix(${ax.toFixed(5)} ${ay.toFixed(5)} ${bx.toFixed(5)} ${by.toFixed(5)} ${(cx - ax * cx - bx * cy).toFixed(3)} ${(cy - ay * cx - by * cy).toFixed(3)})`);
