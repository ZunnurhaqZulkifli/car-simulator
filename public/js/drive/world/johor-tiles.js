// world/johor-tiles.js - the run to Johor Bahru's land, roads and trees drawn tile by tile near the car (JOHOR_TILES, johorTick). Uses: world/karak-tiles, world/karak, world/terrain, world/johor, roads.
import { JOHOR_ROADS, E2, JRNR } from '../roads/index.js';
import { JOHOR_GRID } from './terrain.js';
import { tileRun, kMat } from './karak-tiles.js';
import { KSTRIPS, JPLAZAS } from './karak.js';
import './johor.js';
// as the Karak run's (world/karak-tiles.js), on its own land grid: oil palm estates in rows along the E2 all the way
// (Negeri Sembilan, Melaka and Johor are palm country), a little rainforest left in between; none on the plazas or round
// the rest areas
for (const [, , , , , color, , lit] of KSTRIPS) kMat(color, lit); // (its stripes' too, made now, for the weather to find)
export const jClear = [...JPLAZAS.map(p => [p.r.P[p.i].x, p.r.P[p.i].z, p.w + 40]),
  ...JRNR.flatMap(p => [1, -1].map(s => { const j = p.i + 20; return [p.r.P[j].x + p.r.L[j].x * s * 35, p.r.P[j].z + p.r.L[j].z * s * 35, 90]; }))];
export const JOHOR_TILES = tileRun({ run: 'johor', grid: JOHOR_GRID, roads: JOHOR_ROADS, clear: jClear, estate: () => true, palms: E2 });
export const johorTick = JOHOR_TILES.tick;
