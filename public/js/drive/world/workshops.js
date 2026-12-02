// world/workshops.js - workshops built (SHOPS). Uses: world/sites, world/lamps, world/merge, roads, world/stations, three.
import * as THREE from 'three';
import { SHOP, SIDE } from '../roads/index.js';
import { floodlit, glowAt } from './lamps.js';
import { site, siteBox } from './sites.js';
import { mergeSite } from './merge.js';
import { away } from './stations.js';
import { setPiece, piece, STREAMED, at } from './build.js';
// workshops: one wide bay open to the road, a lift, a tool chest and a sign, on a site with local +Z away from the
// road - the mechanic's north of the valley road, and the roadside ones on their aprons, 58 m out. part: as a fuel
// station's (world/stations.js) - 'data' its place in SHOPS only, 'build' the workshop only, 'all' both
export const SHOPS = [];
export function workshop(x, y, z, rot, part = 'all') {
  if (part === 'data') return void SHOPS.push({ x, z, rot });
  const shop = site(x, y, z, rot);
  const wBox = (...a) => siteBox(shop, ...a);
  const WALL = 0xc9ccd1;
  wBox(14, 0.05, 12, 0x5e6266, 0, 0.03, 0);                        // floor
  for (const x of [-7, 7]) wBox(0.3, 5, 12, WALL, x, 2.5, 0);      // side walls
  wBox(14.3, 5, 0.3, WALL, 0, 2.5, 6);                             // back wall
  wBox(14.3, 1, 0.3, 0x1c4f8a, 0, 4.5, -6);                        // over the door, in the sign's blue
  wBox(15, 0.3, 13, 0x3a3d42, 0, 5.15, 0);                         // roof
  for (const x of [-2.4, 2.4]) wBox(0.35, 3.4, 0.35, 0xd0302a, x, 1.7, 1); // two-post lift
  wBox(5.2, 0.25, 0.35, 0xd0302a, 0, 3.5, 1);
  wBox(1.6, 1.1, 0.6, 0xc0392b, -5.6, 0.55, 4.8);                  // tool chest
  wBox(0.08, 0.03, 9, 0xf2c200, -3.4, 0.06, -1.5); wBox(0.08, 0.03, 9, 0xf2c200, 3.4, 0.06, -1.5); // bay lines
  wBox(4, 0.05, 1.2, 0xfffbe8, 0, 4.98, 0, THREE.MeshBasicMaterial); // ceiling light
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = 512; c.height = 64;
  g.fillStyle = '#1c4f8a'; g.fillRect(0, 0, 512, 64);
  g.fillStyle = '#fff'; g.font = 'bold 44px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('MECHANIC  ·  SERVICE', 256, 34);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(8, 1), new THREE.MeshBasicMaterial({ map: Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace }) }));
  sign.position.set(0, 4.5, -6.16);
  sign.rotation.y = Math.PI; // faces the road
  shop.add(sign);
  floodlit(shop, [[-8.5, -7, -4, -14], [8.5, -7, 4, -14]], [[0, -14, 20, 14], [0, 0, 13, 11]]); // the apron, and the bay
  glowAt(shop, [[0, 4.9, 0, 100, 14]]);
  mergeSite(shop);
  if (part === 'all') SHOPS.push({ x, z, rot });
}
setPiece('core');
workshop(SHOP.x, 0, SHOP.z, 0);
for (const p of SIDE) if (!p.fuel) { // (each its apron's piece: world/build)
  setPiece(p.apron.piece);
  const w = [p.r.P[p.i].x + p.r.L[p.i].x * 58 * p.s, p.r.P[p.i].y, p.r.P[p.i].z + p.r.L[p.i].z * 58 * p.s, away(p.r, p.i, p.s)];
  if (STREAMED.has(piece)) workshop(...w, 'data'), at(piece, () => workshop(...w, 'build')); else workshop(...w);
}
