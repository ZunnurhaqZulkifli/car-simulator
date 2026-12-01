// ui/map.js - the mini map (drawMap, MAP_ROADS, markers), the teleport menu (TELEPORTS), the overview map ('). Uses: roads, world, state, ui/panel, carpage.
import { A, M, K1, K2, K3, RW, STREETS, T, TR, PL, ISF, CR, SL, VL, VIL, ON, NR, NPL, NA, NU, PITS, RIG, TD, TANKER_DEPOT, HT, HOME_BAY, BP1, BP2, DS, DRAG, W, WEST, XK, XW, KS, WS, NW, KARAK_ROADS, TL, GA, GD, GRR, KK, KP, GH, LP, GU, EC, GB, EX1, EN1, EX2, EN2, JR, RR, KU, KQ, kqStreet, HOMES, CP, CP_BAYS, V, SIGHTS, KQ_PARKS, SIDE, CITY, MID, SOUTH, nearestSample, SHOP, UTURNS, ADDED, JOHOR_ROADS, E2, SB, ML, BL, JL, JSLIPS, JOVER, JRINGS, JP, MELAKA, MK_STREETS, BATU_PAHAT, BP_STREETS, JOHOR_BAHRU, JB_STREETS, townStreet, DESK, pieceNear } from '../roads/index.js';
import { state, pitSpot, HOME_SPOT, HOME2_SPOT, HOME4_SPOT, HOME3_SPOT } from '../state.js';
import { STATIONS } from '../world/stations.js';
import { SHOPS } from '../world/workshops.js';
import { frame } from '../carpage/frame.js';
import { panelOpen } from './panel.js';
// mini map, heading-up: the car's arrow always points up and the world turns round it (+X drawn on the left of +Z, as
// the view sees it). On a circuit, in a town, at the airfield, the village or the mountain loop it fits that whole
// place, the smallest first (a town inside the mountain's box wins) - for the three loops, within 200 m of the road too,
// as the Nordschleife's box takes in the mountain's summit; anywhere else it follows the car, seeing further ahead the
// faster it goes
export const mapEl = document.getElementById('map'), map = mapEl.getContext('2d'), MW = mapEl.clientWidth, MH = mapEl.clientHeight;
mapEl.width = MW * devicePixelRatio;
mapEl.height = MH * devicePixelRatio;
export const MAP_ROADS = [A, M, K1, K2, K3, RW, ...STREETS, T, TR, PL, CR, SL, VL, ON, NR, NPL, NA, NU, TD, HT, BP1, BP2, DS, W, XK, XW, KS, WS, NW, ...KARAK_ROADS, KU, ...JOHOR_ROADS, ...ADDED.filter(r => r.added.map)];
// its marked spots, by kind (the names are the phone pad map's legend)
export const MARKER_KINDS = [['Fuel', '#2ecc71', STATIONS], ['Home & car park', '#4fa8ff', [...HOMES, { x: CP.x1, z: (CP.z0 + CP.z1) / 2 }]],
  ['Mechanic & pits', '#ff8c1a', [...SHOPS, ...PITS]], ['Sights & views', '#ffd23f', [V.P[Math.round(V.N / 2)], ...Object.values(SIGHTS).map(p => p.apron.P[p.apron.N]), ...KQ_PARKS.map(p => p.apron.P[p.apron.N]), ...[[MELAKA, 'hill'], [MELAKA, 'tower'], [BATU_PAHAT, 'square'], [JOHOR_BAHRU, 'sultanIbrahim']].map(([T, n]) => ({ x: T.o[0] + T.marks[n].at[0], z: T.o[1] + T.marks[n].at[1] })), (r => r.P[r.N])(townStreet(JB_STREETS, 'Tambak Johor'))]], ['Start lines', '#ffffff', [T.P[ISF], NR.P[RIG]]], ['Village', '#c08a5a', [VIL]],
  ['Drift, drag & mall', '#c27bff', [{ x: 800, z: 600 }, { x: DRAG.x, z: DRAG.z0 }, { x: 1000, z: 1505 }]]];
export const MARKERS = MARKER_KINDS.flatMap(([, color, spots]) => spots.map(p => [p, color]));
{ // the mini map's legend, and the lap timer moved down below it
  const legend = document.getElementById('map-legend');
  legend.innerHTML = [['You', '#ff5a3c', 'you'], ...MARKER_KINDS.map(([name, color]) => [name, color, ''])]
    .map(([name, color, cls]) => `<span><i class="${cls}" style="--c:${color}"></i>${name}</span>`).join('');
  document.getElementById('laptime').style.top = document.getElementById('drag').style.top = legend.getBoundingClientRect().bottom + 6 + 'px';
}
export const roadsPath = roads => { // in metres: a point every 18 m, and the last (the loops close on themselves)
  const path = new Path2D();
  for (const r of roads) {
    path.moveTo(r.P[0].x, r.P[0].z);
    for (let i = 6; i <= r.N; i += 6) path.lineTo(r.P[i].x, r.P[i].z);
    path.lineTo(r.P[r.N].x, r.P[r.N].z);
  }
  return path;
};
export const roadPath = roadsPath(MAP_ROADS);
// and the same in 2 km squares, so the mini map strokes only the squares round what it shows
export const MAP_TILES = [...MAP_ROADS.reduce((m, r) => {
  for (let i = 0; i < r.N; i += 6) {
    const a = r.P[i], b = r.P[Math.min(i + 6, r.N)], k = Math.floor(a.x / 2000) + ',' + Math.floor(a.z / 2000);
    if (!m.has(k)) m.set(k, [Math.floor(a.x / 2000) * 2000 + 1000, Math.floor(a.z / 2000) * 2000 + 1000, new Path2D()]);
    m.get(k)[2].moveTo(a.x, a.z); m.get(k)[2].lineTo(b.x, b.z);
  }
  return m;
}, new Map()).values()];
export const corners = (x0, x1, z0, z1) => [{ x: x0, z: z0 }, { x: x1, z: z1 }];
export const PLACES = [['City', corners(CITY.x0, CITY.x1, CITY.z0, CITY.z1)], ['Midtown', MID.ring.P],
  ['Southgate', SOUTH.ring.P], ['Airfield', corners(90, 500, -2980, -420)],
  ['Village', corners(VIL.x - VIL.r, VIL.x + VIL.r, VIL.z - VIL.r, VIL.z + VIL.r)],
  ['Drift park', corners(600, 992, 540, 660)], ['Drag strip', corners(1007, 1260, 140, 1260)], ['North Mall', corners(890, 1110, 1300, 1545)], ['Westhaven', WEST.ring.P], ['Kuantan', corners(KQ.o[0] + KQ.core[0], KQ.o[0] + KQ.core[1], KQ.o[1] + KQ.core[2], KQ.o[1] + KQ.core[3])],
  ['Teluk Cempedak', corners(KQ.o[0] + KQ.beach[2], KQ.o[0] + KQ.beach[3], KQ.o[1] + KQ.beach[4], KQ.o[1] + KQ.beach[5])],
  ...[MELAKA, BATU_PAHAT, JOHOR_BAHRU].map(T => [T.name, corners(T.o[0] + T.core[0], T.o[0] + T.core[1], T.o[1] + T.core[2], T.o[1] + T.core[3])]),
  ['Genting Highlands', [...TL.P, ...GA.P.slice(-120), ...GD.P.slice(0, 120)]], ['Gohtong Jaya', corners(GRR.c.x - 450, GRR.c.x + 450, GRR.c.z - 450, GRR.c.z + 450)],
  ['Circuit', [...T.P, ...PL.P], [T, PL]], ['Nordschleife', [...NR.P, ...NPL.P], [NR, NPL]], ['Mountain', M.P, [M]]].map(([name, P, loop]) => {
  const xs = P.map(p => p.x), zs = P.map(p => p.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  // r: round its middle, so it fits whichever way the map has turned
  return { name, x0, x1, z0, z1, x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, z1 - z0) / 2 + 30, roads: loop, loop: loop && roadsPath(loop) };
});
// the middle (eased), px per metre, how far down the map it sits; the place it's in (looked up 4 times a second)
export const mapView = { x: state.x, z: state.z, s: 0.3, a: 0.66, at: null, look: 0 };

// teleport: ` (or a click on the mini map) lists the racetracks and places; picking one puts the car there, stopped.
// spotOn: on the nearest of these roads to (x, z), `side` m left of its centre line (traffic keeps left), facing
// whichever way along it is nearer the heading `toward`
export const spotOn = (roads, x, z, toward, side = 0) => {
  let r = roads[0], i = 0;
  for (const q of roads) { const k = nearestSample(q, x, z); if (Math.hypot(q.P[k].x - x, q.P[k].z - z) < Math.hypot(r.P[i].x - x, r.P[i].z - z)) r = q, i = k; }
  const L = r.L[i], h = Math.atan2(-L.z, L.x), back = Math.cos(h - toward) < 0, s = back ? -side : side; // L: its left, square to the way it runs
  return { x: r.P[i].x + L.x * s, y: r.P[i].y, z: r.P[i].z + L.z * s, heading: back ? h + Math.PI : h };
};
export const roof = CP_BAYS[(CP.levels - 1) * CP_BAYS.length / CP.levels];
export const kTo = (r, i, side = 0) => { const t = r.P[i + 1].clone().sub(r.P[i]); return spotOn([r], r.P[i].x, r.P[i].z, Math.atan2(t.x, t.z), side); }; // on road r at i, facing along it
// the teleport menu's regions, in tab order (a new road's teleports name one of these, or add it here), and the place
// kinds' icon tiles, coloured as the mini map's legend (MARKER_KINDS) where it has the kind
export const REGIONS = { city: 'Home & city', tracks: 'Circuits & tracks', west: 'Autobahn & Westhaven', karak: 'Genting & KL-Karak', kuantan: 'Kuantan (LPT)', johor: 'Johor run (NSE)' };
export const legendColor = name => MARKER_KINDS.find(k => k[0] === name)[1];
export const TP_KINDS = {
  home: [legendColor('Home & car park'), '<path d="M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-5h4v5"/>'],
  fuel: [legendColor('Fuel'), '<path d="M5 20V5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v15M3 20h13M5 10h9M14 8h2a2 2 0 0 1 2 2v6a1.5 1.5 0 0 0 3 0V8l-3-3"/>'],
  mech: [legendColor('Mechanic & pits'), '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>'],
  sight: [legendColor('Sights & views'), '<path d="M3 20l6-10 4 6 3-4 5 8z"/><circle cx="16" cy="6" r="2"/>'],
  start: [legendColor('Start lines'), '<path d="M5 21V4h12l-2.5 4L17 12H5"/>'],
  village: [legendColor('Village'), '<path d="M3 20h18M5 20v-7l4-3 4 3v7M13 20v-9l3-3 4 3v9"/>'],
  fun: [legendColor('Drift, drag & mall'), '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'],
  road: ['#3d8bfd', '<path d="M8 3L5 21M16 3l3 18M12 4v3M12 11v3M12 18v2"/>'], // (the overview map's autobahn & expressways)
  town: ['#b8c0ca', '<path d="M3 21h18M5 21V8l5-3v16M10 21V10h9v11M13 13h3M13 17h3"/>'],
};
export const TELEPORTS = [ // name, where, the spot, its region (a REGIONS key), its kind (a TP_KINDS key), its piece (below) - the menu groups them; the pad and probes go by index, so add at the end of a run's own lines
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
for (const t of TELEPORTS) t[5] = pieceNear(t[2].x, t[2].z); // its piece (roads/pieces.js): the nearest road's, there
export const teleportEl = document.getElementById('teleport');
// grouped by region: its tabs, the one you're in (the nearest teleport's) open on opening; the search box finds a place
// in every region by its name or line, each card then saying which region
export const tpTabs = document.getElementById('tp-tabs'), tpFind = document.getElementById('tp-find'), tpPlaces = document.getElementById('teleport-places');
export let tpRegion = 'city';
tpTabs.innerHTML = Object.entries(REGIONS).map(([k, name]) => `<button data-region="${k}">${name}</button>`).join('');
export function drawTeleports() {
  const q = tpFind.value.trim().toLowerCase();
  for (const b of tpTabs.children) b.classList.toggle('on', !q && b.dataset.region === tpRegion), b.setAttribute('aria-pressed', !q && b.dataset.region === tpRegion);
  tpPlaces.innerHTML = TELEPORTS.map(([name, where, , region, kind], n) => (q ? `${name} ${where}`.toLowerCase().includes(q) : region === tpRegion)
    ? `<button data-to="${n}" title="${name}: ${where}"><svg viewBox="0 0 24 24" aria-hidden="true" style="--kc:${TP_KINDS[kind][0]}">${TP_KINDS[kind][1]}</svg>${name}<small>${q ? REGIONS[region] + ' · ' : ''}${where}</small></button>` : '').join('')
    || '<p>No place matches that</p>';
  tpPlaces.parentElement.scrollTop = 0;
}
drawTeleports();
tpTabs.addEventListener('click', e => { const b = e.target.closest('button'); if (b) tpRegion = b.dataset.region, tpFind.value = '', drawTeleports(); });
tpFind.addEventListener('input', drawTeleports);
export const toggleTeleport = () => {
  teleportEl.hidden = !teleportEl.hidden || panelOpen;
  if (teleportEl.hidden) return;
  const d = t => Math.hypot(t[2].x - state.x, t[2].z - state.z);
  tpRegion = TELEPORTS.reduce((a, t) => d(t) < d(a) ? t : a)[3];
  tpFind.value = '';
  drawTeleports();
};
export const closeTeleport = () => { if (tpFind.value) tpFind.value = '', drawTeleports(); else teleportEl.hidden = true; }; // (Esc: a search first)
mapEl.addEventListener('click', toggleTeleport);
// the whole map, north up, for the phone pad's Map tab: a picture of the roads and markers (2048 px across, for its pinch zoom), its middle and scale (px
// per metre; +x is west, so both axes flip, as on the mini map), the places' names, the teleport list and the legend
export function mapOverview() {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const r of MAP_ROADS) for (const p of r.P) x0 = Math.min(x0, p.x), x1 = Math.max(x1, p.x), z0 = Math.min(z0, p.z), z1 = Math.max(z1, p.z);
  const s = 2048 / Math.max(x1 - x0, z1 - z0), w = Math.ceil((x1 - x0) * s) + 16, h = Math.ceil((z1 - z0) * s) + 16, x = (x0 + x1) / 2, z = (z0 + z1) / 2;
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d');
  g.translate(w / 2, h / 2);
  g.scale(-s, -s);
  g.translate(-x, -z);
  g.lineJoin = g.lineCap = 'round';
  g.lineWidth = 4 / s;
  g.strokeStyle = '#8a8a8a';
  g.stroke(roadPath);
  for (const [p, color] of MARKERS) {
    g.fillStyle = color;
    g.beginPath(); g.arc(p.x, p.z, 9 / s, 0, Math.PI * 2); g.fill();
  }
  return { img: c.toDataURL(), x, z, s, w, h, places: PLACES.map(p => [p.name, Math.round(p.x), Math.round(p.z)]), to: TELEPORTS.map(([name, where, , region, kind]) => [name, where, REGIONS[region], kind]), regions: Object.values(REGIONS),
    legend: MARKER_KINDS.map(([name, color]) => [name, color]) };
}
// the overview map: ' opens it over everything - every road, track and ramp north up (+x on the left, as the mini map
// draws it), coloured by kind and as wide as it really is once that's wider than a hairline, the places named once
// they're big enough to read, the markers and your car; scroll or pinch zooms round the pointer, a drag moves it
export const ovPath = parts => { // whole roads, or [road, which samples] - each 6th sample's stretch to the next
  const path = new Path2D();
  for (const part of parts) {
    const [r, on] = Array.isArray(part) ? part : [part, () => true];
    for (let i = 0; i < r.N; i += 6) if (on(i)) {
      const b = r.P[Math.min(i + 6, r.N)];
      if (!i || !on(i - 6)) path.moveTo(r.P[i].x, r.P[i].z);
      path.lineTo(b.x, b.z);
    }
  }
  return path;
};
export const OV_KINDS = [ // [legend, colour, roads, width (m), at least (px)], drawn in this order
  ['Runway', '#5d636b', [RW], 60, 4], ['Streets', '#878d94', STREETS, 9, 1.2], ['Links & mountain roads', '#d4d4d4', [K1, K2, K3, TR, BP1, BP2, NA, TD, HT, M, CR, SL, VL, DS, GH, GU, GA, TL, GD, EC, ...ADDED.filter(r => r.added.map)], 11, 1.6],
  ['Highway', '#2ec4b6', [[W, W.hw], GB, KU, SB, ML, BL, JL], 16, 2.2], ['Autobahn & expressways', '#3d8bfd', [A, [W, i => !W.hw(i)], KK, LP, E2], 34, 3], ['Racetracks', '#ff4f4f', [T, PL, NR, NPL], 14, 2.2],
  ['Ramps & flyovers', '#ffb020', [ON, ...UTURNS, NU, XK, XW, KS, WS, NW, EX1, EN1, EX2, EN2, JR, RR, GRR, ...JSLIPS, ...JOVER, ...JRINGS], 9, 1.6]].map(([name, color, roads, m, px]) => ({ name, color, m, px, path: ovPath(roads) }));
export const ovEl = document.getElementById('overview'), ovCv = document.getElementById('ov-map'), ovG = ovCv.getContext('2d');
export const ov = { x: 0, z: 0, s: 0, drag: null }; // its middle, px per metre (0: fit it all on opening)
export const OV_BOX = MAP_ROADS.reduce((b, r) => { for (const p of r.P) b.x0 = Math.min(b.x0, p.x), b.x1 = Math.max(b.x1, p.x), b.z0 = Math.min(b.z0, p.z), b.z1 = Math.max(b.z1, p.z); return b; },
  { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity });
export const ovFit = (left = 240) => { // all of it in the room right of the legend
  const s = 0.92 * Math.min((ovCv.clientWidth - left) / (OV_BOX.x1 - OV_BOX.x0), ovCv.clientHeight / (OV_BOX.z1 - OV_BOX.z0));
  Object.assign(ov, { x: (OV_BOX.x0 + OV_BOX.x1) / 2 + left / 2 / s, z: (OV_BOX.z0 + OV_BOX.z1) / 2, s });
};
export function ovZoom(f, mx = ovCv.clientWidth / 2, my = ovCv.clientHeight / 2) { // by f, the point under (mx, my) staying put
  const s = Math.min(8, Math.max(0.002, ov.s * f));
  ov.x += (mx - ovCv.clientWidth / 2) * (1 / s - 1 / ov.s);
  ov.z += (my - ovCv.clientHeight / 2) * (1 / s - 1 / ov.s);
  ov.s = s;
}
document.getElementById('ov-legend').innerHTML = '<b>Roads</b>' + OV_KINDS.toReversed().map(k => `<span><i style="--c:${k.color}"></i>${k.name}</span>`).join('') +
  '<b>Places</b>' + [...MARKER_KINDS.map(([name, color]) => [name, color, 'dot']), ['You', '#ff5a3c', 'you']].map(([name, color, cls]) => `<span><i class="${cls}" style="--c:${color}"></i>${name}</span>`).join('');
export const OV_PLACES = PLACES.toSorted((a, b) => b.r - a.r);
export const toggleOverview = () => { ovEl.hidden = !ovEl.hidden || panelOpen; };
export function drawOverview() {
  const dpr = devicePixelRatio, cw = ovCv.clientWidth, ch = ovCv.clientHeight, g = ovG;
  if (ovCv.width !== Math.round(cw * dpr) || ovCv.height !== Math.round(ch * dpr)) ovCv.width = Math.round(cw * dpr), ovCv.height = Math.round(ch * dpr);
  if (!ov.s) ovFit();
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, cw, ch);
  g.translate(cw / 2, ch / 2);
  g.scale(-ov.s, -ov.s);
  g.translate(-ov.x, -ov.z);
  g.lineJoin = g.lineCap = 'round';
  for (const k of OV_KINDS) {
    g.strokeStyle = k.color;
    g.lineWidth = Math.max(k.px, k.m * ov.s) / ov.s;
    g.stroke(k.path);
  }
  g.lineWidth = 1.5 / ov.s;
  g.strokeStyle = '#000';
  for (const [p, color] of MARKERS) {
    g.fillStyle = color;
    g.beginPath(); g.arc(p.x, p.z, 5 / ov.s, 0, Math.PI * 2); g.fill(); g.stroke();
  }
  // on the screen from here: the places' names, your car, north and the scale
  const at = (x, z) => [cw / 2 - (x - ov.x) * ov.s, ch / 2 - (z - ov.z) * ov.s];
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.font = '600 13px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(0, 0, 0, .85)';
  g.fillStyle = '#fff';
  const named = []; // (the biggest places first; a name that would overlap one already there waits until zoomed in)
  for (const p of OV_PLACES) if (p.r * ov.s > 22) {
    const [x, y] = at(p.x, p.z), w = g.measureText(p.name).width / 2 + 4;
    if (named.some(([a, b, v]) => Math.abs(a - x) < v + w && Math.abs(b - y) < 18)) continue;
    named.push([x, y, w]);
    g.strokeText(p.name, x, y); g.fillText(p.name, x, y);
  }
  const [cx, cy] = at(state.x, state.z);
  g.translate(cx, cy);
  g.rotate(-state.heading); // (heading 0 is north, up)
  g.fillStyle = '#ff5a3c';
  g.lineWidth = 1.5;
  g.strokeStyle = '#000';
  g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 8); g.lineTo(-7, 8); g.closePath(); g.fill(); g.stroke();
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const most = 140 / ov.s, e = 10 ** Math.floor(Math.log10(most)), m = [5, 2, 1].map(k => k * e).find(v => v <= most), y = ch - 44; // the longest 1, 2 or 5 x 10^n m that fits 140 px
  g.fillStyle = g.strokeStyle = '#fff';
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(16, y - 5); g.lineTo(16, y); g.lineTo(16 + m * ov.s, y); g.lineTo(16 + m * ov.s, y - 5); g.stroke();
  g.textAlign = 'left';
  g.fillText(m >= 1000 ? `${m / 1000} km` : `${m} m`, 16, y - 16);
  g.fillText('N \u2191', 16, y - 40);
}
ovEl.addEventListener('wheel', e => { // (not the look-round swipe under it)
  e.preventDefault();
  e.stopPropagation();
  ovZoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX, e.clientY);
}, { passive: false });
ovCv.addEventListener('pointerdown', e => { ovCv.setPointerCapture(e.pointerId); ovCv.classList.add('drag'); ov.drag = [e.clientX, e.clientY]; });
ovCv.addEventListener('pointermove', e => {
  if (!ov.drag) return;
  ov.x += (e.clientX - ov.drag[0]) / ov.s;
  ov.z += (e.clientY - ov.drag[1]) / ov.s;
  ov.drag = [e.clientX, e.clientY];
});
for (const type of ['pointerup', 'pointercancel']) ovCv.addEventListener(type, () => { ov.drag = null; ovCv.classList.remove('drag'); });
document.getElementById('ov-tools').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.zoom) ovZoom(+b.dataset.zoom);
  if ('fit' in b.dataset) ovFit();
  if ('me' in b.dataset) Object.assign(ov, { x: state.x, z: state.z, s: Math.max(ov.s, 0.3) });
  if ('leave' in b.dataset) { ovEl.hidden = true; frame.contentWindow.focus(); } // its keys work natively again
});
// self-check: zooming in round a point and back out leaves the view where it was
{
  const was = { ...ov }, x = 1, z = 2, s = 0.05;
  Object.assign(ov, { x, z, s });
  ovZoom(2, 100, 50); ovZoom(0.5, 100, 50);
  console.assert(Math.abs(ov.x - x) < 1e-6 && Math.abs(ov.z - z) < 1e-6 && Math.abs(ov.s - s) < 1e-9, 'zooming in and out round a point should come back', ov);
  Object.assign(ov, was);
}
export function drawMap(dt) {
  if ((mapView.look -= dt) <= 0) {
    mapView.look = 0.25;
    mapView.at = PLACES.find(p => state.x > p.x0 - 60 && state.x < p.x1 + 60 && state.z > p.z0 - 60 && state.z < p.z1 + 60 &&
      (!p.roads || p.roads.some(r => r.P.some(q => (q.x - state.x) ** 2 + (q.z - state.z) ** 2 < 200 ** 2))));
  }
  const at = mapView.at, k = 1 - Math.exp(-dt * 3), fit = Math.min(MW, MH) / 2 - 8, dpr = devicePixelRatio;
  mapView.x += ((at ? at.x : state.x) - mapView.x) * k;
  mapView.z += ((at ? at.z : state.z) - mapView.z) * k;
  mapView.a += ((at ? 0.5 : 0.66) - mapView.a) * k;
  mapView.s *= (fit / (at ? at.r : 300 + Math.abs(state.speed) * 6) / mapView.s) ** k; // zooms evenly, in or out
  map.setTransform(dpr, 0, 0, dpr, 0, 0);
  map.clearRect(0, 0, MW, MH);
  map.translate(MW / 2, MH * mapView.a);
  map.rotate(state.heading);
  map.scale(-mapView.s, -mapView.s);
  map.translate(-mapView.x, -mapView.z);
  map.lineJoin = map.lineCap = 'round';
  map.lineWidth = 4 / mapView.s;
  map.strokeStyle = '#8a8a8a';
  const seen = Math.hypot(MW, MH) / mapView.s + 1500; // (each square's middle within this of the map's)
  for (const [x, z, p] of MAP_TILES) if (Math.abs(x - mapView.x) < seen && Math.abs(z - mapView.z) < seen) map.stroke(p);
  if (at?.loop) { // the track or the loop itself, picked out
    map.lineWidth = 2.5 / mapView.s;
    map.strokeStyle = '#f2f2f2';
    map.stroke(at.loop);
  }
  map.lineWidth = 1.5 / mapView.s;
  map.strokeStyle = '#000';
  for (const [p, color] of MARKERS) {
    map.fillStyle = color;
    map.beginPath(); map.arc(p.x, p.z, 4.5 / mapView.s, 0, Math.PI * 2); map.fill(); map.stroke();
  }
  // the arrow, pointing up as the car does, where the transform above puts the car
  const u = (mapView.x - state.x) * mapView.s, v = (mapView.z - state.z) * mapView.s, c = Math.cos(state.heading), sn = Math.sin(state.heading);
  map.setTransform(dpr, 0, 0, dpr, (MW / 2 + u * c - v * sn) * dpr, (MH * mapView.a + u * sn + v * c) * dpr);
  map.fillStyle = '#ff5a3c';
  map.lineWidth = 1.5;
  map.beginPath(); map.moveTo(0, -8); map.lineTo(5.5, 6); map.lineTo(-5.5, 6); map.closePath(); map.fill(); map.stroke();
  map.setTransform(dpr, 0, 0, dpr, 0, 0);
  map.font = '600 10px system-ui, sans-serif';
  map.letterSpacing = '1.5px';
  map.fillStyle = 'rgba(255, 255, 255, .85)';
  map.textAlign = 'left';
  map.textBaseline = 'alphabetic';
  if (at) map.fillText(at.name.toUpperCase(), 10, 18);
  // north (+Z), on the map's edge straight out from the arrow's spot
  const nx = Math.sin(state.heading), ny = -Math.cos(state.heading), cx = MW / 2, cy = MH * mapView.a;
  const t = Math.min(((nx > 0 ? MW - cx : cx) - 12) / Math.abs(nx), ((ny > 0 ? MH - cy : cy) - 12) / Math.abs(ny));
  map.fillStyle = 'rgba(0, 0, 0, .6)';
  map.beginPath(); map.arc(cx + nx * t, cy + ny * t, 8, 0, Math.PI * 2); map.fill();
  map.fillStyle = '#fff';
  map.textAlign = 'center';
  map.textBaseline = 'middle';
  map.letterSpacing = '0px';
  map.fillText('N', cx + nx * t, cy + ny * t + 0.5);
}
