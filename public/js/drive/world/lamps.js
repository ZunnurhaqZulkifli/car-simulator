// world/lamps.js - street lamps and floodlights (POLES, POOLS, GLOWS), windows lit at night. Uses: world/build, three.
import * as THREE from 'three';
import { solid, recordList } from './build.js';
// street lamps and floodlights, each [matrix, brightness, white (LED, not sodium)], drawn and lit at night by the weather
// (below): POLES, a post (its scale the instance's) with its head out the way it shines; POOLS, the light it throws on
// the ground, 1 m square scaled to its size
export const POLES = [], POOLS = [];
export function lampPost(x, y, z, tx, tz, size = 1, k = 1, white = false) { // standing at (x, y, z), its head towards (tx, tz)
  POLES.push([new THREE.Matrix4().makeRotationY(Math.atan2(tx - x, tz - z)).scale(new THREE.Vector3(size, size, size)).setPosition(x, y, z), k, white]);
  solid(x, z, x, z, 0.12 * size, y - 0.1, y + 8 * size);
}
export function roadPool(r, i, o, w, d, k = 1, white = false) { // w across road r by d along it, o out from sample i, on its slope
  const along = r.P[Math.min(i + 1, r.N)].clone().sub(r.P[Math.max(i - 1, 0)]).normalize(), up = along.clone().cross(r.L[i]);
  POOLS.push([new THREE.Matrix4().makeBasis(r.L[i], up, along).scale(new THREE.Vector3(w, 1, d))
    .setPosition(r.P[i].x + r.L[i].x * o + up.x * 0.15, r.P[i].y + up.y * 0.15, r.P[i].z + r.L[i].z * o + up.z * 0.15), k, white]);
}
// floodlights on a site g, in its own axes: posts [x, z, tx, tz] (their heads towards tx, tz) and pools [x, z, w, d]
export function floodlit(g, posts, pools, size = 1.2, k = 1.3, white = true) {
  g.updateMatrixWorld();
  for (const [x, z, tx, tz] of posts) {
    const a = g.localToWorld(new THREE.Vector3(x, 0, z)), b = g.localToWorld(new THREE.Vector3(tx, 0, tz));
    lampPost(a.x, a.y, a.z, b.x, b.z, size, k, white);
  }
  for (const [x, z, w, d] of pools) POOLS.push([g.matrixWorld.clone().multiply(new THREE.Matrix4().makeTranslation(x, 0.15, z).scale(new THREE.Vector3(w, 1, d))), k, white]);
}
// what can light the car itself when it's near (nearLights, below), [x, y, z, intensity, reach, white]: each lamp's
// head, and the ceiling lights over the places it stops, put here in a site's own axes
export const GLOWS = [];
recordList('poles', POLES, ([at]) => [at.elements[12], at.elements[14]]); recordList('pools', POOLS, ([at]) => [at.elements[12], at.elements[14]]); recordList('glows', GLOWS, g => [g[0], g[2]]); // (each its piece's: world/build)
export function glowAt(g, list, white = true) {
  g.updateMatrixWorld();
  for (const [x, y, z, I, reach] of list) { const p = g.localToWorld(new THREE.Vector3(x, y, z)); GLOWS.push([p.x, p.y, p.z, I, reach, white]); }
}
// windows lit at night: the towns' walls get an emissive map of 8 x 8 bays, their window drawn where the walls' is, about
// half of them on (warm, a few cool); the homes' panes glow warm. Each [material, strength], up with the lamps (skyTick)
export const nightLit = [], nightWindows = (() => {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = 512;
  const rnd = n => { const x = Math.sin(n * 78.233 + 1) * 43758.5453; return x - Math.floor(x); }; // (not Math.random: the same every drive)
  for (let n = 0; n < 64; n++) if (rnd(n) < 0.4) {
    g.fillStyle = ['#ffd38f', '#ffe2b0', '#ffc46e', '#ffe9c8', '#ffd38f', '#ffcf9a', '#ffe2b0', '#c9d6f0'][Math.floor(rnd(n + 64) * 8)];
    g.fillRect(n % 8 * 64 + 9, (n >> 3) * 64 + 14, 46, 34);
  }
  const t = Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  t.repeat.set(1 / 8, 1 / 8); // (a bay a cell: the walls' uv runs a unit a bay)
  return t;
})();
export const litWalls = map => { const m = new THREE.MeshLambertMaterial({ map, vertexColors: true, emissive: 0xffffff, emissiveMap: nightWindows, emissiveIntensity: 0 }); nightLit.push([m, 0.6]); return m; };
export const homeGlass = new THREE.MeshLambertMaterial({ color: 0x2d3b4a, emissive: 0xffc77a, emissiveIntensity: 0 });
nightLit.push([homeGlass, 0.7]);
