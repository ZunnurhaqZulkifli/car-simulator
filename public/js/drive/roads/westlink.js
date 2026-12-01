// roads/westlink.js - the west link from the autobahn to Midtown (K3). Uses: roads/core.
import { makeRoad } from './core.js';
export const K3 = makeRoad([[1988, 0, -1000], [1975, 0, -1150], [1930, 0, -1270], [1840, 0, -1340], [1700, 0, -1365], [1600, 0, -1360], [1530, 0, -1330],
  [1505, 0, -1290], [1500, 0, -1258]], false, 5.6);
export const EXIT3 = { x: 1983, z: -1180 };
