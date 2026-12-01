// traffic/lanes.js - TRAFFIC: which roads carry traffic, their lanes, speeds and density, the side each keeps to (keep); top speeds through bends (vmaxOf), where roads meet (ends, branch, exits, turns, head-on checks). Uses: roads, world, config.
import { GB, KK, LP, GH, GU, GA, TL, GD, EX1, EN1, EX2, EN2, EC, JR, RR, GRR, KU, KUANTAN_STREETS, A, W, NR, NA, NU, T, TR, K1, K2, K3, BP1, BP2, M, CR, SL, ON, UTURNS, XK, XW, KS, WS, NW, STREETS, RB, eachNear, cells, ADDED, TOWN_STREETS, JOHOR_STREETS, SB, E2, ML, BL, JL, JSLIPS, JOVER, JRINGS } from '../roads/index.js';
import { plazaAt } from '../world/karak.js';
import { country } from '../config.js';
// Traffic on every road: cars in lane - keeping to their road's side (keep, below) - at each road's pace, slowing for
// bends and for what's ahead in their lane (the next car, or yours: an IDM car-follower), moving out to pass on the
// multi-lane roads and back in, turning onto side roads where one ends on theirs and off them at the far end (a dead
// end: they turn round). All of them move every frame; the nearest 10 of each model are drawn as it (instanced, a mesh
// per material: the models cut down for it, npc-prep.mjs), the rest as boxes out to the fog, their lamps lit at night.
// They stand in your car's way (npcNear) and give it way: slowing to turn, waiting short of a junction till it's clear of
// you and of the cars they'd cut across, taking turns at crossings, leaving a roundabout within a lap
export const TRAFFIC = [ // [roads, lanes fast to slow (m from the centre line out on the road's kept side, for its way; or by
  // sample), both ways, km/h (the slowest), cars per km each way, grip in bends (m/s² sideways), km/h (the fastest: a few)]
  [[GB, KU], [1.95, 5.45], true, 90, 2, 2.5, 160],
  [[KK], i => plazaAt(KK, i) ? [4.5, 8.5, 12.5] : KK.three(i) ? [4.4, 8.1, 11.9] : [4.4, 8.1], true, 120, 1.5, 2.5, 250],
  [[LP], i => plazaAt(LP, i) ? [4.5, 8.5] : [3.9, 7.6], true, 120, 1.1, 2.5, 250],
  [[GH, GU], i => plazaAt(GH, i) ? [2.6, 6.6] : [2.4, 5.9], true, 65, 1.2, 3, 110],
  [[GA, TL, GD], [-1.75, 1.75], false, 50, 1.5, 3, 80],
  [[EX1, EN1, EX2, EN2], [0], false, 65, 0.75, 3, 100],
  [[EC], [1.9], true, 50, 0.75, 3, 80],
  [[JR, RR, GRR], [0], false, 30, 1.5, 3, 45],
  [KUANTAN_STREETS, [2.25], true, 45, 2.5, 3, 70],
  [[A], [4.4, 8.1, 11.9], true, 150, 10, 2.5, 295],
  [[W], i => i < W.iA + 30 || i >= W.iB - 30 ? [1.95, 5.45] : [4.4, 8.1, 11.9], true, 140, 6, 2.5, 295],
  [[NR], [-2.4, 2.4], false, 120, 5, 6, 220],
  [[T], [-3.5, 3.5], false, 150, 2, 8, 280],
  [[K1, K2, K3, TR, BP1, BP2], [2.25], true, 85, 6, 3, 150],
  [[M, NA, CR, SL], [2.25], true, 65, 3, 3, 110],
  [[ON, ...UTURNS, XK, XW, KS, WS, NW, NU], [0], false, 70, 2.5, 3, 110],
  [STREETS.filter(r => r !== RB && !TOWN_STREETS.includes(r)), [2.25], true, 45, 9, 3, 70],
  [[RB], [0], false, 30, 7, 3, 40], // (its way: the island on the right - on the left keeping right)
  ...ADDED.filter(r => r.added.traffic).map(r => [[r], ...r.added.traffic]), // (the roads added since: roads/core.js)
  // the run to Johor Bahru, last (the rest spawn as before): light, as the LPT's
  [[E2], i => plazaAt(E2, i) ? [4.5, 8.5] : [3.9, 7.6], true, 120, 0.45, 2.5, 250],
  [[SB, JL], [1.95, 5.45], true, 90, 1, 2.5, 160],
  ...[ML, BL].map(r => [[r], i => plazaAt(r, i) ? [2.6, 6.6] : [1.95, 5.45], true, 90, 0.6, 2.5, 160]),
  [JSLIPS, [0], false, 65, 0.5, 3, 100],
  [JOVER, [1.9], true, 50, 0.75, 3, 80],
  [JRINGS, [0], false, 30, 1, 3, 45],
  [JOHOR_STREETS, [2.25], true, 45, 1, 3, 70],
];
export const NPC_MODELS = [['audi-rs4-b7', 4.589], ['audi-rs4-avant', 4.719], ['audi-rs3', 4.335], ['vw-polo-gti', 4.074], ['vw-polo-sedan', 4.39], ['mercedes-v8', 4.8]];
export const NPC_PAINT = [0xf2f2f0, 0xf2f2f0, 0xe8e8e6, 0x111214, 0x1a1b1e, 0xb6bac0, 0x8c9096, 0x5c6066, 0x8e1b1b, 0x1d3b6e, 0x24467a, 0x2f4a33, 0xcfc4ae];
export const paceOf = (row, k, p) => (row[3] + (row[6] - row[3]) * p) / 3.6 * [1.1, 1, 0.9][k]; // (p: the car's own, 0-1)
export const trafficOf = new Map(TRAFFIC.flatMap(row => row[0].map(r => [r, row])));
// the side each road keeps to: its own (road.side, 'left' | 'right': a test flips one) or else its country's
// (countries/index.js). keep: 1 left, -1 right - a car going way d in lane l is keep * d * l m left of the centre line.
// A one-way road (a slip, a roundabout, a U-turn) is drawn for its country's side: set to the other, it's driven the
// other way round (oneWay -1) - the road as its country drives it, run backwards
for (const r of trafficOf.keys()) r.keep = (r.side ?? country.side) === 'right' ? -1 : 1, r.oneWay = (r.side ?? country.side) === country.side ? 1 : -1;
export const laneSet = (row, r, i) => typeof row[1] === 'function' ? row[1](i) : row[1];
export const dirOf = (r, i, d) => { // the way along road r at sample i, travelling d (unit, x and z)
  const a = r.P[Math.min(Math.max(i, 0), r.N - 1)], b = r.P[Math.min(Math.max(i, 0), r.N - 1) + 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  return [(b.x - a.x) * d / l, (b.z - a.z) * d / l];
};
// each road's top speed at each sample for each way: what its bends allow, braking (2.5 m/s²) for the next ones
export const vmaxOf = (r, d) => {
  const key = d > 0 ? 'vUp' : 'vDown';
  if (r[key]) return r[key];
  const N = r.N, v = new Float32Array(N + 1), grip = trafficOf.get(r)[5], closed = r.curve.closed;
  for (let i = 0; i <= N; i++) {
    const a = r.P[Math.max(i - 1, 0)], b = r.P[i], c = r.P[Math.min(i + 1, N)];
    let turn = Math.abs(Math.atan2(c.x - b.x, c.z - b.z) - Math.atan2(b.x - a.x, b.z - a.z));
    if (turn > Math.PI) turn = 2 * Math.PI - turn;
    v[i] = Math.min(92, Math.sqrt(grip * 3 / Math.max(turn, 1e-5)));
  }
  if (!closed && r.dead[d > 0 ? N : 0]) v[d > 0 ? N : 0] = 4; // (a dead end: slowing to turn round)
  for (let pass = 0; pass < (closed ? 2 : 1); pass++) {
    if (d > 0) for (let i = N - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 15));
    else for (let i = 1; i <= N; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 15));
    if (closed) d > 0 ? (v[N] = v[0]) : (v[0] = v[N]);
  }
  return (r[key] = v);
};
// where the roads meet: each open road's ends, the roads (and their samples) it can carry on onto (r.ends), and on
// those roads, at that sample, the way into it (r.branch: [road, its end's sample, way in])
for (const q of trafficOf.keys()) if (!q.curve.closed) for (const [j, way] of [[0, 1], [q.N, -1]]) {
  const e = q.P[j], near = new Map();
  eachNear(e.x, e.z, 1, (r, i) => {
    if (r === q || !trafficOf.has(r) || Math.abs(r.P[i].y - e.y) > 2) return;
    const d = Math.hypot(r.P[i].x - e.x, r.P[i].z - e.z), was = near.get(r);
    if (d < 14 && (!was || d < was[1])) near.set(r, [i, d]);
  });
  (q.ends ||= {})[j] = [...near].map(([r, [i]]) => [r, i]);
  for (const [r, [i]] of near) {
    r.branch ||= new Map();
    if (!r.branch.has(i)) r.branch.set(i, []);
    r.branch.get(i).push([q, j, way]);
  }
}
// where a car may go on, keeping to its side: at road r's end (going d) onto a road it meets, any of that one's own ways
// but back; on r at sample i onto a side road that ends there, its own way in - each only from a lane of the car's within
// 6.5 m of the one it takes (never across the other carriageway, or the other side of a two-way road)
export const waysOf = q => trafficOf.get(q)[2] ? [1, -1] : [q.oneWay];
export const lanePos = (r, i, o) => [r.P[i].x + r.L[i].x * o, r.P[i].z + r.L[i].z * o];
export const nearLane = (q, i, w, x, z) => laneSet(trafficOf.get(q), q, i).reduce((b, l, k) => { // [how far, which] of q's lanes its way w at i, from (x, z)
  const [lx, lz] = lanePos(q, i, q.keep * w * l), d = Math.hypot(lx - x, lz - z);
  return d < b[0] ? [d, k] : b;
}, [Infinity, 0]);
export const onward = (dir, t) => t[0] * dir[0] + t[1] * dir[1] > -0.3;
export const exitsAt = (r, end, d, x, z) => (r.ends?.[end] || []).flatMap(([q, i]) =>
  waysOf(q).filter(w => onward(dirOf(r, end ? r.N - 1 : 0, d), dirOf(q, i, w)) && nearLane(q, i, w, x, z)[0] < 6.5).map(w => [q, i, w]));
export const exitsNear = (r, end, d, o) => { // from its lane, else the nearest of its way's lanes with a way on
  for (const l of [o, ...laneSet(trafficOf.get(r), r, end).map(l => r.keep * d * l).sort((a, b) => Math.abs(a - o) - Math.abs(b - o))]) {
    const e = exitsAt(r, end, d, ...lanePos(r, end, l));
    if (e.length) return e;
  }
  return [];
};
export const turnsAt = (r, i, d, x, z) => (r.branch?.get(i) || []).filter(([q, j, w]) =>
  waysOf(q).includes(w) && onward(dirOf(r, i, d), dirOf(q, j ? q.N - 1 : 0, w)) && nearLane(q, j, w, x, z)[0] < 6.5);
// heading for a dead end - no way on there, no side road to take before it: it takes the last side road it can, and
// one placed there at the start goes the other way. Each open road's dead ends (r.dead), where cars slow to turn round
export const deadAhead = (n, from = Math.floor(n.s)) => {
  const r = n.r, end = n.d > 0 ? r.N : 0;
  if (r.curve.closed || exitsNear(r, end, n.d, n.o).length) return false;
  for (const i of r.branch?.keys() || []) if ((i - from) * n.d > 0 && turnsAt(r, i, n.d, ...lanePos(r, i, n.o)).length) return false;
  return true;
};
for (const q of trafficOf.keys()) if (!q.curve.closed) {
  q.dead = {};
  for (const [j, d] of [[0, -1], [q.N, 1]]) q.dead[j] = waysOf(q).includes(d) && !laneSet(trafficOf.get(q), q, j).some(l => exitsAt(q, j, d, ...lanePos(q, j, q.keep * d * l)).length);
}
// each road's side roads' samples in order (r.bk); a small loop with side roads is a roundabout: its exits a car can
// take from it (r.outs) - one is picked as a car comes on, so it leaves within a lap
export const maxLane = (q, i) => Math.max(...laneSet(trafficOf.get(q), q, Math.min(Math.max(Math.floor(i), 0), q.N - 1)).map(Math.abs));
for (const q of trafficOf.keys()) {
  q.bk = [...(q.branch?.keys() || [])].sort((a, b) => a - b);
  const w = waysOf(q)[0], outs = q.curve.closed && q.N * 3 < 600 ? q.bk.filter(k => turnsAt(q, k, w, ...lanePos(q, k, q.keep * w * laneSet(trafficOf.get(q), q, k)[0])).length) : [];
  if (outs.length) q.outs = outs;
}
// where two roads cross at grade - centre lines over 35° apart, the same level, 20 m or more from either's end (nearer,
// one meets the other: a junction above): a box over both roads' lanes (e: how far it reaches along each, either side of
// the middle) that a car keeps out of while a car on the other road is in it or committed to it, or you're in it or
// coming (t: each road's last frame with a car there; want: each road's last frame with a car kept waiting over 8 s,
// and how long - the other road's cars let it go). r.xs: [sample, crossing, which of its roads r is], in order
{
  const byCell = new Map(), away = (r, s) => r.curve.closed || (s > 7 && s < r.N - 7);
  for (const [key, list] of cells) {
    const t = [];
    for (let k = 0; k < list.length; k += 2) if (trafficOf.has(list[k]) && list[k + 1] < list[k].N) t.push(list[k], list[k + 1]);
    if (t.length) byCell.set(key, t);
  }
  for (const [key, a] of byCell) {
    const [cx, cz] = key.split(',').map(Number);
    for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1], [1, -1]]) { // (each pair of neighbouring cells once)
      const b = byCell.get((cx + dx) + ',' + (cz + dz));
      if (b) for (let u = 0; u < a.length; u += 2) for (let v = dx || dz ? 0 : u + 2; v < b.length; v += 2) {
        const r = a[u], q = b[v], i = a[u + 1], j = b[v + 1];
        if (r === q) continue;
        const p0 = r.P[i], p1 = r.P[i + 1], q0 = q.P[j], q1 = q.P[j + 1], ax = p1.x - p0.x, az = p1.z - p0.z, bx = q1.x - q0.x, bz = q1.z - q0.z;
        const den = ax * bz - az * bx, sin = Math.abs(den) / (Math.hypot(ax, az) * Math.hypot(bx, bz) || 1);
        if (sin < 0.57) continue;
        const ex = q0.x - p0.x, ez = q0.z - p0.z, t = (ex * bz - ez * bx) / den, w = (ex * az - ez * ax) / den;
        if (t < 0 || t >= 1 || w < 0 || w >= 1 || Math.abs(p0.y + (p1.y - p0.y) * t - q0.y - (q1.y - q0.y) * w) > 2 || !away(r, i + t) || !away(q, j + w)) continue;
        const X = { x: p0.x + ax * t, y: p0.y + (p1.y - p0.y) * t, z: p0.z + az * t, roads: [r, q], at: [i + t, j + w], e: [(maxLane(q, j) + 2.5) / sin, (maxLane(r, i) + 2.5) / sin], t: [-9, -9], want: [[-9, 0], [-9, 0]] };
        r.xs ||= []; q.xs ||= [];
        r.xs.push([X.at[0], X, 0]); q.xs.push([X.at[1], X, 1]);
      }
    }
  }
  for (const r of trafficOf.keys()) r.xs?.sort((a, b) => a[0] - b[0]);
}
export const headOn = n => { // car n's place is in another road's lane (same level) the other way
  const i = Math.floor(n.s), [x, z] = lanePos(n.r, i, n.o), h = dirOf(n.r, i, n.d);
  let hit = false;
  eachNear(x, z, 1, (q, j) => {
    const row = q !== n.r && trafficOf.get(q);
    if (row && !hit && Math.abs(q.P[j].y - n.r.P[i].y) < 2) for (const w of waysOf(q)) for (const l of laneSet(row, q, j)) {
      const [lx, lz] = lanePos(q, j, q.keep * w * l), t = dirOf(q, j, w);
      if (Math.hypot(lx - x, lz - z) < 2 && t[0] * h[0] + t[1] * h[1] < -0.5) hit = true;
    }
  });
  return hit;
};
