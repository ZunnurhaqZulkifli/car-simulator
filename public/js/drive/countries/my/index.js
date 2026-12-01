// countries/my/index.js - Malaysia's pack (world/country.js imports it for ?country=my): its roads and pieces (roads/index.js), its world built in the order it always was (the engine's world modules in their places: world/lamps, sites, land, merge, solids), its self-checks and its tables (traffic, maps, lamps) - and the modules, for __dbg (MODULES). Uses: roads, world, physics/checks, countries/my.
import * as roads from '../../roads/index.js';
import * as world_road_meshes from '../../world/road-meshes.js';
import * as world_lamps from '../../world/lamps.js';
import * as world_towns from '../../world/towns.js';
import * as world_bridge from '../../world/bridge.js';
import * as world_runway from '../../world/runway.js';
import * as world_carpark from '../../world/carpark.js';
import * as world_ferris from '../../world/ferris.js';
import * as world_sites from '../../world/sites.js';
import * as world_tracks from '../../world/tracks.js';
import * as world_terrain from '../../world/terrain.js';
import * as world_land from '../../world/land.js';
import * as world_merge from '../../world/merge.js';
import * as world_resort from '../../world/resort.js';
import * as world_stations from '../../world/stations.js';
import * as world_ring_uturn from '../../world/ring-uturn.js';
import * as world_depot from '../../world/depot.js';
import * as world_homes from '../../world/homes.js';
import * as world_basement from '../../world/basement.js';
import * as world_workshops from '../../world/workshops.js';
import * as world_crossovers from '../../world/crossovers.js';
import * as world_west_road from '../../world/west-road.js';
import * as world_karak from '../../world/karak.js';
import * as world_karak_tiles from '../../world/karak-tiles.js';
import * as world_johor from '../../world/johor.js';
import * as world_johor_tiles from '../../world/johor-tiles.js';
import * as world_village from '../../world/village.js';
import * as world_solids from '../../world/solids.js'; // (every box the world above built made solid)
import * as physics_checks from '../../physics/checks.js';
import * as my_traffic from './traffic.js';
import * as my_map from './map.js';
import * as my_lamps from './lamps.js';
export * from '../../roads/index.js';
export { lands } from '../../world/terrain.js';
export { terrainAt, surfaceAt } from '../../world/land.js';
export { POLES, POOLS, GLOWS, nightLit, lampPost, roadPool } from '../../world/lamps.js';
export { boxSolid } from '../../world/merge.js';
export { gapOf } from '../../world/road-meshes.js';
export { turnFerris } from '../../world/ferris.js';
export { STATIONS } from '../../world/stations.js';
export { SHOPS } from '../../world/workshops.js';
export { ugShell, ugTubes } from '../../world/basement.js';
export { turnSkyway, ASPH } from '../../world/karak.js';
export { kTileKey, kBuild, kDrop, karakTick, KARAK_TILES, kMat, kMats } from '../../world/karak-tiles.js';
export { JOHOR_BUILDS } from '../../world/johor.js';
export { JOHOR_TILES, johorTick } from '../../world/johor-tiles.js';
export { TRAFFIC } from './traffic.js';
export { MAP_ROADS, MARKS, MAP_PLACES, OV_ROADS, TP_SPOTS } from './map.js';
export { LAMP_ROWS, POST_ROWS } from './lamps.js';
export const MODULES = { roads, 'world/road-meshes': world_road_meshes, 'world/lamps': world_lamps, 'world/towns': world_towns, 'world/bridge': world_bridge, 'world/runway': world_runway, 'world/carpark': world_carpark,
  'world/ferris': world_ferris, 'world/sites': world_sites, 'world/tracks': world_tracks, 'world/terrain': world_terrain, 'world/land': world_land, 'world/merge': world_merge, 'world/resort': world_resort, 'world/stations': world_stations, 'world/ring-uturn': world_ring_uturn,
  'world/depot': world_depot, 'world/homes': world_homes, 'world/basement': world_basement, 'world/workshops': world_workshops, 'world/crossovers': world_crossovers, 'world/west-road': world_west_road,
  'world/karak': world_karak, 'world/karak-tiles': world_karak_tiles, 'world/johor': world_johor, 'world/johor-tiles': world_johor_tiles, 'world/village': world_village, 'world/solids': world_solids, 'physics/checks': physics_checks,
  'countries/my/traffic': my_traffic, 'countries/my/map': my_map, 'countries/my/lamps': my_lamps };
