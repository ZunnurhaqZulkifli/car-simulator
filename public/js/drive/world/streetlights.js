// world/streetlights.js - street lamps and floodlights drawn (instanced heads and pools), the runway lights, nearLights (the PointLights that follow the car). Uses: world/lamps, car/body, render, roads, three.
import './terrain.js'; // (after its top-level await, as when drive.html was one script)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scene } from '../render.js';
import { RW } from '../roads/index.js';
import { POLES, POOLS, GLOWS } from './lamps.js';
import { blob, car } from '../car/body.js';
// the street lamps: their posts, and at night each head lit (warm sodium, or LED white) and the pools of their light
export const streetLamps = new THREE.InstancedMesh(mergeGeometries([new THREE.CylinderGeometry(0.09, 0.12, 8, 6).translate(0, 4, 0), new THREE.BoxGeometry(0.35, 0.18, 1.4).translate(0, 8, 0.6)]),
  new THREE.MeshLambertMaterial({ color: 0x50555b }), POLES.length);
export const lampHeads = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.3, 1.2).rotateX(Math.PI / 2).translate(0, 7.9, 0.6), new THREE.MeshBasicMaterial(), POLES.length);
export const lampPools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ map: blob('rgba(255,205,140,0.6)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), POOLS.length);
{
  const c = new THREE.Color();
  POLES.forEach(([at, k, white], n) => { streetLamps.setMatrixAt(n, at); lampHeads.setMatrixAt(n, at); lampHeads.setColorAt(n, c.setHex(white ? 0xf4f8ff : 0xffe0a0).multiplyScalar(Math.sqrt(k))); });
  POOLS.forEach(([at, k, white], n) => { lampPools.setMatrixAt(n, at); lampPools.setColorAt(n, c.setRGB(...(white ? [0.9, 1.1, 1.6] : [1, 1, 1])).multiplyScalar(k)); }); // (the map's warm: LEDs cool it)
  for (const [at, k, white] of POLES) {
    const head = new THREE.Vector3(0, 7.9, 0.95).applyMatrix4(at), size = new THREE.Vector3().setFromMatrixScale(at).x;
    GLOWS.push([head.x, head.y, head.z, 300 * size * size * k, 30 * size, white]);
  }
}
// the pools only light the ground, so the glows nearest the car light it (and what's round it) for real: four point
// lights, always in the scene (a change in the light count recompiles every material), moved each night frame to the
// nearest glows above the car - not the deck under it - each faded out as it gets as far as the next one in line, so
// none pops on or off
export const nearLights = Array.from({ length: 4 }, () => { const l = new THREE.PointLight(0xffffff, 0, 30, 2); scene.add(l); return l; });
export const nearBest = []; // [distance, glow], nearest first, one more than the lights
export function nearLightsTick(lit) {
  const c = car.position;
  nearBest.length = 0;
  if (lit > 0.01) for (const g of GLOWS) {
    const dy = g[1] - c.y;
    if (dy < 0.5 || dy > 20) continue;
    const d = Math.hypot(g[0] - c.x, dy, g[2] - c.z);
    if (d > g[4]) continue;
    let n = nearBest.length;
    while (n > 0 && nearBest[n - 1][0] > d) n--;
    if (n > nearLights.length) continue;
    nearBest.splice(n, 0, [d, g]);
    if (nearBest.length > nearLights.length + 1) nearBest.pop();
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
export const runwayLights = (() => {
  const at = [], col = [], light = (i, o, ...rgb) => { at.push(RW.P[i].x + RW.L[i].x * o, 0.3, RW.P[i].z + RW.L[i].z * o); col.push(...rgb); };
  for (let i = 0; i <= RW.N; i += 20) for (const s of [1, -1]) light(i, s * 23, 1, 0.92, 0.75);
  for (const i of [0, RW.N]) for (let o = -21; o <= 21; o += 3) light(i, o, 0.2, 1, 0.35);
  return new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3)),
    new THREE.PointsMaterial({ size: 1.2, map: blob('rgba(255,255,255,1)', 0.3), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
})();
// a halo round each lit head - the heads face the ground, all but edge-on from a car, so a lamp looked switched off
export const lampGlows = new THREE.Points(new THREE.BufferGeometry()
  .setAttribute('position', new THREE.Float32BufferAttribute(POLES.flatMap(([at]) => new THREE.Vector3(0, 7.8, 0.6).applyMatrix4(at).toArray()), 3))
  .setAttribute('color', new THREE.Float32BufferAttribute(POLES.flatMap(([, k, white]) => new THREE.Color(white ? 0xf4f8ff : 0xffd9a0).multiplyScalar(Math.sqrt(k) * 0.8).toArray()), 3)),
  new THREE.PointsMaterial({ size: 1.6, map: blob('rgba(255,255,255,1)', 0.12), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
scene.add(streetLamps, lampHeads, lampPools, runwayLights, lampGlows);
