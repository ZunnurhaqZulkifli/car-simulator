// camera.js - the view: in-car or chase (setView), the windows tinted from inside, the sense of speed (FOV, lag), the wind's sound. Uses: car/body, render, settings, render/css3d, car/model, state, audio, ui/panel, config, three.
import './world/terrain.js'; // (after its top-level await, as when drive.html was one script)
import * as THREE from 'three';
import { CAR } from './config.js';
import { camSet, vol } from './settings.js';
import { camera } from './render.js';
import { state } from './state.js';
import { windowGlass, bodyMesh, trims, hood } from './car/body.js';
import { usingModel } from './car/model.js';
import { actx } from './audio.js';
import { hudAnchor } from './render/css3d.js';
import { panelOpen } from './ui/panel.js';
export const tintGlass = () => { windowGlass.visible = !inCar; };
export let inCar = false;
export function setView(seat) {
  inCar = seat;
  tintGlass();
  camera.fov = fovNow = inCar ? camSet.fovIn : camSet.fovOut;
  camera.updateProjectionMatrix();
  hudAnchor.position.z = -FOV_T0 / Math.tan(fovNow * Math.PI / 360);
  if (usingModel) return; // the model's own cabin is the in-car view
  for (const m of [bodyMesh, ...trims]) m.visible = !inCar;
  hood.visible = inCar;
}

// The sense of speed: the view widens with speed (the Settings' field of view, ~17° more behind the car at 300 km/h,
// ~10° from the seat) and a little under hard acceleration, the chase camera hangs back as the car pulls away and drops
// lower at speed, and the wind roars up (windTick: quieter and duller from the cabin, silent with the car muted) - no
// streaks or shake, the road's short dashes and the roadside sell the speed. The chase cluster panel keeps its size on screen
export let fovNow = camSet.fovOut, camLag = 0, wind = null;
export const FOV_T0 = Math.tan(65 * Math.PI / 360);
export function speedFeel(dt, w) {
  const kmh = Math.abs(state.speed) * 3.6, rush = THREE.MathUtils.smoothstep(kmh, 40, 300);
  camLag += (THREE.MathUtils.clamp(pull / 9.81, -1, 1) - camLag) * (1 - Math.exp(-dt * 2.5));
  const fov = (inCar ? camSet.fovIn + 10 * rush : camSet.fovOut + 17 * rush) + Math.max(-1, camLag) * (inCar ? 2 : 4);
  fovNow += (fov - fovNow) * (1 - Math.exp(-dt * 3));
  if (Math.abs(camera.fov - fovNow) > 0.01) {
    camera.fov = fovNow;
    camera.updateProjectionMatrix();
    hudAnchor.position.z = -FOV_T0 / Math.tan(fovNow * Math.PI / 360);
  }
  if (actx?.state === 'running') windTick(kmh, !w.document?.querySelector('.mute-fab.muted') && !panelOpen);
  return rush;
}
// the wind, from one looped noise: a broadband roar (a wide band-pass sweeping up with speed), buffeting (a rumble
// under ~150 Hz that gusts) and a faint whistle off the A-pillars past ~120 km/h, all through one low-pass - the
// cabin's from the seat. Its level grows with v² (12 dB a doubling; a real car's is steeper, squeezed here so the engine
// still comes through): a hush at 50 km/h, about as loud as a cruising engine (its page plays that) at 100, a few dB
// quieter and duller from the seat, a roar at 200+
export function windTick(kmh, on) {
  const t = actx.currentTime, v = kmh / 100, set = (p, x) => p.setTargetAtTime(x, t, 0.25);
  if (!wind) {
    const n = actx.sampleRate * 3, buf = actx.createBuffer(1, n, actx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = Object.assign(actx.createBufferSource(), { buffer: buf, loop: true }), out = actx.createBiquadFilter(), lfo = actx.createGain();
    out.Q.value = 0.7;
    out.connect(actx.destination);
    const layer = (type, hz, q, wobble) => { // a filtered share of the noise, its level gusting by wobble
      const f = Object.assign(actx.createBiquadFilter(), { type }), g = actx.createGain(), depth = actx.createGain();
      f.frequency.value = hz; f.Q.value = q; g.gain.value = depth.gain.value = 0;
      src.connect(f).connect(g).connect(out);
      lfo.connect(depth).connect(g.gain);
      return { f, g, depth, wobble };
    };
    lfo.gain.value = 0.5; // two slow sines, 0.37 and 1.13 Hz: the gusts (-1 to 1)
    for (const hz of [0.37, 1.13]) { const o = actx.createOscillator(); o.frequency.value = hz; o.connect(lfo); o.start(); }
    wind = { out, roar: layer('bandpass', 400, 0.45, 0.15), rumble: layer('lowpass', 120, 0.7, 0.6), whistle: layer('bandpass', 2200, 16, 0.7) };
    src.start();
  }
  const a = on ? 0.0127 * vol.wind * 10 ** ((CAR.wind ?? 0) / 20) * Math.min(v, 3.2) ** 2 * (inCar ? 0.85 : 1) : 0, level = (l, x) => { set(l.g.gain, x); set(l.depth.gain, x * l.wobble); };
  level(wind.roar, a);
  level(wind.rumble, a * 1.6);
  level(wind.whistle, a * 0.05 * THREE.MathUtils.smoothstep(v, 1.2, 2.2));
  set(wind.roar.f.frequency, 300 + 500 * Math.min(v, 3));
  set(wind.rumble.f.frequency, 90 + 25 * Math.min(v, 3));
  set(wind.whistle.f.frequency, 1900 + 250 * Math.min(v, 3));
  set(wind.out.frequency, inCar ? 2800 : 9000);
}
// how hard the car page is pulling (m/s², eased) - from where this page last left its speed, so what the handbrake or a hit
// scrubbed off doesn't count as braking
export let pull = 0, lastRoll = 0, handedBack = Infinity; export const setPull = v => (pull = v), setLastRoll = v => (lastRoll = v), setHandedBack = v => (handedBack = v);
