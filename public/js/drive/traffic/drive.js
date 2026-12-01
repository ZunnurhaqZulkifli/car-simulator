// traffic/drive.js - how an NPC picks its way: moveTo, plan, who waited longer, clear to go, the road's end. Uses: traffic/lanes, roads, traffic/npcs.
import { TR } from '../world/country.js';
import { dirOf, laneSet, trafficOf, nearLane, lanePos, maxLane, waysOf, exitsNear, turnsAt, deadAhead } from './lanes.js';
import { alongOf, pickExit, trafficN, roomAt, youComing, carsNear, youAt, onto } from './npcs.js';
// the move off car n's road at its sample k (its end, or a side road there) onto road q at sample j, way w: o, its lane
// there; vt, how fast it can turn (none for a merge or a slip peeling off; off a bigger road, at the smaller one's pace -
// nor does it give way to that one's other way: it's the main flow); er/eq, the junction's box along its road and
// along q; back, where it waits short of the other road (on a turn; wait: in its lane, on a road of one lane each way -
// on a roundabout it goes round again, on a road of lanes it carries on); cross, whether it cuts across a way of traffic
export const moveTo = (n, q, j, w, k, end, forced) => {
  const r = n.r, a = dirOf(r, end ? (k ? r.N - 1 : 0) : k, n.d), b = dirOf(q, end ? j : (j ? q.N - 1 : 0), w), c = a[0] * b[0] + a[1] * b[1], L = r.L[Math.min(k, r.N - 1)];
  const lane = laneSet(trafficOf.get(q), q, Math.min(j, q.N - 1))[nearLane(q, Math.min(j, q.N - 1), w, ...lanePos(r, k, n.o))[1]];
  const major = end && laneSet(n.row, r, Math.min(k, r.N - 1)).length > laneSet(trafficOf.get(q), q, Math.min(j, q.N - 1)).length; // (a bigger road ending on a smaller one)
  const vt = c > 0.85 ? Infinity : Math.max(5 + 9 * Math.max(0, c), major ? trafficOf.get(q)[3] / 3.6 : 0), er = maxLane(q, j) + 2.5, Q = q.P[Math.min(j, q.N)], Lq = q.L[Math.min(j, q.N)];
  const off = end ? Math.abs((r.P[k].x - Q.x) * Lq.x + (r.P[k].z - Q.z) * Lq.z) : 0; // (how far short of q's centre line its road ends)
  n.chk = 0;
  return { q, j, w, k, end, forced, o: q.keep * w * lane, vt, er, eq: maxLane(r, k) + 2.5, back: vt < Infinity ? Math.max(0, er + 0.5 - off) : 0, wait: end || (vt < Infinity && !r.outs && laneSet(n.row, r, Math.min(k, r.N - 1)).length === 1 && (forced || q !== TR)), // (into the track road off K1's one fast lane: no gap by then, it carries on - stopping there backed K1 up)
    cross: vt < Infinity && waysOf(end ? q : r).length > 1 && (end ? Math.sign(Lq.x * a[0] + Lq.z * a[1]) === q.keep * w && !major
      : Math.sign(L.x * b[0] + L.z * b[1]) !== Math.sign(n.o)) }; // (pulling out over q's near lanes - the other way's - off a road no bigger, or turning off over r's oncoming ones)
};
export const endMove = (n, end) => { const ways = exitsNear(n.r, end, n.d, n.o); return ways.length ? moveTo(n, ...ways[Math.floor(Math.random() * ways.length)], end, true, true) : null; };
// the next move where roads meet within look m: the next side road (each once: maybe; at the last before a dead end,
// surely; on a roundabout, at the exit picked coming on), else its road's end
export function plan(n, look) {
  const r = n.r, d = n.d, bk = r.bk;
  if (bk.length) {
    let lo = 0, hi = bk.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (bk[m] > n.s) hi = m; else lo = m + 1; } // (the first past it)
    const k = bk[r.curve.closed ? (lo - (d < 0) + bk.length) % bk.length : lo - (d < 0)], dist = k === undefined ? Infinity : alongOf(r, n.s, k, d);
    if (k !== n.tk && dist > 0 && dist < look) {
      n.tk = k;
      const turns = turnsAt(r, k, d, ...lanePos(r, k, n.o)), forced = !r.outs && turns.length > 0 && deadAhead(n, k);
      if (turns.length && (r.outs ? k === (n.exit ??= pickExit(r, -9)) : forced || Math.random() < 0.35)) return moveTo(n, ...turns[Math.floor(Math.random() * turns.length)], k, false, forced);
    }
  }
  const end = d > 0 ? r.N : 0;
  return !r.curve.closed && (end - n.s) * d * 3 < look ? endMove(n, end) : null;
}
// its move m clear to take: nobody kept waiting there longer, room in its lane there, nobody coming in the way it'd cut
// across (one standing - waiting to turn too - lets it go), you out of the box and not coming into it (after 4 s
// waiting, it takes a tighter gap - never a tighter one round you). Kept waiting 8 s at its road's end, it asks (q.wants:
// by sample, [frame, car, how long]): the other cars coming onto that road there let it go first - not on a roundabout,
// where the ring goes first. (Only those not on it yet: one on it, waiting, could be what it's waiting for; nor the
// traffic going by - stopping that backs up to the next junction, and on)
export const waitedLonger = (q, j, n) => { // a car kept waiting longer than n, asking to come onto (or across) road q round sample j
  if (q.wants) for (const [i, [t, who, h]] of q.wants) {
    if (t < trafficN - 1) q.wants.delete(i);
    else if (who !== n && h > n.hold && Math.abs(alongOf(q, i, j, 1)) < 12) return true;
  }
  return false;
};
export const clearFor = (n, m) => {
  const tight = n.hold > 4, r = n.r;
  if (m.end && waitedLonger(m.q, m.j, n)) return false;
  if (!roomAt(m.q, m.j, m.w, m.o, tight, 1.5, n.v) || youComing(m.q, m.j, m.eq) || (!m.end && youComing(r, m.k, m.er, 0))) return false;
  if (!m.cross) return true;
  return m.end ? laneSet(trafficOf.get(m.q), m.q, Math.min(m.j, m.q.N - 1)).every(l => roomAt(m.q, m.j, -m.w, m.q.keep * -m.w * l, tight, 2.5))
    : !carsNear(r, m.k, 60, x => { const a = alongOf(r, m.k, x.s, -n.d); return x.d === -n.d && x.v > 0.5 && a < m.er && a > -(8 + x.v * 4); })
      && !laneSet(n.row, r, m.k).some(l => youAt(r, m.k, -n.d, r.keep * -n.d * l, 4));
};
export const nearStop = (d, v) => d < 10 + v * v / 6; // (a junction judged once it's within a comfortable stop of it, not from afar)
export const nextX = n => { // the next crossing on car n's road it isn't through yet: [sample, crossing, which of its roads]
  const xs = n.r.xs, L = xs.length;
  let lo = 0, hi = L;
  while (lo < hi) { const m = (lo + hi) >> 1; if (xs[m][0] > n.s) hi = m; else lo = m + 1; }
  const at = x => xs[n.r.curve.closed ? (x + L) % L : x], back = at(n.d > 0 ? lo - 1 : lo);
  return back && alongOf(n.r, n.s, back[0], n.d) > -(back[1].e[back[2]] + n.len / 2) ? back : at(n.d > 0 ? lo : lo - 1);
};
export function roadEnd(n, dt) { // at an open road's end: onto the road it picked on the way there once clear (after 4 s, a tighter gap), or round if none
  const r = n.r, end = n.s > r.N / 2 ? r.N : 0, m = n.next?.end && n.next.k === end ? n.next : (n.next = endMove(n, end));
  if (m) {
    if (!n.clear && !(n.clear = clearFor(n, m))) { n.s = end ? r.N - 0.5 : 0.5; n.v = 0; return; } // (waiting its turn)
    return onto(n, m.q, m.j, m.w);
  }
  Object.assign(n, { d: -n.d, o: -n.o, v: Math.min(n.v, 3), jump: true, xc: null }); // a dead end: round, into the lane back
  n.s = Math.min(Math.max(n.s, 0.5), r.N - 0.5);
}
