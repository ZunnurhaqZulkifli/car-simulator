// roads/tags.js - Malaysia's pieces (roads/pieces.js): core and the two runs - each its long roads, its towns and its squares, streamed; every road tagged with the one it's in. Uses: roads/pieces, roads/lists and the road files, the runs' data.
import KARAK from '../../karak.js?v=6';
import JOHOR from '../../johor.js?v=1';
import { addPiece, addRun, tag, placeIn, extent, PIECES } from './pieces.js';
import { KARAK_ROADS, GH, GU, GA, GD, TL, GRR } from './karak.js';
import { KUANTAN_STREETS, KU } from './kuantan.js';
import { JOHOR_ROADS } from './johor.js';
import { MELAKA } from './melaka.js';
import { BATU_PAHAT } from './batu-pahat.js';
import { JOHOR_BAHRU } from './johor-bahru.js';
import { D3, Y3, D4, Y4 } from './homes.js';
import { SIDE, SIGHTS, KQ_PARKS } from './roadside.js';
import { FUEL_SITES } from './fuel.js';
import { ROADS } from './lists.js';
// core - home, the city, Midtown and Southgate, the circuits, the autobahn, the west road and Westhaven, the airfield,
//        the village, the mountain, the Ring road (NA, NU): everything near the start, always built
// karak, johor - a run: its long roads (the expressways and links, a town's road in), and what's built across its places
// a run's towns (kuantan, genting; melaka, batu-pahat, johor-bahru) - their streets and all off them, 400 m round - and its
//        squares, each what its tiles and its stretch hold; both runs' streamed (world/stream.js)
addPiece('core', 'core');
addRun('karak', KARAK.terrain, KARAK_ROADS, [['kuantan', KUANTAN_STREETS], ['genting', [GH, GU, GA, GD, TL, GRR]]], true);
addRun('johor', JOHOR.terrain, JOHOR_ROADS, [MELAKA, BATU_PAHAT, JOHOR_BAHRU].map(t => [t.name.toLowerCase().replace(/ /g, '-'), ROADS.filter(r => r.town === t)]), true);
// the tags: the runs' roads - the Karak run's, the town roads off it, its plazas (made in roads/lists),
// the aprons, sights and fuel lay-bys off them; every Johor run road carries its run - and the rest are core
export const KARAK_RUN = new Set([...KARAK_ROADS, KU, D3, Y3, D4, Y4, ...KUANTAN_STREETS, ...ROADS.filter(r => r.plaza && !r.run), ...Object.values(SIGHTS).map(p => p.apron), ...KQ_PARKS.map(p => p.apron)]);
for (const p of SIDE) if (KARAK_RUN.has(p.r)) KARAK_RUN.add(p.apron);
for (const f of FUEL_SITES) if (KARAK_RUN.has(f.r)) KARAK_RUN.add(f.lane);
for (const r of ROADS) if (KARAK_RUN.has(r) || r.run === 'johor') tag(placeIn(KARAK_RUN.has(r) ? 'karak' : 'johor', r), r);
tag('core', ...ROADS.filter(r => !r.piece));
for (const p of PIECES) p.box ??= extent(p.roads);
// the warm-up's (loop.js): the fewest streamed pieces that between them make every kind of mesh any streamed piece makes -
// a town's water, ground and walls (Batu Pahat's, the quickest), the SkyWay's rope (Genting's) - built as the page loads,
// drawn once and dropped again (world/stream.js), so no place's first sight builds a shader (pieces-check.mjs BUILT=1)
export const WARM_PIECES = ['batu-pahat', 'genting'];
