// roads/mechanic.js - the mechanic's apron off the valley road (S). Uses: roads/core.
import { makeRoad } from './core.js';
// the mechanic: a workshop north of the valley road, 450 m east of home, on a concrete apron (open towards the road)
export const SHOP = { x: 3150, z: -1172 }; // the middle of its bay
export const S = makeRoad([[3150, 0, -1225], [3150, 0, -1205], [3150, 0, -1185], [3150, 0, -1165]], false, 9, 0.05);
