// state.js - the car's live state (state: where it is, its speed and steering), where a drive starts, and where the car is (atHome, inPit, inUgBay ...). Uses: world/country, roads/core, config, cars.
import { PARKED } from './cars/index.js';
import { query, CAR, country } from './config.js';
import { TELEPORT_LINES } from './countries/teleports.js';
import { PITS, CP_BAYS, UG_BAYS, inBasement, UG, ugSpot, HOMES, HOME, HOME_SPOTS, TANKER_DEPOT, DESK, TP_SPOTS } from './world/country.js';
import { pitSpot } from './roads/core.js';
export { pitSpot, HOME_SPOTS };
// fuel: stopped on the forecourt with the engine off, the car page's own pump runs (its refuel button, held: it fills
// at its own rate and stops when full); starting the engine or driving off stops it
export const inSite = (o, w, d) => { // the car within ±w along site o's local x and ±d along its z
  const dx = state.x - o.x, dz = state.z - o.z, c = Math.cos(o.rot), s = Math.sin(o.rot);
  return Math.abs(dx * c - dz * s) < w && Math.abs(dx * s + dz * c) < d;
};
export const inPit = () => PITS.find(p => inSite(p, 5, 7)); // in the team's garage at a track
export const atDesk = () => !!DESK && inSite(DESK, 3.5, 1.6); // in the departures box at the airfield's terminal (roughly)
// ?at=tp<n>, a flight's landing (teleport.js: goTo): this country's n-th line's spot (countries/teleports.js; TP_SPOTS in
// the same order) - another country's, or none at all, is as no ?at= (startAt): the country's start
export const tpAt = /^tp(\d+)$/.exec(query.get('at'))?.[1], startTp = TELEPORT_LINES[tpAt]?.[4] === country.code ? TP_SPOTS[TELEPORT_LINES.slice(0, tpAt).filter(t => t[4] === country.code).length]?.[2] : undefined;
export const startAt = tpAt !== undefined && !startTp ? null : query.get('at');
export const startBay = CP_BAYS[/^bay(\d+)$/.exec(startAt)?.[1]];
export const startUg = (startAt || country.start) === 'basement' ? UG_BAYS[PARKED.indexOf(CAR)] : undefined; // (no ?at=: the country's start - Malaysia's is here)
export const inBay = () => { // its ?at=, parked (roughly) in a car park bay
  const n = CP_BAYS.findIndex(b => Math.abs(state.x - b.x) < 2 && Math.abs(state.z - b.z) < 1 && Math.abs(state.y - b.y) < 1);
  return n < 0 ? undefined : 'bay' + n;
};
export const atHome = () => HOMES.findIndex(h => { // which home's garage it's in (-1: none), in its own axes
  const dx = state.x - h.x, dz = state.z - h.z, c = Math.cos(h.rot ?? 0), sn = Math.sin(h.rot ?? 0);
  return Math.abs(dx * c - dz * sn) < 2.4 && Math.abs(dx * sn + dz * c) < 4 && Math.abs(state.y - (h.y ?? 0)) < 3;
});
export const inUgBay = () => UG_BAYS.some(b => Math.abs(state.x - b.x) < 1.6 && Math.abs(state.z - b.z) < 0.9 && Math.abs(state.y - b.y) < 1) ? 'basement' : undefined; // parked (roughly) in a basement bay
export const inGarage = () => atHome() > 0 || !!inBay(); // (home's own garage and its basement's bays have home's menu)
// home's garage and all under it - the ramp (its first 4.5 m behind the garage still above -0.3 m), decks and bays: the
// house's tank in the HUD
export const homeGarage = () => inBasement(state.x, state.z, state.y) || (!!UG && state.x > UG.x0 && state.x < UG.x1 && state.z > HOME.z - 9 && state.z < HOME.z + 4.2 && state.y < 1);

// every drive starts under home, in the car's own basement bay, nose out (?at=home1: on the drive just out of the
// garage, facing down it to the valley road) - or, after a swap in a pit garage, on the pit lane outside it (16 m along
// its site's z), pointing to the exit; in the car park, in the bay, facing out; flown in to a teleport (?at=tp<n>), there
export const [HOME_SPOT, HOME2_SPOT, HOME3_SPOT, HOME4_SPOT] = HOME_SPOTS; // (each home's: roads/homes.js, homeSpot)
export const startPit = PITS.find(p => p.at === startAt) ?? PITS.find(p => p.at === country.start); // (else the country's start's, if a pit's: Germany's)
export const state = { ...(startTp ?? (startPit ? pitSpot(startPit) : HOME_SPOTS[/^home(\d)$/.exec(startAt)?.[1] - 1] ?? HOME_SPOT)), speed: 0, steer: 0 };
if (startBay) Object.assign(state, { x: startBay.x, y: startBay.y, z: startBay.z, heading: startBay.out });
if (startUg) Object.assign(state, ugSpot(startUg, CAR.length));
if (CAR.trailer && !startTp && TANKER_DEPOT) { const b = TANKER_DEPOT.bays[0]; Object.assign(state, { x: b.x - 40 * Math.sin(b.heading), y: b.y, z: b.z - 40 * Math.cos(b.heading), heading: b.heading }); } // a rig: at the fuel depot, in its left bay's lane 40 m short of the loading gantry, facing it (its trailer on the straight, the chase camera clear of the canopy)
