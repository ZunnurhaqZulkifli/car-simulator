# The Genting Highlands and Kuantan run

`public/js/karak.js` and `public/js/karak-terrain.bin` (the roads and the land drive.html draws past the city's ring
road) are made here, from OpenStreetMap ((c) OpenStreetMap contributors, ODbL) and the AWS terrain tiles (SRTM via
Mapzen). They're committed, so none of this is needed to drive; it's how to rebuild them. Needs Node, `curl` and
ImageMagick (`magick`).

1. `node fetch.mjs` - the Overpass answers and three.js into `.cache/` (ignored by git), Kuantan's town centre among them
   (`kuantan.json`: its streets, Sungai Kuantan, the coastline and beaches, parks and buildings; `kuantan-poi.json`: its
   fuel stations, workshops, car parks, rest areas and viewpoints). Only missing files are fetched; the public server is
   often busy: it backs off and retries. `--fresh` fetches them all again.
2. `node gen.mjs` - the roads (each a centre line, [x, y, z] every ~10 m), their junctions, bridges, the tunnel, the
   places (toll plazas, rest areas, fuel, workshops, the safe house, the sights) and the resort's buildings into `karak.js`; the land, carved
   round the roads, into `karak-terrain.bin`. Elevation tiles are fetched into `.cache/tiles` as it needs them. It
   prints each road's length, height range and steepest grade, and warns when a junction height or a bridge's
   clearance is missed. The Genting road's lines have their corners rounded (`roundLine`: the heading smoothed, not the
   points, so hairpins don't tighten), the way up, the loop round the top and the way down as one line; the ways up and
   down leave S (where the dual carriageway splits) on its heading. The way up (GU, GA, TL) is profiled as one line, so
   it climbs on through S and onto the loop; the way down (GD) carries on at the grades of the roads it meets (`lead`:
   held, each round-tipped about its own grade so the road meets it on that grade, the line either side eased into it).
   A road's pins on another's asphalt (a ring's, a slip's taper) are round-tipped the same way, about the other's grade -
   a ring's level - so no leg or slip meets a ring or the expressway at full grade in one step. `OVERLAPS=1` lists roads (or a road's own hairpins) running closer than their edges allow;
   `OUT=<dir>` writes both files there instead, to try a change before it goes live. Where a road runs onto another's
   asphalt (a slip's taper, a roundabout's leg) its heights are pinned to the other's, and the land is lowered wherever a
   triangle drive.html draws would rise over any asphalt. A place with a site off to one side (`SITES`: fuel and
   workshop aprons, the safe house's drive, the sights' car parks; out to `sites` in karak.js) has its road level along
   it and level land over the site; two such places too close on a steep road can't both be level (the profile prints
   no warning: check.mjs's sites list shows it). Kuantan (`town.mjs`, out to `kuantan` in karak.js) is OSM's town centre
   at real size about the state mosque: eighteen real streets (Jalan Padang Golf, by the sea round to Tanjung Tembeling,
   among them), each routed along OSM's ways between two points (a dual
   carriageway's middle, one-way pairs as two-way streets), ends carried on or across onto the street they meet, the
   junctions (r: how much further kerbs stay off where streets meet at a slant), the one bridge (6 m over the river on
   5% ramps), the river and the sea as triangles cut short of the LPT, the beaches and parks, and OSM's buildings near
   the streets (none within 8.5 m of one, storeys as tagged, else one to four by kind and size); KU, the road in, from the
   LPT's end; its places (`kuantan.places`, [kind, street, x, z, side, out, along]): up to three fuel stations and a
   workshop where OSM has them beside a street with room on that side (dry, no other street in it, no junction or bend
   along it, flat), the beach car park at the end of Jalan Telok Cempedak and the lookout by the sea near the end of
   Jalan Padang Golf - the buildings on them left out. It warns where two streets run closer than their pavements
   allow. R&R Kuantan (`kuantanRR`) is on the LPT 2.5 km short of Kuantan's toll. `KUANTAN_OSM=<dir>` reads
   `kuantan.json` from there instead of `.cache/`. Without it (step 1 not run yet) gen stops with a missing-file error.
3. Bump `?v=` on both files in drive.html's imports (`karak.js?v=` and `karak-terrain.bin?v=`): Herd sends no
   Cache-Control, so browsers keep the old ones otherwise.
4. `node drive-patch.mjs <drive.html> <out.html>` - the drive.html side as anchored replacements (`drive-world.js`,
   `drive-chunks.js`, `drive-town.js` and `drive-resort.js` are the blocks it inserts). Already applied; kept as the
   record of what changed, and to re-apply onto a fresh copy. `sights-patch.mjs` the same way, after it: the workshops
   on the way up and at the top, Chin Swee's temple, the lookout and the Awana SkyWay (`SIGHTS`, `SKYWAY`); then
   `kuantan-patch.mjs` (its block `drive-kuantan.js`): the grid town out, `KQ` (karak.js's `kuantan`) and
   `KUANTAN_STREETS` in, with the junctions, bridge, water, buildings, mosque, Menara Kuantan 188, the home off Jalan
   Tanjung Api, the map's places and the teleports; then `kuantan-places-patch.mjs` (its block
   `drive-kuantan-places.js`): ?v=6, a road's surface past its ends carried on at its grade (`onRoad` held it flat: a
   wheel there stepped where another road carries on, 1.4 g where the Genting road splits), the roadside aprons either
   side of their road with Kuantan's fuel stations and workshop among them, its car parks (`KQ_PARKS`), R&R Kuantan
   and a car park and food court at every R&R, the run's land shaded into the plain where it comes down to it, the
   teleports and the map's sights.
5. `node probe.mjs <drive.html | live> <out dir> [places]` - headless Chrome on the page: each teleport place on the
   run (or `SPOTS=<json>` of [name, spot expression]), on the road or not, uncapped fps, draws and triangles, a chase and
   an in-car shot; console errors and failed asserts as they come. `EVAL=<js>` runs in the page first, `DRIVE=<s>`
   drives each place, `PERFSPLIT=1` times the run's tiles' parts, `OVERVIEW=1` shoots the overview map and teleports.
   `VIEWS=<json>` of [name, x, z, span m, pitch, yaw] shoots still views from above; `DATA=<dir>` serves `karak.js` and
   `karak-terrain.bin` from gen.mjs's `OUT` instead of the live ones.
6. `node check.mjs` (or `DIR=<OUT dir>`) - the roads against the land as drive.html draws them: land rising over any
   asphalt (the tunnel's own stretch aside), roads sharing asphalt at heights 0.05-4 m apart, and the sites whose road
   isn't level across their mouth or with land over them. All three lists should be empty.
7. `node roads.mjs <dir> KK:0:16600,EX1,...` - each road as drive.html draws it: steepest grade, worst grade change over
   ~9 m, tightest radius (the KL-Karak's real bends near Genting Sempah are ~R90). `node drive-probe.mjs <out> <runs.json>`
   drives runs ([name, road, from m, to m, km/h, lane m left]) with a lane-keeping autopilot and reports lane error, hits,
   peak sideways and vertical g (the car's height under its wheels, by the frames' own times) and grade change (`DATA=`
   as probe.mjs, `PAGE=<file>` a staged drive.html). A run's road can be several driven one after the other, `GU>GA`
   (`~` after one: against its line), lanes then one each, `[2.25, -2.25]`. `genting-runs.json` drives every join and
   the worst bends of the Genting road (S both ways, onto and off the loop at the top, J and GR's legs, the hairpins).
   The pure-pursuit autopilot cuts R 10 m hairpins by ~4 m and can pin itself on their rail: their hits are its own. `tools/traffic/npc-probe.mjs` takes `DATA=` too (Kuantan's
   streets count as `kuantan`).

How it's placed: Gombak's toll plaza at world (0, 5500), real east -x and north +z, y the elevation less 60 m (Kuantan's
state mosque at (-77700, 42260), its town at real size there, flat at y 0, the sea and river at -0.06). The
KL-Karak and the Genting Highlands road are at real size; the LPT is shrunk to 0.3 about the end of the KL-Karak (its
heights and land too, so its grades stay real). The land is a 20 m grid in 960 m tiles within 1.55 km of a road, each
point (height + 100) * 5 << 2 | flag (1 under a road, 2 over the tunnel, 3 the old hills' land), gzipped.
