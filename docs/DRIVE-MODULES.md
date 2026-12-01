# drive.html's modules

`public/drive.html` is a thin page: the `three` import map, `/drive/modules.js` (the modules' versions, below), the
boot-error overlay, the HUD and menu markup with their CSS, and one module script: `import './js/drive/main.js'`. Everything else - the cars, the roads, the world, the physics, the
traffic, the UI and the frame loop - lives in ES modules under `public/js/drive/`. They were cut out of the old
single-script page by `tools/modular/split.mjs` statement for statement (moved, not rewritten: the comments came along),
and `tools/modular/fingerprint.mjs` held the result to the old page's fingerprint. That split was a one-time move: the
modules are the source now - edit them, not `tools/modular/manifest.mjs` (which only records how the old page was cut).

- [The layers](#the-layers)
- [The modules](#the-modules)
- [Shared state: setters](#shared-state-setters)
- [Adding a car](#adding-a-car)
- [Adding a road](#adding-a-road)
- [Countries](#countries)
- [Pieces](#pieces)
  - [Streaming](#streaming)
- [Adding a module](#adding-a-module)
- [Debugging](#debugging)
- [Caching](#caching)

## The layers

Imports only point down this list (the checker refuses a cycle), and `main.js` imports every module in this order, so
they run in the order the one script did:

1. **data**: `cars/` (a file per car), `countries/` (the countries), `config.js` (the URL's options, the car driven, the country)
2. **engine**: `physics/tyres.js`, `settings.js`, `render.js` (renderer, scene, camera)
3. **roads**: `roads/` (a file per road or group, `roads/index.js` the registry), `state.js` (the car's live state)
4. **world**: `world/` (everything built along the roads: meshes, lamps, buildings, the land, sites)
5. **car and physics**: `physics/collide.js` and its self-checks, `car/` (body, model, rig, parked cars, lights,
   suspension), `camera.js`, `audio.js`, `fx/`
6. **input, UI, traffic, weather**: `input/`, `ui/`, `carpage/`, `traffic/`, `weather/`, `teleport.js`
7. **wiring**: `input/keyboard.js`, `carpage/bridge.js` (the car page wired in), `loop.js` (the warm-up and the frame
   loop), `main.js`

`world/terrain.js` has the page's one top-level `await` (the Genting land's tiles). Everything evaluated after it
imports it, directly or not, so it all still runs after that await resumes, as before (`split.mjs` adds a plain
`import '../world/terrain.js'` where nothing else does; `check.mjs` refuses a module that doesn't).

## The modules

<!-- modules:start (node tools/modular/doc-table.mjs) -->
| module | lines | owns |
|---|---:|---|
| `debug.js` | 38 | window.__dbg and window.__ev, for DevTools and the probes in tools/ (docs/DRIVE-MODULES.md). |
| `cars/registry.js` | 15 | CARS, every drivable car by its key (?car=), and addCar(key, entry), which each car's file registers itself with. |
| `cars/<slug>.js (18)` | 353 | a file per drivable car, named by its car page: its CARS entry (`addCar(key, {...})`) |
| `cars/index.js` | 24 | the drivable cars: one import per car file (cars/<page slug>.js), in the order the garage lists them and the basement parks them; PARKED. |
| `countries/index.js` | 22 | the countries (COUNTRIES): one per page load, picked by ?country= (config.js: country); a flight to another is the page reloaded in it (countryUrl). |
| `config.js` | 19 | what the page was opened with (?car=, ?test_drive=1, ?at=, ?country=, ?stream=0), the car it drives (CAR), the country (country) and its fuel tanks' places (placeKey); starts the Genting and Johor lands' downloads. |
| `physics/tyres.js` | 204 | the car's tyres and steering: grip by weather and tune, the bicycle model (step) and drift mode's slide; steering self-checks. |
| `settings.js` | 24 | Settings kept by this browser: graphics (gfx), camera (camSet), this page's own sound volumes (vol). |
| `render.js` | 74 | the WebGL renderer, its tone mapping, the scene, camera, sky reflections and the two lights; texture quality. |
| `roads/core.js` | 88 | making a road: a curve through points sampled every ~3 m (P, L), laid onto another (onGrade), ramps, offsets, aprons. |
| `roads/autobahn.js` | 18 | the autobahn oval (A): 3 lanes each way, its fuel stations. |
| `roads/mountain.js` | 25 | the mountain loop (M). |
| `roads/links.js` | 26 | the valley road (K1) and the direct road (K2) between the autobahn and the mountain; loops off the valley road. |
| `roads/uturns.js` | 12 | the autobahn's U-turn flyovers. |
| `roads/onramp.js` | 7 | the on-ramp from the valley road onto the autobahn (ON). |
| `roads/village.js` | 16 | the village in the mountain loop and its roads (CR, SL, VL). |
| `roads/viewpoint.js` | 10 | the summit's viewpoint lay-by (V). |
| `roads/mechanic.js` | 6 | the mechanic's apron off the valley road (S). |
| `roads/towns.js` | 96 | how a town is laid out: its plan's streets, the bend, its ring road. |
| `roads/city.js` | 20 | the city: its plan, avenue (AV), ring road, roundabout (RB). |
| `roads/westhaven.js` | 20 | Westhaven and the west road to it (W: highway, then autobahn, then highway). |
| `roads/midtown.js` | 17 | Midtown and Southgate, the bridge over the autobahn (BR) and the boulevard between them. |
| `roads/karak.js` | 32 | the run to the Genting Highlands and Kuantan (js/karak.js): its roads, roundabouts, places (KP). |
| `roads/kuantan.js` | 12 | Kuantan's streets (KQ) and the road into it (KU). |
| `roads/johor.js` | 29 | the run to Johor Bahru (js/johor.js): the city link (SB), the North-South Expressway (E2), its interchanges, the roads into the towns (ML, BL, JL), places (JP), rest areas (JRNR), toll plazas (JTOLLS). |
| `roads/melaka.js` | 7 | Melaka's streets (MK_STREETS), at the end of its road in from Ayer Keroh (ML). |
| `roads/batu-pahat.js` | 6 | Batu Pahat's streets (BP_STREETS), at the end of FT50 in from Ayer Hitam (BL). |
| `roads/johor-bahru.js` | 7 | Johor Bahru's streets (JB_STREETS), at the end of the E2 and Jalan Tebrau (JL). |
| `roads/homes.js` | 18 | the homes (HOMES): each a garage, its drive and yard. |
| `roads/runway.js` | 8 | the airfield's runway (RW) and the departures desk's stop by its terminal (DESK). |
| `roads/westlink.js` | 6 | the west link from the autobahn to Midtown (K3). |
| `roads/crossovers.js` | 22 | the crossovers and the west interchange (XK, XW, KS, WS, NW), the closed lanes. |
| `roads/parks.js` | 11 | north of Midtown: the drift park (DP), the drag strip (DS), the mall (MP). |
| `roads/carpark.js` | 22 | the multi-storey car park (CP): decks, ramps, bays. |
| `roads/basement.js` | 30 | the basement under home (UG): decks, ramps, a bay for every car. |
| `roads/circuit.js` | 37 | the racetrack (T), its road (TR) and pit lane (PL), the team garage (PIT). |
| `roads/nordschleife.js` | 36 | the Nordschleife (NR), its pits (NPL), the Ring road up to them (NA) and its U-turn (NU). |
| `roads/bypass.js` | 8 | the Ring bypass (BP1, BP2). |
| `roads/roadside.js` | 36 | the roadside aprons: fuel stations, workshops (SIDE; the Johor towns' JSIDE), the Genting sights, Kuantan's car parks. |
| `roads/depot.js` | 14 | the fuel depot's loop (TD) and tank farm, where the tanker loads. |
| `roads/fuel.js` | 39 | fuel: every station's lay-by and tanker bay (FUEL_SITES), the house's tanker loop (HT). |
| `roads/lists.js` | 50 | STREETS (TOWN_STREETS: the towns from OpenStreetMap), JUNCTIONS and ROADS - every road the car can drive on. |
| `roads/cells.js` | 37 | the roads in 40 m cells: eachNear, onRoad (the road under a point, its height). |
| `roads/pieces.js` | 62 | the world in pieces (PIECES), each what can be built and dropped as one: core, ring, and the two runs - each its long roads, its towns and its squares; every road tagged with the one it's in (tag, r.piece), pieceAt / pieceNear. |
| `roads/index.js` | 38 | the road registry: every road file, in the order they are built (export *). |
| `state.js` | 39 | the car's live state (state: where it is, its speed and steering), where a drive starts, and where the car is (atHome, inPit, inUgBay ...). |
| `world/build.js` | 168 | what the world is built with: solids (what the car hits, in 40 m cells), strips along roads, merged batches; what each piece built (setPiece, PIECE), a mesh built for several split a piece each (byPiece, extra). |
| `world/road-meshes.js` | 181 | the roads drawn: ground, autobahn, U-turns, links, village roads, city streets and kerbs. |
| `world/lamps.js` | 51 | street lamps and floodlights (POLES, POOLS, GLOWS), windows lit at night. |
| `world/towns.js` | 328 | the towns' buildings, landmarks and street lamps; the airfield's. |
| `world/bridge.js` | 29 | the bridge over the autobahn. |
| `world/runway.js` | 28 | the runway: asphalt, markings, numbers. |
| `world/carpark.js` | 82 | the multi-storey car park built: slabs, walls, ramps, bays. |
| `world/ferris.js` | 40 | Midtown's big wheel. |
| `world/sites.js` | 52 | sites things stand on in their own axes; start lines and pit garages. |
| `world/tracks.js` | 126 | the racetrack, the Nordschleife, the drift park, the drag strip and the mall built. |
| `world/terrain.js` | 156 | the land: terrain heights (terrainAt, surfaceAt), the runs' land grids, its mesh and the trees (core's and the ring's); the car rests on the roads (self-checks). |
| `world/merge.js` | 30 | a site's meshes merged by kind, its boxes made solid on the land. |
| `world/resort.js` | 47 | the Genting Highlands resort and Gohtong Jaya buildings. |
| `world/stations.js` | 37 | fuel stations built (STATIONS). |
| `world/ring-uturn.js` | 45 | the Ring road's U-turn built. |
| `world/depot.js` | 102 | the fuel depot built, the tanker bays' tanks. |
| `world/homes.js` | 42 | the homes built: garage and house. |
| `world/basement.js` | 64 | the basement built (ugShell). |
| `world/workshops.js` | 45 | workshops built (SHOPS). |
| `world/crossovers.js` | 65 | the crossovers built. |
| `world/west-road.js` | 55 | the west road built. |
| `world/karak.js` | 569 | the Genting / Kuantan run's roads as stripe specs, its plazas, signs, sights, the SkyWay and Kuantan. |
| `world/karak-tiles.js` | 190 | a run's land and roads drawn tile by tile near the car (tileRun; the Karak run's kBuild, karakTick). |
| `world/johor.js` | 117 | the run to Johor Bahru drawn: its roads as stripe specs (drawn by world/johor-tiles), plazas, rest areas, signs and piers; Melaka, Batu Pahat and Johor Bahru, their landmarks, fuel and workshops - streamed, each place's built when it's wanted (JOHOR_BUILDS). |
| `world/johor-tiles.js` | 15 | the run to Johor Bahru's land, roads and trees drawn tile by tile near the car (JOHOR_TILES, johorTick). |
| `world/village.js` | 93 | the village's buildings. |
| `world/solids.js` | 10 | every box in the world that stands at bumper height made solid. |
| `physics/collide.js` | 64 | collisions: the car's three circles against the solids and the traffic (collide), a knock with an NPC, a frame's move in short steps. |
| `physics/checks.js` | 140 | collision self-checks: walls stop the car, every lane clear of solids, every car's U-turn at the Ring road, a rig's swept path round the depot and house loops, the basement's bays. |
| `car/body.js` | 173 | the car: its groups (car, body), materials, the stand-in X1 built from primitives until the model loads, the cabin, wheels, the dash anchor. |
| `car/model.js` | 44 | the car's model's parts by name (modelParts), its lamp groups and pop-up pods, usingModel. |
| `car/rig.js` | 136 | the semi-trailer, for a car with `trailer` (the Actros): built from its model, dragged after the kingpin (rigStep), posed, its span (rigSpan). |
| `car/parked.js` | 64 | the basement's parked cars: every other drivable car's model in its bay, loaded and warmed as you near (ugTick). |
| `input/look.js` | 34 | keys held (keys), the chase camera's pitch and distance, looking round (two-finger swipe, the pad's touchpad), setCam. |
| `audio.js` | 77 | this page's own sounds on one AudioContext: the turn signals and their tick (showSignal, relayTick), crashes. |
| `carpage/frame.js` | 22 | the car page's iframe (frame) and what it reports (carPage); the throttle and brake limiters. |
| `ui/notice.js` | 11 | notice(): a line of text over the view for a few seconds. |
| `input/pad-link.js` | 22 | the phone pad's state: its input (pad), its socket, link health and log (kept by this browser). |
| `render/css3d.js` | 31 | the CSS3D layer under the WebGL canvas that draws the car page as the cluster, and the HUD anchor. |
| `ui/panel.js` | 44 | the car menu (Tab): the car page over the view at 1:1 (setPanel, panelOpen). |
| `ui/fuel.js` | 145 | fuel: which pump the car is at, the fuel tanks (/tanks, a test drive's own copy), the HUD's gauges, the tanker's loading and unloading. |
| `ui/menus.js` | 97 | the garage, mechanic, home, pit and departures menus: their car lists, swapCar, home's countries, the departures board and a flight (fly), when each opens. |
| `camera.js` | 82 | the view: in-car or chase (setView), the windows tinted from inside, the sense of speed (FOV, lag), the wind's sound. |
| `ui/map.js` | 365 | the mini map (drawMap, MAP_ROADS, markers), the teleport menu (TELEPORTS), the overview map ('). |
| `ui/timers.js` | 108 | the Nordschleife lap timer and its leaderboard, the drift mode switch on the HUD, the drag strip timer. |
| `car/suspension.js` | 42 | the body on its springs: pitch, roll and bounce (suspension), the steering wheel's and wheels' turn; the camera's yaw and pitch state. |
| `ui/telemetry.js` | 122 | the telemetry panel: g-meter, pedals, temperatures, worn parts (drawTele, drawWear). |
| `fx/smoke.js` | 153 | exhaust smoke, backfire flames, an engine blowing (fumes, oil, steam, the flash). |
| `fx/skids.js` | 80 | skid marks (one dynamic mesh) and tyre smoke (tyres). |
| `teleport.js` | 29 | teleport(): the car set down somewhere, stopped, facing along the road (the teleport menu's buttons, the pad, probes). |
| `weather/state.js` | 41 | time and weather: SEASONS, SKIES, the weather picked (hour, season, sky; kept by this browser and ?hour= / ?season= / ?sky=), sunAt. |
| `car/lights.js` | 45 | the headlights (SpotLights at the lamps, dipped or high beam), their level per car, high-beam flashing, pop-up lamps (headlightsTick). |
| `carpage/switches.js` | 46 | the car page's switches the pad and the loop reach: traction control, the drive's rear share, the sound mixer's rows, tune maps, the beam level. |
| `car/load.js` | 264 | the car's model loaded (CAR.model): its parts found by name, painted, glass cleared, wheels hung, the steering wheel and cluster placed, lamps keyed; the trailer built. |
| `world/reflectors.js` | 110 | reflector posts, plates and their glints in the headlights. |
| `world/streetlights.js` | 153 | street lamps and floodlights drawn (instanced heads and pools), the runway lights, nearLights (the PointLights that follow the car, picked from GLOWS by 32 m square). |
| `traffic/lanes.js` | 176 | TRAFFIC: which roads carry traffic, their lanes, speeds and density, the side each keeps to (keep); top speeds through bends (vmaxOf), where roads meet (ends, branch, exits, turns, head-on checks). |
| `traffic/npcs.js` | 66 | the traffic spawned on every road in TRAFFIC (npcs), and what each car knows of the others (carsNear, roomAt, youAt). |
| `traffic/signals.js` | 184 | traffic lights (SIGNALS): where they stand, their phases (sigStep, signalsTick), poles and lamps. |
| `traffic/drive.js` | 78 | how an NPC picks its way: moveTo, plan, who waited longer, clear to go, the road's end. |
| `traffic/models.js` | 33 | the NPCs' models (instanced, nearest 10 of each), their boxes and lamps. |
| `traffic/tick.js` | 239 | trafficTick: the NPCs moved (IDM car-following, lanes, junctions, U-turns) - each frame in sight, every 8th out of it - drawn as models near you and boxes further out; npcNear for collisions. |
| `weather/sky.js` | 195 | the weather drawn: rain and snow, the seasons' ground cover, live weather (Open-Meteo), skyTick (sun, sky, fog, lamps, the road's grip); the time & weather menu (\). |
| `ui/settings.js` | 97 | the Settings menu (]): graphics (setGfx), camera, audio and pad tabs, the pad's log and link status, the FPS meter. |
| `input/pad.js` | 119 | the phone pad: its input, link, log, what it is sent. |
| `input/keyboard.js` | 77 | the keyboard: onKey (every key the drive answers), topOpen (what Esc closes), the window's key listeners - and which keys go to the car page. |
| `carpage/bridge.js` | 113 | the car page wired in: once it loads, its keys, hooks (backfire, engine blow), lamps and pad hints; its src set (test drives too), the credit line, resize. |
| `world/stream.js` | 230 | the streaming: the run to Johor Bahru's towns and squares (world/build: STREAMED) built within 6 km of the camera and dropped past 10 km, with the runs' tiles a slice of at most 2 ms a frame; a jump into one not built faded till it is; its outline where it isn't. |
| `loop.js` | 297 | the warm-up (the run's tiles built and every object drawn once at load) and the frame loop: the car page's pull, steering, collisions, the camera, every tick, the render (the basement's without the outdoors when they can't be seen). |
| `main.js` | 85 | drive.html's entry: every module, in the order they run (each after what it imports), then window.__dbg |
| | 9240 | (133 files) |
<!-- modules:end -->

## Shared state: setters

ES imports are read-only, so a top-level `let` is only ever assigned in the module that declares it. Another module
that needs to change it calls the setter exported beside it: `setX(v)`, which returns `v`.

```js
// physics/tyres.js
export let wet = 1; export const setWet = v => (wet = v);
// weather/sky.js
setWet(sk.grip);          // was: wet = sk.grip;
```

Objects (`state`, `pad`, `drift`, `CARS` ...) are shared as they are: their properties change in place, the binding
never does. `check.mjs` refuses an assignment to an imported binding; `__dbg.wet = 0.5` from DevTools goes through
`setWet` too.

## Adding a car

1. The model: `public/models/<slug>.glb` (README.md, *Preparing the model*; the car page itself is step 4 of
   docs/SETUP.md).
2. Its file: `public/js/drive/cars/<slug>.js`, named by its car page's slug. Copy one that looks like it
   (`bmw-x1-xdrive20d.js` for a car, `mercedes-actros-1848.js` for a rig) and change its entry - the key after
   `addCar('...'` is its `?car=` name. The comment at the top of `cars/registry.js` says what each field does.
3. One line in `public/js/drive/cars/index.js`: `import './<slug>.js';` - where it goes is where the garage lists it
   and the basement parks it.
4. Its thumbnail: `public/img/car-thumbs/<slug>.jpg`, or `thumb: false` in its entry.

The main menu's Start button finds it by itself: `resources/views/menu.blade.php` drives every car with a file in
`public/js/drive/cars/`. What a car can do is opt-in from its entry: `trailer` (a semi-trailer: `car/rig.js`),
`popups` (pop-up lamps), `lamps.reverse`, `stock` (no tuning tabs), `drift` ...

## Adding a road

A road is a curve sampled every 3 m: `makeRoad(points, closed, half, dip)` in `roads/core.js` - points `[x, y, z]`
(y: its height; the land is shaped round it), closed (a loop) or not, `half` its centre line to the shoulder's outer
edge (5.6 for a two-lane road), `dip` the ditch beside it.

1. Its file, `public/js/drive/roads/<name>.js`, makes it and hands it to `addRoad`:

   ```js
   // roads/quarry.js - the quarry road: south off the valley road between home and the mechanic. Uses: roads/core, roads/links.
   import { makeRoad, addRoad } from './core.js';
   import { k1At } from './links.js';
   export const QUARRY = addRoad(makeRoad([k1At(3000, 0), [3000, 0, -1300], [3020, 0, -1500], [3100, 4, -1750], [3200, 8, -1950]], false, 5.6),
     { traffic: [[2.25], true, 65, 3, 3, 110] }); // lanes (m out on its side of the line), both ways, km/h, cars per km, grip, fast km/h
   ```

2. One line in `public/js/drive/roads/index.js`, above the marked line (after the roads it's built from):
   `export * from './quarry.js';`

That's all: `addRoad` puts it in `ADDED` (core's piece, unless `roads/pieces.js` tags it into another: [Pieces](#pieces)), and from there it's driven on (`ROADS`: `onRoad`, the cells, the land shaped
round it), drawn as a two-lane road (asphalt, dashed centre line, edges, gravel, rails - none within 25 m of its ends,
and a two-lane road it ends on opens its rails there), on the mini map and the overview (`map: false` to leave it off)
and, given `traffic`, driven by NPCs that join it from the roads it meets. Pass no `traffic` for a road with none.

### The runs from OpenStreetMap

The Genting / Kuantan run and the run to Johor Bahru are generated data (`public/js/karak.js`, `public/js/johor.js`,
each with its land in a `-terrain.bin`; `tools/karak/README.md`, `tools/johor/README.md`), not hand-made roads. Each has
a road file for its expressway and links (`roads/karak.js`, `roads/johor.js`), one per town (`roads/kuantan.js`,
`roads/melaka.js`, `roads/batu-pahat.js`, `roads/johor-bahru.js`), a world module that draws it (`world/karak.js`,
`world/johor.js`) and one that builds its land, its roads' stripes and its trees tile by tile near the car
(`world/karak-tiles.js`, `world/johor-tiles.js`). What the two share lives in the Karak run's modules:
`world/terrain.js`'s `landGrid` (a run's land: `karakLand`, `johorLand`; `terrainAt` falls back to either off the old
hills), `world/karak-tiles.js`'s `tileRun` (a run's tiles: the Johor run's is `JOHOR_TILES`, built a slice at a time by `world/stream.js`), and
`world/karak.js`'s builders - `lpStrips` (an expressway as the LPT), `linkStrips` (a 2+2 link), `laneStrips` (a slip),
`ringStrips`, `plazaStrips` / `plazaBooths`, `piers`, `restArea`, `kSign`, and `townMeshes` (a town's water, junction
patches, bridges and buildings, its landmarks merged in). A run's road carries `run` (`'johor'`: the old hills' shape
leaves it out, `plazaAt` / `atRnr` look it up among the Johor run's plazas and rest areas); a town's street carries `town`.
The Johor towns' fuel stations and workshops are `JSIDE` (`roads/roadside.js`, as `SIDE`); its stations and rest areas
join `FUEL_SITES` last (`roads/fuel.js`), each with its tanker bay and its own `station:<x>,<z>` tanks. Bump the data's
`?v=` in every module that imports it after regenerating.

What `addRoad` doesn't do: a road drawn other than two-lane (a street with kerbs, a highway) or one that joins the
autobahn, a town street or the run to Genting needs its own drawing in `world/` and an opening in the host's (look for
the host's `strip(...)` / `twoLane(...)` calls, and its `opens(...)` spots), and a teleport spot needs its line in
`TELEPORTS` (`ui/map.js`). The built-in roads are drawn by hand in `world/road-meshes.js` and the modules after it;
their files hold their shape and the data that goes with it (stations, bays, places).

### Teleports and the menus

A teleport is one line in `TELEPORTS` (`ui/map.js`): `[name, where, spot, region, kind]`. `region` is a key of
`REGIONS` (the teleport menu's tabs, in order; a new run gets its key there), `kind` a key of `TP_KINDS` (home, fuel,
mech, sight, start, village, fun, road, town: the card's icon tile, coloured as the mini map's legend); a sixth, its
piece ([Pieces](#pieces)), is filled in below the list from the nearest road (`pieceNear`). The menu groups
them by region when it draws, so add a road's lines anywhere in the array - but keep the existing ones where they are:
the phone pad teleports by index (`{ teleport: n }`), and gets `[name, where, region name, kind]` plus `regions` in
`mapOverview()`'s `to`. The menu opens on the region of the teleport nearest the car; its search box finds a place in
every region by its name or line (typing there drives nothing: `menuKey` in `input/keyboard.js`; Esc clears it first).

Every menu in drive.html is one `.menu`: `<h2>`, an optional `<p>`, optional header extras (`.tabs` of pill buttons, a
`type=search` input), then a `.menu-body` that scrolls (the wheel scrolls it: `input/look.js` turns the camera only
outside a menu) and the `.menu-leave` Esc pill last. Inside: `.svc` card grids (a button with an `<svg>` icon tile, a
title and a `<small>` line; `--kc` colours the tile, `disabled` greys it), `.cars` photo cards, `.board` lines (the
departures board's: a button a line in columns, under a row of heads), `.wx-row` / `.set-row` chip rows, `<h3>`
section heads, `.tank` gauges. A new menu needs no CSS of its own; it joins `topOpen()` (`input/keyboard.js`) for Esc.

## Countries

The world is split by country, one per page load: `?country=<code>`, read once by `config.js` (`country`, the
`COUNTRIES` entry; `__dbg.country`), a missing or unknown code - or one not built yet - giving Malaysia. A country is
an entry in `countries/index.js`: `code`, `name`, `label` (its card's tile), `flight`, `city` and `side` (its line on
the departures board: the flight, where it lands, the side of the road it drives on), `start` (the `?at=` a drive starts
at without one: `state.js`), `tz` (its clock's zone), `wx` (Live weather's spot: lat, lon), `place` (Live's name for
it, else `city`), `tropical` and `world` (what it loads). Malaysia (`my`) is today's whole world (`world: 'all'`: every
road and world module `main.js` imports; `start: 'basement'`, the car's own bay). Germany (`de`) and Japan (`jp`) are
listed with `soon: true`: greyed in the picker, never loaded.

Live weather (`\`, `weather/sky.js` `liveSync`) follows the country: its clock is `tz`'s, the sky is Open-Meteo's at
`wx`, the menu says "Following Kuala Lumpur" / "Kuala Lumpur now: Malaysia's clock, the season, the weather" (Germany's
`place` keeps "the Nürburgring"). A `tropical` country has no winter: Live keeps spring all year (its sun, up 06:30 to
19:30, is near KL's) and Open-Meteo's snow codes fall as rain; seasons and skies picked by hand are unchanged.
`node tools/weather/live-probe.mjs <out dir>` checks Malaysia and Germany with Open-Meteo answered locally.

Fuel stock belongs to the country it stands in: a station's or pit lane's place in the fuel tanks (`/tanks/<place>`,
`fuel_tanks`) goes through `placeKey` (`config.js`) - Malaysia's as they always were (`station:<x>,<z>`, `pit:<at>`),
another country's with its code first (`de:station:<x>,<z>`, `de:pit:ring`), so a German station on the same spot
has its own row. `stationKey` (`roads/fuel.js`: `STATIONS`, `FUEL_SITES` and their tanker bays) and `fuelPlace`
(`ui/fuel.js`: the pit lanes) call it; `home` (one garage for every country) and `tanker` don't. The server takes a
code only from its own list (`FuelTankController::capacity`: `de`, `jp`; never `my:`, one key per tank), so a new
country's code goes there too.

### The side of the road

A country's `side` (`'left'` or `'right'`: Malaysia and Japan left, Germany right) is the side its traffic keeps to.
`traffic/lanes.js` gives every road with traffic `keep` (1 left, -1 right): the road's own `side` if it has one, else
its country's. A car going way `d` (1 along the road's samples, -1 back) in lane `l` (a TRAFFIC row's lanes: metres out
from the centre line on the kept side, fast to slow) sits `keep * d * l` m left of the centre line, and everything that
picks or judges a lane goes through that: where a car spawns and which lane it joins a road in (`onto`), overtaking
(towards the centre) and the high-beam yield (towards the kerb), which exits, turns and dead ends a lane has (within
6.5 m of the lane taken), which moves cut across the other way, a roundabout's exits, the head-on checks, the lights'
poles and stop lines (`traffic/signals.js`; their phases go by heading, not side). A one-way road - a slip, a
roundabout, a U-turn, a crossover - is drawn for its country's side and runs the way it's drawn; set to the other side,
it runs backwards (`oneWay` -1). So a country's roads all flipped are those roads as the other side would drive them: an
exit becomes the other carriageway's entrance, a roundabout turns the other way round, a U-turn leaves from the other
side.

Germany's roads, drawn as Germany drives them (a one-way road, the Nordschleife, in its own direction), need nothing
but its `side`. One road keeping to the other side than its country's: `side` on the road object before
`traffic/lanes.js` runs (`addRoad(Object.assign(makeRoad(...), { side: 'right' }), ...)`). `tools/traffic/npc-probe.mjs`
with `SIDE=right` sets it on every road with traffic - Malaysia keeping right, judged by the right-hand rule. What isn't
traffic doesn't read it: a teleport's spot is its own offset (`spotOn`'s `side`, m left of the line - a keep-right
country's teleports pass it negative), and the world's markings and barriers are drawn where each road's file puts them.

Malaysia's way out is the airfield's departures desk: `DESK` (`roads/runway.js`), a yellow box on the forecourt between
the airfield road (AR) and the terminal's north end (`world/towns.js`: asphalt on the bare ground, off every road; the
doors, the sign lit at night by `nightLit`, a lamp whose head joins `GLOWS`). Stopped in it (`atDesk`,
`state.js`) with the engine off, `#desk` opens (`loop.js`; Esc: `topOpen`): the departures board, a line a country -
flight, city, country, the side it drives on, status (`You are here`, `Coming soon` greyed, `Boarding`). The teleport
menu's last line, "Airport departures", lands in the box. Home's menu in a basement bay (park, switch off) has the same
countries as `.svc` cards under **Change car**.

Either way another country is a flight: `fly(code)` (`ui/menus.js`) shows `#flight` - "DR 202 to Nürburg", leaving
Malaysia, a plane over a bar, 1.6 s - then `location.search = countryUrl(code)`: the page's own query with `?country=`
set and `?at=` dropped (the only param naming a place, one in the country left, so the new country's `start` wins),
`?car`, `?test_drive`, `?hour` / `?season` / `?sky` kept. The page reloads as a car swap does (`swapCar`: the car page
saves on its way out, nothing else is sent). Germany plugs in here: its entry without `soon`, and the roads and world
modules it loads. `node tools/menus/probe.mjs` checks the desk, the board, the flight and the picker.

## Pieces

The world is cut into pieces (`roads/pieces.js`: `PIECES`), each what can be built and dropped as one - what the
streaming builds near the car and lets go of far from it. What each builds is recorded and nothing is built for several
at once. The run to Johor Bahru's towns and squares stream ([Streaming](#streaming)); the rest is built as the page loads,
and with `?stream=0` all of it is - Malaysia exactly as before (the same triangles and materials, the same random
draws: `tools/stream/views.mjs`, `tools/traffic/npc-probe.mjs`).

- `core`: everything near the start - home and the basement, the city, Midtown and Southgate, the circuits, the
  autobahn, the west road and Westhaven, the airfield, the village and the mountain, the Ring road (NA, NU): always built
- `ring`: the Nordschleife (NR), its pit lane and garages (NPL, NPG)
- a run, `karak` or `johor`: its long roads (the KL-Karak and the LPT; the city link, the E2 and the road to Batu
  Pahat) and what's built along its places at once (the Karak run's piers, one mesh)
- a run's towns: `kuantan`, `genting` (the Genting Highlands, from Genting Sempah up), `melaka`, `batu-pahat`,
  `johor-bahru` - its streets and everything off them, 400 m round
- a run's squares, `<run>:<a>,<b>`: 12 x 12 of its land tiles (`SQUARE_TILES`, 11.5 km) - what its tiles (land, the
  roads' stripes, trees) and its stretch of the run hold

A piece is `{ id, kind, box: [x0, z0, x1, z1], roads, run }`: its box (its roads' extent; a square's, the square) for
distance tests. Every road in `ROADS` is in exactly one (`r.piece`, `tag(id, ...roads)`): the Nordschleife's in the
ring, a run's road in the town or square it lies wholly in (else the run's own), the rest in core. `pieceAt(run, x, z)`
is a run's place at a point (its town, else its square, else the run), `pieceNear(x, z)` the nearest road's piece (a
run's: its place there). A teleport carries its piece as `TELEPORTS`' sixth field, a pit garage as `PITS`' `piece`.

What each piece built is in `PIECE[id]` (`world/build.js`): while `setPiece(id)` is in force, everything built is its -
`solids` (each solid's cells: `i0, i1, j0, j1`, four numbers a solid), `poles`, `pools` and `glows` (index ranges
`[from, to)` in `POLES`, `POOLS`, `GLOWS`: `recordList`), `trees` (the terrain's tree instances, ranges) and `scene`
(every object added to the scene: `scene.add`). Each world module sets its piece before it builds; a loop over things
in several pieces sets each one's (`SIDE`, `FUEL_SITES`, `HOMES`, the streets' lamps, the reflectors' roads: the road's
`piece`). A batch keeps each strip's piece, and each of its 6 km squares is a mesh a piece (`squares`' `by`). While a
run is the piece (`world/karak.js`, `world/johor.js`) each thing goes to the town or square it stands in - a solid by its
middle, a lamp by its spot, a scene object by its box once the warm-up has them all (`placeObject`, by `loop.js`'s far
squares) - and one bigger than a square stays the run's; a run's tile (`tileRun`) is its square's. `setPiece(null)` ends
it (`world/solids.js`, after the world): the car, the traffic, the sky and the parked cars are no piece's.

What was built for several pieces at once is split, a mesh a piece, so a piece's things go with it. What has to stay
built whichever pieces are is either core's (never dropped) or no piece's (the engine's: the lights, the sky, the car,
the traffic) - so `shared` stays empty, and `pieces-check` fails on anything in it. `byPiece(o, of)` (`world/build.js`)
splits an instanced mesh or points built for many (`of[n]`: its n-th instance's or point's piece): the first piece keeps
`o`, each other gets a copy on `o`'s geometry (points: the same attributes, its own) and `o`'s material - no new
material, so no new shader for the warm-up to build. Split so:
- the street lamps' posts, heads, pools and halos (`world/streetlights.js`): each lamp its post's or pool's piece, the
  run to Johor's still in 6 km squares; `nightLamps` all that come on at night (`weather/sky.js`), `poolMeshes` the
  pools (`loop.js`: lit in the basement)
- the reflector posts and plates (`world/reflectors.js`): each 6 km square's a mesh a piece (`POST_PIECE`,
  `PLATE_PIECE`: each one's road's piece, a run's its place); their glints a piece's own points (`glints`: `[piece,
  points, its plates]`), left out of a frame when out of sight
- the traffic lights (`traffic/signals.js`): a junction's poles, heads, lamps, glows and stop lines the piece it stands
  in (`sigPiece`: its first way in's road's, a run's its place); `sigLit` and `sigGlow` per piece, `sigWhere[k]` head k's
  piece and index there
- the land round the mountains and the Nordschleife (`world/terrain.js`: `lands`), cut along the grid row under the
  ring's box - north of it the ring's, south of it core's, the row on the cut in both, the same corners, normals and
  colours; and the terrain's trees, three meshes on one cone: 0-9999 and 16000-18999 core's, 10000-15999 the ring's
  (`userData.k0`, a mesh's first: each tree keeps its colour)

**A split doesn't move the page's random draws**: three draws four `Math.random` for every object, geometry, material
and texture it makes (their uuids), and the trees, the traffic and more are placed by `Math.random` after them - a
seeded probe replays them only while the same objects are made in the same order. So what a split adds is made inside
`extra(make)` (`world/build.js`), on draws of its own; what was there before (a square's first mesh, the first piece's)
is made as ever.

**Anything new is built inside its piece**: a module sets its piece before it builds, and a loop over things in
several pieces sets each one's. `node tools/stream/pieces-check.mjs [out.json]` holds it to that once the page has
booted: every road in exactly one piece and inside its box; every solid, pole, pool, glow, terrain tree and scene object
owned by exactly one piece (the engine's - lights, the car, the traffic, smoke, rain - counted by type), `shared` empty;
each place's objects inside its box - or, one reaching out past it (Kuantan's and Melaka's sea and river), out of sight
wherever the piece may not be built: none of its triangles within 2.4 km (the fog's end at the Far view) of a road over
6 km (the streaming's build radius) from its box, else a warning; every teleport in a piece. It prints a table per
piece - roads, km, solids, poles, pools, glows, trees, objects, triangles and rough GPU MB (buffers, instances,
textures; a texture or geometry shared by several pieces counted in each, so the column's sum runs ~1 MB over the
world's) - with `shared` last: what the streaming plans against.
`ALL=1` builds every tile of both runs once, a square at a time, so each square shows what it would stream.
`__dbg.PIECES`, `__dbg.PIECE`, `__dbg.pieceAt` for a probe of its own.

`node tools/stream/views.mjs <out dir>` (`ROOT=` another checkout's `public/`), then `compare <a> <b>`, holds a change
to the pieces to "looks and runs the same" while the scene's shape changes: the world as built (triangles in all and per
material, objects), and at 16 fixed views - the start bay in the basement (drawn as the page draws it there, only
what's down there), core, the ring, the Karak run, Genting, Kuantan, the run to Johor and its towns; `NIGHT=1` at 21:00
too - the frame time (uncapped: mean, p95), draw calls and triangles drawn, and a shot of the
world from a fixed camera (the car and traffic hidden, the clock, ferris wheel, SkyWay and traffic lights held), its
pixels compared.

### Streaming

`world/stream.js` builds the run to Johor Bahru's towns and squares (`STREAMED`, `world/build.js`) within 6 km of the
camera (`BUILD`, from the piece's box) and drops them past 10 km (`DROP`); `?stream=0` (`config.js`: `STREAM`) builds
them all as the page loads instead. Core, the ring and the Karak run (its towns and squares too) are always built: the
engine is proved on Johor first. Its tiles (the land, the roads' stripes, the trees: `tileRun`) stream as before - built
within 2.7 km, let go past 3.7 - now through the same loader.

- **One job at a time**, a slice a frame: a tile, a piece's build or a piece's drop - the nearest tile or piece wanted
  first, a drop when nothing is. `streamTick` (`loop.js`, where the runs' ticks were) runs slices till 0.6 ms is gone
  (`setDue`), so with the bit of work in hand (~1 ms at most) a frame's loader takes under 2 ms (`BUDGET`) - unless V8
  collects garbage in it (`edge-probe.mjs` counts those apart). A job is a generator that
  yields once `tired()` (`world/build.js`): `townBuild`, `plazaBuild`, `restBuild` (`world/karak.js`), a tile's `make`
  (`tileRun`), `normalsOf` (a big mesh's normals, three's arithmetic to the bit). Drained at once (`drain`) as the page
  loads, they're the same code as before. A slice runs with its piece set (`setPiece`) and its own `Math.random`
  (`extra`): a build at any time leaves the page's draws as they were.
- **A build**: what the page built of the piece as it loaded - its streets' strips, the lamps, reflectors and traffic
  lights the passes over every road made - is its *parked*, put back (and `nightLamps`, `poolMeshes`, `glints`,
  `sigLit` / `sigGlow`, its solids and glows with it); then what `world/johor.js` builds there is made: each thing in
  `JOHOR_BUILDS[the piece]`, a maker in the order the page builds them unstreamed (a plaza, a rest area, a sign, a town,
  the piers, a station, a workshop - by where it stands: `pieceAt`). What the page needs before that is made at load
  (`part` `'data'`: a station's and a workshop's place in `STATIONS` / `SHOPS`, a rest area's bay lines). The POLES and
  POOLS its makers push are drawn by `lampsOf` (`world/streetlights.js`: the far lamps' 6 km squares, on the shared
  meshes' geometries and materials) and taken out again; its boxes made solid (`boxSolid`), its materials sorted for the
  weather (`groundMat`, `weather/sky.js`), its matrices made once.
- **A drop**: the piece's objects out of the scene and its lists, their GPU buffers, geometries and textures let go -
  never what the rest of the world draws with (`KEEP`, taken at load: the lamps' and reflectors' shared geometries, the
  blob textures, every material) and no material disposed (no shader built again); what `johor.js` made thrown away, the
  parked kept. Its solids out of `solids` (each streamed piece keeps its own capsules: `PIECE[id].vals`, cell by cell),
  its tiles' trees solid again when they're built again. Its glows blanked in place (`deadGlow`: nothing is under one) -
  each piece keeps its slots in `GLOWS`, so `nearLightsTick`'s 32 m index stays good and a build fills the same slots.
- **The traffic**: an NPC on a piece not built (`UNBUILT`) - its road's, or on a run's long road its place there
  (`unbuiltAt`, `traffic/tick.js`) - is held where it is, neither moved nor drawn, till the piece is built.
- **A jump** (a teleport, over 500 m in a frame) lifts the budget (`LIFT`: slices for 12.5 ms a frame) and, while a piece within the fog's
  end and 1 km isn't built, fades the screen (`#fade`) till it and the tiles in reach are - often within the jump's own
  frame, with nothing to fade.
- **The outline**: the streamed pieces' roads, a flat ribbon a piece every 12 m under the asphalt (`OUTLINE`), drawn
  while its piece isn't built - so a road past what's built (a jump, a slow page) is there, not a hole. Made aside
  (`extra`), on the tiles' asphalt material: no new shader.

New work in a streamed piece: a thing `world/johor.js` builds goes in `JOHOR_BUILDS` (`at(piece, maker)`), sliced if it's
big (a maker may hand back a generator); a pass over every road that builds in Johor builds at load (its result is
parked) and splits a piece each as before; a list holding pieces' objects is left by a drop (`dropPiece`) and filled
again by a build; a streamed build makes no new kind of material (the warm-up has drawn them all once).
`node tools/stream/edge-probe.mjs [out.json]` drives the E2 at 300 km/h out and back (`KM`, 30) twice, with `?stream=0`
and streamed - each frame's loader work, frame time against `?stream=0`'s, no piece unbuilt within the fog's end, the
NPCs held where nothing's built; the second lap ending as the first left it (the GPU's geometries and textures, the
solids, glows and lists: a piece's first build takes its slots in `GLOWS`, and what stayed built is sent to the GPU when
it's first drawn) - then teleports into every Johor piece (faded, nothing unbuilt drawn) and drops and builds each one
again at once (its own back the same); `BOOT=<n>` times the first frame and the memory then, `?stream=0` and streamed
alternating. `__dbg.SP` (each piece's state), `__dbg.loader` (the
loader's figures), `__dbg.finish(__dbg.jobOf('drop', id))` for a probe of its own.

## Adding a module

1. The file under `public/js/drive/`, a one-line header (`// <path> - what it owns. Uses: what it imports.`), every
   top-level name exported (so `__dbg` sees it).
2. Its import in `main.js`, in its layer's place, and its namespace in the `expose({...})` call below them.
3. `node tools/modular/check.mjs`: no cycles, no TDZ hazards, every import resolved.
4. A module that builds part of the world calls `setPiece(<its piece>)` first, and splits a mesh it builds for several
   pieces a piece each (`byPiece`; `squares`' `by`) ([Pieces](#pieces)); in a streamed piece, see [Streaming](#streaming).

## Debugging

- **The page shows a red box**: the boot-error overlay (a classic script in `drive.html`'s `<head>`) caught an error
  before the drive started - the file:line, the message and the stack's first frames. "could not load ... or a module
  it imports": a 404 or a syntax error in one of the modules (DevTools' Network tab names it).
- **`__dbg` in DevTools**: every top-level name of every module, live - `__dbg.state`, `__dbg.npcs.length`,
  `__dbg.level('tanker', '95')`, `__dbg.where('onRoad')` (which module declares it), `__dbg.modules` (them all). A `let`
  is set through its setter: `__dbg.wet = 0.4`. `__ev("setGfx('fps', 30)")` runs code as if in the old single
  script's scope (names resolve through `__dbg`).
- **`node tools/modular/check.mjs`**: the module graph from `drive.html` - the evaluation order with each module's
  lines, and any import cycle, TDZ hazard ("Cannot access 'x' before initialization"), import of a name a module
  doesn't export, assignment to an import, or a module that would run before the land's await. `--graph` prints it
  as Graphviz DOT; `--dbg` checks the names the probes in `tools/` read off `__dbg`.
- **`node tools/modular/fingerprint.mjs <out.json>`** loads the page headless (x1, actros, nsx; `?test_drive=1`,
  everything sent stubbed, the pad relay stubbed) and records the console's errors and failed self-checks, the scene
  as built (counts and a hash of its shape), the roads, the traffic, the menus, deterministic samples of `onRoad`,
  `surfaceAt` and `step()`, a short drive and the frame time; `compare <a> <b>` says what changed.
  `ROOT=<public dir>` loads a staged copy.
- **Traffic out of sight** (`traffic/tick.js`): an NPC further from the camera than a box is drawn (`BOX_FAR`, 1700 m),
  the far plane or the fog's end, and 300 m on, is moved every 8th frame by the time since it last moved - all of a 2 km
  square's in the same frame, the squares staggered - and what it claims at a junction (a crossing, a light's phase, a
  turn asked for) is stamped to hold till its next move. Moved 8 frames' time at once (0.4 s on a slow page, at dt's
  0.05 cap), one can land past an open road's end: `onto` takes it from the end sample. `__dbg.setFarEvery(1)`: every
  NPC every frame.
  An NPC on a streamed piece that isn't built is held, neither moved nor drawn ([Streaming](#streaming)).
  `tools/traffic/npc-probe.mjs` counts the NPCs' faults: `SEED=<n>` the same run every time (two pages compare), `FAR=1`
  with the stepping on, `ROAM=<steps>` the camera hopping round so the edge sweeps every kind of road, `DT=0.05` a slow
  page's frames (with `FAR=1`, the far ones moved 0.4 s at once), `SIDE=right` every road keeping right (the side of
  the road, above); a step that throws exits 1.
- **Lamps near the car** (`world/streetlights.js`): `nearLightsTick` looks only at `GLOWS` in the 32 m squares within
  the longest reach of the car (`glowCells`, indexed as `GLOWS` grows; one changed in place isn't moved - push a new one).
  `node tools/lights/lamp-grid.mjs` holds it to one pass down `GLOWS` at ~57,000 spots (decks, the basement, tunnels,
  the runs, the towns, the world's far ends): the same lamps in the same order, or it exits 1.
- **The basement without the outdoors** (`loop.js`: `drawWorld`, `seesOut`, `INDOORS`): with the camera down there,
  away from the first ramp's flight and the top level's bottom aisle or not looking at the ramp's mouth (`ugMouth`), a
  frame draws only `INDOORS` (the shell, the cars, the car's smoke and skid marks, the rain, the lamp pools, the
  cluster's hole) and the lights - `scene.children` swapped for that render call, no object's `visible` touched.
  Something new that must show in the basement goes in `INDOORS`, or it's missing down there - the object the scene
  holds itself (a pool's sprite, not its `{ s, age, ... }` record). `node tools/ugpark/hide.mjs <out dir>` drives down
  and up the ramps in both views with the car smoking (exhaust, engine, tyres), screenshots them, compares every
  frame that left the outdoors out with a full draw, pixel for pixel, and checks that everything in `INDOORS` is a
  child of the scene. A probe that patches the render hooks
  `drawWorld();` (the old `renderer.render(scene, camera);` line).
- **Probes**: the ones in `tools/` load the page through `tools/modular/stage.mjs` (`PAGE=` a staged `drive.html`: its
  folder's `js/drive/` comes with it), and patch the module a hook lives in (the frame loop's: `js/drive/loop.js`).

## Caching

nginx serves `js/drive/*.js` with `Last-Modified` and no `Cache-Control`, so a browser may reuse an old copy of a
module for hours after it's edited (heuristic freshness), and an edited module could run with stale ones. The page
loads `/drive/modules.js` first (`DriveController`): an import map that gives every module its `?v=<mtime>`, so an
edited file is always fetched fresh and the rest come from the cache.
