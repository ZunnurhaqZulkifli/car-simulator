// physics/checks.js - collision self-checks: walls stop the car, every lane clear of solids, every car's U-turn at the Ring road, a rig's swept path round the depot and house loops, the basement's bays. Uses: physics/collide, roads, config, world, cars, physics/tyres.
import { CARS, PARKED } from '../cars/index.js';
import { CAR } from '../config.js';
import { MAX_STEER } from './tyres.js';
import { HOME2, A, K1, K2, k1At, UTURNS, CR, SL, VL, ON, K3, BR, NR, NPL, NA, NU, NU_TURN, naAt, TD, HT, FUEL_SITES, XK, XW, KS, WS, NW, CLOSED, KUANTAN_STREETS, JOHOR_STREETS, onRoad, CELL, UG, UG_BAYS, ugSpot, UG_DECKS, UG_RAMPS } from '../roads/index.js';
import { CAR_R, solids } from '../world/build.js';
import { surfaceAt } from '../world/terrain.js';
import { move, collide } from './collide.js';
// collision self-checks: head-on into a garage's back wall (Westhaven's) the car stops short of it; glancing the autobahn's
// median wall at 10° it runs on along the wall, clear of it, at cos 10° of its speed; into it at 45° it stops, wherever
// along the wall's 3 m pieces it hits
{
  for (let z = 0; z < 3; z += 0.25) {
    const h = { x: 2003, z, heading: -Math.PI / 4, speed: 83, steer: 0 };
    for (let i = 0; i < 60 && h.speed; i++) move(h, 0, 1 / 60);
    console.assert(h.speed === 0 && Math.abs(h.heading + Math.PI / 4) < 1e-9, 'into the median at 45° the car should stop', h);
  }
  const g = { x: HOME2.x, z: HOME2.z, heading: Math.PI, speed: 10, steer: 0 };
  for (let i = 0; i < 60; i++) move(g, 0, 1 / 60);
  console.assert(g.speed === 0 && g.z - CAR.length / 2 > HOME2.z - 4 - 0.05, 'the car should stop at the garage wall', g);
  const a = { x: 2002, z: 0, heading: -10 * Math.PI / 180, speed: 50, steer: 0 };
  for (let i = 0; i < 60; i++) move(a, 0, 1 / 60);
  console.assert(a.x > 2000 + CAR_R - 0.05 && Math.abs(a.heading) < 0.01 && Math.abs(a.speed - 50 * Math.cos(10 * Math.PI / 180)) < 0.5, 'the car should glance along the median', a);
}
// and the roads connect clear of every wall, pier and house: a car anywhere in a lane of the autobahn (under the
// flyovers too), the links, the flyovers (at their height) or the village's roads touches nothing
for (const [r, lanes, name] of [[A, [-11.9, -8.1, -4.4, 4.4, 8.1, 11.9], 'autobahn'], [K1, [-2.25, 2.25], 'valley road'], [K2, [-2.25, 2.25], 'direct road'],
  ...UTURNS.map(u => [u, [0], 'U-turn']), [CR, [-1.6, 1.6], 'country road'], [SL, [-1.6, 1.6], 'south lane'], [VL, [0], 'village loop'],
  [ON, [0], 'on-ramp'], [K3, [-2.25, 2.25], 'west link'], [BR, [-2.25, 2.25], 'bridge'], [NR, [-2.4, 2.4], 'Nordschleife'], [NPL, [0], 'Ring pit lane'], [NA, [-2.25, 2.25], 'Ring road'], [NU, [0], 'Ring road U-turn'], [TD, [-3.5, 3.5], 'fuel depot'], [HT, [0], 'house fuel road'], ...FUEL_SITES.map(f => [f.lane, [0], 'tanker bay ' + f.key]), [XK, [0], 'valley crossover'], [XW, [0], 'west crossover'], [KS, [0], 'west link slip'], [WS, [0], 'west slip'], [NW, [0], 'west flyover'], ...KUANTAN_STREETS.map(r => [r, [-2.25, 2.25], 'Kuantan']), ...JOHOR_STREETS.map(r => [r, [-2.25, 2.25], r.town.name + ': ' + r.street])]) for (const o of lanes) {
  for (let i = 0; i < r.N; i++) {
    if (o < 0 && CLOSED.some(([q, b]) => q === r && i < b + 2)) continue; // (a closed lane, its barrier)
    const t = r.curve.getTangentAt(i / r.N), x = r.P[i].x + r.L[i].x * o, z = r.P[i].z + r.L[i].z * o, c = { x, z, y: r.P[i].y, heading: Math.atan2(t.x, t.z) };
    collide(c);
    console.assert(c.x === x && c.z === z, 'the lane should be clear', name, o, i);
  }
}
// every car's full-lock U-turn at the Ring road's (from its northbound lane, the rear axle just past the median's end,
// round R = wheelbase / tan lock) keeps all four corners on the paving; and a 16.5 m articulated tanker, turning within
// its 12.5 m outer / 5.3 m inner circle, fits the depot loop's tightest bend and its width with a metre spare each side
for (const C of Object.values(CARS).filter(C => !C.trailer)) { // (a rig's swept path: rigSwept, below the trailer)
  const R = C.wheelbase / Math.tan(MAX_STEER), oh = (C.length - C.wheelbase) / 2, a0 = NU_TURN.nose - 0.5, off = [];
  for (let f = 0; f <= Math.PI; f += 0.05) for (const [u, v] of [[-oh, -1], [-oh, 1], [C.wheelbase + oh, -1], [C.wheelbase + oh, 1]].map(([u, v]) => [u, v * (C.width ?? 1.9) / 2])) {
    const fa = -Math.cos(f), fo = -Math.sin(f), ra = Math.sin(f), ro = -Math.cos(f); // its way and its right, in a / o (north is -a, its right -o)
    const [x, y, z] = naAt(a0 - R * Math.sin(f) + fa * u + ra * v, 2.25 - R + R * Math.cos(f) + fo * u + ro * v); // (the rear axle round the turn's middle, R to its right)
    if (!onRoad(x, z, y).on) off.push([+f.toFixed(2), u, v]);
  }
  console.assert(!off.length, 'the U-turn should take a full-lock turn', C.page, off.slice(0, 3));
}
for (const [r, name] of [[TD, 'depot'], [HT, 'house']]) { // (and the house's loop, as the depot's)
  let tight = Infinity;
  for (let i = 1; i < r.N; i++) {
    const a = r.P[i - 1], b = r.P[i], c = r.P[i + 1];
    let turn = Math.abs(Math.atan2(c.x - b.x, c.z - b.z) - Math.atan2(b.x - a.x, b.z - a.z));
    tight = Math.min(tight, 3 / Math.max(1e-6, Math.min(turn, 2 * Math.PI - turn)));
  }
  console.assert(tight > 12.5 + 1 && 12.5 - 5.3 + 2 < 2 * r.half, 'a tanker should fit the loop', name, tight);
}
// and a rig's (a tractor and its semi-trailer), its trailer dragged after the kingpin as rigStep drags it, the tractor's
// middle along a line: every outline point of both on the paving, no wall in the way (the trailer's over 0.55 m: its
// tyres climb a kerb, its frame clears it - the median's 0.35 m nose) and the fold within its jackknife - round the
// U-turn on the U-turn road's own line (out into its bulb, round its 6 m radius, back into the southbound lane), and
// through the depot loop in its left bay's lane, on from the valley road's eastbound lane and back onto it
export const rigSwept = (C, line) => { // line: [x, y, z] points for the tractor's middle, in order
  const T = C.trailer, W = C.width / 2, wb = C.wheelbase, at = (px, pz, u, s, a) => [px + Math.sin(a) * u + Math.cos(a) * s, pz + Math.cos(a) * u - Math.sin(a) * s];
  const wall = (px, pz, y, low) => { let p = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = 0, s = solids.get((Math.floor(px / CELL) + i) + ',' + (Math.floor(pz / CELL) + j)) || []; k < s.length; k += 7) {
    if (s[k + 5] > y + 3 || s[k + 6] < y + low) continue;
    const ax = s[k], az = s[k + 1], dx = s[k + 2] - ax, dz = s[k + 3] - az, l2 = dx * dx + dz * dz, t = l2 ? Math.min(1, Math.max(0, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
    p = Math.max(p, W + s[k + 4] - Math.hypot(px - ax - dx * t, pz - az - dz * t));
  } return p; };
  let A = null, off = 0, hit = 0, fold = 0;
  for (let n = 0; n < line.length - 1; n++) {
    const [x0, y, z0] = line[n], [x1, , z1] = line[n + 1];
    if (Math.hypot(x1 - x0, z1 - z0) < 0.01) continue;
    const h = Math.atan2(x1 - x0, z1 - z0);
    for (let f = 0; f < 1; f += 0.25) {
      const mx = x0 + (x1 - x0) * f, mz = z0 + (z1 - z0) * f, [kx, kz] = at(mx, mz, T.hitch[2], 0, h), d = A && Math.hypot(kx - A[0], kz - A[1]);
      A = A ? [kx - (kx - A[0]) / d * T.axle, kz - (kz - A[1]) / d * T.axle] : [kx - Math.sin(h) * T.axle, kz - Math.cos(h) * T.axle];
      const yaw = Math.atan2(kx - A[0], kz - A[1]);
      fold = Math.max(fold, Math.abs(Math.atan2(Math.sin(h - yaw), Math.cos(h - yaw))) * 180 / Math.PI);
      for (const s of [-W, W]) {
        for (const u of [T.nose, -wb / 2 - 0.7]) off += !onRoad(...at(mx, mz, u, s, h), y).on; // the tractor's nose and tail
        for (let k = 0; k <= 6; k++) off += !onRoad(...at(kx, kz, T.span[0] + (T.span[1] - T.span[0]) * k / 6, s, yaw), y).on; // the trailer's
      }
      for (const u of [T.nose - W, 0, -wb / 2 - 0.7 + W]) hit = Math.max(hit, wall(...at(mx, mz, u, 0, h), y, 0.3));
      for (let u = T.span[0] - W; u > T.span[1] + W - 0.1; u -= 1.8) hit = Math.max(hit, wall(...at(kx, kz, u, 0, yaw), y, 0.55));
    }
  }
  return { off, wall: +hit.toFixed(3), fold: +fold.toFixed(1) };
};
for (const C of Object.values(CARS).filter(C => C.trailer)) {
  const lane = (from, to, o) => Array.from({ length: Math.abs(to - from) + 1 }, (_, k) => naAt(from + Math.sign(to - from) * k, o));
  const u = rigSwept(C, [...lane(140, 57, 2.25), ...NU.P.map(p => [p.x, p.y, p.z]), ...lane(57, 110, -2.25)]);
  console.assert(!u.off && !u.wall && u.fold <= C.trailer.jackknife, 'a rig should make the U-turn on its line', C.page, JSON.stringify(u));
  const o = i => 3.5 * Math.min(1, i / 10, (TD.N - i) / 10), k1 = (x0, x1) => Array.from({ length: (x1 - x0) / 2 + 1 }, (_, k) => k1At(x0 + 2 * k, 2.25));
  const d = rigSwept(C, [...k1(2200, 2266), ...TD.P.map((p, i) => [p.x + TD.L[i].x * o(i), p.y, p.z + TD.L[i].z * o(i)]), ...k1(2466, 2530)]);
  console.assert(!d.off && !d.wall && d.fold <= C.trailer.jackknife, 'a rig should drive the depot loop', C.page, JSON.stringify(d));
  // the house's loop on its line, on from the valley road's eastbound lane and back onto it; and every station's lay-by,
  // from 100 m back along the road's outer lane, through the bay and 40 m on
  const h = rigSwept(C, [...k1(2650, 2712), ...HT.P.map(p => [p.x, p.y, p.z]), ...k1(2828, 2900)]);
  console.assert(!h.off && !h.wall && h.fold <= C.trailer.jackknife, 'a rig should drive the house loop', C.page, JSON.stringify(h));
  for (const f of FUEL_SITES) { // (the way up starts 21 m into its road, if that's nearer: the trailer's laid out straight behind)
    const [a0, a3] = f.ends, from = Math.max(a0 - 99, -3 * (f.s > 0 ? f.i : f.r.N - f.i) + 21), road = (b0, b1) => Array.from({ length: Math.floor((b1 - b0) / 3) + 1 }, (_, k) => f.at(b0 + 3 * k, f.oIn));
    const b = rigSwept(C, [...road(from, a0 - 3), ...f.lane.P.map(p => [p.x, p.y, p.z]), ...road(a3 + 3, a3 + 42)]);
    console.assert(!b.off && !b.wall && b.fold <= C.trailer.jackknife, 'a rig should drive a station\'s tanker bay', f.key, C.page, JSON.stringify(b));
  }
}
// and the basement: a level of six bays for every six cars and a spare level at the bottom, each car's bay on its level's deck;
// a car in a free bay (its own, or a spare one) stands clear of the walls and the cars beside it, and one drives clear
// up every deck's aisle past the parked cars and down every ramp
{
  const cars = PARKED;
  console.assert(UG.levels === Math.ceil(cars.length / 6) + 1 && UG_BAYS.length === 6 * UG.levels && UG_BAYS.slice(-6).every(b => b.y === -UG.levels * UG.h) && !cars[UG_BAYS.length - 6], 'the basement should have a bay for every car, and a spare level at the bottom', UG.levels);
  UG_BAYS.forEach((b, n) => {
    console.assert(b.y === -(Math.floor(n / 6) + 1) * UG.h && Math.abs(surfaceAt(b.x, b.z, b.y) - b.y) < 1e-6, 'a bay should be on its deck', n);
    if (cars[n] && cars[n] !== CAR || CAR.trailer) return; // (a rig never parks down there)
    const s = ugSpot(b, CAR.length), c = { ...s };
    collide(c);
    console.assert(c.x === s.x && c.z === s.z, 'a free bay should be clear', n);
  });
  if (!CAR.trailer) for (const r of UG_DECKS) for (let z = UG.z0 + 4; z < UG.z1 - 4; z += 0.5) {
    const c = { x: UG.x1 + 4.6, y: r.P[0].y, z, heading: 0 };
    collide(c);
    console.assert(c.x === UG.x1 + 4.6 && c.z === z, 'the deck aisle should be clear', r.P[0].y, z);
  }
  // every car's full-lock U-turn (the rear axle on R = wheelbase / tan lock, the car's width outside it) fits the aisle
  // with 0.5 m to spare each side, and its nose's sweep round that turn leaves 2 m of the cross aisle (past the last bay
  // line, to the end wall's face) to wind the lock on in
  for (const C of cars) {
    const R = C.wheelbase / Math.tan(MAX_STEER);
    const w = (C.width ?? 1.9) / 2;
    console.assert(2 * R + 2 * w + 1 < UG.x2 - 5.8 - UG.x1, 'the aisle should take a U-turn', C.page, 2 * R + 2 * w);
    console.assert(Math.hypot(R + w, (C.length + C.wheelbase) / 2) + 2 < UG.z1 - 0.125 - (UG.z0 + 27), 'the cross aisle should take the nose round a U-turn', C.page);
  }
  if (!CAR.trailer) for (const r of UG_RAMPS) for (let i = 1; i < r.N; i++) {
    const c = { x: r.P[i].x, y: r.P[i].y, z: r.P[i].z, heading: Math.PI };
    collide(c);
    console.assert(c.x === r.P[i].x && c.z === r.P[i].z, 'the ramp should be clear', r.P[i].y, i);
  }
}
