// world/karak-tiles.js - a run's land and roads drawn tile by tile near the car (tileRun; the Karak run's kBuild, karakTick). Uses: world/terrain, roads, world/karak, world/road-meshes, world/build, render, settings, three.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import KARAK from '../../karak.js?v=6';
import { gfx } from '../settings.js';
import { scene, camera } from '../render.js';
import { KARAK_ROADS, LP, RNR, HOME4, HOME3, onRoad, squareAt } from '../roads/index.js';
import { solid, setPiece, piece, claim, tired, drain } from './build.js';
import { ground } from './road-meshes.js';
import { KT_W, KARAK_GRID, noise } from './terrain.js';
import { KSTRIPS, PLAZAS } from './karak.js';
// the run's tiles, drawn near the car only: its land (the grid's triangles - under the roads too, gen.mjs keeps it under
// their asphalt - but not those mixing a road and the tunnel, its mouths, nor on the hills' own land, nor down on the
// plain), its roads' stripes and its trees - rainforest, and an oil palm estate along the LPT - built within 2 km of the
// camera, two a frame - or a slice a frame, streamed (world/stream.js) - (their trees shown within ~1.4 km), and let go
// past 3 km. Each in its tile's own frame (its
// corner the origin), so they hold steady even 75 km out
export const kMats = new Map(), kMat = (color, lit) => {
  const key = color + (lit ? 'lit' : '');
  if (!kMats.has(key)) kMats.set(key, lit ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }));
  return kMats.get(key);
};
for (const [, , , , , color, , lit] of KSTRIPS) kMat(color, lit); // (all made now, for the weather to find)
export const kLandMat = new THREE.MeshLambertMaterial({ vertexColors: true }), kTreeMat = new THREE.MeshLambertMaterial({ vertexColors: true });
export const kTint = (geo, hex) => { const c = new THREE.Color(hex), n = geo.attributes.position.count; geo.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, k) => [c.r, c.g, c.b][k % 3]), 3)); return geo; };
export const kBare = g => { g = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(a)) g.deleteAttribute(a); return g; };
// a rainforest tree: a straight trunk, a broad crown of two lumps; an oil palm: its trunk and a drooping crown of fronds
export const kTreeGeo = mergeGeometries([kTint(new THREE.CylinderGeometry(0.25, 0.4, 9, 5, 1, true).translate(0, 4.5, 0), 0x5b4632),
  kTint(new THREE.IcosahedronGeometry(1, 0).scale(4.6, 2.6, 4.6).translate(0, 10, 0), 0xffffff), kTint(new THREE.IcosahedronGeometry(1, 0).scale(3, 2, 3).translate(1.6, 12, -1), 0xe6e6e6)].map(kBare));
export const kPalmGeo = mergeGeometries([kTint(new THREE.CylinderGeometry(0.3, 0.38, 5.5, 5, 1, true).translate(0, 2.75, 0), 0x6b5a44),
  kTint(new THREE.ConeGeometry(4.2, 2.6, 7, 1, true).rotateX(Math.PI).translate(0, 5.9, 0), 0xffffff), kTint(new THREE.ConeGeometry(1.2, 2, 5, 1, true).translate(0, 7, 0), 0xffffff)].map(kBare));
export const JUNGLE = [0x2f5a29, 0x26502a, 0x3b6630, 0x1f4622, 0x45703a].map(h => new THREE.Color(h)), PALMS = [0x4d7a2f, 0x58873a, 0x436d2a].map(h => new THREE.Color(h));
// where no tree grows: the plazas, the rest areas, the homes and drives, round the resort's and Gohtong Jaya's buildings
export const kClear = [
  ...PLAZAS.map(p => [p.r.P[p.i].x, p.r.P[p.i].z, p.w + 40]),
  ...RNR.flatMap(p => [1, -1].map(s => { const j = p.i + 20; return [p.r.P[j].x + p.r.L[j].x * s * 35, p.r.P[j].z + p.r.L[j].z * s * 35, 90]; })),
  [HOME4.x, HOME4.z, 45], [HOME3.x, HOME3.z, 60],
  ...KARAK.buildings.map(([foot]) => { const x = foot.reduce((a, p) => a + p[0], 0) / foot.length, z = foot.reduce((a, p) => a + p[1], 0) / foot.length; return [x, z, Math.max(...foot.map(p => Math.hypot(p[0] - x, p[1] - z))) + 10]; }),
];
export const kRnd = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
// a run's tiles (the run, its land grid, roads, where no tree grows, which tiles are an oil palm estate, the road the estate's
// rows follow): key(x, z) the tile there, samples (tile -> road -> its samples there), tiles, built, build, drop, tick;
// for the streaming (world/stream.js) a tile's make (its build in slices) and square (its piece), scan (what's wanted)
export function tileRun({ run, grid, roads, clear, estate, palms }) {
  const T = grid.T, W = grid.W, key = (x, z) => Math.floor((x - T.x0) / W) * 4096 + Math.floor((z - T.z0) / W), samples = new Map();
  for (const r of roads) for (let i = 0; i < r.N; i++) {
    const k = key(r.P[i].x, r.P[i].z);
    if (!samples.has(k)) samples.set(k, new Map());
    const m = samples.get(k);
    if (!m.has(r)) m.set(r, []);
    m.get(r).push(i);
  }
  const tiles = [...new Set([...T.tiles.map(([i, j]) => i * 4096 + j), ...samples.keys()])], built = new Map(), solids = new Set();
  const square = key => { const ti = Math.floor(key / 4096), tj = key - ti * 4096; return squareAt(run, T.x0 + ti * W + W / 2, T.z0 + tj * W + W / 2); }; // (all of a tile its square's: world/build, roads/pieces)
  function build(key, warm) { const was = piece; setPiece(square(key)); drain(make(key, warm === true)); setPiece(was); } // (as kWarm.forEach(kBuild): warm only if true)
  function* make(key, warm = false) { // (warm: for the warm-up only - its trees made solid when it's built for real)
    const ti = Math.floor(key / 4096), tj = key - ti * 4096, ox = T.x0 + ti * W, oz = T.z0 + tj * W, g = new THREE.Group(), c = new THREE.Color();
    g.position.set(ox, 0, oz);
    const t = grid.index.get(ti + ',' + tj), isEstate = estate(ox); // (past Karak: the LPT's)
    if (t !== undefined) { // the land
      const N = grid.N, pos = new Float32Array(N * N * 3), nrm = new Float32Array(N * N * 3), col = new Float32Array(N * N * 3), flag = new Uint8Array(N * N), low = new Uint8Array(N * N), index = [];
      const h = (gi, gj) => grid.at(gi, gj)?.[0];
      const near = new Uint8Array(N * N); // within ~40 m of a road (2 grid steps from one): a cut or a fill there, not a hillside
      for (let b = -2; b < N + 2; b++) { for (let a = -2; a < N + 2; a++) if (((a >= 0 && b >= 0 && a < N && b < N ? grid.data[t * N * N + b * N + a] : grid.at(ti * T.tile + a, tj * T.tile + b)?.[1]) & 3) === 1) for (let db = -2; db <= 2; db++) for (let da = -2; da <= 2; da++) { const bb = b + db, aa = a + da; if (bb >= 0 && aa >= 0 && bb < N && aa < N) near[bb * N + aa] = 1; } if (tired()) yield; }
      for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) {
        const k = b * N + a, v = grid.data[t * N * N + k], y = (v >> 2) / 5 - 100, gi = ti * T.tile + a, gj = tj * T.tile + b;
        pos.set([a * T.cell, y, b * T.cell], k * 3);
        flag[k] = v & 3; low[k] = y < -0.08;
        const nx = ((h(gi - 1, gj) ?? y) - (h(gi + 1, gj) ?? y)) / (2 * T.cell), nz = ((h(gi, gj - 1) ?? y) - (h(gi, gj + 1) ?? y)) / (2 * T.cell), l = Math.hypot(nx, 1, nz);
        nrm.set([nx / l, 1 / l, nz / l], k * 3);
        // rainforest green, mottled; montane higher up, lighter in the estates; bare red laterite or rock on the cuts
        const x = ox + a * T.cell, z = oz + b * T.cell, mott = noise.noise(x / 90, z / 90, 3.1) * 0.5 + 0.5, up = 1 / l;
        c.setHex(isEstate ? 0x557f37 : y > 1250 ? 0x35603a : 0x2c5726).lerp(c.clone().setHex(isEstate ? 0x6a8f45 : 0x3d6b2e), mott);
        if (up < 0.85 && near[k]) c.lerp(c.clone().setHex(0x7d5a40), 0.6 * THREE.MathUtils.smoothstep(0.85 - up, 0, 0.25)); // red laterite on the cuts
        else if (up < 0.6) c.lerp(c.clone().setHex(0x5f5e4c), 0.5 * THREE.MathUtils.smoothstep(0.6 - up, 0, 0.2)); // rock on the steepest
        c.lerp(ground.material.color, 1 - THREE.MathUtils.smoothstep(y, -0.1, 2.5)); // (no seam where it meets the plain)
        col.set([c.r, c.g, c.b], k * 3);
        if (a === N - 1 && tired()) yield; // (a row at a time)
      }
      const skip = (...ks) => ks.some(k => flag[k] === 3) || ks.every(k => low[k]) || (ks.every(k => flag[k]) && ks.some(k => flag[k] === 1) && ks.some(k => flag[k] === 2));
      for (let b = 0; b < T.tile; b++) for (let a = 0; a < T.tile; a++) {
        const k00 = b * N + a, k10 = k00 + 1, k01 = k00 + N, k11 = k01 + 1;
        if (!skip(k00, k01, k10)) index.push(k00, k01, k10);
        if (!skip(k10, k01, k11)) index.push(k10, k01, k11);
      }
      if (index.length) {
        const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('normal', new THREE.BufferAttribute(nrm, 3)).setAttribute('color', new THREE.BufferAttribute(col, 3));
        geo.setIndex(index);
        g.add(new THREE.Mesh(geo, kLandMat));
      }
      if (tired()) yield;
    }
    const mine = samples.get(key); // the roads' stripes, by colour
    if (mine) {
      const parts = new Map();
      for (const [r, O1, y1, O2, y2, color, on, lit] of KSTRIPS) {
        const list = mine.get(r);
        if (!list) continue;
        const v = [], at = (i, o, y) => [r.P[i].x + r.L[i].x * o - ox, r.P[i].y + y, r.P[i].z + r.L[i].z * o - oz];
        for (const i of list) {
          const f = on(i);
          if (!f) continue;
          const a = at(i, O1(i), y1), b = at(i, O2(i), y2);
          let p = at(i + 1, O1(i + 1), y1), q = at(i + 1, O2(i + 1), y2);
          if (f < 1) p = p.map((w, k) => a[k] + (w - a[k]) * f), q = q.map((w, k) => b[k] + (w - b[k]) * f);
          v.push(...a, ...b, ...p, ...b, ...q, ...p);
        }
        if (!v.length) continue;
        const m = kMat(color, lit);
        if (!parts.has(m)) parts.set(m, []);
        parts.get(m).push(v);
        if (tired()) yield;
      }
      for (const [m, vs] of parts) {
        const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(vs.flat(), 3));
        geo.computeVertexNormals();
        g.add(new THREE.Mesh(geo, m));
        if (tired()) yield;
      }
    }
    if (t !== undefined) { // the trees: rainforest, or the estate's palms in rows (blocks of them, some fallow) by the LPT
      const rnd = kRnd(key + 7), list = [], firstTime = !warm && !solids.has(key);
      const clearHere = clear.filter(([x, z, r]) => x + r > ox && x - r < ox + W && z + r > oz && z - r < oz + W), cleared = (x, z) => clearHere.some(([cx, cz, r]) => (x - cx) ** 2 + (z - cz) ** 2 < r * r);
      const lp = []; // the LPT's line nearby (for the estate's rows along it)
      if (isEstate) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const i of samples.get((ti + a) * 4096 + tj + b)?.get(palms) ?? []) if (i % 6 === 0) lp.push(palms.P[i]);
      const plant = (x, z, palm, s) => {
        const y = grid.height(x, z), r = onRoad(x, z);
        if (y === undefined || y < 0.3 || r.out < (palm ? 9 : 7) || cleared(x, z)) return;
        const gi = Math.round((x - T.x0) / T.cell), gj = Math.round((z - T.z0) / T.cell), f = grid.at(gi, gj)?.[1];
        if (f) return;
        list.push([x - ox, y - 0.3, z - oz, s, palm]);
        if (firstTime && r.out < 40) solid(x, z, x, z, palm ? 0.5 : 0.6);
      };
      if (isEstate) {
        for (let bz = 0; bz < W; bz += 120) for (let bx = 0; bx < W; bx += 120) { // blocks within 220 m of the road; a quarter fallow
          const mx = ox + bx + 60, mz = oz + bz + 60;
          if (rnd() < 0.25 || !lp.some(p => Math.hypot(p.x - mx, p.z - mz) < 220)) continue;
          for (let z = bz + 5; z < bz + 120; z += 10) { for (let x = bx + 5 + (Math.round(z / 10) % 2) * 5; x < bx + 120; x += 10) if (list.length < 3000) plant(ox + x, oz + z, true, 0.85 + rnd() * 0.3); if (tired()) yield; }
        }
        for (let n = 0; n < 60; n++) plant(ox + rnd() * W, oz + rnd() * W, false, 0.8 + rnd() * 0.6);
      } else for (let n = 0; n < 420; n++) { plant(ox + rnd() * W, oz + rnd() * W, false, 0.75 + rnd() * 0.8); if (n % 20 === 19 && tired()) yield; }
      for (const palm of [false, true]) {
        const these = list.filter(p => p[4] === palm);
        if (!these.length) continue;
        const trees = new THREE.InstancedMesh(palm ? kPalmGeo : kTreeGeo, kTreeMat, these.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
        for (let n = 0; n < these.length; n++) {
          const [x, y, z, s] = these[n];
          trees.setMatrixAt(n, m4.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(0, rnd() * 6.28, 0)), new THREE.Vector3(s, s * (0.85 + rnd() * 0.3), s)));
          trees.setColorAt(n, (palm ? PALMS : JUNGLE)[Math.floor(rnd() * (palm ? 3 : 5))]);
          if (n % 200 === 199 && tired()) yield;
        }
        g.add(trees);
        (g.userData.trees ??= []).push(trees);
        if (tired()) yield;
      }
      if (!warm) solids.add(key);
    }
    if (g.children.length) scene.add(g); // (a tile with nothing drawn - a road's over the old hills' own land, the plain - not even looked at)
    built.set(key, g);
  }
  function drop(key) {
    const g = built.get(key);
    scene.remove(g);
    claim(g, null);
    g.traverse(o => o.isInstancedMesh ? o.dispose() : o.geometry?.dispose()); // (the trees: their instances - their cone or palm is every tile's)
    built.delete(key);
  }
  // each frame: the tiles within 2.7 km of the camera (x the Settings' view distance) built, nearest first (two a frame, or all at once after a jump),
  // those past 3 km let go. scan: those wanted, nearest first (busy: one being built, not wanted again), the rest let go
  function scan(cx, cz, busy) {
    const want = [];
    for (const key of tiles) {
      const ti = Math.floor(key / 4096), tj = key - ti * 4096, d = Math.hypot(T.x0 + (ti + 0.5) * W - cx, T.z0 + (tj + 0.5) * W - cz);
      if (d < 2700 * gfx.view && !built.has(key)) { if (key !== busy) want.push([d, key]); }
      else if (d > 3700 * gfx.view && built.has(key)) drop(key);
      else if (built.has(key)) for (const m of built.get(key).userData.trees ?? []) m.visible = d < 1900 * gfx.view; // (the trees of the far tiles lost in the haze anyway)
    }
    return want.sort((a, b) => a[0] - b[0]);
  }
  let jump = true;
  function tick() {
    for (const [, key] of scan(camera.position.x, camera.position.z, api.busy).slice(0, jump ? Infinity : 2)) build(key);
    jump = false;
  }
  const api = { key, samples, tiles, built, solids, build, drop, tick, make, square, scan, busy: undefined }; // (busy: the tile world/stream.js is building)
  return api;
}
export const KARAK_TILES = tileRun({ run: 'karak', grid: KARAK_GRID, roads: KARAK_ROADS, clear: kClear, estate: ox => ox + KT_W / 2 < LP.P[0].x, palms: LP });
export const kTileKey = KARAK_TILES.key, kSamples = KARAK_TILES.samples, kTiles = KARAK_TILES.tiles, kBuilt = KARAK_TILES.built, kSolids = KARAK_TILES.solids, kBuild = KARAK_TILES.build, kDrop = KARAK_TILES.drop, karakTick = KARAK_TILES.tick;
