// world/basement.js - the basement built (ugShell). Uses: roads, world/carpark, world/build, cars, config, render, world/lamps, three.
import './terrain.js'; // (after its top-level await, as when drive.html was one script)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PARKED } from '../cars/index.js';
import { CAR } from '../config.js';
import { scene } from '../render.js';
import { UG, UG_RAMPS, UG_BAYS, ugSpot } from '../roads/index.js';
import { setBatch, strip, solid, endBatch, setPiece } from './build.js';
import { GLOWS, POOLS, roadPool } from './lamps.js';
import { deckBox, deckWall } from './carpark.js';
setPiece('core'); // (world/build: the piece it's built in)
// the basement (UG), in the car park's concrete: a slab under every deck and one over the top under the land, the decks'
// outer and end walls; each ramp's floor, underside and walls - open onto the decks where it's flat, a deck's way on and
// off (the bottom deck's north end closed: no ramp on down) - the first one roofed from the garage, its walls standing a
// little over its roof where the land is cut open for it; white bay lines; tube lights under every slab and ramp. The
// floors (decks' and ramps') in the garage's dark grey, to stand out from the light walls in the dim light. The
// parked cars (all but the one being driven) are solid in their bays
export const ugShell = [], ugTubes = []; // its meshes: the chase camera stays on its side of them; the tubes' (drawn, not in the way)
{
  const { x0, x1, x2, z0, z1, h, levels } = UG, cx = (x1 + x2) / 2, cz = (z0 + z1) / 2, low = -levels * h - 0.28, back = z1 - 6;
  const CONC = 0xa9a69e, WALL = 0xd6d4ce, LINE = 0xeeeeee, FLOOR = 0x55585c, box = deckBox, wall = deckWall;
  setBatch(new Map());
  box(x2 - x1, 0.3, z1 - z0, cx, -0.4, cz, CONC); // over the top deck, under the land
  for (let k = 1; k <= levels; k++) {
    box(x2 - x1, 0.29, z1 - z0, cx, -k * h - 0.28, cz, CONC); // (its underside the ceiling below)
    box(x2 - x1, 0.01, z1 - z0, cx, -k * h + 0.01, cz, FLOOR);
    for (let n = 0; n <= 6; n++) box(5.8, 0.01, 0.12, x2 - 2.9, -k * h + 0.02, z0 + 9 + 3 * n, LINE);
  }
  wall(x2, z0, x2, z1, low, -0.1 - low); // the decks' east side and north end, and the south end across the lane too
  wall(x1, z1, x2, z1, low, -0.1 - low);
  wall(x0, z0, x2, z0, low, -0.1 - low);
  wall(x0, z1, x1, z1, low, -0.28 - low); // the lane's north end, under the garage floor
  wall(x1, z1 - 6, x1, z1, low, h); // and the bottom deck's side of it: no ramp on down
  for (const [k, r] of UG_RAMPS.entries()) { // (heading south: + is the lane's west side)
    const at = i => r.P[i].z, top = k ? h - 0.28 : h - 0.1, foot = k < levels - 1 ? -0.28 : -0.28 - h; // up to the ramp over it, or the first's own roof; the last's down to the floor
    strip(r, -2.6, 0.02, 2.6, 0.02, FLOOR);
    strip(r, -2.6, -0.28, 2.6, -0.28, CONC);
    strip(r, 2.6, foot, 2.6, top, WALL, i => !!k || at(i) < back + 0.5);
    strip(r, -2.59, foot, -2.59, top, WALL, i => at(i) < back + 0.5 && at(i) > z0 + 6.5); // (a hair off the decks' slabs, not through their faces)
    if (k) continue;
    for (const y of [h - 0.4, h - 0.1]) strip(r, -2.6, y, 2.6, y, CONC, i => at(i) < back + 0.5); // the cover
    for (const o of [2.6, -2.59]) strip(r, o, top, o, h + 0.2, WALL, i => at(i) < back + 0.5 && at(i) > UG.cover);
  }
  PARKED.forEach((C, n) => { // the parked cars
    if (C === CAR) return;
    const b = UG_BAYS[n], s = ugSpot(b, C.length), dx = Math.sin(b.out) * (C.length / 2 - 0.95), dz = Math.cos(b.out) * (C.length / 2 - 0.95);
    solid(s.x - dx, s.z - dz, s.x + dx, s.z + dz, 0.95, b.y, b.y + 1.5);
  });
  if (CAR.trailer) { solid(x0, back, x1, back, 0.2); box(x1 - x0, 0.16, 0.16, (x0 + x1) / 2, 2.3, back, 0xc8102e); } // a rig: the way down barred at the garage's back wall (the ramps are a car's width)
  const n0 = scene.children.length;
  endBatch();
  ugShell.push(...scene.children.slice(n0));
  // the tubes, as the car park's: their glow lights the car (by day too, down here) and, at night, the floor under them
  const lights = [], tube = (x, y, z) => { lights.push(new THREE.BoxGeometry(0.15, 0.06, 1.5).translate(x, y - 0.03, z)); GLOWS.push([x, y - 0.4, z, 40, 12, true]); }; // (dimmer than the car park's: the ceilings are low)
  for (let k = 1; k <= levels; k++) for (let n = 0; n < 5; n++) for (const x of [x1 + 4.6, x2 - 2.9]) {
    tube(x, k > 1 ? -(k - 1) * h - 0.28 : -0.4, z0 + 4 + 6.5 * n);
    POOLS.push([new THREE.Matrix4().makeScale(7, 1, 6).setPosition(x, -k * h + 0.15, z0 + 4 + 6.5 * n), 0.9, true]);
  }
  for (const [k, r] of UG_RAMPS.entries()) for (let i = 1; i < r.N; i += 2) if (k || r.P[i].z < back) tube(r.P[i].x, r.P[i].y + h - (k ? 0.28 : 0.4), r.P[i].z), roadPool(r, i, 0, 5, 6, 0.9, true);
  ugTubes.push(new THREE.Mesh(mergeGeometries(lights), new THREE.MeshBasicMaterial({ color: 0xfffbe8 })));
  scene.add(...ugTubes);
}
