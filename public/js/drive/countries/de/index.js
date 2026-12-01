// countries/de/index.js - Germany's pack (world/country.js imports it for ?country=de): the Nordschleife - its roads, its world built (the engine's world modules in their places: world/lamps, sites, land, merge, solids), its land and forest, its self-checks - and its tables (traffic keeping right, maps, lamps, teleports); the modules, for __dbg (MODULES). Uses: countries/de, roads/core, world.
import * as roads from './roads/nordschleife.js';
import * as world_lamps from '../../world/lamps.js';
import * as world_sites from '../../world/sites.js';
import * as world_ring from './world/ring.js';
import * as world_terrain from './world/terrain.js';
import * as world_land from '../../world/land.js';
import * as world_merge from '../../world/merge.js';
import * as world_solids from '../../world/solids.js'; // (every box the world above built made solid)
import * as de_checks from './checks.js'; // (its lanes clear of all that)
import { NR, NPL, RIG, PITS } from './roads/nordschleife.js';
import { spotOn, pitSpot } from '../../roads/core.js';
export * from './roads/nordschleife.js';
export { lands, TREES, trees, LAND } from './world/terrain.js';
export { terrainAt, surfaceAt } from '../../world/land.js';
export { POLES, POOLS, GLOWS, nightLit, lampPost, roadPool } from '../../world/lamps.js';
export { boxSolid } from '../../world/merge.js';
// its traffic (traffic/lanes.js): the Nordschleife one way, two lanes - keeping right, as Germany drives (countries/index.js: side)
export const TRAFFIC = [[[NR], [-2.4, 2.4], false, 120, 5, 6, 220]];
// its lamps (world/reflectors.js): the pit lane's one side; the Nordschleife's small, dim ones behind its rails (even
// samples: the posts take the odd), its reflector posts white, facing its one way
export const LAMP_ROWS = [[[NPL], 10, 4, [-1], 7.5, [3, 12, 14]], [[NR], 26, 6, [1], 8.25, [3.5, 10, 12], 0.6, 0.5], [[NR], 26, 20, [-1], 8.25, [3.5, 10, 12], 0.6, 0.5]];
export const POST_ROWS = [[[NR], 12, 8.2, () => [1], true]];
// its maps (ui/map.js): the roads, the marked spots, the place the mini map fits round the track, the overview's roads
export const MAP_ROADS = [NR, NPL];
export const MARKS = { 'Mechanic & pits': PITS, 'Start lines': [NR.P[RIG]] };
export const MAP_PLACES = [['Nordschleife', [...NR.P, ...NPL.P], [NR, NPL]]];
export const OV_ROADS = { 'Racetracks': [NR, NPL] };
// its teleports, in the order of its lines in countries/teleports.js
export const TP_SPOTS = [
  ['Nordschleife', 'on the grid, behind the start line', spotOn([NR], NR.P[RIG - 3].x, NR.P[RIG - 3].z, pitSpot(PITS[0]).heading), 'tracks', 'start'],
  ['Nordschleife pits', 'outside the team garage', pitSpot(PITS[0]), 'tracks', 'mech'],
];
export const MODULES = { roads, 'world/lamps': world_lamps, 'world/sites': world_sites, 'countries/de/world/ring': world_ring, 'countries/de/world/terrain': world_terrain,
  'world/land': world_land, 'world/merge': world_merge, 'world/solids': world_solids, 'countries/de/checks': de_checks };
