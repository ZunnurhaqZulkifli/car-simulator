// roads/pieces.js - the world in pieces (PIECES), each what can be built and dropped as one - the country's own (Malaysia's: roads/tags.js): addPiece, tag (r.piece), a run's towns and squares (addRun), pieceAt / pieceNear; what each built (PIECE: world/build.js) and those streamed (STREAMED: world/stream.js). Uses: config, roads/cells.
import { STREAM } from '../config.js';
import { eachNear } from './cells.js';
// A piece: { id, kind, box: [x0, z0, x1, z1] (its roads' extent, for distance tests), roads, run (a town's or square's) }.
// A country declares its own as its roads are made: core (everything near its start, always built), a run's (its long
// roads, and what's built across its places), a run's towns - their streets and all off them, 400 m round - and its
// squares, '<run>:<a>,<b>': 12 x 12 of its land tiles (11.5 km), each what its tiles and its stretch hold. A road takes
// the piece it was tagged with; a run's road the town or square it lies wholly in, else the run's own.
// Anything new must be built inside its piece (world/build.js: setPiece) - tools/stream/pieces-check.mjs says if not
export const PIECES = [], PIECE_OF = {}, SQUARE_TILES = 12; // (PIECE_OF: each by its id)
// what each built, PIECE[id] (world/build.js: setPiece) - 'shared' what was built for several at once (it stays empty);
// a streamed piece (STREAMED: a run's town or square, with STREAM) keeps its solids themselves too (vals)
export const STREAMED = new Set(), PIECE = {};
const record = id => (PIECE[id] = { solids: [], scene: new Set(), poles: [], pools: [], glows: [], trees: [], ...(STREAMED.has(id) ? { vals: new Map() } : {}) });
record('shared');
export const addPiece = (id, kind, more = {}, streamed = false) => { const p = { id, kind, box: null, roads: [], ...more }; PIECES.push(p); PIECE_OF[id] = p; if (STREAM && streamed) STREAMED.add(id); record(id); return p; };
export const tag = (id, ...roads) => { for (const r of roads) { r.piece = id; PIECE_OF[id].roads.push(r); } };
export const extent = (roads, m = 0) => { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (const r of roads) for (const p of r.P) b[0] = Math.min(b[0], p.x - m), b[1] = Math.min(b[1], p.z - m), b[2] = Math.max(b[2], p.x + m), b[3] = Math.max(b[3], p.z + m); return b; };
export const inBox = (b, x, z) => x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3];
// a run: its land grid's tiles (T: js/<run>.js's terrain) in squares, its towns ([id, their streets]) - each its piece,
// streamed if it is (and STREAM: R.streamed)
export const RUNS = {};
export function addRun(run, T, roads, towns, streamed = false) {
  const W = T.cell * T.tile, S = W * SQUARE_TILES, R = RUNS[run] = { x0: T.x0, z0: T.z0, W, S, towns: [], squares: new Map(), streamed: STREAM && streamed };
  addPiece(run, 'run');
  for (const [id, streets] of towns) R.towns.push(addPiece(id, 'town', { run, box: extent(streets, 400) }, streamed));
  const blocks = new Set(T.tiles.map(([i, j]) => Math.floor(i / SQUARE_TILES) * 4096 + Math.floor(j / SQUARE_TILES))); // (the tiles' - world/karak-tiles: tileRun - with land, or a road)
  for (const r of roads) for (const p of r.P) blocks.add(Math.floor((p.x - T.x0) / S) * 4096 + Math.floor((p.z - T.z0) / S));
  for (const k of [...blocks].sort((a, b) => a - b)) { const a = Math.floor(k / 4096), b = k - a * 4096; R.squares.set(k, addPiece(`${run}:${a},${b}`, 'square', { run, box: [T.x0 + a * S, T.z0 + b * S, T.x0 + (a + 1) * S, T.z0 + (b + 1) * S] }, streamed).id); }
}
// a run's place at (x, z): the town round it, else its square, else the run's own
export const squareAt = (run, x, z) => { const R = RUNS[run]; return R.squares.get(Math.floor((x - R.x0) / R.S) * 4096 + Math.floor((z - R.z0) / R.S)); };
export const pieceAt = (run, x, z) => RUNS[run].towns.find(t => inBox(t.box, x, z))?.id ?? squareAt(run, x, z) ?? run;
export const within = (b, r) => { const e = extent([r]); return e[0] >= b[0] && e[2] <= b[2] && e[1] >= b[1] && e[3] <= b[3]; };
export const placeIn = (run, r) => { const R = RUNS[run], e = extent([r]), sq = squareAt(run, e[0], e[1]); return R.towns.find(t => within(t.box, r))?.id ?? (sq && sq === squareAt(run, e[2], e[3]) ? sq : run); };
// the piece the nearest road to (x, z) is in, within 80 m (a run's: its place there); null off every road
export const pieceNear = (x, z) => {
  let d = Infinity, id = null;
  eachNear(x, z, 2, (r, i) => { const e = (r.P[i].x - x) ** 2 + (r.P[i].z - z) ** 2; if (e < d) d = e, id = r.piece; });
  return RUNS[id] ? pieceAt(id, x, z) : id;
};
