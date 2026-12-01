// world/depot.js - the fuel depot built, the tanker bays' tanks. Uses: roads, world/build, world/sites, world/lamps, world/merge, three.
import * as THREE from 'three';
import { TANKER_DEPOT, TD, TDA, HOME_BAY, HT, FUEL_SITES } from '../roads/index.js';
import { strip, paint, solid, setBatch, endBatch, setPiece } from './build.js';
import { glowAt, floodlit } from './lamps.js';
import { site, siteBox } from './sites.js';
import { mergeSite } from './merge.js';
setPiece('core'); // (world/build: the piece it's built in)
// the fuel depot: the loop in asphalt (as the valley road it leaves), white edge lines clear of the valley road, a concrete
// pad and yellow-lined bays under the gantry - a canopy on four columns, a loading island between the bays with an arm
// over each - the tank farm's concrete, three tanks inside a bund wall, a pipe bridge from them over to the island, and
// the depot's sign by the way in
{
  const D = TANKER_DEPOT, bay = D.bays[0].s, under = i => Math.abs(i - bay) <= 5;
  strip(TD, -7, 0.012, 7, 0.012, 0x3a3a3c);
  for (const s of [1, -1]) paint(TD, s * 6.6, 0.15, i => i > 9 && i < TD.N - 9);
  strip(TD, -7, 0.014, 7, 0.014, 0x9a968e, under);
  for (const o of [6.2, 1.1, -1.1, -6.2]) strip(TD, o - 0.06, 0.022, o + 0.06, 0.022, 0xf2c200, under);
  strip(TDA, -27, 0.012, 27, 0.012, 0x8c8880);
  const g = site(TD.P[bay].x, 0, TD.P[bay].z, D.bays[0].heading - Math.PI / 2); // (local +x along the loop, +z its right)
  siteBox(g, 28, 0.8, 18, 0xeeeeea, 0, 6.8, 0, THREE.MeshBasicMaterial); // the canopy (lit by its own lights)
  siteBox(g, 28.4, 0.3, 18.4, 0xf2a900, 0, 6.35, 0);
  for (const x of [-11, 11]) for (const z of [-8.3, 8.3]) siteBox(g, 0.5, 6.4, 0.5, 0xdddddd, x, 3.2, z);
  siteBox(g, 22, 0.35, 1.6, 0xd4d2cc, 0, 0.175, 0); // the island
  for (const x of [-5, 5]) {
    siteBox(g, 0.6, 5, 0.6, 0x8a8f96, x, 2.5, 0);
    for (const z of [-1.9, 1.9]) siteBox(g, 0.3, 0.3, 2.8, 0x2f6fb3, x, 4.6, z); // a loading arm over each bay
  }
  siteBox(g, 0.5, 0.5, 34, 0x8a8f96, 0, 5.2, -21); // the pipe bridge, from the middle tank over the left bay to the island
  siteBox(g, 0.4, 5, 0.4, 0x8a8f96, 0, 2.5, -8.6);
  glowAt(g, [[-6, 6.3, 0, 120, 18], [6, 6.3, 0, 120, 18]]);
  mergeSite(g);
  const farm = site(2366, 0, -1346, 0), steel = new THREE.MeshLambertMaterial({ color: 0xe4e4df }), roof = new THREE.MeshLambertMaterial({ color: 0xb9bcc0 });
  for (const k of D.tanks) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(k.r, k.r, k.h, 32), steel), top = new THREE.Mesh(new THREE.ConeGeometry(k.r + 0.2, 1.4, 32), roof);
    tank.position.set(k.x - 2366, k.h / 2, k.z + 1346);
    top.position.set(k.x - 2366, k.h + 0.7, k.z + 1346);
    farm.add(tank, top);
    solid(k.x, k.z, k.x, k.z, k.r, -1, k.h + 1.4);
  }
  for (const [w, d, x, z] of [[96, 0.4, 0, 26], [96, 0.4, 0, -26], [0.4, 52, 48, 0], [0.4, 52, -48, 0]]) siteBox(farm, w, 1.2, d, 0xc4c1b9, x, 0.6, z); // the bund
  mergeSite(farm);
  const c = document.createElement('canvas'), cg = c.getContext('2d');
  c.width = 512; c.height = 160;
  cg.fillStyle = '#f2a900'; cg.fillRect(0, 0, 512, 160);
  cg.fillStyle = '#1b1b1d'; cg.textAlign = 'center'; cg.font = 'bold 64px system-ui, sans-serif'; cg.fillText('FUEL DEPOT', 256, 78);
  cg.font = '600 34px system-ui, sans-serif'; cg.fillText('Tankers only - loading bays', 256, 130);
  const [sx, , sz] = [TD.P[0].x + 7, 0, TD.P[0].z - 24], board = site(sx, 0, sz, 0); // (inside the way in's bend, facing the valley road)
  for (const x of [-2.4, 2.4]) siteBox(board, 0.15, 2.6, 0.15, 0x9aa0a6, x, 1.3, 0);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.75), new THREE.MeshLambertMaterial({ map: Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace }) }));
  face.position.set(0, 2.9, 0.1);
  board.add(face);
  mergeSite(board);
}

// the fuel tanker's bays. Tanks, one for each fuel (FUELS' colours, a band near the top), standing in a row on a
// concrete plinth (down to the land, wherever it falls away) along a bay, with a fill point by it: five from x0 to x1
// (local +x along the bay, +z towards it), radius rad, h tall
export const FUEL_BANDS = [0xffcc33, 0x34c759, 0xff5fa2, 0x5ac8fa, 0x3a3d42]; // (RON 95, 98, 102, E85, diesel: as FUELS)
export function tankRow(g, x0, x1, z, rad, h) {
  const steel = 0xe4e4df;
  siteBox(g, x1 - x0 + 2 * rad + 1.5, 2.3, 2 * rad + 1.5, 0xb8b5ad, (x0 + x1) / 2, -1, z);
  FUEL_BANDS.forEach((band, k) => {
    const x = x0 + (x1 - x0) * k / 4, tank = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, h, 24), new THREE.MeshLambertMaterial({ color: steel }));
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(rad + 0.03, rad + 0.03, Math.min(0.8, h / 5), 24), new THREE.MeshLambertMaterial({ color: band }));
    tank.position.set(x, 0.15 + h / 2, z); ring.position.set(x, 0.15 + h * 0.8, z);
    g.add(tank, ring);
    const p = g.localToWorld(new THREE.Vector3(x, 0, z));
    solid(p.x, p.z, p.x, p.z, rad, p.y - 1, p.y + h);
  });
  siteBox(g, 1.6, 1.3, 0.7, 0x8a8f96, (x0 + x1) / 2, 0.8, z + rad + 1.1); // the fill point, facing the bay
  FUEL_BANDS.forEach((band, k) => siteBox(g, 0.18, 0.18, 0.1, band, (x0 + x1) / 2 - 0.5 + 0.25 * k, 1.15, z + rad + 1.46)); // its five couplings
}
{
  const b = HOME_BAY, under = i => Math.abs(i - b.i) <= 3;
  setBatch(new Map());
  strip(HT, -7, 0.012, 7, 0.012, 0x3a3a3c);
  for (const s of [1, -1]) paint(HT, s * 6.6, 0.15, i => i > 9 && i < HT.N - 9);
  strip(HT, -2.2, 0.014, 2.2, 0.014, 0x9a968e, under);
  for (const o of [2, -2]) strip(HT, o - 0.06, 0.022, o + 0.06, 0.022, 0xf2c200, under);
  const g = site(b.x - 11, 0, b.z, Math.PI / 2); // (beside the bay, between it and the house: local +x along it (south), +z east, towards it)
  g.updateMatrixWorld();
  for (const [w, d, x, z] of [[17, 0.3, 0, 2.4], [17, 0.3, 0, -2.4], [0.3, 5.1, 8.5, 0], [0.3, 5.1, -8.5, 0]]) siteBox(g, w, 0.6, d, 0xc4c1b9, x, 0.3, z); // a little bund round the house's tanks
  tankRow(g, -6, 6, -0.4, 0.65, 1.3); // (1,500 L each)
  floodlit(g, [[-8, -3, -2, 3]], [[0, 0, 18, 10]]);
  mergeSite(g);
}
for (const f of FUEL_SITES) {
  setPiece(f.lane.piece); // (each lay-by its piece's: the batch's squares by theirs)
  const { lane, bay, ob } = f, under = i => Math.abs(i - bay.i) <= 4, drawn = (o1, y1, o2, y2, c, on) => strip(lane, o1, y1, o2, y2, c, on);
  drawn(-3.5, 0.016, 3.5, 0.016, 0x3a3a3c);
  drawn(3.5, -6, 3.5, 0.016, 0x5f574d); // (a skirt down its outer edge to the land)
  paint(lane, 3.2, 0.15, i => i > 2 && i < lane.N - 2);
  drawn(-2.2, 0.018, 2.2, 0.018, 0x9a968e, under);
  for (const o of [2, -2]) drawn(o - 0.06, 0.026, o + 0.06, 0.026, 0xf2c200, under);
  const [x, y, z] = f.at(f.tanks, ob + 6.5), [ax, , az] = f.at(f.tanks + 4, ob + 6.5), g = site(x, y, z, Math.atan2(ax - x, az - z) - Math.PI / 2); // (local +x along, the way its traffic goes; +z away from the road)
  g.updateMatrixWorld();
  tankRow(g, -8, 8, 0, 1.4, 7.2); // (each ~44,000 L)
  mergeSite(g);
}
endBatch();
