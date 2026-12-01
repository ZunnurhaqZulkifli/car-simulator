// node cab-cover.mjs <glb> [eye json]: rays from the eye over the whole sphere (1° steps in azimuth, 2° in elevation)
// against the tractor's meshes; prints the share whose first hit is the shell's own black inside (body_*) instead of
// the built cab (cabin_*) or a window (glass_*), and where those are - it should print almost nothing
import { readGlb, meshNodes } from '../../rs6/drive/glb.mjs';
const { json, bin } = readGlb(process.argv[2]);
const eye = JSON.parse(process.argv[3] || '[0.55,2.40,1.60]');
const tris = [];
for (const n of meshNodes(json, bin)) {
  if (/^trailer|^wheel|lights/.test(n.name)) continue;
  for (const { pos, idx } of n.prims) for (let t = 0; t < idx.length; t += 3) {
    const v = [0, 1, 2].map(k => [pos[idx[t + k] * 3], pos[idx[t + k] * 3 + 1], pos[idx[t + k] * 3 + 2]]);
    if (v.every(p => Math.hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]) > 2.5)) continue; // (only what's round the cab)
    tris.push([v, n.name]);
  }
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const pre = tris.map(([[a, b, c], name]) => [a, sub(b, a), sub(c, a), name]);
function cast(d) {
  let best = Infinity, who = 'none';
  for (const [a, e1, e2, name] of pre) {
    const p = cr(d, e2), det = dot(e1, p); if (Math.abs(det) < 1e-12) continue;
    const s = sub(eye, a), u = dot(s, p) / det; if (u < 0 || u > 1) continue;
    const q = cr(s, e1), v = dot(d, q) / det; if (v < 0 || u + v > 1) continue;
    const t = dot(e2, q) / det; if (t > 1e-4 && t < best) best = t, who = name;
  }
  return [best, who];
}
const count = {}, bad = [];
let n = 0;
for (let el = -80; el <= 80; el += 2) for (let az = 0; az < 360; az += 1) {
  const a = az * Math.PI / 180, e = el * Math.PI / 180, d = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
  const [t, who] = cast(d), kind = who.replace(/_\d+$|_[a-z]+$/, '').replace(/^cabin.*/, 'cabin');
  count[kind] = (count[kind] || 0) + 1; n++;
  if (/^body/.test(who)) bad.push([az, el, eye.map((v, i) => +(v + d[i] * t).toFixed(2))]);
}
console.log('first hits', Object.fromEntries(Object.entries(count).map(([k, v]) => [k, (100 * v / n).toFixed(1) + '%'])));
// group the bad rays by where they land (0.1 m cells) so they read as places
const cells = new Map(); for (const [az, el, p] of bad) { const k = p.map(v => Math.round(v * 10) / 10).join(','); cells.set(k, (cells.get(k) || 0) + 1); }
console.log('shell seen in', [...cells].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, c]) => `[${k}]x${c}`).join(' '));
