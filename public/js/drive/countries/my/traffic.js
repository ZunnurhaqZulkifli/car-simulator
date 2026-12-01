// countries/my/traffic.js - Malaysia's traffic (TRAFFIC): which of its roads carry it, their lanes, speeds and density - traffic/lanes.js drives them. Uses: roads, world/karak.
import { GB, KK, LP, GH, GU, GA, TL, GD, EX1, EN1, EX2, EN2, EC, JR, RR, GRR, KU, KUANTAN_STREETS, A, W, NR, NA, NU, T, TR, K1, K2, K3, BP1, BP2, M, CR, SL, ON, UTURNS, XK, XW, KS, WS, NW, STREETS, RB, ADDED, TOWN_STREETS, JOHOR_STREETS, SB, E2, ML, BL, JL, JSLIPS, JOVER, JRINGS } from '../../roads/index.js';
import { plazaAt } from '../../world/karak.js';
export const TRAFFIC = [ // [roads, lanes fast to slow (m from the centre line out on the road's kept side, for its way; or by
  // sample), both ways, km/h (the slowest), cars per km each way, grip in bends (m/s² sideways), km/h (the fastest: a few)]
  [[GB, KU], [1.95, 5.45], true, 90, 2, 2.5, 160],
  [[KK], i => plazaAt(KK, i) ? [4.5, 8.5, 12.5] : KK.three(i) ? [4.4, 8.1, 11.9] : [4.4, 8.1], true, 120, 1.5, 2.5, 250],
  [[LP], i => plazaAt(LP, i) ? [4.5, 8.5] : [3.9, 7.6], true, 120, 1.1, 2.5, 250],
  [[GH, GU], i => plazaAt(GH, i) ? [2.6, 6.6] : [2.4, 5.9], true, 65, 1.2, 3, 110],
  [[GA, TL, GD], [-1.75, 1.75], false, 50, 1.5, 3, 80],
  [[EX1, EN1, EX2, EN2], [0], false, 65, 0.75, 3, 100],
  [[EC], [1.9], true, 50, 0.75, 3, 80],
  [[JR, RR, GRR], [0], false, 30, 1.5, 3, 45],
  [KUANTAN_STREETS, [2.25], true, 45, 2.5, 3, 70],
  [[A], [4.4, 8.1, 11.9], true, 150, 10, 2.5, 295],
  [[W], i => i < W.iA + 30 || i >= W.iB - 30 ? [1.95, 5.45] : [4.4, 8.1, 11.9], true, 140, 6, 2.5, 295],
  [[NR], [-2.4, 2.4], false, 120, 5, 6, 220],
  [[T], [-3.5, 3.5], false, 150, 2, 8, 280],
  [[K1, K2, K3, TR, BP1, BP2], [2.25], true, 85, 6, 3, 150],
  [[M, NA, CR, SL], [2.25], true, 65, 3, 3, 110],
  [[ON, ...UTURNS, XK, XW, KS, WS, NW, NU], [0], false, 70, 2.5, 3, 110],
  [STREETS.filter(r => r !== RB && !TOWN_STREETS.includes(r)), [2.25], true, 45, 9, 3, 70],
  [[RB], [0], false, 30, 7, 3, 40], // (its way: the island on the right - on the left keeping right)
  ...ADDED.filter(r => r.added.traffic).map(r => [[r], ...r.added.traffic]), // (the roads added since: roads/core.js)
  // the run to Johor Bahru, last (the rest spawn as before): light, as the LPT's
  [[E2], i => plazaAt(E2, i) ? [4.5, 8.5] : [3.9, 7.6], true, 120, 0.45, 2.5, 250],
  [[SB, JL], [1.95, 5.45], true, 90, 1, 2.5, 160],
  ...[ML, BL].map(r => [[r], i => plazaAt(r, i) ? [2.6, 6.6] : [1.95, 5.45], true, 90, 0.6, 2.5, 160]),
  [JSLIPS, [0], false, 65, 0.5, 3, 100],
  [JOVER, [1.9], true, 50, 0.75, 3, 80],
  [JRINGS, [0], false, 30, 1, 3, 45],
  [JOHOR_STREETS, [2.25], true, 45, 1, 3, 70],
];
