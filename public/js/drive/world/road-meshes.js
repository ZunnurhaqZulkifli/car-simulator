// world/road-meshes.js - the roads drawn: ground, autobahn, U-turns, links, village roads, city streets and kerbs. Uses: render, world/build, roads, three.
import * as THREE from 'three';
import { scene } from '../render.js';
import { A, A_STATIONS, EXIT1, EXIT2, K1, K2, UTURNS, WS, XK, XW, NW, KS, EXIT3, K3, nearestSample, ON, SIDE, SIGHTS, FUEL_SITES, HT, M, V, CR, SL, VIL, VL, NA, NU, naAt, BP1, BP2, D, D2, D3, D4, S, AV, RB, ROUND, TR, TD, W, JUNCTIONS, STREETS, ADDED, nearStation } from '../roads/index.js';
import { strip, awayFrom, paint, dashed, spot, opens, setBatch, endBatch, solid, setPiece, at } from './build.js';
setPiece('core'); // (world/build: the pieces - core's, but where a road's own piece is said)
export const ground = new THREE.Mesh(new THREE.PlaneGeometry(130000, 130000), new THREE.MeshLambertMaterial({ color: 0x5a7a4a }));
ground.rotation.x = -Math.PI / 2;
ground.position.set(-25000, -0.1, 0); // just under the terrain, which takes over round the mountains; out past Westhaven
scene.add(ground);

// autobahn: asphalt, median wall, lines, guardrails - the outer ones open at the fuel stations, the northbound one at
// both exits and the on-ramp too, the southbound one at the west link, both (and the hard shoulder lines) where the U-turns' slip roads leave and join,
// the southbound one's (and the west straight's northbound) where the crossovers join, the west straight's both where its
// interchange's slip joins and its flyover leaves
strip(A, -16.75, 0.01, 16.75, 0.01, 0x3a3a3c);
strip(A, 0, 0, 0, 0.9, 0xb0b0a8);
for (const [at, s] of A_STATIONS) strip(A, s * 16.75, 0.012, s * 46, 0.012, 0x4a4a4c, i => Math.abs(i - at) <= 22); // fuel station forecourts
export const exits = i => awayFrom(A, EXIT1, 280)(i) && awayFrom(A, EXIT2, 240)(i) && awayFrom(A, { x: 2017, z: -790 }, 110)(i) && awayFrom(A, { x: -412, z: -850 }, 300)(i), slips = i => UTURNS.every(u => awayFrom(A, { x: 2000, z: u.mid - 280 * u.dir }, 70)(i));
export const merges = (i, s) => (s > 0 ? [WS] : [XK, XW]).every(r => awayFrom(A, r.P[r.N - 30], 95)(i)) && (s > 0 || awayFrom(A, NW.P[10], 50)(i));
for (const s of [1, -1]) {
  paint(A, s * 2.5, 0.3);           // inner edge line
  paint(A, s * 6.25, 0.15, dashed); // lane lines
  paint(A, s * 10, 0.15, dashed);
  paint(A, s * 13.75, 0.3, i => slips(i) && merges(i, s));  // hard shoulder line
  strip(A, s * 17.5, 0, s * 17.5, 0.75, 0x9aa0a6, i => slips(i) && !nearStation(i, 24, s) && merges(i, s) && (s < 0 ? awayFrom(A, EXIT3, 220)(i) : exits(i)));
}
// the U-turns: asphalt, edge lines, parapets and the deck's edges (down to the ground where it's low) once clear of
// the autobahn's carriageways, the deck's underside, and piers - every ~20 m, either side of the autobahn and in its
// median under the loop's middle - each a column and a cap
for (const U of UTURNS) {
  const clear = (i, m) => U.P[i].y > 1 || Math.abs(U.P[i].x - 2000) > m, concrete = new THREE.MeshLambertMaterial({ color: 0xc4c1b9 });
  strip(U, -4.2, 0.013, 4.2, 0.013, 0x3a3a3c);
  for (const s of [1, -1]) {
    paint(U, s * 3.4, 0.2, i => clear(i, 17));
    strip(U, s * 4.2, 0, s * 4.2, 1, 0xd6d4ce, i => clear(i, 21.7));
    strip(U, s * 4.2, -1.5, s * 4.2, 0, 0xb8b5ad, i => clear(i, 21.7));
  }
  strip(U, -4.2, -1.5, 4.2, -1.5, 0xb8b5ad, i => U.P[i].y > 1.5);
  const pier = i => {
    const p = U.P[i], h = p.y - 1.5, turn = Math.atan2(-U.L[i].z, U.L[i].x); // its cap across the deck
    for (const [w, y0, y1] of [[1.2, -0.1, h], [7.6, h - 0.7, h]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, y1 - y0, w > 2 ? 1.6 : 1.2), concrete);
      b.position.set(p.x, (y0 + y1) / 2, p.z);
      b.rotation.y = turn;
      scene.add(b);
    }
  };
  for (let i = 0; i < U.N; i += 7) if (U.P[i].y > 1.8 && Math.abs(U.P[i].x - 2000) > 22) pier(i);
  for (const o of [20, 0, -20]) pier(nearestSample(U, 2000 + o, U.mid + U.dir * Math.sqrt(26 ** 2 - o ** 2)));
}
// the on-ramp: asphalt, edge lines, gravel shoulders and guardrails - each edge's only once it's clear of the valley
// road and the autobahn
{
  const apart = (i, s) => {
    const x = ON.P[i].x + ON.L[i].x * s * 5, z = ON.P[i].z + ON.L[i].z * s * 5, k = K1.P[nearestSample(K1, x, z)];
    return Math.hypot(k.x - x, k.z - z) > 7 && x > 2019;
  };
  strip(ON, -4.2, 0.013, 4.2, 0.013, 0x3a3a3c);
  for (const s of [1, -1]) {
    paint(ON, s * 3.6, 0.2, i => apart(i, s));
    strip(ON, s * 4.2, 0.009, s * 5, 0.009, 0x77706a, i => apart(i, s));
    strip(ON, s * 4.8, 0, s * 4.8, 0.75, 0x9aa0a6, i => apart(i, s));
  }
}
// two-lane roads: dashed centre line, gravel shoulders, guardrails, and skirts down their edges into the ditch beside
// them; open(i, side) says where an edge opens for a road joining it
export function twoLane(r, open = () => false, rails = () => true) {
  const joins = (i, s) => open(i, s) || ADDED.some(a => a !== r && [a.P[0], a.P[a.N]].some(p => Math.hypot(r.P[i].x - p.x, r.P[i].z - p.z) < 24)); // (and where an added road ends on it)
  strip(r, -4.5, 0.01, 4.5, 0.01, 0x3a3a3c);
  paint(r, 0, 0.15, dashed);
  for (const s of [1, -1]) {
    strip(r, s * 4.5, 0.008, s * 5.6, 0.008, 0x77706a);
    strip(r, s * 5.6, -2.5, s * 5.6, 0.008, 0x5f574d);
    paint(r, s * 3.6, 0.15, i => !joins(i, s));
    strip(r, s * 5.2, 0, s * 5.2, 0.75, 0x9aa0a6, i => rails(i) && !joins(i, s));
  }
}
export const sideSpots = r => [...SIDE, ...Object.values(SIGHTS)].filter(p => p.r === r).map(p => spot(p.apron, 1, p.half + 4)); // its roadside aprons
export const bayJoins = r => FUEL_SITES.filter(f => f.r === r).flatMap(f => f.lane.P.filter((_, k) => k % 4 === 0).map(p => ({ x: p.x, z: p.z, m: 14 }))); // its stations' lay-bys, all along
twoLane(M, opens(M, [spot(K1, K1.N - 6, 24), spot(K2, 6, 24), spot(V, 5, 75), spot(CR, 6, 24), spot(CR, CR.N - 6, 24), spot(SL, SL.N - 6, 24), spot(NA, 6, 24)]));
// the links have no rails where they run over the autobahn or into the loop
twoLane(K1, opens(K1, [spot(BP1, 0, 14), spot(D, 3, 12), spot(S, 0, 14), spot(AV, 3, 12), spot(TR, 3, 12), spot(ON, 8, 60), spot(XK, 14, 60), ...sideSpots(K1), spot(TD, 4, 26), spot(TD, TD.N - 4, 26), spot(HT, 4, 26), spot(HT, HT.N - 4, 26), ...bayJoins(K1)]), i => K1.P[i].x > 2170 && awayFrom(K1, K1.P[K1.N], 25)(i));
twoLane(K2, opens(K2, [spot(AV, AV.N - 3, 12),spot(BP1, BP1.N, 14), spot(BP2, 0, 14)]), i => K2.P[i].x > 2170 && awayFrom(K2, K2.P[0], 25)(i));
twoLane(K3, opens(K3, [spot(KS, 12, 50)]), i => K3.P[i].x < 1830 && awayFrom(K3, K3.P[K3.N], 25)(i));
twoLane(TR, undefined, i => awayFrom(TR, TR.P[0], 15)(i) && awayFrom(TR, TR.P[TR.N], 50)(i));
for (const d of [D, D2, D3, D4]) setPiece(d.piece), strip(d, -3, 0.011, 3, 0.011, 0x77746e); // concrete drives
setPiece('core');
strip(S, -9, 0.011, 9, 0.011, 0x77746e); // the mechanic's apron
twoLane(NA, opens(NA, [...sideSpots(NA), ...bayJoins(NA), spot(BP2, BP2.N, 14), ...[[26, 5], [26, -7]].map(([a, o]) => spot(NU, nearestSample(NU, naAt(a, o)[0], naAt(a, o)[2]), 20))]),
  i => awayFrom(NA, NA.P[0], 25)(i) && awayFrom(NA, NA.P[NA.N], 70)(i)); // (the U-turn's bulbs open its edges, and no rails by them)
for (const r of [BP1, BP2]) twoLane(r, undefined, i => awayFrom(r, r.P[0], 20)(i) && awayFrom(r, r.P[r.N], 20)(i)); // (no rails across the junctions' mouths)
for (const p of SIDE) setPiece(p.apron.piece), at(p.apron.piece, () => strip(p.apron, -p.half, 0.012, p.half, 0.012, p.fuel ? 0x4a4a4c : 0x77746e, i => i >= (p.r === W ? 3 : 2))); // (past the west road's shoulder) // the roadside aprons, from the road's edge (a streamed piece's when it's built: world/build, at)
// the viewpoint lay-by: asphalt, a stone wall along its edge, benches, a coin telescope and a sign
setPiece('core');
strip(V, -8.5, 0.013, 8.5, 0.013, 0x45454a);
strip(V, 8.5, 0, 8.5, 0.9, 0x8d8579);
{
  const view = new THREE.Group(), mid = Math.round(V.N / 2), t = V.curve.getTangentAt(mid / V.N);
  view.position.copy(V.P[mid]);
  view.rotation.y = Math.atan2(t.x, t.z); // local +Z along the lay-by, +X towards the wall (its left)
  const vBox = (w, h, d, color, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color })); b.position.set(x, y, z); view.add(b); };
  for (const z of [-12, 12]) { vBox(0.5, 0.45, 1.8, 0x6b4f35, 6.8, 0.45, z); vBox(0.1, 0.5, 1.8, 0x6b4f35, 7.05, 0.9, z); } // benches
  vBox(0.12, 1.1, 0.12, 0x555a60, 7.4, 0.55, 0); vBox(0.25, 0.25, 0.6, 0x2f3338, 7.4, 1.2, 0.15);                // telescope
  vBox(0.12, 2.4, 0.12, 0x555a60, -7.5, 1.2, -20); vBox(0.08, 0.9, 1.6, 0x7a5a2a, -7.5, 2.2, -20);              // sign
  scene.add(view);
}
// the village's roads: the country road and the south lane in worn asphalt with gravel verges and skirts into the
// ditch - no lines or rails, but dry-stone field walls either side for a stretch out of the village; its loop in
// setts, under the road where they meet
for (const r of [CR, SL]) {
  strip(r, -3.2, 0.01, 3.2, 0.01, 0x4a4846);
  for (const s of [1, -1]) {
    strip(r, s * 3.2, 0.008, s * 4.2, 0.008, 0x77706a);
    strip(r, s * 4.2, -2.5, s * 4.2, 0.008, 0x5f574d);
    strip(r, s * 4.8, -1.2, s * 4.8, 0.9, 0x8f8778, i => Math.abs(Math.hypot(r.P[i].x - VIL.x, r.P[i].z - VIL.z) - VIL.r - 120) < 110);
  }
}
strip(VL, -2.6, 0.006, 2.6, 0.006, 0x8c857a);

// the city's streets: asphalt, a dashed centre line, kerbs, pavements and zebra crossings, all open where streets
// meet. gapOf(r)(i): how far a sample is from the nearest junction. The roundabout: no centre line, its pavement
// only round the outside (its left), a grass island in the middle
export const gapOf = r => i => Math.min(...JUNCTIONS.map(j => Math.hypot(r.P[i].x - j.x, r.P[i].z - j.z) - (j.r ?? 0)));
export const KERB_R = 6; // the rounded kerbs at the grid's crossings, below
setBatch(new Map());
for (const r of STREETS) {
  setPiece(r.piece); // (Kuantan's and the Johor towns' too: each street's own, the batch's squares by theirs)
  const gaps = r.P.map((_, i) => gapOf(r)(i)), gap = i => gaps[i];
  const lift = r.ew || Math.abs(r.P[r.N].x - r.P[0].x) > 300 ? 0.003 : 0; // east-west a hair higher: no flicker where they overlap
  strip(r, -4.5, 0.012 + lift, 4.5, 0.012 + lift, 0x3a3a3c);
  if (r !== RB) paint(r, 0, 0.15, i => gap(i) > 14.5 && dashed(i));
  for (const s of [1, -1]) {
    strip(r, s * 4.5, 0.02 + lift, s * 4.75, 0.02 + lift, 0xd4d2cc, i => gap(i) > 4.5 + KERB_R);  // kerb
    if (r !== RB || s > 0) strip(r, s * 4.75, 0.016 + lift, s * 7.5, 0.016 + lift, 0x9a9890, i => gap(i) > 4.5 + KERB_R); // pavement
  }
  if (r !== RB) for (let o = -3.5; o <= 3.5; o += 1.4) paint(r, o, 0.7, i => gap(i) > 11.5 && gap(i) < 14.5); // zebra crossings
}
endBatch();
setPiece('core');
// rounded kerbs: each corner where town streets meet curves round - the asphalt filled out to the curve (a fan from
// the corner where the kerbs' lines cross), the kerb and pavement bending round it. Its radius (KERB_R where they meet
// square) has the curve leave each kerb where that one stops (4.5 + KERB_R out), however the bend turned them
{
  const fill = [], kerb = [], walk = [];
  const roadAt = (x, z) => STREETS.some(r => r.P.some(p => Math.abs(p.x - x) < 3 && Math.abs(p.z - z) < 3));
  for (const j of JUNCTIONS) if (j.grid) for (const sx of [1, -1]) for (const sz of [1, -1]) {
    const ax = sx * j.grid[0], az = sx * j.grid[1], bx = sz * j.grid[2], bz = sz * j.grid[3]; // along the streets either side of the corner
    if (!roadAt(j.x + ax * 20, j.z + az * 20) || !roadAt(j.x + bx * 20, j.z + bz * 20)) continue; // no street that way: no corner
    const cos = ax * bx + az * bz, sin = Math.sqrt(1 - cos * cos), R = (4.5 + KERB_R) * Math.tan(Math.acos(cos) / 2) - 4.5;
    const qx = j.x + 4.5 / sin * (ax + bx), qz = j.z + 4.5 / sin * (az + bz), cx = j.x + (4.5 + R) / sin * (ax + bx), cz = j.z + (4.5 + R) / sin * (az + bz); // the corner; the curve's centre
    const t0 = Math.atan2(cos * az - bz, cos * ax - bx), t1 = Math.atan2(cos * bz - az, cos * bx - ax), dt = Math.atan2(Math.sin(t1 - t0), Math.cos(t1 - t0)); // from a's kerb round to b's
    const at = (r, k, y) => [cx + r * Math.cos(t0 + dt * k / 8), y, cz + r * Math.sin(t0 + dt * k / 8)];
    for (let k = 0; k < 8; k++) {
      fill.push(qx, 0.012, qz, ...at(R, k, 0.012), ...at(R, k + 1, 0.012));
      for (const [v, r0, r1, y] of [[kerb, R - 0.25, R, 0.02], [walk, Math.max(R - 3, 0), R - 0.25, 0.016]])
        v.push(...at(r0, k, y), ...at(r1, k, y), ...at(r0, k + 1, y), ...at(r1, k, y), ...at(r1, k + 1, y), ...at(r0, k + 1, y));
    }
  }
  for (const [v, color] of [[fill, 0x3a3a3c], [kerb, 0xd4d2cc], [walk, 0x9a9890]]) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide })));
  }
  // the roundabout's island: grass, a fountain, and a steel ring standing in it
  const island = new THREE.Mesh(new THREE.CircleGeometry(ROUND.r - 4.75, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x6a9a58 }));
  island.position.set(ROUND.x, 0.02, ROUND.z);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(11, 11.5, 0.9, 40), new THREE.MeshLambertMaterial({ color: 0xbdb8ad }));
  basin.position.set(ROUND.x, 0.45, ROUND.z);
  solid(ROUND.x, ROUND.z, ROUND.x, ROUND.z, 11.5);
  const water = new THREE.Mesh(new THREE.CircleGeometry(10.4, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x4f9cc9, roughness: 0.1, metalness: 0.2 }));
  water.position.set(ROUND.x, 0.92, ROUND.z); // just over the basin's rim
  const sculpture = new THREE.Mesh(new THREE.TorusGeometry(8, 0.8, 14, 64), new THREE.MeshStandardMaterial({ color: 0xdfe3e8, metalness: 1, roughness: 0.15 }));
  sculpture.position.set(ROUND.x, 9.6, ROUND.z);
  sculpture.rotation.y = Math.PI / 4; // square to neither street, so it reads as a ring from every way in
  scene.add(island, basin, water, sculpture);
}
// the roads added since the split (roads/core.js, addRoad): two-lane, no rails within 25 m of their ends, where they join
for (const r of ADDED) setPiece(r.piece), twoLane(r, undefined, i => awayFrom(r, r.P[0], 25)(i) && awayFrom(r, r.P[r.N], 25)(i));
