// world/land.js - the land under the country's roads: its runs' tiles (LANDS: config.js's downloads, awaited here - the page's one wait for the network while its world is built) and its heights as its terrain gives them (terrainAt, surfaceAt: setLand). Uses: config.
import { LANDS_IN } from '../config.js';
// each land's tiles, by name (Malaysia's: karak, johor), its 16-bit grid points as tools/<run>/gen.mjs wrote them
export const LANDS = Object.fromEntries(await Promise.all(Object.entries(LANDS_IN).map(async ([k, data]) => [k, new Uint16Array(await data)])));
// the land's height at (x, z), and what the car rests on there (the road on one; near: the car's height, roads/cells:
// onRoad) - the country's terrain sets them as it's built (world/terrain.js, countries/de/world/terrain.js)
export let terrainAt = () => -0.1, surfaceAt = () => -0.1;
export const setLand = (t, s) => { terrainAt = t; surfaceAt = s; };
