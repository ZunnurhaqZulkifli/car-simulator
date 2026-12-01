// roads/core.js - making a road: a curve through points sampled every ~3 m (P, L), laid onto another (onGrade), ramps, offsets, aprons. Uses: three.
import * as THREE from 'three';
// The world: the autobahn top-speed oval and, east of it, a mountain loop, joined by a two-lane link road that leaves
// the autobahn on the left (a keep-left exit) and runs out along a valley; a city between the links, a racetrack south
// of the hills and the Nürburgring Nordschleife in the hills north of them. Each road is a curve through control points, sampled every ~3 m into P (points) and L (left vectors);
// offsets are metres from its centre line, + = left of travel.
export function makeRoad(points, closed, half, dip = 1.5) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)), closed);
  curve.arcLengthDivisions = 20000; // the default 200 would space the 3 m samples (and so the dashes) unevenly
  const N = Math.round(curve.getLength() / 3);
  const P = curve.getSpacedPoints(N);
  for (const p of P) p.y = Math.max(0, p.y); // the curve can dip a little below a flat stretch; nothing goes under the plain
  const L = P.map((_, i) => { const t = curve.getTangentAt(i / N); return new THREE.Vector3(t.z, 0, -t.x).normalize(); });
  return { curve, N, P, L, half, dip, piece: null }; // half: centre line to the shoulder's outer edge; dip: the ditch beside it; piece: roads/pieces.js's tag (here from the start: added later it changed every road's shape, the traffic ~10% slower)
}
export const nearestSample = (r, x, z) => {
  let b = 0;
  for (let i = 1; i < r.N; i++) if (Math.hypot(r.P[i].x - x, r.P[i].z - z) < Math.hypot(r.P[b].x - x, r.P[b].z - z)) b = i;
  return b;
};
// a road laid out off another (the Nordschleife's pit lane off its track) takes its heights from the host, square across
// from each of its samples, and the host's grade across it as a cross-fall (bank: rise per metre to its left, which onRoad
// and strip add), so it meets the host flush at any angle on any slope. With heights of its own through a few of the
// host's, the pit lane stood up to 0.34 m off the track where it left and rejoined it on Döttinger Höhe's climbs
export const onGrade = (r, host) => {
  r.bank = r.P.map((p, i) => {
    const j = Math.min(host.N - 1, Math.max(1, nearestSample(host, p.x, p.z))), a = host.P[j - 1], b = host.P[j + 1];
    const run = Math.hypot(b.x - a.x, b.z - a.z), tx = (b.x - a.x) / run, tz = (b.z - a.z) / run, g = (b.y - a.y) / run;
    p.y = host.P[j].y + g * ((p.x - host.P[j].x) * tx + (p.z - host.P[j].z) * tz);
    return g * (r.L[i].x * tx + r.L[i].z * tz);
  });
  const [a, b, c, d] = [r.P[0], r.P[1], r.P[r.N - 1], r.P[r.N]]; // it ends on its host, so it covers nothing past its ends (onRoad): carried on at its last grade, it stood 2-5 cm off the host's curve there
  r.within = (x, z) => (x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z) >= 0 && (x - d.x) * (d.x - c.x) + (z - d.z) * (d.z - c.z) <= 0;
  return r;
};
// crossovers, where a two-way road meets the autobahn beside one carriageway: its traffic towards the autobahn would
// arrive head-on into that carriageway's - so it leaves the road early, rises over the near carriageway and the median
// as the U-turns do (7.3 m) and comes down beside the far carriageway into its left lane, still heading the way it
// was. XK: the valley road's westbound lane (past the on-ramp) onto the southbound carriageway, before its fuel
// station; XW: the west road's eastbound lanes onto the oval's west straight the way they're heading. K3's eastbound
// lane needs no bridge: KS turns left off it and joins XK once that's down. One lane each; past them the lanes on
// towards the autobahn are closed (CLOSED: a barrier across, just past the split)
export const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
export const bez = (a, ta, b, tb, k, n) => Array.from({ length: n }, (_, j) => { // n points of a cubic from a (heading ta) to b (heading tb), handles k m
  const t = (j + 1) / n, u = 1 - t, c1 = [a[0] + ta[0] * k, a[1] + ta[1] * k], c2 = [b[0] - tb[0] * k, b[1] - tb[1] * k];
  return [0, 1].map(m => u ** 3 * a[m] + 3 * u * u * t * c1[m] + 3 * u * t * t * c2[m] + t ** 3 * b[m]);
});
export const beside = (r, i0, i1, o0, o1, ie) => { // along r from sample i0 to i1 (every 4th), o m left of its centre line: o0, easing to o1 by ie
  const pts = [];
  for (let i = i0; (i1 - i) * Math.sign(i1 - i0) >= 0; i += 4 * Math.sign(i1 - i0)) {
    const o = o0 + (o1 - o0) * ease((i - i0) / (ie - i0));
    pts.push([r.P[i].x + r.L[i].x * o, r.P[i].z + r.L[i].z * o]);
  }
  return pts;
};
export const unit = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
export function ramp(pts, up, down, half) { // [x, z] points; 7.3 m up between up ([from, to], m from the start) and down (m before the end), eased
  const s = [0];
  for (let k = 1; k < pts.length; k++) s.push(s[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
  const L = s.at(-1), y = v => up ? 7.3 * ease((v - up[0]) / (up[1] - up[0])) * (1 - ease((v - L + down[0]) / (down[0] - down[1]))) : 0;
  return makeRoad(pts.map((p, k) => [p[0], y(s[k]), p[1]]), false, half, 0);
}
// the west interchange's other two ways, so every way between the autobahn and the west road is its own: WS, a slip off
// the west road's eastbound left lane before XW, round a ~300 m left-hander into the southbound carriageway's left lane;
// NW, off the northbound left lane 240 m past where XW comes in, up alongside on the infield side and round a 45 m
// right-hander over both carriageways (as the U-turns), then down beside the west road's start into its westbound left
// lane, alongside it as it bends west. Past XW the west road's eastbound carriageway ends (W.iC); its start is the southbound one's slip out
export const run = pts => pts.slice(1).reduce((m, p, k) => m + Math.hypot(p[0] - pts[k][0], p[1] - pts[k][1]), 0); // a polyline's length
// the Ring bypass: north off the valley road 950 m east of home, straight over the direct road and up the hills west of
// the mountain loop (7% at most) to the Ring road just above the pits - home to the Nordschleife without the mountain.
// Two halves, each from a road's asphalt edge so none overlaps another's (BP1 the valley road to the direct road, BP2
// on from its far side to the Ring road)
export const edgeOf = (r, x, z, from, out = 0) => { // road r's asphalt edge nearest (x, z), on the side towards `from` (out: m further out, square to it)
  const i = nearestSample(r, x, z), s = Math.sign((from[0] - r.P[i].x) * r.L[i].x + (from[2] - r.P[i].z) * r.L[i].z);
  return [r.P[i].x + r.L[i].x * s * (4.5 + out), r.P[i].y, r.P[i].z + r.L[i].z * s * (4.5 + out)];
};
// roadside fuel stations and workshops, each on a flat apron straight out from the road's left (a fuel station's 46 m
// deep and 40 wide, a workshop's 66 by 18): on the valley road past the track road, on the Ring road by the loop, and
// on the Genting Highlands road (fuel at Gohtong Jaya and the top, workshops up from the Sempah exit and at the top)
export const apron = (r, i, len, half, s = 1) => makeRoad([0, 1, 2, 3].map(k => [r.P[i].x + s * r.L[i].x * len * k / 3, r.P[i].y, r.P[i].z + s * r.L[i].z * len * k / 3]), false, half, 0.05);
export const bayAt = (r, i) => { const t = r.curve.getTangentAt(i / r.N); return { x: r.P[i].x, y: r.P[i].y, z: r.P[i].z, heading: Math.atan2(t.x, t.z), i }; };
// a spot to set the car down (teleport.js): on the nearest of these roads to (x, z), `side` m left of its centre line,
// facing whichever way along it is nearer the heading `toward`; kTo: on road r at i, facing along it
export const spotOn = (roads, x, z, toward, side = 0) => {
  let r = roads[0], i = 0;
  for (const q of roads) { const k = nearestSample(q, x, z); if (Math.hypot(q.P[k].x - x, q.P[k].z - z) < Math.hypot(r.P[i].x - x, r.P[i].z - z)) r = q, i = k; }
  const L = r.L[i], h = Math.atan2(-L.z, L.x), back = Math.cos(h - toward) < 0, s = back ? -side : side; // L: its left, square to the way it runs
  return { x: r.P[i].x + L.x * s, y: r.P[i].y, z: r.P[i].z + L.z * s, heading: back ? h + Math.PI : h };
};
// outside a pit garage p (its site: x, z, rot): on the pit lane 16 m along its z, pointing to the exit
export const pitSpot = p => ({ x: p.x + 16 * Math.sin(p.rot), y: p.y ?? 0, z: p.z + 16 * Math.cos(p.rot), heading: Math.PI / 2 + p.rot });
export const kTo = (r, i, side = 0) => { const t = r.P[i + 1].clone().sub(r.P[i]); return spotOn([r], r.P[i].x, r.P[i].z, Math.atan2(t.x, t.z), side); };
export const CELL = 40; // (CAR_R: half the car's width; CELL: the cells' size - the roads' too, roads/cells.js)
// roads added since the split (docs/DRIVE-MODULES.md, adding a road): a road's file makes it with makeRoad and hands it
// to addRoad - it's then driven on (ROADS), drawn two-lane (world/road-meshes.js), on the maps (unless map: false) and,
// given traffic (a TRAFFIC row without its roads: [lanes, both ways, km/h, cars per km, grip, fast km/h]), driven by NPCs
export const ADDED = [];
export const addRoad = (road, { traffic = null, map = true } = {}) => (ADDED.push(Object.assign(road, { added: { traffic, map } })), road);
