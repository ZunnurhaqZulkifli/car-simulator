// roads/uturns.js - the autobahn's U-turn flyovers. Uses: roads/core.
import { makeRoad } from './core.js';
// the U-turn flyovers: off a left lane, up alongside the autobahn to 7.3 m, a 26 m right-hander over both
// carriageways (its middle, mid, over the median), then down alongside the other side into its left lane. One lane;
// laid out for northbound traffic as [metres left of the autobahn's centre line, height, metres north of mid], and
// turned round (dir -1) for southbound. One between the links for northbound traffic; one 250 m past the fuel station
// for southbound traffic, back to it
export const UP = [[11.9, 0, -340], [16, 0, -280], [22, 0, -230], [26, 0, -190], [26, 1.2, -160], [26, 4, -120], [26, 6.4, -80], [26, 7.3, -45]];
export const uturn = (mid, dir) => Object.assign(makeRoad([...UP, ...Array.from({ length: 13 }, (_, k) => [26 * Math.cos(k * Math.PI / 12), 7.3, 26 * Math.sin(k * Math.PI / 12)]),
  ...UP.map(([o, y, z]) => [-o, y, z]).reverse()].map(([o, y, z]) => [2000 + dir * o, y, mid + dir * z]), false, 4.5, 0), { mid, dir });
export const UTURNS = [uturn(-150, 1), uturn(-3240, -1)];
