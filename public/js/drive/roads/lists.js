// roads/lists.js - STREETS (TOWN_STREETS: the towns from OpenStreetMap), JUNCTIONS and ROADS - every road the car can drive on, in its cells (roads/cells). Uses: 32 files of roads/, roads/cells.
import { makeRoad, ADDED } from './core.js';
import { addCells } from './cells.js';
import { A } from './autobahn.js';
import { M } from './mountain.js';
import { atK2, K1, K2 } from './links.js';
import { UTURNS } from './uturns.js';
import { ON } from './onramp.js';
import { CR, SL, VL } from './village.js';
import { V } from './viewpoint.js';
import { S } from './mechanic.js';
import { grid, bentStreet, street, nodesOf } from './towns.js';
import { AV, RING, RB, CITY_T, ROUND, STREET_Z } from './city.js';
import { WEST, Z4, W } from './westhaven.js';
import { MID, SOUTH, BR, BV, AR } from './midtown.js';
import { KARAK_ROADS, KP, GH } from './karak.js';
import { KUANTAN_STREETS, KQ, KU } from './kuantan.js';
import { JOHOR_ROADS, JTOLLS, ML, BL, JL } from './johor.js';
import { MELAKA, MK_STREETS } from './melaka.js';
import { BATU_PAHAT, BP_STREETS } from './batu-pahat.js';
import { JOHOR_BAHRU, JB_STREETS } from './johor-bahru.js';
import { HOME2, D, Y, D3, Y3, D4, Y4, D2, Y2 } from './homes.js';
import { RW } from './runway.js';
import { K3 } from './westlink.js';
import { XK, XW, KS, WS, NW } from './crossovers.js';
import { DP, DS, MP } from './parks.js';
import { CP, CP_ROADS } from './carpark.js';
import { UG_ROADS } from './basement.js';
import { T, TR, PL, PG } from './circuit.js';
import { NR, NPL, NPG, NA, NU } from './nordschleife.js';
import { BP1, BP2 } from './bypass.js';
import { SIDE, JSIDE, SIGHTS, KQ_PARKS } from './roadside.js';
import { TD, TDA } from './depot.js';
import { HT, FUEL_SITES } from './fuel.js';
export const JOHOR_STREETS = [...MK_STREETS, ...BP_STREETS, ...JB_STREETS], TOWN_STREETS = [...KUANTAN_STREETS, ...JOHOR_STREETS]; // (the towns from OpenStreetMap)
export const STREETS = [AV, RING, RB, ...grid(MID), ...grid(SOUTH), BR, BV, AR, ...CITY_T.plan.lines.map(l => bentStreet(CITY_T, l)),
  street([MID.bend(1000, 0), [1000, 150], [1000, 650], [1000, 1300]]), ...grid(WEST), ...KUANTAN_STREETS, ...JOHOR_STREETS];
export const JUNCTIONS = [
  ...nodesOf(CITY_T), ...nodesOf(MID), ...nodesOf(SOUTH),
  ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => ({ x: ROUND.x + a * ROUND.r, z: ROUND.z + b * ROUND.r })),
  { x: 2700, z: -1232 }, { x: atK2.x, z: atK2.z }, { x: (CP.door + CP.x1) / 2, z: STREET_Z[0] }, ...[150, 600, 1250].map(z => ({ x: 1000, z })),
  ...nodesOf(WEST), { x: HOME2.x, z: Z4[1] }, ...KQ.junctions.map(([x, z, r]) => ({ x: KQ.o[0] + x, z: KQ.o[1] + z, r })), { x: KQ.o[0] + KQ.drive[0], z: KQ.o[1] + KQ.drive[1] },
  { x: 2580, z: 0 }, { x: KU.P[KU.N].x, z: KU.P[KU.N].z },
  ...[MELAKA, BATU_PAHAT, JOHOR_BAHRU].flatMap(T => T.junctions.map(([x, z, r]) => ({ x: T.o[0] + x, z: T.o[1] + z, r }))), ...[ML, BL, JL].map(r => ({ x: r.P[r.N].x, z: r.P[r.N].z })), { x: 3330, z: -987.5 }]; // (r: how much further its kerbs stay off, where streets meet at a slant; the Johor run's towns, where their roads in end, the city link's start)
export const ROADS = [A, M, K1, K2, K3, RW, D, Y, V, S, ...STREETS, T, TR, PL, PG, ...UTURNS, CR, SL, VL, ON, NR, NPL, NPG, NA, NU, TD, TDA, HT, ...FUEL_SITES.map(f => f.lane), BP1, BP2, DP, DS, MP, W, ...KARAK_ROADS, KU, D3, Y3, D4, Y4, ...['gombakToll', 'gentingToll', 'karakToll', 'kuantanToll'].map(n => {
  const { r, i } = KP[n], w = r === GH ? 22 : 36; // (over its widest: the booths)
  return Object.assign(makeRoad(Array.from({ length: 31 }, (_, k) => i - 60 + 4 * k).map(j => [r.P[j].x, r.P[j].y, r.P[j].z]), false, w, 0.05), { plaza: true });
}), D2, Y2, ...SIDE.map(p => p.apron), ...Object.values(SIGHTS).map(p => p.apron), ...KQ_PARKS.map(p => p.apron), ...CP_ROADS, ...UG_ROADS, XK, XW, KS, WS, NW,
  ...JOHOR_ROADS, ...JTOLLS.map(({ r, i, w }) => Object.assign(makeRoad(Array.from({ length: 31 }, (_, k) => i - 60 + 4 * k).map(j => [r.P[j].x, r.P[j].y, r.P[j].z]), false, w + 1.5, 0.05), { plaza: true, run: 'johor' })),
  ...JSIDE.map(p => p.apron), ...ADDED]; // (ADDED: roads/core.js)
addCells(ROADS);
