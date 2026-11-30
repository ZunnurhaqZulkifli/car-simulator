// Bright blobs in a region of the x4 photo (connected components above a luminance threshold), with each blob's PCA:
// centroid, long axis, length / width - the dial ticks are the long thin ones, and they all point at their pivot.
// usage: node blobs.mjs <x4 ppm> x0 y0 x1 y1 [lum=150] [mode=white|yellow]  -> JSON lines (x4 px)
import { ppm } from '../../../f80/measure/lib.mjs';
const [file, x0, y0, x1, y1, lum = 150, mode = 'white'] = process.argv.slice(2);
const P = ppm(file), X0 = +x0, Y0 = +y0, W = +x1 - X0, H = +y1 - Y0, L = +lum;
const is = mode === 'yellow' ? ([r, g, b]) => r > L && g > 0.5 * r && b < 0.6 * g : ([r, g, b]) => r > L && g > L && b > L;
const m = new Uint8Array(W * H), lab = new Int32Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) m[y * W + x] = is(P.px(X0 + x, Y0 + y)) ? 1 : 0;
let n = 0;
for (let i = 0; i < W * H; i++) {
  if (!m[i] || lab[i]) continue;
  const st = [i], pix = []; lab[i] = ++n;
  while (st.length) {
    const j = st.pop(), x = j % W, y = (j / W) | 0; pix.push([X0 + x, Y0 + y]);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const k = yy * W + xx; if (m[k] && !lab[k]) { lab[k] = n; st.push(k); } }
  }
  if (pix.length < 12) continue;
  const cx = pix.reduce((s, p) => s + p[0], 0) / pix.length, cy = pix.reduce((s, p) => s + p[1], 0) / pix.length;
  let xx = 0, xy = 0, yy = 0; for (const [x, y] of pix) { xx += (x - cx) ** 2; xy += (x - cx) * (y - cy); yy += (y - cy) ** 2; }
  const th = 0.5 * Math.atan2(2 * xy, xx - yy), ux = Math.cos(th), uy = Math.sin(th);
  let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
  for (const [x, y] of pix) { const a = (x - cx) * ux + (y - cy) * uy, b = -(x - cx) * uy + (y - cy) * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
  const bx = [Math.min(...pix.map(p => p[0])), Math.min(...pix.map(p => p[1])), Math.max(...pix.map(p => p[0])) + 1, Math.max(...pix.map(p => p[1])) + 1];
  console.log(JSON.stringify({ x: +cx.toFixed(2), y: +cy.toFixed(2), n: pix.length, len: +(a1 - a0 + 1).toFixed(1), wid: +(b1 - b0 + 1).toFixed(1), ux: +ux.toFixed(4), uy: +uy.toFixed(4),
    e0: [+(cx + ux * a0).toFixed(2), +(cy + uy * a0).toFixed(2)], e1: [+(cx + ux * a1).toFixed(2), +(cy + uy * a1).toFixed(2)], box: bx }));
}
