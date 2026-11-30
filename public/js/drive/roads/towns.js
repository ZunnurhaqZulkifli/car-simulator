// roads/towns.js - how a town is laid out: its plan's streets, the bend, its ring road. Uses: roads/core, three.
import * as THREE from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { makeRoad } from './core.js';
// The towns are planned square - block lines X, Z, the outer ones a ring road with rounded corners - and laid out
// organically: blocks of uneven sizes, cross streets staggered from one block to the next (jog: offset T-junctions),
// a few stretches left out (drop: T-junctions, a longer block with a footpath through it), and then every street,
// building and landmark bent through the town's bend - a smooth displacement (two octaves of Perlin noise, up to ~55 m)
// held where other roads join (pins). tools/towns: the design check (strain, bends, clearances) and the probe
export const townNoise = new ImprovedNoise();
// pins [x, z, r0, rho]: still within r0 of the point, easing out over rho; a fifth element (float) moves the area round it
// rigidly with the town instead - a landmark's block keeps its shape
export const bender = ({ seed, pins = [], amp = 75, wave = 780, amp2 = 12, wave2 = 320 }) => {
  const still = (p, x, z) => THREE.MathUtils.smoothstep(Math.hypot(x - p[0], z - p[1]), p[2], p[2] + p[3]);
  const bend = (x, z, float = []) => {
    let dx = amp * townNoise.noise(x / wave, z / wave, seed) + amp2 * townNoise.noise(x / wave2, z / wave2, seed + 3.7);
    let dz = amp * townNoise.noise(x / wave, z / wave, seed + 7.1) + amp2 * townNoise.noise(x / wave2, z / wave2, seed + 11.3);
    for (const p of pins) if (!p[4]) { const m = still(p, x, z); dx *= m; dz *= m; }
    for (const [p, fx, fz] of float) { const m = still(p, x, z); dx = fx + (dx - fx) * m; dz = fz + (dz - fz) * m; }
    return [x + dx, z + dz];
  };
  const float = pins.filter(p => p[4]).map(p => { const [x, z] = bend(p[0], p[1]); return [p, x - p[0], z - p[1]]; });
  return (x, z) => bend(x, z, float);
};
export const densify = (pts, step = 25) => pts.flatMap(([x, z], k) => { // a polyline's points, none over step m apart
  if (!k) return [[x, z]];
  const [px, pz] = pts[k - 1], n = Math.max(1, Math.ceil(Math.hypot(x - px, z - pz) / step));
  return Array.from({ length: n }, (_, j) => [px + (x - px) * (j + 1) / n, pz + (z - pz) * (j + 1) / n]);
});
// a town's plan on lines X, Z, before the bend: jog {'j,k': dz} moves z-line j's stretch in column k (X[k] to X[k + 1]);
// drop ['x,k,j' (x-line k between z-lines j and j + 1) | 'z,j,k']; skip: x-lines built elsewhere; round: a roundabout at
// a crossing (its streets stop r short). lines: the straight runs of street, not the ring; nodes: where streets meet;
// paths: the stretches left out; block(k, j): [x0, x1, z0, z1] between its streets' centre lines
export const townPlan = (X, Z, { jog = {}, drop = [], skip = [], round } = {}) => {
  const nX = X.length, nZ = Z.length, dz = (j, k) => j > 0 && j < nZ - 1 ? jog[j + ',' + k] ?? 0 : 0, zAt = (j, k) => Z[j] + dz(j, k);
  const gone = new Set(drop), lines = [], nodes = new Map(), node = (x, z) => nodes.set(Math.round(x) + ',' + Math.round(z), [x, z]);
  const cut = pts => { // a run, split round the roundabout
    const k = round ? pts.findIndex(([x, z]) => x === round.x && z === round.z) : -1;
    if (k < 0) return lines.push(pts);
    const v = pts[0][0] === pts.at(-1)[0] ? [0, 1] : [1, 0];
    if (k > 0) lines.push([...pts.slice(0, k), [round.x - v[0] * round.r, round.z - v[1] * round.r]]);
    if (k < pts.length - 1) lines.push([[round.x + v[0] * round.r, round.z + v[1] * round.r], ...pts.slice(k + 1)]);
  };
  for (let k = 1; k < nX - 1; k++) { // x-lines: through every z-stretch meeting them, in runs between drops
    let run = [];
    for (let j = 0; j < nZ - 1; j++) {
      run.push(...(j ? [...new Set([k - 1, k].filter(c => !gone.has(`z,${j},${c}`)).map(c => zAt(j, c)))].sort((a, b) => a - b) : [Z[0]]).map(z => [X[k], z]));
      if (gone.has(`x,${k},${j}`)) { if (run.length > 1 && !skip.includes(k)) cut(run); run = []; }
    }
    run.push([X[k], Z.at(-1)]);
    if (run.length > 1 && !skip.includes(k)) cut(run);
  }
  for (let j = 1; j < nZ - 1; j++) { // z-lines: stretches at one offset joined up
    let run = [];
    for (let k = 0; k < nX - 1; k++) {
      const z = zAt(j, k), out = gone.has(`z,${j},${k}`);
      if (out || (run.length && run[0][1] !== z)) { if (run.length > 1) cut(run); run = []; }
      if (!out) { if (!run.length) run.push([X[k], z]); run.push([X[k + 1], z]); }
    }
    if (run.length > 1) cut(run);
  }
  const across = (p, l) => l[0][0] === l.at(-1)[0] ? p[0] === l[0][0] && p[1] > Math.min(l[0][1], l.at(-1)[1]) && p[1] < Math.max(l[0][1], l.at(-1)[1])
    : p[1] === l[0][1] && p[0] > Math.min(l[0][0], l.at(-1)[0]) && p[0] < Math.max(l[0][0], l.at(-1)[0]); // p inside run l
  const byRound = p => round && Math.hypot(p[0] - round.x, p[1] - round.z) <= round.r + 1;
  for (const l of lines) for (const p of [l[0], l.at(-1)]) {
    if (!byRound(p)) node(...p);
    console.assert(byRound(p) || p[0] === X[0] || p[0] === X.at(-1) || p[1] === Z[0] || p[1] === Z.at(-1) || skip.includes(X.indexOf(p[0])) || lines.some(m => m !== l && across(p, m)), 'a street should end on another, not in an L', p);
  }
  for (const a of lines) for (const b of lines) if (a[0][0] === a.at(-1)[0] && b[0][1] === b.at(-1)[1] && across([a[0][0], b[0][1]], a) && across([a[0][0], b[0][1]], b)) node(a[0][0], b[0][1]); // crossings
  for (const k of skip) {
    node(X[k], Z[0]); node(X[k], Z.at(-1));
    for (let j = 1; j < nZ - 1; j++) for (const c of [k - 1, k]) if (!gone.has(`z,${j},${c}`)) node(X[k], zAt(j, c));
  }
  const paths = drop.map(d => { const [f, a, b] = d.split(','), k = +(f === 'x' ? a : b), j = +(f === 'x' ? b : a);
    return f === 'x' ? [[X[k], zAt(j, k)], [X[k], zAt(j + 1, k)]] : [[X[k], zAt(j, k)], [X[k + 1], zAt(j, k)]]; });
  return { lines, nodes: [...nodes.values()], paths, block: (k, j) => [X[k], X[k + 1], zAt(j, k), zAt(j + 1, k)] };
};
export const townOf = (X, Z, plan, bend, r = 80) => ({ X, Z, r, plan: townPlan(X, Z, plan), bend: bender(bend) }); // r: its ring's corners
export const RING_R = 80;
// a town's ring road round its lines x0-x1, z0-z1, the corners rounded at R, bent
export const ringRoad = (x0, x1, z0, z1, bend, R = RING_R) => makeRoad([[x0 + R, z0 + R, Math.PI], [x1 - R, z0 + R, 1.5 * Math.PI], [x1 - R, z1 - R, 0],
  [x0 + R, z1 - R, Math.PI / 2]].flatMap(([cx, cz, a0], k, all) => {
  const n = R > 100 ? 9 : 6, arc = Array.from({ length: n + 1 }, (_, i) => [cx + R * Math.cos(a0 + i * Math.PI / 2 / n), cz + R * Math.sin(a0 + i * Math.PI / 2 / n)]); // (a point every ~20 m)
  const [nx, nz] = all[(k + 1) % 4], [ex, ez] = arc.at(-1), ax = nx + R * Math.cos(a0 + Math.PI / 2), az = nz + R * Math.sin(a0 + Math.PI / 2);
  return [...arc, ...densify([[ex, ez], [ax, az]]).slice(1, -1)]; // then the straight on to the next corner
}).map(p => [...bend(...p)]).map(([x, z]) => [x, 0, z]), true, 7.5, 0.05);
export const street = pts => makeRoad(pts.map(([x, z]) => [x, 0, z]), false, 7.5, 0.05); // half 7.5: the road and its pavements
export const bentStreet = (T, pts) => Object.assign(street(densify(pts).map(p => T.bend(...p))), { ew: pts[0][1] === pts.at(-1)[1] }); // ew: east-west, before the bend
export const grid = T => [T.ring = ringRoad(T.X[0], T.X.at(-1), T.Z[0], T.Z.at(-1), T.bend, T.r), ...T.plan.lines.map(l => bentStreet(T, l))]; // a town's streets: its ring and its plan's
// where streets meet: every town's plan's (not its ring's rounded corners, or the roundabout's middle), the
// roundabout's four entries, the avenue's ends on the valley and direct roads, and the car park's way in
export const nodesOf = T => T.plan.nodes.map(([x, z]) => { // bent, with the ways its streets run there (grid: x's way, then z's - for the kerbs)
  const [a, b] = T.bend(x, z), [ax, az] = T.bend(x + 1, z), [bx, bz] = T.bend(x, z + 1), u = Math.hypot(ax - a, az - b), w = Math.hypot(bx - a, bz - b);
  return { x: a, z: b, grid: [(ax - a) / u, (az - b) / u, (bx - a) / w, (bz - b) / w] };
});
