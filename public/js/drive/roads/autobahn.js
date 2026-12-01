// roads/autobahn.js - the autobahn oval (A): 3 lanes each way, its fuel stations. Uses: roads/core.
import { makeRoad, nearestSample } from './core.js';
// autobahn: ~17.1 km, 3 lanes each way - two 4.8 km straights joined by 1.2 km-radius bends (~4 m/s² at 250 km/h).
// Its eastern straight runs north along x 2000 from z -3600 (dead straight from -3300 to 900), past the second U-turn,
// the fuel stations, the valley road, its on-ramp, the first U-turn and the direct road
export const autobahnPts = [], BEND_R = 1200, XC = 2000 - BEND_R, Z0 = -3600, Z1 = Z0 + 4800; // the oval's middle: x XC
for (const s of [1, -1]) { // a straight, then the bend after it
  for (let k = 0; k < 16; k++) autobahnPts.push([XC + s * BEND_R, 0, s > 0 ? Z0 + k * 300 : Z1 - k * 300]);
  for (let i = 0; i < 13; i++) {
    const a = (s > 0 ? 0 : Math.PI) + i / 13 * Math.PI;
    autobahnPts.push([XC + BEND_R * Math.cos(a), 0, (s > 0 ? Z1 : Z0) + BEND_R * Math.sin(a)]);
  }
}
export const A = makeRoad(autobahnPts, true, 16.75, 0);
// the autobahn's fuel stations, [sample, side]: northbound 650 m past the start on its keep-left side, and southbound
// 650 m further north
export const A_STATIONS = [[nearestSample(A, 2000, -2650), 1], [nearestSample(A, 2000, -2000), -1]];
export const nearStation = (i, m, s) => A_STATIONS.some(([at, side]) => side === s && Math.abs(i - at) <= m); // (sample i within m of one on side s)
