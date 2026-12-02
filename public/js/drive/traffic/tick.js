// traffic/tick.js - trafficTick: the NPCs moved (IDM car-following, lanes, junctions, U-turns) - each frame in sight, every 8th out of it - drawn as models near you and boxes further out; npcNear for collisions. Uses: traffic/npcs, traffic/signals, world, car, state, config, roads, traffic/lanes, traffic/drive, render, traffic/models, physics, three.
import * as THREE from 'three';
import { CAR } from '../config.js';
import { camera, scene } from '../render.js';
import { eachNear } from '../roads/cells.js';
import { RUNS, pieceAt } from '../roads/pieces.js';
import { state } from '../state.js';
import { CAR_R, STREAMED, UNBUILT } from '../world/build.js';
import { npcNear, npcOf, move } from '../physics/collide.js';
import { rig, rigSpan } from '../car/rig.js';
import { flashing } from '../car/lights.js';
import { lampHeads } from '../world/streetlights.js';
import { trafficOf, dirOf, laneSet, vmaxOf, turnsAt, lanePos, NPC_MODELS } from './lanes.js';
import { trafficOn, npcs, setTrafficN, trafficN, setYouOn, youOn, alongOf, youComing, onto } from './npcs.js';
import { signalsTick } from './signals.js';
import { plan, nearStop, clearFor, nextX, roadEnd } from './drive.js';
import { npcM, npcE, npcParts, NPC_DETAIL, npcLamps, npcBox, NPC_LIT } from './models.js';
// out of sight - further from the camera than a box is drawn (BOX_FAR), the far plane or the fog's end, and 300 m on -
// an NPC is moved every farEvery-th frame, by the time since it last moved: all of a 2 km square's in the same frame (so
// those that meet there see each other as fresh as near ones do), the squares' frames staggered. What it claims at a
// junction (a crossing, a light's phase, its turn asked for) is stamped to hold till its next move. 1: every NPC every frame
export const BOX_FAR = 1700;
export let farEvery = 8; export const setFarEvery = v => (farEvery = v); // (tools/traffic/npc-probe.mjs)
const bySI = (a, b) => a.s - b.s || a.i - b.i; // (along it, then as spawned: as a stable sort of npcs would have them)
// an NPC on a streamed piece that isn't built (world/stream.js) is held where it is, neither moved nor drawn, till it's
// built again: its piece - its road's, or on a run's long road its place there
export const unbuiltAt = n => { const r = n.r; if (!(r.sp ??= STREAMED.has(r.piece) || !!RUNS[r.piece]?.streamed)) return false; if (!RUNS[r.piece]) return UNBUILT.has(r.piece); const p = r.P[Math.min(Math.floor(n.s), r.N)]; return UNBUILT.has(pieceAt(r.piece, p.x, p.z)); };
export function trafficTick(dt) {
  const on = trafficOn; // each road's cars, in order along it: kept from frame to frame (so nearly in order already), those gone onto another road left out
  npcs.forEach((n, i) => { n.i = i; if (n.listed !== n.r) { if (on.has(n.r)) on.get(n.r).push(n); else on.set(n.r, [n]); n.listed = n.r; } });
  for (const [r, list] of on) { let w = 0; for (const n of list) if (n.r === r) list[w++] = n; list.length = w; list.sort(bySI); list.forEach((n, p) => n.p = p); }
  setTrafficN(trafficN + 1);
  signalsTick(dt, lampHeads.visible);
  setYouOn(new Map());
  const you = rig ? rigSpan() : { x: state.x, z: state.z, heading: state.heading, half: CAR.length / 2 }; // (a rig: tractor and trailer)
  eachNear(you.x, you.z, 1, (r, i) => {
    if (i >= r.N || !trafficOf.has(r) || Math.abs(r.P[i].y - (state.y || 0)) > 2) return;
    const dd = (you.x - r.P[i].x) ** 2 + (you.z - r.P[i].z) ** 2, y = youOn.get(r);
    if (!y || dd < y.dd) youOn.set(r, { i, dd });
  });
  for (const [r, y] of youOn) {
    const p = r.P[y.i], t = dirOf(r, y.i, 1), dx = you.x - p.x, dz = you.z - p.z, c = Math.sin(you.heading) * t[0] + Math.cos(you.heading) * t[1], sn = Math.sqrt(Math.max(0, 1 - c * c));
    Object.assign(y, { s: y.i + (dx * t[0] + dz * t[1]) / 3, o: dx * r.L[y.i].x + dz * r.L[y.i].z, c, wide: sn * you.half + Math.abs(c) * CAR_R, long: Math.abs(c) * you.half + sn * CAR_R });
    if (Math.abs(y.o) > r.half + 1) youOn.delete(r);
  }
  const along = (n, m) => alongOf(n.r, n.s, m.s, n.d); // m ahead of n (- behind), m
  const free = (n, o, back, ahead) => { // a lane clear to move into: of its way's cars, and of you (from further back as you close in, and never under 1.5 s in front of you)
    const y = youOn.get(n.r);
    if (y && Math.abs(y.o - o) < 1.2 + y.wide) { const a = alongOf(n.r, n.s, y.s, n.d), ps = state.speed * y.c * n.d; if (a < ahead + y.long && a > -Math.max(back, ps * 1.5, (ps - n.v) * 3 + 10)) return false; }
    return on.get(n.r).every(m => m === n || m.d !== n.d || Math.abs(m.o - o) > 1.7 || along(n, m) < -Math.max(back, (m.v - n.v) * 3) || along(n, m) > ahead);
  };
  const farD2 = (Math.min(BOX_FAR, camera.far, scene.fog?.far ?? Infinity) + 300) ** 2;
  for (const n of npcs) {
    if ((n.off = UNBUILT.size !== 0 && unbuiltAt(n))) { n.owe = 0; n.cd = Infinity; n.detail = false; continue; } // (held: its piece isn't built)
    const far = farEvery > 1 && n.cd > farD2, span = far ? farEvery - 1 : 0; // (cd: last frame's, 0 till it's first placed)
    n.owe = (n.owe || 0) + dt;
    if (far && ((trafficN + Math.floor(n.at.x / 2000) * 7 + Math.floor(n.at.z / 2000) * 3) % farEvery + farEvery) % farEvery) continue;
    const step = n.owe;
    n.owe = 0; n.step = step;
    const r = n.r, N = r.N, i = Math.min(Math.floor(n.s), N - 1), lanes = laneSet(n.row, r, i), sd = n.d * r.keep; // (sd: its lanes' side of the centre line, 1 left)
    let gap = Infinity, lv = 0; // the next car in its lane, or yours: how far to its back (m), how fast it goes
    const list = on.get(r), Lc = list.length, see = Math.max(150, n.v * 6); // (from just behind it, the way it goes, until 150 m on - 6 s when fast)
    for (let c = -2; c < Lc; c++) {
      const m = list[r.curve.closed ? ((n.p + n.d * c) % Lc + Lc) % Lc : n.p + n.d * c];
      if (!m) { if (c > 0) break; continue; }
      if (m === n) continue;
      const ahead = along(n, m);
      if (c > 0 && ahead > see) break;
      if (m.d !== n.d || Math.abs(m.o - n.o) > 1.7) continue;
      const g = ahead - (n.len + m.len) / 2;
      if (g > -n.len && g < gap) gap = g, lv = m.v;
    }
    const fx = Math.sin(n.heading), fz = Math.cos(n.heading), rx = state.x - n.at.x, rz = state.z - n.at.z, f = rx * fx + rz * fz;
    const y = youOn.get(r); // you, ahead along its road with any part of your car across its lane (round bends too)
    if (y && Math.abs(y.o - n.o) < 1.2 + y.wide) {
      const a = alongOf(r, n.s, y.s, n.d), g = a - n.len / 2 - y.long;
      if (a > 0 && a < see && g < gap) gap = g, lv = Math.max(0, state.speed * y.c * n.d);
    }
    // where roads meet ahead: its move (onto a side road, or on from its road's end), picked on the way - slowing to turn,
    // waiting short of the other road till it's clear (a roundabout's exit it goes round again for instead); a crossing's
    // box, which it waits short of while the other road's taking it or you're there
    if (!n.next && (n.pt -= step) < 0) n.pt = 0.25, n.next = plan(n, 15 + n.v * n.v / 4); // (looked for every 1/4 s)
    const m = n.next;
    let cap = Infinity, line = Infinity; // (how fast it may go now, for the turn; m to its stop line, if it has to stop)
    if (m) {
      const dist = alongOf(r, n.s, m.k, n.d);
      if ((n.chk -= step) < 0 && nearStop(dist - m.back, n.v) && (dist > m.back - 0.5 || n.v < 0.5)) n.chk = 0.2, n.clear = clearFor(n, m); // (rolling past its line: it's going)
      if (m.vt < Infinity) cap = Math.sqrt(m.vt ** 2 + 5 * Math.max(0, dist));
      if (!n.clear && m.wait && nearStop(dist - m.back, n.v)) line = dist - m.back;
      if (m.end && !n.clear && n.v < 0.5 && n.hold > 8 && !m.q.outs) (m.q.wants ||= new Map()).set(m.j, [trafficN + span, n, n.hold]);
    }
    // a traffic light on its way in, within a comfortable stop (and 40 m): once it's left green the car stops at its
    // line - unless it was too near to stop comfortably (3 m/s²; on a red it first sees, 6) - judged once each time
    // it's not green, so one that stopped stays stopped and one that went clears the junction (a stopped car claims
    // no crossing; nor does its wait count as kept waiting). Within 40 m it asks for its phase
    let sgf = Infinity; // (m from its nose to the line it's stopping at)
    const sgs = r.sg?.[n.d];
    if (sgs) {
      const at = n.s + n.d * (n.len / 2 - 3) / 3; // (3 m short of its nose: a line it's only just over still counts)
      let lo = 0, hi = sgs.length;
      while (lo < hi) { const k = (lo + hi) >> 1; if (sgs[k].stop > at) hi = k; else lo = k + 1; } // (its next line on: sgs is in order)
      let l = (n.d > 0 ? sgs[lo] : sgs[lo - 1]) ?? (r.curve.closed ? (n.d > 0 ? sgs[0] : sgs.at(-1)) : null), f = l ? alongOf(r, n.s, l.stop, n.d) - n.len / 2 : 0;
      if (f > Math.max(60, n.v * n.v / 6 + 40)) l = null;
      if (l && f < 40) l.J.dem[l.p] = Math.max(l.J.dem[l.p], trafficN + span); // (there, or coming: its phase wanted)
      const st = l ? l.J.st[l.p] : 0;
      if (st) {
        const key = l.J.id * 1e7 + l.J.c[l.p] * 2 + l.p;
        if (n.sg !== key) n.sg = key, n.go = f < -0.5 || (n.v > 2 && f < n.v * n.v / (st === 1 ? 6 : 12));
        if (!n.go) sgf = f;
      } else if (l && l.thru && f > 0 && lv < 1 && gap < f + l.box + n.len + 3 && !(n.next && !n.next.end && Math.abs(alongOf(r, l.s, n.next.k, n.d)) < l.box))
        sgf = f; // (green, but the queue past the junction leaves it no room there: it keeps the box clear - not one turning off in it)
    }
    const xc = r.xs && nextX(n);
    if (xc) {
      const [xs, X, xk] = xc, dc = alongOf(r, n.s, xs, n.d), front = dc - X.e[xk] - n.len / 2;
      if (front > -(2 * X.e[xk] + n.len) && nearStop(front, n.v)) { // (in it or coming - not one over half a loop on, which reads as behind)
        const busy = n.xc !== X && (X.t.some((t, o) => o !== xk && t >= trafficN - 1) || X.roads.some((q, o) => o !== xk && (youComing(q, X.at[o], X.e[o]) || (X.want[o][0] >= trafficN - 1 && X.want[o][1] > n.hold))));
        if (busy || (n.xc !== X && lv < 1 && gap < front + 2 * X.e[xk] + 2)) { // (or no room past it: it keeps the box clear)
          line = Math.min(line, dc - X.e[xk]);
          if (busy && n.v < 0.5 && n.hold > 8) X.want[xk] = [trafficN + span, n.hold]; // (kept waiting: the other road lets it go next)
        } else if (sgf === Infinity && front < 2 + n.v * n.v / 8) X.t[xk] = Math.max(X.t[xk], trafficN + span), n.xc = X; // (committed to it once it can't stop easily - only then through it, not crept over its line: the other road waits)
      }
    }
    if (line < Infinity) {
      const g = line - n.len / 2 + 3; // (the line as a standing car's back: it stops with its nose there)
      if (g < gap) gap = g, lv = 0;
      if (n.v < 0.5) n.hold += step;
    }
    if (sgf < Infinity) { if (sgf + 3 < gap) gap = sgf + 3, lv = 0; n.hold = 0; } // (its nose at the line)
    if (n.v > 3) n.hold = 0; // (on its way again: no longer kept waiting)
    const v0 = Math.max(0.1, Math.min(n.v0, vmaxOf(r, n.d)[i], cap)), want = 3 + n.v * 1.4 + n.v * (n.v - lv) / 4.4;
    n.v = Math.max(0, n.v + Math.max(-9, Math.max(1.6, n.v0 / 25) * (1 - (n.v / v0) ** 4 - (gap < Infinity ? (Math.max(want, 0) / Math.max(gap, 0.5)) ** 2 : 0))) * step);
    if (n.v > cap) n.v = Math.max(cap, n.v - 3.5 * step); // (braking for the turn)
    // flashed by a faster car close behind in its lane, on a road of lanes: it moves over - to its kept side (a slower lane)
    // if it can, never into your lane - and stays there a while
    if ((n.yieldT -= step) < 0 && flashing && lanes.length > 1 && f < -4 && f > -160 && Math.abs(rx * fz - rz * fx) < 1.9 && Math.abs((state.y || 0) - n.at.y) < 2
      && Math.cos(state.heading - n.heading) > 0.9 && state.speed > Math.max(n.v + 2, 60 / 3.6)) {
      const po = (state.x - r.P[i].x) * r.L[i].x + (state.z - r.P[i].z) * r.L[i].z, k = [n.k + 1, n.k - 1].find(k => k >= 0 && k < lanes.length && Math.abs(sd * lanes[k] - po) > 2.2 && free(n, sd * lanes[k], 15, 30));
      if (k !== undefined) n.k = k, n.look = n.yieldT = 8;
    }
    // out into the faster lane past a slower car, back in once clear - each move once it's in its lane (not swerving
    // back halfway), back in only where the lane's clear past where it would pull out again; none with a move ahead
    if (lanes.length > 1 && !n.next && (n.look -= step) < 0 && Math.abs(n.o - sd * lanes[Math.min(n.k, lanes.length - 1)]) < 0.2) {
      n.look = 1;
      const pass = Math.max(45, n.v * 3);
      if (gap < pass && lv < n.v0 - 3 && n.k > 0 && free(n, sd * lanes[n.k - 1], 15, 35)) n.k--;
      else if (n.k < Math.min(n.k0, lanes.length - 1) && gap > 60 && free(n, sd * lanes[n.k + 1], 25, pass + 20)) n.k++;
    }
    const o0 = n.o, side = Math.min(1.5, 0.1 + n.v * 0.12) * step; // (sideways no faster than it steers at its speed)
    n.o += THREE.MathUtils.clamp(sd * lanes[Math.min(n.k, lanes.length - 1)] - n.o, -side, side);
    const s0 = n.s;
    n.s += n.d * n.v * step / 3;
    if (r.curve.closed) n.s = (n.s + N) % N;
    else if (n.s > N - 0.5 || n.s < 0.5) roadEnd(n, step);
    const tn = n.r === r && n.next && !n.next.end ? n.next : null;
    if (tn && alongOf(r, s0, tn.k, n.d) > 0 && alongOf(r, n.s, tn.k, n.d) <= 0) { // at its side road: onto it once clear (a slip, the last way off before a dead end: anyway)
      const legal = turnsAt(r, tn.k, n.d, ...lanePos(r, tn.k, n.o)).some(([q]) => q === tn.q);
      if (legal && (n.clear || (tn.forced && !tn.wait))) onto(n, tn.q, tn.j, tn.w);
      else if (legal && tn.forced) n.s = tn.k - 0.01 * n.d, n.v = 0; // (waiting at its mouth)
      else n.next = null, n.tk = -1; // (carrying on - on a roundabout, round again)
    }
    // where it is: between its samples, its lane out from the centre line, turned along the road's tangent there; drawn
    // easing over from where it was after a jump in that (onto another road, round at a dead end), sliding where knocked
    const q = n.r, j = Math.min(Math.floor(n.s), q.N - 1), t = n.s - j, a = q.P[j], b = q.P[j + 1], L = q.L[j];
    const tan = k => { const p0 = q.P[Math.max(k - 1, 0)], p1 = q.P[Math.min(k + 1, q.N)]; return Math.atan2(p1.x - p0.x, p1.z - p0.z); };
    let h0 = tan(j), dh = tan(j + 1) - h0;
    if (dh > Math.PI) dh -= 2 * Math.PI; else if (dh < -Math.PI) dh += 2 * Math.PI;
    n.yaw += ((n.jump ? 0 : n.d * Math.atan2((n.o - o0) / Math.max(step, 1e-3), Math.max(n.v, 1))) - n.yaw) * Math.min(1, 6 * step); // (turned into a lane change)
    const x = a.x + (b.x - a.x) * t + L.x * n.o, z = a.z + (b.z - a.z) * t + L.z * n.o, h = h0 + dh * t + (n.d < 0 ? Math.PI : 0) + n.yaw;
    if (n.jump && n.cd) { // (held where it was, running on - once it's been anywhere: cd is set from its first tick on)
      n.bx = n.at.x + Math.sin(n.heading) * n.v * step - x; n.bz = n.at.z + Math.cos(n.heading) * n.v * step - z;
      n.bh = Math.atan2(Math.sin(n.heading - h), Math.cos(n.heading - h));
      n.ease = 3;
    }
    n.jump = false;
    if (n.kvx || n.kvz || n.kw) {
      n.bx += n.kvx * step; n.bz += n.kvz * step; n.bh += n.kw * step;
      const sp = Math.hypot(n.kvx, n.kvz), slow = sp > 7 * step ? 1 - 7 * step / sp : 0;
      n.kvx *= slow; n.kvz *= slow; n.kw = Math.abs(n.kw) < 0.1 ? 0 : n.kw * Math.exp(-3 * step);
    } else if (n.bx || n.bz || n.bh) {
      const e = Math.abs(n.bx) + Math.abs(n.bz) + Math.abs(n.bh) < 0.02 ? 0 : Math.exp(-n.ease * step);
      n.bx *= e; n.bz *= e; n.bh *= e;
    }
    if (Math.abs(n.bh) > 0.15) n.v = Math.max(0, n.v - 6 * Math.min(1, Math.abs(n.bh)) * step); // (turned off its way: scrubbing speed)
    n.at.set(x + n.bx, a.y + (b.y - a.y) * t, z + n.bz);
    n.heading = h + n.bh;
    n.pitch = -Math.atan2((b.y - a.y) * n.d, 3);
  }
  // drawn: the nearest of each model as itself, the rest as boxes out to the fog; in your way: those round your car
  const cam = camera.position, near = [], used = NPC_MODELS.map(() => 0), place = n => npcM.makeRotationFromEuler(npcE.set(n.pitch, n.heading, 0)).setPosition(n.at);
  npcNear.length = npcOf.length = 0;
  for (const n of npcs) {
    if (n.off) continue; // (held, not drawn)
    n.cd = (n.at.x - cam.x) ** 2 + (n.at.z - cam.z) ** 2;
    n.detail = false;
    if (n.cd < 120 ** 2 && npcParts[n.model]) near.push(n);
    if (Math.abs(n.at.x - state.x) < 30 && Math.abs(n.at.z - state.z) < 30) {
      const h = n.len / 2 - 0.9, sx = Math.sin(n.heading) * h, sz = Math.cos(n.heading) * h;
      npcNear.push(n.at.x - sx, n.at.z - sz, n.at.x + sx, n.at.z + sz, 0.9, n.at.y, n.at.y + 1.4);
      npcOf.push(n);
    }
  }
  near.sort((a, b) => a.cd - b.cd);
  for (const n of near) if (used[n.model] < NPC_DETAIL) {
    const c = used[n.model]++;
    n.detail = true;
    place(n);
    for (const im of npcParts[n.model]) { im.setMatrixAt(c, npcM); if (im.instanceColor) im.setColorAt(c, n.paint); }
  }
  npcParts.forEach((parts, m) => parts?.forEach(im => {
    Object.assign(im, { count: used[m], visible: used[m] > 0 });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }));
  let boxes = 0, lamps = 0;
  const lp = npcLamps.geometry.attributes.position, lc = npcLamps.geometry.attributes.color, lit = lampHeads.visible;
  for (const n of npcs) {
    if (!n.detail && n.cd < BOX_FAR ** 2) { place(n); npcBox.setMatrixAt(boxes, npcM); npcBox.setColorAt(boxes++, n.paint); }
    if (lit && n.cd < 900 ** 2 && lamps < NPC_LIT * 4) for (const [x, y, z, c] of [[0.7, 0.68, 0.5, 1], [-0.7, 0.68, 0.5, 1], [0.68, 0.8, -0.5, 0], [-0.68, 0.8, -0.5, 0]]) {
      const zz = z * n.len - Math.sign(z) * 0.1, cs = Math.cos(n.heading), sn = Math.sin(n.heading);
      lp.setXYZ(lamps, n.at.x + x * cs + zz * sn, n.at.y + y, n.at.z - x * sn + zz * cs);
      lc.setXYZ(lamps++, ...(c ? [1, 0.93, 0.8] : [0.9, 0.05, 0.02]));
    }
  }
  npcBox.count = boxes;
  npcBox.instanceMatrix.needsUpdate = npcBox.instanceColor.needsUpdate = true;
  npcLamps.visible = lit;
  npcLamps.geometry.setDrawRange(0, lamps);
  lp.needsUpdate = lc.needsUpdate = true;
}
// self-check: into the back of a slower car at 30 m/s, a little off its middle, your car carries on (over 40% of its
// speed) and the other is knocked on, turning
{
  const n = { v: 10, heading: 0, at: new THREE.Vector3(2008.1, 0, 20), kvx: 0, kvz: 0, kw: 0 }, c = { x: 2008.6, z: 14, y: 0, heading: 0, speed: 30, steer: 0 };
  npcNear.push(n.at.x, n.at.z - 1.3, n.at.x, n.at.z + 1.3, 0.9, 0, 1.4); npcOf.push(n);
  for (let i = 0; i < 20; i++) move(c, 0, 1 / 60);
  npcNear.length = npcOf.length = 0;
  console.assert(c.speed > 12 && n.v > 15 && n.kw !== 0, 'a car hit from behind should be knocked on and turned, yours carry on', c.speed, n.v, n.kw);
}
