// roads/nordschleife.js - the Nordschleife (NR), its pits (NPL), the Ring road up to them (NA) and its U-turn (NU). Uses: roads/core, roads/circuit, roads/mountain.
import NORDSCHLEIFE from '../../nordschleife.js';
import { makeRoad, nearestSample, onGrade } from './core.js';
import { atM } from './mountain.js';
import { PIT } from './circuit.js';
// the Nürburgring Nordschleife (js/nordschleife.js): the real 20.7 km lap, its climbs and drops too, in the hills north
// of the mountains - 9.5 m of asphalt, grass verges and Armco either side (half: out past the Armco). Its pits are on
// Döttinger Höhe, the long straight that ends the lap: the pit lane on its left, 22 m out (half: from the track's
// verge to the garage doors), the twelve garages beside it, the team's (NR_PIT) across from the start / finish line
// (RIG), and the Ring road in to the pit lane's top end from the mountain loop below the summit
export const NR = makeRoad(NORDSCHLEIFE, true, 8.5);
export const RIG = nearestSample(NR, 5000, 3200); // on the levelled stretch
export const nAt = (i, o) => [NR.P[i].x + NR.L[i].x * o, NR.P[i].y, NR.P[i].z + NR.L[i].z * o];
export const NPL = onGrade(makeRoad([[-130, 3], [-115, 8], [-100, 16], [-85, 22], [-40, 22], [0, 22], [40, 22], [85, 22], [100, 16], [115, 8], [130, 3]]
  .map(([k, o]) => nAt(RIG + k, o)), false, 13.5, 0.05), NR);
export const NPG = makeRoad([-37, 0, 37].map(k => nAt(RIG + k, 37)), false, 8, 0.05); // the garages' floors (not drawn)
export const tNR = NR.curve.getTangentAt(RIG / NR.N);
export const NR_PIT = { x: NR.P[RIG].x + NR.L[RIG].x * 38, y: NR.P[RIG].y, z: NR.P[RIG].z + NR.L[RIG].z * 38, rot: Math.atan2(-tNR.z, tNR.x) }; // local +x along the lane
export const PITS = [{ ...PIT, rot: 0, at: 'pits', piece: 'core' }, { ...NR_PIT, at: 'ring', piece: 'ring' }]; // the team's garages, each with its ?at= for a car swapped there and its piece (roads/pieces.js)
export const [njx, , njz] = nAt(RIG - 65, 22), NJ = nearestSample(NPL, njx, njz); // where the Ring road meets the pit lane
export const nplAt = o => [NPL.P[NJ].x + NPL.L[NJ].x * o, NPL.P[NJ].y, NPL.P[NJ].z + NPL.L[NJ].z * o];
export const NA = makeRoad([atM(4560, 1720), [4548, 295.5, 1780], [4545, 295, 1860], [4550, 294.5, 1960], [4580, 282, 2150], [4640, 262, 2450],
  [4700, 242, 2750], [4760, 225, 3000], [4780, 215, 3150], nplAt(58), nplAt(28), nplAt(0)], false, 5.6);
// the Ring road's U-turn, short of the pit lane: the road ends at the Ring, so the traffic that isn't going on into the
// pits turns back here - off the northbound lane, round the end of a kerbed median in a 6 m radius, into the southbound
// lane. One lane, on bulbs out either side (wide enough for any car's full-lock U-turn: the self-check below). Laid out
// in m short of the pit lane's middle (a) and left of the Ring road's centre line (o), along its own samples
export const naAt = (a, o) => {
  const f = Math.max(0, NA.N - a / 3), i = Math.min(Math.floor(f), NA.N - 1), t = f - i, p = NA.P[i].clone().lerp(NA.P[i + 1], t), l = NA.L[i].clone().lerp(NA.L[i + 1], t);
  return [p.x + l.x * o, p.y, p.z + l.z * o];
};
export const NU_TURN = { a: 26, o: -1, r: 6, nose: 33 }; // the turn's middle and radius, where the median ends
export const NU = onGrade(makeRoad([[56, 2.25], [46, 2.25], [37, 3.4], [31, 4.6],
  ...Array.from({ length: 13 }, (_, k) => [NU_TURN.a - NU_TURN.r * Math.sin(k * Math.PI / 12), NU_TURN.o + NU_TURN.r * Math.cos(k * Math.PI / 12)]),
  [33, -6.4], [41, -3.6], [49, -2.4], [56, -2.25]].map(([a, o]) => naAt(a, o)), false, 4, 0.05), NA);
