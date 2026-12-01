// traffic/npcs.js - the traffic spawned on every road in TRAFFIC (npcs), and what each car knows of the others (carsNear, roomAt, youAt). Uses: traffic/lanes, state, three.
import * as THREE from 'three';
import { state } from '../state.js';
import { TRAFFIC, vmaxOf, laneSet, NPC_MODELS, paceOf, NPC_PAINT, deadAhead, headOn, trafficOf, nearLane, lanePos } from './lanes.js';
export const npcs = [];
for (const row of TRAFFIC) for (const r of row[0]) for (const d of row[2] ? [1, -1] : [r.oneWay]) {
  vmaxOf(r, d);
  const n = Math.round(r.N * 3 / 1000 * row[4]);
  for (let c = 0; c < n; c++) {
    const at = Math.min(r.N - 1, (c + Math.random() * 0.6) * r.N / n), lanes = laneSet(row, r, Math.floor(at)), k = Math.floor(Math.random() * lanes.length);
    const p = r.P[Math.floor(at)], model = Math.floor(Math.random() * NPC_MODELS.length), pace = Math.random() ** 2;
    if (Math.hypot(p.x - state.x, p.z - state.z) < 40) continue; // (not on top of the car)
    const npc = { r, row, s: at, d, k, k0: k, o: r.keep * d * lanes[k], pace, v0: paceOf(row, k, pace), v: row[3] / 3.6 * 0.7, model, len: NPC_MODELS[model][1],
      paint: new THREE.Color(NPC_PAINT[Math.floor(Math.random() * NPC_PAINT.length)]), at: new THREE.Vector3(), heading: 0, pitch: 0, look: Math.random(), cd: 0, detail: false,
      bx: 0, bz: 0, bh: 0, kvx: 0, kvz: 0, kw: 0, ease: 3, jump: false, hold: 0, next: null, yieldT: 0, tk: -1, xc: null, exit: undefined, clear: false, chk: 0, pt: Math.random() / 4, yaw: 0, sg: -1, go: false }; // (drawn off its place by b*, knocked by kv*/kw; sg/go: the light it judged, whether it goes)
    if (row[2] && deadAhead(npc)) Object.assign(npc, { d: -d, o: -npc.o }); // (on a closed lane: the other way)
    if (!headOn(npc)) npcs.push(npc);
  }
}
export function onto(n, q, at, d) { // carrying on along road q from sample at, way d, in its lane nearest the car's (drawn easing over)
  const row = trafficOf.get(q), lanes = laneSet(row, q, Math.floor(at)), [, k] = nearLane(q, Math.round(at), d, ...lanePos(n.r, Math.min(Math.max(Math.round(n.s), 0), n.r.N), n.o)); // (n.s can be past its road's end: one moved by a long step - out of sight, on a slow frame)
  Object.assign(n, { r: q, row, s: Math.min(Math.max(at, 0.5), q.N - 0.5), d, k, k0: k, jump: true, hold: 0, next: null, tk: -1, xc: null, clear: false, exit: q.outs && pickExit(q, at) });
  n.v0 = paceOf(row, k, n.pace);
  n.o = q.keep * d * lanes[k];
}
// each road's cars, in order along it; the roads under your car, where you are on each - sample s, o m out - how you lie
// across it (c: your heading's cosine to its way, wide/long: your car's half size across/along it); trafficTick's frames
export let trafficOn = new Map(), youOn = new Map(), trafficN = 0; export const setTrafficOn = v => (trafficOn = v), setYouOn = v => (youOn = v), setTrafficN = v => (trafficN = v);
export const alongOf = (r, s0, s1, d) => { let a = (s1 - s0) * d; if (r.curve.closed) { a = ((a % r.N) + r.N) % r.N; if (a > r.N / 2) a -= r.N; } return a * 3; }; // m from sample s0 on to s1 going d (- behind; round a loop the short way)
// you in road q's lane o m out, closer than 12 m ahead of sample s (way d), or coming up on it within secs
export const youAt = (q, s, d, o, secs) => {
  const y = youOn.get(q);
  if (!y || Math.abs(y.o - o) > 1.4 + y.wide) return false;
  const a = alongOf(q, s, y.s, d);
  return a < 12 + y.long && a > -(10 + Math.max(0, state.speed * y.c * d) * secs);
};
// you on road q in a box round sample s (e m along it either side), or coming into it within secs, either way along it
export const youComing = (q, s, e, secs = 3) => {
  const y = youOn.get(q);
  if (!y) return false;
  const v = state.speed * y.c, a = alongOf(q, y.s, s, v < 0 ? -1 : 1);
  return a > -e - y.long && a < e + y.long + Math.abs(v) * secs;
};
export const carsNear = (q, s, span, fn) => { // fn on each of road q's cars within span samples of s (its list is in order), till it says so
  const on = trafficOn.get(q) || [], L = on.length;
  let lo = 0, hi = L;
  while (lo < hi) { const m = (lo + hi) >> 1; if (on[m].s < s - span) lo = m + 1; else hi = m; }
  for (let c = 0; c < L; c++) {
    const m = on[q.curve.closed ? (lo + c) % L : lo + c];
    if (!m || Math.abs(alongOf(q, s, m.s, 1)) > span * 3) { if (!q.curve.closed || c > 0) break; continue; }
    if (fn(m)) return true;
  }
  if (q.curve.closed) for (let c = 1; c < L; c++) { const m = on[(lo - c + L) % L]; if (Math.abs(alongOf(q, s, m.s, 1)) > span * 3) break; if (fn(m)) return true; } // (round the loop's start)
  return false;
};
// room to come onto road q at sample s, way d, o m out at v m/s: none of that way's cars within 2 m across, from 12 m
// ahead (one moving off, 6 m - more if it's slower: it follows it) back to as far as one closes in secs (a standing one,
// just off the spot; tight: none on it - never onto a roundabout, nor onto one near full: a full ring can't move), and
// you not there or coming within 3 s
export const roomAt = (q, s, d, o, tight, secs = 1.5, v = 0) => {
  if (q.outs && (trafficOn.get(q) || []).length * 12 > q.N * 3) return false;
  tight &&= !q.outs;
  return !carsNear(q, s, 60, m => { const a = alongOf(q, s, m.s, d); return m.d === d && Math.abs(m.o - o) < 2 && (tight ? Math.abs(a) < 6 : a < (m.v < 0.5 ? 12 : Math.min(12, 6 + Math.max(0, v - m.v) * 1.5)) && a > (m.v < 0.5 ? -6 : -(8 + m.v * secs))); }) && !youAt(q, s, d, o, Math.max(secs, 3));
};
export const pickExit = (q, at) => { const o = q.outs.filter(k => Math.abs(k - at) > 2), c = o.length ? o : q.outs; return c[Math.floor(Math.random() * c.length)]; }; // (not back where it came on)
