// node gen.mjs - the run from the city to Johor Bahru for drive.html: each road's centre line and its places
// (public/js/johor.js) and the land round them (public/js/johor-terrain.bin, gzipped), from the OpenStreetMap ways
// fetch.mjs cached ((c) OpenStreetMap contributors, ODbL) and the AWS terrain tiles (tools/karak/dem.mjs: SRTM via
// Mapzen). The North-South Expressway's southern route (E2), Sungai Besi to Johor Bahru, shrunk to K = 0.3 of its size
// (heights too, so its grades stay real) about its first node at world PIN, south of the city: real east -x, north +z,
// as the Karak run. The roads off it to Melaka (Ayer Keroh) and Batu Pahat (Ayer Hitam, FT50) and on into Johor Bahru
// shrunk with it (one map); the three towns at real size, each where its road in arrives (town.mjs). A link (SB) from
// the city's ring road's south side over the valley road and the track road to the E2's start, as the Gombak link.
// OUT=<dir> writes both files there instead, to try a change before it goes live; OVERLAPS=1 lists roads too close
import fs from 'node:fs';
import zlib from 'node:zlib';
import { route, metres } from '../karak/osm.mjs';
import { elev } from '../karak/dem.mjs';
import { middle, cut, arc, unit2, bez2, every, everyTo, roundLine, clip, nearest, ease, leftOf, smooth, settle, nearestSeeds, filter, profiler } from '../karak/lib.mjs';
import { dist } from '../karak/osm.mjs';
import { town } from './town.mjs';
import * as THREE from '../karak/.cache/three.module.js';

const OUT = process.env.OUT ? new URL(`file://${process.env.OUT}/`) : new URL('../../public/js/', import.meta.url);
const CACHE = new URL('./.cache/', import.meta.url), load = f => JSON.parse(fs.readFileSync(new URL(f, CACHE))).elements;
const P = (lat, lon) => ({ lat, lon });
const K = 0.3, SB = P(3.0368042, 101.7059511), PIN = [5150, -5400]; // the E2's first node (Sungai Besi), where it sits
const world = q => { const [e, n] = metres(q.lat, q.lon, SB.lat, SB.lon); return [PIN[0] - e * K, PIN[1] + n * K]; };
const R0 = 6371008.8, COS = Math.cos(3.3 * Math.PI / 180); // (as osm.mjs's metres)
const realOf = ([x, z]) => P(SB.lat + (z - PIN[1]) / K / R0 * 180 / Math.PI, SB.lon + (PIN[0] - x) / K / (R0 * COS) * 180 / Math.PI);

// --- the E2, both carriageways routed Sungai Besi to its end at Pandan (Johor Bahru), their middle; shrunk ---
const e2 = load('e2.json').filter(w => w.type === 'way' && w.geometry);
const E2END = P(1.5215, 103.7640);
const mainline = middle(route(e2, () => true, SB, E2END, () => 1, 300), route(e2, () => true, E2END, SB, () => 1, 300), 140);
const ROADS = {}; // world [x, z] lines every 10 m
ROADS.E2 = every(roundLine(every(mainline.map(world), 10), 20), 10); // (corners rounded: OSM's nodes are kinks, 0.3 of their size)
const E = ROADS.E2;

// --- the places on it: toll plazas (Sungai Besi at the start, Skudai), the rest areas, the exits ---
const onE2 = q => nearest(E, world(q));
const kAK = onE2(P(2.3004, 102.3104)), kAH = onE2(P(1.9305, 103.1863)); // (the exits' tolls, on their links)

// --- the interchanges (dumbbells): a ring each side of the E2 at k, 80 m out, joined by a bridge over it (O); off and
// onto each carriageway on its own side (1: southbound off, 2: southbound on, 3: northbound off, 4: northbound on - the
// southbound carriageway on the E2's left, + side; traffic keeps left), alongside 24 m out, into the outer lane (7.6 m)
// over 150 m; the town's road out of its ring's far side. RINGS: centre, radius
const RINGS = {}, D = 80, RR = 20, LEG = RR + 1.5;
function interchange(p, k, side) {
  const L = leftOf(E, k), t = unit2(E[k - 1], E[k + 1]), at = (j, o) => { const Lj = leftOf(E, j); return [E[j][0] + Lj[0] * o, E[j][1] + Lj[1] * o]; };
  const ring = g => [E[k][0] + L[0] * g * D, E[k][1] + L[1] * g * D], dir = (g, a) => [-g * L[0] * Math.cos(a) + t[0] * Math.sin(a), -g * L[1] * Math.cos(a) + t[1] * Math.sin(a)]; // (a leg's way out: 0 towards the E2, +60 degrees ahead)
  const leg = (g, a) => { const c = ring(g), d = dir(g, a); return [[c[0] + d[0] * LEG, c[1] + d[1] * LEG], d]; };
  RINGS[p + 'R'] = { c: ring(side), r: RR, k }; RINGS[p + 'F'] = { c: ring(-side), r: RR, k };
  const N = 70, B = 12, deg = Math.PI / 3, span = (j0, j1) => { const out = []; for (let j = j0; Math.sign(j1 - j0) * (j1 - j) >= 0; j += Math.sign(j1 - j0)) out.push(j); return out; };
  for (const [n, g, exit] of [['1', 1, true], ['2', 1, false], ['3', -1, true], ['4', -1, false]]) {
    const [A, d] = leg(g, (exit === g > 0 ? -1 : 1) * deg), way = g > 0 ? t : [-t[0], -t[1]], near = k + (exit === g > 0 ? -B : B), far = k + (exit === g > 0 ? -N : N);
    if (exit) { const run = span(far, near).map((j, m) => at(j, g * (7.6 + 16.4 * ease(m * 10 / 150)))); ROADS[p + n] = every([...run, ...bez2(run.at(-1), way, A, [-d[0], -d[1]], 45, 10)], 10); }
    else { const js = span(near, far), run = js.map((j, m) => at(j, g * (7.6 + 16.4 * ease((js.length - 1 - m) * 10 / 150)))); ROADS[p + n] = every([A, ...bez2(A, d, run[0], way, 45, 10), ...run.slice(1)], 10); }
  }
  ROADS[p + 'O'] = every([leg(-1, 0)[0], leg(1, 0)[0]], 10); // (from the - ring to the + ring)
  return { k, side, out: leg(side, Math.PI) };
}
const MELAKA_M = P(2.1944, 102.2492), BP_M = P(1.8510, 102.9330), JB_M = P(1.4640, 103.7620); // (the towns' middles: Christ Church, Jalan Rahmat, JB Sentral)
const sideOf = (k, q) => { const L = leftOf(E, k), w = world(q); return Math.sign((w[0] - E[k][0]) * L[0] + (w[1] - E[k][1]) * L[1]); };
const AK = interchange('AK', kAK, sideOf(kAK, MELAKA_M)), AH = interchange('AH', kAH, sideOf(kAH, BP_M));

// --- the towns (town.mjs, at real size in their own frames) and the roads in: the real road from the exit's toll (or
// the E2's end) to where it meets the town's first street, shrunk with the E2, out of the ring straight for 500 m, then
// onto its line; each town placed so its first street starts where its road in ends ---
const links = load('links.json').filter(w => w.type === 'way' && w.geometry), notMotorway = w => w.tags.highway !== 'motorway';
const lcost = w => /^(trunk|primary)$/.test(w.tags.highway) ? 1 : /link/.test(w.tags.highway) ? 2 : 3;
const metresAt = (M, q) => { const [e, n] = metres(q.lat, q.lon, M.lat, M.lon); return [-e, n]; };
const realAt = (M, [x, z]) => P(M.lat + z / R0 * 180 / Math.PI, M.lon - x / (R0 * COS) * 180 / Math.PI);
const TOWNS = {};
// start: { out: [a ring's leg, its way out] } or { from: [x, z] } (the E2's end); from, entry: the real road's ends
function townLink(name, start, from, entry, cfg) {
  let line = route(links, notMotorway, from, entry, lcost, 300).map(world);
  const T0 = town({ ...cfg, link: [] }), first = T0.streets[0][1][0], E0 = world(realAt(cfg.M, [first[0], first[2]])); // (where its first street starts, on the map)
  if (start.out) { // out of the ring, straight 500 m, then onto the road's line where it's 900 m out
    const [A, d] = start.out, j = line.findIndex(q => Math.hypot(q[0] - A[0], q[1] - A[1]) > 900), S = [A[0] + d[0] * 500, A[1] + d[1] * 500];
    line = [A, S, ...bez2(S, d, line[j], unit2(line[j], line[j + 2]), 200, 16), ...line.slice(j + 1)];
  } else { // on from the E2's end on its heading, onto the road's line where it's 400 m out
    const A = start.from, d = unit2(E.at(-4), A), j = line.findIndex(q => Math.hypot(q[0] - A[0], q[1] - A[1]) > 700);
    line = [A, ...bez2(A, d, line[j], unit2(line[j], line[j + 2]), 280, 20), ...line.slice(j + 1)];
  }
  const k = nearest(line, E0), s = arc(line), j = s.findIndex(v => v > s[k] - 450), second = T0.streets[0][1][2], dIn = unit2([first[0], first[2]], [second[0], second[2]]); // (into the town's first street on its heading, over the last 450 m)
  ROADS[name] = everyTo(roundLine(every([...line.slice(0, j + 1), ...bez2(line[j], unit2(line[j - 1], line[j]), E0, dIn, 160, 14)], 10), 15), 10);
  const O = [E0[0] - first[0], E0[1] - first[2]];
  TOWNS[cfg.key] = { ...town({ ...cfg, link: ROADS[name].map(([x, z]) => [x - O[0], z - O[1]]) }), o: O.map(v => Math.round(v * 10) / 10), name: cfg.name, road: name };
}

// --- the towns' streets ([name, OSM name, from, to, dual]: the first the way in), seas, landmarks ---
const MELAKA = { key: 'melaka', name: 'Melaka', file: 'melaka.json', M: MELAKA_M, sea: P(2.1800, 102.2350), keep: [-2600, 3400, -2600, 2600],
  spec: [
    ['Jalan Taming Sari - Jalan Bendahara', /Taming Sari|Tun Sri Lanang|Bendahara/, P(2.21514, 102.25903), P(2.19601, 102.25133), false],
    ['Jalan Laksamana - Jalan Laksamana Cheng Ho', /^Jalan Laksamana$|Temenggong|Laksamana Cheng Ho$/, P(2.19437, 102.24869), P(2.19416, 102.26187), false],
    ['Jalan Kota - Jalan Merdeka', /^Jalan Kota$|Tun Khalil Yaakob|^Jalan Merdeka$/, P(2.19394, 102.24842), P(2.18766, 102.25591), false],
    ['Jalan Parameswara', /Parameswara/, P(2.19152, 102.25101), P(2.18889, 102.26185), false],
    ['Jalan Hang Jebat', /Hang Jebat/, P(2.19496, 102.24832), P(2.19818, 102.24452), false],
    ['Jalan Tun Tan Cheng Lock', /Tun Tan Cheng Lock/, P(2.19458, 102.24770), P(2.19907, 102.24173), false],
    ['Jalan Kota Laksamana', /^Jalan Kota Laksamana$/, P(2.19496, 102.24707), P(2.19802, 102.24024), false],
    ['Jalan Syed Abdul Aziz', /Syed Abdul Aziz/, P(2.19127, 102.24085), P(2.18301, 102.26051), true],
    ['Jalan Munshi Abdullah', /Munshi Abdullah/, P(2.19524, 102.25519), P(2.20111, 102.24771), false],
    ['Jalan Bunga Raya', /Bunga Raya/, P(2.19631, 102.25103), P(2.20336, 102.25289), false],
    ['Jalan Hang Tuah', /Hang Tuah/, P(2.20722, 102.24495), P(2.20115, 102.24766), false],
    ['Jalan Puteri Hang Li Poh', /Hang Li Poh/, P(2.20484, 102.26124), P(2.19616, 102.25536), false],
    ['Jalan Ong Kim Wee', /Ong Kim Wee/, P(2.19923, 102.24153), P(2.20511, 102.24544), false],
    ['Jalan Tun Perak', /Tun Perak/, P(2.20729, 102.24495), P(2.21747, 102.24125), false],
    ['Jalan Tun Mutahir', /Tun Mutahir/, P(2.20523, 102.24564), P(2.20766, 102.25264), false],
  ],
  colour: { 354761088: 8, 104954182: 8, 103942675: 8, 599121851: 8, 170829528: 8 }, // (the Stadthuys, Christ Church, the clock tower, the governor's museum, the heritage gallery: Dutch red)
  skip: [105110213, 170829535, 599113640], // (Menara Taming Sari, St Paul's Church, the Porta de Santiago: modelled)
  marks: ({ at, way, foot, mid, lines }) => {
    const hill = at(P(2.19255, 102.24960)), d = Math.min(...lines.flatMap(l => l.pts.map(p => Math.hypot(p[0] - hill[0], p[1] - hill[1])))); // (St Paul's Hill, as far out as the streets round it allow)
    const ruin = foot(way(170829535)), gate = foot(way(599113640)), tower = mid(foot(way(105110213)));
    return { hill: { at: hill, r: Math.min(95, d - 16), h: 24, clear: Math.min(95, d - 16) }, ruin: { at: mid(ruin), foot: ruin.map(p => p.map(v => Math.round(v * 10) / 10)) },
      gate: { at: mid(gate), foot: gate.map(p => p.map(v => Math.round(v * 10) / 10)), clear: 12 }, tower: { at: tower, h: 110, clear: 20 } };
  } };
const BATU_PAHAT = { key: 'batuPahat', name: 'Batu Pahat', file: 'batu-pahat.json', M: BP_M, keep: [-2600, 2400, -2600, 2400],
  spec: [
    ['Jalan Kluang', /Jalan Kluang/, P(1.86119, 102.95150), P(1.84698, 102.93829), true],
    ['Jalan Rahmat', /Jalan Rahmat/, P(1.84673, 102.93801), P(1.85078, 102.92484), false],
    ['Jalan Bakau Condong', /Bakau Condong/, P(1.85446, 102.94644), P(1.85899, 102.92508), false],
    ['Jalan Tanjung Laboh', /Tanjung Laboh/, P(1.84660, 102.93827), P(1.83817, 102.94596), true],
    ['Jalan Pantai - Jalan Shahbandar', /Jalan Pantai|Shahbandar/, P(1.83829, 102.92400), P(1.85866, 102.92495), false],
    ['Jalan Ampuan - Jalan Tongkang Pechah', /Ampuan|Zabedah|Tongkang Pechah/, P(1.83861, 102.93065), P(1.86502, 102.93896), false],
    ['Jalan Sultanah', /Sultanah/, P(1.84958, 102.93381), P(1.85161, 102.92490), false],
    ['Jalan Abu Bakar', /Abu Bakar/, P(1.85146, 102.93199), P(1.85305, 102.92492), false],
    ['Jalan Mohd Akil', /Mohd Akil/, P(1.85136, 102.92816), P(1.85906, 102.93055), false],
    ['Jalan Omar', /Jalan Omar/, P(1.85569, 102.93331), P(1.84832, 102.93269), false],
    ['Jalan Pegawai', /Pegawai/, P(1.85596, 102.93948), P(1.84803, 102.93544), false],
    ['Jalan Cengal', /Cengal/, P(1.86063, 102.92519), P(1.85967, 102.93705), false],
    ['Jalan Lim Yew Leong', /Lim Yew Leong/, P(1.85164, 102.94333), P(1.84891, 102.94874), false],
  ],
  marks: ({ at }) => ({ square: { at: at(P(1.84677, 102.93452)), clear: 30 } }) }; // (Dataran Penggaram)
const JOHOR_BAHRU = { key: 'johorBahru', name: 'Johor Bahru', file: 'jb.json', M: JB_M, embank: ['Tambak Johor'], sea: P(1.4510, 103.7620), keep: [-3000, 2600, -1600, 2800],
  spec: [
    ['Jalan Tebrau - Jalan Wong Ah Fook', /Tebrau|Wong Ah Fook/, P(1.48758, 103.76633), P(1.45685, 103.76542), true],
    ['Jalan Tun Abdul Razak', /Tun Abdul Razak$/, P(1.48616, 103.74679), P(1.45540, 103.76315), true],
    ['Persiaran Abu Bakar Sultan - Jalan Ismail Sultan', /Abu Bakar Sultan|Ismail Sultan/, P(1.45776, 103.74508), P(1.46239, 103.77355), true],
    ['Jalan Lingkaran Dalam', /Lingkaran Dalam/, P(1.46316, 103.74507), P(1.47280, 103.76260), true],
    ['Jalan Ayer Molek', /Ayer Molek/, P(1.45457, 103.75971), P(1.46337, 103.75535), false],
    ['Jalan Abdullah Ibrahim', /Abdullah Ibrahim/, P(1.46436, 103.75911), P(1.45868, 103.76277), false],
    ['Jalan Trus', /Jalan Trus/, P(1.46375, 103.76105), P(1.45649, 103.76461), false],
    ['Jalan Yahya Awal', /Yahya Awal/, P(1.46337, 103.75535), P(1.48481, 103.74942), false],
    ['Jalan Abdul Rahman Andak', /Abdul Rahman Andak/, P(1.46436, 103.75911), P(1.47836, 103.74944), false],
    ['Jalan Gertak Merah', /Gertak Merah/, P(1.45558, 103.75149), P(1.46458, 103.75664), false],
    ['Jalan Storey', /Storey/, P(1.46978, 103.76124), P(1.47041, 103.76542), false],
    ['Jalan Bukit Chagar', /Bukit Chagar/, P(1.47036, 103.76620), P(1.46363, 103.76868), false],
    ['Jalan Ibrahim Sultan', /Ibrahim Sultan/, P(1.46231, 103.77366), P(1.46979, 103.78211), false],
    ['Tambak Johor', null, [P(1.45797, 103.76663), P(1.45690, 103.76770), P(1.45565, 103.76829), P(1.45354, 103.76897), P(1.45250, 103.76929)]], // (the Causeway: off Jalan Ismail Sultan by the CIQ, along OSM's line to the border halfway over)
  ],
  marks: ({ at, named, foot, mid }) => { const b = named(/^Bangunan Sultan Ibrahim$/); // (its tower, 64 m, over the middle of its block)
    return { sultanIbrahim: { at: b ? mid(foot(b)) : at(P(1.45782, 103.76113)) } }; },
  colour: {} };
townLink('ML', AK, P(2.3004, 102.3104), P(2.21514, 102.25903), MELAKA);
townLink('BL', AH, P(1.9305, 103.1863), P(1.86119, 102.95150), BATU_PAHAT);
townLink('JL', { from: E.at(-1) }, P(1.5230, 103.7625), P(1.48758, 103.76633), JOHOR_BAHRU);

// --- the link from the city (SB): off the ring road's south side at x 3330, over the valley road (K1, z -1233) and,
// curving away from the city, the track road (TR, x 3550) on one viaduct, down between the track road and the old
// hills' highest (up to 96 m round x 4500, z -1800: tools/johor/README.md) to run along their foot outside them (z
// -2050), round past the track's far end, then straight to the E2's start - a 2+2 highway, as the Gombak link
{
  const d0 = unit2(E[0], E[3]), arc = (cx, cz, r, a0, a1, n = 30) => Array.from({ length: n }, (_, j) => { const a = a0 + (a1 - a0) * (j + 1) / n; return [cx + r * Math.cos(a), cz + r * Math.sin(a)]; });
  ROADS.SB = every([[3330, -994.5], [3330, -1100], [3330, -1240], ...arc(3530, -1240, 200, Math.PI, Math.PI * 1.5, 45), // (over K1, round over TR heading +x)
    [3700, -1440], ...arc(3700, -1590, 150, Math.PI / 2, 0), [3850, -1850], ...arc(4050, -1850, 200, Math.PI, Math.PI * 1.5), // (down the east side of TR, round onto z -2050)
    [4900, -2050], ...arc(4900, -2300, 250, Math.PI / 2, 0), [5150, -3200], [5150, -4200], ...bez2([5150, -4200], [0, -1], E[0], d0, 400, 12)], 10);
}

// --- the places along the way, [road, where]: toll plazas, rest-and-service areas (fuel both sides, a workshop), the
// exits (for their signs) ---
const PLACES = {
  sungaiBesiToll: ['E2', E[30]], skudaiToll: ['E2', world(P(1.5822, 103.6457))],
  serembanRR: ['E2', world(P(2.7605, 101.8380))], ayerKerohRR: ['E2', world(P(2.3640, 102.2468))], pagohRR: ['E2', world(P(2.1350, 102.7460))], machapRR: ['E2', world(P(1.8961, 103.2265))],
  ayerKerohToll: ['ML', ROADS.ML[28]], ayerHitamToll: ['BL', ROADS.BL[28]], ayerKerohExit: ['E2', E[kAK]], ayerHitamExit: ['E2', E[kAH]],
};
for (const p of Object.values(PLACES)) p[2] = nearest(ROADS[p[0]], p[1]);
const PADS = Object.entries(PLACES).filter(([n]) => !/Exit/.test(n)).map(([name, [road, , k]]) => {
  const [before, after, half] = /Toll/.test(name) ? (road === 'E2' ? [240, 240, 38] : [200, 200, 26]) : [120, 240, 62], at = arc(ROADS[road])[k];
  return [road, at - before, at + after, half];
});

// --- the land: a 20 m grid in 960 m tiles within 1.55 km of a road ---
const CELL = 20, TILE = 48, REACH = 1550;
const HALF = { E2: 13, SB: 10.5, ML: 10.5, BL: 10.5, JL: 10.5 }, ASPH = { E2: 11.5, SB: 7.6, ML: 7.6, BL: 7.6, JL: 7.6 };
for (const n of Object.keys(ROADS)) if (!HALF[n]) { const o = /O$/.test(n); HALF[n] = o ? 6 : 5; ASPH[n] = o ? 4.5 : 3.6; } // (the slips, one lane; the bridges, one each way)
for (const n of Object.keys(RINGS)) ASPH[n] = 5;
const allPts = Object.values(ROADS).flat();
const gx0 = Math.floor((Math.min(...allPts.map(p => p[0])) - REACH) / (CELL * TILE)) * CELL * TILE, gz0 = Math.floor((Math.min(...allPts.map(p => p[1])) - REACH) / (CELL * TILE)) * CELL * TILE;
const NX = Math.ceil((Math.max(...allPts.map(p => p[0])) + REACH - gx0) / (CELL * TILE)) * TILE + 1, NZ = Math.ceil((Math.max(...allPts.map(p => p[1])) + REACH - gz0) / (CELL * TILE)) * TILE + 1;
const cx = i => gx0 + i * CELL, cz = j => gz0 + j * CELL, GRID = { NX, NZ, gx0, gz0, CELL };
console.log('grid', NX, 'x', NZ, 'from', gx0, gz0);
const samples = name => { const r = ROADS[name], out = []; for (let k = 1; k < r.length; k++) { const [ax, az] = r[k - 1], [bx, bz] = r[k], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 3)); for (let t = k === 1 ? 0 : 1; t <= n; t++) out.push([ax + (bx - ax) * t / n, az + (bz - az) * t / n, name, k - 1 + t / n]); } return out; };
const ringPts = g => Array.from({ length: 64 }, (_, a) => [g.c[0] + g.r * Math.cos(a / 10.19), g.c[1] + g.r * Math.sin(a / 10.19)]);
const near1 = nearestSeeds([...Object.keys(ROADS).flatMap(samples), ...Object.values(RINGS).flatMap(ringPts)], GRID);
const tiles = [];
for (let tj = 0; tj < (NZ - 1) / TILE; tj++) for (let ti = 0; ti < (NX - 1) / TILE; ti++) {
  let any = false;
  for (let j = tj * TILE; j <= (tj + 1) * TILE && !any; j++) for (let i = ti * TILE; i <= (ti + 1) * TILE; i++) if (near1.d[j * NX + i] <= REACH) { any = true; break; }
  if (any) tiles.push([ti, tj]);
}
console.log(tiles.length, 'tiles,', tiles.length * (TILE + 1) ** 2, 'vertices');
const inside = new Uint8Array(NX * NZ);
for (const [ti, tj] of tiles) for (let j = Math.max(0, tj * TILE - 6); j <= Math.min(NZ - 1, (tj + 1) * TILE + 6); j++) for (let i = Math.max(0, ti * TILE - 6); i <= Math.min(NX - 1, (ti + 1) * TILE + 6); i++) inside[j * NX + i] = 1;
// the bare land: the real elevation (shrunk with the roads) at every grid point near a road, trees and buildings taken off
// (opened: the lowest within 40 m, then the highest of those), blurred - and faded down to the plain north of the
// Sungai Besi plaza (the old world's) and round the towns (flat, at real size)
const raw = new Float32Array(NX * NZ).fill(NaN);
{
  const t0 = Date.now();
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i; if (inside[k]) { const q = realOf([cx(i), cz(j)]); raw[k] = Math.max(-0.1, elev(q.lat, q.lon, 12) * K); } }
  console.log('elevations', Math.round((Date.now() - t0) / 1000), 's');
}
let ground = filter(filter(raw, () => 2, 'min', GRID), () => 2, 'max', GRID);
ground = filter(filter(ground, () => 2, 'mean', GRID), () => 2, 'mean', GRID);
const boxGap = (x, z, b) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1));
const LAND = { x0: 2100, x1: 9705, z0: -2000, z1: 7405 };
const TBOX = Object.values(TOWNS).map(T => ({ x0: T.o[0] + T.core[0] - 400, x1: T.o[0] + T.core[1] + 400, z0: T.o[1] + T.core[2] - 400, z1: T.o[1] + T.core[3] + 400 }));
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
  const k = j * NX + i, x = cx(i), z = cz(j);
  if (Number.isNaN(ground[k])) continue;
  const f = Math.min(smooth(PIN[1] + 100 - z, 0, 1200), ...TBOX.map(b => smooth(boxGap(x, z, b), 0, 900)));
  ground[k] = -0.1 + (ground[k] + 0.1) * f;
}
const groundAt = ([x, z]) => {
  const fi = (x - gx0) / CELL, fj = (z - gz0) / CELL, i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j, g = (a, b) => ground[(j + b) * NX + i + a];
  return g(0, 0) * (1 - u) * (1 - v) + g(1, 0) * u * (1 - v) + g(0, 1) * (1 - u) * v + g(1, 1) * u * v;
};

// --- each road's heights (tools/karak/lib.mjs's profile: the land smoothed, ends fixed, no steeper than its grade) ---
const H = {}, LEVEL = {}, profile = profiler(ROADS, groundAt, LEVEL);
const ends = (name, y0, y1, w) => [...(y0 !== undefined ? [{ s: 0, y: y0, w }] : []), ...(y1 !== undefined ? [{ s: arc(ROADS[name]).at(-1), y: y1, w }] : [])];
const flats = name => PADS.filter(p => p[0] === name).map(([, a, b]) => [a, b]);
H.E2 = profile('E2', { sigma: 90, grade: 0.05, tunnels: flats('E2'), fix: ends('E2', 0) });
const e2At = q => H.E2[nearest(E, q)];
function crossing(a, b) {
  const A = ROADS[a], B = ROADS[b], sa = arc(A);
  for (let i = 1; i < A.length; i++) for (let j = 1; j < B.length; j++) {
    const [p, q, r, t] = [A[i - 1], A[i], B[j - 1], B[j]], d = (q[0] - p[0]) * (t[1] - r[1]) - (q[1] - p[1]) * (t[0] - r[0]);
    if (!d) continue;
    const u = ((r[0] - p[0]) * (t[1] - r[1]) - (r[1] - p[1]) * (t[0] - r[0])) / d, v = ((r[0] - p[0]) * (q[1] - p[1]) - (r[1] - p[1]) * (q[0] - p[0])) / d;
    if (u >= 0 && u <= 1 && v >= 0 && v <= 1) return { s: sa[i - 1] + u * (sa[i] - sa[i - 1]), at: j };
  }
}
const overSpan = (a, b) => { const A = ROADS[a], B = ROADS[b], s = arc(A), c = crossing(a, b); if (!c) return null;
  const on = A.map(q => { const k = nearest(B, q), L = leftOf(B, k); return [Math.abs((q[0] - B[k][0]) * L[0] + (q[1] - B[k][1]) * L[1]) < HALF[b] + 2, k]; });
  let i = A.findIndex((_, j) => s[j] >= c.s), j = i; while (i > 0 && on[i - 1][0]) i--; while (j < A.length - 1 && on[j + 1][0]) j++;
  return { from: s[i], to: s[j], at: on.slice(i, j + 1).map(([, k], n) => [s[i + n], k]) }; };
const over = (a, b) => { const o = overSpan(a, b); return o ? o.at.map(([sv, k]) => ({ s: sv, min: H[b][k] + 7.3 })) : []; };
for (const [p, ic] of [['AK', AK], ['AH', AH]]) {
  const y = H.E2[ic.k] + 6.8;
  RINGS[p + 'R'].y = RINGS[p + 'F'].y = y;
  H[p + 'O'] = profile(p + 'O', { sigma: 30, grade: 0.06, ground: () => y, fix: [...ends(p + 'O', y, y, 60), ...over(p + 'O', 'E2')] });
  for (const n of ['1', '2', '3', '4']) { // (from the E2 up to the ring, or back down, at one grade)
    const name = p + n, r = ROADS[name], S = arc(r).at(-1), exit = n === '1' || n === '3', y0 = exit ? e2At(r[0]) : y, y1 = exit ? y : e2At(r.at(-1));
    H[name] = profile(name, { sigma: 30, grade: 0.07, ground: v => y0 + (y1 - y0) * ease(v / S), fix: ends(name, y0, y1, 100) });
  }
}
H.ML = profile('ML', { sigma: 60, grade: 0.06, tunnels: flats('ML'), fix: ends('ML', RINGS.AKR.y, 0) });
H.BL = profile('BL', { sigma: 60, grade: 0.06, tunnels: flats('BL'), fix: ends('BL', RINGS.AHR.y, 0) });
H.JL = profile('JL', { sigma: 60, grade: 0.06, fix: ends('JL', H.E2.at(-1), 0) });
{ // the city link: level with the ring, over the valley road and the track road (8 m), down to the plain, on to the E2
  const s = arc(ROADS.SB), S = s.at(-1), kinks = [[0, 0], [215, 8], [600, 8], [900, 0.4], [S - 400, 0.4], [S, H.E2[0]]];
  H.SB = s.map(v => { let k = 0; while (k < kinks.length - 2 && kinks[k + 1][0] < v) k++; const [a, ya] = kinks[k], [b, yb] = kinks[k + 1]; return ya + (yb - ya) * ease((v - a) / (b - a)); });
}
// where a road runs onto another's asphalt (a slip's taper, a leg into a ring, a road on from another's end): its height
// there the other's at the foot of the perpendicular, held to its grade between (as the Karak run's)
function surfaceOf(name, q, dir) {
  const g = RINGS[name];
  if (g) return [g.y, Math.abs(Math.hypot(q[0] - g.c[0], q[1] - g.c[1]) - g.r) - 5, true];
  const Pts = ROADS[name], k = nearest(Pts, q);
  let best;
  for (const j of [k - 1, k]) {
    if (j < 0 || j + 1 >= Pts.length) continue;
    const [a, b] = [Pts[j], Pts[j + 1]], dx = b[0] - a[0], dz = b[1] - a[1], t = ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / (dx * dx + dz * dz);
    if (t < -0.01 || t > 1.01) continue;
    const u = Math.min(1, Math.max(0, t)), d = Math.hypot(q[0] - a[0] - dx * u, q[1] - a[1] - dz * u);
    if (!best || d < best[1]) best = [H[name][j] + (H[name][j + 1] - H[name][j]) * u, d, Math.abs(dir[0] * dx + dir[1] * dz) > 0.9 * Math.hypot(dx, dz)];
  }
  return best;
}
const JOINS = [['SB', ['E2'], 0.06], ['JL', ['E2'], 0.06], ['ML', ['AKR'], 0.06], ['BL', ['AHR'], 0.06],
  ...['AK', 'AH'].flatMap(p => [[p + 'O', [p + 'R', p + 'F'], 0.06], ...['1', '2', '3', '4'].map(n => [p + n, ['E2', p + sideOfRing(p, n < '3' ? 1 : -1)], 0.07])])];
function sideOfRing(p, g) { const ic = p === 'AK' ? AK : AH; return g === ic.side ? 'R' : 'F'; } // (+ side's slips to the ring on the E2's left)
for (const [name, onto, grade] of JOINS) {
  const pins = new Map();
  ROADS[name].forEach((q, k, r) => { for (const o of onto) { const f = surfaceOf(o, q, unit2(r[Math.max(k - 1, 0)], r[Math.min(k + 1, r.length - 1)])); if (f && f[1] < ASPH[o] + ASPH[name] + 1 && (f[2] || Math.abs(f[0] - H[name][k]) < 3)) pins.set(k, [f[0], !!RINGS[o]]); } });
  const s = arc(ROADS[name]), tips = [...pins].map(([k, [v, ring]]) => { const a = pins.has(k - 1) ? k - 1 : k, b = pins.has(k + 1) ? k + 1 : k;
    return [k, v, ring || (a === b ? undefined : (pins.get(b)[0] - pins.get(a)[0]) / (s[b] - s[a]))]; });
  const mins = /O$/.test(name) ? over(name, 'E2').map(f => [nearest(s.map(v => [v, 0]), [f.s, 0]), f.min]) : [];
  settle(H[name], s, [...tips, ...(LEVEL[name] ?? [])], grade, mins, 30);
}
for (const n of Object.keys(ROADS)) { const s = arc(ROADS[n]); let g = 0; for (let k = 1; k < s.length; k++) g = Math.max(g, Math.abs(H[n][k] - H[n][k - 1]) / (s[k] - s[k - 1])); console.log(n.padEnd(4), Math.round(s.at(-1)), 'm, y', Math.round(Math.min(...H[n])), '..', Math.round(Math.max(...H[n])), 'steepest', (g * 100).toFixed(1) + '%'); }

// --- spans along each road, as fractions of the curve drive.html draws: bridges (no land under them) ---
const curves = {};
function curveFrac(name, v) {
  if (!curves[name]) { const c = new THREE.CatmullRomCurve3(ROADS[name].map(([x, z], k) => new THREE.Vector3(x, H[name][k], z))); c.arcLengthDivisions = 20000; curves[name] = [arc(ROADS[name]), c.getLengths(20000), c]; }
  const [s, lens] = curves[name], n = s.length;
  let k = 0;
  while (k < n - 2 && s[k + 1] <= v) k++;
  const t = Math.min(1, Math.max(0, (k + (v - s[k]) / (s[k + 1] - s[k])) / (n - 1))) * 20000, i = Math.min(Math.floor(t), 19999);
  return +((lens[i] + (lens[i + 1] - lens[i]) * (t - i)) / lens[20000]).toFixed(6);
}
const BRIDGES = {};
for (const name of Object.keys(ROADS)) {
  const s = arc(ROADS[name]), spans = [];
  let from = -1;
  for (let k = 0; k <= s.length; k++) {
    const high = k < s.length && H[name][k] - groundAt(ROADS[name][k]) > 12;
    if (high && from < 0) from = k;
    if (!high && from >= 0) { if (s[k - 1] - s[from] >= 60) spans.push([s[from] - 15, s[k - 1] + 15]); from = -1; }
  }
  if (/O$/.test(name)) { const o = overSpan(name, 'E2'); spans.push([o.from - 15, o.to + 15]); }
  if (spans.length) BRIDGES[name] = spans;
}
BRIDGES.SB = [[195, 640]]; // (the city link's viaduct over the valley road and the track road)
console.log('bridges', Object.entries(BRIDGES).map(([n, sp]) => `${n} ${sp.length} (${Math.round(sp.reduce((a, [x, y]) => a + y - x, 0))} m)`).join(', '));
const inSpan = (spans, v) => spans?.some(([a, b]) => v >= a && v <= b);

// --- the land carved round the roads (as the Karak run's): each grid point's nearest road (bridges left out) sets it -
// level with the road (a ditch's depth under it) out to 8 m past its edge, easing back to the land over 30-200 m; the
// pads level with their road out to their half-width. Flags: 1 under a road, 3 the old hills' land (drawn by the page) ---
const DIP = { E2: 1.5, SB: 1.5 }, padOf = (name, v) => PADS.find(p => p[0] === name && v >= p[1] && v <= p[2]);
const seeds2 = [];
for (const name of Object.keys(ROADS)) {
  const s = arc(ROADS[name]);
  for (const [x, z, , t] of samples(name)) {
    const k = Math.floor(t), f = t - k, k1 = Math.min(k + 1, s.length - 1), v = s[k] + (s[k1] - s[k]) * f, y = H[name][k] + (H[name][k1] - H[name][k]) * f;
    if (inSpan(BRIDGES[name], v)) continue;
    const pad = padOf(name, v);
    seeds2.push([x, z, y, HALF[name], DIP[name] ?? 1.2, pad ? pad[3] : 0, name]);
  }
}
for (const g of Object.values(RINGS)) {
  for (const [x, z] of ringPts(g)) seeds2.push([x, z, g.y, 6, 0.3, 0, 'ring']);
  seeds2.push([...g.c, g.y, g.r, 0.05, 0, 'ring']);
}
const near2 = nearestSeeds(seeds2, GRID);
const HGT = new Float32Array(NX * NZ), FLAG = new Uint8Array(NX * NZ);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
  const k = j * NX + i, n = ground[k];
  if (Number.isNaN(n)) continue;
  const [, , y, half, dip, pad] = seeds2[near2.idx[k]], d = near2.d[k];
  const base = pad && d < pad ? y - (d < half ? dip : 0.05) : y - dip, e = d - Math.max(half, pad), L = Math.min(200, Math.max(30, 1.6 * Math.abs(n - base)));
  let v = e < 8 ? base : base + (n - base) * smooth(e, 8, 8 + L), flag = d < half - 0.5 ? 1 : 0;
  if (cx(i) > LAND.x0 - 10 && cx(i) < LAND.x1 + 10 && cz(j) > LAND.z0 - 10 && cz(j) < LAND.z1 + 10) flag = 3;
  HGT[k] = Math.max(-0.1, v); FLAG[k] = flag;
}
{ // and none of it over a road: a drawn triangle rising over asphalt has its corners lowered, least squares, 0.3 m under it
  const top = [];
  for (const name of Object.keys(ROADS)) {
    const s = arc(ROADS[name]), r = ROADS[name];
    for (const [x, z, , t] of samples(name)) {
      const k = Math.floor(t), f = t - k, k1 = Math.min(k + 1, r.length - 1), y = H[name][k] + (H[name][k1] - H[name][k]) * f, L = leftOf(r, k);
      for (let o = -ASPH[name] - 1; o <= ASPH[name] + 1.01; o += (ASPH[name] + 1) / Math.ceil((ASPH[name] + 1) / 2)) top.push([x + L[0] * o, z + L[1] * o, y - 0.3]);
    }
  }
  for (const [name, g] of Object.entries(RINGS)) for (let a = 0; a < 2 * Math.PI * g.r / 2; a++) for (const o of [-ASPH[name] - 1, 0, ASPH[name] + 1]) top.push([g.c[0] + (g.r + o) * Math.cos(a * 2 / g.r), g.c[1] + (g.r + o) * Math.sin(a * 2 / g.r), g.y - 0.3]);
  const drawn = ks => !(ks.some(k => FLAG[k] === 3) || ks.every(k => HGT[k] < -0.08));
  let lowered = 0;
  for (let pass = 0; pass < 60; pass++) {
    let n = 0;
    for (const [x, z, most] of top) {
      const fi = (x - gx0) / CELL, fj = (z - gz0) / CELL, i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j, k = j * NX + i;
      if (i < 0 || j < 0 || i >= NX - 1 || j >= NZ - 1) continue;
      const tri = u + v <= 1 ? [[k, 1 - u - v], [k + 1, u], [k + NX, v]] : [[k + NX + 1, u + v - 1], [k + NX, 1 - u], [k + 1, 1 - v]];
      if (tri.some(([q]) => Number.isNaN(ground[q])) || !drawn(tri.map(([q]) => q))) continue;
      const h = tri.reduce((a, [q, w]) => a + HGT[q] * w, 0), ww = tri.reduce((a, [, w]) => a + w * w, 0);
      if (h <= most + 0.01) continue;
      for (const [q, w] of tri) HGT[q] -= (h - most) * w / ww;
      n++;
    }
    lowered += n;
    if (!n) break;
  }
  console.log('land lowered under the asphalt at', lowered, 'points');
}

// --- out: the terrain tiles (each (TILE+1)^2 uint16: (height + 100) * 5 << 2 | flag), gzipped; and the module ---
{
  const N = TILE + 1, buf = new Uint16Array(tiles.length * N * N);
  tiles.forEach(([ti, tj], t) => {
    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) {
      const k = (tj * TILE + b) * NX + ti * TILE + a, h = Number.isNaN(HGT[k]) ? -0.1 : HGT[k];
      buf[t * N * N + b * N + a] = (Math.round((Math.min(Math.max(h, -100), 3000) + 100) * 5) << 2) | FLAG[k];
    }
  });
  const gz = zlib.gzipSync(Buffer.from(buf.buffer), { level: 9 });
  fs.writeFileSync(new URL('johor-terrain.bin', OUT), gz);
  console.log('terrain', tiles.length, 'tiles,', (gz.length / 1e6).toFixed(2), 'MB');
}
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
const js = `// The run from the city to Johor Bahru for drive.html, made by tools/johor/gen.mjs - don't edit by hand.
// From OpenStreetMap ((c) OpenStreetMap contributors, ODbL): the North-South Expressway's southern route (E2), Sungai
// Besi to Johor Bahru, and the roads off it into Melaka and Batu Pahat, shrunk to ${K} of their size (heights too) about the
// E2's first node at x ${PIN[0]}, z ${PIN[1]}; real east -x, north +z; heights from the AWS terrain tiles (SRTM via Mapzen),
// trees and buildings taken off, smoothed. The towns at real size, each in its own frame (o: its origin in the world).
// roads: each one's centre line, [x, y, z] every ~10 m; rings: the interchanges' roundabouts; bridges: fractions of a
// road's length with no land under; places: [road, fraction along]; asph: asphalt half-widths; terrain: the land's tiles
// in johor-terrain.bin; towns: town.mjs's
export default ${JSON.stringify({
  roads: Object.fromEntries(Object.entries(ROADS).map(([n, pts]) => [n, pts.map(([x, z], k) => [r1(x), r2(H[n][k]), r1(z)])])),
  rings: Object.fromEntries(Object.entries(RINGS).map(([n, g]) => [n, { x: r1(g.c[0]), z: r1(g.c[1]), r: g.r, y: r2(g.y) }])),
  bridges: Object.fromEntries(Object.entries(BRIDGES).map(([n, sp]) => [n, sp.map(([a, b]) => [curveFrac(n, Math.max(0, a)), curveFrac(n, Math.min(arc(ROADS[n]).at(-1), b))])])),
  places: Object.fromEntries(Object.entries(PLACES).map(([n, [road, , k]]) => [n, [road, curveFrac(road, arc(ROADS[road])[k])]])),
  asph: ASPH, terrain: { x0: gx0, z0: gz0, cell: CELL, tile: TILE, tiles }, towns: TOWNS,
})};
`;
fs.writeFileSync(new URL('johor.js', OUT), js);
console.log('johor.js', (js.length / 1e6).toFixed(2), 'MB');
if (process.env.OVERLAPS) {
  const names = Object.keys(ROADS), out = {};
  for (const a of names) for (const b of names) {
    if (b < a) continue;
    const A = ROADS[a], B = ROADS[b], sA = arc(A), sB = arc(B);
    for (let i = 0; i < A.length; i += 2) for (let j = 0; j < B.length; j += 2) {
      if (a === b && Math.abs(sA[i] - sB[j]) < 80) continue;
      const d = Math.hypot(A[i][0] - B[j][0], A[i][1] - B[j][1]);
      if (d < HALF[a] + HALF[b] - 1 && Math.abs(H[a][i] - H[b][j]) < 6) { const k = a + '/' + b; (out[k] ??= []).push(Math.round(sA[i])); }
    }
  }
  for (const [k, v] of Object.entries(out)) console.log('overlap', k, v.length, v.slice(0, 12).join(','));
}
