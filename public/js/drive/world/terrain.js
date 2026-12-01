// world/terrain.js - the land: terrain heights (terrainAt, surfaceAt), the runs' land grids, its mesh and the trees (core's and the ring's); the car rests on the roads (self-checks). Uses: config, roads, render, world/road-meshes, world/build, three.
import * as THREE from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import KARAK from '../../karak.js?v=6';
import JOHOR from '../../johor.js?v=1';
import { karakLandIn, johorLandIn } from '../config.js';
import { scene, renderer } from '../render.js';
import { PIECE_OF, ROADS, STREETS, T, TR, W, X4, GB, SB, KARAK_ROADS, JOHOR_ROADS, KU, D3, Y3, D4, Y4, HOME, D, XK, XW, KS, WS, NW, UTURNS, CP_ROADS, eachNear, onRoad, BR, CITY, inCity, AV, VIL, CR, SL, VL, UG_RAMPS, UG, UG_ROADS, NR, NPL, NA, NU, M, K1, K2, A, K3, BP1, BP2, V, S, TD, TDA, HT, FUEL_SITES, RW, SIDE, JSIDE, SIGHTS, ON } from '../roads/index.js';
import { nearStation, solid, setPiece, piece, PIECE, addSpan, extra } from './build.js';
import { ground } from './road-meshes.js';
// The land round the mountains and the Nordschleife: a terrain mesh over the box below, flat at its edges where it
// meets the plain (y 0).
// Near a road it follows the road (a ditch alongside, so the coarse grid never pokes through the asphalt); away from
// it, the roads' general height plus peaks and valleys that grow with distance; valley floors stop at the plain
export const LAND = { x0: 2100, x1: 9705, z0: -2000, z1: 7405 };
// a run's land (js/karak-terrain.bin, js/johor-terrain.bin): 20 m grid points in 960 m tiles, each height and flag (1
// under a road, 2 over the tunnel, 3 the hills' own land); bilinear between them. at and height undefined off its tiles
export function landGrid(T, data) {
  const N = T.tile + 1, index = new Map(T.tiles.map(([i, j], t) => [i + ',' + j, t]));
  const at = (gi, gj) => { // the grid point's [height, flag], or undefined (on a tile's edge, either tile's)
    const ti = Math.floor(gi / T.tile), tj = Math.floor(gj / T.tile);
    for (const [a, b] of [[ti, tj], [ti - 1, tj], [ti, tj - 1], [ti - 1, tj - 1]]) {
      const t = index.get(a + ',' + b), u = gi - T.tile * a, v = gj - T.tile * b;
      if (t === undefined || u < 0 || v < 0 || u > T.tile || v > T.tile) continue;
      const h = data[t * N * N + v * N + u];
      return [(h >> 2) / 5 - 100, h & 3];
    }
  };
  const height = (x, z) => {
    const fi = (x - T.x0) / T.cell, fj = (z - T.z0) / T.cell, i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j;
    const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1);
    if (!a || !b || !c || !d) return;
    return a[0] * (1 - u) * (1 - v) + b[0] * u * (1 - v) + c[0] * (1 - u) * v + d[0] * u * v;
  };
  return { T, N, W: T.cell * T.tile, index, data, at, height };
}
export const KARAK_GRID = landGrid(KARAK.terrain, new Uint16Array(await karakLandIn)), JOHOR_GRID = landGrid(JOHOR.terrain, new Uint16Array(await johorLandIn));
export const KT = KARAK_GRID.T, KT_N = KARAK_GRID.N, KT_W = KARAK_GRID.W, ktIndex = KARAK_GRID.index, KARAK_LAND = KARAK_GRID.data, ktAt = KARAK_GRID.at, karakLand = KARAK_GRID.height;
export const johorLand = (x, z) => { const h = JOHOR_GRID.height(x, z); return h === undefined ? h : Math.max(-0.1, h); }; // (the plain's -0.1 is stored as -0.2: the plain where it's faded down to it, by the city)
export const coarse = ROADS.filter(r => r !== T && r !== W && (!r.name || r === GB) && !r.plaza && r.run !== 'johor' && ![KU, D3, Y3, D4, Y4].includes(r) && ![XK, XW, KS, WS, NW].includes(r) && !UTURNS.includes(r) && !STREETS.includes(r) && !CP_ROADS.includes(r) && !r.under).flatMap(r => r.P.filter((_, i) => i % 50 === 0)), noise = new ImprovedNoise(); // (the flat city and track, and the flyover, don't shape the hills, nor the far-off run to Johor; every 150 m keeps the bigger land quick to build)
export function terrainAt(x, z) {
  const edge = Math.min(x - LAND.x0, LAND.x1 - x, z - LAND.z0, LAND.z1 - z);
  if (edge <= 0) return karakLand(x, z) ?? johorLand(x, z) ?? -0.1; // the plain, or a run's land
  let near = Infinity, sw = 0, sy = 0; // the road's height near here, weighted 1/d^4 (so: the road's own height on it)
  eachNear(x, z, 2, (r, i) => {
    if (r === BR || r === XK || r.under || (r === GB && GB.bridge(i))) return; // (on piers, or under the land)
    const d2 = (r.P[i].x - x) ** 2 + (r.P[i].z - z) ** 2, w = 1 / (d2 * d2 + 1e-6);
    near = Math.min(near, d2); sw += w; sy += w * (r === SB && SB.bridge(i) ? 0 : r.P[i].y - r.dip); // (the city link's viaduct: the flat under it, level with the roads it crosses)
  });
  let fw = 0, fy = 0, fd = Infinity, n = 0; // the general height (1/d^2 over coarse samples) and the noise on it
  for (const p of coarse) { const q = (p.x - x) ** 2 + (p.z - z) ** 2; fd = Math.min(fd, q); fw += 1 / (q + 1); fy += p.y / (q + 1); }
  for (let o = 0, a = 1, f = 1 / 700; o < 4; o++, a /= 2, f *= 2) n += a * noise.noise(x * f, z * f, 7.3);
  const far = fy / fw + n * (40 + 220 * THREE.MathUtils.smoothstep(Math.sqrt(fd), 60, 900));
  const h = sw ? THREE.MathUtils.lerp(sy / sw, far, THREE.MathUtils.smoothstep(Math.sqrt(near), 10, 70)) : far;
  const town = THREE.MathUtils.smoothstep(Math.min(x - CITY.x0, CITY.x1 - x, z - CITY.z0, CITY.z1 - z), -120, 0); // the city's flat
  const vil = THREE.MathUtils.smoothstep(VIL.r + 90 - Math.hypot(x - VIL.x, z - VIL.z), 0, 90); // and the village's
  return THREE.MathUtils.lerp(-0.1, Math.max(-0.1, THREE.MathUtils.lerp(THREE.MathUtils.lerp(h, VIL.y - 0.05, vil), -0.05, town)), THREE.MathUtils.smoothstep(edge, 0, 300)); // floors meet the plain
}
// what the car rests on: the road itself on a road, the land off it (near: the car's height, see onRoad)
export const surfaceAt = (x, z, near) => { const r = onRoad(x, z, near); return r.on ? r.y : terrainAt(x, z); };

export let terrain; export const lands = []; // (the mesh: core's part, then the ring's - each userData.kind its own)
setPiece('core'); // (world/build: the land under core and ring - cut in two below, each its piece's)
{ // the terrain mesh, ~15 m grid, coloured grass, then rock where steep or high, then snow (high only round the
  // mountain loop: the Nordschleife's hills, as high, stay green)
  const w = LAND.x1 - LAND.x0, h = LAND.z1 - LAND.z0;
  const tg = new THREE.PlaneGeometry(w, h, Math.round(w / 15), Math.round(h / 15)).rotateX(-Math.PI / 2)
    .translate((LAND.x0 + LAND.x1) / 2, 0, (LAND.z0 + LAND.z1) / 2);
  const tp = tg.attributes.position, col = [], c = new THREE.Color(), kind = new Uint8Array(tp.count); // 0 grass, 1 rock, 2 snow
  for (let i = 0; i < tp.count; i++) { // the grid's corners near a road kept just under its asphalt: a corner out past a flat street's edge, a hair
    // above it, tilted its triangle up through the asphalt (the avenue south of the city, down to one lane between grass)
    const x = tp.getX(i), z = tp.getZ(i);
    let y = terrainAt(x, z);
    eachNear(x, z, 1, (r, j) => { const q = r.P[j]; if (!r.under && y > q.y - 0.05 && y < q.y + 0.5 && Math.hypot(q.x - x, q.z - z) < r.half + 21) y = q.y - 0.05; }); // (21: a 15 m cell's diagonal)
    tp.setY(i, y);
  }
  tg.computeVertexNormals();
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i), z = tp.getZ(i), up = tg.attributes.normal.getY(i);
    const y = tp.getY(i) - 1000 * THREE.MathUtils.smoothstep(Math.hypot(Math.max(3700 - x, 0, x - 6200), Math.max(-1100 - z, 0, z - 1800)), 0, 400);
    kind[i] = y > 240 ? 2 : up < 0.72 || y > 200 ? 1 : 0;
    c.setHex([0x5a7a4a, 0x7d776e, 0xf2f4f6][kind[i]]);
    col.push(c.r, c.g, c.b);
  }
  tg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  scene.add(terrain = new THREE.Mesh(tg, new THREE.MeshLambertMaterial({ vertexColors: true })));
  terrain.userData.kind = kind; // (the season and snow recolour it)
  // the basement ramp's cover: no land (or the plain under it) inside it, from the garage's back wall to where the land's
  // own 15 m triangles have closed over its roof for good (UG.cover)
  const gx = Math.round(w / 15), gz = Math.round(h / 15), meshY = (x, z) => { // the mesh's height at (x, z), on its triangles
    const fx = (x - LAND.x0) * gx / w, fz = (z - LAND.z0) * gz / h, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, at = (a, b) => tp.getY((j + b) * (gx + 1) + i + a);
    return u + v <= 1 ? at(0, 0) + u * (at(1, 0) - at(0, 0)) + v * (at(0, 1) - at(0, 0)) : at(1, 1) + (1 - u) * (at(0, 1) - at(1, 1)) + (1 - v) * (at(1, 0) - at(1, 1));
  };
  const R0 = UG_RAMPS[0], open = R0.P.findLastIndex(p => p.z < UG.z1 - 6 && [UG.x0, HOME.x, UG.x1].some(x => meshY(x, p.z) < p.y + UG.h - 0.05)); // (the roof's top: h - 0.1 over the ramp)
  UG.cover = (R0.P[open + 1] ?? R0.P[R0.N]).z;
  const cut = [new THREE.Plane(new THREE.Vector3(-1, 0, 0), UG.x0 - 0.005), new THREE.Plane(new THREE.Vector3(1, 0, 0), -UG.x1 - 0.005),
    new THREE.Plane(new THREE.Vector3(0, 0, -1), UG.cover), new THREE.Plane(new THREE.Vector3(0, 0, 1), 6 - UG.z1)];
  for (const m of [terrain.material, ground.material]) Object.assign(m, { clippingPlanes: cut, clipIntersection: true }); // (cut where inside all four)
  renderer.localClippingEnabled = true;
  // cut in two along the grid row under the ring's box: north of it the Nordschleife's land (ring), south of it core's -
  // the same corners (heights, normals, colours), the row on the cut in both; core's kept in this mesh, the ring's a copy
  // of it made aside (world/build: extra), on the same material
  const row = Math.floor((PIECE_OF.ring.box[1] - LAND.z0) / (h / gz)), V = gx + 1, part = (r0, r1) => { // (rows of cells r0 to r1: their corners, their triangles)
    const g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(tg.attributes)) g.setAttribute(name, new THREE.BufferAttribute(a.array.slice(r0 * V * a.itemSize, (r1 + 1) * V * a.itemSize), a.itemSize));
    return g.setIndex(Array.from(tg.index.array.subarray(r0 * gx * 6, r1 * gx * 6), i => i - r0 * V));
  };
  terrain.geometry = extra(() => part(0, row));
  terrain.userData.kind = kind.slice(0, (row + 1) * V);
  setPiece('ring');
  const ring = extra(() => new THREE.Mesh(part(row, gz), terrain.material));
  ring.userData.kind = kind.slice(row * V);
  scene.add(ring);
  lands.push(terrain, ring);
}

// trees: along the autobahn, round the racetrack outside its walls, on gentle grass slopes round the mountains and the
// village's roads (not in town or the village), and the forest the Nordschleife runs through, thickest by the track -
// clear of every road (3 m past its edge) and the forecourts; one that runs out of tries by a road isn't planted. 19000,
// in three meshes on one cone and material, each its piece's: trees 0-9999 (the autobahn's, the hills', the track's:
// core), 10000-15999 (the Nordschleife's forest: ring), 16000 on (the west road's: core) - the first made as ever, the
// others aside (world/build: extra); userData.k0 each one's first tree (its colour: weather/sky.js)
export const TREES = 19000, trees = [new THREE.InstancedMesh(new THREE.ConeGeometry(2, 8, 6).translate(0, 4, 0), new THREE.MeshLambertMaterial({ color: 0x2f5a2a }), 10000)];
for (const n of [6000, 3000]) trees.push(extra(() => new THREE.InstancedMesh(trees[0].geometry, trees[0].material, n)));
trees.forEach((t, n) => (t.userData.k0 = [0, 10000, 16000][n]));
export const m = new THREE.Matrix4();
for (let k = 0; k < TREES; k++) {
  const hills = k >= 6000 && k < 9200, track = k >= 9200 && k < 10000, ring = k >= 10000 && k < 16000, west = k >= 16000, mesh = trees[ring ? 1 : west ? 2 : 0], n = k - mesh.userData.k0;
  const r = west ? W : ring ? NR : track ? T : hills ? [M, M, K1, K2, CR, SL][k % 6] : A;
  if (piece !== (ring ? 'ring' : 'core')) setPiece(ring ? 'ring' : 'core'); // (each tree - its solid, its instance - its piece's)
  addSpan(PIECE[piece].trees, k);
  let x, z, y, i, o, g, tries = 0;
  do {
    i = Math.floor(Math.random() * r.N);
    o = (west ? 30 + Math.random() * 170 : track ? 85 + Math.random() * 200 : ring ? 12 + Math.random() ** 2 * 160 : hills ? 14 + Math.random() * 300 : 25 + Math.random() * 120) * (Math.random() < 0.5 ? -1 : 1);
    x = r.P[i].x + r.L[i].x * o; z = r.P[i].z + r.L[i].z * o; y = terrainAt(x, z); g = onRoad(x, z);
  } while (tries++ < 20 && (g.d < (track ? 55 : 14) || g.out < 3 || (r === A && nearStation(i, 30, Math.sign(o))) || inCity(x, z, 20) || Math.hypot(x - VIL.x, z - VIL.z) < VIL.r + 30 || (west && (x < X4.at(-1) + 80 || Math.abs(i - W.iS - 18) < 70)) ||
    ((hills || ring) && ((hills && y > 200) || Math.abs(terrainAt(x + 4, z) - y) > 3 || Math.abs(terrainAt(x, z + 4) - y) > 3))));
  if (g.d < (track ? 55 : 14) || g.out < 3) { mesh.setMatrixAt(n, m.makeScale(0, 0, 0)); continue; }
  mesh.setMatrixAt(n, m.makeTranslation(x, y, z));
  solid(x, z, x, z, 1.8); // the cone, at bumper height
}
setPiece('core'); scene.add(trees[0], trees[2]);
setPiece('ring'); scene.add(trees[1]);
setPiece(null);

// self-checks: the car rests exactly on the mountain and link roads, the drive and the lay-by, the village's roads, the
// Nordschleife and its roads, the aprons, the runway, the flyovers and the bridge and the autobahn and on-ramp under
// them, the car park's and the basement's decks and ramps, and no climb is steeper than 12%
for (const r of [M, K1, K2, K3, BP1, BP2, D, V, S, ...STREETS.filter(r => r !== BR), T, TR, CR, SL, VL, NR, NPL, NA, NU, TD, TDA, HT, ...FUEL_SITES.map(f => f.lane), RW, ...SIDE.map(p => p.apron), ...Object.values(SIGHTS).map(p => p.apron), ...JSIDE.map(p => p.apron)]) for (let i = 0; i < r.N; i += 37) console.assert(Math.abs(surfaceAt(r.P[i].x, r.P[i].z) - r.P[i].y) < 0.05, 'the car should rest on the road', i);
for (const r of [...UTURNS, A, BR, ON, ...CP_ROADS, ...UG_ROADS, XK, XW, KS, WS, NW]) for (let i = 0; i < r.N; i++) console.assert(Math.abs(surfaceAt(r.P[i].x, r.P[i].z, r.P[i].y) - r.P[i].y) < 0.05, 'the car should rest on the road, not the one over or under it', i);
export let steepest = 0;
for (const r of [M, K2, AV, BR, CR, SL, NA, BP1, BP2]) for (let i = 0; i < r.N; i++) steepest = Math.max(steepest, Math.abs(r.P[i + 1].y - r.P[i].y) / Math.hypot(r.P[i + 1].x - r.P[i].x, r.P[i + 1].z - r.P[i].z));
console.assert(steepest < 0.12, 'mountain grades should stay under 12%', steepest);
for (const r of [...KARAK_ROADS, KU, D3, D4, ...JOHOR_ROADS]) for (let i = 0; i < r.N; i += 37) console.assert(Math.abs(surfaceAt(r.P[i].x, r.P[i].z, r.P[i].y) - r.P[i].y) < 0.05, 'the car should rest on the run', r.name, i);
