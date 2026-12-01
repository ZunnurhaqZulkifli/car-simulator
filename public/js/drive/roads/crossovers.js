// roads/crossovers.js - the crossovers and the west interchange (XK, XW, KS, WS, NW), the closed lanes. Uses: roads/core, roads/links, roads/westhaven, roads/westlink.
import { beside, ramp, bez, unit, run } from './core.js';
import { K1 } from './links.js';
import { W } from './westhaven.js';
import { K3 } from './westlink.js';
export const xk = beside(K1, 180, 96, -2.25, -14.25, 132), xw = beside(W, 212, 124, -5.45, -19.45, 160), ks = beside(K3, 197, 185, -2.25, -4, 185);
export const XK = ramp([...xk, ...bez(xk.at(-1), unit(xk.at(-2), xk.at(-1)), [1975, -1525], [0, -1], 70, 9), [1975, -1600], [1975, -1690],
  ...bez([1975, -1690], [0, -1], [1988.1, -1835], [0, -1], 55, 6), [1988.1, -1865]], [30, 230], [330, 180], 4.5);
export const XW = ramp([...xw, ...bez(xw.at(-1), unit(xw.at(-2), xw.at(-1)), [-376, -835], [0, 1], 75, 10), [-376, -770], [-376, -700],
  ...bez([-376, -700], [0, 1], [-388.1, -565], [0, 1], 55, 6), [-388.1, -535]], [30, 230], [320, 165], 4.5);
export const KS = ramp([...ks, ...Array.from({ length: 12 }, (_, j) => { // a left-hander round to beside XK's way down, then into it
  const a = (j + 1) / 12 * Math.PI / 2, [x, z] = ks.at(-1), R = 1962 - x;
  return [x + R * Math.sin(a), z - R * (1 - Math.cos(a))];
}), [1962, -1690], ...bez([1962, -1690], [0, -1], [1978.5, -1772], unit([1975, -1740], [1981, -1790]), 30, 5)], null, null, 5);
export const ws = beside(W, 330, 246, -5.45, -13, 290);
export const WS = ramp([...ws, ...bez(ws.at(-1), unit(ws.at(-2), ws.at(-1)), [-426, -1440], [0, -1], 165, 12), [-426, -1480],
  ...bez([-426, -1480], [0, -1], [-411.9, -1610], [0, -1], 50, 6), [-411.9, -1640]], null, null, 5);
export const nwDown = [[-445, -120], [-445, -400], [-443, -640], ...beside(W, 72, 132, 22, 5.45, 128)], nwFall = run([[-445, -60], ...nwDown]);
export const NW = ramp([[-388.1, -300], ...bez([-388.1, -300], [0, 1], [-355, -190], [0, 1], 45, 8), [-355, -120],
  ...Array.from({ length: 13 }, (_, k) => [-400 + 45 * Math.cos(k * Math.PI / 12), -60 + 45 * Math.sin(k * Math.PI / 12)]), ...nwDown], [60, 240], [nwFall, nwFall - 240], 4.5);
export const CLOSED = [[K1, 150], [K3, 160], [W, W.iC]]; // [road, sample]: its way -1 lanes closed from there on (to sample 0)
