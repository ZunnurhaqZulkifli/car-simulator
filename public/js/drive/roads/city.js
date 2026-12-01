// roads/city.js - the city: its plan, avenue (AV), ring road, roundabout (RB). Uses: roads/towns, roads/core, roads/links.
import { makeRoad } from './core.js';
import { atK2 } from './links.js';
import { townOf, densify, ringRoad } from './towns.js';
// the city: 1 km of streets over the valley road from home, on flattened land, inside its ring road. Its avenue runs
// north from the valley road at home's drive, through the middle of town and on up to the direct road from the second
// exit; downtown's middle crossing is a roundabout. Held still: the car park's corner, where the Gombak link and the bridge
// join the ring; the roundabout floats
export const STREET_X = [2450, 2700, 2950, 3230, 3450], STREET_Z = [-1000, -750, -500, -280, 0]; // block lines: the outer ones the ring, x 2700 the avenue
export const ROUND0 = { x: 2950, z: -500, r: 28 }; // the ring's corner radius; the roundabout (before the bend), r to its centre line
export const CITY_T = townOf(STREET_X, STREET_Z, { skip: [1], round: ROUND0, jog: { '1,3': -55, '3,0': 45, '3,3': -40 } },
  { seed: 1.37, pins: [[2730, -960, 75, 260], [2580, 0, 20, 300], [2450, -750, 15, 300], [ROUND0.x, ROUND0.z, 60, 220, 1]] });
export const [roundX, roundZ] = CITY_T.bend(ROUND0.x, ROUND0.z), ROUND = { x: roundX, z: roundZ, r: ROUND0.r };
export const AV = makeRoad([[2700, 0, -1232], ...densify([[2700, STREET_Z[0]], [2700, STREET_Z.at(-1)]]).map(p => CITY_T.bend(...p)).map(([x, z]) => [x, 0, z]),
  [2700, 0, 120], [2700, atK2.y * 0.4, 220], [atK2.x, atK2.y, atK2.z]], false, 7.5, 0.05);
export const RING = ringRoad(STREET_X[0], STREET_X.at(-1), STREET_Z[0], STREET_Z.at(-1), CITY_T.bend);
export const CITY = (([xs, zs]) => ({ x0: Math.min(...xs) - 50, x1: Math.max(...xs) + 50, z0: Math.min(...zs) - 50, z1: Math.max(...zs) + 50 }))([RING.P.map(p => p.x), RING.P.map(p => p.z)]);
export const inCity = (x, z, m = 0) => x > CITY.x0 - m && x < CITY.x1 + m && z > CITY.z0 - m && z < CITY.z1 + m;
export const RB = makeRoad(Array.from({ length: 24 }, (_, k) => [ROUND.x + ROUND.r * Math.cos(k * Math.PI / 12), 0, ROUND.z + ROUND.r * Math.sin(k * Math.PI / 12)]), true, 7.5, 0.05);
