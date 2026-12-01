// roads/fuel.js - fuel: every station's lay-by and tanker bay (FUEL_SITES), the house's tanker loop (HT). Uses: 9 files of roads/, config, three.
import * as THREE from 'three';
import { placeKey } from '../config.js';
import { bayAt, nearestSample, makeRoad } from './core.js';
import { A_STATIONS, A } from './autobahn.js';
import { k1Loop } from './links.js';
import { W } from './westhaven.js';
import { KP, KK } from './karak.js';
import { KUANTAN_STREETS } from './kuantan.js';
import { HOME } from './homes.js';
import { SIDE, JSIDE } from './roadside.js';
import { JRNR } from './johor.js';
// the rest-and-service areas: fuel either side, a workshop 120 m on each side (as the west road's)
export const RNR = ['sempahRR', 'bentongRR', 'temerlohRR', 'gambangRR', 'kuantanRR'].filter(n => KP[n]).map(n => ({ n, ...KP[n] }));
// a fuel station's place in the fuel tanks (/tanks/station:<x>,<z>, placeKey's): where its canopy stands, o m out from road r's sample i on side s
export const stationKey = (r, i, s, o) => placeKey(`station:${Math.round(r.P[i].x + r.L[i].x * s * o)},${Math.round(r.P[i].z + r.L[i].z * s * o)}`);
// where the fuel tanker unloads. At home: a loop off the valley road east of the drive, as the depot's (in off the
// eastbound lane, both turns to the left, 14 m wide on 22 m bends), down the house's east side, where the rig stands in
// its bay (HOME_BAY, its middle there) to unload into the house's tank. At every fuel station: a lay-by on its side of the
// road - in from the outer lane, along a bay at ob out from the road's middle, back out, the way its traffic goes - and the
// station's tanks, one for each fuel, behind the bay (drawn below). On a forecourt the bay's before the canopy, between
// it and the floodlights by the way in (past it the station's sign stands in the way); by a roadside apron, past it just
// off the asphalt (in Kuantan before it: past two of them a lamp or a building stands in the way)
export const HT = k1Loop(2716, 2824, -1320);
export const HOME_BAY = bayAt(HT, nearestSample(HT, 2738, HOME.z));
export const FUEL_SITES = [...A_STATIONS.map(([i, s]) => [A, i, s, 31]), ...SIDE.filter(p => p.fuel).map(p => [p.r, p.i, p.s, 24]),
  ...[1, -1].map(s => [W, W.iS, s, 31]), ...RNR.flatMap(p => [1, -1].map(s => [p.r, p.i, s, p.r === KK ? 31 : 27])),
  ...JSIDE.filter(p => p.fuel).map(p => [p.r, p.i, p.s, 24]), ...JRNR.flatMap(p => [1, -1].map(s => [p.r, p.i, s, 27]))].map(([r, i, s, o]) => { // (the Johor run's last: its towns', its rest areas')
  const e = r.asph ? r.asph(i) : r === A || (r === W && W.auto(i)) ? 16.75 : r === W ? 7.6 : r.half, court = o > 24; // (its asphalt's edge; a forecourt, or an apron)
  const oIn = Math.max(2.25, e - 3.5), ob = court ? Math.max(e + 5, o - 8.5) : e + 3.5, before = court || KUANTAN_STREETS.includes(r) || !!r.town;
  const [a0, a1, a2, a3, ab] = court ? [-66, -42, -6, 18, -20] : before ? [-78, -42, -12, 18, -32] : [-18, 12, 42, 78, 32]; // (m along: in, the bay's straight, out; ab: the rig's middle in the bay)
  const at = (a, off) => { // a m along the way its traffic goes, off m out
    const j = THREE.MathUtils.clamp(i + s * Math.round(a / 3), 0, r.N), o2 = off ?? oIn + (ob - oIn) * (a < a1 ? THREE.MathUtils.smoothstep(a, a0, a1) : 1 - THREE.MathUtils.smoothstep(a, a2, a3));
    return [r.P[j].x + r.L[j].x * s * o2, r.P[j].y + (r.bank ? r.bank[j] * s * o2 : 0), r.P[j].z + r.L[j].z * s * o2];
  };
  const lane = Object.assign(makeRoad(Array.from({ length: (a3 - a0) / 6 + 1 }, (_, k) => at(a0 + 6 * k)), false, 3.5, 0.05), { asph: () => 3.5, run: r.run }); // (asph: the run's rails open beside it)
  return { r, i, s, o, ob, oIn, at, lane, ends: [a0, a3], tanks: court ? -32 : ab, key: stationKey(r, i, s, o), bay: bayAt(lane, nearestSample(lane, at(ab)[0], at(ab)[2])) }; // (the bay: where the rig's middle stands; tanks: m along to the tanks' middle)
});
