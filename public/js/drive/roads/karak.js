// roads/karak.js - the run to the Genting Highlands and Kuantan (js/karak.js): its roads, roundabouts, places (KP). Uses: roads/core.
import KARAK from '../../karak.js?v=6';
import { makeRoad } from './core.js';
// the run to the Genting Highlands and Kuantan (js/karak.js, from OpenStreetMap - tools/karak): off the city's ring
// road north, the Gombak link (GB, 2+2) over the direct road and round onto the KL-Karak Expressway at Gombak's toll
// plaza (KK: the real road and its heights, three lanes each way to past Genting Sempah and two on to Karak, through the
// Genting Sempah tunnel), past Karak's plaza onto the East Coast Expressway (LP: the LPT shrunk to 0.3 of its size, two
// lanes each way) to Kuantan's plaza and into the town (KU). At Genting Sempah, the slip off the eastbound carriageway
// up to the junction over the tunnel (EX1) and the one back down onto the westbound over a bridge (EN1); from that
// junction (a roundabout) the Genting Highlands road (GH, two lanes each way) up to Gohtong Jaya's roundabout and on
// (GU) to where its ways part - the way up (GA), round the resort at the top (TL) and the way down (GD), one way each;
// and east, the road over the tunnel to the rest area's roundabout (EC) and its slips off the westbound (EX2) and onto
// the eastbound carriageway (EN2)
export const KR = KARAK.roads;
export const kRoad = (name, half, dip = 1.2) => Object.assign(makeRoad(KR[name], false, half, dip), { name });
export const GB = kRoad('GB', 10.5, 1.5), KK = kRoad('KK', 16.75, 1.5), LP = kRoad('LP', 13, 1.5), GH = kRoad('GH', 9.5), GU = kRoad('GU', 9.5),
  GA = kRoad('GA', 5.5), TL = kRoad('TL', 5.5), GD = kRoad('GD', 5.5), EX1 = kRoad('EX1', 5), EN1 = kRoad('EN1', 5), EC = kRoad('EC', 6), EX2 = kRoad('EX2', 5), EN2 = kRoad('EN2', 5);
// the roundabouts, laid out as the city's (their way: the island on the right): J over the tunnel, R by the rest area, Gohtong Jaya's
export const kRing = ({ x, z, r, y }, half, name) => Object.assign(makeRoad(Array.from({ length: 24 }, (_, k) => [x + r * Math.cos(k * Math.PI / 12), y, z + r * Math.sin(k * Math.PI / 12)]), true, half, 0.3), { name, c: { x, z, r, y } });
export const JR = kRing(KARAK.rings.J, 6, 'JR'), RR = kRing(KARAK.rings.R, 6, 'RR'), GRR = kRing(KARAK.rings.GR, 7.5, 'GRR');
export const KARAK_ROADS = [GB, KK, LP, GH, GU, GA, TL, GD, EX1, EN1, EC, EX2, EN2, JR, RR, GRR], kBy = Object.fromEntries(KARAK_ROADS.map(r => [r.name, r]));
export const kSpans = (r, spans = []) => { const at = spans.map(([a, b]) => [a * r.N, b * r.N]); return i => at.some(([a, b]) => i >= a && i <= b); };
for (const r of KARAK_ROADS) r.bridge = kSpans(r, KARAK.bridges[r.name]);
KK.tunnel = kSpans(KK, [KARAK.tunnel.slice(1)]);
KK.three = kSpans(KK, KARAK.lanes3);
for (const r of KARAK_ROADS) r.tunnel ??= () => false;
export const KASPH = { GB: 7.6, LP: 11.5, GH: 8.4, GU: 8.4, GA: 4.2, TL: 4.2, GD: 4.2, EX1: 3.6, EN1: 3.6, EC: 4.5, EX2: 3.6, EN2: 3.6 };
for (const r of KARAK_ROADS) r.asph = r === KK ? i => KK.three(i) ? 16.75 : 13.75 : () => KASPH[r.name] ?? r.half - 1; // its asphalt's half-width (a ring's, either side of its line)
// the places along it: [road, sample]
export const KP = Object.fromEntries(Object.entries(KARAK.places).map(([n, [road, f]]) => [n, { r: kBy[road], i: Math.round(f * kBy[road].N) }]));
KP.gombakToll.i = Math.max(KP.gombakToll.i, 90); // (room before it to widen)
