// world/country.js - the country driven in (config.js: country) - its pack (countries/<code>/index.js: its roads, its world built along them, its tables), imported here once and awaited before anything that reads it - and what the engine reads of it (W, and each name below). Uses: config.
import { country } from '../config.js';
// The pack's evaluation builds the country: its roads (their cells and pieces: roads/cells.js, roads/pieces.js), its
// land (world/land.js), everything along them, what's solid (world/solids.js) - the world's modules in the order they
// are built. It runs once main.js's own modules that don't wait for it have (a dynamic import is fetched, then run), so
// the modules after this one in main.js import none of the world's (world/lamps, sites, merge, land, solids: they'd run
// first, out of the world's order) but read them here; and the pack imports none of them (they wait for it).
export const W = await import(`../countries/${country.code}/index.js`);
// A name a country hasn't got is undefined, or the default after it: what the engine does without it (no homes, no
// basement, no car park, no stations, no runs to stream...) - Germany's pack has only the Nordschleife
export const {
  ROADS, MODULES, // every road the car can drive on; the pack's modules (main.js: __dbg)
  PITS = [], HOMES = [], HOME, HOME_SPOTS = [], CP_BAYS = [], UG_BAYS = [], UG, ugSpot, inBasement = () => false, inCarPark = () => false, CP, rampY, TANKER_DEPOT, DESK, // the places a drive starts at, and where the car is (state.js)
  STATIONS = [], SHOPS = [], HOME_BAY, FUEL_SITES = [], // fuel and mechanics (ui/fuel.js, ui/menus.js)
  TRAFFIC = [], TR, STREETS = [], AV, RB, BR, BV, AR, TOWN_STREETS = [], gapOf, // its traffic (traffic/lanes.js), the lights (traffic/signals.js)
  MAP_ROADS = [], MARKS = {}, MAP_PLACES = [], OV_ROADS = {}, TP_SPOTS = [], // its maps and teleports (ui/map.js)
  NR, RIG, tNR, DRAG, // the lap's line (the Nordschleife: Germany's) and the drag strip (ui/timers.js)
  terrainAt, surfaceAt, lands, // the land (world/land.js: as its terrain set it), its meshes for the weather (weather/sky.js)
  POLES, POOLS, GLOWS, nightLit, lampPost, roadPool, boxSolid, // what world/lamps.js and world/merge.js hold, as the pack built them (in its order: the engine reaches them only through here)
  LAMP_ROWS = [], POST_ROWS = [], RW, kMats = [], // lamps and reflectors along its roads (world/reflectors.js, world/streetlights.js), the runs' materials for the weather
  KK, KP, LP, E2, JP, turnFerris = () => {}, turnSkyway = () => {}, ugShell = [], ugTubes = [], kTileKey, kBuild = () => {}, kDrop = () => {}, karakTick = () => {}, JOHOR_TILES, johorTick = () => {}, KARAK_TILES, kMat, ASPH, JOHOR_BUILDS = {}, // the runs and what moves (loop.js, world/stream.js)
} = W;
