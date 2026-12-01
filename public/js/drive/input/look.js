// input/look.js - keys held (keys), the chase camera's pitch and distance, looking round (two-finger swipe, the pad's touchpad), setCam. Uses: settings, config.
import '../world/country.js'; // (after the country's world, as when drive.html was one script)
import { CAR } from '../config.js';
import { camSet, keep } from '../settings.js';
export const keys = new Set();
// camera orbit: two-finger trackpad swipe arrives as wheel events (and the phone pad's touchpad as the same deltas);
// W, or the pad's Reset view, swings it back behind the car
// the chase camera's resting pitch and distance (Settings, Camera: 8.4 m behind, 3.5 m up)
export const pitchOf = () => Math.asin(Math.min(0.98, Math.max(0.05, (camSet.height - 1) / camSet.dist)));
export const RIG_CAM = CAR.trailer?.cam ?? [1, 1]; // (a rig: further back, looking at its cab)
export let PITCH = pitchOf(), CAM_DIST = camSet.dist * RIG_CAM[0];
// and the car framed as high above the cluster panel as the M3 sits over its own (the shortest cluster), whatever this
// car's cluster height: its middle this far (tan of the angle) above the panel's top
export const CHASE_GAP = 0.3;
export let orbitYaw = 0, orbitPitch = PITCH; export const setOrbitYaw = v => (orbitYaw = v), setOrbitPitch = v => (orbitPitch = v);
export function lookBy(dx, dy) {
  orbitYaw += dx * 0.005;
  orbitPitch = Math.min(1.4, Math.max(0.05, orbitPitch - dy * 0.005));
}
export const resetLook = () => { orbitYaw = 0; orbitPitch = PITCH; };
addEventListener('wheel', e => {
  // over an open menu: its body scrolls (overscroll-behavior: contain keeps it there at the ends), the rest of it stays put
  if (e.target.closest?.('.menu')) { if (!e.target.closest('.menu-body')) e.preventDefault(); return; }
  e.preventDefault(); // stop the swipe from scrolling or navigating back
  if (!e.ctrlKey) lookBy(e.deltaX, e.deltaY); // (ctrl: a pinch, not a swipe)
}, { passive: false });
export function setCam(k, v) {
  camSet[k] = v;
  keep();
  const was = PITCH;
  PITCH = pitchOf(); CAM_DIST = camSet.dist * RIG_CAM[0];
  orbitPitch += PITCH - was; // (a look round kept)
}
