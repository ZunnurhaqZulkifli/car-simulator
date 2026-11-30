# tools/towns

The base world's grid towns in `public/drive.html` (the City, Midtown, Southgate, Westhaven) are planned square and laid out
organically: each is `townOf(X, Z, plan, bend, r)`.

- **X, Z:** its block lines, unevenly spaced; the outer ones are its ring road, its corners rounded at `r` (80 m in the
  city, 150 m elsewhere).
- **plan** (`townPlan`):
  - `jog`: `{'j,k': dz}` moves z-line `j`'s stretch in column `k` by `dz` m, so cross streets stagger into pairs of
    T-junctions.
  - `drop`: `'x,k,j'` / `'z,j,k'` leaves a stretch out (T-junctions, a longer block, a footpath where the street was). An
    x-stretch can go only where both z-lines at its ends cross straight over, or its street would end in an L. The page
    asserts that on load.
  - `skip` / `round`: the city's avenue (built on its own, as AV) and the roundabout.
- **bend** (`bender`): a smooth displacement, two octaves of Perlin noise (75 m / 780 m and 12 m / 320 m), applied to
  every street, building, landmark, footprint (`solid` while `solidBend` is set) and park tree. Pins hold it:
  - `[x, z, r0, rho]` stays still within `r0` and eases out over `rho`. Used where something rigid joins: the car park
    corner, the Gombak link, the bridge's ends, the west road's end, Westhaven home.
  - `[x, z, r0, rho, 1]` floats: the area moves rigidly with the town. Used for the roundabout, the stadium, the museum,
    the sphere and the cathedral, so their blocks keep their shape.

BV, AR, the street north of Midtown and K3's end follow the bend where they meet a town. Junctions (`JUNCTIONS`) are the
plan's nodes, bent, each carrying its streets' directions (`grid`) for the rounded kerbs, which handle any angle.
Buildings are laid out 12 m in from the centre lines. A building whose bent footprint comes within 8.5 m of a street
centre line is left out. A self-check asserts that nothing the towns built stands on a street or its pavement.

To list the junctions (for traffic lights, say), read `JUNCTIONS.filter(j => j.grid)` in the page: 165 town junctions,
each with its bent `x, z` and street directions.

## Scripts

- `node design.mjs <drive.html> [out.svg]` lifts the town code and tables out of the file and runs them in Node. Per town
  it prints:
  - the largest move;
  - the stretch range (under ~0.75 squeezes blocks);
  - the shear;
  - the tightest ring and street bends (radius m, where);
  - whether a fixed pin moved;
  - block side lengths;
  - node and street counts.

  With `out.svg` it also draws the bent streets, nodes and pins (north up, +x left). Fetches ImprovedNoise from three's
  CDN.
- `node town-probe.mjs <drive.html | live> <out dir>` opens the page in headless Chrome (saves, `sendBeacon` and the
  `:8765` pad relay stubbed, `?test_drive=1`). It draws each town's plan (orthographic, fog off) and a 45° view. Then it
  starts at home, `?at=home2` and `?at=bay<n>` and prints where each start lands: on a road, in its bay, or at home.
  Console errors and failed asserts are printed too. Env:
  - `HOUR=22`: night, for the street lamps.
  - `TOWNS=City,Midtown`: only those towns.
  - `BAYS=0,57`: which bays to start in.
  - `SIZE`: image size in px.
  - `CAR`: which car to load.

Traffic in the towns: `node ../traffic/behave-probe.mjs <file|live> 600` and `node ../traffic/npc-probe.mjs <file|live> 3000`.
Run one probe at a time.
