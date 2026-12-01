// countries/my/map.js - Malaysia's maps: the roads on them (MAP_ROADS), its marked spots by kind (MARKS), its places (MAP_PLACES), the overview's roads by kind (OV_ROADS) and its teleports (TP_SPOTS) - ui/map.js draws them. Uses: roads, world/stations, world/workshops.
import { A, M, K1, K2, K3, RW, STREETS, T, TR, PL, ISF, CR, SL, VL, VIL, ON, NR, NPL, NA, NU, PITS, RIG, TD, TANKER_DEPOT, HT, HOME_BAY, BP1, BP2, DS, DRAG, W, WEST, XK, XW, KS, WS, NW, KARAK_ROADS, TL, GA, GD, GRR, KK, KP, GH, LP, GU, EC, GB, EX1, EN1, EX2, EN2, JR, RR, KU, KQ, kqStreet, HOMES, CP, CP_BAYS, V, SIGHTS, KQ_PARKS, SIDE, CITY, MID, SOUTH, SHOP, UTURNS, ADDED, JOHOR_ROADS, E2, SB, ML, BL, JL, JSLIPS, JOVER, JRINGS, JP, MELAKA, MK_STREETS, BATU_PAHAT, BP_STREETS, JOHOR_BAHRU, JB_STREETS, townStreet, DESK, HOME_SPOTS } from '../../roads/index.js';
import { nearestSample, spotOn, kTo, pitSpot } from '../../roads/core.js';
import { STATIONS } from '../../world/stations.js';
import { SHOPS } from '../../world/workshops.js';
export const [HOME_SPOT, HOME2_SPOT, HOME3_SPOT, HOME4_SPOT] = HOME_SPOTS;
export const MAP_ROADS = [A, M, K1, K2, K3, RW, ...STREETS, T, TR, PL, CR, SL, VL, ON, NR, NPL, NA, NU, TD, HT, BP1, BP2, DS, W, XK, XW, KS, WS, NW, ...KARAK_ROADS, KU, ...JOHOR_ROADS, ...ADDED.filter(r => r.added.map)];
// its marked spots, by kind (ui/map.js: MARKER_KINDS, the phone pad map's legend)
export const MARKS = { 'Fuel': STATIONS, 'Home & car park': [...HOMES, { x: CP.x1, z: (CP.z0 + CP.z1) / 2 }],
  'Mechanic & pits': [...SHOPS, ...PITS], 'Sights & views': [V.P[Math.round(V.N / 2)], ...Object.values(SIGHTS).map(p => p.apron.P[p.apron.N]), ...KQ_PARKS.map(p => p.apron.P[p.apron.N]), ...[[MELAKA, 'hill'], [MELAKA, 'tower'], [BATU_PAHAT, 'square'], [JOHOR_BAHRU, 'sultanIbrahim']].map(([T, n]) => ({ x: T.o[0] + T.marks[n].at[0], z: T.o[1] + T.marks[n].at[1] })), (r => r.P[r.N])(townStreet(JB_STREETS, 'Tambak Johor'))], 'Start lines': [T.P[ISF], NR.P[RIG]], 'Village': [VIL],
  'Drift, drag & mall': [{ x: 800, z: 600 }, { x: DRAG.x, z: DRAG.z0 }, { x: 1000, z: 1505 }] };
// its places, [name, the points it covers, the loop it's round]: the mini map fits the one it's in (ui/map.js: PLACES)
export const corners = (x0, x1, z0, z1) => [{ x: x0, z: z0 }, { x: x1, z: z1 }];
export const MAP_PLACES = [['City', corners(CITY.x0, CITY.x1, CITY.z0, CITY.z1)], ['Midtown', MID.ring.P],
  ['Southgate', SOUTH.ring.P], ['Airfield', corners(90, 500, -2980, -420)],
  ['Village', corners(VIL.x - VIL.r, VIL.x + VIL.r, VIL.z - VIL.r, VIL.z + VIL.r)],
  ['Drift park', corners(600, 992, 540, 660)], ['Drag strip', corners(1007, 1260, 140, 1260)], ['North Mall', corners(890, 1110, 1300, 1545)], ['Westhaven', WEST.ring.P], ['Kuantan', corners(KQ.o[0] + KQ.core[0], KQ.o[0] + KQ.core[1], KQ.o[1] + KQ.core[2], KQ.o[1] + KQ.core[3])],
  ['Teluk Cempedak', corners(KQ.o[0] + KQ.beach[2], KQ.o[0] + KQ.beach[3], KQ.o[1] + KQ.beach[4], KQ.o[1] + KQ.beach[5])],
  ...[MELAKA, BATU_PAHAT, JOHOR_BAHRU].map(T => [T.name, corners(T.o[0] + T.core[0], T.o[0] + T.core[1], T.o[1] + T.core[2], T.o[1] + T.core[3])]),
  ['Genting Highlands', [...TL.P, ...GA.P.slice(-120), ...GD.P.slice(0, 120)]], ['Gohtong Jaya', corners(GRR.c.x - 450, GRR.c.x + 450, GRR.c.z - 450, GRR.c.z + 450)],
  ['Circuit', [...T.P, ...PL.P], [T, PL]], ['Nordschleife', [...NR.P, ...NPL.P], [NR, NPL]], ['Mountain', M.P, [M]]];
// the overview's roads, by kind (ui/map.js: OV_KINDS) - whole roads, or [road, which samples]
export const OV_ROADS = { 'Runway': [RW], 'Streets': STREETS, 'Links & mountain roads': [K1, K2, K3, TR, BP1, BP2, NA, TD, HT, M, CR, SL, VL, DS, GH, GU, GA, TL, GD, EC, ...ADDED.filter(r => r.added.map)],
  'Highway': [[W, W.hw], GB, KU, SB, ML, BL, JL], 'Autobahn & expressways': [A, [W, i => !W.hw(i)], KK, LP, E2], 'Racetracks': [T, PL, NR, NPL],
  'Ramps & flyovers': [ON, ...UTURNS, NU, XK, XW, KS, WS, NW, EX1, EN1, EX2, EN2, JR, RR, GRR, ...JSLIPS, ...JOVER, ...JRINGS] };
// its teleports, [name, where, the spot, its region, its kind] - in the order of its lines in countries/teleports.js (the
// pad's: ui/map.js puts each in its place there)
export const roof = CP_BAYS[(CP.levels - 1) * CP_BAYS.length / CP.levels];
export const TP_SPOTS = [
  ['Racetrack', 'the start / finish line', spotOn([T], T.P[ISF].x, T.P[ISF].z, pitSpot(PITS[0]).heading), 'tracks', 'start'],
  ['Racetrack pits', 'outside the team garage', pitSpot(PITS[0]), 'tracks', 'mech'],
  ['Nordschleife', 'on the grid, behind the start line', spotOn([NR], NR.P[RIG - 3].x, NR.P[RIG - 3].z, pitSpot(PITS[1]).heading), 'tracks', 'start'],
  ['Nordschleife pits', 'outside the team garage', pitSpot(PITS[1]), 'tracks', 'mech'],
  ['Mountain', 'the viewpoint at the summit', spotOn([V], V.P[V.N >> 1].x, V.P[V.N >> 1].z, Math.PI), 'tracks', 'sight'],
  ['Autobahn', 'northbound, the long straight', spotOn([A], 2000, -3200, 0, 7), 'west', 'road'],
  ['Airfield', "the runway's south end", spotOn([RW], 150, -2900, 0), 'tracks', 'road'],
  ['Home', 'the drive outside the garage', HOME_SPOT, 'city', 'home'],
  ['City', 'downtown, on the avenue', spotOn(STREETS, 2700, -900, 0, 2.5), 'city', 'town'],
  ['Car park', 'a bay on the roof', { x: roof.x, y: roof.y, z: roof.z, heading: roof.out }, 'city', 'home'],
  ['Midtown', 'its middle', spotOn(STREETS, ...MID.bend(1000, -625), 0, 2.5), 'city', 'town'],
  ['Southgate', 'its middle', spotOn(STREETS, ...SOUTH.bend(1000, -2775), 0, 2.5), 'city', 'town'],
  ['Village', 'in among the houses', spotOn([CR, SL, VL], VIL.x, VIL.z, 0, 1.5), 'city', 'village'],
  ['Mechanic', 'in the workshop by home', { ...SHOP, y: 0, heading: 0 }, 'city', 'mech'],
  ['Fuel depot', 'off the valley road, by the loading gantry', (({ x, z, heading }) => ({ x: x - 40 * Math.sin(heading), y: 0, z: z - 40 * Math.cos(heading), heading }))(TANKER_DEPOT.bays[1]), 'city', 'fuel'],
  ['House tanker bay', 'beside the house, where the tanker unloads', (({ x, z, heading }) => ({ x: x - 22 * Math.sin(heading), y: 0, z: z - 22 * Math.cos(heading), heading }))(HOME_BAY), 'city', 'fuel'],
  ['Ring bypass', 'off the valley road, east of home', spotOn([BP1], BP1.P[12].x, BP1.P[12].z, 0, 2.25), 'city', 'road'],
  ['Drift park', 'north of Midtown', { x: 960, y: 0, z: 600, heading: -Math.PI / 2 }, 'city', 'fun'],
  ['Drag strip', 'behind the start line', { x: DRAG.x + 3, y: 0, z: DRAG.z0 - 12, heading: 0 }, 'tracks', 'fun'],
  ['North Mall', 'its car park', { x: 1000, y: 0, z: 1310, heading: 0 }, 'city', 'fun'],
  ['West road', "off the autobahn's west straight", spotOn([W], W.P[300].x, W.P[300].z, -Math.PI / 2, 5.45), 'west', 'road'],
  ['West service area', 'on the autobahn, 21 km out', spotOn([W], W.P[W.iS - 70].x, W.P[W.iS - 70].z, -Math.PI / 2, 11.9), 'west', 'road'],
  ['Westhaven', 'the city, 50 km west', spotOn(STREETS, ...WEST.bend(-50130, -1850), 0, 2.25), 'west', 'town'],
  ['Westhaven home', 'the drive outside the garage', HOME2_SPOT, 'west', 'home'],
  ['Gombak toll', 'the KL-Karak, short of the plaza', kTo(KK, KP.gombakToll.i - 70, 8.1), 'karak', 'road'],
  ['Genting Sempah', 'its rest area, eastbound', kTo(KK, KP.sempahRR.i - 60, 8.1), 'karak', 'road'],
  ['Genting Highlands road', 'up from Genting Sempah', kTo(GH, 40, 2.4), 'karak', 'road'],
  ['Genting Sempah mechanic', 'the workshop on the way up', kTo(SIDE.find(p => p.r === GH && !p.fuel).apron, 8), 'karak', 'mech'],
  ['Gohtong Jaya', 'the fuel station on the way up', kTo(GH, KP.gohtongFuel.i - 30, 2.4), 'karak', 'fuel'],
  ['Awana SkyWay', 'its car park, by the station', kTo(SIGHTS.skyway.apron, 6), 'karak', 'sight'],
  ['Chin Swee Temple', 'its car park, by the gate', kTo(SIGHTS.chinSwee.apron, 2), 'karak', 'sight'],
  ['Genting Highlands', 'the resort, at the top', kTo(TL, KP.topFuel.i - 30, 1.75), 'karak', 'town'],
  ['Genting mechanic', 'the workshop at the top', kTo(SIDE.find(p => p.r === TL && !p.fuel).apron, 8), 'karak', 'mech'],
  ['Genting lookout', 'over the valley, on the way down', kTo(SIGHTS.lookout.apron, 4), 'karak', 'sight'],
  ['Genting safe house', 'the drive outside its garage', HOME4_SPOT, 'karak', 'home'],
  ['Bentong', 'its rest area on the KL-Karak', kTo(KK, KP.bentongRR.i - 60, 8.1), 'karak', 'road'],
  ['Karak toll', 'the end of the KL-Karak', kTo(KK, KP.karakToll.i - 70, 8.1), 'karak', 'road'],
  ['Temerloh', 'its rest area on the LPT', kTo(LP, KP.temerlohRR.i - 60, 7.6), 'kuantan', 'road'],
  ...(KP.kuantanRR ? [['R&R Kuantan', 'the last rest area on the LPT', kTo(LP, KP.kuantanRR.i - 60, 7.6), 'kuantan', 'road']] : []),
  ['Kuantan', 'Jalan Mahkota, by the state mosque', kTo(kqStreet('Jalan Tanah Putih'), nearestSample(kqStreet('Jalan Tanah Putih'), KQ.o[0] + KQ.mosque[0], KQ.o[1] + KQ.mosque[1]), 2.25), 'kuantan', 'town'],
  ['Teluk Cempedak', 'the beach, at the end of the road', kTo(kqStreet('Jalan Teluk Sisik'), kqStreet('Jalan Teluk Sisik').N - 40, 2.25), 'kuantan', 'sight'],
  ['Kuantan home', 'the drive outside the garage', HOME3_SPOT, 'kuantan', 'home'],
  ...SIDE.filter(p => p.name).map(p => [`${p.fuel ? 'Fuel' : 'Mechanic'} on ${p.name.split(' - ')[0]}`, p.fuel ? 'Kuantan, at the pumps' : 'Kuantan, outside the workshop', kTo(p.apron, p.fuel ? 4 : 8), 'kuantan', p.fuel ? 'fuel' : 'mech']),
  ...(kqStreet('Jalan Padang Golf') ? [['Jalan Padang Golf', 'by the sea, to Tanjung Tembeling', kTo(kqStreet('Jalan Padang Golf'), 10, 2.25), 'kuantan', 'road']] : []),
  ...KQ_PARKS.map(p => p.kind === 'park' ? ['Teluk Cempedak car park', 'by the beach and its food stalls', kTo(p.apron, 3), 'kuantan', 'sight'] : ['Tanjung Tembeling', 'the lookout over the sea', kTo(p.apron, 4), 'kuantan', 'sight']),
  ['Sungai Besi toll', 'the North-South Expressway, short of the plaza', kTo(E2, JP.sungaiBesiToll.i - 70, 7.6), 'johor', 'road'],
  ...[[MELAKA, MK_STREETS, 'Jalan Laksamana', 'Jalan Laksamana, by Christ Church and the Stadthuys'], [BATU_PAHAT, BP_STREETS, 'Jalan Rahmat', 'Jalan Rahmat, in the town centre'],
    [JOHOR_BAHRU, JB_STREETS, 'Jalan Tebrau', 'Jalan Wong Ah Fook, by JB Sentral']].map(([T, streets, name, where]) => { const r = townStreet(streets, name); return [T.name, where, kTo(r, Math.min(r.N - 2, Math.max(2, nearestSample(r, T.o[0], T.o[1]))), 2.25), 'johor', 'town']; }),
  ['Airport departures', "the terminal's drop-off, to fly abroad", { x: DESK.x, y: 0, z: DESK.z, heading: Math.PI / 2 }, 'tracks', 'road'], // (in the box facing east: the kerb on the left, as Malaysia drives)
];
