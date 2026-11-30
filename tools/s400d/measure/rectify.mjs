// The photo resampled into the screen's own flat frame (homog.mjs's H): 1 px = 1 design unit, the speedo's centre at
// (0,0). usage: node rectify.mjs photo.ppm hom.json out.ppm x0 y0 x1 y1 [scale]
import fs from 'fs'; import { ppm } from '../../f80/measure/lib.mjs';
const [f, hf, out, x0, y0, x1, y1, sc = 1] = process.argv.slice(2).map((v, i) => i > 2 ? +v : v);
const P = ppm(f), h = JSON.parse(fs.readFileSync(hf)).H, W = Math.round((x1 - x0)*sc), Hh = Math.round((y1 - y0)*sc), o = Buffer.alloc(W*Hh*3);
for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++){
  const x = x0 + (i + 0.5)/sc, y = y0 + (j + 0.5)/sc, w = h[2][0]*x + h[2][1]*y + 1;
  const px = (h[0][0]*x + h[0][1]*y + h[0][2])/w, py = (h[1][0]*x + h[1][1]*y + h[1][2])/w;
  for (let c = 0; c < 3; c++) o[(j*W + i)*3 + c] = Math.round(P.bil(px, py, c));
}
fs.writeFileSync(out, Buffer.concat([Buffer.from(`P6\n${W} ${Hh}\n255\n`), o]));
