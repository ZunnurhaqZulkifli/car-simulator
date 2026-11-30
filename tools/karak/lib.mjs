// tools/karak/lib.mjs - the route builders' shared geometry (gen.mjs here, tools/johor/gen.mjs): polylines in lat/lon and
// world [x, z] resampled, a dual carriageway's middle, corners rounded, profiles settled to a grade, the land grid's
// nearest seeds and filters (the grid passed in: { NX, NZ, gx0, gz0, CELL })
import { dist } from './osm.mjs';
const P = (lat, lon) => ({ lat, lon });
// a polyline [{lat, lon}] resampled every `step` m (in real metres)
export function resample(pts, step) {
  const out = [pts[0]];
  let carry = 0;
  for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1], b = pts[k], d = dist(a, b);
    let s = step - carry;
    for (; s <= d; s += step) out.push(P(a.lat + (b.lat - a.lat) * s / d, a.lon + (b.lon - a.lon) * s / d));
    carry = d - (s - step);
  }
  if (dist(out.at(-1), pts.at(-1)) > step * 0.3) out.push(pts.at(-1));
  return out;
}
// the middle of a dual carriageway: each point of one way's line (resampled) paired with the nearest of the other's,
// going the other way, within `apart` m (where they part further, the one way's own line, eased over ~2 x apart m either
// side: a hard switch stepped the line apart / 2 sideways in 10 m, a 30-degree kink); then smoothed over ~60 m
export function middle(one, other, apart = 120, step = 10) {
  const a = resample(one, step), b = resample(other, step).reverse();
  let j = 0;
  const half = a.map(p => { // halfway to the other's paired point, or null where they part
    let best = j, bd = Infinity;
    for (let k = Math.max(0, j - 30); k < Math.min(b.length, j + 200); k++) { const d = dist(p, b[k]); if (d < bd) { bd = d; best = k; } }
    if (bd > apart) return null;
    j = best;
    return [(b[best].lat - p.lat) / 2, (b[best].lon - p.lon) / 2];
  });
  const r = Math.round(apart / step), box = w => w.map((_, i) => { let t = 0, n = 0; for (let k = Math.max(0, i - r); k <= Math.min(w.length - 1, i + r); k++) { t += w[k]; n++; } return t / n; });
  const w = box(box(half.map(h => h ? 1 : 0)));
  const ok = half.flatMap((h, i) => h ? [i] : []), held = half.map((h, i) => h ?? (ok.length ? half[ok.reduce((q, k) => Math.abs(k - i) < Math.abs(q - i) ? k : q)] : [0, 0])); // (where they part: the nearest paired offset, faded by w)
  return smooth2(a.map((p, i) => P(p.lat + held[i][0] * w[i], p.lon + held[i][1] * w[i])), 3);
}
export const smooth2 = (pts, r) => pts.map((p, i) => {
  if (i === 0 || i === pts.length - 1) return p;
  let la = 0, lo = 0, n = 0;
  for (let k = Math.max(0, i - r); k <= Math.min(pts.length - 1, i + r); k++) { la += pts[k].lat; lo += pts[k].lon; n++; }
  return P(la / n, lo / n);
});
export const along = (pts, q) => { let s = 0, best = 0, bs = 0, bd = Infinity; for (let k = 0; k < pts.length; k++) { if (k) s += dist(pts[k - 1], pts[k]); const d = dist(pts[k], q); if (d < bd) { bd = d; best = k; bs = s; } } return { k: best, s: bs, d: bd }; };
export const cut = (pts, from, to) => { let s = 0; return pts.filter((p, k) => { if (k) s += dist(pts[k - 1], p); return s >= from && s <= to; }); };
export const arc = pts => { const s = [0]; for (let k = 1; k < pts.length; k++) s.push(s[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1])); return s; };
export const unit2 = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
export const bez2 = (a, ta, b, tb, k, n) => Array.from({ length: n }, (_, j) => { // n points of a cubic from a (heading ta) to b (heading tb)
  const t = (j + 1) / n, u = 1 - t, c1 = [a[0] + ta[0] * k, a[1] + ta[1] * k], c2 = [b[0] - tb[0] * k, b[1] - tb[1] * k];
  return [0, 1].map(m => u ** 3 * a[m] + 3 * u * u * t * c1[m] + 3 * u * t * t * c2[m] + t ** 3 * b[m]);
});
// a polyline in world [x, z] resampled every `step` m
export function every(pts, step) {
  const out = [pts[0]];
  let carry = 0;
  for (let k = 1; k < pts.length; k++) {
    const [ax, az] = pts[k - 1], [bx, bz] = pts[k], d = Math.hypot(bx - ax, bz - az);
    let s = step - carry;
    for (; s <= d; s += step) out.push([ax + (bx - ax) * s / d, az + (bz - az) * s / d]);
    carry = d - (s - step);
  }
  if (Math.hypot(out.at(-1)[0] - pts.at(-1)[0], out.at(-1)[1] - pts.at(-1)[1]) > step * 0.3) out.push(pts.at(-1));
  return out;
}
export const everyTo = (pts, step) => { const out = every(pts, step); out[out.length - 1] = pts.at(-1); return out; }; // (its end kept: every's stops up to 3 m short, off where the next road starts)
// a line's corners rounded without pulling its bends in (smoothing its points would: a 10 m hairpin down to 7): its
// heading every 1 m smoothed over ~sigma m and the line walked again, then what that walk drifted off the old line (a
// cut corner moves all after it) taken back, smoothed over ~12 sigma; its ends where they were. [x, z] every 1 m
export function roundLine(pts, sigma) {
  const d = every(pts, 1), n = d.length, len = [], hd = [];
  for (let k = 1; k < n; k++) {
    len.push(Math.hypot(d[k][0] - d[k - 1][0], d[k][1] - d[k - 1][1]));
    const a = Math.atan2(d[k][1] - d[k - 1][1], d[k][0] - d[k - 1][0]), b = hd.at(-1);
    hd.push(hd.length ? b + Math.atan2(Math.sin(a - b), Math.cos(a - b)) : a); // (unwrapped)
  }
  const blur = (v, sg) => { const r = Math.ceil(3 * sg), w = Array.from({ length: 2 * r + 1 }, (_, j) => Math.exp(-((j - r) ** 2) / (2 * sg * sg))), t = w.reduce((a, b) => a + b);
    return v.map((_, k) => w.reduce((a, wj, j) => a + v[Math.min(Math.max(k + j - r, 0), v.length - 1)] * wj, 0) / t); };
  const h = blur(hd, sigma), q = [d[0]];
  for (let k = 0; k < h.length; k++) q.push([q[k][0] + Math.cos(h[k]) * len[k], q[k][1] + Math.sin(h[k]) * len[k]]);
  const ex = blur(d.map((p, k) => p[0] - q[k][0]), 12 * sigma), ez = blur(d.map((p, k) => p[1] - q[k][1]), 12 * sigma), r = q.map((p, k) => [p[0] + ex[k], p[1] + ez[k]]);
  const a = [d[0][0] - r[0][0], d[0][1] - r[0][1]], b = [d[n - 1][0] - r[n - 1][0], d[n - 1][1] - r[n - 1][1]];
  return r.map((p, k) => [p[0] + a[0] * (1 - k / (n - 1)) + b[0] * k / (n - 1), p[1] + a[1] * (1 - k / (n - 1)) + b[1] * k / (n - 1)]);
}
export const clip = (pts, c, r, end) => { // drop the end of a line inside the circle (c, r) and finish it on the circle
  const inside = p => Math.hypot(p[0] - c[0], p[1] - c[1]) < r;
  const a = end ? [...pts] : [...pts].reverse();
  while (a.length > 2 && inside(a.at(-1))) a.pop();
  const p = a.at(-1), u = unit2(c, p);
  a.push([c[0] + u[0] * r, c[1] + u[1] * r]);
  return end ? a : a.reverse();
};
export const nearest = (pts, q) => { let b = 0, bd = Infinity; pts.forEach((p, k) => { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (d < bd) { bd = d; b = k; } }); return b; };
export const footOn = (pts, q) => { // [distance, segment, fraction along it, the point] at the foot of the perpendicular from q
  const k = nearest(pts, q);
  let best = [Infinity];
  for (const j of [k - 1, k]) {
    if (j < 0 || j + 1 >= pts.length) continue;
    const [a, b] = [pts[j], pts[j + 1]], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / (dx * dx + dz * dz))), f = [a[0] + dx * t, a[1] + dz * t], d = Math.hypot(q[0] - f[0], q[1] - f[1]);
    if (d < best[0]) best = [d, j, t, f];
  }
  return best;
};
export const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
export const leftOf = (pts, k) => { const a = pts[Math.max(k - 1, 0)], b = pts[Math.min(k + 1, pts.length - 1)], u = unit2(a, b); return [u[1], -u[0]]; };
// nearest seed to every grid point (two raster passes over 8 neighbours): seeds [x, z, ...data]
export function nearestSeeds(seeds, { NX, NZ, gx0, gz0, CELL }) {
  const cx = i => gx0 + i * CELL, cz = j => gz0 + j * CELL;
  const idx = new Int32Array(NX * NZ).fill(-1), d2 = new Float32Array(NX * NZ).fill(Infinity);
  seeds.forEach(([x, z], s) => {
    const i = Math.round((x - gx0) / CELL), j = Math.round((z - gz0) / CELL);
    if (i < 0 || j < 0 || i >= NX || j >= NZ) return;
    const k = j * NX + i, e = (cx(i) - x) ** 2 + (cz(j) - z) ** 2;
    if (e < d2[k]) { d2[k] = e; idx[k] = s; }
  });
  const relax = (k, n, i, j) => { const s = idx[n]; if (s < 0) return; const e = (cx(i) - seeds[s][0]) ** 2 + (cz(j) - seeds[s][1]) ** 2; if (e < d2[k]) { d2[k] = e; idx[k] = s; } };
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i; if (i) relax(k, k - 1, i, j); if (j) { relax(k, k - NX, i, j); if (i) relax(k, k - NX - 1, i, j); if (i < NX - 1) relax(k, k - NX + 1, i, j); } }
    for (let j = NZ - 1; j >= 0; j--) for (let i = NX - 1; i >= 0; i--) { const k = j * NX + i; if (i < NX - 1) relax(k, k + 1, i, j); if (j < NZ - 1) { relax(k, k + NX, i, j); if (i < NX - 1) relax(k, k + NX + 1, i, j); if (i) relax(k, k + NX - 1, i, j); } }
  }
  return { idx, d: d2.map(Math.sqrt) };
}
export function filter(src, rOf, op, { NX, NZ }) { // separable min / max / box mean over radius rOf(i, j) cells, skipping NaN
  const tmp = new Float32Array(src.length).fill(NaN), out = new Float32Array(src.length).fill(NaN);
  for (const [a, b, dir] of [[src, tmp, 0], [tmp, out, 1]]) for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const k = j * NX + i;
    if (Number.isNaN(a[k])) continue;
    const r = rOf(i, j);
    let m = op === 'min' ? Infinity : op === 'max' ? -Infinity : 0, n = 0;
    for (let t = -r; t <= r; t++) {
      const ii = dir ? i : i + t, jj = dir ? j + t : j;
      if (ii < 0 || jj < 0 || ii >= NX || jj >= NZ) continue;
      const v = a[jj * NX + ii];
      if (Number.isNaN(v)) continue;
      if (op === 'min') m = Math.min(m, v); else if (op === 'max') m = Math.max(m, v); else { m += v; n++; }
    }
    b[k] = op === 'mean' ? m / n : m;
  }
  return out;
}
export const smooth = (v, a, b) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// heights y along s held to `pins` ([sample, height]), at least `mins` ([sample, height]), and no steeper than grade
// anywhere: each clamped into what every pin's cone (and every min's) allows there, then each step to the grade, which
// stays inside them. With `round` (m), what that clamping left - a grade cut off sharp, crests and sags with no curve
// between (6.5% down to 6.5% up in 10 m on the KL-Karak) - rounded by a weighted mean over round m either way (twice),
// then clamped again (a pin's cone can still corner it)
export function settle(y, s, pins, grade, mins = [], round = 0) {
  if (round) { // (each sample weighted by its share of the line - they're 5-11 m apart - and how near, so nothing steps as the window moves)
    clampTo(y, s, pins, grade, mins);
    const S = s.at(-1), share = s.map((_, j) => (s[Math.min(j + 1, s.length - 1)] - s[Math.max(j - 1, 0)]) / 2);
    for (let pass = 0; pass < 2; pass++) { const z = y.slice(); for (let k = 1; k < y.length - 1; k++) { const w = Math.min(round, s[k], S - s[k]); let a = 0, n = 0; for (let j = k; j >= 0 && s[k] - s[j] < w; j--) { const g = share[j] * (1 - (s[k] - s[j]) / w); a += z[j] * g; n += g; } for (let j = k + 1; j < y.length && s[j] - s[k] < w; j++) { const g = share[j] * (1 - (s[j] - s[k]) / w); a += z[j] * g; n += g; } y[k] = a / n; } }
  }
  return clampTo(y, s, pins, grade, mins);
}
export function clampTo(y, s, pins, grade, mins) {
  for (let k = 0; k < y.length; k++) {
    let lo = -Infinity, hi = Infinity;
    for (const [j, v, tip] of pins) { // (tip: a level pin's cone round-tipped, 0.002 per m: off a level pad onto 13% over 65 m, not in one
      // step; a number, round-tipped about that grade through the pin - a lead's, so the line meets it on its grade, not in a corner)
      const e = Math.abs(s[k] - s[j]), c = v + (typeof tip === 'number' ? tip * (s[k] - s[j]) : 0), d = tip === undefined ? grade * e : e < grade / 0.002 ? 0.001 * e * e : grade * e - grade * grade / 0.004;
      lo = Math.max(lo, c - d); hi = Math.min(hi, c + d);
    }
    for (const [j, v] of mins) lo = Math.max(lo, v - grade * Math.abs(s[k] - s[j]));
    y[k] = lo > hi ? (lo + hi) / 2 : Math.min(Math.max(y[k], lo), hi); // (pins that can't both be met: halfway)
  }
  for (let k = 1; k < y.length; k++) y[k] = Math.min(Math.max(y[k], y[k - 1] - grade * (s[k] - s[k - 1])), y[k - 1] + grade * (s[k] - s[k - 1]));
  for (let k = y.length - 2; k >= 0; k--) y[k] = Math.min(Math.max(y[k], y[k + 1] - grade * (s[k + 1] - s[k])), y[k + 1] + grade * (s[k + 1] - s[k]));
  return y;
}
// a road's heights (gen.mjs: its comment), over the roads' lines ROADS, the land groundAt([x, z]), its level stretches and leads
// kept in LEVEL[name]
export const profiler = (ROADS, groundAt, LEVEL) => function profile(name, { sigma = 60, grade = 0.07, tunnels = [], fix = [], ground, level = [], lead = [] } = {}) {
  const pts = ROADS[name], s = arc(pts), n = pts.length, raw = ground ? s.map(ground) : pts.map(groundAt);
  let y = raw.map((v, k) => {
    if (ground) return v; // (a drawn line as drawn, its corners rounded in settle: smoothed here, one-sided at its ends, EX1's end came out 2 m off its slope)
    let a = 0, w = 0;
    for (let j = k; j >= 0 && s[k] - s[j] < 3 * sigma; j--) { const g = Math.exp(-((s[k] - s[j]) ** 2) / (2 * sigma * sigma)); a += raw[j] * g; w += g; }
    for (let j = k + 1; j < n && s[j] - s[k] < 3 * sigma; j++) { const g = Math.exp(-((s[j] - s[k]) ** 2) / (2 * sigma * sigma)); a += raw[j] * g; w += g; }
    return a / w;
  });
  const at = v => { let k = 0; while (k < n - 1 && s[k + 1] <= v) k++; return k; };
  for (const [a, b] of tunnels) { const i = at(a), j = at(b); for (let k = i; k <= j; k++) y[k] = y[i] + (y[j] - y[i]) * (s[k] - s[i]) / (s[j] - s[i]); }
  // ends pinned by a straight-line correction along the whole road (or blended in over w m at one end only), at-least
  // heights (bridges over others) by a bump 40 m flat each side easing out over 150 m; then the grade limit, and what
  // it undid at the ends blended back in, again
  const exact = fix.filter(f => f.y !== undefined), least = fix.filter(f => f.min !== undefined);
  const blend = (f, d, w) => { for (let k = 0; k < n; k++) y[k] += d * (1 - ease(Math.abs(s[k] - f.s) / w)); };
  if (exact.length === 2) { const [a, b] = exact.map(f => f.y - y[at(f.s)]), S = s.at(-1); for (let k = 0; k < n; k++) y[k] += a * (1 - s[k] / S) + b * s[k] / S; }
  else for (const f of exact) blend(f, f.y - y[at(f.s)], Math.max(f.w ?? 150, Math.abs(f.y - y[at(f.s)]) / grade * 2.5));
  for (let pass = 0; pass < 8; pass++) {
    for (const f of least) { const d = f.min - y[at(f.s)]; if (d > 0) for (let k = 0; k < n; k++) y[k] += d * (1 - ease((Math.abs(s[k] - f.s) - 40) / 150)); }
    if (pass) for (const f of exact) { const d = f.y - y[at(f.s)]; if (Math.abs(d) > 0.01) blend(f, d, Math.max(f.w ?? 150, Math.abs(d) / grade * 2.5)); } // (what the limit took back)
    for (let k = 1; k < n; k++) y[k] = Math.min(Math.max(y[k], y[k - 1] - grade * (s[k] - s[k - 1])), y[k - 1] + grade * (s[k] - s[k - 1]));
    for (let k = n - 2; k >= 0; k--) y[k] = Math.min(Math.max(y[k], y[k + 1] - grade * (s[k + 1] - s[k])), y[k + 1] + grade * (s[k + 1] - s[k]));
  }
  for (let pass = 0; pass < 6; pass++) for (const f of exact) { const d = f.y - y[at(f.s)]; if (Math.abs(d) > 0.01) blend(f, d, Math.max(f.w ?? 150, Math.abs(d) / grade * 4)); } // (the last of it)
  // the leads, and the line either side of each run of them eased into it, on at its grade there (held alone, the line met them in a corner)
  const T = new Map(lead.map(([v, h]) => [at(v), h])), runs = [], own = y.slice();
  for (const k of [...T.keys()].sort((a, b) => a - b)) { const r = runs.at(-1); if (r && k - r[1] <= 1) r[1] = k; else runs.push([k, k]); }
  for (const [i, j] of runs) for (const [b, c, dir] of [[i, Math.min(i + 3, j), -1], [j, Math.max(j - 3, i), 1]]) { // (its grade over 30 m into the run)
    const g = c !== b && T.has(c) ? (T.get(b) - T.get(c)) / (s[b] - s[c]) : 0, W = Math.max(120, 2.5 * Math.abs(T.get(b) - own[b]) / grade);
    for (let k = b + dir; k >= 0 && k < n && !T.has(k) && Math.abs(s[k] - s[b]) < W; k += dir) { const w = 1 - ease(Math.abs(s[k] - s[b]) / W); y[k] = own[k] * (1 - w) + (T.get(b) + g * (s[k] - s[b])) * w; }
  }
  for (const [k, h] of T) y[k] = h;
  LEVEL[name] = [...level.flatMap(([a, b]) => { const i = at(a), j = at(b), v = y.slice(i, j + 1).reduce((p, q) => p + q) / (j - i + 1); return Array.from({ length: j - i + 1 }, (_, n) => [i + n, v, true]); }),
    ...[...T].map(([k, h]) => { const a = T.has(k - 1) ? k - 1 : k, b = T.has(k + 1) ? k + 1 : k; return [k, h, a === b ? 0 : a < k && b > k ? undefined : (T.get(b) - T.get(a)) / (s[b] - s[a])]; })]; // (a run's ends tipped at its grade there; inside it, plain: a real profile's crest has the leads' tips squeeze each other)
  settle(y, s, [...exact.map(f => [at(f.s), f.y]), ...LEVEL[name]], grade, least.map(f => [at(f.s), f.min]), sigma); // (which can steepen it past the grade: held to it)
  for (const f of exact) if (Math.abs(y[at(f.s)] - f.y) > 0.3) console.warn(`  ${name}: a fixed height missed by ${(y[at(f.s)] - f.y).toFixed(2)} m`);
  for (const f of least) if (y[at(f.s)] < f.min - 0.3) console.warn(`  ${name}: ${(f.min - y[at(f.s)]).toFixed(2)} m short of clearing what it bridges`);
  return y.map(v => Math.max(0, v));
};
