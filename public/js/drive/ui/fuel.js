// ui/fuel.js - fuel: which pump the car is at, the fuel tanks (/tanks, a test drive's own copy), the HUD's gauges, the tanker's loading and unloading. Uses: world, state, carpage, config, roads, car, ui/panel.
import { TEST_DRIVE, CAR, placeKey } from '../config.js';
import { TANKER_DEPOT, HOME_BAY, FUEL_SITES, STATIONS } from '../world/country.js';
import { state, inPit, atHome, inUgBay } from '../state.js';
import { rig, rigSpan } from '../car/rig.js';
import { frame, carPage } from '../carpage/frame.js';
import { panelOpen } from './panel.js';
export const atPump = () => (STATIONS.some(p => Math.hypot(state.x - p.x, state.z - p.z) < 15) || !!inPit() || atHome() === 0 || !!inUgBay()) && Math.abs(state.speed) < 0.5;
// the fuel: a car takes the fuel its engine runs (a diesel diesel; a petrol car the grade its fuel slot has in -
// car-tune.js) from the place it's stopped at: the house's tank (home's garage and its basement's bays), a fuel
// station's, a pit lane's. Each has a tank of each fuel; the fuel tanker carries one fuel at a time, loaded at the fuel
// depot (every fuel, without end) and unloaded into the house's or a station's tank of it. All are rows in the database
// (/tanks/<place>: home, station:<x>,<z>, pit:<at>, tanker - another country's stations and pits with its code first,
// placeKey; FuelTankController has the capacities), shared by every car in every tab: what goes in or out goes up as a
// change in litres, a request a place at a time and a second at
// most (what's drawn meanwhile rides on the next), and the server - clamping to empty and full - answers with what's there. A test drive
// reads the levels and draws on its own copy, saving nothing
export const FUELS = [['95', 'RON 95', '#ffcc33'], ['98', 'RON 98', '#34c759'], ['102', 'RON 102', '#ff5fa2'], ['e85', 'E85', '#5ac8fa'], ['diesel', 'Diesel', '#c8ccd2']]; // (the tanks' bands: FUEL_BANDS)
export const fuelName = f => FUELS.find(([id]) => id === f)?.[1] ?? f;
export const carFuel = () => { const t = frame.contentWindow?.CarTune; return t?.fuel === 'diesel' ? 'diesel' : t?.on ? t.part('fuel') : '95'; }; // (what's in its tank)
export const tanks = {}; // place -> { place, cap, fuels: litres of each, owed: drawn here and not yet sent (- put in), fill: unloaded from the tanker, not yet sent, busy, retry }
export const tankAt = place => tanks[place] ??= { place, cap: undefined, fuels: {}, owed: {}, fill: {}, busy: false, retry: 0 };
export const level = (place, f) => tanks[place]?.fuels[f]; // (undefined: not read yet)
export const xsrf = () => decodeURIComponent(document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/)?.[1] ?? ''); // (Laravel's, from the GET)
export const unsent = (t, f) => (t.owed[f] || 0) - (t.fill[f] || 0) + (t.place === 'tanker' ? Object.values(tanks).reduce((n, p) => n + (p.fill[f] || 0), 0) : 0); // (the tanker: what it's unloaded too)
export const tankSet = j => { const t = tankAt(j.place); t.cap = +j.capacity; for (const [f] of FUELS) if (Number.isFinite(+j.fuels?.[f])) t.fuels[f] = Math.max(0, +j.fuels[f] - unsent(t, f)); };
export const tankSync = (t, body) => fetch('/tanks/' + t.place, body && { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-XSRF-TOKEN': xsrf() }, body: JSON.stringify(body) })
  .then(r => r.ok ? r.json() : Promise.reject(r.status)).then(j => { tankSet(j); if (j.from) tankSet(j.from); });
export const tankSend = t => {
  if (TEST_DRIVE || t.busy || performance.now() < t.retry) return;
  const f = FUELS.map(([id]) => id).find(id => t.owed[id] || t.fill[id]);
  if (!f) return;
  const drawn = t.owed[f], body = drawn ? { fuel: f, change: -drawn } : { fuel: f, change: t.fill[f], from: 'tanker' };
  if (drawn) t.owed[f] = 0; else t.fill[f] = 0;
  t.busy = true;
  tankSync(t, body).then(() => { t.retry = performance.now() + 1000; }, e => { // (the next a second on: the frames' tankSend sends it)
    t.retry = performance.now() + 5000;
    if (e === 422) return tankSync(t).catch(() => {}); // (turned away - another fuel still in the tanker: dropped, and the level read again)
    if (drawn) t.owed[f] += drawn; else t.fill[f] += body.change;
  }).finally(() => { t.busy = false; });
};
export const tankUse = (place, f, l) => { const t = tankAt(place); t.fuels[f] = Math.max(0, (t.fuels[f] ?? 0) - l); t.owed[f] = (t.owed[f] || 0) + l; tankSend(t); }; // l out of place's tank of f (-l in: the tanker loading)
export const tankMove = (place, f, l) => { const t = tankAt(place), k = tankAt('tanker'); t.fuels[f] += l; k.fuels[f] -= l; t.fill[f] = (t.fill[f] || 0) + l; tankSend(t); }; // l of the tanker's load into place's
// where a car stopped at a pump (atPump) fills: home's tank in its garage and bays, the pit lane's, the station's
export const fuelPlace = () => atHome() === 0 || inUgBay() ? 'home' : inPit() ? placeKey('pit:' + inPit().at) : STATIONS.find(p => Math.hypot(state.x - p.x, state.z - p.z) < 15)?.key;
export const placeName = p => p === 'home' ? 'House tank' : p === 'tanker' ? 'Tanker' : p.includes('pit:') ? 'Pit tank' : 'Station tank';
export const tankEls = ['hud-tank', 'home-tank'].map(id => document.getElementById(id)), loadEls = ['hud-load', 'depot-load'].map(id => document.getElementById(id));
export const gauge = (el, t, f) => { // el: litres of fuel f in t's tank of it (of its capacity), a bar, and every fuel's under it
  const l = t.fuels[f], small = el.querySelector('small');
  el.querySelector('span').textContent = `${placeName(t.place)} · ${f ? fuelName(f) : 'empty'}`;
  el.querySelector('b').textContent = l === undefined || !t.cap ? (f || !t.cap ? '…' : `0 / ${t.cap.toLocaleString('en')} L`) : `${Math.round(l).toLocaleString('en')} / ${t.cap.toLocaleString('en')} L`;
  el.style.setProperty('--p', (l ?? 0) / (t.cap || 1) * 100 + '%');
  el.style.setProperty('--c', t.place === 'tanker' ? FUELS.find(([id]) => id === f)?.[2] ?? '#e9edf2' : l < t.cap * 0.1 ? '#ff5a3c' : l < t.cap * 0.27 ? '#ffb020' : '#7dff9a');
  if (small) small.textContent = FUELS.map(([id, name]) => `${name} ${t.fuels[id] === undefined ? '…' : Math.round(t.fuels[id]).toLocaleString('en')}`).join(' · ');
};
export let readAt, tankShown = '';
export const showTank = (place, f) => { // the HUD's gauge (at a pump, in home's garage, in a tanker bay) and home's menu's: fuel f there
  tankEls[0].hidden = !place;
  if (place && readAt !== place) tankSync(tankAt(place)).catch(() => {}); // (coming there: what the other cars left)
  readAt = place;
  const t = place && tanks[place], key = t && JSON.stringify([place, f, t.cap, FUELS.map(([id]) => Math.round(t.fuels[id] ?? -1))]);
  if (!t || key === tankShown) return;
  tankShown = key;
  for (const el of tankEls) gauge(el, t, f);
};
// the fuel tanker (a rig): stopped under the depot's gantry with the engine off it loads the fuel picked in the depot's
// menu (one fuel at a time: the last one unloaded first - in a bay, or all of it back at the depot), up to its capacity; stopped in a tanker bay (the house's, a
// station's) with the engine off it unloads into that place's tank of the fuel it carries, till that's full or it's empty
export const LOAD_RATE = 150, UNLOAD_RATE = 50; // L/s: the gantry's four loading arms (~9,000 L/min); one gravity drop hose (~3,000 L/min)
export const TANKER_BAYS = [...(TANKER_DEPOT?.bays ?? []).map(b => ({ ...b, place: 'depot' })), ...(HOME_BAY ? [{ ...HOME_BAY, place: 'home' }] : []), ...FUEL_SITES.map(f => ({ ...f.bay, place: f.key }))]; // (a country's own)
export const inTankerBay = () => { // the bay the rig stands in (its middle within 6 m of the bay's along it and 2.2 across, lined up with it), if any
  if (!rig) return;
  const m = rigSpan();
  return TANKER_BAYS.find(b => {
    const dx = m.x - b.x, dz = m.z - b.z, sn = Math.sin(b.heading), cs = Math.cos(b.heading);
    return Math.abs(dx * sn + dz * cs) < 6 && Math.abs(dx * cs - dz * sn) < 2.2 && Math.cos(m.heading - b.heading) > 0.87 && Math.abs(state.y - b.y) < 3;
  });
};
export const carried = () => FUELS.find(([id]) => level('tanker', id) > 0.01)?.[0]; // (the fuel aboard; none: empty)
export const depotEl = document.getElementById('depot'), depotFuels = document.getElementById('depot-fuels');
depotFuels.innerHTML = FUELS.map(([id, name, c]) => `<button data-fuel="${id}" style="--fc:${c}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c3 4.5 6 7.9 6 11a6 6 0 0 1-12 0c0-3.1 3-6.5 6-11z"/></svg>${name}<small></small></button>`).join('');
export const depotDump = document.getElementById('depot-dump');
export let loadFuel, dumping = false, depotClosed = false, haulBay, loadShown = ''; export const setDepotClosed = v => (depotClosed = v); // the fuel picked at the depot; unloading all of it back there; its menu closed for this stop; the tanker bay the rig's stopped in
depotEl.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  if (b.dataset.fuel) { loadFuel = b.dataset.fuel; dumping = false; }
  else if (b === depotDump) { dumping = true; loadFuel = undefined; }
  else { depotClosed = true; depotEl.hidden = true; }
});
if (CAR.trailer) tankSync(tankAt('tanker')).catch(() => {});
export function tankerTick(dt) { // the rig's load and what it does in a bay; what the HUD says of it (none: nothing)
  const k = tankAt('tanker'), aboard = carried(), b = haulBay = Math.abs(state.speed) < 0.5 ? inTankerBay() : undefined, off = !carPage.ignition;
  const shown = JSON.stringify([aboard, b?.place, loadFuel, dumping, k.cap, Math.round(level('tanker', aboard ?? loadFuel) ?? -1)]); // (the gauges and buttons redrawn only when that changes)
  if (shown !== loadShown) { loadShown = shown; loadEls[0].hidden = false; for (const el of loadEls) gauge(el, k, aboard ?? (b?.place === 'depot' ? loadFuel : undefined)); }
  if (b?.place !== 'depot') depotClosed = dumping = false;
  depotEl.hidden = b?.place !== 'depot' || depotClosed || panelOpen;
  if (!b) return;
  if (b.place === 'depot') {
    if (depotFuels.dataset.shown !== shown) {
      depotFuels.dataset.shown = shown;
      for (const btn of depotFuels.children) {
        const id = btn.dataset.fuel, other = aboard && aboard !== id;
        btn.disabled = !!other;
        btn.classList.toggle('on', id === loadFuel);
        btn.querySelector('small').textContent = other ? `Unload the ${fuelName(aboard)} first` : id === aboard ? `${Math.floor(level('tanker', id)).toLocaleString('en')} L aboard` : 'Load this';
      }
      depotDump.disabled = !aboard;
      depotDump.classList.toggle('on', dumping);
      depotDump.querySelector('small').textContent = aboard ? `${Math.floor(level('tanker', aboard)).toLocaleString('en')} L of ${fuelName(aboard)} back to the depot` : 'The tanker is empty';
    }
    if (k.cap === undefined) return "Under the gantry: reading the tanker's load…";
    if (dumping && !aboard) dumping = false; // (all of it back: pick the next fuel)
    if (dumping) {
      if (!off) return `Under the gantry: switch the engine off (I) to unload the ${fuelName(aboard)}`;
      tankUse('tanker', aboard, Math.min(LOAD_RATE * dt, level('tanker', aboard))); // (the arms the other way: what it draws from the tanker goes up as a change, as a car's at a pump)
      return `Unloading ${fuelName(aboard)} back to the depot - start the engine (I) to stop`;
    }
    if (!loadFuel) return 'Under the gantry: pick the fuel to load in the depot menu';
    if (aboard && aboard !== loadFuel) return `Still carrying ${fuelName(aboard)}: unload it before loading ${fuelName(loadFuel)}`;
    const room = k.cap - (k.fuels[loadFuel] ?? 0);
    if (room < 0.01) return `Full: ${k.cap.toLocaleString('en')} L of ${fuelName(loadFuel)}`;
    if (!off) return `Under the gantry: switch the engine off (I) to load ${fuelName(loadFuel)}`;
    tankUse('tanker', loadFuel, -Math.min(LOAD_RATE * dt, room));
    return `Loading ${fuelName(loadFuel)} - start the engine (I) to stop`;
  }
  const t = tanks[b.place], whose = b.place === 'home' ? "the house's" : "the station's";
  if (!aboard) return `In ${whose} tanker bay: the tanker is empty`;
  if (t?.cap === undefined || t.fuels[aboard] === undefined) return `In ${whose} tanker bay: reading its tanks…`;
  const room = t.cap - t.fuels[aboard];
  if (room < 0.01) return `In ${whose} tanker bay: its ${fuelName(aboard)} tank is full`;
  if (!off) return `In ${whose} tanker bay: switch the engine off (I) to unload the ${fuelName(aboard)}`;
  tankMove(b.place, aboard, Math.min(UNLOAD_RATE * dt, room, level('tanker', aboard)));
  return `Unloading ${fuelName(aboard)} into ${whose} tank - start the engine (I) to stop`;
}
export let fuelShown; export const setFuelShown = v => (fuelShown = v); // the car's tank (its readout, L) while the home pump runs
export let fueling = false;
export function refuel(on) {
  if (on === fueling) return;
  fueling = on;
  const w = frame.contentWindow;
  w.document.getElementById('refuel-btn')?.dispatchEvent(new w.KeyboardEvent(on ? 'keydown' : 'keyup', { key: 'Enter' }));
}
