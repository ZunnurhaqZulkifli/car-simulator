// roads/cells.js - the country's roads in 40 m cells (addCells: its ROADS, as its road list is made): eachNear, onRoad (the road under a point, its height). Uses: roads/core.
import { CELL } from './core.js';
// Road samples in 40 m cells, so any point finds the roads near it: [road, sample index]
export const cells = new Map();
export function addCells(roads) {
  for (const r of roads) for (let i = 0; i < r.N; i++) {
    const k = Math.floor(r.P[i].x / CELL) + ',' + Math.floor(r.P[i].z / CELL);
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(r, i);
  }
}
export function eachNear(x, z, reach, fn) { // every sample within `reach` cells of (x, z)
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
  for (let a = -reach; a <= reach; a++) for (let b = -reach; b <= reach; b++) {
    const list = cells.get((cx + a) + ',' + (cz + b));
    if (list) for (let k = 0; k < list.length; k += 2) fn(list[k], list[k + 1]);
  }
}
// the road under (x, z): d, how far the nearest centre line is; out, how far outside the nearest road's edge (< 0 on
// one); on, whether a road covers it; y, the height of the covering road's nearest centre-line segment, interpolated
// along it - smooth and exact, so the car rides the slope without stepping from one 3 m sample to the next. Given the
// car's height (near), a road over 2 m above or below it is another level - the flyover overhead, the autobahn under
// it - and doesn't count; with none, the basement's levels don't (what's there at the surface)
export function onRoad(x, z, near) {
  let d = Infinity, out = Infinity, y = 0, on = false, best = Infinity;
  eachNear(x, z, 1, (r, i) => {
    const a = r.P[i], b = r.P[i + 1], dx = b.x - a.x, dz = b.z - a.z;
    if (r.within && !r.within(x, z)) return;
    const raw = ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), t = Math.min(1, Math.max(0, raw));
    const e = Math.hypot(a.x + dx * t - x, a.z + dz * t - z), h = a.y + (b.y - a.y) * ((i === 0 && raw < 0) || (i === r.N - 1 && raw > 1) ? raw : t) // (past its ends on at its grade: held flat, a wheel there stepped where another road carries on)
      + (r.bank ? (r.bank[i] + (r.bank[i + 1] - r.bank[i]) * t) * ((x - a.x) * r.L[i].x + (z - a.z) * r.L[i].z) : 0); // (its cross-fall: onGrade)
    d = Math.min(d, e);
    out = Math.min(out, e - r.half);
    if (e < r.half && e < best && (near === undefined ? !r.under : Math.abs(h - near) <= 2)) { best = e; y = h; on = true; }
  });
  return { d, out, y, on };
}
