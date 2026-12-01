// roads/carpark.js - the multi-storey car park (CP): decks, ramps, bays. Uses: roads/core, three.
import * as THREE from 'three';
import { makeRoad } from './core.js';
// the car park: a multi-storey on the avenue's corner with the ring road, in the city's first block north of home
// (CP, its decks x0-x1 by z0-z1). Five decks 4 m apart - the ground floor, three more and the open roof - and down their
// east side the ramp lane: one straight ramp a storey, from a deck's north end up to the next one's south end. So a car
// climbs a ramp, U-turns onto the deck, drives its length past the bays and U-turns onto the next ramp. In and out off
// the ring road through the ground floor's south wall, from door to the lane
export const CP = { x0: 2709, x1: 2744, z0: -991, z1: -921, h: 4, levels: 5, lane: 8, door: 2730 };
export const CP_DECKS = Array.from({ length: CP.levels }, (_, k) => makeRoad([[(CP.x0 + CP.x1) / 2, k * CP.h, CP.z0], [(CP.x0 + CP.x1) / 2, k * CP.h, CP.z1]], false, (CP.x1 - CP.x0) / 2, 0));
// each ramp flat for 9 m at either end, where the decks open onto it, and an S-curve between (11.5% at its steepest)
export const CP_RAMPS = Array.from({ length: CP.levels - 1 }, (_, k) => makeRoad(Array.from({ length: 24 }, (_, n) => {
  const z = CP.z1 - 0.5 - 3 * n;
  return [CP.x1 + CP.lane / 2, CP.h * (k + THREE.MathUtils.smoothstep(CP.z1 - 9 - z, 0, CP.z1 - CP.z0 - 18)), z];
}), false, CP.lane / 2, 0));
export const CP_ROADS = [...CP_DECKS, ...CP_RAMPS], inCarPark = (x, z) => x > CP.x0 && x < CP.x1 + CP.lane && z > CP.z0 && z < CP.z1;
// its bays, 2.5 by 5 m, on every deck: a row along the west wall, a double row down the middle and a row along the
// lane, between the cross aisles at the ends; out: the heading out of the bay, to its aisle
export const CP_BAYS = [];
for (let k = 0; k < CP.levels; k++) for (const [x, out] of [[CP.x0 + 2.5, 1], [CP.x0 + 15, -1], [CP.x0 + 20, 1], [CP.x1 - 2.5, -1]])
  for (let n = 0; n < 22; n++) CP_BAYS.push({ x, y: k * CP.h, z: CP.z0 + 8.75 + 2.5 * n, out: out * Math.PI / 2 });
