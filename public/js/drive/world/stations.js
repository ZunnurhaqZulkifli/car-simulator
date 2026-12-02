// world/stations.js - fuel stations built (STATIONS). Uses: world/sites, world/lamps, world/merge, roads, three.
import * as THREE from 'three';
import { stationKey, A_STATIONS, A, SIDE } from '../roads/index.js';
import { floodlit, glowAt } from './lamps.js';
import { site, siteBox } from './sites.js';
import { mergeSite } from './merge.js';
import { setPiece, piece, STREAMED, at } from './build.js';
// fuel stations: canopy, two pump islands, a shop and a sign, on a site o m out from road r's sample i on side s
// (local +Z along the road, +X away from it): the autobahn's, and the roadside ones on their aprons. part: 'data' its
// place in STATIONS only, 'build' the station only (a streamed piece's, when it's built: world/build, at), 'all' both
export const away = (r, i, s) => Math.atan2(s * r.L[i].x, s * r.L[i].z); // turned so local +z points away from road r on side s
export const STATIONS = [];
export function fuelStation(r, i, s, o, part = 'all') {
  if (part === 'data') return void STATIONS.push({ x: r.P[i].x + r.L[i].x * s * o, y: r.P[i].y, z: r.P[i].z + r.L[i].z * s * o, key: stationKey(r, i, s, o) });
  const station = site(r.P[i].x + r.L[i].x * s * o, r.P[i].y, r.P[i].z + r.L[i].z * s * o, away(r, i, s) - Math.PI / 2);
  const sBox = (...a) => siteBox(station, ...a);
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(16, 0.8, 26), new THREE.MeshBasicMaterial({ color: 0xe6e6e6 })); // lit by its own lights
  canopy.position.y = 5.2;
  station.add(canopy);
  sBox(16.2, 0.3, 26.2, 0x1f9d55, 0, 5.3, 0);  // green band round its edge
  for (const x of [-5, 5]) for (const z of [-9, 9]) sBox(0.4, 5, 0.4, 0xdddddd, x, 2.5, z);
  for (const x of [-3, 3]) for (const z of [-5, 5]) { sBox(0.7, 1.7, 1.1, 0xf5f5f5, x, 0.85, z); sBox(0.72, 0.3, 1.12, 0x1f9d55, x, 1.55, z); } // pumps
  sBox(14, 4, 10, 0xd9cfbf, 15, 2, 0);         // shop
  sBox(0.1, 1.6, 8, 0x2a3440, 7.95, 1.7, 0);   // shop window
  sBox(0.3, 9, 0.3, 0xcccccc, -10, 4.5, 16);   // sign
  sBox(0.25, 2.4, 2.4, 0x1f9d55, -10, 8.6, 16);
  // lit: under the canopy, floodlights by the shop over the pumps' ends, and on the autobahn its ways in and out
  floodlit(station, [[9, -13, 0, -13], [9, 13, 0, 13], ...(o > 30 ? [[-13, -42, 0, -42], [-13, 42, 0, 42]] : [])],
    [[0, 0, 22, 32], [2, -14, 16, 12], [2, 14, 16, 12], ...(o > 30 ? [[-6, -42, 18, 26], [-6, 42, 18, 26]] : [])]);
  glowAt(station, [[-4, 4.7, -7, 120, 18], [4, 4.7, -7, 120, 18], [-4, 4.7, 7, 120, 18], [4, 4.7, 7, 120, 18]]); // under the canopy
  mergeSite(station);
  if (part === 'all') STATIONS.push({ x: station.position.x, y: station.position.y, z: station.position.z, key: stationKey(r, i, s, o) });
}
setPiece('core');
for (const [i, s] of A_STATIONS) fuelStation(A, i, s, 31);
for (const p of SIDE) if (p.fuel) { // (each its apron's piece: world/build)
  setPiece(p.apron.piece);
  if (STREAMED.has(piece)) fuelStation(p.r, p.i, p.s, 24, 'data'), at(piece, () => fuelStation(p.r, p.i, p.s, 24, 'build')); else fuelStation(p.r, p.i, p.s, 24);
}
