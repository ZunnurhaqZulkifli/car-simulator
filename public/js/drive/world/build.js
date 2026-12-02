// world/build.js - what the world is built with: solids (what the car hits, in 40 m cells), strips along roads, merged batches; what each piece built (setPiece, PIECE), a mesh built for several split a piece each (byPiece, extra); a streamed piece's makers (BUILDS, at). Uses: config, roads/core, roads/pieces, render, three.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAR } from '../config.js';
import { scene } from '../render.js';
import { CELL } from '../roads/core.js';
import { PIECE, STREAMED, RUNS, pieceAt } from '../roads/pieces.js';
// The pieces (roads/pieces.js) and what each built, PIECE[id]: while setPiece(id) is in force everything built is that
// piece's - each solid (the cells it's in: i0, i1, j0, j1 a solid), the POLES, POOLS and GLOWS pushed (index ranges
// [from, to)), the terrain's trees (instance ranges: world/terrain.js) and every object added to the scene. A run's
// (karak, johor) goes to the town or square it stands in (pieceAt): a solid by its middle, a lamp by its spot, an object
// by its box once the warm-up has them all (placeObject, loop.js) - one bigger than a square stays the run's. Something
// built for several pieces at once is split, a piece each (byPiece, squares); 'shared' stays empty (what must stay built
// whichever pieces are is core's, or no piece's: tools/stream/pieces-check.mjs). setPiece(null) ends it: the car, the
// traffic, the sky. Streamed (world/stream.js: STREAMED, the runs' towns and squares) a piece also keeps its
// solids themselves (vals: cell -> its capsules there), to take them out again when it's dropped; UNBUILT the streamed
// pieces not built now. (PIECE and STREAMED fill as the country's pieces are declared: roads/pieces.js)
export { PIECE, STREAMED };
export const UNBUILT = new Set();
export let piece = null;
export const OWNER = new WeakMap(), RECORDED = {}, BATCHED = new WeakMap(); // an object's piece; the lists recordList keeps; a batched strip's piece
export const ownerOf = o => OWNER.get(o) ?? null;
export const pieceHere = (x, z, id = piece) => RUNS[id] ? pieceAt(id, x, z) : id; // (the piece being built, or id: a run's, its place at x, z)
export const owners = name => { const o = []; for (const id in PIECE) for (const [a, b] of PIECE[id][name]) for (let k = a; k < b; k++) o[k] = id; return o; }; // (a recorded list's items' pieces, by index)
export const addSpan = (ranges, k) => { const r = ranges.at(-1); if (r?.[1] === k) r[1]++; else ranges.push([k, k + 1]); };
export const recordList = (name, list, xz) => (RECORDED[name] = { list, xz, from: list.length }); // what's pushed onto list from now on: each the piece's it was pushed in (xz: where it stands)
export function setPiece(id) {
  for (const [name, t] of Object.entries(RECORDED)) {
    if (piece) for (let k = t.from; k < t.list.length; k++) addSpan(PIECE[RUNS[piece] ? pieceAt(piece, ...t.xz(t.list[k])) : piece][name], k);
    t.from = t.list.length;
  }
  return (piece = id);
}
export let collect = null; export const setCollect = v => (collect = v); // (a Set: every object claimed goes there too - world/stream.js, what a build made)
export function claim(o, id) { // object o handed to piece id (null: to none)
  const was = OWNER.get(o);
  if (was) PIECE[was].scene.delete(o);
  if (id) PIECE[id].scene.add(o), OWNER.set(o, id), collect?.add(o); else OWNER.delete(o);
}
export function placeObject(o, box) { // a run's object to its place, by its box's middle - or where it stands, drawing nothing - unless it's bigger than a square
  const run = OWNER.get(o);
  if (!RUNS[run]) return;
  const s = box.getSize(new THREE.Vector3()), c = box.isEmpty() ? o.position : box.getCenter(new THREE.Vector3());
  if (Math.max(s.x, s.z) <= RUNS[run].S) claim(o, pieceAt(run, c.x, c.z));
}
{ const add = scene.add; scene.add = function (...o) { if (piece) for (const x of o) claim(x, piece); return add.apply(this, o); }; } // (what's added while a piece is built is its)
// three draws four Math.random for each object, geometry, material and texture it makes (their uuids): what a split adds
// is made with draws of its own, so the page's - where the trees and the traffic go, as a seeded probe replays them - are
// as they were (shortcut: make must draw none of the page's own)
export let ownDraw = 0x2545f491;
const ownRandom = () => (ownDraw = (Math.imul(ownDraw, 1664525) + 1013904223) >>> 0) / 4294967296;
// a seeded draw of its own (a tile's trees, the ring's forest): the same every drive
export const kRnd = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
export function extra(make) { const random = Math.random; Math.random = ownRandom; try { return make(); } finally { Math.random = random; } }
// a build in slices (world/stream.js): a generator that yields once it's past due (performance.now()), so it's run a
// slice a frame; drained at once (drain) as the page loads, when due is Infinity and nothing yields
export let due = Infinity; export const setDue = v => (due = v);
export const tired = () => due < Infinity && performance.now() > due;
export const drain = g => { let r; while (!(r = g.next()).done); return r.value; };
// what's built at a streamed piece (a run's town or square) kept as a maker, BUILDS[the piece], each run when that piece
// is built (world/stream.js: a maker may hand back a generator, run a slice at a time), in the order the page makes them
// unstreamed; at(id, make): kept there - or, a piece not streamed (?stream=0: none is), made at once
export const BUILDS = {};
export const at = (id, make) => { if (STREAMED.has(id)) (BUILDS[id] ??= []).push(make); else { const g = make(); if (g?.next) drain(g); } };
// an unindexed geometry's computeVertexNormals() in slices: three r182's own arithmetic, so the same normals to the bit
export function* normalsOf(geo) {
  const p = geo.attributes.position, n = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3), pA = new THREE.Vector3(), pB = new THREE.Vector3(), pC = new THREE.Vector3(), cb = new THREE.Vector3(), ab = new THREE.Vector3();
  geo.setAttribute('normal', n);
  for (let i = 0; i < p.count; i += 3) {
    pA.fromBufferAttribute(p, i); pB.fromBufferAttribute(p, i + 1); pC.fromBufferAttribute(p, i + 2);
    cb.subVectors(pC, pB); ab.subVectors(pA, pB); cb.cross(ab);
    n.setXYZ(i, cb.x, cb.y, cb.z); n.setXYZ(i + 1, cb.x, cb.y, cb.z); n.setXYZ(i + 2, cb.x, cb.y, cb.z);
    if (i % 3000 === 0 && tired()) yield;
  }
  for (let i = 0; i < n.count; i++) { pA.fromBufferAttribute(n, i).normalize(); n.setXYZ(i, pA.x, pA.y, pA.z); if (i % 3000 === 0 && tired()) yield; } // (normalizeNormals)
  n.needsUpdate = true;
}
// o, an InstancedMesh or Points built for several pieces, split into one per piece by of[n] (its n-th instance's or
// point's): the first piece keeps o, each other gets a copy (o's geometry - a Points' its own, of the same attributes -
// and o's material: no new shader) made aside (extra). Each in the scene, its piece's. [[piece, object, its n's], ...]
export function byPiece(o, of) {
  const groups = new Map(), inst = o.isInstancedMesh, from = inst ? { instanceMatrix: o.instanceMatrix, instanceColor: o.instanceColor } : { ...o.geometry.attributes };
  of.forEach((id, n) => (groups.get(id) ?? groups.set(id, []).get(id)).push(n));
  const pick = (a, ns) => { const s = a.itemSize, v = new a.array.constructor(ns.length * s); ns.forEach((n, k) => v.set(a.array.subarray(n * s, n * s + s), k * s)); return v; };
  return [...groups].map(([id, ns], k) => {
    const m = k ? extra(() => inst ? new THREE.InstancedMesh(o.geometry, o.material, ns.length) : new THREE.Points(new THREE.BufferGeometry(), o.material)) : o;
    if (inst) Object.assign(m, { count: ns.length, instanceMatrix: new THREE.InstancedBufferAttribute(pick(from.instanceMatrix, ns), 16), instanceColor: from.instanceColor && new THREE.InstancedBufferAttribute(pick(from.instanceColor, ns), 3) });
    else for (const [name, a] of Object.entries(from)) m.geometry.setAttribute(name, new THREE.BufferAttribute(pick(a, ns), a.itemSize));
    if (k) { m.position.copy(o.position); m.frustumCulled = o.frustumCulled; m.updateMatrix(); m.matrixAutoUpdate = o.matrixAutoUpdate; }
    scene.add(m);
    claim(m, id);
    return [id, m, ns];
  });
}
// Collisions: what stands in the car's way - walls, guardrails, buildings, posts, trees - kept as capsules (a segment
// a-b and r round it; a = b for a post or a tree) standing from y0 to y1, in 40 m cells, each in every cell that a car
// circle touching it could be centred in. The car is three circles along its length (collide, below)
export const CAR_R = (CAR.width ?? 1.9) / 2, solids = new Map();
export let solidBend = null; export const setSolidBend = v => (solidBend = v); export const bentSolids = []; // while a town is built (planned square): its bend; what it put down, bent (the self-check)
export function solid(ax, az, bx, bz, r = 0, y0 = -Infinity, y1 = Infinity) {
  if (solidBend) { [ax, az] = solidBend(ax, az); [bx, bz] = solidBend(bx, bz); bentSolids.push(ax, az, bx, bz, r); }
  const m = r + CAR_R, cell = v => Math.floor(v / CELL), i0 = cell(Math.min(ax, bx) - m), i1 = cell(Math.max(ax, bx) + m), j0 = cell(Math.min(az, bz) - m), j1 = cell(Math.max(az, bz) + m);
  const P = piece && PIECE[pieceHere((ax + bx) / 2, (az + bz) / 2)], vals = P?.vals;
  for (let i = i0; i <= i1; i++)
    for (let j = j0; j <= j1; j++) {
      const k = i + ',' + j;
      if (!solids.has(k)) solids.set(k, []);
      solids.get(k).push(ax, az, bx, bz, r, y0, y1);
      if (vals) (vals.get(k) ?? vals.set(k, []).get(k)).push(ax, az, bx, bz, r, y0, y1);
    }
  if (P) P.solids.push(i0, i1, j0, j1);
}

// ribbon along a road between two (offset, height) edges; flat for paint, upright for walls (solid if they stand
// above bumper height); `on` picks the samples
export function strip(r, o1, y1, o2, y2, color, on = () => true) {
  const v = [];
  const at = (i, o, y) => [r.P[i].x + r.L[i].x * o, r.P[i].y + y + (r.bank ? r.bank[i] * o : 0), r.P[i].z + r.L[i].z * o]; // (bank: see onGrade)
  for (let i = 0; i < r.N; i++) {
    const f = on(i); // a fraction paints just the start of the 3 m segment (dashes finer than the samples)
    if (!f) continue;
    const a = at(i, o1, y1), b = at(i, o2, y2);
    let c = at(i + 1, o1, y1), d = at(i + 1, o2, y2);
    if (f < 1) c = c.map((v, k) => a[k] + (v - a[k]) * f), d = d.map((v, k) => b[k] + (v - b[k]) * f);
    v.push(...a, ...b, ...c, ...b, ...d, ...c);
    if (o1 === o2 && Math.max(y1, y2) > 0.3) solid(a[0], a[2], c[0], c[2], 0, Math.min(a[1], b[1], c[1], d[1]), Math.max(a[1], b[1], c[1], d[1]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  if (batch) {
    if (!batch.has(color)) batch.set(color, []);
    batch.get(color).push(g);
    BATCHED.set(g, piece);
  } else squares(g, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }));
}
// geometry g (unindexed, positions) drawn in 6 km squares: its triangles by the square of their first corner, each
// square a mesh of its own about its middle - a mesh a piece, by (a batch's): [first triangle, piece] of each geometry
// merged into g (a square's first as ever, any other piece's made aside: extra)
export const SQ = 6000;
export function squares(g, material, by = null) {
  const p = g.attributes.position.array, parts = new Map(); // (each square's triangles, by piece)
  for (let t = 0, q = 0; t < p.length; t += 9) {
    if (by) while (q + 1 < by.length && by[q + 1][0] * 9 <= t) q++;
    const k = Math.floor(p[t] / SQ) * 1e5 + Math.floor(p[t + 2] / SQ), id = by ? by[q][1] : piece, sq = parts.get(k) ?? parts.set(k, new Map()).get(k);
    (sq.get(id) ?? sq.set(id, []).get(id)).push(t);
  }
  for (const [k, ids] of parts) [...ids].forEach(([id, ts], n) => {
    const ox = (Math.floor(k / 1e5 + 0.5) + 0.5) * SQ, oz = (k - Math.floor(k / 1e5 + 0.5) * 1e5 + 0.5) * SQ, v = new Float32Array(ts.length * 9);
    ts.forEach((t, n) => { for (let q = 0; q < 9; q += 3) v.set([p[t + q] - ox, p[t + q + 1], p[t + q + 2] - oz], n * 9 + q); });
    const make = () => new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(v, 3)), material), mesh = n ? extra(make) : make();
    mesh.geometry.computeVertexNormals();
    mesh.position.set(ox, 0, oz);
    scene.add(mesh);
    claim(mesh, id);
  });
}
// while batch is set (colour -> geometries), strips gather there, to be drawn by endBatch as one mesh per colour
export let batch; export const setBatch = v => (batch = v);
export function endBatch() {
  for (const [color, geos] of batch) {
    let t = 0;
    const by = geos.map(g => { const at = t; t += g.attributes.position.count / 3; return [at, BATCHED.get(g) ?? piece]; }); // (each strip's piece, by its first triangle)
    squares(mergeGeometries(geos), new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }), by);
  }
  batch = undefined;
}
export const dashed = i => [1, 0.5, 0, 0][i % 4]; // 4.5 m dash, 7.5 m gap (JKR's broken lane line, Malaysia)
export const paint = (r, o, w, on) => strip(r, o - w / 2, 0.02, o + w / 2, 0.02, 0xeeeeee, on);
export const awayFrom = (r, p, m) => i => Math.hypot(r.P[i].x - p.x, r.P[i].z - p.z) > m;
// where something joins a road, the edge on that side opens - no line or guardrail within m of the spot
export const spot = (r, i, m) => ({ x: r.P[i].x, z: r.P[i].z, m });
export const opens = (r, spots) => (i, s) => spots.some(p => Math.hypot(r.P[i].x - p.x, r.P[i].z - p.z) < p.m &&
  Math.sign((p.x - r.P[i].x) * r.L[i].x + (p.z - r.P[i].z) * r.L[i].z) === s);
