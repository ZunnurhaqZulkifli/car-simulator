// car/rig.js - the semi-trailer, for a car with `trailer` (the Actros): built from its model, dragged after the kingpin (rigStep), posed, its span (rigSpan). Uses: config, car/model, car/body, world/build, render, state, roads, world/terrain, three.
import * as THREE from 'three';
import { CAR } from '../config.js';
import { texQuality, scene } from '../render.js';
import { CELL } from '../roads/index.js';
import { state } from '../state.js';
import { CAR_R, solids } from '../world/build.js';
import { surfaceAt } from '../world/terrain.js';
import { AMBER_ON, blob, shadow, WHEEL_R, car } from './body.js';
import { modelTail, modelLamps, modelTailGlow } from './model.js';
// The semi-trailer (CAR.trailer): a body of its own on the tractor's fifth wheel. Its parts (the model's trailer node),
// baked into car space as the tractor's were, hang from its kingpin - the trailer's origin - with its tandem's middle L m
// behind. It follows as a real one does: its tyres roll only along it, so the pin drags its axles round after it (each
// frame they move to L behind the pin, on the line to where they were - a tractrix) and it cuts inside the tractor's
// path; reversing pushes it off the other way, as a real one folds unless it's steered back. It folds no further than
// `jackknife` degrees off the tractor: there it's dragged round (forwards) or the rig stops (reversing into it). On the
// road it rests on the pin and on its tyres (pitched to put them on the road under them, rolled with it); its wheels spin
// by how far its axles roll, its tail lamps glow and its signals flash with the tractor's; circles along it stop the rig
// where driving on would push it further into a wall
export const trailer = new THREE.Group(), trailerSpin = [], HITCH = new THREE.Vector3(), K = new THREE.Vector3();
export let rig = null; // { ax, az: the axles' middle (world), yaw, spin, L, hK: the pin over the tyres' foot, at: the circles' z, front, rear, pen }
export function buildTrailer(src, norm, midZ) {
  const T = CAR.trailer, pin = new THREE.Vector3(T.hitch[0], T.hitch[1], T.hitch[2] + midZ), parts = [], b = new THREE.Box3(), wb = new THREE.Box3(), axles = new Map(); // (pin: in the model's frame, before its root shift)
  HITCH.set(...T.hitch);
  src.updateMatrixWorld(true);
  src.traverse(o => o.isMesh && parts.push({ id: `${o.material.name}|${o.name}|${o.parent.name}`, mat: o.material, geo: o.geometry.clone().applyMatrix4(o.matrixWorld).applyMatrix4(norm).translate(-pin.x, -pin.y, -pin.z) }));
  for (const p of parts) {
    p.geo.computeBoundingBox();
    b.union(p.geo.boundingBox);
    if (!T.wheels.test(p.id.split('|')[1])) continue;
    wb.union(p.geo.boundingBox);
    const z = (p.geo.boundingBox.min.z + p.geo.boundingBox.max.z) / 2, k = Math.round(z * 4); // (one pivot an axle, both sides)
    axles.set(k, [...(axles.get(k) || []), p]);
  }
  for (const list of axles.values()) {
    const hub = new THREE.Box3();
    for (const p of list) hub.union(p.geo.boundingBox);
    const pivot = new THREE.Group();
    pivot.position.copy(hub.getCenter(new THREE.Vector3())).setX(0);
    for (const p of list) { const m = new THREE.Mesh(p.geo, p.mat); m.position.copy(pivot.position).negate(); pivot.add(m); }
    trailer.add(pivot);
    trailerSpin.push(pivot);
  }
  const tail = [];
  for (const p of parts) if (!T.wheels.test(p.id.split('|')[1])) {
    if (!T.tail.test(p.id.split('|')[1])) { trailer.add(new THREE.Mesh(p.geo, p.mat)); continue; }
    const glow = p.mat.clone(); // (dim, with the lights, braking: as the tractor's)
    modelTail.push([glow, glow.emissiveIntensity]);
    trailer.add(new THREE.Mesh(p.geo, glow));
    tail.push(p);
  }
  for (const s of [1, -1]) { // its signal and brake glow over each corner's tail lamp
    const lamp = new THREE.Box3();
    for (const p of tail) for (let i = 0, pos = p.geo.attributes.position, v = new THREE.Vector3(); i < pos.count; i++) if (Math.sign(v.fromBufferAttribute(pos, i).x) === s && Math.abs(v.x) > 0.3) lamp.expandByPoint(v);
    if (lamp.isEmpty()) continue;
    const at = lamp.getCenter(new THREE.Vector3()), size = lamp.getSize(new THREE.Vector3());
    const sig = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.01), new THREE.MeshBasicMaterial({ color: AMBER_ON }));
    sig.position.copy(at).setX(at.x + s * size.x * 0.35).setZ(lamp.min.z - 0.01);
    sig.visible = false;
    trailer.add(sig);
    modelLamps[s].push(sig);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(size.x * 1.6, size.y * 3.2), new THREE.MeshBasicMaterial({ map: blob('rgba(255,40,30,1)', 0.35), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: 0 }));
    glow.position.copy(at).setZ(lamp.min.z - 0.02);
    trailer.add(glow);
    modelTailGlow.push(glow.material);
  }
  const under = new THREE.Mesh(new THREE.PlaneGeometry(b.max.x - b.min.x + 0.3, b.max.z - b.min.z).rotateX(-Math.PI / 2), shadow.material); // (its shadow)
  under.position.set(0, wb.min.y + 0.025, (b.min.z + b.max.z) / 2);
  trailer.add(under);
  shadow.scale.set((CAR.width + 0.3) / 2.3, 1, (CAR.length + 0.5) / 5);
  const L = -[...trailerSpin].reduce((sum, p) => sum + p.position.z, 0) / trailerSpin.length, R = CAR_R * 0.95, at = [];
  for (let z = b.max.z - R; z > b.min.z + R - 0.01; z -= Math.min(2 * R, (b.max.z - b.min.z - 2 * R) / Math.ceil((b.max.z - b.min.z - 2 * R) / (1.8 * R)))) at.push(z);
  console.assert(Math.abs(L - T.axle) < 0.03 && Math.abs(b.max.z - T.span[0]) < 0.03 && Math.abs(b.min.z - T.span[1]) < 0.03 && Math.abs(CAR.length / 2 - midZ - T.nose) < 0.03, 'the trailer should be where CARS has it (the swept-path self-checks)', L, b.max.z, b.min.z, CAR.length / 2 - midZ);
  rig = { L, hK: -wb.min.y, at, front: T.nose, rear: b.min.z, yaw: 0, ax: 0, az: 0, spin: 0, pen: 0 };
  rigReset();
  texQuality(trailer);
  scene.add(trailer);
}
// the kingpin's place on the ground (x, z) for the tractor at s; the trailer straight behind it
export const pinAt = s => [s.x + Math.cos(s.heading) * HITCH.x + Math.sin(s.heading) * HITCH.z, s.z - Math.sin(s.heading) * HITCH.x + Math.cos(s.heading) * HITCH.z];
export function rigReset() {
  if (!rig) return;
  const [kx, kz] = pinAt(state);
  Object.assign(rig, { yaw: state.heading, ax: kx - Math.sin(state.heading) * rig.L, az: kz - Math.cos(state.heading) * rig.L, pen: 0 });
}
// the deepest the trailer's circles reach into a wall (static solids: the traffic sees it, below), lying at yaw from the pin
export function trailerPen(kx, kz, yaw, y) {
  let pen = 0;
  for (const c of rig.at) {
    const px = kx + Math.sin(yaw) * c, pz = kz + Math.cos(yaw) * c, s = solids.get(Math.floor(px / CELL) + ',' + Math.floor(pz / CELL)) || [];
    for (let k = 0; k < s.length; k += 7) {
      if (s[k + 5] > y + 3 || s[k + 6] < y + 0.55) continue; // (a kerb its tyres climb, its frame 0.6 m up clears; up to the tank's top)
      const ax = s[k], az = s[k + 1], dx = s[k + 2] - ax, dz = s[k + 3] - az, l2 = dx * dx + dz * dz, t = l2 ? Math.min(1, Math.max(0, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
      pen = Math.max(pen, CAR_R + s[k + 4] - Math.hypot(px - ax - dx * t, pz - az - dz * t));
    }
  }
  return pen;
}
// a frame's move of the trailer after the tractor's (was: the tractor before it): its axles dragged after the pin, the
// fold held to the jackknife limit; pushed further into a wall (or reversed into the fold), the rig stays where it was
export function rigStep(was) {
  const [kx, kz] = pinAt(state), lim = CAR.trailer.jackknife * Math.PI / 180;
  let yaw = Math.atan2(kx - rig.ax, kz - rig.az);
  const fold = Math.atan2(Math.sin(state.heading - yaw), Math.cos(state.heading - yaw));
  let stop = Math.abs(fold) > lim && state.speed < 0; // reversing into the fold: it can go no further
  if (Math.abs(fold) > lim) yaw = state.heading - Math.sign(fold) * lim;
  const pen = trailerPen(kx, kz, yaw, state.y || 0);
  stop ||= pen > rig.pen + 0.01;
  if (stop) {
    state.hit = Math.max(state.hit || 0, Math.abs(state.speed));
    Object.assign(state, was, { speed: 0 });
    return;
  }
  const ax = kx - Math.sin(yaw) * rig.L, az = kz - Math.cos(yaw) * rig.L;
  rig.spin += ((ax - rig.ax) * Math.sin(yaw) + (az - rig.az) * Math.cos(yaw)) / (CAR.tyreR ?? WHEEL_R);
  Object.assign(rig, { ax, az, yaw, pen });
}
// and its pose: on the fifth wheel (the tractor's frame, on the ground), its tyres on the road under them
export function rigPose() {
  car.updateMatrixWorld();
  K.copy(HITCH).applyMatrix4(car.matrixWorld);
  const L = rig.L, h = surfaceAt(rig.ax, rig.az, K.y - rig.hK), c = Math.cos(rig.yaw), s = Math.sin(rig.yaw);
  const hl = surfaceAt(rig.ax + c, rig.az - s, h), hr = surfaceAt(rig.ax - c, rig.az + s, h);
  const pitch = Math.asin(THREE.MathUtils.clamp((K.y - h) / Math.hypot(rig.hK, L), -1, 1)) - Math.atan2(rig.hK, L); // + nose up: the tyres' foot L behind and hK under the pin, on the road
  trailer.position.copy(K);
  trailer.rotation.set(-pitch, rig.yaw, Math.atan2(hl - hr, 2), 'YXZ');
  for (const p of trailerSpin) p.rotation.x = rig.spin;
}
// the rig, end to end: its middle, heading and half its length (the tractor's nose to the trailer's tail) - what the
// traffic keeps clear of
export function rigSpan() {
  const [kx, kz] = pinAt(state), fx = state.x + Math.sin(state.heading) * rig.front, fz = state.z + Math.cos(state.heading) * rig.front;
  const bx = kx + Math.sin(rig.yaw) * rig.rear, bz = kz + Math.cos(rig.yaw) * rig.rear;
  return { x: (fx + bx) / 2, z: (fz + bz) / 2, heading: Math.atan2(fx - bx, fz - bz), half: Math.hypot(fx - bx, fz - bz) / 2 };
}
