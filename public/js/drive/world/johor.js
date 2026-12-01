// world/johor.js - the run to Johor Bahru drawn: its roads as stripe specs (drawn by world/johor-tiles), plazas, rest areas, signs and piers; Melaka, Batu Pahat and Johor Bahru, their landmarks, fuel and workshops - streamed, each place's built when it's wanted (JOHOR_BUILDS). Uses: 7 files of world/, roads, config, three.
import * as THREE from 'three';
import { STREAM } from '../config.js';
import { E2, SB, ML, BL, JL, JSLIPS, JOVER, JRINGS, JOHOR_ROADS, JRNR, JP, JSIDE, MELAKA, MK_STREETS, BATU_PAHAT, BP_STREETS, JOHOR_BAHRU, JB_STREETS, townStreet, nearestSample, pieceAt } from '../roads/index.js';
import { strip, solid, setPiece, drain, tired, STREAMED } from './build.js';
import { site, siteBox } from './sites.js';
import { mergeSite } from './merge.js';
import { fuelStation, away } from './stations.js';
import { workshop } from './workshops.js';
import { floodlit } from './lamps.js';
import { lpStrips, linkStrips, laneStrips, ringStrips, plazaStrips, plazaBuild, JPLAZAS, piers, restArea, restBuild, kSign, kBoard, townBuild, CONC } from './karak.js';
setPiece('johor'); // (world/build: the run's - each thing to the town or square it stands in; the towns' own, below)
// what's built at a place (its town or square: here) is made at once - or, streamed, kept as a maker in JOHOR_BUILDS[the
// place], each run when that piece is built (world/stream.js: a maker may hand back a generator, run a slice at a time),
// in the order the page builds them unstreamed. What the page needs before then (its stations' and workshops' places,
// the rest areas' bay lines: part 'data') is made now
export const JOHOR_BUILDS = {};
const at = (id, make) => { if (STREAM) (JOHOR_BUILDS[id] ??= []).push(make); else { const g = make(); if (g?.next) drain(g); } };
const here = (x, z) => pieceAt('johor', x, z);
// the roads (as the Karak run's: the E2 as the LPT, the links as the Gombak link, slips and the bridges over the E2 as
// Genting Sempah's, roundabouts), the toll plazas - Sungai Besi at the start, Skudai near the end, each exit's on its
// road out - and the bridges' piers
lpStrips(E2);
for (const r of [SB, ML, BL, JL]) linkStrips(r);
for (const r of JSLIPS) laneStrips(r, 3.6, 1);
for (const r of JOVER) laneStrips(r, 4.5, 2);
for (const r of JRINGS) ringStrips(r);
for (const p of JPLAZAS) plazaStrips(p);
for (const p of JPLAZAS) at(here(p.r.P[p.i].x, p.r.P[p.i].z), () => plazaBuild(p, { sungaiBesiToll: 'PLAZA TOL SUNGAI BESI', skudaiToll: 'PLAZA TOL SKUDAI', ayerKerohToll: 'PLAZA TOL AYER KEROH', ayerHitamToll: 'PLAZA TOL AYER HITAM' }[p.n]));
if (STREAM) for (const id of STREAMED) at(id, () => piers(JOHOR_ROADS, (x, z) => here(x, z) === id)); // (each place's own)
else piers(JOHOR_ROADS);
// the rest areas: fuel either side, a workshop, a food court; the signs on the way - the R&Rs 1 km out, each exit 1 km
// and 400 m out (either way), the distances after Sungai Besi's plaza and on the roads into the towns
for (const p of JRNR) for (const s of [1, -1]) if (STREAM) restArea(p, s, 'data'), at(here(p.r.P[p.i + 20].x, p.r.P[p.i + 20].z), () => restBuild(p, s, 'build')); else restArea(p, s);
{
  const sign = (r, i, way, side, ...more) => at(here(r.P[i].x + r.L[i].x * side * way, r.P[i].z + r.L[i].z * side * way), () => kSign(r, i, way, side, ...more));
  const km = (a, b) => Math.round(Math.abs(b - a) * 3 / 1000), rr = { serembanRR: 'Seremban', ayerKerohRR: 'Ayer Keroh', pagohRR: 'Pagoh', machapRR: 'Machap' };
  for (const p of JRNR) for (const way of [1, -1]) {
    const i = p.i - way * 360 + (way > 0 ? 0 : 36);
    if (i > 10 && i < E2.N - 10) sign(E2, i, way, 14, [[`R&R ${rr[p.n]}`, 0.75], ['Petrol · Servis · Rehat   1 km', 0.5]], 7.5, 2.8);
  }
  const exits = [['AK', 'Ayer Keroh', 'Melaka'], ['AH', 'Ayer Hitam', 'Batu Pahat']].map(([p, name, town]) => {
    const off = JSLIPS.find(r => r.name === p + '1'), offN = JSLIPS.find(r => r.name === p + '3'), s = nearestSample(E2, off.P[0].x, off.P[0].z), n = nearestSample(E2, offN.P[0].x, offN.P[0].z);
    for (const [d, label] of [[330, '1 km'], [130, '400 m']]) {
      sign(E2, s - d, 1, 14, [[`${town}`, 0.75], [`${name}  ↖  ${label}`, 0.55]], 8, 3);
      sign(E2, n + d, -1, 14, [[`${town}`, 0.75], [`${name}  ↖  ${label}`, 0.55]], 8, 3);
    }
    return s;
  });
  const t0 = JP.sungaiBesiToll.i + 140;
  sign(E2, t0, 1, 14, [[`Seremban  ${km(t0, JP.serembanRR.i)} km`, 0.55], [`Melaka  ${km(t0, exits[0])} km`, 0.55], [`Johor Bahru  ${km(t0, E2.N)} km`, 0.55]], 7, 3.4);
  sign(E2, exits[0] + 400, 1, 14, [[`Pagoh  ${km(exits[0], JP.pagohRR.i)} km`, 0.55], [`Batu Pahat  ${km(exits[0], exits[1])} km`, 0.55], [`Johor Bahru  ${km(exits[0], E2.N)} km`, 0.55]], 7, 3.4);
  sign(E2, exits[1] + 400, 1, 14, [[`Skudai  ${km(exits[1], JP.skudaiToll.i)} km`, 0.55], [`Johor Bahru  ${km(exits[1], E2.N)} km`, 0.55]], 7, 2.6);
  for (const [r, name] of [[ML, 'Melaka'], [BL, 'Batu Pahat']]) sign(r, Math.min(r.N - 20, JP[r === ML ? 'ayerKerohToll' : 'ayerHitamToll'].i + 110), 1, 10.5, [[`${name}  ${km(JP[r === ML ? 'ayerKerohToll' : 'ayerHitamToll'].i, r.N)} km`, 0.6]], 6, 1.6);
  sign(JL, 30, 1, 10.5, [['Johor Bahru  ·  Bandar', 0.6], ['Tambak Johor  ↑', 0.5]], 7, 2.6);
}
// the towns (as Kuantan's: water, sand and parks, a paved patch at each junction, bridges, the buildings), their
// landmarks merged in; their fuel stations and workshops on their aprons
const ground = (T, x, z) => [T.o[0] + x, T.o[1] + z];
setPiece('melaka');
at('melaka', () => townBuild(MELAKA, MK_STREETS, ({ piece, drum }) => { // St Paul's Hill with St Paul's Church's ruins on top, the Porta de Santiago at its foot, Menara Taming Sari
  const { hill, ruin, gate, tower } = MELAKA.marks, M = new THREE.Matrix4(), top = (x, z) => hill.h * Math.sqrt(Math.max(0, 1 - ((x - hill.at[0]) ** 2 + (z - hill.at[1]) ** 2) / hill.r ** 2));
  piece(new THREE.SphereGeometry(1, 32, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(hill.r, hill.h, hill.r).translate(hill.at[0], -0.4, hill.at[1]), 0x5f8a45, M);
  solid(...ground(MELAKA, ...hill.at), ...ground(MELAKA, ...hill.at), hill.r - 6);
  const y0 = top(...ruin.at) - 1.2; // (the church's walls, roofless, laterite)
  ruin.foot.forEach(([ax, az], n) => { const [bx, bz] = ruin.foot[(n + 1) % ruin.foot.length], l = Math.hypot(bx - ax, bz - az);
    piece(new THREE.BoxGeometry(l + 0.9, 9, 0.9).translate(0, 4.5, 0).rotateY(-Math.atan2(bz - az, bx - ax)).translate((ax + bx) / 2, y0, (az + bz) / 2), 0x8a6f58, M); });
  const g = gate.foot, gc = gate.at, gl = Math.hypot(g[1][0] - g[0][0], g[1][1] - g[0][1]), gw = Math.hypot(g[2][0] - g[1][0], g[2][1] - g[1][1]); // (the gate: a laterite block, its arch's dark mouth)
  piece(new THREE.BoxGeometry(gl, 7.5, gw).translate(0, 3.75, 0).rotateY(-Math.atan2(g[1][1] - g[0][1], g[1][0] - g[0][0])).translate(gc[0], 0, gc[1]), 0x6f5644, M);
  g.forEach(([ax, az], n) => { const [bx, bz] = g[(n + 1) % g.length]; solid(...ground(MELAKA, ax, az), ...ground(MELAKA, bx, bz), 0, -0.5, 7.5); });
  const tm = new THREE.Matrix4().makeTranslation(tower.at[0], 0, tower.at[1]); // (Menara Taming Sari: its base, the column, the ring of its cabin, its cap)
  drum(7, 6, 0, 5, 0xd9d6cf, tm, 24);
  piece(new THREE.CylinderGeometry(1.6, 2.2, tower.h, 16, 1, true).translate(0, tower.h / 2, 0), 0xe6e4de, tm, 12, tower.h);
  drum(7.2, 7.2, 76, 80, 0x2b5d8a, tm, 32);
  drum(2.4, 1.4, tower.h, tower.h + 3, 0xc9cdd2, tm, 12);
  solid(...ground(MELAKA, ...tower.at), ...ground(MELAKA, ...tower.at), 7);
}));
setPiece('batu-pahat');
at('batu-pahat', () => townBuild(BATU_PAHAT, BP_STREETS));
setPiece('johor-bahru');
at('johor-bahru', () => townBuild(JOHOR_BAHRU, JB_STREETS, ({ piece, drum }) => { // Bangunan Sultan Ibrahim's tower over its block, 64 m
  const { sultanIbrahim: b } = JOHOR_BAHRU.marks, tm = new THREE.Matrix4().makeTranslation(b.at[0], 0, b.at[1]).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 4));
  drum(10, 10, 0, 52, 0xcdb894, tm, 4);
  drum(8.6, 8.6, 52, 58, 0xc4ad86, tm, 4);
  piece(new THREE.ConeGeometry(7.5, 6, 4).translate(0, 61, 0), 0x3f6b5e, tm);
}));
setPiece('johor');
{ // Batu Pahat's Dataran Penggaram: its square paved, a flag and its name; the Causeway's end at the border
  const [x, z] = ground(BATU_PAHAT, ...BATU_PAHAT.marks.square.at), cw = townStreet(JB_STREETS, 'Tambak Johor'), n = cw.N, e = cw.P[n];
  at(here(x, z), () => { const g = site(x, 0, z, 0);
  siteBox(g, 36, 0.06, 36, 0xc9c1b1, 0, 0.03, 0);
  siteBox(g, 0.25, 14, 0.25, 0xdddddd, 0, 7, -12);
  siteBox(g, 3.6, 1.8, 0.05, 0x1f4ea1, 1.9, 12.9, -12);
  const board = kBoard([['DATARAN PENGGARAM', 0.7, 'center'], ['Batu Pahat', 0.55, 'center']], 9, 2.2, '#1f5f8b');
  board.position.set(0, 2.2, 17.9);
  g.add(board);
  for (const px of [-4, 4]) siteBox(g, 0.18, 3.3, 0.18, 0x8c9096, px, 1.65, 18);
  mergeSite(g); });
  at(here(e.x, e.z), function* () { // the Causeway: a rubble bank either side down to the water, low walls, a barrier and the border's board at its end
  for (const s of [1, -1]) { strip(cw, s * 7.5, -1.8, s * 7.5, 0, 0x8a8478, i => i > 40); if (tired()) yield; strip(cw, s * 7.4, 0, s * 7.4, 0.9, CONC, i => i > 40 && i < n - 1); if (tired()) yield; }
  const t = cw.curve.getTangentAt(1), b = site(e.x, e.y, e.z, Math.atan2(t.x, t.z)); // (local +z on over the border)
  siteBox(b, 15, 1.1, 0.6, 0xd0302a, 0, 0.55, 1.5);
  for (const x of [-5, 0, 5]) siteBox(b, 1.8, 0.35, 0.62, 0xf2f2f0, x, 0.6, 1.5);
  const sign = kBoard([['SEMPADAN MALAYSIA', 0.65, 'center'], ['Border  ·  no way on', 0.5, 'center']], 9, 2, '#b5122e');
  sign.position.set(0, 3.4, 1.1);
  sign.rotation.y = Math.PI; // (facing back along the Causeway)
  b.add(sign);
  for (const x of [-4.2, 4.2]) siteBox(b, 0.2, 4.4, 0.2, 0x8c9096, x, 2.2, 1.3);
  floodlit(b, [[-7, -4, -2, -12], [7, -4, 2, -12]], [[0, -10, 14, 18]], 1, 1.1, false);
  if (tired()) yield;
  mergeSite(b); });
}
const sideAt = p => { const o = p.fuel ? 24 : 58; return here(p.r.P[p.i].x + p.r.L[p.i].x * o * p.s, p.r.P[p.i].z + p.r.L[p.i].z * o * p.s); }; // (an apron, and the station or workshop on it: where that stands)
for (const p of JSIDE) at(sideAt(p), () => strip(p.apron, -p.half, 0.012, p.half, 0.012, p.fuel ? 0x4a4a4c : 0x77746e, i => i >= 2));
for (const p of JSIDE) if (p.fuel) { if (STREAM) fuelStation(p.r, p.i, p.s, 24, 'data'), at(sideAt(p), () => fuelStation(p.r, p.i, p.s, 24, 'build')); else fuelStation(p.r, p.i, p.s, 24); }
for (const p of JSIDE) if (!p.fuel) { const w = [p.r.P[p.i].x + p.r.L[p.i].x * 58 * p.s, p.r.P[p.i].y, p.r.P[p.i].z + p.r.L[p.i].z * 58 * p.s, away(p.r, p.i, p.s)]; if (STREAM) workshop(...w, 'data'), at(sideAt(p), () => workshop(...w, 'build')); else workshop(...w); }
