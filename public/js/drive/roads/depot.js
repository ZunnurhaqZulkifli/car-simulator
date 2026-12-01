// roads/depot.js - the fuel depot's loop (TD) and tank farm, where the tanker loads. Uses: roads/links, roads/core.
import { makeRoad, nearestSample } from './core.js';
import { k1Loop } from './links.js';
export const TD = k1Loop(2270, 2462, -1310);
export const TDA = makeRoad([[2316, 0, -1346], [2416, 0, -1346]], false, 27, 0.05);
// the hook for the fuel tanker to come (no truck or transfer yet): road, its loop (in off the valley road's eastbound
// lane at sample 0, out onto it at road.N); bays, where a tanker stands to load under the gantry (heading along the
// loop, o m left of its line at sample s); tanks, the storage it loads from
export const TANKER_DEPOT = (() => {
  const s = nearestSample(TD, 2366, -1310), t = TD.curve.getTangentAt(s / TD.N);
  return { road: TD, bays: [3.5, -3.5].map(o => ({ x: TD.P[s].x + TD.L[s].x * o, y: TD.P[s].y, z: TD.P[s].z + TD.L[s].z * o, heading: Math.atan2(t.x, t.z), s, o })),
    tanks: [2335, 2366, 2397].map(x => ({ x, z: -1348, r: 7, h: 11 })) };
})();
