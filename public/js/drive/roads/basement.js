// roads/basement.js - the basement under home (UG): decks, ramps, a bay for every car. Uses: roads/homes, cars, roads/core, three.
import * as THREE from 'three';
import { PARKED } from '../cars/index.js';
import { makeRoad } from './core.js';
import { HOME } from './homes.js';
// the basement (UG): a car park under home, in through the garage's back wall. Down its west side the ramp lane: one
// ramp a storey, stacked as the car park's, each flat for 6 m at either end and an S-curve between (20% at its
// steepest), all heading south - the first from the garage floor, under a cover behind the garage. Beside it the decks
// (x1-x2 by z0-z1), 3.2 m apart: a car comes down a ramp, U-turns onto the deck, drives up it past the bays and U-turns
// onto the next ramp down. A level of six bays for every six drivable cars, and a spare level at the bottom. The aisle (x1 to
// the bays, 9.2 m) takes the longest car's full-lock U-turn (2 x wheelbase / tan MAX_STEER + its width, 7.8 m) with
// room either side, so a car turns round on a full deck too; the cross aisles at the ends (9 m) hold its nose's sweep
// (5.7 m) turning deck to ramp - the self-checks below hold both to the cars. (Home isn't turned: its own axes are the
// world's; z1 - 6 is the garage's back wall)
export const UG = { x0: HOME.x - 2.6, x1: HOME.x + 2.6, x2: HOME.x + 17.6, z0: HOME.z - 34.1, z1: HOME.z + 1.9, h: 3.2, levels: Math.ceil(PARKED.length / 6) + 1 };
export const deep = (pts, half) => { const r = makeRoad(pts, false, half, 0); return Object.assign(r, { P: r.curve.getSpacedPoints(r.N), under: true }); }; // (sampled again: makeRoad keeps a road over the plain)
export const UG_DECKS = Array.from({ length: UG.levels }, (_, k) => deep([[(UG.x1 + UG.x2) / 2, -(k + 1) * UG.h, UG.z1], [(UG.x1 + UG.x2) / 2, -(k + 1) * UG.h, UG.z0]], (UG.x2 - UG.x1) / 2));
export const rampY = (k, z) => -UG.h * (k + THREE.MathUtils.smoothstep(UG.z1 - 6 - z, 0, UG.z1 - UG.z0 - 12)); // (ramp k's floor at z)
export const UG_RAMPS = Array.from({ length: UG.levels }, (_, k) => deep(Array.from({ length: 13 }, (_, n) => {
  const z = UG.z1 - 3 * n;
  return [HOME.x, rampY(k, z), z];
}), 2.6));
export const UG_ROADS = [...UG_DECKS, ...UG_RAMPS], inBasement = (x, z, y) => x > UG.x0 && x < UG.x2 && z > UG.z0 && z < UG.z1 && y < -0.3;
// its bays, 3 by 5.8 m, six along each deck's east wall between the cross aisles at its ends - from the top level down,
// each car's in PARKED order, so the cars are near the garage and the spare ones at the bottom; out: the heading out of
// the bay, to the aisle (west). A car stands in one nose out, 25 cm in from the aisle
export const UG_BAYS = [];
for (let k = 1; k <= UG.levels; k++) for (let n = 0; n < 6; n++) UG_BAYS.push({ x: UG.x2 - 2.9, y: -k * UG.h, z: UG.z0 + 10.5 + 3 * n, out: -Math.PI / 2 });
export const ugSpot = (b, length) => ({ x: b.x + Math.sin(b.out) * (2.65 - length / 2), y: b.y, z: b.z + Math.cos(b.out) * (2.65 - length / 2), heading: b.out });
