// world/streetlights.js - street lamps and floodlights drawn (instanced heads and pools), the runway lights, nearLights (the PointLights that follow the car, picked from GLOWS by 32 m square). Uses: world/lamps, car, render, roads, three.
import './country.js'; // (after the country's world, as when drive.html was one script)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scene } from '../render.js';
import { RW, POLES, POOLS, GLOWS } from './country.js';
import { SQ, setPiece, piece, owners, byPiece } from './build.js';
import { blob, car } from '../car/body.js';
// the street lamps: their posts, and at night each head lit (warm sodium, or LED white) and the pools of their light.
// The run to Johor Bahru's (south of z -5200: FAR) in 6 km squares of their own, so they're left out of a frame when
// out of sight; the rest in these. Each then split a mesh a piece (world/build: byPiece) - these the first piece's
export const FAR = ([at]) => at.elements[14] < -5200, NEAR_POLES = POLES.filter(p => !FAR(p)), NEAR_POOLS = POOLS.filter(p => !FAR(p));
export const streetLamps = new THREE.InstancedMesh(mergeGeometries([new THREE.CylinderGeometry(0.09, 0.12, 8, 6).translate(0, 4, 0), new THREE.BoxGeometry(0.35, 0.18, 1.4).translate(0, 8, 0.6)]),
  new THREE.MeshLambertMaterial({ color: 0x50555b }), NEAR_POLES.length);
export const lampHeads = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.3, 1.2).rotateX(Math.PI / 2).translate(0, 7.9, 0.6), new THREE.MeshBasicMaterial(), NEAR_POLES.length);
export const lampPools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ map: blob('rgba(255,205,140,0.6)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), NEAR_POOLS.length);
export const SPLIT = []; // [mesh or points, its lamps, lit at night] - each split a piece each, below
export const lampSquares = list => list.reduce((m, it) => { const e = it[0].elements, k = Math.floor(e[12] / SQ) + ',' + Math.floor(e[14] / SQ); if (!m.has(k)) m.set(k, []); m.get(k).push(it); return m; }, new Map());
export const lampTint = new THREE.Color(), headTint = (k, white) => lampTint.setHex(white ? 0xf4f8ff : 0xffe0a0).multiplyScalar(Math.sqrt(k)), poolTint = (k, white) => lampTint.setRGB(...(white ? [0.9, 1.1, 1.6] : [1, 1, 1])).multiplyScalar(k); // (the map's warm: LEDs cool it)
export const headGlow = ([at, k, white]) => { const head = new THREE.Vector3(0, 7.9, 0.95).applyMatrix4(at), size = new THREE.Vector3().setFromMatrixScale(at).x; return [head.x, head.y, head.z, 300 * size * size * k, 30 * size, white]; }; // (a post's head, what lights the car: GLOWS)
{
  NEAR_POLES.forEach(([at, k, white], n) => { streetLamps.setMatrixAt(n, at); lampHeads.setMatrixAt(n, at); lampHeads.setColorAt(n, headTint(k, white)); });
  NEAR_POOLS.forEach(([at, k, white], n) => { lampPools.setMatrixAt(n, at); lampPools.setColorAt(n, poolTint(k, white)); });
  const square = (k, parent, list, colour) => { // a square's own instanced copy of parent, about its middle
    const [i, j] = k.split(',').map(Number), m = new THREE.InstancedMesh(parent.geometry, parent.material, list.length), to = new THREE.Matrix4().makeTranslation(-(i + 0.5) * SQ, 0, -(j + 0.5) * SQ);
    m.position.set((i + 0.5) * SQ, 0, (j + 0.5) * SQ);
    m.updateMatrix(); m.matrixAutoUpdate = false; // (static)
    list.forEach(([at, kk, white], n) => { m.setMatrixAt(n, to.clone().multiply(at)); if (colour) m.setColorAt(n, colour(kk, white)); });
    SPLIT.push([m, list, parent !== streetLamps]);
  };
  SPLIT.push([streetLamps, NEAR_POLES], [lampHeads, NEAR_POLES, true], [lampPools, NEAR_POOLS, true]);
  for (const [k, list] of lampSquares(POLES.filter(FAR))) { square(k, streetLamps, list); square(k, lampHeads, list, headTint); }
  for (const [k, list] of lampSquares(POOLS.filter(FAR))) square(k, lampPools, list, poolTint);
  const poleOf = owners('poles'); // (each head's glow its post's piece: world/build)
  for (const [n, p] of POLES.entries()) {
    if (poleOf[n] !== piece) setPiece(poleOf[n]);
    GLOWS.push(headGlow(p));
  }
  setPiece(null);
}
// the pools only light the ground, so the glows nearest the car light it (and what's round it) for real: four point
// lights, always in the scene (a change in the light count recompiles every material), moved each night frame to the
// nearest glows above the car - not the deck under it - each faded out as it gets as far as the next one in line, so
// none pops on or off
export const nearLights = Array.from({ length: 4 }, () => { const l = new THREE.PointLight(0xffffff, 0, 30, 2); scene.add(l); return l; });
export const nearBest = []; // [distance, glow, its index in GLOWS], nearest first (then first in GLOWS), one more than the lights
// GLOWS by 32 m square of their x, z (glowCells), so a frame looks only at the squares within the longest reach of the
// car: indexed as they're pushed (shortcut: an entry changed in place isn't moved - push a new one instead)
export const GLOW_SQ = 32, glowCells = new Map();
export let glowsIndexed = 0, glowReach = 0;
export function indexGlows() {
  if (GLOWS.length < glowsIndexed) glowCells.clear(), glowsIndexed = glowReach = 0; // (some taken out: all again)
  for (; glowsIndexed < GLOWS.length; glowsIndexed++) {
    const g = GLOWS[glowsIndexed], k = Math.floor(g[0] / GLOW_SQ) * 1e6 + Math.floor(g[2] / GLOW_SQ);
    if (glowCells.has(k)) glowCells.get(k).push(glowsIndexed); else glowCells.set(k, [glowsIndexed]);
    glowReach = Math.max(glowReach, g[4]);
  }
}
export function nearLightsTick(lit) {
  const c = car.position;
  nearBest.length = 0;
  if (lit > 0.01) {
    if (GLOWS.length !== glowsIndexed) indexGlows();
    const i0 = Math.floor((c.x - glowReach) / GLOW_SQ), i1 = Math.floor((c.x + glowReach) / GLOW_SQ), j0 = Math.floor((c.z - glowReach) / GLOW_SQ), j1 = Math.floor((c.z + glowReach) / GLOW_SQ);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const k of glowCells.get(i * 1e6 + j) ?? []) {
      const g = GLOWS[k], dy = g[1] - c.y;
      if (dy < 0.5 || dy > 20) continue;
      const d = Math.hypot(g[0] - c.x, dy, g[2] - c.z);
      if (d > g[4]) continue;
      let n = nearBest.length;
      while (n > 0 && (nearBest[n - 1][0] > d || (nearBest[n - 1][0] === d && nearBest[n - 1][2] > k))) n--; // (a tie: the first in GLOWS first, as one pass down it had them)
      if (n > nearLights.length) continue;
      nearBest.splice(n, 0, [d, g, k]);
      if (nearBest.length > nearLights.length + 1) nearBest.pop();
    }
  }
  const edge = nearBest[nearLights.length]?.[0] ?? Infinity;
  nearLights.forEach((l, n) => {
    if (!nearBest[n]) { l.intensity = 0; return; }
    const [d, [x, y, z, I, reach, white]] = nearBest[n];
    l.position.set(x, y, z);
    l.distance = reach;
    l.color.setHex(white ? 0xf4f8ff : 0xffd9a0);
    l.intensity = I * lit * THREE.MathUtils.smoothstep(edge - d, 0, 5);
  });
}
// the runway's edge lights every 60 m, and green across its ends
export const runwayLights = RW && (() => { // (a country with a runway)
  const at = [], col = [], light = (i, o, ...rgb) => { at.push(RW.P[i].x + RW.L[i].x * o, 0.3, RW.P[i].z + RW.L[i].z * o); col.push(...rgb); };
  for (let i = 0; i <= RW.N; i += 20) for (const s of [1, -1]) light(i, s * 23, 1, 0.92, 0.75);
  for (const i of [0, RW.N]) for (let o = -21; o <= 21; o += 3) light(i, o, 0.2, 1, 0.35);
  return new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3)),
    new THREE.PointsMaterial({ size: 1.2, map: blob('rgba(255,255,255,1)', 0.3), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
})();
// a halo round each lit head - the heads face the ground, all but edge-on from a car, so a lamp looked switched off
export const glowsOf = (list, ox = 0, oz = 0) => new THREE.BufferGeometry()
  .setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(([at]) => new THREE.Vector3(0, 7.8, 0.6).applyMatrix4(at).sub(new THREE.Vector3(ox, 0, oz)).toArray()), 3))
  .setAttribute('color', new THREE.Float32BufferAttribute(list.flatMap(([, k, white]) => new THREE.Color(white ? 0xf4f8ff : 0xffd9a0).multiplyScalar(Math.sqrt(k) * 0.8).toArray()), 3));
export const lampGlows = new THREE.Points(glowsOf(NEAR_POLES),
  new THREE.PointsMaterial({ size: 1.6, map: blob('rgba(255,255,255,1)', 0.12), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
for (const [k, list] of lampSquares(POLES.filter(FAR))) { // (the far ones' halos, a square each)
  const [i, j] = k.split(',').map(Number), g = new THREE.Points(glowsOf(list, (i + 0.5) * SQ, (j + 0.5) * SQ), lampGlows.material);
  g.position.set((i + 0.5) * SQ, 0, (j + 0.5) * SQ);
  g.updateMatrix(); g.matrixAutoUpdate = false;
  SPLIT.push([g, list, true]);
}
SPLIT.push([lampGlows, NEAR_POLES, true]);
// each split a piece each (a lamp's piece: its post's or pool's), so a piece's lamps go with it; nightLamps the heads,
// pools and halos of them all and the runway's lights, on at night (weather/sky.js); poolMeshes the pools (loop.js:
// lit in the basement too)
export const nightLamps = runwayLights ? [runwayLights] : [], poolMeshes = [];
{
  const of = (list, ids) => { const at = new Map(list.map((it, n) => [it, ids[n]])); return lamps => lamps.map(it => at.get(it)); }, poleAt = of(POLES, owners('poles')), poolAt = of(POOLS, owners('pools'));
  for (const [o, lamps, lit] of SPLIT) {
    const pools = o.material === lampPools.material;
    for (const [, m] of byPiece(o, (pools ? poolAt : poleAt)(lamps))) { if (lit) nightLamps.push(m); if (pools) poolMeshes.push(m); }
  }
  setPiece('core');
  if (runwayLights) scene.add(runwayLights);
  setPiece(null);
  SPLIT.length = 0; // (done: each is its piece's now)
}
// a streamed piece's own lamps - those its build pushed (world/stream.js) - drawn as the ones above: the near ones about
// the world's origin, the far ones a 6 km square each about its middle, on those meshes' geometries and materials (no
// new shader); each post's head onto GLOWS. Each in the scene (its piece's), the lit ones in nightLamps, the pools in
// poolMeshes; the objects made
export function lampsOf(poles, pools) {
  const made = [], copy = (parent, list, tint, sq) => {
    const m = new THREE.InstancedMesh(parent.geometry, parent.material, list.length), to = new THREE.Matrix4();
    if (sq) { const [i, j] = sq.split(',').map(Number); m.position.set((i + 0.5) * SQ, 0, (j + 0.5) * SQ); to.makeTranslation(-(i + 0.5) * SQ, 0, -(j + 0.5) * SQ); m.updateMatrix(); m.matrixAutoUpdate = false; }
    list.forEach(([at, k, white], n) => { m.setMatrixAt(n, to.clone().multiply(at)); if (tint) m.setColorAt(n, tint(k, white)); });
    made.push([m, parent !== streetLamps, parent === lampPools]);
  };
  for (const [list, kinds] of [[poles, [[streetLamps], [lampHeads, headTint]]], [pools, [[lampPools, poolTint]]]]) {
    const near = list.filter(p => !FAR(p));
    if (near.length) for (const [parent, tint] of kinds) copy(parent, near, tint);
    for (const [k, l] of lampSquares(list.filter(FAR))) for (const [parent, tint] of kinds) copy(parent, l, tint, k);
  }
  const near = poles.filter(p => !FAR(p)); // the halos
  if (near.length) made.push([new THREE.Points(glowsOf(near), lampGlows.material), true, false]);
  for (const [k, l] of lampSquares(poles.filter(FAR))) {
    const [i, j] = k.split(',').map(Number), g = new THREE.Points(glowsOf(l, (i + 0.5) * SQ, (j + 0.5) * SQ), lampGlows.material);
    g.position.set((i + 0.5) * SQ, 0, (j + 0.5) * SQ);
    g.updateMatrix(); g.matrixAutoUpdate = false;
    made.push([g, true, false]);
  }
  for (const [o, lit, isPool] of made) { scene.add(o); if (lit) nightLamps.push(o), o.visible = nightLamps[0].visible; if (isPool) poolMeshes.push(o); } // (lit as the runway's lights are now)
  for (const p of poles) GLOWS.push(headGlow(p));
  return made.map(([o]) => o);
}
