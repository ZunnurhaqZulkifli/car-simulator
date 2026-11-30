// fx/skids.js - skid marks (one dynamic mesh) and tyre smoke (tyres). Uses: render, fx/smoke, camera, carpage/frame, car/body, world/terrain, state, three.
import * as THREE from 'three';
import { scene } from '../render.js';
import { state } from '../state.js';
import { surfaceAt } from '../world/terrain.js';
import { car, wheels } from '../car/body.js';
import { carPage } from '../carpage/frame.js';
import { pull } from '../camera.js';
import { puffTex } from './smoke.js';
// tyre marks, rubber laid down by the rear tyres: wherever they spin (DSC off / MDM), when traction control cuts in
// (the tyres were already at their limit), on a hard launch, which these sticky tyres take without slipping, and
// skidding on the handbrake - darker the harder they work. One mesh of quads, the oldest written over once it's full
export const MARKS = 4000, MARK_W = 0.24, MARK_STEP = 0.3;
export const markGeo = new THREE.BufferGeometry(), markPos = new Float32Array(MARKS * 12), markCol = new Float32Array(MARKS * 16), markIdx = [];
for (let i = 0; i < MARKS; i++) markIdx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
markGeo.setIndex(markIdx);
markGeo.setAttribute('position', new THREE.BufferAttribute(markPos, 3).setUsage(THREE.DynamicDrawUsage));
markGeo.setAttribute('color', new THREE.BufferAttribute(markCol, 4).setUsage(THREE.DynamicDrawUsage));
export const marks = new THREE.Mesh(markGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
marks.frustumCulled = false; // its quads are all over the map
marks.renderOrder = -1; // under the car and the smoke
scene.add(marks);
export let markNext = 0;
export const tracks = [{}, {}], wheelAt = new THREE.Vector3();
// and tyre smoke, white and billowing, while they skid or spin hard
export const tyreSmoke = Array.from({ length: 240 }, () => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xe6e6e6, transparent: true, depthWrite: false }));
  s.visible = false;
  scene.add(s);
  return { s, age: 1, alpha: 0, vel: new THREE.Vector3() };
});
export let smokeDue = 0, smokeNext = 0;
export function markQuad(a, b, ka, kb) {
  const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1, sx = dz / d * MARK_W / 2, sz = -dx / d * MARK_W / 2; // wound to face up
  const i = markNext++ % MARKS;
  markPos.set([a.x + sx, a.y, a.z + sz, a.x - sx, a.y, a.z - sz, b.x + sx, b.y, b.z + sz, b.x - sx, b.y, b.z - sz], i * 12);
  markCol.set([0.04, 0.04, 0.04, ka, 0.04, 0.04, 0.04, ka, 0.04, 0.04, 0.04, kb, 0.04, 0.04, 0.04, kb], i * 16);
  markGeo.attributes.position.needsUpdate = markGeo.attributes.color.needsUpdate = true;
}
// skid: locked by the handbrake
export function tyres(dt, roll, skid, onRollers) {
  // a sticky-tyred launch lays rubber from about 0.6 g, fading out from 30 to 60 km/h as the gearing takes the edge off it
  const launch = THREE.MathUtils.smoothstep(pull, 6, 10) * 0.7 * (1 - THREE.MathUtils.smoothstep(Math.abs(roll), 8, 17));
  const k = onRollers ? 0 : Math.max(Math.min(1, carPage.spin * 1.2), carPage.tc ? 0.5 : 0, launch, skid ? 0.6 : 0);
  const fume = onRollers ? 0 : Math.min(1, THREE.MathUtils.smoothstep(carPage.spin, 0.3, 1.2)
    + (skid ? 0.35 * THREE.MathUtils.smoothstep(Math.abs(roll), 4, 15) : 0));
  smokeDue += fume * 25 * dt; // puffs a second from each tyre
  const puffs = Math.floor(smokeDue);
  smokeDue -= puffs;
  car.updateMatrixWorld();
  wheels.filter(w => w.position.z <= 0).slice(0, 2).forEach((w, n) => {
    w.getWorldPosition(wheelAt);
    const p = { x: wheelAt.x, z: wheelAt.z, y: surfaceAt(wheelAt.x, wheelAt.z, state.y) + 0.03 }, alpha = k * 0.6, t = tracks[n];
    for (let i = 0; i < puffs; i++) {
      const q = tyreSmoke[smokeNext++ % tyreSmoke.length];
      q.s.position.set(p.x + Math.random() * 0.4 - 0.2, p.y + 0.25, p.z + Math.random() * 0.4 - 0.2);
      q.vel.set(Math.random() * 1.6 - 0.8, 0.3 + Math.random() * 0.5, Math.random() * 1.6 - 0.8);
      q.age = 0;
      q.alpha = 0.25 + 0.45 * fume;
    }
    if (k < 0.05) { t.at = null; return; }
    if (!t.at) { t.at = p; t.k = alpha; t.still = 0; return; }
    if (Math.hypot(p.x - t.at.x, p.z - t.at.z) >= MARK_STEP) { markQuad(t.at, p, t.k, alpha); t.at = p; t.k = alpha; t.still = 0; }
    else if (Math.abs(roll) < 0.5 && (t.still += dt) > 0.3) { // a burnout on the spot: a patch under the tyre, darkening
      const h = { x: Math.sin(state.heading) * 0.25, z: Math.cos(state.heading) * 0.25 };
      markQuad({ x: p.x - h.x, y: p.y, z: p.z - h.z }, { x: p.x + h.x, y: p.y, z: p.z + h.z }, alpha * 0.5, alpha * 0.5);
      t.still = 0;
    }
  });
  for (const q of tyreSmoke) {
    q.s.visible = q.age < 1;
    if (!q.s.visible) continue;
    q.age += dt / 2.5; // lives 2.5 s, spreading to a 4 m cloud as it fades
    q.s.position.addScaledVector(q.vel, dt);
    q.vel.multiplyScalar(1 - dt * 0.6);
    q.s.scale.setScalar(0.6 + q.age * 3.6);
    q.s.material.opacity = q.alpha * (1 - q.age) ** 1.5;
  }
}
