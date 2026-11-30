// car/lights.js - the headlights (SpotLights at the lamps, dipped or high beam), their level per car, high-beam flashing, pop-up lamps (headlightsTick). Uses: car/body, config, carpage/frame, car/model, three.
import '../world/terrain.js'; // (after its top-level await, as when drive.html was one script)
import * as THREE from 'three';
import { CAR } from '../config.js';
import { car } from './body.js';
import { setPopK, popK, popup, modelHeadGlow, modelHead } from './model.js';
import { frame, carPage } from '../carpage/frame.js';
// the headlights: dipped or high beam as the car's own Lights / High switch is set (L, H), with the ignition on, at the
// brightness set beside that switch in the car menu (each car its own; this browser remembers it)
export const headlights = [1, -1].map(s => { // one beam from each lamp (s: its side, + left)
  const l = new THREE.SpotLight(0xfff1dc, 0, 150, 0.35, 0.5, 0); // no decay: the road's grazing angle already dims it with distance
  l.position.set(s * 0.7, 0.75, 2.3); // (at the model's lamps once it's loaded)
  car.add(l, l.target);
  return l;
});
export const BEAMS = { low: { power: 50, angle: 0.21, reach: 150, aim: [0, 30] }, high: { power: 100, angle: 0.3, reach: 320, aim: [0.6, 100] } }; // each lamp's; aim: the height and distance ahead it points at
export const beam = { level: 100 }; // %, 20-200
try { beam.level = Math.min(200, Math.max(20, +JSON.parse(localStorage.getItem('drive-beam'))?.[CAR.page] || 100)); } catch {}
export function setBeam(level) {
  beam.level = level;
  try { localStorage.setItem('drive-beam', JSON.stringify({ ...JSON.parse(localStorage.getItem('drive-beam')), [CAR.page]: level })); } catch {}
}
export let flashing = false; // your high beam on (the traffic ahead moves over for it)
export function headlightsTick(dt = 0) {
  const doc = frame.contentWindow.document, on = carPage.ignition && !!doc?.getElementById('lights-btn')?.classList.contains('active');
  // pop-up headlamps rise with the lights (~0.8 s, as their motors take) and fold away with them or the key
  setPopK(Math.min(1, Math.max(0, popK + (on ? dt : -dt) / 0.8)));
  if (CAR.popups) popup.rotation.x = -THREE.MathUtils.degToRad(CAR.popups.angle) * THREE.MathUtils.smoothstep(popK, 0, 1);
  const b = on && doc.getElementById('highbeam-btn')?.classList.contains('active') ? BEAMS.high : BEAMS.low;
  flashing = b === BEAMS.high;
  for (const l of headlights) {
    l.intensity = on ? b.power * beam.level / 100 : 0;
    l.angle = b.angle;
    l.distance = b.reach;
    l.target.position.set(l.position.x, ...b.aim); // straight ahead
  }
  const glow = on ? (b === BEAMS.high ? 1 : 0.75) * beam.level / 100 : 0;
  for (const g of modelHeadGlow) g.opacity = Math.min(1, glow);
  for (const [m, off, k] of modelHead) { // the lamps themselves lit warm white, or back to their own glow
    if (on) m.emissive.setHex(0xfff2dc); else m.emissive.copy(off);
    m.emissiveIntensity = on ? 3 * glow : k;
  }
  return on;
}
