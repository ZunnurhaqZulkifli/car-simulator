// roads/kuantan.js - Kuantan's streets (KQ) and the road into it (KU). Uses: roads/core, roads/karak.
import KARAK from '../../karak.js?v=6';
import { makeRoad } from './core.js';
import { LP } from './karak.js';
// Kuantan, at the end of the run by the sea (east of it, -x): the town centre's real streets (KARAK.kuantan, from
// OpenStreetMap - tools/karak/town.mjs - in its own frame about KQ.o, the state mosque) and the Kuantan home off Jalan
// Tanjung Api, laid out as the safe house; the safe house at the top of the Genting Highlands, off the loop round the
// resort on its left, facing it
export const KQ = KARAK.kuantan, kq = (x, y, z) => [KQ.o[0] + x, y, KQ.o[1] + z];
export const KU = makeRoad([LP.P[LP.N].toArray(), ...KQ.ku.map(([x, z]) => kq(x, 0, z))], false, 10.5, 0); // (from the LPT's end, round to the town's first street)
export const KUANTAN_STREETS = KQ.streets.map(([, pts]) => makeRoad(pts.map(p => kq(...p)), false, 7.5, 0.05)), kqStreet = name => KUANTAN_STREETS[KQ.streets.findIndex(([n]) => n.startsWith(name))];
