// countries/de/roads/nordschleife.js - the Nordschleife (NR), its pit lane (NPL) and garages (NPG), the team's (NR_PIT: PITS) across from the start / finish line (RIG, tNR); Germany's roads (ROADS) in their cells and its one piece, ring. Uses: roads/core, roads/cells, roads/pieces.
import NORDSCHLEIFE from '../../../../nordschleife.js';
import { makeRoad, nearestSample, onGrade } from '../../../roads/core.js';
import { addCells } from '../../../roads/cells.js';
import { addPiece, tag, extent, PIECES } from '../../../roads/pieces.js';
// the Nürburgring Nordschleife (js/nordschleife.js): the real 20.7 km lap, its climbs and drops too, in the Eifel hills -
// 9.5 m of asphalt, grass verges and Armco either side (half: out past the Armco). Its pits are on Döttinger Höhe, the
// long straight that ends the lap: the pit lane on its left, 22 m out (half: from the track's verge to the garage
// doors), the twelve garages beside it, the team's (NR_PIT) across from the start / finish line (RIG)
export const NR = makeRoad(NORDSCHLEIFE, true, 8.5);
export const RIG = nearestSample(NR, 5000, 3200); // on the levelled stretch
export const nAt = (i, o) => [NR.P[i].x + NR.L[i].x * o, NR.P[i].y, NR.P[i].z + NR.L[i].z * o];
export const NPL = onGrade(makeRoad([[-130, 3], [-115, 8], [-100, 16], [-85, 22], [-40, 22], [0, 22], [40, 22], [85, 22], [100, 16], [115, 8], [130, 3]]
  .map(([k, o]) => nAt(RIG + k, o)), false, 13.5, 0.05), NR);
export const NPG = makeRoad([-37, 0, 37].map(k => nAt(RIG + k, 37)), false, 8, 0.05); // the garages' floors (not drawn)
export const tNR = NR.curve.getTangentAt(RIG / NR.N);
export const NR_PIT = { x: NR.P[RIG].x + NR.L[RIG].x * 38, y: NR.P[RIG].y, z: NR.P[RIG].z + NR.L[RIG].z * 38, rot: Math.atan2(-tNR.z, tNR.x) }; // local +x along the lane
export const PITS = [{ ...NR_PIT, at: 'ring', piece: 'ring' }]; // the team's garage, its ?at= for a car swapped there (Germany's start) and its piece
// every road the car can drive on, in its cells (roads/cells); Germany's one piece, ring (roads/pieces), always built
export const ROADS = [NR, NPL, NPG];
addCells(ROADS);
addPiece('ring', 'ring');
tag('ring', ...ROADS);
for (const p of PIECES) p.box ??= extent(p.roads);
