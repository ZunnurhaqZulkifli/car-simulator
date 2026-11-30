// carpage/bridge.js - the car page wired in: once it loads, its keys, hooks (backfire, engine blow), lamps and pad hints; its src set (test drives too), the credit line, resize. Uses: carpage/frame, car/lights, fx/smoke, audio, physics/tyres, ui/panel, render/css3d, config, input/keyboard, input/look, input/pad-link, input/pad, cars, render, three.
import * as THREE from 'three';
import { CARS } from '../cars/index.js';
import { CAR, TEST_DRIVE } from '../config.js';
import { drift, roadMu } from '../physics/tyres.js';
import { camera, renderer } from '../render.js';
import { keys } from '../input/look.js';
import { audioOn, arrows } from '../audio.js';
import { frame, carPage } from './frame.js';
import { setPadHints, padHints, setPadModes } from '../input/pad-link.js';
import { hole, hudAnchor, cssRenderer } from '../render/css3d.js';
import { setClusterH, clusterH, panelOpen, setPanel } from '../ui/panel.js';
import { backfire, engineBlow } from '../fx/smoke.js';
import { beam, setBeam } from '../car/lights.js';
import { padSend } from '../input/pad.js';
import { own, onKey, typing } from '../input/keyboard.js';
frame.addEventListener('load', () => {
  const w = frame.contentWindow;
  // in the dash only the cluster shows, whatever layout the car was saved with (and any save-failed alert);
  // as the car menu (html.drive-panel) the whole page shows as laid out, over a dimmed view of the road. The
  // servicing tab and engine repair show only at the mechanic, the refuel button only at the pump
  w.document.head.insertAdjacentHTML('beforeend', `<style>
    html, body { background: transparent !important; }
    html:not(.drive-panel), html:not(.drive-panel) body { overflow: hidden !important; }
    html:not(.drive-panel) body > :not(.page-layout):not([role=alert]), html:not(.drive-panel) .page-layout > :not(.rig),
    html:not(.drive-panel) .rig > :not(.cluster), html:not(.drive-panel) .cs-grip { display: none !important; }
    html:not(.drive-panel) .cluster.cluster.cluster { position: fixed !important; /* outranks car-layout's .cl-canvas .cl-area:not(.cs-in-tab) */ left: 0 !important; right: 0 !important; top: auto !important; bottom: 0 !important;
      width: auto !important; max-width: none !important; height: auto !important; margin: 0 !important; transform: none !important; }
    html.drive-panel body { background: rgba(9, 10, 12, .86) !important; min-height: 100vh; }
    html:not(.drive-shop) .cs-tab[data-tab="service"], html:not(.drive-shop) #repair-btn { display: none !important; }
    html:not(.drive-pump) #refuel-btn { visibility: hidden !important; }
    .beam-level { display: inline-flex; align-items: center; gap: 6px; font: 12px system-ui, sans-serif; color: #aab0b8; white-space: nowrap; }
    .beam-level input { width: 90px; } .beam-level b { min-width: 3.2em; color: #e9edf2; }
  </style>`);
  // the headlights' brightness, beside the car's own Lights / High switch
  w.document.getElementById('highbeam-btn')?.insertAdjacentHTML('afterend', `<label class="beam-level" title="Headlight brightness">Beam <input type="range" min="20" max="200" step="10" value="${beam.level}"><b>${beam.level}%</b></label>`);
  const beamIn = w.document.querySelector('.beam-level input');
  beamIn?.addEventListener('input', () => { setBeam(+beamIn.value); beamIn.nextElementSibling.textContent = `${beam.level}%`; });
  beamIn?.addEventListener('change', () => beamIn.blur()); // so the arrow keys go back to the signals and the throttle limit
  const tick = w.CarDyno.tick;
  w.CarDyno.pop = backfire;
  // the engine: its smoke (CarTune.ch: black, blue-grey oil smoke), and whether it's blown - a page without a tuned
  // engine has none. A blow-up while driving shows (engineBlow), an engine already blown at load only smokes
  const ch = () => w.CarTune?.ch;
  carPage.petrol = w.CarTune?.fuel !== 'diesel';
  carPage.blown = !!ch()?.blown;
  w.document.addEventListener('engineblow', engineBlow);
  w.addEventListener('pointerdown', audioOn);
  w.CarDyno.tick = i => { carPage.speed = i.speed; carPage.reverse = /^R/.test(i.gearLabel); carPage.smoke = ch()?.smoke; carPage.oil = ch()?.oilSmoke; carPage.blown = !!ch()?.blown; carPage.gear = i.gearLabel; carPage.rpm = i.rpm; carPage.tc = !!i.tc; carPage.spin = i.spin || 0; tick(i);
    carPage.throttle = i.ignition ? i.throttle : 0; carPage.coolant = i.coolant; carPage.boost = i.boost;
    carPage.chassis = i.chassis ?? -1; carPage.dampers = w.CarService.parts.find(p => p.key === 'dampers')?.value || 0; };
  const serviceTick = w.CarService.tick; // the brake pedal (0-100) only reaches CarService
  w.CarService.tick = i => { carPage.braking = i.braking; carPage.ignition = i.ignition; return serviceTick.call(w.CarService, drift.on || drift.slide ? { ...i, slip: Math.max(i.slip || 0, drift.slide * roadMu * 1.5) } : i); };
  // the frame and its hole sized to this car's cluster (the CSS3D panel keeps its width), the chase panel kept on screen
  setClusterH(Math.ceil(w.document.querySelector('.cluster').getBoundingClientRect().height));
  frame.style.height = clusterH + 'px';
  hole.geometry.dispose();
  hole.geometry = new THREE.PlaneGeometry(1100, clusterH);
  hudAnchor.position.y = -0.637 + clusterH * 0.00081 / 2 + 0.008;
  // green turn arrows on the cluster, in its own warning-light style: at the two ends of a row of lights (the M cars),
  // or placed over a cluster that lays its lights out freely (the X1) - unless its page has its own ([data-turn])
  if (!w.document.querySelector('[data-turn="1"]')) {
    const wls = w.document.querySelector('.warning-lights'), row = w.getComputedStyle(wls).display.includes('flex');
    const [al, ar, at] = CAR.arrows || [38.5, 61.5, 11];
    for (const [s, x, d] of [[1, al, 'M2 12l9-8v5h11v6H11v5z'], [-1, ar, 'M22 12l-9-8v5H2v6h11v5z']]) wls.insertAdjacentHTML(s === 1 && row ? 'afterbegin' : 'beforeend',
      `<div class="wl" data-turn="${s}"${row ? '' : ` style="left:${x}%;top:${at}%"`}><svg viewBox="0 0 24 24"><path fill="currentColor" d="${d}"/></svg></div>`);
  }
  for (const s of [1, -1]) arrows[s] = w.document.querySelector(`[data-turn="${s}"]`);
  // keys typed while the car page has focus; the ones this page passes on (untrusted) were already handled here.
  // This page's own keys are caught first (capture) and stopped before the car page's handlers
  for (const type of ['keydown', 'keyup']) {
    w.addEventListener(type, e => { if (e.isTrusted && own(e)) { onKey(e); if (e.code === 'Space') e.preventDefault(); e.stopImmediatePropagation(); } }, true);
    w.addEventListener(type, e => e.isTrusted && !own(e) && !typing(e) && onKey(e));
  }
  w.addEventListener('blur', () => keys.clear());
  // the phone pad's buttons: this car's own key hints ("<kbd>G</kbd>Drivelogic"), key -> label
  setPadHints({});
  for (const span of w.document.querySelectorAll('.keys span')) {
    const label = span.cloneNode(true);
    label.querySelectorAll('kbd').forEach(k => k.remove());
    for (const k of span.querySelectorAll('kbd')) padHints[k.textContent.trim().toLowerCase()] ??= label.textContent.replace(/^\W+/, '').trim();
  }
  // and its Driving Experience Control (Comfort / Sport / Eco Pro), which has no key: only buttons on its page
  setPadModes([...w.document.querySelectorAll('.mode-btn')].map(b => [b.dataset.mode, b.textContent.trim()]));
  // and the cluster's set-up pop-up (the M cars: Drivelogic, engine, M1...), mirrored on the phone
  const popItems = w.document.getElementById('pop-items');
  if (popItems) new MutationObserver(() => {
    const items = [...popItems.querySelectorAll('text')], sel = items.find(t => t.classList.contains('sel'));
    padSend({ toast: { title: w.document.getElementById('pop-title').textContent, text: (sel ? [sel] : items).map(t => t.textContent).join(', ') } });
  }).observe(popItems, { childList: true });
  w.focus(); // its keys then work natively, and a key press there can start its engine sound
});
// set after the load hook is in, so a fast load can't slip past it. The car page saves the car as it does on its own
// - odometer, fuel, wear, tune - and, as the latest page to open it, makes older tabs of it stop saving
if (location.protocol === 'file:') document.getElementById('hud').textContent = 'Open this through the app (http://sim-app.test/drive.html) - the car runs from there.';
else frame.src = `/car/${CAR.page}/raw${TEST_DRIVE ? '?test_drive=1' : ''}`;
export const credit = ([title, page, licence = 'by-nc-sa', author = 'Ddiaz Design', authorPage = 'https://sketchfab.com/ddiaz-design']) => `<a href="${page}" target="_blank">${title}</a>
  by <a href="${authorPage}" target="_blank">${author}</a>, <a href="http://creativecommons.org/licenses/${licence}/4.0/" target="_blank">CC ${licence.toUpperCase()} 4.0</a>`;
document.getElementById('credit').innerHTML = `${CAR.name.replace('BMW ', '')} model: ${credit(CAR.credit)}${CAR.steering.from ? ` · steering wheel: ${credit(CARS[CAR.steering.from].credit)}` : ''}${CAR.wheelsCredit ? ` · wheels: ${credit(CAR.wheelsCredit)}` : ''}
  · Nordschleife, KL–Karak, Genting, LPT &amp; Kuantan: <a href="https://www.openstreetmap.org/copyright" target="_blank">© OpenStreetMap contributors</a>, land: <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank">AWS Terrain Tiles</a> (SRTM)
  <br>Traffic: ${[['2008 Audi RS4', 'https://sketchfab.com/3d-models/2008-audi-rs4-14024864a643497497e11163151a0eb2'], ['2013 Audi RS4 Avant', 'https://sketchfab.com/3d-models/2013-audi-rs4-avant-09c0c62808364c1e9381b2363dc76916'],
    ['2018 Audi RS3 Sportback', 'https://sketchfab.com/3d-models/2018-audi-rs3-sportback-20fdc17a5b2f4afab096337b5822c170'], ['2024 Volkswagen Polo 170 TSI', 'https://sketchfab.com/3d-models/2024-volkswagen-polo-170-tsi-ec0f4dfd1ca84a859725e4002e9cf120']]
    .map(([t, u]) => `<a href="${u}" target="_blank">${t}</a>`).join(', ')} by <a href="https://sketchfab.com/ddiaz-design" target="_blank">Ddiaz Design</a>, <a href="http://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank">CC BY-NC-SA 4.0</a>
  · ${credit(["Cliff's Mercedes V8 Biturbo", 'https://sketchfab.com/3d-models/cliffs-mercedes-v8-biturbo-f8c2e4a26fad4b139aa7b69d44b9b8b1', 'by', 'Libau Media', 'https://sketchfab.com/robinmikart'])}
  · <a href="https://sketchfab.com/3d-models/2017-volkswagen-polo-sedan-290a03e4dbfc4e5ea351efa4f89b38b7" target="_blank">2017 Volkswagen Polo Sedan</a> by <a href="https://sketchfab.com/koelkastasbers" target="_blank">KOElkastasbers</a>`;
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  cssRenderer.setSize(innerWidth, innerHeight);
  if (panelOpen) setPanel(true);
});
