// roads/pieces.js - the world in pieces (PIECES), each what can be built and dropped as one: core, ring, and the two runs - each its long roads, its towns and its squares; every road tagged with the one it's in (tag, r.piece), pieceAt / pieceNear. Uses: roads/lists, roads/cells and the road files, the runs' data.
import KARAK from '../../karak.js?v=6';
import JOHOR from '../../johor.js?v=1';
import { KARAK_ROADS, GH, GU, GA, GD, TL, GRR } from './karak.js';
import { KUANTAN_STREETS, KU } from './kuantan.js';
import { JOHOR_ROADS } from './johor.js';
import { MELAKA } from './melaka.js';
import { BATU_PAHAT } from './batu-pahat.js';
import { JOHOR_BAHRU } from './johor-bahru.js';
import { D3, Y3, D4, Y4 } from './homes.js';
import { NR, NPL, NPG } from './nordschleife.js';
import { SIDE, SIGHTS, KQ_PARKS } from './roadside.js';
import { FUEL_SITES } from './fuel.js';
import { ROADS } from './lists.js';
import { eachNear } from './cells.js';
// A piece: { id, kind, box: [x0, z0, x1, z1] (its roads' extent, for distance tests), roads, run (a town's or square's) }.
// core - home, the city, Midtown and Southgate, the circuits, the autobahn, the west road and Westhaven, the airfield,
//        the village, the mountain, the Ring road (NA, NU: Malaysia's): everything near the start, always built
// ring - the Nordschleife, its pit lane and garages
// karak, johor - a run: its long roads (the expressways and links, a town's road in), and what's built across its places
// a run's towns (kuantan, genting; melaka, batu-pahat, johor-bahru) - their streets and all off them, 400 m round - and its
//        squares, '<run>:<a>,<b>': 12 x 12 of its land tiles (11.5 km), each what its tiles and its stretch hold
// A road takes the piece it was tagged with; a run's road the town or square it lies wholly in, else the run's own.
// Anything new must be built inside its piece (world/build.js: setPiece) - tools/stream/pieces-check.mjs says if not
export const PIECES = [], PIECE_OF = {}, SQUARE_TILES = 12; // (PIECE_OF: each by its id)
export const addPiece = (id, kind, more = {}) => { const p = { id, kind, box: null, roads: [], ...more }; PIECES.push(p); PIECE_OF[id] = p; return p; };
export const tag = (id, ...roads) => { for (const r of roads) { r.piece = id; PIECE_OF[id].roads.push(r); } };
export const extent = (roads, m = 0) => { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (const r of roads) for (const p of r.P) b[0] = Math.min(b[0], p.x - m), b[1] = Math.min(b[1], p.z - m), b[2] = Math.max(b[2], p.x + m), b[3] = Math.max(b[3], p.z + m); return b; };
export const inBox = (b, x, z) => x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3];
addPiece('core', 'core'); addPiece('ring', 'ring');
// the runs: each its land grid's tiles in squares, its towns (by their streets)
export const RUNS = {};
for (const [run, T, roads, towns] of [['karak', KARAK.terrain, KARAK_ROADS, [['kuantan', KUANTAN_STREETS], ['genting', [GH, GU, GA, GD, TL, GRR]]]],
  ['johor', JOHOR.terrain, JOHOR_ROADS, [MELAKA, BATU_PAHAT, JOHOR_BAHRU].map(t => [t.name.toLowerCase().replace(/ /g, '-'), ROADS.filter(r => r.town === t)])]]) {
  const W = T.cell * T.tile, S = W * SQUARE_TILES, R = RUNS[run] = { x0: T.x0, z0: T.z0, W, S, towns: [], squares: new Map() };
  addPiece(run, 'run');
  for (const [id, streets] of towns) R.towns.push(addPiece(id, 'town', { run, box: extent(streets, 400) }));
  const blocks = new Set(T.tiles.map(([i, j]) => Math.floor(i / SQUARE_TILES) * 4096 + Math.floor(j / SQUARE_TILES))); // (the tiles' - world/karak-tiles: tileRun - with land, or a road)
  for (const r of roads) for (const p of r.P) blocks.add(Math.floor((p.x - T.x0) / S) * 4096 + Math.floor((p.z - T.z0) / S));
  for (const k of [...blocks].sort((a, b) => a - b)) { const a = Math.floor(k / 4096), b = k - a * 4096; R.squares.set(k, addPiece(`${run}:${a},${b}`, 'square', { run, box: [T.x0 + a * S, T.z0 + b * S, T.x0 + (a + 1) * S, T.z0 + (b + 1) * S] }).id); }
}
// a run's place at (x, z): the town round it, else its square, else the run's own
export const squareAt = (run, x, z) => { const R = RUNS[run]; return R.squares.get(Math.floor((x - R.x0) / R.S) * 4096 + Math.floor((z - R.z0) / R.S)); };
export const pieceAt = (run, x, z) => RUNS[run].towns.find(t => inBox(t.box, x, z))?.id ?? squareAt(run, x, z) ?? run;
export const within = (b, r) => { const e = extent([r]); return e[0] >= b[0] && e[2] <= b[2] && e[1] >= b[1] && e[3] <= b[3]; };
export const placeIn = (run, r) => { const R = RUNS[run], e = extent([r]), sq = squareAt(run, e[0], e[1]); return R.towns.find(t => within(t.box, r))?.id ?? (sq && sq === squareAt(run, e[2], e[3]) ? sq : run); };
// the tags: the Nordschleife; the runs' roads - the Karak run's, the town roads off it, its plazas (made in roads/lists),
// the aprons, sights and fuel lay-bys off them; every Johor run road carries its run - and the rest are core
tag('ring', NR, NPL, NPG);
export const KARAK_RUN = new Set([...KARAK_ROADS, KU, D3, Y3, D4, Y4, ...KUANTAN_STREETS, ...ROADS.filter(r => r.plaza && !r.run), ...Object.values(SIGHTS).map(p => p.apron), ...KQ_PARKS.map(p => p.apron)]);
for (const p of SIDE) if (KARAK_RUN.has(p.r)) KARAK_RUN.add(p.apron);
for (const f of FUEL_SITES) if (KARAK_RUN.has(f.r)) KARAK_RUN.add(f.lane);
for (const r of ROADS) if (KARAK_RUN.has(r) || r.run === 'johor') tag(placeIn(KARAK_RUN.has(r) ? 'karak' : 'johor', r), r);
tag('core', ...ROADS.filter(r => !r.piece));
for (const p of PIECES) p.box ??= extent(p.roads);
// the piece the nearest road to (x, z) is in, within 80 m (a run's: its place there); null off every road
export const pieceNear = (x, z) => {
  let d = Infinity, id = null;
  eachNear(x, z, 2, (r, i) => { const e = (r.P[i].x - x) ** 2 + (r.P[i].z - z) ** 2; if (e < d) d = e, id = r.piece; });
  return RUNS[id] ? pieceAt(id, x, z) : id;
};
