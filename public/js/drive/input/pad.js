// input/pad.js - the phone pad: its input, link, log, what it is sent. Uses: carpage/frame, input/pad-link, input/look, ui/settings, ui/notice, state, carpage/switches, car/lights, ui/panel, physics/tyres, config, weather/sky, audio, ui/map, teleport.
import { CAR } from '../config.js';
import { driftMode, setDriftMode } from '../physics/tyres.js';
import { state } from '../state.js';
import { lookBy, resetLook } from './look.js';
import { audioOn } from '../audio.js';
import { frame, limits, carPage } from '../carpage/frame.js';
import { notice } from '../ui/notice.js';
import { pad, padWs, padKey, padCleared, padSeen, padLog, padLink, padHints, padModes, setPadWs } from './pad-link.js';
import { panelOpen } from '../ui/panel.js';
import { mapOverview, TELEPORTS, teleportEl } from '../ui/map.js';
import { teleport } from '../teleport.js';
import { beam } from '../car/lights.js';
import { traction, tuneSlot, tuneMaps, mixRows, cycleTraction, nudgeBeam, setMix } from '../carpage/switches.js';
import { wxMenu, pickWeather } from '../weather/sky.js';
import { settingsEl, setTab, drawSettings } from '../ui/settings.js';
export let padTicks = 0;
export function padInput(m) {
  const w = frame.contentWindow, clamp = (v, lo) => Math.min(1, Math.max(lo, +v || 0));
  const s = clamp(m.s, -1), t = clamp(m.t, 0), b = clamp(m.b, 0), accel = w.document.getElementById('throttle');
  if (t !== pad.t && accel) { // only on a change, so W still works while the phone sits idle
    accel.value = t * limits.throttle * 100;
    accel.dispatchEvent(new w.Event('input'));
  }
  if (!b !== !pad.b) w.dispatchEvent(new w.KeyboardEvent(b ? 'keydown' : 'keyup', { key: 's', code: 'KeyS' }));
  Object.assign(pad, { s, t, b, h: !!m.h, at: performance.now() });
  if (m.lx || m.ly) lookBy(Math.max(-500, Math.min(500, +m.lx || 0)), Math.max(-500, Math.min(500, +m.ly || 0))); // its touchpad
}
// a tap of one of the car's keys, straight into the car page - so its C (chassis) and O (M Sound) get past this page's
// own C and O - or into this page for its own keys (signals, view)
export function padTap({ key, code, shiftKey }, toDrive) {
  const w = toDrive ? window : frame.contentWindow, init = { key: String(key), code: String(code), shiftKey: !!shiftKey };
  for (const type of ['keydown', 'keyup']) w.dispatchEvent(new w.KeyboardEvent(type, init));
}
export const padSend = m => padWs?.readyState === WebSocket.OPEN && padWs.send(JSON.stringify(m));
export function padLogAdd(src, list) {
  let n = 0;
  for (const x of list) {
    if (!x || typeof x !== 'object' || typeof x.ev !== 'string') continue;
    const e = { ...x, t: Math.round(+x.t) || Date.now(), src }, key = padKey(e);
    if (e.t < padCleared || padSeen.has(key)) continue;
    padSeen.add(key);
    padLog.push(e);
    n++;
  }
  if (!n) return;
  padLog.sort((a, b) => a.t - b.t).splice(0, padLog.length - 1000);
  try { localStorage.setItem('drive.padLog', JSON.stringify(padLog)); } catch {}
  if (!settingsEl.hidden && setTab === 'pad') drawSettings();
}
export const padEv = (ev, d) => padLogAdd('drive', [{ t: Date.now(), ev, ...d }]);
export function padPing(rtt) {
  padLink.pingAt = performance.now();
  if (typeof rtt !== 'number' || !(rtt >= 0 && rtt < 6e4)) return;
  padLink.rtt = Math.round(rtt);
  padLink.rtts.push(padLink.rtt);
  if (padLink.rtts.length > 60) padLink.rtts.shift(); // the last minute's
}
export function padIn(m) { // its 30 Hz input; after it went quiet, back
  const now = performance.now();
  if (padLink.lost) { padLink.lost = false; padEv('pad-back', { gap: Math.round(now - padLink.inAt) }); notice('Phone pad back'); }
  padLink.inAt = now;
  padInput(m);
}
export function padSilent() { // half a second without its input (locked, out of range, the link gone): let go of everything
  const now = performance.now();
  padEv('pad-silent', { kmh: Math.round(Math.abs(state.speed) * 3.6), gear: carPage.gear, rtt: padLink.rtt, sincePing: padLink.pingAt ? Math.round(now - padLink.pingAt) : null });
  padInput({});
  pad.at = 0;
  padLink.lost = true;
  notice('Phone pad lost - inputs released');
}
setInterval(() => {
  const doc = frame.contentDocument, dm = doc?.querySelector('.mode-btn.active')?.dataset.mode, lit = id => !!doc?.getElementById(id)?.classList.contains('active');
  const m = { tele: { g: carPage.gear, v: Math.round(carPage.speed), r: Math.round(carPage.rpm), on: carPage.ignition, dm, tc: traction(doc)[1], hl: lit('lights-btn') + lit('highbeam-btn'), beam: beam.level, menu: panelOpen, set: !document.getElementById('settings').hidden, drift: driftMode, pos: [Math.round(state.x), Math.round(state.z), +state.heading.toFixed(2)], muted: !!doc?.querySelector('.mute-fab.muted'), slot: tuneSlot() } };
  if (padTicks++ % 15 === 0) m.car = { name: CAR.name, redline: CAR.redline, hints: padHints, modes: padModes, maps: tuneMaps() }, m.mix = mixRows(doc), m.wx = wxMenu(); // once a second, for a phone that joins late
  padSend(m);
}, 66);
export function showPadLink(url) { // the relay copies the phone's link to the clipboard each time this page opens
  const el = document.getElementById('padlink');
  el.textContent = url ? `Phone controller link copied - paste it into Safari on your iPhone (${url})` : 'Phone controller: switch Tailscale on, then reopen this page';
  el.hidden = false;
  setTimeout(() => el.hidden = true, 10000);
}
(function padConnect() {
  setPadWs(new WebSocket('ws://localhost:8765'));
  padWs.onopen = () => { padLink.openAt = performance.now(); padLink.down = false; padEv('relay-open'); };
  padWs.onmessage = e => {
    let m;
    try { m = JSON.parse(e.data); } catch { return; } // (a broken message is dropped)
    if (!m || typeof m !== 'object') return;
    if ('ping' in m) return padSend({ pong: m.ping }), padPing(m.rtt); // first: the phone times the round trip by it
    if (Array.isArray(m.padLog)) return padLogAdd('phone', m.padLog);
    if (Array.isArray(m.padEvents)) return padLogAdd('relay', m.padEvents);
    audioOn();
    if (m.tap) padTap(m.tap, m.drive);
    else if (m.mode) [...frame.contentDocument.querySelectorAll('.mode-btn')].find(b => b.dataset.mode === m.mode)?.click();
    else if (m.traction) cycleTraction();
    else if (m.beam) nudgeBeam(m.beam);
    else if (m.look) resetLook(); // { look: 'reset' }
    else if (m.drift) setDriftMode(!driftMode);
    else if (m.mapReq) padSend({ map: overview ??= mapOverview() });
    else if (m.mix) setMix(String(m.mix[0]), m.mix[1]);
    else if (Array.isArray(m.weather)) pickWeather(String(m.weather[0]), m.weather[1]), padSend({ wx: wxMenu() }); // (straight back, so the pad lights it)
    else if (m.mute) frame.contentDocument?.querySelector('.mute-fab')?.click();
    else if (m.teleport != null) { const to = Number.isInteger(m.teleport) && TELEPORTS[m.teleport]; if (to) teleport(to[2]), teleportEl.hidden = true; }
    else if ('t' in m) padIn(m);
    else if ('phone' in m) showPadLink(m.phone);
  };
  padWs.onclose = e => { // keeps trying, so the relay can start after this page (each miss logs a console line); logged once
    if (padLink.openAt) padEv('relay-close', { code: e.code, up: Math.round((performance.now() - padLink.openAt) / 1000) });
    else if (!padLink.down) padEv('relay-down', { code: e.code });
    padLink.openAt = 0;
    padLink.down = true;
    setTimeout(padConnect, 3000);
  };
})();
export let overview; // (drawn once, the first time the pad asks)
