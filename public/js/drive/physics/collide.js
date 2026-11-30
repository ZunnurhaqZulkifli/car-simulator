// physics/collide.js - collisions: the car's three circles against the solids and the traffic (collide), a knock with an NPC, a frame's move in short steps. Uses: config, world/build, roads, physics/tyres, three.
import '../world/terrain.js'; // (after its top-level await, as when drive.html was one script)
import * as THREE from 'three';
import { CAR } from '../config.js';
import { CH, step } from './tyres.js';
import { CELL } from '../roads/index.js';
import { CAR_R, solids } from '../world/build.js';
// the car's three circles, each pushed out of whatever it overlaps - the deepest overlap first, then again for what's
// left (a corner), so the joints along a wall can't tilt its push. Driven in steeper than 30° the car stops dead; a
// glancing blow turns it along the wall with the part of its speed that was along it
export const CAR_AT = [-1, 0, 1].map(k => k * (CAR.length / 2 - CAR_R) + (CAR.trailer ? CAR.trailer.nose - CAR.length / 2 : 0)); // (a rig's tractor: its box sits 0.3 m ahead of its mid-wheelbase)
export const npcNear = [], npcOf = []; // the traffic round the car, as solids, and which car each is (refreshed each frame by trafficTick, below)
export function collide(car) {
  let nx = 0, nz = 0, other = null, ox = 0, oz = 0, cx = 0, cz = 0;
  for (const at of CAR_AT) for (let pass = 0; pass < 3; pass++) {
    const px = car.x + Math.sin(car.heading) * at, pz = car.z + Math.cos(car.heading) * at;
    let pen = 0, ux = 0, uz = 0, by = null;
    for (const s of [solids.get(Math.floor(px / CELL) + ',' + Math.floor(pz / CELL)) || [], npcNear]) for (let k = 0; k < s.length; k += 7) {
      if (s[k + 5] > (car.y || 0) + 1.5 || s[k + 6] < (car.y || 0) + 0.3) continue; // over or under its body
      const ax = s[k], az = s[k + 1], dx = s[k + 2] - ax, dz = s[k + 3] - az, l2 = dx * dx + dz * dz;
      const t = l2 ? Math.min(1, Math.max(0, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
      const ox = px - ax - dx * t, oz = pz - az - dz * t, d = Math.hypot(ox, oz);
      if (CAR_R + s[k + 4] - d > pen && d > 1e-6) { pen = CAR_R + s[k + 4] - d; ux = ox / d; uz = oz / d; by = s === npcNear ? npcOf[k / 7] : null; }
    }
    if (!pen) break;
    car.x += ux * pen; car.z += uz * pen;
    if (by) other = by, ox += ux, oz += uz, cx = px - ux * CAR_R, cz = pz - uz * CAR_R; // (where it was struck)
    else nx += ux, nz += uz;
  }
  if (other) knock(car, other, ox, oz, cx, cz);
  const n = Math.hypot(nx, nz), dir = Math.sign(car.speed);
  if (!n || !dir) return;
  const mx = Math.sin(car.heading) * dir, mz = Math.cos(car.heading) * dir, into = (mx * nx + mz * nz) / n; // -1: head-on
  if (into >= 0) return; // moving away from it
  car.hit = Math.max(car.hit || 0, -into * Math.abs(car.speed)); // how hard, m/s into it (the crash sound)
  if (into < -0.5) { car.speed = 0; return; }
  const tx = mx - nx / n * into, tz = mz - nz / n * into; // along it
  car.heading = Math.atan2(tx * dir, tz * dir);
  car.speed *= Math.hypot(tx, tz);
}
// a car of the traffic that you hit: the two part as ~1.6 t and 1.4 t cars would (restitution 0.3) - along its way
// into its speed, across it into a slide (~0.7 g to a stop), turned by how far off its middle the blow lands - and
// then it eases back into its lane; yours keeps what's along its heading, never under 40% of its speed
export function knock(car, n, ux, uz, cx, cz) {
  const l = Math.hypot(ux, uz), hx = Math.sin(car.heading), hz = Math.cos(car.heading), fx = Math.sin(n.heading), fz = Math.cos(n.heading);
  ux /= l; uz /= l; // from it towards your car
  const vrel = (car.speed * hx - n.v * fx - n.kvx) * ux + (car.speed * hz - n.v * fz - n.kvz) * uz;
  if (!(vrel < 0)) return; // already parting
  const J = -1.3 * vrel / (1 / CH.m + 1 / 1400), kept = car.speed + J / CH.m * (ux * hx + uz * hz);
  car.speed = kept * car.speed > 0 && Math.abs(kept) > 0.4 * Math.abs(car.speed) ? kept : 0.4 * car.speed;
  car.hit = Math.max(car.hit || 0, -vrel);
  const dx = -J / 1400 * ux, dz = -J / 1400 * uz, along = dx * fx + dz * fz, v = n.v + along, rx = cx - n.at.x, rz = cz - n.at.z;
  n.v = Math.max(0, v);
  n.kvx += dx - along * fx + Math.min(0, v) * fx;
  n.kvz += dz - along * fz + Math.min(0, v) * fz;
  n.kw = THREE.MathUtils.clamp(n.kw + (dx * rz - dz * rx) / 2, -2.5, 2.5); // (its yaw inertia ~ m * 2 m²)
  n.ease = 0.7;
}
// a frame's move, in steps of under 0.4 m so nothing thin is driven clean through at speed
export function move(car, steer, dt) {
  const n = Math.ceil(Math.abs(car.speed) * dt / 0.4) || 1;
  for (let k = 0; k < n; k++) { step(car, steer, dt / n); collide(car); if (car.hit && car.v) car.v *= 0.3, car.r *= 0.3; }
}
