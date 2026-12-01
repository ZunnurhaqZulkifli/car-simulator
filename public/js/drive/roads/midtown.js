// roads/midtown.js - Midtown and Southgate, the bridge over the autobahn (BR) and the boulevard between them. Uses: roads/towns, roads/core.
import { makeRoad } from './core.js';
import { townOf, street } from './towns.js';
// the west side, inside the autobahn's oval (on the right, northbound): two more towns on the plain and an airfield.
// Midtown, 1.25 km square (X2, Z2), is the city's z -750 street carried on west over a bridge (BR) - up 7.3 m over the
// on-ramp and both carriageways - then through the middle of town and out to the airfield's runway (RW, 2.5 km
// north-south). Southgate, 1 km square (X3, Z3), is down the boulevard (BV) from Midtown's ring. The west link (K3)
// leaves the southbound carriageway's left lane at EXIT3 for Midtown's south side
export const X2 = [500, 760, 1000, 1180, 1500, 1750], Z2 = [-1250, -1040, -750, -520, -260, 0], X3 = [500, 790, 1000, 1220, 1500], Z3 = [-3150, -2880, -2650, -2380, -2150];
export const MID = townOf(X2, Z2, { jog: { '1,2': 55, '1,3': -45, '3,2': -60, '3,3': 40, '4,1': 40, '4,3': -50 }, drop: ['x,1,1', 'z,4,4'] },
  { seed: 4.21, pins: [[1750, -750, 15, 320], [1500, -1250, 15, 300], [630, -390, 130, 260, 1], [880, -895, 105, 220, 1]] }, 150); // the bridge, K3; the stadium, the museum
export const SOUTH = townOf(X3, Z3, { jog: { '1,0': 50, '1,3': -45, '2,3': 60, '3,0': -50, '3,2': 35 }, drop: ['x,2,0', 'z,2,0'] },
  { seed: 8.63, pins: [[1110, -2765, 70, 220, 1], [895, -2515, 70, 220, 1]] }, 150); // the sphere, the cathedral
export const BR = makeRoad([[2450, 0, -750], [2350, 0.3, -750], [2250, 2.6, -750], [2140, 5.6, -750], [2050, 7.3, -750], [1950, 7.3, -750], [1880, 5.4, -750],
  [1810, 1.8, -750], [1765, 0.1, -750], [1750, 0, -750]], false, 7.5, 0.05);
export const BV = street([MID.bend(1000, -1250), [1000, -1700], SOUTH.bend(1000, -2150)]), AR = street([MID.bend(500, -750), [340, -750], [182, -750]]);
