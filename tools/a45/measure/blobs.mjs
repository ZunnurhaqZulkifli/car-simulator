// Coloured blobs in a photo region (connected components), for the A45 MBUX dial print.
// usage: node blobs.mjs <ppm> x0 y0 x1 y1 <mode: yellow|red|white> [cx cy]  -> JSON lines: centroid, area, bbox (+ r, deg from cx,cy)
import { ppm } from '../../f80/measure/lib.mjs';
const [file, x0, y0, x1, y1, mode = 'yellow', cx, cy] = process.argv.slice(2);
const P = ppm(file), X0 = +x0, Y0 = +y0, X1 = +x1, Y1 = +y1, W = X1 - X0, H = Y1 - Y0;
const is = {
  yellow: ([r, g, b]) => r > 150 && g > 95 && b < 0.55 * g && r > 1.15 * b + 60 && g > 0.45 * r,
  red: ([r, g, b]) => r > 130 && g < 0.45 * r && b < 0.5 * r,
  white: ([r, g, b]) => r > 150 && g > 150 && b > 150,
  grey: ([r, g, b]) => r > +(process.env.LUM || 80) && g > +(process.env.LUM || 80) && b > +(process.env.LUM || 80) && Math.max(r, g, b) - Math.min(r, g, b) < 40,
}[mode];
const m = new Uint8Array(W * H), lab = new Int32Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) m[y * W + x] = is(P.px(X0 + x, Y0 + y)) ? 1 : 0;
let n = 0; const out = [];
for (let i = 0; i < W * H; i++) {
  if (!m[i] || lab[i]) continue;
  n++; const st = [i]; lab[i] = n; let a = 0, sx = 0, sy = 0, sw = 0, bx0 = 1e9, by0 = 1e9, bx1 = -1, by1 = -1; const pix = [];
  while (st.length) {
    const j = st.pop(), x = j % W, y = (j / W) | 0, [r, g] = P.px(X0 + x, Y0 + y), w = (r + g) / 2;
    pix.push([X0 + x, Y0 + y, w]); a++; sx += x * w; sy += y * w; sw += w; bx0 = Math.min(bx0, x); by0 = Math.min(by0, y); bx1 = Math.max(bx1, x); by1 = Math.max(by1, y);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
      const k = yy * W + xx; if (m[k] && !lab[k]) { lab[k] = n; st.push(k); }
    }
  }
  if (a < 3) continue;
  const o = { x: +(X0 + sx / sw).toFixed(2), y: +(Y0 + sy / sw).toFixed(2), a, box: [X0 + bx0, Y0 + by0, X0 + bx1 + 1, Y0 + by1 + 1] };
  if (cx) { const dx = o.x - cx, dy = o.y - cy; o.r = +Math.hypot(dx, dy).toFixed(2); o.deg = +((Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360).toFixed(2);
    // the tick's two ends along its own ray: weighted centroids of the pixels within 1.5 px of the outermost / innermost radius
    const rr = pix.map(([x, y]) => Math.hypot(x - cx, y - cy)), mx = Math.max(...rr), mn = Math.min(...rr);
    const end = (sel) => { let X = 0, Y = 0, S = 0; pix.forEach((p, k) => { if (sel(rr[k])) { X += p[0] * p[2]; Y += p[1] * p[2]; S += p[2]; } }); return [+(X / S).toFixed(2), +(Y / S).toFixed(2)]; };
    o.out = end(r => r > mx - 1.5); o.in = end(r => r < mn + 1.5); o.len = +(mx - mn).toFixed(1); }
  out.push(o);
}
out.sort((a, b) => (a.deg ?? 0) - (b.deg ?? 0));
for (const o of out) console.log(JSON.stringify(o));
