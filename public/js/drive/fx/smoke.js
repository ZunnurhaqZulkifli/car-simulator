// fx/smoke.js - exhaust smoke, backfire flames, an engine blowing (fumes, oil, steam, the flash). Uses: config, car/body, render, state, carpage/frame, camera, three.
import '../world/terrain.js'; // (after its top-level await, as when drive.html was one script)
import * as THREE from 'three';
import { CAR } from '../config.js';
import { scene } from '../render.js';
import { state } from '../state.js';
import { blob, EXHAUST, body, car, ENGINE } from '../car/body.js';
import { carPage } from '../carpage/frame.js';
import { inCar } from '../camera.js';
// the exhaust tips: EXHAUST's side, or both sides (CAR.exhaustBoth) - smoke and flame come out of each
export const SIDES = CAR.exhaustBoth ? [1, -1] : [1];
// exhaust smoke at the car page's own smoke opacity (CarTune.ch.smoke, 0-100 %): a thick black diesel stream blown out
// the pipe and left hanging in the world, or a petrol engine running rich under load: a lighter dark grey, gone sooner;
// and blue-grey oil smoke (ch.oilSmoke, %: worn piston rings, turbo seals, PCV valve, head gasket), lingering - the puffs
// shared out by how much of each. With two tips, every other puff out of each, a thinner stream from both
export const puffTex = blob('#fff');
export const puffs = Array.from({ length: 160 }, () => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0x1a1a1a, transparent: true, depthWrite: true }));
  s.visible = false;
  scene.add(s);
  return { s, age: 1, life: 3.5, alpha: 0, vel: new THREE.Vector3() };
});
export const puffBack = new THREE.Vector3();
export let puffDue = 0, puffNext = 0;
export function puffOut(k, colour, life, alpha) { // one puff out of the next tip, k: how hard it's blown out
  const p = puffs[puffNext % puffs.length];
  p.s.position.set(EXHAUST.x * SIDES[puffNext++ % SIDES.length], EXHAUST.y, EXHAUST.z).applyMatrix4(body.matrixWorld);
  p.vel.set((Math.random() - 0.5) * 0.3, 0.4 + 0.4 * Math.random(), (Math.random() - 0.5) * 0.3).addScaledVector(puffBack, 1 + 2 * k - state.speed * 0.4); // blown out the back in a tight stream, then dragged along in the car's wake
  p.s.material.color.setHex(colour);
  Object.assign(p, { age: 0, life, alpha });
}
export function smoke(dt, pct, oil) {
  const k = Math.min(1, Math.sqrt((pct || 0) / 40)), ko = Math.min(1, Math.sqrt((oil || 0) / 50)); // overdone on purpose: 10 % is already half a cloud, 40 % on the full black wall
  puffBack.set(0, 0, -1).applyEuler(car.rotation);
  for (puffDue += Math.max(k, ko) * 40 * dt; puffDue >= 1; puffDue--) { // up to 40 puffs a second x 3.5 s fits the pool of 160
    if (Math.random() * (k + ko) < ko) puffOut(ko, 0xa3b0c4, 4, 0.18 + 0.3 * ko); // blue-grey oil smoke
    else if (carPage.petrol) puffOut(k, 0x2e2e2e, 1.6, 0.25 + 0.3 * k);
    else puffOut(k, 0x1a1a1a, 3.5, 0.35 + 0.35 * k); // sooty near-black
  }
  for (const p of puffs) {
    p.s.visible = p.age < 1;
    if (!p.s.visible) continue;
    p.age += dt / p.life; // lives 3.5 s, widening to a 2.2 m plume as it thins
    p.s.position.addScaledVector(p.vel, dt);
    p.vel.x *= 1 - dt * 0.8; p.vel.z *= 1 - dt * 0.8; // the blast dies off, the hot soot keeps rising
    p.s.scale.setScalar(0.35 + 1.85 * Math.sqrt(p.age)); // starts pipe-sized, so it reads as a stream rather than a cloud
    p.s.material.opacity = p.alpha * (1 - p.age) ** 1.5;
  }
}

// backfire: every pop or bang the car page fires into its exhaust (CarDyno.pop, timed to its sound) spits flame out of
// the tips - a crackle a short flicker, a bang or an upshift's crack a longer, bigger lick. Additive, so it glows
export const FLAME = [ // along the jet (0 the tip .. 1 its end), size (m), colour, brightness
  [0, 0.5, 0xff6a1a, 0.3], // the flash round the tip
  [0.15, 0.15, 0xfff2c8, 1], // white-hot core
  [0.4, 0.21, 0xffa63a, 0.9],
  [0.7, 0.23, 0xff6418, 0.7],
  [1, 0.17, 0xc23a0c, 0.45],
];
export const flameSprites = Array.from({ length: 60 }, () => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.visible = false;
  scene.add(s);
  return s;
});
export const pops = []; // { t: s until it fires, then minus its age; life (s); size }
export function backfire(delay, size) {
  // two tips share the pop, so each spits a smaller flame
  if (pops.length < 24) pops.push({ t: delay, life: 0.05 + 0.09 * size + Math.random() * 0.03, size: size * (0.8 + 0.4 * Math.random()) / Math.sqrt(SIDES.length) });
}
export function flames(dt) {
  for (const s of flameSprites) s.visible = false;
  let n = 0;
  for (let i = pops.length; i--;) {
    const p = pops[i];
    if ((p.t -= dt) > 0) continue;
    const age = -p.t / p.life;
    if (age >= 1) { pops.splice(i, 1); continue; }
    const e = Math.sin(Math.PI * Math.sqrt(age)); // flares at once, then dies away
    const len = (0.25 + 0.45 * p.size) * e;
    for (const side of SIDES) {
      if (n + FLAME.length > flameSprites.length) return;
      for (const [along, size, colour, glow] of FLAME) {
        const s = flameSprites[n++];
        s.material.color.setHex(colour);
        s.position.set(side * EXHAUST.x + (Math.random() - 0.5) * 0.03, EXHAUST.y + along * len * 0.1, EXHAUST.z - along * len).applyMatrix4(body.matrixWorld);
        s.scale.setScalar(size * (0.6 + 0.8 * p.size) * e * (0.8 + 0.4 * Math.random()));
        s.material.opacity = glow * e;
        s.visible = true;
      }
    }
  }
}

// the engine letting go (its car page's 'engineblow' - the page plays the bang): a fireball out of the bay, a thick
// grey-white and blue-grey cloud pouring out of it and from under the car, a black cough from the exhaust, sparks and
// bits skittering down the road and a jolt through the camera; then, as long as it stays blown, smoke trickling off the
// lid - thick at first, a thin wisp after a minute. One pool of sprites for all of it
export const fumes = Array.from({ length: 150 }, () => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false }));
  s.visible = false;
  scene.add(s);
  return { s, age: 1, life: 1, from: 0, to: 0, alpha: 0, fall: 0, drag: 0, vel: new THREE.Vector3() };
});
export const flashEl = document.getElementById('flash'), fumeAt = new THREE.Vector3(), jit = () => Math.random() - 0.5;
export let fumeNext = 0, blowAt = -Infinity, trickleDue = 0, pourDue = 0, shake = 0; export const setShake = v => (shake = v);
// one sprite: from (car space) at vel (m/s, world) plus carry x the car's own, living life s, growing from -> to m,
// glow: additive, fall: m/s² down (- rises), drag: 1/s - so at speed it leaves with the car and trails off behind
export function fume(x, y, z, vx, vy, vz, life, from, to, colour, alpha, glow = false, fall = 0, drag = 0.8, carry = 0.9) {
  const p = fumes[fumeNext++ % fumes.length];
  p.s.position.set(x, y, z).applyMatrix4(body.matrixWorld);
  p.vel.set(Math.sin(state.heading), 0, Math.cos(state.heading)).multiplyScalar(state.speed * carry).add(fumeAt.set(vx, vy, vz));
  p.s.material.color.setHex(colour);
  p.s.material.blending = glow ? THREE.AdditiveBlending : THREE.NormalBlending;
  Object.assign(p, { age: 0, life, from, to, alpha, fall, drag });
}
export function engineBlow() {
  if (carPage.blown) return; // (already blown: no second show)
  carPage.blown = true;
  blowAt = performance.now() / 1000;
  const { x, y, z } = ENGINE;
  for (let i = 0; i < 7; i++) fume(x + jit() * 0.8, y - 0.1 + jit() * 0.4, z + jit() * 0.8, jit() * 3, 2 + 3 * Math.random(), jit() * 3, 0.35 + 0.3 * Math.random(), 0.6, 2.6 + Math.random(), [0xffe2a0, 0xff9a30, 0xff5a10][i % 3], 1, true, -2, 0.5, 1); // the fireball, going with the car
  for (let i = 0; i < 12; i++) pour(i, 1.5); // the cloud's first gush (it keeps pouring for 2 s: fumesTick)
  for (let i = 0; i < 20; i++) { const a = Math.random() * 2 * Math.PI, v = 3 + 6 * Math.random(); fume(x + jit() * 0.6, 0.2, z + jit() * 0.8, Math.cos(a) * v, 1 + 3 * Math.random(), Math.sin(a) * v, 0.5 + 0.6 * Math.random(), 0.09, 0.03, 0xffc060, 1, true, 9.8, 0.3); } // sparks
  for (let i = 0; i < 8; i++) { const a = Math.random() * 2 * Math.PI, v = 2 + 4 * Math.random(); fume(x + jit() * 0.6, 0.25, z + jit() * 0.8, Math.cos(a) * v, 1 + 2 * Math.random(), Math.sin(a) * v, 1.2, 0.09, 0.08, 0x202020, 1, false, 9.8, 0.3); } // bits of it
  puffBack.set(0, 0, -1).applyEuler(car.rotation);
  for (let i = 0; i < 20; i++) puffOut(1 + 2 * Math.random(), 0x111111, 2.5, 0.9); // the black cough out of the exhaust
  shake = 1;
  flashEl.animate([{ opacity: inCar ? 0.65 : 0.4 }, { opacity: 0 }], { duration: 550, easing: 'ease-out' });
}
export function pour(i, k = 1) { // a puff of the cloud: out of the bay, or from under the car, out to the side
  const under = i % 2, s = Math.sign(jit()), { x, y, z } = ENGINE;
  fume(x + (under ? s * (0.3 + 0.6 * Math.random()) : jit() * 1.2), under ? 0.25 : y, z + jit() * 1.2, (under ? s * 1.5 * k : 0) + jit() * 1.5 * k, 0.6 + 1.4 * Math.random(), jit() * 1.5 * k,
    4 + 3 * Math.random(), 0.8, 3.5 + 2 * Math.random(), i % 3 ? 0xd9dbdd : 0x8f9cb0, 0.85, false, -0.3, 0.7);
}
export function fumesTick(dt) {
  const since = performance.now() / 1000 - blowAt;
  if (since < 2) for (pourDue += dt * 16; pourDue >= 1; pourDue--) pour(fumeNext);
  if (carPage.blown) for (trickleDue += dt * (2.5 + 9 * Math.exp(-since / 30)); trickleDue >= 1; trickleDue--)
    fume(ENGINE.x + jit() * 0.9, ENGINE.y + 0.03, ENGINE.z + jit() * 0.6, jit() * 0.2, 0.6 + 0.4 * Math.random(), jit() * 0.2, 3, 0.3, 1.6, trickleDue % 2 < 1 ? 0x84878d : 0x77839a, 0.6, false, -0.25, 0.6);
  for (const p of fumes) {
    p.s.visible = p.age < 1;
    if (!p.s.visible) continue;
    p.age += dt / p.life;
    p.vel.y -= p.fall * dt;
    p.vel.multiplyScalar(Math.max(0, 1 - p.drag * dt));
    p.s.position.addScaledVector(p.vel, dt);
    if (p.fall > 0 && p.s.position.y < state.y + 0.03) p.s.position.y = state.y + 0.03, p.vel.y *= -0.35, p.vel.x *= 0.7, p.vel.z *= 0.7; // sparks skitter along the road
    p.s.scale.setScalar(p.from + (p.to - p.from) * Math.sqrt(p.age));
    p.s.material.opacity = p.alpha * (1 - p.age) ** 1.5;
  }
}
