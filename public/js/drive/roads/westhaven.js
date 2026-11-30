// roads/westhaven.js - Westhaven and the west road to it (W: highway, then autobahn, then highway). Uses: roads/towns, roads/core.
import { makeRoad, nearestSample } from './core.js';
import { townOf } from './towns.js';
// Westhaven, 2 x 1.5 km, 50 km west at the end of the west road (W): off the autobahn's west straight from its
// southbound left lane (the oval's outside), a 2+2 highway - two lanes each way either side of a double white line -
// then from 5 km out 31 km of autobahn, three lanes each way, then highway again into the city's ring, on its z -1850
// street. One road all the way (half: the autobahn's); its sections by sample, 180 m tapers between (W.iA, W.iB)
export const X4 = [-51000, -50750, -50520, -50240, -50010, -49720, -49480, -49260, -49000], Z4 = [-2600, -2350, -2120, -1850, -1640, -1360, -1100];
export const WEST = townOf(X4, Z4, { jog: { '1,2': 50, '1,4': -45, '1,6': 40, '2,0': 40, '2,2': -40, '2,3': 45, '2,7': -45, '4,0': -45, '4,2': 50, '4,4': -55,
  '4,6': 40, '5,1': -50, '5,3': 45, '5,5': -40, '5,7': 50 }, drop: ['x,5,2', 'z,2,6', 'z,4,1', 'z,5,6', 'z,1,5'] },
  { seed: 12.9, pins: [[-49000, -1850, 30, 350], [-50875, -2390, 90, 260]] }, 150); // the west road's end; home's drive
export const W = makeRoad([[-412, 0, -600], [-414, 0, -750], [-428, 0, -900], [-470, 0, -1020], [-560, 0, -1100], [-720, 0, -1140], [-1000, 0, -1150],
  [-2000, 0, -1150], [-3500, 0, -1100], [-5500, 0, -950], [-9000, 0, -700], [-13000, 0, -1000], [-17000, 0, -1800], [-21000, 0, -2400],
  [-25000, 0, -2600], [-29000, 0, -2200], [-33000, 0, -1500], [-37000, 0, -1100], [-41000, 0, -1300], [-44500, 0, -1700], [-47000, 0, -1850],
  [-48500, 0, -1850], [X4.at(-1) + 7.5, 0, Z4[3]]], false, 16.75, 0);
Object.assign(W, { iA: nearestSample(W, -5500, -950), iB: nearestSample(W, -37000, -1100), iS: nearestSample(W, -21000, -2400) }); // iS: the service area
W.hw = i => i < W.iA || i >= W.iB; // the highway's samples, the autobahn's, and the tapers' between
W.auto = i => i >= W.iA + 60 && i < W.iB - 60;
W.iC = 182;
