// countries/my/lamps.js - Malaysia's lamps along its roads (LAMP_ROWS) and its reflector posts (POST_ROWS): world/reflectors.js puts them up. Uses: roads, world/karak.
import { A, KK, LP, EX1, EN1, EX2, EN2, EC, GH, GRR, GU, TL, JR, RR, GA, GD, W, K1, K2, K3, TR, PL, T, ON, BP1, BP2, KS, WS, XK, XW, NW, DS, UTURNS, NPL, NA, NR, M, CR, SL, VL, V, E2, JSLIPS, JOVER, JRINGS, JP, JRNR } from '../../roads/index.js';
import { plazaAt, atRnr } from '../../world/karak.js';
// every other road's lamps (world/reflectors.js), [roads, every (samples), first, sides, out, pool [its middle's m in
// from the post, across, along], size, brightness, white, m, which samples]
export const LAMP_ROWS = [
  [[A], 16, 8, [1, -1], 0, [7.5, 14, 48], 1.4, 1.1, false, 3],
  [[KK], 16, 8, [1, -1], 0, [7.5, 14, 48], 1.4, 1.1, false, 3, i => !KK.tunnel(i)], // the expressways: twin-arm masts down the median, all the way
  [[LP], 16, 8, [1, -1], 0, [7.5, 14, 48], 1.4, 1.1, false, 3],
  [[EX1, EN1, EX2, EN2], 12, 6, [1], 4.6, [2.6, 9, 12], 0.9, 0.9], [[EC], 14, 6, [1, -1], 5.3, [3, 9, 12], 0.8, 0.85], // (and Genting Sempah's slips)
  [[GH], 14, 6, [1, -1], 9.4, [3, 9, 12], 0.8, 0.85, false, 1, i => plazaAt(GH, i) || GH.P[i].distanceTo(GRR.P[0]) < 450],
  [[GU], 14, 6, [1, -1], 9.4, [3, 9, 12], 0.8, 0.85, false, 1, i => GU.P[i].distanceTo(GRR.P[0]) < 450],
  [[TL], 10, 4, [1, -1], 5.3, [2.6, 9, 12], 0.8, 0.9], [[JR, RR, GRR], 4, 2, [1], 6.6, [2.5, 8, 10], 0.8, 0.9],
  [[W], 16, 8, [1, -1], 0, [7.5, 14, 48], 1.4, 1.1, false, 3, W.auto], // the west road: masts down the autobahn's median,
  [[W], 20, 6, [1], 10.4, [4.5, 12, 20], 1, 1, false, 1, W.hw], [[W], 20, 16, [-1], 10.4, [4.5, 12, 20], 1, 1, false, 1, i => W.hw(i) && i >= W.iC], // the highway's either side
  [[K1, K2, K3, TR, ON, BP1, BP2, KS, WS], 12, 6, [1], 5.4, [3, 12, 16]],
  [[DS], 12, 6, [1, -1], 9.6, [4, 12, 16]],
  [[...UTURNS, XK, XW, NW], 10, 4, [1, -1], 4.05, [2.5, 10, 14]],
  [[PL], 12, 6, [-1], 7.3, [3, 12, 16]],
  [[NPL], 10, 4, [-1], 7.5, [3, 12, 14]],
  [[T], 26, 6, [1], 46, [46, 26, 64], 1.8, 1.2, true], [[T], 26, 20, [-1], 46, [46, 26, 64], 1.8, 1.2, true],
  [[M, NA], 14, 6, [1], 5.4, [2.6, 9, 12], 0.6, 0.55],
  [[CR, SL], 14, 6, [1], 3.9, [1.6, 8, 11], 0.6, 0.55],
  [[VL], 12, 4, [1], 2.9, [1.2, 7, 10], 0.6, 0.55],
  [[V], 8, 4, [1], 8.1, [3, 10, 12], 0.6, 0.55],
  [[NR], 26, 6, [1], 8.25, [3.5, 10, 12], 0.6, 0.5], [[NR], 26, 20, [-1], 8.25, [3.5, 10, 12], 0.6, 0.5], // (even samples: the posts below take the odd)
  [[E2], 16, 8, [1, -1], 0, [7.5, 14, 48], 1.4, 1.1, false, 3, i => [JP.sungaiBesiToll, JP.skudaiToll, JP.ayerKerohExit, JP.ayerHitamExit, ...JRNR].some(p => Math.abs(i - p.i) < 300)], [JSLIPS, 12, 6, [1], 4.6, [2.6, 9, 12], 0.9, 0.9], [JOVER, 8, 4, [1, -1], 5.3, [3, 9, 12], 0.8, 0.85], [JRINGS, 4, 2, [1], 6.6, [2.5, 8, 10], 0.8, 0.9], // (the run to Johor Bahru's, as the LPT's and Genting Sempah's: the E2 lit only through its plazas, exits and rest areas, as the real one)
];
// its reflector posts, [roads, every (samples, from the 3rd), out, the ways each side's faces, white, which samples]
export const POST_ROWS = [
  [[NR], 12, 8.2, () => [1], true], [[M, K1, K2, K3, TR, NA, BP1, BP2], 16, 5.45, () => [1, -1]], [[CR, SL], 16, 3.95, () => [1, -1]],
  [[ON, KS, WS], 12, 4.95, () => [1]], [[A], 16, 17.7, s => [s]], [[KK], 16, 17.7, s => [s], false, i => !KK.tunnel(i) && !plazaAt(KK, i) && !atRnr(KK, i)],
  [[GH, GU], 16, 9.2, s => [s], false, i => !plazaAt(GH, i)], [[GA, GD, TL], 12, 4.95, () => [1]], [[W], 16, 17.7, s => [s], false, W.auto], [[W], 16, 10.2, () => [1, -1], false, (i, s) => W.hw(i) && (s > 0 || i >= W.iC)],
  [[E2], 24, 12.8, s => [s], false, i => !plazaAt(E2, i) && !atRnr(E2, i)],
];
