// roads/bypass.js - the Ring bypass (BP1, BP2). Uses: roads/core, roads/links, roads/nordschleife.
import { makeRoad, edgeOf } from './core.js';
import { K1, K2 } from './links.js';
import { NA } from './nordschleife.js';
export const BP1 = makeRoad([edgeOf(K1, 3650, -1230, [3650, 0, 0]), [3650, 0, -1150], [3655, 5, -800], [3660, 14, -400], [3655, 24, -50], edgeOf(K2, 3650, 243, [3650, 0, -1230])], false, 5.6);
export const BP2 = makeRoad([edgeOf(K2, 3650, 243, [3650, 0, 1000]), [3645, 50, 500], [3625, 80, 900], [3615, 110, 1300], [3645, 140, 1700], [3800, 170, 2100],
  [4100, 200, 2450], [4400, 225, 2650], edgeOf(NA, 4700, 2750, [4400, 0, 2650], 45), edgeOf(NA, 4700, 2750, [4400, 0, 2650])], false, 5.6); // (its last 45 m square to the Ring road: a slanted end left a notch beside its mouth)
