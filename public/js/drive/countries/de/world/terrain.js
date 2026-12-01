// countries/de/world/terrain.js - Germany's land: the Eifel hills the Nordschleife runs through (LAND: its box and 700 m round, flat at its edges where it meets the plain), their heights (terrainAt, surfaceAt: world/land's), the mesh, the plain round it and the forest along the track (on a seed of its own); the car rests on the roads (self-checks). Uses: countries/de/roads, roads/cells, roads/pieces, world/land, world/build, render, three.
import * as THREE from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { scene } from '../../../render.js';
import { eachNear, onRoad } from '../../../roads/cells.js';
import { extent } from '../../../roads/pieces.js';
import { setLand } from '../../../world/land.js';
import { solid, setPiece, PIECE, addSpan, kRnd } from '../../../world/build.js';
import { ROADS, NR, NPL } from '../roads/nordschleife.js';
// The land as Malaysia's is made (world/terrain.js): near a road it follows the road (a ditch alongside, so the coarse
// grid never pokes through the asphalt); away from it, the roads' general height plus peaks and valleys that grow with
// distance; it meets the plain (y -0.1) at its edges
const box = extent([NR], 700);
export const LAND = { x0: box[0], x1: box[2], z0: box[1], z1: box[3] };
export const coarse = ROADS.flatMap(r => r.P.filter((_, i) => i % 50 === 0)), noise = new ImprovedNoise(); // (every 150 m: the general height)
export function terrainAt(x, z) {
  const edge = Math.min(x - LAND.x0, LAND.x1 - x, z - LAND.z0, LAND.z1 - z);
  if (edge <= 0) return -0.1; // the plain
  let near = Infinity, sw = 0, sy = 0; // the road's height near here, weighted 1/d^4 (so: the road's own height on it)
  eachNear(x, z, 2, (r, i) => {
    const d2 = (r.P[i].x - x) ** 2 + (r.P[i].z - z) ** 2, w = 1 / (d2 * d2 + 1e-6);
    near = Math.min(near, d2); sw += w; sy += w * (r.P[i].y - r.dip);
  });
  let fw = 0, fy = 0, fd = Infinity, n = 0; // the general height (1/d^2 over coarse samples) and the noise on it
  for (const p of coarse) { const q = (p.x - x) ** 2 + (p.z - z) ** 2; fd = Math.min(fd, q); fw += 1 / (q + 1); fy += p.y / (q + 1); }
  for (let o = 0, a = 1, f = 1 / 700; o < 4; o++, a /= 2, f *= 2) n += a * noise.noise(x * f, z * f, 7.3);
  const far = fy / fw + n * (40 + 220 * THREE.MathUtils.smoothstep(Math.sqrt(fd), 60, 900));
  const h = sw ? THREE.MathUtils.lerp(sy / sw, far, THREE.MathUtils.smoothstep(Math.sqrt(near), 10, 70)) : far;
  return THREE.MathUtils.lerp(-0.1, Math.max(-0.1, h), THREE.MathUtils.smoothstep(edge, 0, 300)); // floors meet the plain
}
// what the car rests on: the road itself on a road, the land off it (near: the car's height, see onRoad)
export const surfaceAt = (x, z, near) => { const r = onRoad(x, z, near); return r.on ? r.y : terrainAt(x, z); };
setLand(terrainAt, surfaceAt);

export let terrain; export const lands = []; // (the mesh: its userData.kind for the seasons - weather/sky.js)
setPiece('ring');
{ // the terrain mesh, ~15 m grid, coloured grass, then rock where steep (the Eifel's hills stay green); the plain round it
  const w = LAND.x1 - LAND.x0, h = LAND.z1 - LAND.z0;
  const tg = new THREE.PlaneGeometry(w, h, Math.round(w / 15), Math.round(h / 15)).rotateX(-Math.PI / 2)
    .translate((LAND.x0 + LAND.x1) / 2, 0, (LAND.z0 + LAND.z1) / 2);
  const tp = tg.attributes.position, col = [], c = new THREE.Color(), kind = new Uint8Array(tp.count); // 0 grass, 1 rock
  for (let i = 0; i < tp.count; i++) { // (the grid's corners near a road kept just under its asphalt)
    const x = tp.getX(i), z = tp.getZ(i);
    let y = terrainAt(x, z);
    eachNear(x, z, 1, (r, j) => { const q = r.P[j]; if (y > q.y - 0.05 && y < q.y + 0.5 && Math.hypot(q.x - x, q.z - z) < r.half + 21) y = q.y - 0.05; }); // (21: a 15 m cell's diagonal)
    tp.setY(i, y);
  }
  tg.computeVertexNormals();
  for (let i = 0; i < tp.count; i++) {
    kind[i] = tg.attributes.normal.getY(i) < 0.72 ? 1 : 0;
    c.setHex([0x5a7a4a, 0x7d776e][kind[i]]);
    col.push(c.r, c.g, c.b);
  }
  tg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  scene.add(terrain = new THREE.Mesh(tg, new THREE.MeshLambertMaterial({ vertexColors: true })));
  terrain.userData.kind = kind; // (the season and snow recolour it)
  lands.push(terrain);
  const plain = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000), new THREE.MeshLambertMaterial({ color: 0x5a7a4a })); // (just under the land, out past the fog)
  plain.rotation.x = -Math.PI / 2;
  plain.position.set((LAND.x0 + LAND.x1) / 2, -0.1, (LAND.z0 + LAND.z1) / 2);
  scene.add(plain);
}

// the forest the Nordschleife runs through, thickest by the track - clear of the road (3 m past its edge), off the
// steep slopes; one that runs out of tries by the road isn't planted. 6000, on their own seed (kRnd: the same every
// drive), coloured as they always were (userData.k0: weather/sky.js)
export const TREES = 6000, trees = [new THREE.InstancedMesh(new THREE.ConeGeometry(2, 8, 6).translate(0, 4, 0), new THREE.MeshLambertMaterial({ color: 0x2f5a2a }), TREES)];
trees[0].userData.k0 = 10000;
export const m = new THREE.Matrix4(), rnd = kRnd(20261023);
for (let k = 0; k < TREES; k++) {
  addSpan(PIECE.ring.trees, k);
  let x, z, y, i, o, g, tries = 0;
  do {
    i = Math.floor(rnd() * NR.N);
    o = (12 + rnd() ** 2 * 160) * (rnd() < 0.5 ? -1 : 1);
    x = NR.P[i].x + NR.L[i].x * o; z = NR.P[i].z + NR.L[i].z * o; y = terrainAt(x, z); g = onRoad(x, z);
  } while (tries++ < 20 && (g.d < 14 || g.out < 3 || Math.abs(terrainAt(x + 4, z) - y) > 3 || Math.abs(terrainAt(x, z + 4) - y) > 3));
  if (g.d < 14 || g.out < 3) { trees[0].setMatrixAt(k, m.makeScale(0, 0, 0)); continue; }
  trees[0].setMatrixAt(k, m.makeTranslation(x, y, z));
  solid(x, z, x, z, 1.8); // the cone, at bumper height
}
scene.add(trees[0]);
setPiece(null);

// self-checks: the car rests exactly on the Nordschleife and its pit lane
for (const r of [NR, NPL]) for (let i = 0; i < r.N; i += 37) console.assert(Math.abs(surfaceAt(r.P[i].x, r.P[i].z) - r.P[i].y) < 0.05, 'the car should rest on the road', i);
