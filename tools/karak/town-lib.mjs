// tools/karak/town-lib.mjs - a town's geometry from OpenStreetMap, shared by town.mjs (Kuantan) and tools/johor/town.mjs:
// polylines resampled with their ends kept and smoothed, the nearest point on one, where streets meet at a slant, water
// and parks as triangles cut to a box
import * as THREE from './.cache/three.module.js';
export const r1 = v => Math.round(v * 10) / 10;
export const arc = pts => { const s = [0]; for (let k = 1; k < pts.length; k++) s.push(s[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1])); return s; };
export function every(pts, step) { // a polyline resampled every ~step m, its ends kept
  const s = arc(pts), n = Math.max(1, Math.round(s.at(-1) / step)), out = [];
  for (let k = 0, j = 0; k <= n; k++) {
    const v = s.at(-1) * k / n;
    while (j < pts.length - 2 && s[j + 1] < v) j++;
    const t = (v - s[j]) / (s[j + 1] - s[j] || 1);
    out.push([pts[j][0] + (pts[j + 1][0] - pts[j][0]) * t, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * t]);
  }
  return out;
}
export const smooth = (pts, r) => pts.map((p, i) => { // ends held
  if (!i || i === pts.length - 1) return p;
  const w = Math.min(r, i, pts.length - 1 - i);
  let x = 0, z = 0;
  for (let k = i - w; k <= i + w; k++) { x += pts[k][0]; z += pts[k][1]; }
  return [x / (2 * w + 1), z / (2 * w + 1)];
});
export const nearestOn = (pts, q) => { // the nearest point on a polyline: [x, z, distance, segment, its tangent]
  let best = [0, 0, Infinity, 0, [1, 0]];
  for (let k = 1; k < pts.length; k++) {
    const [ax, az] = pts[k - 1], [bx, bz] = pts[k], dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1, t = Math.min(1, Math.max(0, ((q[0] - ax) * dx + (q[1] - az) * dz) / l));
    const x = ax + dx * t, z = az + dz * t, d = Math.hypot(q[0] - x, q[1] - z);
    if (d < best[2]) best = [x, z, d, k - 1, [dx / Math.sqrt(l), dz / Math.sqrt(l)]];
  }
  return best;
};
export const slant = (t, u) => Math.max(0.1, Math.abs(t[0] * u[1] - t[1] * u[0])); // sin of the angle between
export const reach = s => Math.min(60, Math.max(0, r1(7.5 / s + 4.5 * Math.sqrt(1 - s * s) / s - 9.5)));
export const hit = (pts, e, d, len) => { // where the ray from e along d first meets the polyline, within len: [x, z, distance, segment, its tangent]
  let best = null;
  for (let k = 1; k < pts.length; k++) {
    const [ax, az] = pts[k - 1], [bx, bz] = pts[k], sx = bx - ax, sz = bz - az, den = d[0] * sz - d[1] * sx;
    if (!den) continue;
    const t = ((ax - e[0]) * sz - (az - e[1]) * sx) / den, u = ((ax - e[0]) * d[1] - (az - e[1]) * d[0]) / den, l = Math.hypot(sx, sz);
    if (t >= 0 && t <= len && u >= 0 && u <= 1 && (!best || t < best[2])) best = [e[0] + d[0] * t, e[1] + d[1] * t, t, k - 1, [sx / l, sz / l]];
  }
  return best;
};
export const rings = (ways, at) => { // joined end to end into closed rings (at: [x, z] of a {lat, lon})
  const left = ways.map(w => w.map(at)), out = [];
  while (left.length) {
    const ring = left.shift();
    for (let grew = true; grew && Math.hypot(ring[0][0] - ring.at(-1)[0], ring[0][1] - ring.at(-1)[1]) > 0.01;) {
      grew = false;
      for (let k = 0; k < left.length; k++) {
        const w = left[k], e = ring.at(-1), f = Math.hypot(w[0][0] - e[0], w[0][1] - e[1]) < 0.01 ? w : Math.hypot(w.at(-1)[0] - e[0], w.at(-1)[1] - e[1]) < 0.01 ? w.slice().reverse() : null;
        if (f) { ring.push(...f.slice(1)); left.splice(k, 1); grew = true; break; }
      }
    }
    out.push(ring.slice(0, -1));
  }
  return out;
};
export const inRing = (ring, [x, z]) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if ((ring[i][1] > z) !== (ring[j][1] > z) && x < (ring[j][0] - ring[i][0]) * (z - ring[i][1]) / (ring[j][1] - ring[i][1]) + ring[i][0]) c = !c; return c; };
export function triangles(outers, holes, keep) { // flat [x, z, ...] of every triangle facing up, each cut to keep (a convex [x, z] ring, counter-clockwise)
  const v = [];
  for (const outer of outers) {
    const c = outer.map(([x, z]) => new THREE.Vector2(x, z)), hs = holes.filter(h => inRing(outer, h[0])).map(h => h.map(([x, z]) => new THREE.Vector2(x, z)));
    const faces = THREE.ShapeUtils.triangulateShape(c, hs), pts = [...c, ...hs.flat()].map(p => [p.x, p.y]);
    for (const [a, b, d] of faces) {
      let poly = [pts[a], pts[b], pts[d]];
      for (let k = 0; k < keep.length && poly.length; k++) { // Sutherland-Hodgman, one edge of keep at a time
        const [ex, ez] = keep[k], [fx, fz] = keep[(k + 1) % keep.length], side = ([x, z]) => (fx - ex) * (z - ez) - (fz - ez) * (x - ex), out = [];
        poly.forEach((p, i) => {
          const q = poly[(i + 1) % poly.length], sp = side(p), sq = side(q);
          if (sp >= 0) out.push(p);
          if ((sp >= 0) !== (sq >= 0)) out.push([p[0] + (q[0] - p[0]) * sp / (sp - sq), p[1] + (q[1] - p[1]) * sp / (sp - sq)]);
        });
        poly = out;
      }
      for (let k = 2; k < poly.length; k++) {
        const [p, q, r] = [poly[0], poly[k - 1], poly[k]], up = (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]) > 0;
        v.push(...p, ...(up ? [...q, ...r] : [...r, ...q]));
      }
    }
  }
  return v.map(r1);
}
export const box = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
export const unit = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
export const bez = (a, ta, b, tb, k, n) => Array.from({ length: n }, (_, j) => { // n points of a cubic from a (heading ta) to b (heading tb), handles k m
  const t = (j + 1) / n, u = 1 - t, c1 = [a[0] + ta[0] * k, a[1] + ta[1] * k], c2 = [b[0] - tb[0] * k, b[1] - tb[1] * k];
  return [0, 1].map(m => u ** 3 * a[m] + 3 * u * u * t * c1[m] + 3 * u * t * t * c2[m] + t ** 3 * b[m]);
});
