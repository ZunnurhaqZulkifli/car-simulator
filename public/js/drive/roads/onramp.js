// roads/onramp.js - the on-ramp from the valley road onto the autobahn (ON). Uses: roads/core, roads/links.
import { makeRoad } from './core.js';
import { k1At } from './links.js';
export const ON = makeRoad([k1At(2480, -2.25), k1At(2430, -6), k1At(2390, -11),
  ...Array.from({ length: 7 }, (_, k) => [2350 - 324 * Math.sin(k * Math.PI / 12), 0, -1222 + 324 * (1 - Math.cos(k * Math.PI / 12))]),
  [2026, 0, -860], [2022, 0, -820], [2016, 0, -770], [2011.9, 0, -710], [2011.9, 0, -680]], false, 5, 0.05);
