// roads/roadside.js - the roadside aprons: fuel stations, workshops (SIDE; the Johor towns' JSIDE), the Genting sights, Kuantan's car parks. Uses: 10 files of roads/.
import KARAK from '../../karak.js?v=6';
import { nearestSample, apron } from './core.js';
import { K1 } from './links.js';
import { W } from './westhaven.js';
import { KP } from './karak.js';
import { KQ, kqStreet } from './kuantan.js';
import { NA } from './nordschleife.js';
import { townStreet } from './johor.js';
import { MELAKA, MK_STREETS } from './melaka.js';
import { BATU_PAHAT, BP_STREETS } from './batu-pahat.js';
import { JOHOR_BAHRU, JB_STREETS } from './johor-bahru.js';
export const aside = ([r, x, z, fuel, s = 1, name, town]) => {
  const i = nearestSample(r, x, z), half = fuel ? 20 : 9; // (Kuantan's fuel stations and workshop where OSM has them, either side of their street)
  return { r, i, fuel, half, s, name, town, apron: apron(r, i, fuel ? 46 : 66, half, s) };
};
export const SIDE = [[K1, 3900, -1230, true], [K1, 4010, -1225, false], [NA, 4548, 1835, true], [NA, 4548, 1925, false],
  [W, -3000, -1120, true], [W, -43000, -1500, true], [W, -43200, -1520, false],
  ...[KP.gohtongFuel, KP.topFuel].map(({ r, i }) => [r, r.P[i].x, r.P[i].z, true]), ...[KP.sempahShop, KP.topShop].map(({ r, i }) => [r, r.P[i].x, r.P[i].z, false]),
  ...(KQ.places ?? []).filter(([kind]) => kind === 'fuel' || kind === 'shop').map(([kind, name, x, z, s]) => [kqStreet(name), KQ.o[0] + x, KQ.o[1] + z, kind === 'fuel', s, name])].map(aside);
// and the Johor run's towns' (JSIDE: their fuel stations and a workshop where OSM has them, either side of their street)
export const JSIDE = [[MELAKA, MK_STREETS], [BATU_PAHAT, BP_STREETS], [JOHOR_BAHRU, JB_STREETS]].flatMap(([T, streets]) => T.places.map(([kind, name, x, z, s]) =>
  [townStreet(streets, name), T.o[0] + x, T.o[1] + z, kind === 'fuel', s, name, T.name])).map(aside);
for (const p of JSIDE) p.apron.run = 'johor';
// the Genting Highlands' sights, each on a paved site out from its road on the side gen.mjs made level for it (a
// margin inside): the Awana SkyWay's station on the way up, Chin Swee's temple, the lookout off the way down
export const SIGHTS = Object.fromEntries(['skyway', 'chinSwee', 'lookout'].map(n => {
  const { r, i } = KP[n], [s, out, along] = KARAK.sites[n];
  return [n, { r, i, s, len: out - 4, half: along - 2, apron: apron(r, i, out - 4, along - 2, s) }];
}));
// Kuantan's car parks off its streets: the beach car park at Teluk Cempedak, the lookout at Tanjung Tembeling (KQ.places)
export const KQ_PARKS = (KQ.places ?? []).filter(([kind]) => kind === 'park' || kind === 'view').map(([kind, name, x, z, s, out, along]) => {
  const r = kqStreet(name), i = nearestSample(r, KQ.o[0] + x, KQ.o[1] + z);
  return { kind, r, i, s, len: out, half: along, apron: apron(r, i, out, along, s) };
});
