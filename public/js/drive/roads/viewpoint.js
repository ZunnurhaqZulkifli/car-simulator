// roads/viewpoint.js - the summit's viewpoint lay-by (V). Uses: roads/core, roads/mountain.
import { nearestSample, makeRoad } from './core.js';
import { M } from './mountain.js';
// the viewpoint: a lay-by on the loop's left at the summit, 14 m out from its centre line, looking south
export const IV = nearestSample(M, 4950, 1790);
export const V = makeRoad(Array.from({ length: 11 }, (_, k) => {
  const i = IV - 25 + k * 5;
  return [M.P[i].x + M.L[i].x * 14, M.P[i].y, M.P[i].z + M.L[i].z * 14];
}), false, 8.5, 0.05);
