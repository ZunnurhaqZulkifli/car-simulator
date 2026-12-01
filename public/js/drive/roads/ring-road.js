// roads/ring-road.js - the Ring road (NA): up from the mountain loop below the summit to where the Nordschleife's pit lane was (it's Germany's now: countries/de), and its U-turn (NU). Uses: roads/core, roads/mountain.
import { makeRoad, onGrade } from './core.js';
import { atM } from './mountain.js';
// the Ring road, from the mountain loop below the summit north into the hills - its last three points where it met the
// Nordschleife's pit lane, as they were (the pit lane's sample there, 58, 28 and 0 m out from it: the road unchanged)
export const NA = makeRoad([atM(4560, 1720), [4548, 295.5, 1780], [4545, 295, 1860], [4550, 294.5, 1960], [4580, 282, 2150], [4640, 262, 2450],
  [4700, 242, 2750], [4760, 225, 3000], [4780, 215, 3150], [4792.881582576277, 209.19911162904555, 3229.9217462285906], [4808.020313032138, 209.19911162904555, 3255.8219168879664], [4822.149794790941, 209.19911162904555, 3279.995409503384]], false, 5.6);
// the Ring road's U-turn, short of its end: the road ends at a barrier (world/ring-uturn.js), so the traffic turns back
// here - off the northbound lane, round the end of a kerbed median in a 6 m radius, into the southbound lane. One lane,
// on bulbs out either side (wide enough for any car's full-lock U-turn: the self-check in physics/checks.js). Laid out
// in m short of the road's end (a) and left of its centre line (o), along its own samples
export const naAt = (a, o) => {
  const f = Math.max(0, NA.N - a / 3), i = Math.min(Math.floor(f), NA.N - 1), t = f - i, p = NA.P[i].clone().lerp(NA.P[i + 1], t), l = NA.L[i].clone().lerp(NA.L[i + 1], t);
  return [p.x + l.x * o, p.y, p.z + l.z * o];
};
export const NU_TURN = { a: 26, o: -1, r: 6, nose: 33 }; // the turn's middle and radius, where the median ends
export const NU = onGrade(makeRoad([[56, 2.25], [46, 2.25], [37, 3.4], [31, 4.6],
  ...Array.from({ length: 13 }, (_, k) => [NU_TURN.a - NU_TURN.r * Math.sin(k * Math.PI / 12), NU_TURN.o + NU_TURN.r * Math.cos(k * Math.PI / 12)]),
  [33, -6.4], [41, -3.6], [49, -2.4], [56, -2.25]].map(([a, o]) => naAt(a, o)), false, 4, 0.05), NA);
