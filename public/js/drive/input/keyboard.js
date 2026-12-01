// input/keyboard.js - the keyboard: onKey (every key the drive answers), topOpen (what Esc closes), the window's key listeners - and which keys go to the car page. Uses: input/look, audio, ui, camera, weather, physics, carpage.
import { setDriftMode, driftMode } from '../physics/tyres.js';
import { keys, resetLook } from './look.js';
import { audioOn, signal } from '../audio.js';
import { LIMIT_KEYS, setLimit, frame } from '../carpage/frame.js';
import { depotEl, setDepotClosed } from '../ui/fuel.js';
import { garageEl, setGarageClosed, shopEl, setShopClosed, homeEl, setHomeClosed, pitEl, setPitClosed, deskEl, setDeskClosed } from '../ui/menus.js';
import { setPanel, panelOpen } from '../ui/panel.js';
import { setView, inCar } from '../camera.js';
import { toggleTeleport, toggleOverview, ovEl, teleportEl, closeTeleport } from '../ui/map.js';
import { setLapTimer, lap } from '../ui/timers.js';
import { toggleWeather, weatherEl } from '../weather/sky.js';
import { toggleSettings, settingsEl } from '../ui/settings.js';
export function onKey(e) {
  if (e.type === 'keyup') {
    return keys.delete(e.code);
  }
  keys.add(e.code);
  audioOn();
  if (e.code === 'Tab' || e.code === 'Slash' || e.code === 'ArrowUp' || e.code === 'ArrowDown' || (e.code === 'Space' && own(e))) e.preventDefault(); // this page's keys, not focus or scrolling
  if (e.repeat) return;
  if (e.code === 'Tab') setPanel(!panelOpen);
  if (e.code === 'Escape') topOpen()?.();
  if (e.code === 'KeyW') resetLook();
  if (e.code === 'KeyC') setView(!inCar);
  if (e.code === 'Backquote') toggleTeleport();
  if (e.code === 'Quote') toggleOverview();
  if (e.code === 'Backslash') toggleWeather();
  if (e.code === 'BracketRight') toggleSettings();
  if (e.code === 'Slash') setLapTimer(!lap.on);
  if (e.code === 'Semicolon') setDriftMode(!driftMode);
  if (LIMIT_KEYS[e.code]) setLimit(...LIMIT_KEYS[e.code]);
  if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') signal.side = e.code === 'ArrowLeft' ? 1 : -1, signal.t = 0;
}
// what Esc closes, the top one first: the car menu, the teleport or weather menu, the garage, mechanic, pit, depot or departures menu
export function topOpen() {
  if (panelOpen) return () => setPanel(false);
  if (!ovEl.hidden) return () => ovEl.hidden = true;
  if (!teleportEl.hidden) return closeTeleport;
  if (!weatherEl.hidden) return () => weatherEl.hidden = true;
  if (!settingsEl.hidden) return () => settingsEl.hidden = true;
  if (!garageEl.hidden) return () => { setGarageClosed(true); garageEl.hidden = true; };
  if (!shopEl.hidden) return () => { setShopClosed(true); shopEl.hidden = true; };
  if (!homeEl.hidden) return () => { setHomeClosed(true); homeEl.hidden = true; };
  if (!pitEl.hidden) return () => { setPitClosed(true); pitEl.hidden = true; };
  if (!depotEl.hidden) return () => { setDepotClosed(true); depotEl.hidden = true; };
  if (!deskEl.hidden) return () => { setDeskClosed(true); deskEl.hidden = true; };
}
// C (view), Tab (car menu), ` (teleport), ' (overview map), / (lap timer), \ (time & weather), ] (settings), the arrows (signals, throttle limit), O/P (brake limit) and Space (handbrake) are this
// page's; the car page never sees them - the M3's uses C itself, and Space is its footbrake. Space still reaches it in
// Dyno mode (where it runs a pull) and in the car menu
export const OWN = new Set(['KeyC', 'Tab', 'Backquote', 'Quote', 'Backslash', 'BracketRight', 'Slash', 'Semicolon', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyO', 'KeyP']);
// Esc is this page's while it has something open to close; otherwise the car page's (it folds its dyno panel)
export const own = e => OWN.has(e.code) || (e.code === 'Space' && !panelOpen && !frame.contentWindow.CarDyno?.on) || (e.code === 'Escape' && !!topOpen());
// in an open menu, a search box's typing, Tab and the arrows between its buttons move round the menu, not the car
export function menuKey(e) {
  if (e.type !== 'keydown' || !e.target.closest?.('.menu')) return false;
  if (typing(e)) return e.code !== 'Escape'; // (Esc: clears the search, then closes)
  if (e.code === 'Tab') return true;
  if (!/^Arrow/.test(e.code) || e.target.tagName !== 'BUTTON') return false;
  const all = [...e.target.parentElement.children].filter(b => b.tagName === 'BUTTON'), n = all.indexOf(e.target) + (/Left|Up/.test(e.code) ? -1 : 1);
  all[Math.max(0, Math.min(all.length - 1, n))].focus();
  e.preventDefault();
  return true;
}
for (const type of ['keydown', 'keyup']) addEventListener(type, e => {
  if (menuKey(e)) return;
  const mine = own(e); // (before onKey: Esc closes what made it this page's)
  onKey(e);
  if (mine) return;
  const w = frame.contentWindow; // keys pressed while this page has focus still reach the car page
  w.dispatchEvent(new w.KeyboardEvent(type, { key: e.key, code: e.code, repeat: e.repeat }));
});
addEventListener('blur', () => keys.clear()); // no stuck steering after alt-tab
// typing in one of the car menu's fields (a tune's name, a note) doesn't steer
export const typing = e => e.target.isContentEditable || /^(TEXTAREA|SELECT)$/.test(e.target.tagName) || (e.target.tagName === 'INPUT' && e.target.type !== 'range');
