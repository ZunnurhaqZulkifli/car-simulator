// loop.js - the warm-up (the run's tiles built and every object drawn once at load) and the frame loop: the car page's pull, steering, collisions, the camera, every tick, the render (the basement's without the outdoors when they can't be seen). Uses: world/country, roads, world, render, settings, carpage, ui, state, car, input, physics, camera, audio, config, fx, weather, traffic, three.
import * as THREE from 'three';
import { CAR, STREAM } from './config.js';
import { setHD, HD0, steerInput, drift, driftMode, roadGrip, HD, CH, roadMu, wet, tyreWet } from './physics/tyres.js';
import { gfx, camSet } from './settings.js';
import { scene, renderer, camera, sun, hemi } from './render.js';
import { eachNear, onRoad } from './roads/cells.js';
import { KK, KP, LP, E2, JP, inBasement, inCarPark, CP, UG, rampY, turnFerris, ugShell, ugTubes, turnSkyway, kTileKey, kBuild, kDrop, karakTick, JOHOR_TILES, johorTick, surfaceAt, terrainAt } from './world/country.js';
import { state, inUgBay, atHome, homeGarage, inPit, inGarage, atDesk } from './state.js';
import { placeObject } from './world/build.js';
import { streamInit, streamTick, streamWarmed } from './world/stream.js';
import { move } from './physics/collide.js';
import { car, WHEEL_R, wheels, steeringWheel, tailMat, hmbl, EYE, body, dashAnchor } from './car/body.js';
import { modelTail, modelTailGlow, modelReverse } from './car/model.js';
import { rig, rigStep, rigPose, trailer } from './car/rig.js';
import { ugTick, ugWarmed, ugCars } from './car/parked.js';
import { keys, orbitPitch, PITCH, orbitYaw, CAM_DIST, RIG_CAM, CHASE_GAP } from './input/look.js';
import { crash, signal, FLASH, showSignal } from './audio.js';
import { carPage, frame, limits } from './carpage/frame.js';
import { pad } from './input/pad-link.js';
import { hudAnchor, hole, cssPose, cssScaling, cluster, cssCam, cssRenderer, cssScene } from './render/css3d.js';
import { atPump, carFuel, fuelPlace, level, fueling, fuelShown, tankUse, setFuelShown, tanks, tankSend, tankerTick, haulBay, showTank, carried, refuel, placeName, fuelName } from './ui/fuel.js';
import { inShop, setGarageClosed, garageEl, garageClosed, setShopClosed, shopEl, shopClosed, setPitClosed, pitEl, pitClosed, setHomeClosed, homeEl, homeClosed, homeSwap, wasInShop, setWasInShop, deskEl, deskClosed, setDeskClosed } from './ui/menus.js';
import { panelOpen, clusterH, panelCam, panelAnchor, panelFit } from './ui/panel.js';
import { setPull, pull, lastRoll, handedBack, setLastRoll, setHandedBack, speedFeel, inCar, camLag } from './camera.js';
import { drawMap, ovEl, drawOverview } from './ui/map.js';
import { lapTimer, dragTimer } from './ui/timers.js';
import { drawTele } from './ui/telemetry.js';
import { smoke, fumesTick, flames, shake, jit, setShake, puffs, flameSprites, fumes } from './fx/smoke.js';
import { tyres, marks, tyreSmoke } from './fx/skids.js';
import { rollersEl, setSteerIn, steerIn, AXLE, TRACK2, tilt, suspension, setWheelSpin, wheelSpin, X_AXIS, steerQ, Y_AXIS, pumpEl, eyeQ, setCamYaw, camYaw, setCamPitch, camPitch } from './car/suspension.js';
import { headlightsTick } from './car/lights.js';
import { traction, rearShare } from './carpage/switches.js';
import { glintTick } from './world/reflectors.js';
import { poolMeshes } from './world/streetlights.js';
import { trafficTick } from './traffic/tick.js';
import { skyTick, setUgLit, ugLit, rain, snow } from './weather/sky.js';
import { settingsEl, setTab, drawPadStatus, fpsEl } from './ui/settings.js';
import { padSilent } from './input/pad.js';
// one frame drawn while loading with nothing culled or hidden, so every shader and every object's GPU pipeline is built
// (two of the run's tiles built for it - rainforest and the tunnel's lights, the estate's palms - and let go after).
// Streamed, the runs' places near the car are built first, the rest let go (world/stream.js): drawn too - and the
// warm-up's places (WARM_PIECES: every kind of mesh the streamed places make), let go after
export const kWarm = KK ? [KK.P[KP.sempahRR.i], LP.P[KP.temerlohRR.i]].map(p => kTileKey(p.x, p.z)) : [], jWarm = JOHOR_TILES?.key(E2.P[JP.pagohRR.i].x, E2.P[JP.pagohRR.i].z); // (and one of the Johor run's; a country without the runs: none)
streamInit();
kWarm.forEach(k => kBuild(k, STREAM)); // (streamed: their trees not made solid now - their square's, when that's built)
JOHOR_TILES?.build(jWarm, STREAM);
// now: on the Mac (ANGLE on Metal) that happens at an object's first draw, and a town first coming into view stalled
// that frame 100-130 ms (compileAsync alone doesn't help: it only links). The lights never change, so they hold
{
  const off = [];
  scene.traverse(o => { if (o.frustumCulled || !o.visible) { off.push([o, o.frustumCulled, o.visible]); o.frustumCulled = false; o.visible = true; } });
  renderer.render(scene, camera);
  for (const [o, culled, visible] of off) Object.assign(o, { frustumCulled: culled, visible });
  kWarm.forEach(kDrop);
  JOHOR_TILES?.drop(jWarm);
  streamWarmed();
}
// the run to Johor Bahru's static objects (all of each south of z -5200), in 12 km squares, each drawn only within 4 km
// of the camera (not even looked at otherwise), their matrices made once: every object costs each frame, out of sight too.
// Streamed, none: its places are built near the camera and dropped far from it instead (world/stream.js)
export const FAR_SQUARES = [];
{
  const sq = new Map();
  for (const o of [...scene.children]) {
    const b = new THREE.Box3().setFromObject(o);
    placeObject(o, b); // (a run's: to the town or square it's in - world/build)
    if (STREAM || b.isEmpty() || b.max.z >= -5200) continue;
    o.traverse(c => { c.updateMatrix(); c.matrixAutoUpdate = false; });
    const c = b.getCenter(new THREE.Vector3()), k = Math.floor(c.x / 12000) + ',' + Math.floor(c.z / 12000);
    if (!sq.has(k)) { const g = new THREE.Group(); g.matrixAutoUpdate = false; g.userData.box = new THREE.Box3(); scene.add(g); sq.set(k, g); FAR_SQUARES.push(g); }
    sq.get(k).add(o);
    sq.get(k).userData.box.union(b);
  }
}
// in the Genting Sempah tunnel: the road's height there (undefined outside); the light inside, eased in and out
export const kTunnelAt = (x, z, y) => { let h; eachNear(x, z, 1, (r, i) => { if (r === KK && KK.tunnel(i) && Math.hypot(r.P[i].x - x, r.P[i].z - z) < 18 && Math.abs(r.P[i].y - y) < 6) h = r.P[i].y; }); return h; };
export let kDim = 0;
// in the basement the outdoors is drawn only while the camera could see it: in the first ramp's flight, or on the top
// level's bottom aisle at its foot, with the ramp's mouth - at the garage's back wall, the one way out - in its view
// (from anywhere else down there walls and slabs stand between them). Otherwise a frame draws only what's down there,
// INDOORS: the shell and its tubes, the cars (yours, the parked), your car's smoke, flames and skid marks, the rain round
// the camera, the lamp pools (every piece's: its tubes' among core's), the cluster's hole - and every light: one fewer would recompile
// every material. Anything new that shows down there goes in INDOORS. No object's own visible flag is touched:
// scene.children is swapped for that one render call (tools/ugpark/hide.mjs: pixel for pixel as a full draw)
export const ugMouth = UG && new THREE.Box3(new THREE.Vector3(UG.x0 - 1, -1, UG.z1 - 7), new THREE.Vector3(UG.x1 + 1, UG.h + 1, UG.z1 - 4.5));
export const INDOORS = new Set([...ugShell, ...ugTubes, car, hole, trailer, ...poolMeshes, rain, snow, marks, ...[...tyreSmoke, ...puffs, ...fumes].map(p => p.s), ...flameSprites]); // (the smoke pools hold { s: the sprite, ... })
export const sight = new THREE.Frustum(), sightM = new THREE.Matrix4(), indoorList = [];
export function seesOut() {
  const c = camera.position;
  if (!inBasement(c.x, c.z, c.y)) return true;
  if (c.y < rampY(0, c.z) - 0.3 || (c.x > UG.x1 && c.z > UG.z0 + 9)) return false; // (under the first ramp, or on a deck short of its foot)
  camera.updateMatrixWorld();
  return sight.setFromProjectionMatrix(sightM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), THREE.WebGLCoordinateSystem, camera.reversedDepth).intersectsBox(ugMouth);
}
export function drawWorld() {
  if (seesOut()) return renderer.render(scene, camera);
  const all = scene.children;
  indoorList.length = 0;
  for (const o of all) if (o.isLight || INDOORS.has(o) || (o.isGroup && ugCars.some(p => p.g === o))) indoorList.push(o); // (a parked car: a group)
  scene.children = indoorList;
  try { renderer.render(scene, camera); } finally { scene.children = all; }
}
export const clock = new THREE.Clock(), meter = { n: 0, t: 0, cpu: 0 };
export let frameDue = 0, padShown = 0, lastTs = 0, vsyncMs = 16.7, worldAt = 0;
renderer.setAnimationLoop(() => {
  const t0 = performance.now(), ts = document.timeline.currentTime ?? t0; // (this frame's rAF time: vsync-aligned, unlike t0)
  if (ts - lastTs < 50) vsyncMs += (ts - lastTs - vsyncMs) * 0.1; // the display's refresh, from the rAF timestamps
  lastTs = ts;
  if (gfx.fps) { // the FPS cap: this refresh skipped until the next frame is due, by ts:
    // half a refresh of slack so a cap at the display rate never skips; a soft pull keeps due from drifting ahead.
    // Simulated in tools/drive-settings/fpscap-sim.mjs - keep them in step.
    if (ts < frameDue - vsyncMs / 2) return;
    frameDue = ts + 1000 / gfx.fps - Math.min(ts - frameDue, vsyncMs / 2) * 0.9;
  }
  const raw = clock.getDelta(), dt = Math.min(raw, 0.05);
  turnFerris(dt);
  turnSkyway(dt);
  // on the rollers - in Dyno mode, or with the car menu open on its dyno or performance tab - the wheels turn at the
  // car page's speed but the car stays put, so a pull or a timed run doesn't drive it off unseen
  const roll = carPage.speed / 3.6 * (carPage.reverse ? -1 : 1), w = frame.contentWindow;
  const tab = panelOpen && w.document.querySelector('.cs-tab[aria-selected="true"]')?.dataset.tab;
  const dyno = !!w.CarDyno?.on, rollers = dyno || tab === 'dyno' || tab === 'perf';
  state.speed = rollers ? 0 : roll;
  rollersEl.hidden = !dyno || panelOpen;
  if (pad.at && performance.now() - pad.at > 500) padSilent(); // the phone went quiet (locked, out of range): let go
  setHD(w.CarHandling?.hd || HD0); // its Handling tab (as delivered while its page loads)
  setSteerIn(steerInput(steerIn, (keys.has('KeyA') - keys.has('KeyD')) || pad.s, dt));
  setPull(pull + ((dt > 0 ? (Math.abs(roll) - Math.min(Math.abs(lastRoll), handedBack)) / dt : 0) - pull) * (1 - Math.exp(-dt * 8)));
  setLastRoll(roll);
  const handbrake = (keys.has('Space') || pad.h) && !rollers && !panelOpen;
  const v = state.speed;
  state.hit = 0;
  // the handbrake locks the rear wheels: they skid, slowing the car at 0.4 of the road's grip, and hold it standing
  Object.assign(drift, { accel: pull, spin: carPage.spin, hb: handbrake, dsc: traction(w.document)[0], rear: rearShare(w.document) });
  const hbDecel = (driftMode ? 0.4 : 0.35) * roadGrip() * 9.81;
  if (handbrake) state.speed = Math.sign(state.speed) * Math.max(0, Math.abs(state.speed) - hbDecel * dt);
  const was = rig && { x: state.x, z: state.z, heading: state.heading, steer: state.steer, v: state.v, r: state.r };
  move(state, steerIn, dt);
  if (rig) rigStep(was);
  setHandedBack(state.speed !== v ? Math.abs(state.speed) : Infinity);
  if (state.hit && state.speed !== v) w.crashSpeed = handedBack * 3.6; // a hit: the car page carries on from here (km/h)
  else if (Math.abs(state.speed) < Math.abs(v)) w.speedLoss = (w.speedLoss || 0) + (Math.abs(v) - Math.abs(state.speed)) * 3.6; // what the handbrake took off, km/h (its drive kept)
  if (state.hit > 1) crash(state.hit); // (not the nudges of pushing against a wall or steering along one)
  if (HD.cda && !rollers) w.speedLoss = (w.speedLoss || 0) + 0.5 * 1.225 * HD.cda * state.speed ** 2 / CH.m * dt * 3.6; // a wing's drag, km/h

  // on the ground: height from the surface under the axles and the sides, and the tilt eased over ~0.1 s so the
  // corner where one 3 m road segment meets the next can't jolt it; the slope feeds the car page's physics
  const sh = Math.sin(state.heading), ch = Math.cos(state.heading);
  const hF = surfaceAt(state.x + sh * AXLE, state.z + ch * AXLE, state.y), hB = surfaceAt(state.x - sh * AXLE, state.z - ch * AXLE, state.y);
  const hL = surfaceAt(state.x + ch * TRACK2, state.z - sh * TRACK2, state.y), hR = surfaceAt(state.x - ch * TRACK2, state.z + sh * TRACK2, state.y);
  const settle = 1 - Math.exp(-dt * 10);
  tilt.pitch += (Math.atan2(hF - hB, 2 * AXLE) - tilt.pitch) * settle;
  tilt.roll += (Math.atan2(hL - hR, 2 * TRACK2) - tilt.roll) * settle;
  car.position.set(state.x, state.y = (hF + hB + hL + hR) / 4, state.z);
  car.rotation.set(-tilt.pitch, state.heading, tilt.roll, 'YXZ');
  if (rig) rigPose();
  frame.contentWindow.roadGrade = Math.sin(tilt.pitch); // + = uphill: slower on the climb, gathering speed downhill
  // wet or snowy: less traction and braking too (the dyno's rollers stay dry); the drift car's at the road's real
  // friction (its dry figures are ~1.4x a real road's)
  frame.contentWindow.surfaceGrip = rollers ? 1 : (driftMode && CAR.drift && roadMu < 1 ? 0.7 * roadMu : wet) * tyreWet() / wet; // (slicks in the rain...)
  if (dt > 0) suspension(dt);
  setWheelSpin(wheelSpin + roll * dt / (CAR.tyreR ?? WHEEL_R));
  for (const w of wheels) { // spun about its axle, then steered about the upright
    w.quaternion.setFromAxisAngle(w.userData.axle || X_AXIS, wheelSpin);
    if (w.position.z > 0) w.quaternion.premultiply(steerQ.setFromAxisAngle(Y_AXIS, state.steer));
  }
  steeringWheel.rotation.z = -state.steer * 15; // left (positive steer) turns it anticlockwise as the driver sees it
  if (signal.side && (signal.t += dt) >= 3 * FLASH) signal.side = 0;
  showSignal(signal.side && signal.t % FLASH < FLASH * 0.55 ? signal.side : 0);
  // the tail lamps glow softly with the headlights (about a quarter of the brake lamps, as a 5 W tail to a 21 W brake
  // filament), full red under braking; the high-mounted brake light only brakes
  const braking = carPage.braking > 2, lit = headlightsTick(dt);
  tailMat.emissive.setHex(braking ? 0xff1a1a : lit ? 0x8c1212 : 0x500000);
  hmbl.color.setHex(braking ? 0xff2a2a : 0x3a0606);
  for (const [mt, full] of modelTail) mt.emissiveIntensity = full * (braking ? CAR.tail.brake : lit ? Math.max(CAR.tail.idle, CAR.tail.brake / 4) : CAR.tail.idle);
  for (const g of modelTailGlow) g.opacity = braking ? 1 : lit ? 0.3 : 0;
  for (const m of modelReverse) m[m.isMeshBasicMaterial ? 'opacity' : 'emissiveIntensity'] = carPage.reverse && carPage.ignition ? m.userData.on : 0; // (the lamps, their glows)
  smoke(dt, carPage.smoke, carPage.oil);
  fumesTick(dt);
  flames(dt);
  tyres(dt, roll, (handbrake && Math.abs(roll) > 1) || drift.slide > 0.3, rollers); // (sliding marks too)
  const pump = atPump(), bay = !!inUgBay(), home = atHome() === 0 || bay; // (home's own garage or a basement bay: its tank)
  const fuel = carFuel(), here = pump ? fuelPlace() : undefined, stock = here && level(here, fuel); // (that place's tank of the car's own fuel)
  if (here && fueling) { const l = parseFloat(w.document.getElementById('fuel-pct')?.textContent); if (l > fuelShown) tankUse(here, fuel, Math.min(l - fuelShown, stock)); setFuelShown(l); } else setFuelShown(undefined); // what went in
  for (const t of Object.values(tanks)) tankSend(t); // (anything owed from a failed try)
  const haul = CAR.trailer ? tankerTick(dt) : undefined, drop = haulBay && haulBay.place !== 'depot' ? haulBay.place : undefined; // (a rig in a tanker bay: that place's tank of its load)
  showTank(drop ?? here ?? (homeGarage() ? 'home' : undefined), drop ? carried() : fuel);
  refuel(pump && !carPage.ignition && stock > 0);
  pumpEl.hidden = !pump && !haul;
  if (!pumpEl.hidden) pumpEl.textContent = haul ?? (stock === undefined ? `${placeName(here)}: reading its ${fuelName(fuel)}…` : !(stock > 0) ? `No ${fuelName(fuel)} left here: its tank is empty`
    : (fueling ? `Refuelling ${fuelName(fuel)} - start the engine (I) to stop` : `${inPit() ? 'In the pit box' : home ? 'In the garage' : 'At the pump'}: switch the engine off (I) to refuel`) + ` · ${fuelName(fuel)} ${Math.floor(stock).toLocaleString('en')} L left`);
  frame.contentWindow.throttleLimit = limits.throttle * (1 - 0.8 * drift.cut * drift.dsc); // (DSC's cut)
  frame.contentWindow.brakeLimit = limits.brake * (pad.b || 1); // the phone's brake slider: how far its held S opens
  const parked = inGarage(), pitted = inPit(), atShop = inShop() || !!pitted || home, html = frame.contentWindow.document.documentElement; // (toggle's force must be a boolean: undefined flips the class every frame)
  if (!parked) setGarageClosed(false);
  garageEl.hidden = !parked || garageClosed || panelOpen || Math.abs(state.speed) > 0.6;
  if (!inShop()) setShopClosed(false);
  shopEl.hidden = !inShop() || shopClosed || panelOpen || Math.abs(state.speed) > 0.6;
  if (!pitted) setPitClosed(false);
  pitEl.hidden = !pitted || pitClosed || panelOpen || Math.abs(state.speed) > 0.6;
  if (!home) setHomeClosed(false);
  homeEl.hidden = !home || (bay && carPage.ignition) || homeClosed || panelOpen || Math.abs(state.speed) > 0.6;
  homeSwap.hidden = !bay;
  const desk = atDesk();
  if (!desk) setDeskClosed(false);
  deskEl.hidden = !desk || carPage.ignition || deskClosed || panelOpen || Math.abs(state.speed) > 0.6;
  html?.classList.toggle('drive-pump', pump); // (no element while the car page is between documents)
  html?.classList.toggle('drive-shop', atShop);
  if (wasInShop && !atShop) frame.contentWindow.document.querySelector('.cs-tab[data-tab="service"][aria-selected="true"]')
    ?.parentNode.querySelector('.cs-tab:not([hidden]):not([data-tab="service"])')?.click(); // drove off on the servicing tab (to its first: the dyno, or a stock car's diagnostics)
  setWasInShop(atShop);

  const rush = speedFeel(dt, w), under = inBasement(state.x, state.z, state.y);
  if (inCar) { // from the driver's seat, looking where the car points (so up and down hills too); swipes turn the head
    camera.position.set(EYE.x, EYE.y + camSet.headY, EYE.z + camSet.headZ).applyMatrix4(body.matrixWorld); // (Settings: the head moved)
    body.getWorldQuaternion(eyeQ);
    camera.up.set(0, 1, 0).applyQuaternion(eyeQ);
    const p = orbitPitch - PITCH - 0.1;
    const look = new THREE.Vector3(Math.sin(orbitYaw) * Math.cos(p), Math.sin(p), Math.cos(orbitYaw) * Math.cos(p)).applyQuaternion(eyeQ);
    camera.lookAt(camera.position.clone().add(look));
  } else {
    // ease the angles, not the position, so swinging round circles the car instead of cutting through it
    const k = 1 - Math.exp(-dt * 4), yawTarget = state.heading + orbitYaw + drift.beta * 0.7; // (in a slide, round towards where it's going)
    setCamYaw(camYaw + Math.atan2(Math.sin(yawTarget - camYaw), Math.cos(yawTarget - camYaw)) * k); // shortest way round
    setCamPitch(camPitch + (orbitPitch - camPitch) * k);
    const dist = CAM_DIST * (1 + 0.12 * camLag - 0.1 * rush); // hangs back as the car pulls away, closes in on the brakes and at speed
    const flat = Math.cos(camPitch) * dist, cx = state.x - Math.sin(camYaw) * flat, cz = state.z - Math.cos(camYaw) * flat;
    camera.up.set(0, 1, 0);
    const over = inCarPark(state.x, state.z) && onRoad(cx, cz, car.position.y + CP.h); // the deck or ramp over the car
    const roofed = kTunnelAt(state.x, state.z, car.position.y); // (in the tunnel: under its roof, not over the hill)
    camera.position.set(cx, Math.min(Math.max(car.position.y + RIG_CAM[1] + Math.sin(camPitch) * dist * (1 - 0.18 * rush), roofed ?? (under ? -Infinity : terrainAt(cx, cz) + 0.5)), over?.on ? over.y - 0.6 : roofed !== undefined ? roofed + 6.8 : Infinity), cz); // never under a hillside, or up through a deck - and lower at speed
    if (under) { // in the basement: drawn in to just short of the first wall, slab or ramp between it and the car
      const from = new THREE.Vector3(state.x, car.position.y + RIG_CAM[1], state.z), to = camera.position.clone().sub(from), d = to.length();
      const hit = new THREE.Raycaster(from, to.divideScalar(d), 0, d).intersectObjects(ugShell)[0];
      if (hit) camera.position.copy(from).addScaledVector(to, Math.max(0.3, hit.distance - 0.3));
    }
    camera.lookAt(state.x, car.position.y + RIG_CAM[1], state.z);
    camera.rotateX(-Math.atan((hudAnchor.position.y + clusterH * 0.00081 / 2) / -hudAnchor.position.z + CHASE_GAP)); // tipped down over a taller panel
  }
  if (shake > 0.01) { // a jolt through the car: the engine letting go
    const a = shake * (inCar ? 0.012 : 0.06);
    camera.position.x += jit() * a; camera.position.y += jit() * a; camera.position.z += jit() * a;
    camera.rotateZ(jit() * shake * 0.03);
    camera.rotateX(jit() * shake * 0.02);
    setShake(shake * Math.exp(-dt * 5));
  }
  // the cluster (and its hole) follows the dash from the seat, or the camera as a bottom panel; the car menu sits
  // where the CSS3D camera's perspective is exactly 1:1, so it's as sharp as a flat page
  panelCam.projectionMatrix.copy(camera.projectionMatrix);
  panelAnchor.position.z = -camera.projectionMatrix.elements[5] * innerHeight / 2;
  panelCam.position.z = -panelAnchor.position.z;
  panelAnchor.scale.setScalar(panelFit);
  const anchor = panelOpen ? panelAnchor : inCar ? dashAnchor : hudAnchor;
  anchor.updateWorldMatrix(true, false);
  anchor.matrixWorld.decompose(hole.position, hole.quaternion, hole.scale);
  if (panelOpen) cssPose.copy(anchor.matrixWorld); // (the menu's camera already stands in its own space)
  else {
    camera.updateMatrixWorld();
    cssPose.multiplyMatrices(camera.matrixWorldInverse, anchor.matrixWorld).premultiply(cssScaling);
  }
  cssPose.decompose(cluster.position, cluster.quaternion, cluster.scale);
  cssCam.projectionMatrix.copy(camera.projectionMatrix);

  skyTick(dt);
  kDim += ((kTunnelAt(state.x, state.z, state.y) !== undefined || under ? 1 : 0) - kDim) * (1 - Math.exp(-dt * 2.5)); // in the tunnel or the basement: the daylight left outside
  setUgLit(ugLit + ((under ? 1 : 0) - ugLit) * (1 - Math.exp(-dt * 2.5))); // (and down there its tubes light the car by day too)
  if (kDim > 0.001) { sun.intensity *= 1 - 0.9 * kDim; hemi.intensity *= 1 - 0.55 * kDim; scene.environmentIntensity *= 1 - 0.6 * kDim; }
  glintTick();
  trafficTick(dt);
  ugTick();
  lapTimer(dt);
  dragTimer(dt);
  if (STREAM) streamTick(); // (the runs' tiles too)
  else {
    karakTick();
    johorTick();
    for (const g of FAR_SQUARES) g.visible = g.userData.box.distanceToPoint(camera.position) < 4000 * gfx.view;
  }
  drawMap(dt);
  if (!ovEl.hidden) drawOverview();
  drawTele(frame.contentWindow, dt);
  // the car menu all but covers the view (its page is .86 dark): the road behind it is drawn 10 times a second, not
  // every frame - the GPU's biggest job, for a view hardly seen. The car still drives (all of the above runs), and a
  // parked car's warm-up draw (ugWarmed) still goes out in its frame
  if (!panelOpen || ugWarmed || ts - worldAt >= 100) worldAt = ts, drawWorld();
  cssRenderer.render(cssScene, panelOpen ? panelCam : cssCam);
  if (!settingsEl.hidden && setTab === 'pad' && t0 - padShown > 250) padShown = t0, drawPadStatus();
  if (gfx.meter) { // the FPS meter, every half second: frames, the time between them, this page's own work in one
    meter.n++; meter.t += raw; meter.cpu += performance.now() - t0;
    if (meter.t >= 0.5) fpsEl.textContent = `${Math.round(meter.n / meter.t)} fps · ${(meter.t / meter.n * 1000).toFixed(1)} ms · cpu ${(meter.cpu / meter.n).toFixed(1)} ms`, meter.n = meter.t = meter.cpu = 0;
  }
});
