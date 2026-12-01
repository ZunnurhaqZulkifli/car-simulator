// roads/links.js - the valley road (K1) and the direct road (K2) between the autobahn and the mountain; loops off the valley road. Uses: roads/core.
import { makeRoad, nearestSample } from './core.js';
// links (two lanes, both ways), each leaving the autobahn's eastern straight from its northbound left lane:
//   valley road: east past home to the mountain loop's first straight, which it meets from the west at a T-junction
//   direct road: from the loop's first hairpin straight down the hillside to the autobahn
export const K1 = makeRoad([[2012, 0, -1600], [2025, 0, -1450], [2070, 0, -1330], [2160, 0, -1260], [2300, 0, -1235], [3000, 0, -1230],
  [3800, 0, -1230], [4250, 0, -1190], [4440, 0, -1060], [4520, 0, -900], [4570, 0, -790], [4610, 0, -740], [4646, 0, -715]], false, 5.6);
export const K2 = makeRoad([[3972, 41.5, 230], [3940, 40.5, 231], [3800, 37, 236], [3500, 29, 250], [3200, 21, 270], [2900, 12, 300],
  [2650, 5, 330], [2450, 1, 360], [2280, 0, 400], [2140, 0, 450], [2060, 0, 520], [2025, 0, 620], [2013, 0, 760], [2012, 0, 860]], false, 5.6);
export const EXIT1 = { x: 2017, z: -1400 }, EXIT2 = { x: 2017, z: 650 }; // where they leave the autobahn
// the on-ramp, the way from home onto the autobahn: off the valley road's westbound lane at x 2480, a 324 m left-hander
// round to alongside the northbound carriageway, then into its left lane - with the traffic going its way, 200 m
// before the U-turn's slip road leaves for southbound. One lane
export const k1At = (x, o) => { const i = nearestSample(K1, x, -1232); return [K1.P[i].x + K1.L[i].x * o, 0, K1.P[i].z + K1.L[i].z * o]; };
export const atK2 = K2.P[nearestSample(K2, 2700, 320)];
// the fuel depot, where the fuel tanker (to come) loads: a drive-through loop off the valley road between the autobahn
// and home - in off the eastbound lane, down, along under the loading gantry and back up onto it, both turns to the left
// so a tanker crosses no one. 14 m wide on 22 m bends: a 16.5 m articulated tanker's swept path (12.5 m outer turning
// radius, 5.3 m inner) fits with room either side (the self-check below). TDA is the bunded tank farm beside it
export const k1Loop = (x0, x1, zb) => { // (off the eastbound lane at x0, back on at x1, its far side along zb)
  const R = 22, [sx, , sz] = k1At(x0, 2.25), [ex, , ez] = k1At(x1, 2.25), xe = sx + R, xx = ex - R;
  const arc = (cx, cz, a0, a1) => Array.from({ length: 7 }, (_, k) => [cx + R * Math.sin(a0 + (a1 - a0) * k / 6), 0, cz + R * Math.cos(a0 + (a1 - a0) * k / 6)]);
  return makeRoad([...arc(sx, sz - R, 0, Math.PI / 2), [xe, 0, (sz - R + zb + R) / 2], ...arc(xe + R, zb + R, -Math.PI / 2, -Math.PI),
    ...[0.25, 0.5, 0.75].map(f => [xe + R + (xx - xe - 2 * R) * f, 0, zb]), ...arc(xx - R, zb + R, Math.PI, Math.PI / 2), [xx, 0, (zb + R + ez - R) / 2], ...arc(ex, ez - R, -Math.PI / 2, 0)], false, 7, 0.05);
};
