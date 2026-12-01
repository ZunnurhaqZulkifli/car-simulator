// countries/de/world/ring.js - the Nordschleife built: asphalt, lines, kerbs, verges, Armco; the pit lane, its wall and apron; the start / finish line and the pit garages. Uses: countries/de/roads, world/build, world/sites.
import { NR, RIG, NPL, NR_PIT } from '../roads/nordschleife.js';
import { nearestSample } from '../../../roads/core.js';
import { strip, paint, setPiece } from '../../../world/build.js';
import { startLine, site, pitGarages } from '../../../world/sites.js';
// the Nordschleife: asphalt, white edge lines, red and white kerbs through the corners, grass verges, skirts down into
// the ditch, Armco either side - on the left, along the pits, concrete out to the pit lane instead, and a wall between
// them. The pit lane: asphalt, white edges, concrete in front of the garages; the start / finish line across the track
// from the team's garage
setPiece('ring');
{
  const TURN = Array.from({ length: NR.N }, (_, i) => { // 1 bending left here, -1 right, 0 straight (or wider than 300 m)
    const a = NR.P[i + 1], b = NR.P[(i + 2) % NR.N], k = ((b.x - a.x) * NR.L[i].x + (b.z - a.z) * NR.L[i].z) / Math.hypot(b.x - a.x, b.z - a.z);
    return Math.abs(k) > 4.5 / 300 ? Math.sign(k) : 0;
  });
  const pits = (i, m) => Math.abs(i - RIG) <= m; // within m samples of the line: the pit lane leaves and joins 130 out
  strip(NR, -4.75, 0.01, 4.75, 0.01, 0x333336);
  for (const s of [1, -1]) {
    paint(NR, s * 4.5, 0.25);
    strip(NR, s * 4.75, 0.015, s * 6, 0.015, 0xd11f1f, i => TURN[i] && i % 2 === 0); // kerbs
    strip(NR, s * 4.75, 0.015, s * 6, 0.015, 0xf2f2f2, i => TURN[i] && i % 2 === 1);
    strip(NR, s * 4.75, 0.006, s * 8.5, 0.006, 0x557a45, i => s < 0 || !pits(i, 100));
    strip(NR, s * 8.5, -2.5, s * 8.5, 0.006, 0x4a6a3c, i => s < 0 || !pits(i, 130));
    strip(NR, s * 8, 0, s * 8, 0.75, 0x9aa0a6, i => s < 0 || !pits(i, 130));
  }
  strip(NR, 4.75, 0.006, 20, 0.006, 0xa9a69e, i => pits(i, 100));
  strip(NR, 13, 0, 13, 1.1, 0xd6d6d0, i => pits(i, 80)); // the pit wall
  strip(NPL, -6, 0.012, 6, 0.012, 0x38383a);
  for (const s of [1, -1]) paint(NPL, s * 5.7, 0.2);
  strip(NPL, 6, 0.008, 13.5, 0.008, 0xa9a69e, i => pits(nearestSample(NR, NPL.P[i].x, NPL.P[i].z), 85));
  startLine(site(NR.P[RIG].x, NR.P[RIG].y, NR.P[RIG].z, NR_PIT.rot), 9.5);
  pitGarages(site(NR_PIT.x, NR_PIT.y, NR_PIT.z, NR_PIT.rot));
}
