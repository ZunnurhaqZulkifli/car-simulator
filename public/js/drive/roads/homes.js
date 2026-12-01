// roads/homes.js - the homes (HOMES): each a garage, its drive and yard. Uses: roads/core, roads/kuantan, roads/karak.
import { makeRoad } from './core.js';
import { KP } from './karak.js';
import { KQ } from './kuantan.js';
// home: a driveway south off the valley road to the garage, and a yard round the house (only there to flatten the land)
export const HOME = { x: 2700, z: -1283 }; // the middle of the garage; its door faces north, down the drive
export const D = makeRoad([[2700, 0, -1229], [2700, 0, -1250], [2700, 0, -1270], [2700, 0, -1288]], false, 3, 0.05);
export const Y = makeRoad([[2709, 0, -1262], [2709, 0, -1281], [2709, 0, -1300]], false, 10, 0.05);
export const HOME2 = { x: -50875, z: -2404 }, HOMES = [HOME, HOME2]; // the second in Westhaven (below), laid out as the first
export const D2 = makeRoad([54, 33, 13, -5].map(z => [HOME2.x, 0, HOME2.z + z]), false, 3, 0.05);
export const Y2 = makeRoad([21, 2, -17].map(z => [HOME2.x + 9, 0, HOME2.z + z]), false, 10, 0.05);
export const HOME3 = { x: KQ.o[0] + KQ.home[0], z: KQ.o[1] + KQ.home[1], rot: KQ.home[2] };
export const HOME4 = (() => { const { r, i } = KP.safeHouse, L = r.L[i], p = r.P[i]; return { x: p.x + L.x * 44, y: p.y, z: p.z + L.z * 44, rot: Math.atan2(-L.x, -L.z) }; })();
export const homeAt = (H, lx, lz) => [H.x + lx * Math.cos(H.rot ?? 0) + lz * Math.sin(H.rot ?? 0), H.y ?? 0, H.z - lx * Math.sin(H.rot ?? 0) + lz * Math.cos(H.rot ?? 0)]; // a home's local spot in the world
export const D4 = makeRoad([39.5, 27, 13, -5].map(z => homeAt(HOME4, 0, z)), false, 3, 0.05), Y4 = makeRoad([21, 2, -17].map(z => homeAt(HOME4, 9, z)), false, 10, 0.05);
export const D3 = makeRoad([39.5, 27, 13, -5].map(z => homeAt(HOME3, 0, z)), false, 3, 0.05), Y3 = makeRoad([21, 2, -17].map(z => homeAt(HOME3, 9, z)), false, 10, 0.05);
HOMES.push(HOME3, HOME4);
export const homeSpot = h => { const [x, y, z] = homeAt(h, 0, 14); return { x, y, z, heading: h.rot ?? 0 }; }, HOME_SPOTS = HOMES.map(homeSpot); // on its drive, just out of the garage, facing down it
