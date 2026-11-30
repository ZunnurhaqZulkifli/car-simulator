// world/build.js - what the world is built with: solids (what the car hits, in 40 m cells), strips along roads, merged batches. Uses: config, roads, render, three.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAR } from '../config.js';
import { scene } from '../render.js';
import { CELL, A_STATIONS } from '../roads/index.js';
// Collisions: what stands in the car's way - walls, guardrails, buildings, posts, trees - kept as capsules (a segment
// a-b and r round it; a = b for a post or a tree) standing from y0 to y1, in 40 m cells, each in every cell that a car
// circle touching it could be centred in. The car is three circles along its length (collide, below)
export const CAR_R = (CAR.width ?? 1.9) / 2, solids = new Map();
export let solidBend = null; export const setSolidBend = v => (solidBend = v); export const bentSolids = []; // while a town is built (planned square): its bend; what it put down, bent (the self-check)
export function solid(ax, az, bx, bz, r = 0, y0 = -Infinity, y1 = Infinity) {
  if (solidBend) { [ax, az] = solidBend(ax, az); [bx, bz] = solidBend(bx, bz); bentSolids.push(ax, az, bx, bz, r); }
  const m = r + CAR_R, cell = v => Math.floor(v / CELL);
  for (let i = cell(Math.min(ax, bx) - m); i <= cell(Math.max(ax, bx) + m); i++)
    for (let j = cell(Math.min(az, bz) - m); j <= cell(Math.max(az, bz) + m); j++) {
      const k = i + ',' + j;
      if (!solids.has(k)) solids.set(k, []);
      solids.get(k).push(ax, az, bx, bz, r, y0, y1);
    }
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
  } else squares(g, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }));
}
// geometry g (unindexed, positions) drawn in 6 km squares: its triangles by the square of their first corner, each
// square a mesh of its own about its middle
export const SQ = 6000;
export function squares(g, material) {
  const p = g.attributes.position.array, parts = new Map();
  for (let t = 0; t < p.length; t += 9) {
    const k = Math.floor(p[t] / SQ) * 1e5 + Math.floor(p[t + 2] / SQ);
    if (!parts.has(k)) parts.set(k, []);
    parts.get(k).push(t);
  }
  for (const [k, ts] of parts) {
    const ox = (Math.floor(k / 1e5 + 0.5) + 0.5) * SQ, oz = (k - Math.floor(k / 1e5 + 0.5) * 1e5 + 0.5) * SQ, v = new Float32Array(ts.length * 9);
    ts.forEach((t, n) => { for (let q = 0; q < 9; q += 3) v.set([p[t + q] - ox, p[t + q + 1], p[t + q + 2] - oz], n * 9 + q); });
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(v, 3)), mesh = new THREE.Mesh(geo, material);
    geo.computeVertexNormals();
    mesh.position.set(ox, 0, oz);
    scene.add(mesh);
  }
}
// while batch is set (colour -> geometries), strips gather there, to be drawn by endBatch as one mesh per colour
export let batch; export const setBatch = v => (batch = v);
export function endBatch() {
  for (const [color, geos] of batch) squares(mergeGeometries(geos), new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }));
  batch = undefined;
}
export const dashed = i => [1, 0.5, 0, 0][i % 4]; // 4.5 m dash, 7.5 m gap (JKR's broken lane line, Malaysia)
export const paint = (r, o, w, on) => strip(r, o - w / 2, 0.02, o + w / 2, 0.02, 0xeeeeee, on);
export const nearStation = (i, m, s) => A_STATIONS.some(([at, side]) => side === s && Math.abs(i - at) <= m);
export const awayFrom = (r, p, m) => i => Math.hypot(r.P[i].x - p.x, r.P[i].z - p.z) > m;
// where something joins a road, the edge on that side opens - no line or guardrail within m of the spot
export const spot = (r, i, m) => ({ x: r.P[i].x, z: r.P[i].z, m });
export const opens = (r, spots) => (i, s) => spots.some(p => Math.hypot(r.P[i].x - p.x, r.P[i].z - p.z) < p.m &&
  Math.sign((p.x - r.P[i].x) * r.L[i].x + (p.z - r.P[i].z) * r.L[i].z) === s);
