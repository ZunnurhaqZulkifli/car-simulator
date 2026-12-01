// world/crossovers.js - the crossovers built. Uses: roads, world/build, render, three.
import './terrain.js'; // (after its top-level await, as when drive.html was one script)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scene } from '../render.js';
import { A, W, eachNear, XK, XW, NW, KS, WS, CLOSED, nearestSample } from '../roads/index.js';
import { setBatch, strip, paint, endBatch, solid, setPiece } from './build.js';
setPiece('core'); // (world/build: the piece it's built in)
// the crossovers: asphalt, edge lines and parapets (down to the ground at the edges where low), the deck's underside
// and piers as the U-turns' - each where clear of the roads under and beside - and a pier in the autobahn's median
// where they cross it; the slip as the on-ramp, gravel shoulders and guardrails; the closed lanes' barriers, a
// concrete block with a red and white board
{
  const foot = (q, j) => q === A ? 17.5 : q === W && W.hw(j) ? 10 : q.half + 0.3; // a road's reach either side, to its rails
  const bare = (r, i, o, below = 1.5) => { // the point o m left of r's sample i is off every other road from `below` m down to as far up
    const x = r.P[i].x + r.L[i].x * o, z = r.P[i].z + r.L[i].z * o;
    let ok = true;
    eachNear(x, z, 1, (q, j) => { if (q !== r && Math.abs(q.P[j].y - r.P[i].y) < below && Math.hypot(q.P[j].x - x, q.P[j].z - z) < foot(q, j)) ok = false; });
    return ok;
  };
  const piers = [], box = (w, h, d, x, y, z, turn) => piers.push(new THREE.BoxGeometry(w, h, d).rotateY(turn).translate(x, y, z));
  const pier = (U, i) => { // a column and a cap across the deck
    const p = U.P[i], h = p.y - 1.5, turn = Math.atan2(-U.L[i].z, U.L[i].x);
    box(1.2, h + 2, 1.2, p.x, (h - 2) / 2, p.z, turn);
    box(7.6, 0.7, 1.6, p.x, h - 0.35, p.z, turn);
  };
  setBatch(new Map());
  for (const U of [XK, XW, NW]) {
    strip(U, -4.2, 0.016, 4.2, 0.016, 0x3a3a3c);
    for (const s of [1, -1]) {
      paint(U, s * 3.4, 0.2, i => bare(U, i, s * 4.2));
      strip(U, s * 4.2, 0, s * 4.2, 1, 0xd6d4ce, i => bare(U, i, s * 4.2));
      strip(U, s * 4.2, -1.5, s * 4.2, 0, 0xb8b5ad, i => bare(U, i, s * 4.2));
    }
    strip(U, -4.2, -1.5, 4.2, -1.5, 0xb8b5ad, i => U.P[i].y > 1.5);
    for (let i = 0; i < U.N; i += 7) if (U.P[i].y > 1.8 && bare(U, i, 0, U.P[i].y + 1)) pier(U, i);
    const across = i => { const j = nearestSample(A, U.P[i].x, U.P[i].z); return Math.abs((U.P[i].x - A.P[j].x) * A.L[j].x + (U.P[i].z - A.P[j].z) * A.L[j].z); };
    let mid = 0, best = Infinity;
    for (let i = 0; i < U.N; i++) if (U.P[i].y > 7) { const d = across(i); if (d < best) best = d, mid = i; }
    pier(U, mid); // (on the median wall)
  }
  for (const R of [KS, WS]) {
    strip(R, -4.2, 0.016, 4.2, 0.016, 0x3a3a3c);
    for (const s of [1, -1]) {
      paint(R, s * 3.6, 0.2, i => bare(R, i, s * 5));
      strip(R, s * 4.2, 0.009, s * 5, 0.009, 0x77706a, i => bare(R, i, s * 5));
      strip(R, s * 4.8, 0, s * 4.8, 0.75, 0x9aa0a6, i => bare(R, i, s * 5));
    }
  }
  endBatch();
  const red = [], white = [];
  for (const [r, b] of CLOSED) { // across the closed lanes out to the road's reach, where the crossover's parapet starts (to the asphalt's edge it left a slot)
    const p = r.P[b], L = r.L[b], w = foot(r, b), turn = Math.atan2(L.x, L.z), at = o => [p.x - L.x * o, p.z - L.z * o];
    const [mx, mz] = at((w + 0.3) / 2);
    box(0.5, 0.8, w - 0.3, mx, p.y + 0.4, mz, turn);
    for (let k = 0; k * 0.5 < w - 0.3; k++) {
      const [x, z] = at(0.3 + k * 0.5 + 0.25);
      (k % 2 ? white : red).push(new THREE.BoxGeometry(0.12, 0.45, 0.5).rotateY(turn).translate(x, p.y + 1.03, z));
    }
    solid(...at(0.3), ...at(w), 0.3, p.y - 0.1, p.y + 1.25);
  }
  scene.add(new THREE.Mesh(mergeGeometries(piers), new THREE.MeshLambertMaterial({ color: 0xc4c1b9 })),
    new THREE.Mesh(mergeGeometries(red), new THREE.MeshLambertMaterial({ color: 0xc8261e })), new THREE.Mesh(mergeGeometries(white), new THREE.MeshLambertMaterial({ color: 0xf2f2ee })));
}
