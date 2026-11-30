// carpage/switches.js - the car page's switches the pad and the loop reach: traction control, the drive's rear share, the sound mixer's rows, tune maps, the beam level. Uses: carpage/frame, physics/tyres, car/lights.
import '../world/terrain.js'; // (after its top-level await, as when drive.html was one script)
import { CHASSIS } from '../physics/tyres.js';
import { frame } from './frame.js';
import { setBeam, beam } from '../car/lights.js';
// the car page's stability control, whichever switch it has (a TC / DSC / PSM button, or the E90's and X1's DSC
// segment): [1 on, 0.5 DTC / MDM / PSM Sport, 0 off; its name, for the phone pad]
export function traction(doc) {
  const seg = doc?.querySelector('#dsc-seg .active'), btn = doc?.querySelector('#tc-btn, #dsc-btn, #psm-btn');
  if (!seg && !btn) return [1, ''];
  const text = seg ? { on: 'DSC', dtc: 'DTC', off: 'DSC OFF' }[seg.dataset.val].replace('DSC', seg.parentElement.dataset.sys || 'DSC') : btn.textContent.trim().replace(/\s+/g, ' '); // (data-sys: the NSX's TCS)
  if (/off/i.test(text)) return [0, text];
  if (btn?.querySelector('.leds i.on')) return [0, text + ' OFF']; // (the E60's shows it on its LED)
  return [/dtc|mdm|sport/i.test(text) ? 0.5 : 1, text];
}
export function cycleTraction() { // the phone's traction button: the car page's own switch, one step on
  const doc = frame.contentDocument, seg = [...doc?.querySelectorAll('#dsc-seg button') ?? []];
  if (seg.length) seg[(seg.findIndex(b => b.classList.contains('active')) + 1) % seg.length].click();
  else doc?.querySelector('#tc-btn, #dsc-btn, #psm-btn')?.click();
}
// the rear's share of the drive now: the car's own split, or its xDrive switch's (4WD Sport / Sport more to the rear,
// 2WD all of it, the X1's Traction 50:50) - the M5 and M3 show theirs on the cluster
export function rearShare(doc) {
  const ind = doc?.getElementById('xdrive-ind'), mode = doc?.querySelector('#xdrive-seg .active')?.dataset.val
    ?? (ind && ind.style.display !== 'none' ? (/2WD/.test(doc.getElementById('mode-sm')?.textContent) ? '2wd' : '4wdsport') : '');
  return { '2wd': 1, '4wdsport': Math.min(1, CHASSIS.rear + 0.15), sport: Math.min(1, CHASSIS.rear + 0.15), traction: 0.5 }[mode] ?? CHASSIS.rear;
}
// the car page's sound mixer (car-mixer.js: a row per layer, once its engine has first started) - [id, name, %] - and
// a pad slider setting one (the page's own slider moved, so it saves as it does there)
export const mixRows = doc => [...doc?.querySelectorAll('.emix-row') ?? []].map(r => [r.dataset.id, r.querySelector('label')?.firstChild?.textContent.trim(), +r.querySelector('input').value]);
export function setMix(id, pct) {
  const w = frame.contentWindow, el = w.document.getElementById('emix-r-' + id);
  if (!el || !Number.isFinite(+pct)) return;
  el.value = Math.min(100, Math.max(0, Math.round(+pct)));
  el.dispatchEvent(new w.Event('input'));
}
// the car's two map slots by the stage on them ("Stock", "Stage 1"), and the one it's on - for the pad's map buttons
// (null on a car with no tune: the E60)
export const tuneMaps = () => [1, 2].map(n => { try { return frame.contentWindow.CarTune.label(n).split(' · ')[0]; } catch { return null; } });
export const tuneSlot = () => { try { return frame.contentWindow.CarTune.slot(); } catch { return 0; } };
export function nudgeBeam(by) { // the phone's Beam - / +: 10% a tap, mirrored on the car menu's slider
  setBeam(Math.min(200, Math.max(20, beam.level + Math.sign(by) * 10)));
  const el = frame.contentDocument?.querySelector('.beam-level input');
  if (el) el.value = beam.level, el.nextElementSibling.textContent = `${beam.level}%`;
}
