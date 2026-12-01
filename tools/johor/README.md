# The run to Johor Bahru

`public/js/johor.js` and `public/js/johor-terrain.bin` (the roads, towns and land drive.html draws south of the city)
are made here, from OpenStreetMap ((c) OpenStreetMap contributors, ODbL) and the AWS terrain tiles (SRTM via Mapzen).
They're committed, so none of this is needed to drive; it's how to rebuild them. Needs Node and `curl`; it reuses
`tools/karak` (`osm.mjs`, `dem.mjs` and its tile cache, `lib.mjs`, `town-lib.mjs`, three.js in its `.cache/` - run
`node ../karak/fetch.mjs` once if that's empty).

1. `node fetch.mjs` - the Overpass answers into `.cache/` (ignored by git): `e2.json` (the North-South Expressway's
   southern route, both carriageways), `links.json` (the roads off it into Melaka and Batu Pahat and on into Johor Bahru),
   `melaka.json`, `batu-pahat.json`, `jb.json` (each town's streets, water, coast, parks, piers and buildings) and
   `poi.json` (toll booths, rest areas, fuel, workshops and the landmarks by name). Only missing files are fetched
   (`--fresh` fetches them all again); a busy server is retried, overpass-api.de then a mirror in turn.
2. `node gen.mjs` (`OUT=<dir>` to write elsewhere and compare; `OVERLAPS=1` lists roads closer than their edges allow) -
   - **E2**: both carriageways routed from Sungai Besi to the E2's end at Pandan, their middle (`lib.mjs`'s `middle`),
     shrunk to **K = 0.3** of its size about its first node, which sits at world `PIN` (5150, -5400) - real east -x, north
     +z, as the Karak run - its corners rounded (`roundLine`, OSM's nodes are kinks at 0.3 of their size): 93 km.
   - **Interchanges** at Ayer Keroh and Ayer Hitam (where the exits' tolls are nearest): dumbbells - a roundabout 80 m out
     each side (the town's, `AKR` / `AHR`; the far one, `AKF` / `AHF`) joined by a bridge over the E2 (`AKO` / `AHO`), each
     carriageway's slips on its own side (1 southbound off, 2 southbound on, 3 northbound off, 4 northbound on: off the
     outer lane over 150 m, 24 m out alongside, round into the roundabout).
   - **Roads into the towns**: the real road from the exit's toll (FT143 / Lebuh Ayer Keroh into Melaka; FT50, Jalan Kluang,
     into Batu Pahat) or from the E2's end (Jalan Tebrau into Johor Bahru), shrunk with the E2 (one map), out of the
     roundabout straight for 500 m through its toll plaza, then onto its line, and on into the town's first street on its
     heading.
   - **Towns** (`town.mjs`): each at real size in its own frame about its middle, placed where its road in arrives - real
     streets routed along OSM's ways (`spec`: [name, OSM name, from, to, dual]; a list of points draws one through them, the
     Causeway; a route's way into a cul-de-sac and back cut out), ends carried onto the streets they meet (never back over
     themselves), junctions, rivers and ponds, the sea (the town's own coast - the
     nearest long coastline chain - closed far out towards a point in the sea), parks and beaches, OSM's buildings near the
     streets (storeys as tagged, else by kind; `colour` and `tall` by OSM id), up to three fuel stations and a workshop
     where OSM has them by a street with room (no buildings on them or their tanker bays), and the landmarks (`marks`:
     Melaka's St Paul's Hill, the church's ruins, the Porta de Santiago, Menara Taming Sari; Batu Pahat's Dataran Penggaram;
     Bangunan Sultan Ibrahim in Johor Bahru).
   - **The city link** (`SB`): drawn by hand, off the ring road's south side at x 3330 over the valley road and the track
     road on one 8 m viaduct, down the track road's east side and along the foot of the old hills (outside their land box,
     z -2050: the page's own terrain rises to 96 m round x 4500, z -1800, and the link would have cut through it), round
     past the racetrack's far end, down to the E2's start.
   - **Places**: the Sungai Besi and Skudai plazas, the R&Rs (Seremban, Ayer Keroh, Pagoh, Machap - where OSM has them,
     one place for both ways), the exits' plazas on the roads in, the exits (for their signs).
   - **Heights**: the land (0.3 of the real elevation, trees and buildings opened off, blurred; faded to the plain north of
     Sungai Besi's plaza and round the towns) smoothed along each road, no steeper than its grade (`lib.mjs`'s `profile`;
     E2 5%), the roundabouts 6.8 m over the E2 (the bridge 7.3 m clear), the slips one grade between, roads pinned where
     they run onto another's asphalt, the city link by hand (level with the ring, 8 m over the roads it crosses).
   - **Land**: a 20 m grid in 960 m tiles within 1.55 km of a road, carved round the roads as the Karak run's (level out to
     8 m past the edge, pads, lowered 0.3 m under every drawn triangle over asphalt); flag 3 over the old hills' land.
   It prints each road's length, height range and steepest grade and each town's streets, junctions, buildings, places and
   water. The sea off a town (Melaka's Straits of Malacca, the Straits of Johor past the Causeway's border end) reaches
   past what fog lets you see; parks out at sea (the far shore's) are left out. Batu Pahat is sparse: OSM has ~400
   buildings in its centre, most fronting streets narrower than the page's 15 m ones (none may stand within 8.5 m).
3. Bump `?v=` on `johor.js` and `johor-terrain.bin` wherever drive.html's modules import them (`grep -rn "johor.js?v\|johor-terrain.bin?v" public/js/drive`).
4. Checks, as the Karak run's (`tools/karak/README.md`): `RUN=johor node ../karak/check.mjs` (or `DIR=<OUT>`) - land over
   asphalt, asphalt on asphalt at a step: both lists empty; `RUN=johor node ../karak/roads.mjs <dir> all` - each road's
   steepest grade, worst grade change, tightest radius (the E2 ≥ 200 m). `node ../karak/probe.mjs public/drive.html <out>
   'Sungai Besi toll,Melaka,Batu Pahat,Johor Bahru'` (with `VIEWS=` for top-down shots: it builds the run's tiles round
   them) and `node ../karak/drive-probe.mjs <out> runs.json` with `PAGE=public/drive.html` (the staged page serves
   `johor.js` too, `tools/modular/stage.mjs`); `runs.json` here drives the spine and every link.

How it's placed: the E2's first node (Sungai Besi) at world (5150, -5400), south of the city past the racetrack's far end;
JB's Causeway ends at about (-63800, -61000). The towns' frames (`towns.<key>.o`): Melaka about Christ Church at
(-12178, -35116), Batu Pahat about Jalan Rahmat at (-34290, -45729), Johor Bahru about JB Sentral at (-62989, -59676).
