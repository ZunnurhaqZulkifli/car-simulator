// countries/de/checks.js - Germany's collision self-checks: a car anywhere in the Nordschleife's lanes or on its pit lane touches nothing (its Armco, the pit wall, the garages, the forest). Uses: countries/de/roads, physics/collide, world/solids.
import '../../world/solids.js'; // (after the world's solids - and the land's await before them)
import { NR, NPL } from './roads/nordschleife.js';
import { collide } from '../../physics/collide.js';
for (const [r, lanes, name] of [[NR, [-2.4, 2.4], 'Nordschleife'], [NPL, [0], 'Ring pit lane']]) for (const o of lanes) {
  for (let i = 0; i < r.N; i++) {
    const t = r.curve.getTangentAt(i / r.N), x = r.P[i].x + r.L[i].x * o, z = r.P[i].z + r.L[i].z * o, c = { x, z, y: r.P[i].y, heading: Math.atan2(t.x, t.z) };
    collide(c);
    console.assert(c.x === x && c.z === z, 'the lane should be clear', name, o, i);
  }
}
