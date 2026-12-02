// world/karak.js - the Genting / Kuantan run's roads as stripe specs, its plazas, signs, sights, the SkyWay and Kuantan - streamed, each place's built when it's wanted (world/build: at). Uses: 8 files of world/, roads, render, three.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scene } from '../render.js';
import { KP, GH, KK, LP, GB, GU, GA, GD, TL, EX1, EN1, EX2, EN2, EC, JR, RR, GRR, KARAK_ROADS, ease, nearestSample, RNR, eachNear, onRoad, D4, SIGHTS, KQ_PARKS, KQ, KUANTAN_STREETS, KU, JTOLLS, JRNR, pieceAt, PIECE_OF, RUNS } from '../roads/index.js';
import { solid, opens, awayFrom, dashed, spot, strip, setBatch, batch, endBatch, paint, setPiece, tired, drain, normalsOf, STREAMED, at } from './build.js';
import { sideSpots } from './road-meshes.js';
import { floodlit, glowAt, litWalls } from './lamps.js';
import { site, siteBox } from './sites.js';
import { karakLand, terrainAt } from './terrain.js';
import { mergeSite } from './merge.js';
import { fuelStation, away } from './stations.js';
import { workshop } from './workshops.js';
setPiece('karak'); // (world/build: the run's - each thing to the town or square it stands in; Kuantan's own town, below)
// what's built at a place (its town or square: here) is made at once - or, streamed, kept as a maker (world/build: at,
// BUILDS[the place]), run when that piece is built. What the page needs before then (the stripes' specs and their walls,
// the rest areas' stations and workshops' places and bay lines: part 'data', the tunnel's ends) is made now
const here = (x, z) => pieceAt('karak', x, z);
// the run to the Genting Highlands and Kuantan: its land and its roads are drawn tile by tile (960 m, the land's), only
// near the car (karakTiles, below) - each stripe a spec now, [road, offset 1, height 1, offset 2, height 2, colour, on,
// lit] (offsets m left of the centre line, or by sample), walls solid everywhere from the start
export const KSTRIPS = [];
export const kOff = o => typeof o === 'function' ? o : () => o;
export function kStrip(r, o1, y1, o2, y2, color, on = () => true, lit = false) {
  const O1 = kOff(o1), O2 = kOff(o2);
  KSTRIPS.push([r, O1, y1, O2, y2, color, on, lit]);
  if (o1 === o2 && Math.max(y1, y2) > 0.3) for (let i = 0; i < r.N; i++) if (on(i)) { // (a wall)
    const o = O1(i), a = r.P[i], b = r.P[i + 1];
    solid(a.x + r.L[i].x * o, a.z + r.L[i].z * o, b.x + r.L[i + 1].x * o, b.z + r.L[i + 1].z * o, 0, Math.min(a.y, b.y) + Math.min(y1, y2), Math.max(a.y, b.y) + Math.max(y1, y2));
  }
}
export const kPaint = (r, o, w, on) => { const O = kOff(o); kStrip(r, i => O(i) - w / 2, 0.022, i => O(i) + w / 2, 0.022, 0xeeeeee, on); };
export const ASPH = 0x3a3a3c, GRAVEL = 0x77706a, SKIRT = 0x5f574d, RAIL = 0x9aa0a6, CONC = 0xb8b5ad, BARRIER = 0xc9c6bf;
// the toll plazas: the road widening to the booths (w, m out each side, against sample i)
export const plazaOf = (n, r, i, w) => ({ n, r, i, w, wide: j => r.half + (w - r.half) * ease((60 - Math.abs(j - i)) / 40), near: j => Math.abs(j - i) < 62 });
export const PLAZAS = ['gombakToll', 'gentingToll', 'karakToll', 'kuantanToll'].map(n => { const { r, i } = KP[n]; return plazaOf(n, r, i, r === GH ? 18.6 : 34.5); });
export const JPLAZAS = JTOLLS.map(({ n, r, i, w }) => plazaOf(n, r, i, w)); // (the Johor run's: drawn by world/johor.js)
export const plazaAt = (r, i) => PLAZAS.some(p => p.r === r && p.near(i)) || (r.run === 'johor' && JPLAZAS.some(p => p.r === r && p.near(i)));
export const atRnr = (r, i) => RNR.some(p => p.r === r && Math.abs(i - p.i - 18) <= 44) || (r.run === 'johor' && JRNR.some(p => p.r === r && Math.abs(i - p.i - 18) <= 44));
// where something joins - a roadside apron, or another of the run's roads running onto this one's edge at its level (a
// slip's taper, a leg into a roundabout; not one over or under it, nor one beside it): no edge line or rail on that side
// there, and only there. out: how far out that side's rail stands
export const kJoins = (r, i, o) => {
  const memo = r.joins ??= new Map(), key = i * 2 + (o > 0); // (one out each side)
  if (memo.has(key)) return memo.get(key);
  const x = r.P[i].x + r.L[i].x * o, z = r.P[i].z + r.L[i].z * o;
  let hit = false;
  eachNear(x, z, 1, (q, j) => { if (!hit && q !== r && q.asph && Math.abs(q.P[j].y - r.P[i].y) < 1.5 && Math.hypot(q.P[j].x - x, q.P[j].z - z) < q.asph(j) + 0.5) hit = true; });
  memo.set(key, hit);
  return hit;
};
export const kOpen = (r, spots, out) => { const side = opens(r, [...spots, ...sideSpots(r)]); return (i, s) => side(i, s) || kJoins(r, i, s * out); };
export const kEnds = (r, m) => i => awayFrom(r, r.P[0], m)(i) && awayFrom(r, r.P[r.N], m)(i);
// the run's kinds of road as stripes, for this run's roads and the Johor run's (world/johor.js). An expressway as the
// LPT: 2+2 either side of a grass median and its guardrail, hard shoulders, guardrails; a forecourt at a rest area
export function lpStrips(r) {
  const lpOpen = kOpen(r, [], 12.3), lpRoad = i => !plazaAt(r, i) && !atRnr(r, i);
  for (const s of [1, -1]) {
    kStrip(r, s * 1.6, 0.01, s * 11.5, 0.01, ASPH, i => !plazaAt(r, i));
    kPaint(r, s * 2.0, 0.2, i => !plazaAt(r, i));
    kPaint(r, s * 5.75, 0.15, i => dashed(i) && !plazaAt(r, i));
    kPaint(r, s * 9.5, 0.2, i => lpRoad(i) && !lpOpen(i, s));
    kStrip(r, s * 12.3, 0, s * 12.3, 0.75, RAIL, i => lpRoad(i) && !lpOpen(i, s) && i > 6 && i < r.N - 6);
    kStrip(r, s * 11.5, 0.008, s * 13.2, 0.008, GRAVEL, i => lpRoad(i) && !r.bridge(i));
    kStrip(r, s * 13.2, -12, s * 13.2, 0.008, SKIRT, i => lpRoad(i) && !r.bridge(i));
    kStrip(r, s * 12.3, -1.5, s * 12.3, 0.9, CONC, r.bridge);
    kStrip(r, s * 13, 0.012, s * 42, 0.012, 0x4a4a4c, i => atRnr(r, i));
    kStrip(r, s * 0.75, 0, s * 0.75, 0.75, RAIL, i => !plazaAt(r, i));
  }
  kStrip(r, -1.6, 0.006, 1.6, 0.006, 0x587a3c, i => !plazaAt(r, i)); // (the median's grass)
  kStrip(r, -13, -1.5, 13, -1.5, CONC, r.bridge);
}
// a link as the west road's highway (2+2 either side of a double line), bridges with parapets; its plaza's asphalt widened
export function linkStrips(r) {
  const gbOpen = kOpen(r, [], 10), gbRail = i => kEnds(r, 30)(i) && !gbOpen(i, 1) && !r.bridge(i) && !plazaAt(r, i);
  kStrip(r, -7.6, 0.013, 7.6, 0.013, ASPH, i => !plazaAt(r, i));
  for (const s of [1, -1]) {
    kPaint(r, s * 0.2, 0.15, i => !plazaAt(r, i));
    kPaint(r, s * 3.7, 0.15, i => !plazaAt(r, i) && dashed(i));
    kPaint(r, s * 7.3, 0.2, i => kEnds(r, 12)(i) && !plazaAt(r, i));
    kStrip(r, s * 7.6, 0.009, s * 9.6, 0.009, GRAVEL, i => !r.bridge(i) && !plazaAt(r, i));
    kStrip(r, s * 9.6, -12, s * 9.6, 0.009, SKIRT, i => !r.bridge(i) && kEnds(r, 12)(i) && !plazaAt(r, i));
    kStrip(r, s * 10, 0, s * 10, 0.75, RAIL, gbRail);
    kStrip(r, s * 7.8, -1.5, s * 7.8, 0.9, CONC, r.bridge);
  }
  kStrip(r, -7.8, -1.5, 7.8, -1.5, CONC, r.bridge);
}
// a slip (one lane) or a two-lane road, half its asphalt's half-width, open at spots
export function laneStrips(r, half, lanes, spots = []) {
  const open = kOpen(r, spots, half + 0.6), slip = half < 4, far = kEnds(r, slip ? 8 : 25);
  kStrip(r, -half, 0.014, half, 0.014, ASPH);
  if (lanes === 2) kPaint(r, 0, r === EC ? 0.2 : 0.15, r === EC ? undefined : dashed);
  for (const s of [1, -1]) {
    const edge = i => far(i) && !(slip && open(i, s)); // (a slip's edges but where it's on the road it leaves or joins)
    kPaint(r, s * (half - 0.35), 0.15, i => edge(i) && !open(i, s));
    kStrip(r, s * half, 0.008, s * (half + 1), 0.008, GRAVEL, i => !r.bridge(i) && edge(i));
    kStrip(r, s * (half + 1), -12, s * (half + 1), 0.008, SKIRT, i => !r.bridge(i) && edge(i));
    kStrip(r, s * (half + 0.6), 0, s * (half + 0.6), 0.75, RAIL, i => !r.bridge(i) && edge(i) && !open(i, s));
    kStrip(r, s * (half + 0.3), -1.5, s * (half + 0.3), 0.9, CONC, r.bridge);
  }
  kStrip(r, -half - 0.3, -1.5, half + 0.3, -1.5, CONC, r.bridge);
}
export function ringStrips(r) { // a roundabout
  const h = r.half - 1;
  kStrip(r, -h, 0.016, h, 0.016, ASPH);
  kPaint(r, h - 0.4, 0.15); // (its outer edge, + being out from its middle; the island's kerb inside)
  kStrip(r, -h, 0.016, -h, 0.25, 0xd4d2cc);
  kStrip(r, -h, 0.25, -r.c.r, 0.25, 0x5f8f4a); // the island
}
export function plazaStrips(p) { // a toll plaza: the asphalt out to the booths, edge rails round it
  kStrip(p.r, j => -p.wide(j), 0.016, j => p.wide(j), 0.016, ASPH, p.near);
  for (const s of [1, -1]) { const edge = j => s * (p.wide(j) + 0.8); kStrip(p.r, edge, 0, edge, 0.75, RAIL, j => p.near(j) && Math.abs(j - p.i) > 8); }
}
{
  // KK, the KL-Karak: the 3+3 like the autobahn, the 2+2 its two inner lanes, the third a hard shoulder; a concrete
  // median barrier, guardrails, gravel and a skirt down into the ditch (12 m: a wall where the land beside is a road's
  // lower down); open where the slips' tapers leave and join, at the plazas and rest areas; a tunnel (walls, the bores'
  // divide, the roof, lights) through Genting Sempah
  const open = kOpen(KK, [], 17.5);
  const out = i => !KK.tunnel(i) && !plazaAt(KK, i), road = i => out(i) && !atRnr(KK, i), dry = i => road(i) && !KK.bridge(i);
  kStrip(KK, -13.75, 0.01, 13.75, 0.01, ASPH, i => !plazaAt(KK, i));
  for (const s of [1, -1]) {
    kStrip(KK, s * 13.75, 0.01, s * 16.75, 0.01, ASPH, i => KK.three(i) || KK.tunnel(i));
    kStrip(KK, s * 13.75, 0.008, s * 16.75, 0.008, GRAVEL, i => !KK.three(i) && out(i) && !atRnr(KK, i));
    kPaint(KK, s * 2.5, 0.3, i => !plazaAt(KK, i));
    kPaint(KK, s * 6.25, 0.15, i => dashed(i) && !plazaAt(KK, i));
    kPaint(KK, s * 10, 0.15, i => KK.three(i) && dashed(i) && !plazaAt(KK, i));
    kPaint(KK, s * 10, 0.3, i => !KK.three(i) && out(i) && !open(i, s));
    kPaint(KK, s * 13.75, 0.3, i => KK.three(i) && out(i) && !open(i, s));
    kStrip(KK, s * 17.5, 0, s * 17.5, 0.75, RAIL, i => road(i) && !open(i, s) && i > 6 && i < KK.N - 6);
    kStrip(KK, s * 16.75, 0.008, s * 17.9, 0.008, GRAVEL, dry);
    kStrip(KK, s * 17.9, -12, s * 17.9, 0.008, SKIRT, dry);
    kStrip(KK, s * 17.5, -1.5, s * 17.5, 0.9, CONC, i => KK.bridge(i) && !KK.tunnel(i)); // (the parapet over a bridge)
    kStrip(KK, s * 16.75, 0.012, s * 46, 0.012, 0x4a4a4c, i => atRnr(KK, i)); // forecourts
    kStrip(KK, s * 17.6, 0, s * 17.6, 7.5, 0xd9d6cc, KK.tunnel); // the tunnel's walls, a kerb along them
    kStrip(KK, s * 16.75, 0.2, s * 17.6, 0.2, 0xa9a69e, KK.tunnel);
    kStrip(KK, s * 16.75, 0.01, s * 16.75, 0.2, 0xa9a69e, KK.tunnel);
    kStrip(KK, s * 6, 7.45, s * 6.5, 7.45, 0xfff6dc, i => KK.tunnel(i) && i % 3 === 0, true); // its lights
    kStrip(KK, s * 12, 7.45, s * 12.5, 7.45, 0xfff6dc, i => KK.tunnel(i) && i % 3 === 0, true);
  }
  kStrip(KK, 0, 0, 0, 0.9, BARRIER, i => !KK.tunnel(i)); // the median barrier
  kStrip(KK, 0, 0.9, 0, 7.5, 0xd9d6cc, KK.tunnel); // the bores' divide
  kStrip(KK, -17.6, 7.5, 17.6, 7.5, 0x8d8a83, KK.tunnel); // the roof
  kStrip(KK, -17.5, -1.5, 17.5, -1.5, CONC, KK.bridge); // under a bridge
  lpStrips(LP);
  linkStrips(GB);
  // the Genting Highlands road (GH, GU): two lanes each way either side of a concrete barrier; open at Gohtong Jaya's
  // fuel, its plaza; the ways up and down and round the top (GA, GD, TL) two lanes one way; the slips one lane (up to J
  // and down from it, its legs as GH and EC are), the road to R one each way; the roundabouts
  for (const r of [GH, GU]) {
    const open = kOpen(r, [], 9), road = i => !plazaAt(r, i);
    kStrip(r, -8.4, 0.01, 8.4, 0.01, ASPH, road);
    kStrip(r, 0, 0, 0, 0.8, BARRIER, i => i > 10 && (kEnds(r, 30)(i) || r === GU && i > r.N / 2));
    for (const s of [1, -1]) {
      kPaint(r, s * 0.6, 0.15, road);
      kPaint(r, s * 4.15, 0.15, i => dashed(i) && road(i));
      kPaint(r, s * 7.7, 0.15, i => road(i) && !open(i, s));
      kStrip(r, s * 9.0, 0, s * 9.0, 0.75, RAIL, i => road(i) && !open(i, s) && kEnds(r, 35)(i) && !r.bridge(i));
      kStrip(r, s * 8.4, 0.008, s * 9.5, 0.008, GRAVEL, i => road(i) && !r.bridge(i));
      kStrip(r, s * 9.5, -12, s * 9.5, 0.008, SKIRT, i => road(i) && !r.bridge(i));
      kStrip(r, s * 8.8, -1.5, s * 8.8, 0.9, CONC, r.bridge);
    }
    kStrip(r, -8.8, -1.5, 8.8, -1.5, CONC, r.bridge);
  }
  for (const [r, half, lanes] of [[GA, 4.2, 2], [GD, 4.2, 2], [TL, 4.2, 2], [EX1, 3.6, 1], [EN1, 3.6, 1], [EX2, 3.6, 1], [EN2, 3.6, 1], [EC, 4.5, 2]]) laneStrips(r, half, lanes, r === TL ? [spot(D4, 0, 12)] : []); // (TL: open at the safe house's drive)
  for (const r of [JR, RR, GRR]) ringStrips(r);
  for (const p of PLAZAS) plazaStrips(p);
}
// the bridges' piers: every ~24 m under each, one under a narrow deck, two under a wide one, down to the land (keep: only
// those standing where it says - a streamed place's own)
export function piers(roads, keep = () => true) {
  const piers = [];
  for (const r of roads) for (let i = 4; i < r.N; i += 8) {
    if (!r.bridge(i) || !r.bridge(i - 4) || !r.bridge(i + 4)) continue;
    for (const o of r.half > 10 ? [-r.half * 0.55, r.half * 0.55] : [0]) {
      if (!keep(r.P[i].x + r.L[i].x * o, r.P[i].z + r.L[i].z * o)) continue;
      const x = r.P[i].x + r.L[i].x * o, z = r.P[i].z + r.L[i].z * o, top = r.P[i].y - 1.5, bottom = (karakLand(x, z) ?? terrainAt(x, z)) - 1;
      let clear = true; // (not on a road under it)
      eachNear(x, z, 1, (q, j) => { if (q !== r && Math.hypot(q.P[j].x - x, q.P[j].z - z) < q.half + 1.5 && q.P[j].y < top - 2) clear = false; });
      if (top - bottom < 2 || !clear) continue;
      piers.push(new THREE.BoxGeometry(2.2, top - bottom, 2.2).translate(0, (top + bottom) / 2, 0).rotateY(Math.atan2(r.L[i].x, r.L[i].z)).translate(x, 0, z));
      solid(x, z, x, z, 1.1, bottom, top);
    }
  }
  if (piers.length) scene.add(new THREE.Mesh(mergeGeometries(piers), new THREE.MeshLambertMaterial({ color: CONC })));
}
if (RUNS.karak.streamed) { for (const id of STREAMED) if (PIECE_OF[id].run === 'karak') at(id, () => piers(KARAK_ROADS, (x, z) => here(x, z) === id)); } // (each place's own)
else piers(KARAK_ROADS);
// a sign: white words on a board (expressway green; or blue, the plazas'), on its posts or under the canopy, facing
// the way along road r at i it's read from (way: 1 along it, -1 back)
export function kBoard(lines, w, h, bg = '#0b6b3a') {
  const c = document.createElement('canvas'), g = c.getContext('2d'), px = 64;
  c.width = Math.round(w * px); c.height = Math.round(h * px);
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(8, 8, c.width - 16, c.height - 16);
  g.fillStyle = '#fff'; g.textBaseline = 'middle';
  lines.forEach(([text, size = 0.55, align = 'left'], k) => {
    g.font = `bold ${size * px}px system-ui, sans-serif`; g.textAlign = align;
    g.fillText(text, align === 'center' ? c.width / 2 : align === 'right' ? c.width - 30 : 30, (k + 0.5) * c.height / lines.length);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace }) }));
}
export function kSign(r, i, way, side, lines, w = 7, h = 3) { // side: m left of the centre line, for the way it's read
  const p = r.P[i], L = r.L[i], o = side * way, x = p.x + L.x * o, z = p.z + L.z * o, g = site(x, p.y, z, Math.atan2(-L.z * way, L.x * way)); // (local +z the way it's read)
  const board = kBoard(lines, w, h);
  board.position.y = 2.6 + h / 2;
  board.rotation.y = Math.PI; // (its face back down the road)
  g.add(board);
  for (const px of [-w / 2 + 0.6, w / 2 - 0.6]) siteBox(g, 0.18, 2.6 + h, 0.18, 0x8c9096, px, (2.6 + h) / 2, 0.08);
  mergeSite(g);
  solid(x, z, x, z, 0.5);
}
// the plazas' booths and canopies, their names, lit (a slice at a time while streamed: world/build's tired)
export function* plazaBuild(p, name) {
  {
    const { r, i, w } = p, t = r.curve.getTangentAt(i / r.N), g = site(r.P[i].x, r.P[i].y, r.P[i].z, Math.atan2(t.x, t.z)); // local +z along the road, +x its left
    const islands = [];
    for (let o = (w < 20 ? 4.6 : 6.5); o < w - 1; o += 4) islands.push(o, -o);
    for (const o of islands) {
      siteBox(g, 1.2, 0.3, 14, 0xd4d2cc, o, 0.15, 0);
      siteBox(g, 1.6, 2.6, 3, 0xe9e6dd, o, 1.6, 0);                // the booth
      siteBox(g, 1.65, 0.5, 3.05, 0x1c4f8a, o, 2.9, 0);            // its band
      siteBox(g, 0.12, 2.6, 0.12, 0xd0302a, o - Math.sign(o) * 0.45, 1.6, -4.5); // the barrier arm, raised
      for (const z of [-7, 7]) siteBox(g, 0.5, 0.9, 0.5, 0xf2c200, o, 0.45, z); // bollards
      const a = g.localToWorld(new THREE.Vector3(o, 0, -7)), b = g.localToWorld(new THREE.Vector3(o, 0, 7));
      solid(a.x, a.z, b.x, b.z, 0.8, r.P[i].y - 1, r.P[i].y + 6);
      if (tired()) yield;
    }
    siteBox(g, 2 * w + 2, 0.8, 20, 0xeeeeea, 0, 6.6, 0, THREE.MeshBasicMaterial); // the canopy (lit by its own lights)
    siteBox(g, 2 * w + 2.4, 0.3, 20.4, 0x1c4f8a, 0, 6.15, 0);
    for (const way of [1, -1]) {
      const sign = kBoard([[name, 0.9, 'center'], ["Touch 'n Go  ·  SmartTAG  ·  RFID", 0.45, 'center']], 16, 2.6, '#1c4f8a');
      sign.position.set(0, 8.4, -way * 10.25);
      sign.rotation.y = way > 0 ? Math.PI : 0;
      g.add(sign);
    }
    floodlit(g, [[-w - 4, -30, 0, -30], [w + 4, -30, 0, -30], [-w - 4, 30, 0, 30], [w + 4, 30, 0, 30]], [[0, 0, 2 * w, 24], [0, -32, 2 * w, 26], [0, 32, 2 * w, 26]], 1.4, 1.3);
    glowAt(g, islands.filter((_, k) => k % 2 === 0).map(o => [o, 6.1, 0, 140, 18]));
    if (tired()) yield;
    mergeSite(g);
  }
}
for (const p of PLAZAS) at(here(p.r.P[p.i].x, p.r.P[p.i].z), () => plazaBuild(p, { gombakToll: 'PLAZA TOL GOMBAK', gentingToll: 'GENTING HIGHLANDS', karakToll: 'PLAZA TOL KARAK', kuantanToll: 'PLAZA TOL KUANTAN' }[p.n]));
{ // the tunnel's portals: a concrete face round both bores, named; dimming the light inside (karakTick)
  const ends = [0, 1].map(e => { let i = e ? KK.N : 0; if (e) { while (i > 0 && !KK.tunnel(i)) i--; } else { while (i < KK.N && !KK.tunnel(i)) i++; } return i; });
  for (const [k, i] of ends.entries()) at(here(KK.P[i].x, KK.P[i].z), () => {
    const t = KK.curve.getTangentAt(i / KK.N), g = site(KK.P[i].x, KK.P[i].y, KK.P[i].z, Math.atan2(t.x, t.z));
    for (const s of [1, -1]) siteBox(g, 14, 24, 3, CONC, s * 24.6, 10, 0);
    siteBox(g, 35.2, 16, 3, CONC, 0, 15.5, 0);
    siteBox(g, 0.8, 7.5, 3, CONC, 0, 3.75, 0);
    const plate = kBoard([['TEROWONG GENTING SEMPAH', 0.7, 'center']], 14, 1.4, '#3a3d42');
    plate.position.set(0, 9.6, k ? 1.55 : -1.55);
    plate.rotation.y = k ? 0 : Math.PI;
    g.add(plate);
    mergeSite(g);
  });
  KK.tunnelEnds = ends;
}
// the rest-and-service areas (each side: fuel, a workshop, a food court), and the signs on the way. part (the run to
// Johor's while streamed: world/johor.js): 'data' what the page needs of it before it's built - the station's and the
// workshop's places, its bays' lines - and 'build' the rest; 'all' both
export const restArea = (p, s, part) => drain(restBuild(p, s, part));
export function* restBuild(p, s, part = 'all') {
  fuelStation(p.r, p.i, s, p.r === KK ? 31 : 27, part);
  if (tired()) yield;
  const j = p.i + 40, o = p.r === KK ? 32 : 28;
  workshop(p.r.P[j].x + p.r.L[j].x * s * o, p.r.P[j].y, p.r.P[j].z + p.r.L[j].z * s * o, away(p.r, j, s), part);
  if (tired()) yield;
  const e = p.r === KK ? 46 : 42, k = p.i + 20, lines = () => kStrip(p.r, s * (e - 6), 0.025, s * (e - 0.6), 0.025, 0xeeeeee, i => i > p.i + 6 && i < p.i + 35 ? 0.04 : 0);
  if (part === 'data') return lines();
  const f = site(p.r.P[k].x + p.r.L[k].x * s * (e + 8), p.r.P[k].y, p.r.P[k].z + p.r.L[k].z * s * (e + 8), away(p.r, k, s)); // (the forecourt's back edge; local +z away from the road)
  if (part === 'all') lines();
  siteBox(f, 34, 4, 9, 0xe8dcc0, 0, 2, 0);
  siteBox(f, 36, 0.4, 12, 0x9c5a3f, 0, 4.2, -1); // its roof, out over the walk in front
  siteBox(f, 30, 1.6, 0.1, 0x2a3440, 0, 1.6, -4.55);
  for (const x of [-17, -6, 6, 17]) siteBox(f, 0.3, 4, 0.3, 0xdddddd, x, 2, -6.7);
  const board = kBoard([['MEDAN SELERA', 0.7, 'center']], 8, 1.1, '#7a2e1b');
  board.position.set(0, 4.95, -7.05);
  board.rotation.y = Math.PI; // (facing the road)
  f.add(board);
  floodlit(f, [[-14, -10, -10, -16], [14, -10, 10, -16]], [[0, -11, 34, 9]], 1, 1.1, false);
  mergeSite(f);
}
for (const p of RNR) for (const s of [1, -1]) if (RUNS.karak.streamed) restArea(p, s, 'data'), at(here(p.r.P[p.i + 20].x, p.r.P[p.i + 20].z), () => restBuild(p, s, 'build')); else restArea(p, s);
{
  const sign = (r, i, way, side, ...more) => at(here(r.P[i].x + r.L[i].x * side * way, r.P[i].z + r.L[i].z * side * way), () => kSign(r, i, way, side, ...more));
  const km = (r, a, b) => Math.round(Math.abs(b - a) * 3 / 1000), rr = { sempahRR: 'Genting Sempah', bentongRR: 'Bentong', temerlohRR: 'Temerloh', gambangRR: 'Gambang', kuantanRR: 'Kuantan' };
  for (const p of RNR) for (const way of [1, -1]) {
    const i = p.i - way * 360 + (way > 0 ? 0 : 36), off = p.r === KK ? 19 : 14;
    if (i > 10 && i < p.r.N - 10) sign(p.r, i, way, off, [[`R&R ${rr[p.n]}`, 0.75], ['Petrol · Servis · Rehat   1 km', 0.5]], 7.5, 2.8);
  }
  const ex = nearestSample(KK, EX1.P[0].x, EX1.P[0].z);
  for (const [d, label] of [[330, '1 km'], [130, '400 m']]) sign(KK, ex - d, 1, 19, [['Genting Highlands', 0.75], [`Genting Sempah  ↖  ${label}`, 0.55]], 8, 3);
  sign(KK, KP.gombakToll.i + 140, 1, 19, [[`Genting Sempah  ${km(KK, KP.gombakToll.i, ex)} km`, 0.55], [`Bentong  ${km(KK, KP.gombakToll.i, KP.bentongRR.i)} km`, 0.55], [`Karak  ${km(KK, KP.gombakToll.i, KP.karakToll.i)} km`, 0.55]], 7, 3.4);
  sign(LP, 120, 1, 14, [[`Temerloh  ${km(LP, 0, KP.temerlohRR.i)} km`, 0.55], [`Gambang  ${km(LP, 0, KP.gambangRR.i)} km`, 0.55], [`Kuantan  ${km(LP, 0, LP.N)} km`, 0.55]], 7, 3.4);
  sign(GH, 40, 1, 10.5, [[`Gohtong Jaya  ${km(GH, 0, GH.N)} km`, 0.55], [`Genting Highlands  ${Math.round((GH.N + GU.N + GA.N) * 3 / 1000)} km`, 0.55]], 7, 2.6);
}
// the Genting Highlands' sights: their sites paved (asphalt, Chin Swee's court past its car park in stone). Chin Swee's
// temple on its terrace below the way up - a gate where its car park meets the road, a nine-storey pagoda and Qing
// Shui's statue either side of its court, the SkyWay's middle station at its back between them; the lookout off the
// way down - a kerb and a rail round its edge over the valley, coin binoculars, its board; lit at night
export const sightSite = n => { const p = SIGHTS[n], q = p.r.P[p.i]; return site(q.x, q.y, q.z, away(p.r, p.i, p.s)); }; // (local +z out from its road)
for (const [n, p] of Object.entries(SIGHTS)) at(p.apron.piece, () => {
  strip(p.apron, -p.half, 0.012, p.half, 0.012, 0x4a4a4c, i => i >= 2 && (n !== 'chinSwee' || i < 10));
  if (n === 'chinSwee') strip(p.apron, -p.half, 0.012, p.half, 0.012, 0xc9c1b1, i => i >= 10);
});
at(SIGHTS.chinSwee.apron.piece, () => {
  const t = sightSite('chinSwee'), RED = 0xa8231b, GOLD = 0xc9a03a, STONE = 0xd5cdbd, part = (geo, color, x, y, z) => { const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color })); m.position.set(x, y, z); t.add(m); };
  for (const x of [-6.5, 6.5]) siteBox(t, 1, 7, 1, RED, x, 3.5, 12);         // the gate: its posts, beam and green-tiled roof
  siteBox(t, 15, 1.2, 1.4, RED, 0, 7.4, 12);
  siteBox(t, 17, 0.6, 2.8, 0x2e7a55, 0, 8.3, 12);
  const board = kBoard([['CHIN SWEE CAVES TEMPLE', 0.6, 'center'], ['清水岩廟', 0.75, 'center']], 9, 1.9, '#8c1c13');
  board.position.set(0, 5.6, 11.25);
  board.rotation.y = Math.PI; // (facing the road)
  t.add(board);
  siteBox(t, 12, 0.8, 12, STONE, -18, 0.4, 46);                               // the pagoda: nine storeys, each a little narrower
  for (let k = 0; k < 9; k++) { const w = 8.6 - k * 0.6, y = 0.8 + k * 3.1; siteBox(t, w, 2.7, w, 0xf1ede2, -18, y + 1.35, 46); siteBox(t, w + 2.4, 0.4, w + 2.4, 0xc0512e, -18, y + 2.75, 46); }
  part(new THREE.ConeGeometry(1.4, 6, 8), GOLD, -18, 0.8 + 9 * 3.1 + 3, 46);
  siteBox(t, 8, 3, 8, STONE, 18, 1.5, 48);                                    // Qing Shui on his plinth: a lotus, gold robes, a dark face
  part(new THREE.CylinderGeometry(3.2, 3.6, 1.2, 16), 0xd9a6a0, 18, 3.6, 48);
  part(new THREE.CylinderGeometry(1.5, 3.1, 6.5, 16), GOLD, 18, 7.45, 48);
  part(new THREE.SphereGeometry(1.25, 16, 12), 0x3a2a20, 18, 11.9, 48);
  part(new THREE.CylinderGeometry(0.9, 1.1, 1.1, 12), GOLD, 18, 13.4, 48);
  floodlit(t, [[-26, 20, -18, 28], [26, 20, 18, 28], [-26, 40, -18, 46], [26, 40, 18, 46]], [[0, 18, 52, 26], [0, 44, 52, 26]], 1, 1.1, false);
  mergeSite(t);
});
at(SIGHTS.lookout.apron.piece, () => {
  const p = SIGHTS.lookout, l = sightSite('lookout'), e = p.len, h = p.half;
  siteBox(l, 2 * h, 0.5, 0.5, CONC, 0, 0.25, e - 0.25);                       // the kerb round its edge, a rail along the front
  for (const x of [-h + 0.25, h - 0.25]) siteBox(l, 0.5, 0.5, e - 8, CONC, x, 0.25, (e + 8) / 2);
  siteBox(l, 2 * h, 0.08, 0.08, RAIL, 0, 1.15, e - 0.25);
  for (let x = -h + 0.5; x < h; x += 2.5) siteBox(l, 0.08, 0.7, 0.08, RAIL, x, 0.85, e - 0.25);
  for (const x of [-5, 5]) { siteBox(l, 0.14, 1.1, 0.14, 0x555a60, x, 0.55, e - 1.6); siteBox(l, 0.3, 0.3, 0.7, 0x2f3338, x, 1.25, e - 1.5); } // coin binoculars
  const board = kBoard([['GENTING HIGHLANDS', 0.75, 'center'], [`Lookout  ·  ${Math.round(p.r.P[p.i].y + 60)} m`, 0.6, 'center']], 7, 2.2);
  board.position.set(-h + 4, 3.2, 8);
  board.rotation.y = Math.PI; // (facing the road)
  l.add(board);
  for (const x of [-h + 1.2, -h + 6.8]) siteBox(l, 0.14, 4.3, 0.14, 0x8c9096, x, 2.15, 8.1);
  floodlit(l, [[-h + 1, e - 3, -h + 8, e - 10], [h - 1, e - 3, h - 8, e - 10]], [[0, e / 2 + 2, 2 * h, e - 6]], 1, 1.1, false);
  mergeSite(l);
});
// the Awana SkyWay: gondolas from its station at the end of its car park on the way up, by Chin Swee's temple (its
// middle station) to SkyAvenue at the top, ~2.2 km. The rope 9 m up through the stations (30 m at the top: in over the
// theme park's rides), on towers where it would come within 12 m of the land (none on a road), up on one side and back
// down the other; a cabin every ~75 m at 6 m/s (turnSkyway, each frame, while it's built: streamed, with Genting)
export let SKYWAY = null;
at(SIGHTS.skyway.apron.piece, () => { SKYWAY = (() => {
  const ground = (x, z) => karakLand(x, z) ?? terrainAt(x, z), at = (n, o) => { const p = SIGHTS[n], q = p.r.P[p.i], L = p.r.L[p.i]; return new THREE.Vector3(q.x + L.x * p.s * o, q.y + 9, q.z + L.z * p.s * o); };
  const TOP = { x: -7631, z: 25682 }; // (a corner of SkyAvenue's footprint the rope comes into clear of the resort's other buildings)
  const stops = [at('skyway', SIGHTS.skyway.len - 10), at('chinSwee', 44), new THREE.Vector3(TOP.x, ground(TOP.x, TOP.z) + 30, TOP.z)];
  const tower = (x, z, a, b) => { const l = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / l, uz = (b.z - a.z) / l; for (const d of [0, 12, -12, 24, -24]) if (onRoad(x + d * ux, z + d * uz).out > 4) return [x + d * ux, z + d * uz]; return [x, z]; }; // (slid along a to b off any road)
  const sup = [{ p: stops[0], station: true }];
  for (let k = 0; k < 2; k++) {
    const a = stops[k], b = stops[k + 1], n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 250);
    for (let j = 1; j < n; j++) { const [x, z] = tower(a.x + (b.x - a.x) * j / n, a.z + (b.z - a.z) * j / n, a, b); sup.push({ p: new THREE.Vector3(x, Math.max(a.y + (b.y - a.y) * j / n, ground(x, z) + 22), z) }); }
    sup.push({ p: b, station: true });
  }
  for (let pass = 0; pass < 60; pass++) { // where the rope comes closest to the land under 12 m (out past the stations' own
    let worst = { short: 0 };                // ground), another tower 22 m tall - or the tower within 30 m of it taller
    for (let k = 0; k + 1 < sup.length; k++) {
      const a = sup[k].p, b = sup[k + 1].p, len = Math.hypot(b.x - a.x, b.z - a.z);
      for (let d = sup[k].station ? 45 : 15; d < len - (sup[k + 1].station ? 45 : 15); d += 10) { const t = d / len, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, short = ground(x, z) + 12 - (a.y + (b.y - a.y) * t); if (short > worst.short) worst = { short, k, x, z, d, len }; }
    }
    if (worst.short < 0.1) break;
    const near = [[worst.k, worst.d], [worst.k + 1, worst.len - worst.d]].find(([k, d]) => d < 30 && !sup[k].station);
    if (near) { sup[near[0]].p.y += worst.short + 1; continue; }
    const [x, z] = tower(worst.x, worst.z, sup[worst.k].p, sup[worst.k + 1].p);
    sup.splice(worst.k + 1, 0, { p: new THREE.Vector3(x, ground(x, z) + 22, z) });
  }
  const dir = k => { const a = sup[Math.max(k - 1, 0)].p, b = sup[Math.min(k + 1, sup.length - 1)].p; return Math.atan2(b.x - a.x, b.z - a.z); }; // the rope's heading through support k
  const parts = [];
  sup.forEach(({ p, station }, k) => {
    const y0 = ground(p.x, p.z), h = p.y + 0.6 - y0;
    if (station) { // a hall it runs through, its name on both sides
      const st = site(p.x, p.y - (k === sup.length - 1 ? 30 : 9), p.z, dir(k)), H = k === sup.length - 1 ? 30 : 9, name = ['AWANA SKYWAY', 'CHIN SWEE STATION', 'SKYAVENUE STATION'][stops.indexOf(p)];
      siteBox(st, 14, 1, 28, CONC, 0, 0.5, 0);
      siteBox(st, 12, H - 4, 26, 0xd9dcdf, 0, (H - 4) / 2 + 1, 0);
      siteBox(st, 12.2, 6, 26.2, 0x6f93ad, 0, H, 0);
      siteBox(st, 15, 1.2, 30, 0xeef0f2, 0, H + 3.6, 0);
      for (const s of [1, -1]) { const b = kBoard([[name, 0.85, 'center']], 11, 1.6, '#b5122e'); b.position.set(s * 6.12, H - 4.2, 0); b.rotation.y = s * Math.PI / 2; st.add(b); }
      mergeSite(st);
      return;
    }
    parts.push(new THREE.CylinderGeometry(0.7, 1.5, h, 4).rotateY(Math.PI / 4).translate(0, h / 2, 0), new THREE.BoxGeometry(8.4, 0.7, 1.2).translate(0, h, 0));
    for (const g of parts.slice(-2)) g.rotateY(dir(k)).translate(p.x, y0, p.z);
    solid(p.x, p.z, p.x, p.z, 1.6, y0 - 1, y0 + h);
  });
  if (parts.length) scene.add(new THREE.Mesh(mergeGeometries(parts), new THREE.MeshLambertMaterial({ color: 0xdfe3e6 })));
  const off = (k, o) => { const a = dir(k); return new THREE.Vector3(sup[k].p.x + Math.cos(a) * o, sup[k].p.y, sup[k].p.z - Math.sin(a) * o); };
  const up = sup.map((_, k) => off(k, 3.2)), down = sup.map((_, k) => off(k, -3.2)).reverse(), loop = [...up, ...down];
  const rope = new THREE.LineBasicMaterial({ color: 0x2b2e33 });
  scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(up), rope), new THREE.Line(new THREE.BufferGeometry().setFromPoints(down), rope));
  const s = [0];
  for (let j = 0; j < loop.length; j++) s.push(s[j] + loop[j].distanceTo(loop[(j + 1) % loop.length]));
  const total = s.at(-1), n = Math.round(total / 75), col = new THREE.Color();
  const cabin = mergeGeometries([[2.3, 2.3, 2.3, 0xf2f2ef, 0], [2.36, 0.9, 2.36, 0x2b3a48, 0.25], [2.5, 0.3, 2.5, 0xc8102e, 1.3], [0.16, 2.4, 0.16, 0x9aa0a6, 2.6]].map(([w, h, d, c, y]) => {
    const b = new THREE.BoxGeometry(w, h, d).translate(0, y, 0);
    col.setHex(c);
    return b.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: b.attributes.position.count }, () => [col.r, col.g, col.b]).flat(), 3));
  }));
  const cabins = new THREE.InstancedMesh(cabin, new THREE.MeshLambertMaterial({ vertexColors: true }), n);
  cabins.frustumCulled = false; // (they move: the bounds made at the start don't hold)
  scene.add(cabins);
  return { sup, stops, loop, s, total, n, cabins, at: 0, m: new THREE.Matrix4(), q: new THREE.Quaternion(), v: new THREE.Vector3(), one: new THREE.Vector3(1, 1, 1), yAxis: new THREE.Vector3(0, 1, 0) };
})(); turnSkyway(0); });
export function turnSkyway(dt) {
  if (!SKYWAY?.cabins.parent) return; // (not built, or dropped: world/stream.js)
  const w = SKYWAY, { loop, s } = w;
  w.at = (w.at + dt * 6) % w.total;
  for (let k = 0, j = 0; k < w.n; k++) {
    const u = (w.at + k * w.total / w.n) % w.total;
    j = 0;
    while (s[j + 1] < u) j++;
    const a = loop[j], b = loop[(j + 1) % loop.length];
    w.v.lerpVectors(a, b, (u - s[j]) / (s[j + 1] - s[j])).y -= 3.9; // (hanging under it)
    w.cabins.setMatrixAt(k, w.m.compose(w.v, w.q.setFromAxisAngle(w.yAxis, Math.atan2(b.x - a.x, b.z - a.z)), w.one));
  }
  w.cabins.instanceMatrix.needsUpdate = true;
}
at(SIGHTS.skyway.apron.piece, () => { // the SkyWay's car park lit
  const p = SIGHTS.skyway, g = sightSite('skyway');
  floodlit(g, [[-p.half + 1, 14, -p.half + 8, 22], [p.half - 1, 14, p.half - 8, 22], [-p.half + 1, 40, -p.half + 8, 46], [p.half - 1, 40, p.half - 8, 46]], [[0, 18, 2 * p.half, 26], [0, 44, 2 * p.half, 26]], 1, 1.1, false);
});

// Kuantan (KQ, in its own frame: each mesh about KQ.o): Sungai Kuantan and the sea, the beaches, the parks; a paved patch
// round each junction (a turning circle at a dead end); the bridge over the river - parapets, the deck's edges and
// underside, piers; the buildings - walls in window bays as the towns', flat roofs, tiled on the low ones; the state
// mosque, turned as its footprint, its prayer hall under a great blue dome on a drum and four minarets; Menara Kuantan
// 188, its shaft, glass deck and spire
export function* townBuild(T, streets, landmarks = () => {}) { // (a town from OpenStreetMap in its frame about T.o - Kuantan, the Johor run's towns; landmarks: its own pieces, merged in. A slice at a time while streamed)
  const [ox, oz] = T.o, at = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.position.set(ox, 0, oz); scene.add(m); };
  const ground = (v, y, mat) => { // flat triangles [x, z, ...], facing up
    const p = new Float32Array(v.length * 1.5);
    for (let k = 0; k < v.length / 2; k++) p.set([v[2 * k], y, v[2 * k + 1]], 3 * k);
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.computeVertexNormals();
    at(g, mat);
  };
  ground(T.water, -0.06, new THREE.MeshStandardMaterial({ color: 0x2b6f8c, roughness: 0.12, metalness: 0.1 }));
  ground(T.sand, -0.04, new THREE.MeshLambertMaterial({ color: 0xe3d3a6 }));
  ground(T.green, -0.05, new THREE.MeshLambertMaterial({ color: 0x6f9a52 }));
  if (tired()) yield;
  setBatch(new Map());
  const disc = (x, z, r, y, color) => { const g = new THREE.CircleGeometry(r, 24).rotateX(-Math.PI / 2).translate(ox + x, y, oz + z).toNonIndexed(); g.deleteAttribute('uv'); (batch.get(color) ?? batch.set(color, []).get(color)).push(g); };
  for (const [x, z, r] of T.junctions) { disc(x, z, Math.min(12 + r, 22), 0.01, 0x9a9890); disc(x, z, Math.min(7.5 + r * 0.6, 14), 0.0135, 0x3a3a3c); }
  const piers = [];
  for (const r of streets.filter(r => r.P.some(p => p.y > 0.5))) {
    const up = i => r.P[i].y > 0.4;
    for (const s of [1, -1]) {
      strip(r, s * 7.5, 0, s * 7.5, 1.1, 0xd6d4ce, up);
      strip(r, s * 7.5, -1.5, s * 7.5, 0, 0xb8b5ad, up);
    }
    strip(r, -7.5, -1.5, 7.5, -1.5, 0xb8b5ad, i => r.P[i].y > 1.5);
    for (let i = 4; i < r.N; i += 8) {
      const p = r.P[i], L = r.L[i], h = p.y - 1.5;
      if (h < 1) continue;
      for (const o of [-4, 4]) {
        piers.push(new THREE.BoxGeometry(1.2, h + 0.2, 1.2).translate(p.x + L.x * o - ox, (h - 0.2) / 2, p.z + L.z * o - oz));
        solid(p.x + L.x * o, p.z + L.z * o, p.x + L.x * o, p.z + L.z * o, 0.85, -0.2, h);
      }
      piers.push(new THREE.BoxGeometry(1.6, 0.8, 13).rotateY(Math.atan2(L.x, L.z)).translate(p.x - ox, h - 0.4, p.z - oz));
    }
    if (tired()) yield;
  }
  endBatch();
  if (piers.length) at(mergeGeometries(piers), new THREE.MeshLambertMaterial({ color: 0xc4c1b9 }));
  if (tired()) yield;
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = 64;
  g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#56616c'; g.fillRect(9, 14, 46, 34); // one window, tinted with its building
  const windows = Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  const pos = [], uv = [], col = [], tint = new THREE.Color(), PLAIN = [0.05, 0.05];
  const WALLS = [0xe8dcc0, 0xf0ece4, 0xe6d59c, 0xb9cfd6, 0xbfd4b9, 0xdfb79c, 0xc9c4ba, 0xd8c7a8, 0x9c3b2a, 0xcdb894], GLASS = [0x9fb6c8, 0x8ea3b5, 0xbfc9d1, 0x7f95a8];
  const tri = (a, b, d, ua, ub, ud, hex) => { pos.push(...a, ...b, ...d); uv.push(...ua, ...ub, ...ud); tint.setHex(hex); for (let k = 0; k < 3; k++) col.push(tint.r, tint.g, tint.b); };
  for (const [foot, storeys, k] of T.buildings) { // (each footprint clockwise: its walls face out)
    const top = storeys * 3.5 + 0.5, v = top / 3.5, hex = storeys >= 8 ? GLASS[k % GLASS.length] : WALLS[k], roof = storeys > 2 ? 0x8d8a85 : 0x9c5a3f;
    let u = 0;
    foot.forEach(([ax, az], n) => {
      const [bx, bz] = foot[(n + 1) % foot.length], w = Math.hypot(bx - ax, bz - az) / 4;
      tri([ax, -0.5, az], [bx, -0.5, bz], [bx, top, bz], [u, 0], [u + w, 0], [u + w, v], hex);
      tri([ax, -0.5, az], [bx, top, bz], [ax, top, az], [u, 0], [u + w, v], [u, v], hex);
      solid(ox + ax, oz + az, ox + bx, oz + bz, 0, -0.5, top);
      u += w;
    });
    for (const [a, b, d] of THREE.ShapeUtils.triangulateShape(foot.map(([x, z]) => new THREE.Vector2(x, z)), [])) {
      const [p, q, r] = [foot[a], foot[b], foot[d]], up = (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]) > 0;
      tri([p[0], top, p[1]], ...(up ? [[q[0], top, q[1]], [r[0], top, r[1]]] : [[r[0], top, r[1]], [q[0], top, q[1]]]), PLAIN, PLAIN, PLAIN, roof);
    }
    if (tired()) yield;
  }
  const piece = (geo, hex, m, girth = 0, height = 0) => { // a landmark's piece, placed by m: in window bays round its girth, or plain
    geo = geo.toNonIndexed().applyMatrix4(m);
    const p = geo.attributes.position, t = geo.attributes.uv;
    tint.setHex(hex);
    for (let k = 0; k < p.count; k++) { pos.push(p.getX(k), p.getY(k), p.getZ(k)); uv.push(girth ? t.getX(k) * girth / 4 : 0.05, girth ? t.getY(k) * height / 3.5 : 0.05); col.push(tint.r, tint.g, tint.b); }
  };
  const drum = (r0, r1, y0, y1, hex, m, sides = 16, x = 0, z = 0) => { // an open-ended tier, its roof capped plain
    piece(new THREE.CylinderGeometry(r1, r0, y1 - y0, sides, 1, true).translate(x, (y0 + y1) / 2, z), hex, m, Math.PI * (r0 + r1), y1 - y0);
    piece(new THREE.CircleGeometry(r1, sides).rotateX(-Math.PI / 2).translate(x, y1, z), hex, m);
  };
  landmarks({ piece, drum });
  if (tired()) yield;
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (tired()) yield;
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (tired()) yield;
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  yield* normalsOf(geo);
  at(geo, litWalls(windows));
}
setPiece('kuantan');
at('kuantan', () => townBuild(KQ, KUANTAN_STREETS, ({ piece, drum }) => {
  const [ox, oz] = KQ.o;
  const [mx, mz, rot] = KQ.mosque, mm = new THREE.Matrix4().makeRotationY(rot).setPosition(mx, 0, mz), wall = (x, z) => new THREE.Vector3(x, 0, z).applyMatrix4(mm);
  drum(38 * Math.SQRT2, 38 * Math.SQRT2, 0, 14, 0xf3f0e8, mm.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI / 4)), 4); // (the hall: 76 m square)
  drum(26, 26, 14, 24, 0xf3f0e8, mm, 32);
  piece(new THREE.SphereGeometry(27, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 24, 0), 0x2e6db4, mm);
  piece(new THREE.CylinderGeometry(0.4, 0.8, 9, 8).translate(0, 55, 0), 0xd9c27a, mm);
  [[-38, -38], [38, -38], [38, 38], [-38, 38]].map(([x, z]) => wall(x, z)).forEach((p, k, all) => solid(ox + p.x, oz + p.z, ox + all[(k + 1) % 4].x, oz + all[(k + 1) % 4].z, 0, 0, 14));
  for (const [x, z] of [[-50, -50], [50, -50], [-50, 50], [50, 50]]) {
    drum(3, 2.6, 0, 62, 0xf3f0e8, mm, 12, x, z);
    drum(3.6, 3.6, 46, 49, 0xe8e2d4, mm, 12, x, z);
    piece(new THREE.ConeGeometry(2.8, 9, 12).translate(x, 66.5, z), 0x2e6db4, mm);
    const p = wall(x, z);
    solid(ox + p.x, oz + p.z, ox + p.x, oz + p.z, 3);
  }
  const tm = new THREE.Matrix4().makeTranslation(KQ.tower[0], 0, KQ.tower[1]);
  drum(16, 14, 0, 8, 0xd9d6cf, tm, 24);
  piece(new THREE.CylinderGeometry(3.5, 5.5, 140, 16, 1, true).translate(0, 78, 0), 0xe6e4de, tm, 28, 140);
  drum(11, 13, 148, 160, 0x8fb0c4, tm, 24);
  piece(new THREE.CylinderGeometry(6, 11, 4, 24).translate(0, 162, 0), 0xd9d6cf, tm);
  piece(new THREE.CylinderGeometry(0.4, 1.5, 24, 8).translate(0, 176, 0), 0xc9cdd2, tm);
  solid(ox + KQ.tower[0], oz + KQ.tower[1], ox + KQ.tower[0], oz + KQ.tower[1], 16);
}));
setPiece('karak');
// Kuantan's car parks off its streets (KQ_PARKS, from karak.js's kuantan.places): the beach car park at Teluk
// Cempedak - three rows of bays, food stalls along its back facing the last, lamps, its board - and the lookout by the
// sea off Jalan Padang Golf, at Tanjung Tembeling - a kerb and a rail round its edge, coin binoculars, its board. Each
// on its apron, local +z out from its street
for (const p of KQ_PARKS) at(p.apron.piece, function* () {
  strip(p.apron, -p.half, 0.012, p.half, 0.012, 0x4a4a4c, i => i >= 2);
  if (tired()) yield;
  const q = p.r.P[p.i], g = site(q.x, q.y, q.z, away(p.r, p.i, p.s)), e = p.len, h = p.half;
  const board = (lines, x, z) => { const b = kBoard(lines, 7, 2, '#1f5f8b'); b.position.set(x, 3, z); b.rotation.y = Math.PI; g.add(b); for (const o of [-2.8, 2.8]) siteBox(g, 0.14, 4, 0.14, 0x8c9096, x + o, 2, z + 0.1); }; // (facing the street)
  if (p.kind === 'park') {
    for (const [z0, z1] of [[11, 16], [22, 27], [27, 32]]) for (let x = -h + 2; x <= h - 2 + 0.01; x += 2.6) siteBox(g, 0.12, 0.02, z1 - z0, 0xeeeeee, x, 0.03, (z0 + z1) / 2);
    const AWNING = [0xc0392b, 0x2e86c1, 0xf1c40f, 0x27ae60, 0xe67e22, 0x8e44ad];
    for (let x = -h + 5, k = 0; x <= h - 5; x += 7, k++) { siteBox(g, 5, 2.4, 3.5, 0xf3efe6, x, 1.2, e - 3); siteBox(g, 5.6, 0.25, 4.6, AWNING[k % AWNING.length], x, 2.55, e - 3.4); }
    board([['PANTAI TELUK CEMPEDAK', 0.6, 'center'], ['Letak kereta  ·  Gerai makan', 0.45, 'center']], -h + 5, 9);
    floodlit(g, [[-h + 1, 19, -h + 8, 19], [h - 1, 19, h - 8, 19], [-h + 1, 35, -h + 8, 35], [h - 1, 35, h - 8, 35]], [[0, 19, 2 * h, 12], [0, 35, 2 * h, 10]], 1, 1.1);
  } else {
    siteBox(g, 2 * h, 0.5, 0.5, CONC, 0, 0.25, e - 0.25); // the kerb round its edge, a rail along the front
    for (const x of [-h + 0.25, h - 0.25]) siteBox(g, 0.5, 0.5, e - 8, CONC, x, 0.25, (e + 8) / 2);
    siteBox(g, 2 * h, 0.08, 0.08, RAIL, 0, 1.15, e - 0.25);
    for (let x = -h + 0.5; x < h; x += 2.5) siteBox(g, 0.08, 0.7, 0.08, RAIL, x, 0.85, e - 0.25);
    for (const x of [-5, 5]) { siteBox(g, 0.14, 1.1, 0.14, 0x555a60, x, 0.55, e - 1.6); siteBox(g, 0.3, 0.3, 0.7, 0x2f3338, x, 1.25, e - 1.5); } // coin binoculars
    board([['TANJUNG TEMBELING', 0.7, 'center'], ['Laut China Selatan', 0.5, 'center']], -h + 5, 9);
    floodlit(g, [[-h + 1, e - 3, -h + 8, e - 10], [h - 1, e - 3, h - 8, e - 10]], [[0, e / 2 + 2, 2 * h, e - 6]], 1, 1.1, false);
  }
  mergeSite(g);
});
at(KU.piece, function* () { // Kuantan's road in, from the LPT's end: as the west road's highway (a slice at a time while streamed)
  setBatch(new Map([[ASPH, []]]));
  strip(KU, -7.6, 0.013, 7.6, 0.013, ASPH);
  for (const s of [1, -1]) {
    paint(KU, s * 0.2, 0.15);
    paint(KU, s * 3.7, 0.15, dashed);
    paint(KU, s * 7.3, 0.2, i => i < KU.N - 6);
    strip(KU, s * 7.6, 0.009, s * 9.6, 0.009, GRAVEL, i => i < KU.N - 4);
    strip(KU, s * 10, 0, s * 10, 0.75, RAIL, i => i > 8 && i < KU.N - 10);
    if (tired()) yield;
  }
  endBatch();
});
