// traffic/signals.js - traffic lights (SIGNALS): where they stand, their phases (sigStep, signalsTick), poles and lamps. Uses: roads, traffic/lanes, traffic/npcs, world, car, render, three.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scene, camera } from '../render.js';
import { STREETS, AV, RB, BR, BV, AR, TOWN_STREETS, eachNear } from '../roads/index.js';
import { squares, setPiece, pieceHere, byPiece } from '../world/build.js';
import { gapOf } from '../world/road-meshes.js';
import { blob } from '../car/body.js';
import { trafficOf, waysOf, maxLane, lanePos, dirOf, laneSet } from './lanes.js';
import { alongOf, trafficN } from './npcs.js';
// traffic lights (SIGNALS) at the bigger junctions: every crossing of two through streets in a town; where a road
// bigger than a town street (the west road, K3, the Gombak link, the valley and direct roads, Kuantan's way in) or one
// between towns (the avenue, the bridge, the boulevard, the airfield road, the road north; in Kuantan its long roads)
// ends on a town street; and on a town's ring where a long street (500 m+) ends. A junction's ways in (legs: road, way,
// its stop line out past the zebra) make two phases by heading, opposite ones together. Each phase goes green - 6 s
// at least, ending early once nobody's within 40 m of its lines while someone is at the other's, else at 12 s (16 where
// a road between towns comes in, 20 where a bigger one does) - then amber 3 s, then 2 s all red before the other's green; each junction
// starts part-way through, so a town's lights aren't in step. Two signalled junctions under 45 m apart on one road
// (a staggered pair) are one, their stop lines out before both. Cars: in trafficTick
export const SIG_AMBER = 3, SIG_RED = 2, SIGNALS = [];
export let sigDirty = true; export const setSigDirty = v => (sigDirty = v); // (every head's lamps set again: world/stream.js, a piece's lights back)
{
  const NORTH = STREETS.find(r => r.P[r.N].z > 1000), town = r => STREETS.includes(r), big = r => !town(r);
  const between = r => big(r) || [AV, BR, BV, AR, NORTH].includes(r) || (TOWN_STREETS.includes(r) && r.N * 3 > 1700);
  const ends = (r, s) => !r.curve.closed && (s < 4 || s > r.N - 4), long = r => town(r) && !r.curve.closed && r.N * 3 >= 500;
  // every junction's roads, [road, sample]: crossings', each side road's end with the road it ends on; the same
  // junction found from several of its roads made one
  const spots = [], seen = new Set(), sites = [];
  for (const r of trafficOf.keys()) {
    for (const [, X] of r.xs || []) if (!seen.has(X)) seen.add(X), spots.push({ x: X.x, z: X.z, X: true, at: X.roads.map((q, k) => [q, X.at[k]]) });
    for (const [i, list] of r.branch || []) spots.push({ x: r.P[i].x, z: r.P[i].z, X: false, at: [[r, i], ...list.map(([q, j]) => [q, j])] });
  }
  const join = (s, p) => { for (const a of p.at) if (!s.at.some(b => b[0] === a[0] && Math.abs(b[1] - a[1]) < 6)) s.at.push(a); s.X ||= p.X; };
  for (const p of spots) { const s = sites.find(s => Math.hypot(s.x - p.x, s.z - p.z) < 16); if (s) join(s, p); else sites.push({ ...p, at: [...p.at] }); }
  const lit = sites.filter(s => s.at.some(([r]) => town(r)) && (s.X || s.at.some(([r, i]) => between(r) && ends(r, i))
    || (s.at.some(([r]) => r.curve.closed && town(r) && !r.outs) && s.at.some(([r, i]) => long(r) && ends(r, i)))));
  for (let a = 0; a < lit.length; a++) for (let b = lit.length - 1; b > a; b--)
    if (Math.hypot(lit[a].x - lit[b].x, lit[a].z - lit[b].z) < 45 && lit[a].at.some(([r]) => lit[b].at.some(([q]) => q === r))) join(lit[a], lit[b]), lit.splice(b, 1);
  const rank = r => big(r) ? 2 : between(r) ? 1 : 0;
  for (const s of lit) {
    const legs = [];
    for (const [r, s0] of s.at) for (const d of waysOf(r)) {
      if (!r.curve.closed && (d > 0 ? s0 < 4 : s0 > r.N - 4)) continue; // (no way in from that side)
      const was = legs.find(g => g.r === r && g.d === d);
      if (was && alongOf(r, was.s, s0, d) > 0) continue; // (of a staggered pair, the one it comes to first)
      if (was) legs.splice(legs.indexOf(was), 1);
      // its stop line: out past its zebra (painted from a sample on, where it's 11.5-14.5 m from the nearest junction -
      // looked for out to where it's past that, or nearing another junction), 9.5 m out at least, and on out till both
      // its ends are 6.5 m from the junction's other roads (where they cross at a slant, or two junctions are close)
      const gap = gapOf(r), at = t => { const i = Math.round(s0) - d * t; return r.curve.closed ? ((i % r.N) + r.N) % r.N : Math.min(Math.max(i, 0), r.N - 1); };
      const zebra = i => STREETS.includes(r) && r !== RB && gap(i) > 11.5 && gap(i) < 14.5, others = s.at.map(([q]) => q).filter(q => q !== r);
      const clearOf = ([x, z]) => { let m = Infinity; eachNear(x, z, 1, (q, j) => { if (others.includes(q)) m = Math.min(m, Math.hypot(q.P[j].x - x, q.P[j].z - z)); }); return m; };
      let z = 0, D = 0;
      for (let t = 1; t <= 10; t++) { const g = gap(at(t)); if (zebra(at(t))) z = t; else if (g >= 14.5 || (z && g < 11.5)) break; }
      for (let t = Math.max(3, d > 0 ? z : z + 1); t <= 12 && !D; t++) if ([0, r.keep * d * (maxLane(r, at(t)) + 1.75)].every(o => clearOf(lanePos(r, at(t), o)) > 6.5)) D = 3 * t + 0.5;
      D ||= 9.5;
      const stop = r.curve.closed ? ((s0 - d * D / 3) % r.N + r.N) % r.N : Math.min(Math.max(s0 - d * D / 3, 0), r.N - 0.01);
      legs.push({ r, d, s: s0, stop, D, h: dirOf(r, Math.floor(stop), d), p: 0, J: null, thru: !ends(r, s0), box: 0 });
    }
    if (legs.length < 2) continue;
    const dot = (a, b) => Math.abs(a[0] * b[0] + a[1] * b[1]), A = legs.reduce((a, b) => (rank(b.r) - rank(a.r) || b.r.N - a.r.N) > 0 ? b : a).h; // (its main way: the biggest road's)
    const B = legs.reduce((a, b) => dot(b.h, A) < dot(a.h, A) ? b : a).h; // (and the way most across it: each leg goes with the nearer)
    if (dot(A, B) > 0.9) continue; // (roads carrying on into each other: no junction)
    for (const g of legs) g.p = dot(g.h, A) >= dot(g.h, B) ? 0 : 1;
    const G = 12 + 4 * Math.max(...legs.map(g => rank(g.r))); // (its greens at most, either phase - the west road's two lanes into the ring's one need the 20; a phase nobody's at ends early)
    const hash = Math.abs(Math.sin(s.x * 12.9898 + s.z * 78.233) * 43758.5453) % 1, ph = hash < 0.5 ? 0 : 1; // (not Math.random: the traffic's own draws stay as they were)
    for (const g of legs) g.box = g.D + 6 + Math.max(0, ...s.at.filter(([q]) => q === g.r).map(([, j]) => alongOf(g.r, g.s, j, g.d))); // (from its line to past the junction - past both of a pair)
    const J = { id: SIGNALS.length, x: s.x, z: s.z, legs, G: [G, G], ph, s: 0, t: hash * 12, st: ph ? [2, 0] : [0, 2], c: [0, 0], dem: [-9, -9], heads: [] }; // (ph green, s seconds in: s 0 green, 1 amber, 2 all red; c: each phase's times off green; dem: the last frame each was wanted)
    for (const g of legs) { g.J = J; ((g.r.sg ||= {})[g.d] ||= []).push(g); }
    SIGNALS.push(J);
  }
  for (const r of trafficOf.keys()) for (const d in r.sg || {}) r.sg[d].sort((a, b) => a.stop - b.stop); // (each road's lines each way, in order)
}
// drawn: each leg's pole on its kept side of its stop line (the left, keeping left), its head facing the traffic coming in
// and - where a leg comes in opposite - one back to back with it for that one (across the junction, on its far side); a
// leg with none opposite gets a pole across the junction on its far side too. The lamps lit by colour, never lights; at
// night a glow over each lit one (additive points), seen from in front. And the stop lines
export const SIG_LAMP = [[1, 0.12, 0.06], [1, 0.6, 0.04], [0.1, 1, 0.42]].map(c => new THREE.Color(...c)), SIG_OFF = SIG_LAMP.map(c => c.clone().multiplyScalar(0.07)); // red, amber, green
export const sigHeads = []; // [x, y, z, yaw, J, phase]
export const sigLamps = [3.36, 3.05, 2.74]; // each lamp's height: red, amber, green
// a junction's lights and stop lines are the piece's it stands in (its first way in's road's piece; a run's: its place
// there): poles, housings, lamps and glows a mesh a piece (world/build: byPiece), the lines' 6 km squares a mesh a piece
// (squares). sigLit: each piece's three lamp meshes, sigGlow: each piece's glows, sigWhere[k]: head k's [that piece's
// number in them, its index there] - a dropped piece's null in both (world/stream.js), the others' numbers kept
export const sigPiece = SIGNALS.map(J => pieceHere(J.x, J.z, J.legs[0].r.piece));
export let sigPoles, sigHousings, sigLit, sigGlow, sigWhere;
setPiece(null);
{
  const poles = [], lines = [], m = new THREE.Matrix4(), poleOf = [], by = [];
  const at = (r, s, o) => { const i = Math.min(Math.floor(s), r.N - 1), t = s - i, a = r.P[i], b = r.P[i + 1], L = r.L[i]; return [a.x + (b.x - a.x) * t + L.x * o, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t + L.z * o]; };
  const out = r => STREETS.includes(r) ? 5.6 : maxLane(r, 0) + 3.4; // (on the pavement, or the verge)
  const clear = (x, y, z) => { let ok = true; eachNear(x, z, 1, (r, i) => { const row = ok && trafficOf.get(r); if (row && i <= r.N && Math.abs(r.P[i].y - y) < 3) for (const w of waysOf(r)) for (const l of laneSet(row, r, Math.min(i, r.N - 1))) if (Math.hypot(r.P[i].x + r.L[i].x * r.keep * w * l - x, r.P[i].z + r.L[i].z * r.keep * w * l - z) < 3) ok = false; }); return ok; };
  const spot = ([x, y, z], [px, pz]) => { for (let k = 0; k <= 3; k++) if (clear(x + px * k, y, z + pz * k)) return [x + px * k, y, z + pz * k]; return null; }; // (nudged out up to 3 m till it's 3 m from every lane - or none)
  const faced = new Set(); // (the legs with a head facing them)
  for (const J of SIGNALS) for (const l of J.legs) {
    const { r, d, stop, h } = l, e = r.keep * d, yaw = Math.atan2(-h[0], -h[1]), L = r.L[Math.min(Math.floor(stop), r.N - 1)], o = J.legs.find(g => g !== l && g.p === l.p && g.h[0] * h[0] + g.h[1] * h[1] < -0.6);
    const p = spot(at(r, stop, e * out(r)), [e * L.x, e * L.z]);
    if (p) {
      poles.push(p); poleOf.push(sigPiece[J.id]);
      sigHeads.push([p[0] - h[0] * 0.12, p[1], p[2] - h[1] * 0.12, yaw, J, l.p]);
      faced.add(l);
      if (o) sigHeads.push([p[0] + h[0] * 0.12, p[1], p[2] + h[1] * 0.12, yaw + Math.PI, J, l.p]), faced.add(o);
    }
    if (!o) { // (across the junction: past the road it meets - its line ahead, crossed at a slant - on its far side)
      const on = s => [s.r, Math.min(Math.max(s.s, 0), s.r.N - 0.01)], me = at(...on(l), 0), far = (a, b) => Math.hypot(a[0] - me[0], a[2] - me[2]) - Math.hypot(b[0] - me[0], b[2] - me[2]);
      const [g, c] = J.legs.filter(g => g.p !== l.p).map(g => [g, at(...on(g), 0)]).reduce((a, b) => far(b[1], a[1]) < 0 ? b : a), t = dirOf(g.r, Math.floor(on(g)[1]), 1);
      const k = (c[0] - me[0]) * h[0] + (c[2] - me[2]) * h[1] + out(g.r) / Math.max(0.5, Math.abs(h[0] * t[1] - h[1] * t[0]));
      const f = spot([me[0] + h[0] * k - e * L.x * out(r), c[1], me[2] + h[1] * k - e * L.z * out(r)], h);
      if (f) poles.push(f), poleOf.push(sigPiece[J.id]), sigHeads.push([f[0] - h[0] * 0.12, f[1], f[2] - h[1] * 0.12, yaw, J, l.p]), faced.add(l);
    }
    const w = maxLane(r, Math.floor(stop)) + 1.75, T = [h[0] * 0.2, h[1] * 0.2], a = at(r, stop, 0), b = at(r, stop, e * w); // (across its way's lanes, 0.4 m deep)
    const q = [[a[0] - T[0], a[2] - T[1]], [b[0] - T[0], b[2] - T[1]], [b[0] + T[0], b[2] + T[1]], [a[0] + T[0], a[2] + T[1]]].map(([x, z]) => [x, a[1] + 0.025, z]);
    by.push([lines.length / 9, sigPiece[J.id]]);
    lines.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]);
  }
  console.assert(SIGNALS.every(J => J.legs.every(l => faced.has(l))), 'every way into a signalled junction should have a light facing it', SIGNALS.filter(J => J.legs.some(l => !faced.has(l))).map(J => [Math.round(J.x), Math.round(J.z)]));
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  g.computeVertexNormals();
  if (lines.length) squares(g, new THREE.MeshLambertMaterial({ color: 0xeeeeee, side: THREE.DoubleSide }), by);
  sigPoles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.08, 3.6, 6).translate(0, 1.8, 0), new THREE.MeshLambertMaterial({ color: 0x3c4146 }), poles.length);
  poles.forEach(([x, y, z], k) => sigPoles.setMatrixAt(k, m.makeTranslation(x, y, z)));
  sigHousings = new THREE.InstancedMesh(mergeGeometries([new THREE.BoxGeometry(0.34, 0.98, 0.2).translate(0, 3.05, 0), ...sigLamps.map(y => new THREE.BoxGeometry(0.28, 0.025, 0.13).translate(0, y + 0.135, 0.165))]),
    new THREE.MeshLambertMaterial({ color: 0x17191c }), sigHeads.length);
  sigLit = sigLamps.map(y => new THREE.InstancedMesh(new THREE.CircleGeometry(0.105, 14).translate(0, y, 0.102), new THREE.MeshBasicMaterial({ toneMapped: false }), sigHeads.length));
  sigHeads.forEach(([x, y, z, yaw, J], k) => { m.makeRotationY(yaw).setPosition(x, y, z); sigHousings.setMatrixAt(k, m); for (const im of sigLit) im.setMatrixAt(k, m), im.setColorAt(k, SIG_OFF[0]); J.heads.push(k); });
  sigGlow = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(sigHeads.length * 3), 3))
    .setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(sigHeads.length * 3), 3)),
    new THREE.PointsMaterial({ size: 1.1, map: blob('rgba(255,255,255,1)', 0.2), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  const of = sigHeads.map(h => sigPiece[h[4].id]), lit = sigLit.map(im => byPiece(im, of)), glow = byPiece(sigGlow, of); // (the same pieces, in the same order)
  byPiece(sigPoles, poleOf); byPiece(sigHousings, of);
  sigLit = glow.map((_, s) => lit.map(l => l[s][1]));
  sigGlow = glow.map(([, g, ks]) => { // (its points move between a head's lamps, from 0, 0 till the first tick: its bounds round the heads, a metre spare)
    const b = g.geometry.boundingBox = new THREE.Box3().setFromPoints(ks.map(k => new THREE.Vector3(sigHeads[k][0], sigHeads[k][1] + 3.05, sigHeads[k][2]))).expandByScalar(1);
    g.geometry.boundingSphere = b.getBoundingSphere(new THREE.Sphere());
    return g;
  });
  sigWhere = [];
  glow.forEach(([, , ks], s) => ks.forEach((k, h) => (sigWhere[k] = [s, h])));
}
export function sigStep(J, dt, now) { // a junction's lights on dt s (now: this frame's number, for who's wanted): st[p] 0 green, 1 amber, 2 red
  const p = J.ph, want = q => J.dem[q] >= now - 1;
  J.t += dt;
  if (J.s ? J.t >= (J.s === 1 ? SIG_AMBER : SIG_RED) : J.t >= J.G[p] || (J.t >= 6 && !want(p) && want(1 - p))) {
    if (!J.s) J.c[p]++;
    if (J.s === 2) J.ph = 1 - p;
    J.s = (J.s + 1) % 3; J.t = 0;
  }
  J.st[J.ph] = J.s; J.st[1 - J.ph] = 2;
}
{ // self-check: never both phases off red; each green 6-16 s; one nobody wants any more ends at 6 s
  const J = { G: [12, 16], ph: 0, s: 0, t: 0, st: [0, 2], c: [0, 0], dem: [0, 0] }, greens = [];
  let ok = true, g = 0;
  for (let k = 1; k < 12000; k++) { // (200 s: phase 0 wanted the first 60, phase 1 all along)
    J.dem[1] = k; if (k < 3600) J.dem[0] = k;
    sigStep(J, 1 / 60, k);
    if (J.st[0] < 2 && J.st[1] < 2) ok = false;
    if (J.st[J.ph] === 0) g += 1 / 60; else if (g) greens.push([J.ph, k, g]), g = 0;
  }
  console.assert(ok && greens.every(([, , g]) => g > 5.9 && g < 16.1) && greens.filter(([p, k]) => !p && k > 4500).every(([, , g]) => g < 6.1), 'traffic lights: phases overlapping, or greens the wrong length', greens);
}
export function signalsTick(dt, lit) { // each junction's phases on; the lamps (when one changes), the glows at night
  const cam = camera.position;
  for (const J of SIGNALS) {
    const was = J.st[0] * 3 + J.st[1];
    sigStep(J, dt, trafficN);
    if (sigDirty || was !== J.st[0] * 3 + J.st[1]) for (const k of J.heads) { // (its heads' lamps, and where their glow is)
      const [x, y, z, yaw, , p] = sigHeads[k], on = 2 - J.st[p], [s, h] = sigWhere[k], gp = sigGlow[s]?.geometry.attributes.position; // (the lamp lit: 0 red, 1 amber, 2 green)
      if (!gp) continue; // (its piece dropped)
      sigLit[s].forEach((im, n) => { im.setColorAt(h, n === on ? SIG_LAMP[n] : SIG_OFF[n]); im.instanceColor.needsUpdate = true; });
      gp.setXYZ(h, x + Math.sin(yaw) * 0.25, y + sigLamps[on], z + Math.cos(yaw) * 0.25);
      gp.needsUpdate = true;
    }
  }
  sigDirty = false;
  for (const g of sigGlow) if (g) g.visible = lit;
  if (lit) {
    sigHeads.forEach(([x, , z, yaw, J, p], k) => {
      const dx = cam.x - x, dz = cam.z - z, d = Math.hypot(dx, dz) || 1, f = THREE.MathUtils.smoothstep((Math.sin(yaw) * dx + Math.cos(yaw) * dz) / d, 0.05, 0.5), c = SIG_LAMP[2 - J.st[p]], [s, h] = sigWhere[k];
      sigGlow[s]?.geometry.attributes.color.setXYZ(h, c.r * f, c.g * f, c.b * f);
    });
    for (const g of sigGlow) if (g) g.geometry.attributes.color.needsUpdate = true;
  }
}
