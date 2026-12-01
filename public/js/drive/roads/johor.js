// roads/johor.js - the run to Johor Bahru (js/johor.js): the city link (SB), the North-South Expressway (E2), its interchanges, the roads into the towns (ML, BL, JL), places (JP), rest areas (JRNR), toll plazas (JTOLLS). Uses: roads/core, roads/karak.
import JOHOR from '../../johor.js?v=1';
import { makeRoad } from './core.js';
import { kRing, kSpans } from './karak.js';
// the run to Johor Bahru (js/johor.js, from OpenStreetMap - tools/johor): off the city's ring road south, the Sungai Besi
// link (SB, 2+2) over the valley road and the track road on a viaduct, past the racetrack's far end to the North-South
// Expressway's southern route at Sungai Besi's toll plaza (E2: the real road shrunk to 0.3 of its size, heights too,
// two lanes each way either side of a grass median), past Seremban to Ayer Keroh's exit (off to Melaka: ML), on past
// Pagoh to Ayer Hitam's (off to Batu Pahat on FT50: BL), past Machap and Skudai's plaza to its end, and on into Johor
// Bahru (JL). The exits are dumbbells: a roundabout each side (AKR / AHR the town's, AKF / AHF the far one) joined by a
// bridge over the E2 (AKO, AHO), the slips off and onto each carriageway on its own side (1 southbound off, 2 southbound
// on, 3 northbound off, 4 northbound on); each town's road leaves its roundabout through its exit's toll plaza
export const JOHOR_DATA = JOHOR, JT = JOHOR.towns;
export const jRoad = (name, half, dip = 1.2) => Object.assign(makeRoad(JOHOR.roads[name], false, half, dip), { name, run: 'johor' });
export const SB = jRoad('SB', 10.5, 1.5), E2 = jRoad('E2', 13, 1.5), ML = jRoad('ML', 10.5, 1.5), BL = jRoad('BL', 10.5, 1.5), JL = jRoad('JL', 10.5, 1.5);
export const JSLIPS = ['AK', 'AH'].flatMap(p => ['1', '2', '3', '4'].map(n => jRoad(p + n, 5))), JOVER = ['AKO', 'AHO'].map(n => jRoad(n, 6));
export const JRINGS = Object.entries(JOHOR.rings).map(([n, g]) => Object.assign(kRing(g, 6, n), { run: 'johor' }));
export const JOHOR_ROADS = [SB, E2, ML, BL, JL, ...JSLIPS, ...JOVER, ...JRINGS], jBy = Object.fromEntries(JOHOR_ROADS.map(r => [r.name, r]));
for (const r of JOHOR_ROADS) Object.assign(r, { bridge: kSpans(r, JOHOR.bridges[r.name]), tunnel: () => false, asph: (a => () => a)(JOHOR.asph[r.name] ?? r.half - 1) }); // (asph: its asphalt's half-width)
// the places along it: [road, sample]; its rest areas (fuel either side, a workshop, a food court); its toll plazas (w:
// m out to the booths each side)
export const JP = Object.fromEntries(Object.entries(JOHOR.places).map(([n, [road, f]]) => [n, { r: jBy[road], i: Math.round(f * jBy[road].N) }]));
JP.sungaiBesiToll.i = Math.max(JP.sungaiBesiToll.i, 90); // (room before it to widen)
export const JRNR = ['serembanRR', 'ayerKerohRR', 'pagohRR', 'machapRR'].map(n => ({ n, ...JP[n] }));
export const JTOLLS = ['sungaiBesiToll', 'skudaiToll', 'ayerKerohToll', 'ayerHitamToll'].map(n => ({ n, ...JP[n], w: JP[n].r === E2 ? 34.5 : 18.6 }));
// a town's streets, each in its frame (T.o) - the way in first, its road in ending where that starts
export const townStreets = T => T.streets.map(([name, pts]) => Object.assign(makeRoad(pts.map(([x, y, z]) => [T.o[0] + x, y, T.o[1] + z]), false, 7.5, 0.05), { street: name, town: T, run: 'johor' }));
export const townStreet = (streets, name) => streets.find(r => r.street.startsWith(name));
