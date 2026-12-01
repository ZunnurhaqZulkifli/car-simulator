// node behave-probe.mjs <served drive.html|live> [seconds per run, 100] - NPC behaviour metrics, trafficTick stepped headless at
// 60 Hz (animation loop stopped; saves, sendBeacon and the pad relay stubbed; ?test_drive=1). SCEN=free,junction,highway (all):
//   free: you far away. Roundabout stalls (NPCs still > 10 s within 40 m of a small ring; its cars every 20 s), ring
//     entries/exits, NPCs still > 30 s anywhere (by road; stuckHeads: what the head of each one's queue waits for, where),
//     still > 60 s each minute (bounded queues or growing), still > 120 s at the end (locked), mean km/h of all NPCs,
//     highway weaving on multi-lane roads per 100 km: lateral reversals, swerves (a reversal under 3 s after the last),
//     lane changes, aborts (a new lane picked before reaching the last)
//   junction: you parked at the conflict point (then creeping across it at 1.2 m/s) of every small ring's entries, the
//     city ring's T-junctions and street crossings: NPCs touching you (hit), moving within 0.75 m of your body (close),
//     turning or pulling out within 12 m of you (turns)
//   highway: you at 110 km/h in A's middle lane: lane changes and merges into your lane under 1 s headway ahead of you
//     (cutAhead) or under 3 s to close behind you (cutBehind), hits, and samples of NPCs tailgating you under 0.5 s
//   signals (traffic lights, SIGNALS; not in the default - run it alone, SCEN=signals, on a fresh page: after the others
//     Westhaven has filled up, its traffic drifting in off the west road): a free run counting each NPC's nose crossing
//     its stop line (1.5 m over it) - on green; on amber or red when committed (when it first saw it not green, at the
//     change or later - late - too near to stop at 3 m/s² on amber, 6 on red, +1 m); or a run (amberRun, redRun) - each
//     junction's greens ended (fewest, most) and green crossings by phase (deadPhases: a phase nobody crossed on green); then you parked in the
//     box (on a road through it, at the junction) of the busiest ones and Westhaven's east entry for 70 s: hits (when,
//     their road, km/h; from 1 s on, as junction), close, and how many NPCs crossed on green meanwhile
//   shots (not in the default): OUT=<dir> - at the signalled junctions nearest SITES="x,z;x,z" (default: a spread), after
//     25 s of traffic with you parked short of one leg's line: chase, in-car and top-down views (HOUR=23 for night)
// JDEBUG=1: each junction spot's hits listed (s after you got there, its road, km/h)
// SEED=<n> seeds Math.random (default 1) so runs compare; EVAL=<js expression> runs after (COMMON's names in scope, __ev for
// the rest); PROFILE=1: self time by function over the free run; HOUR: the page's hour (13)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import { createRequire } from 'node:module';
import { staging } from '../modular/stage.mjs';
const WebSocket = createRequire('/Users/zunnur/Development/projects/sim-app/')('ws');
const [served, secs = '100'] = process.argv.slice(2), SCEN = (process.env.SCEN || 'free,junction,highway').split(',');
const port = 9300 + Math.floor(Math.random() * 500), dir = fs.mkdtempSync(os.tmpdir() + '/behave-probe-');
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--use-angle=metal', '--enable-gpu',
  '--window-size=1200,800', '--mute-audio', '--no-first-run', '--disable-features=LocalNetworkAccessChecks', 'about:blank'], { stdio: 'ignore' });
process.on('exit', () => { chrome.kill(); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let targets;
for (let i = 0; i < 50; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break; } catch { await sleep(200); } }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.on('open', r));
let id = 0; const pending = new Map(), problems = [];
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const stage = staging({ page: served === 'live' ? null : served }); // (window.__ev, every module's names live, is built in: js/drive/debug.js)
ws.on('message', async raw => {
  const m = JSON.parse(raw);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result ?? m.error); pending.delete(m.id); return; }
  if (m.method === 'Runtime.consoleAPICalled' && /error|assert|warn/.test(m.params.type)) problems.push(m.params.type + ' ' + m.params.args.map(a => a.value ?? a.description).join(' '));
  if (m.method === 'Runtime.exceptionThrown') problems.push('EXC ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text));
  if (m.method === 'Fetch.requestPaused' && stage.owns(m.params.request.url)) { // drive.html and its modules (js/drive/**): staged or live
    let live;
    if (served === 'live') { const b = await send('Fetch.getResponseBody', { requestId: m.params.requestId }); live = b.base64Encoded ? Buffer.from(b.body, 'base64').toString() : b.body; }
    const body = await stage.body(m.params.request.url, live);
    return send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: stage.type(m.params.request.url) }], body: Buffer.from(body).toString('base64') });
  }
});
await send('Runtime.enable');
await send('Page.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  { let s = ${+(process.env.SEED ?? 1)} >>> 0; Math.random = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  const f = window.fetch; window.fetch = (u, o) => (o && o.method && o.method !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, o);
  navigator.sendBeacon = () => true;
  const W = window.WebSocket; window.WebSocket = function (u, p) { if (String(u).includes(':8765')) return { readyState: 3, send() {}, close() {}, addEventListener() {} }; return new W(u, p); };
` });
await send('Fetch.enable', { patterns: [{ urlPattern: '*drive.html*', requestStage: 'Response' }, { urlPattern: '*/js/drive/*', requestStage: 'Response' }, { urlPattern: '*/drive/modules.js*', requestStage: 'Response' }] });
await send('Page.navigate', { url: `http://sim-app.test/drive.html?car=m5&test_drive=1&hour=${+(process.env.HOUR ?? 13)}&sky=clear` });
for (let k = 0; k < 300; k++) { await sleep(100); const r = await send('Runtime.evaluate', { expression: '!!window.__ev', returnByValue: true }); if (r.result?.value) break; }
await sleep(4000);
const js = async expr => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result?.value ?? r.exceptionDetails?.exception?.description; };
const COMMON = `
  const E = __ev, npcs = E('npcs'), state = E('state'), tick = E('trafficTick'), trafficOf = E('trafficOf'), laneSet = E('laneSet'), dirOf = E('dirOf');
  const CAR = E('CAR'), STREETS = E('STREETS'), dt = 1 / 60, steps = ${+secs} * 60;
  E('renderer').setAnimationLoop(null);
  const names = new Map();
  for (const k of ['A', 'W', 'ON', 'K1', 'K2', 'K3', 'NR', 'T', 'XK', 'XW', 'KS', 'WS', 'NW', 'RB', 'RING', 'AV', 'BR', 'BV']) names.set(E(k), k);
  for (const r of E('KARAK_ROADS')) names.set(r, r.name);
  const KS_ = E('KUANTAN_STREETS');
  const nm = r => names.get(r) || (KS_.includes(r) ? 'kuantan' : STREETS.includes(r) ? 'street' : 'road' + E('ROADS').indexOf(r));
  const rings = [...trafficOf.keys()].filter(r => r.curve.closed && r.N < 200).map(r => {
    const x = r.P.slice(0, r.N).reduce((a, p) => a + p.x, 0) / r.N, z = r.P.slice(0, r.N).reduce((a, p) => a + p.z, 0) / r.N; // (P[N] is P[0] again)
    return { r, x, z, y: r.P[0].y, rad: Math.hypot(r.P[0].x - x, r.P[0].z - z), name: nm(r) };
  });
  const seg = (ax, az, bx, bz, cx, cz, dx, dz) => { // distance between segments ab and cd (2D)
    const pt = (px, pz, x0, z0, x1, z1) => { const vx = x1 - x0, vz = z1 - z0, l = vx * vx + vz * vz || 1, t = Math.max(0, Math.min(1, ((px - x0) * vx + (pz - z0) * vz) / l)); return Math.hypot(px - x0 - vx * t, pz - z0 - vz * t); };
    return Math.min(pt(ax, az, cx, cz, dx, dz), pt(bx, bz, cx, cz, dx, dz), pt(cx, cz, ax, az, bx, bz), pt(dx, dz, ax, az, bx, bz));
  };
  const youGap = n => { // your car's body to npc n's (capsules: yours r 0.95, its r 0.9), m
    const h = CAR.length / 2 - 0.95, sx = Math.sin(state.heading) * h, sz = Math.cos(state.heading) * h, k = n.len / 2 - 0.9, nx = Math.sin(n.heading) * k, nz = Math.cos(n.heading) * k;
    return seg(state.x - sx, state.z - sz, state.x + sx, state.z + sz, n.at.x - nx, n.at.z - nz, n.at.x + nx, n.at.z + nz) - 1.85;
  };
  const along = (r, s0, s1, d) => { let a = (s1 - s0) * d; if (r.curve.closed) { a = ((a % r.N) + r.N) % r.N; if (a > r.N / 2) a -= r.N; } return a * 3; };
  const roadAt = (r, s, o) => { const i = Math.min(Math.floor(s), r.N - 1), t = s - i, a = r.P[i], b = r.P[i + 1], L = r.L[i]; return [a.x + (b.x - a.x) * t + L.x * o, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t + L.z * o, Math.atan2(b.x - a.x, b.z - a.z)]; };
`;
const out = {};
if (process.env.PROFILE) { await send('Profiler.enable'); await send('Profiler.setSamplingInterval', { interval: 200 }); await send('Profiler.start'); }
if (SCEN.includes('free')) out.free = await js(`(() => { ${COMMON}
  state.x = 1e6; state.z = 1e6; state.speed = 0;
  const N = npcs.length, still = new Float32Array(N), prevO = npcs.map(n => n.o), prevK = npcs.map(n => n.k), prevR = npcs.map(n => n.r), lastDir = new Int8Array(N), dirT = new Float32Array(N);
  const stalled = new Map(), stuck = new Map(), heads = {}, stuckT = [], ringStill = {}, ring = { entries: 0, exits: 0 }, pop = Object.fromEntries(rings.map(g => [g.name, []]));
  let km = 0, rev = 0, swerve = 0, lc = 0, abort = 0, t = 0, tickMs = 0, vSum = 0;
  for (let s = 0; s < steps; s++) {
    const t0 = performance.now(); tick(dt); tickMs += performance.now() - t0; t += dt;
    if (s % 1200 === 0) for (const g of rings) pop[g.name].push(npcs.filter(n => n.r === g.r).length); // (each ring's cars, every 20 s)
    if (s % 3600 === 3599) stuckT.push([...still].filter(x => x > 60).length); // (cars still over 60 s, every minute: bounded queues or growing)
    npcs.forEach((n, i) => {
      const g = rings.find(g => (n.at.x - g.x) ** 2 + (n.at.z - g.z) ** 2 < (g.rad + 40) ** 2 && Math.abs(n.at.y - g.y) < 6);
      still[i] = n.v < 0.5 ? still[i] + dt : 0;
      vSum += n.v;
      if (g && n.v < 0.5) ringStill[g.name] = (ringStill[g.name] || 0) + dt;
      if (g && still[i] > 10 && !stalled.has(n)) stalled.set(n, [g.name, nm(n.r), Math.round(n.at.x), Math.round(n.at.z)]);
      if (still[i] > 30 && !stuck.has(n)) {
        stuck.set(n, nm(n.r));
        let h = n; // (the head of its queue: the car ahead in its lane, standing too, on and on)
        for (let k = 0; k < 40; k++) { const on = E('trafficOn').get(h.r) || [], nx = on.find(m => m !== h && m.d === h.d && Math.abs(m.o - h.o) < 1.7 && along(h.r, h.s, m.s, h.d) > 0 && along(h.r, h.s, m.s, h.d) < 12 && m.v < 1); if (!nx) break; h = nx; }
        const why = h.next && !h.clear ? (h.next.end ? 'end' : 'turn') + (h.next.cross ? '-cross' : '') : h.r.xs ? 'crossing?' : 'other';
        const key = why + ' ' + nm(h.r) + '@' + Math.round(h.at.x / 50) * 50 + ',' + Math.round(h.at.z / 50) * 50;
        heads[key] = (heads[key] || 0) + 1;
      }
      if (n.r !== prevR[i]) { if (rings.some(g => g.r === n.r)) ring.entries++; if (rings.some(g => g.r === prevR[i])) ring.exits++; lastDir[i] = 0; }
      else if (laneSet(n.row, n.r, Math.min(Math.floor(n.s), n.r.N - 1)).length > 1) {
        const lanes = laneSet(n.row, n.r, Math.min(Math.floor(n.s), n.r.N - 1)), d = n.o - prevO[i], dir = Math.abs(d) > 1e-4 ? Math.sign(d) : 0;
        km += n.v * dt / 1000;
        if (dir && lastDir[i] && dir !== lastDir[i]) { rev++; if (t - dirT[i] < 3) swerve++; }
        if (dir && dir !== lastDir[i]) dirT[i] = t;
        if (dir) lastDir[i] = dir;
        if (n.k !== prevK[i]) { lc++; if (Math.abs(n.o - n.d * (n.r.keep ?? 1) * lanes[Math.min(prevK[i], lanes.length - 1)]) > 0.3) abort++; }
      }
      prevO[i] = n.o; prevK[i] = n.k; prevR[i] = n.r;
    });
  }
  const byRing = {}, byRoad = {};
  for (const [, [g]] of stalled) byRing[g] = (byRing[g] || 0) + 1;
  for (const [, r] of stuck) byRoad[r] = (byRoad[r] || 0) + 1;
  const per = x => +(x / km * 100).toFixed(1);
  return { msPerTick: +(tickMs / steps).toFixed(3), rings: rings.map(g => g.name + ' r' + g.rad.toFixed(0)), ringStalls10s: stalled.size, byRing, ringPopEvery20s: pop, ringStillSec: Object.fromEntries(Object.entries(ringStill).map(([k, v]) => [k, Math.round(v)])),
    ...ring, meanKmh: +(vSum / steps / N * 3.6).toFixed(1), stillAtEnd120s: [...still].filter(x => x > 120).length, still60sEveryMin: stuckT, stuck30s: stuck.size, stuckByRoad: byRoad, stuckHeads: Object.fromEntries(Object.entries(heads).sort((a, b) => b[1] - a[1]).slice(0, 12)), stallEg: [...stalled.values()].slice(0, 6),
    weave: { km: Math.round(km), reversalsPer100km: per(rev), swervesPer100km: per(swerve), laneChangesPer100km: per(lc), abortsPer100km: per(abort) } };
})()`);
if (process.env.PROFILE) {
  const { profile } = await send('Profiler.stop'), self = {}, dts = profile.timeDeltas, byId = new Map(profile.nodes.map(n => [n.id, n]));
  profile.samples.forEach((id, k) => { const f = byId.get(id).callFrame, key = (f.functionName || '(anon)') + ':' + f.lineNumber; self[key] = (self[key] || 0) + (dts[k] || 0); });
  out.profile = Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => k + ' ' + (v / 1000).toFixed(0) + 'ms');
}
if (SCEN.includes('junction')) out.junction = await js(`(() => { ${COMMON}
  // the places: every small ring's entries, the city ring's T-junctions (side roads ending on it), street crossings
  const spots = [];
  for (const g of rings) for (const [i, list] of g.r.branch || []) for (const [q, j] of list) spots.push([g.name + ' entry', q, j]);
  const RING = E('RING');
  for (const [i, list] of [...(RING.branch || [])].slice(0, 6)) for (const [q, j] of list) spots.push(['ring T', q, j]);
  const city = STREETS.filter(r => !r.curve.closed && trafficOf.has(r) && Math.abs(r.P[0].x - 2950) < 700 && Math.abs(r.P[0].z + 500) < 700);
  const cross = [];
  for (const a of city) for (const b of city) if (a !== b && cross.length < 6) for (let i = 5; i < a.N - 5; i++) {
    const p = a.P[i], j = b.P.findIndex((q, k) => k > 5 && k < b.N - 5 && Math.hypot(q.x - p.x, q.z - p.z) < 1.6);
    if (j >= 0 && !cross.some(([, , , x, z]) => Math.hypot(x - p.x, z - p.z) < 20)) { cross.push(['crossing', a, i, p.x, p.z]); break; }
  }
  spots.push(...cross.map(c => c.slice(0, 3)));
  const res = { total: { hit: 0, close: 0, turns: 0 }, spots: [] };
  for (const [kind, q, j] of spots) for (const mode of ['parked', 'creep']) {
    const end = j >= q.N ? q.N - 1 : j <= 0 ? 0 : j, w = j >= q.N ? 1 : j <= 0 ? -1 : 1; // arriving along q (at a crossing: along a)
    const [x, y, z, h] = roadAt(q, Math.min(j, q.N - 0.001), 0), head = h + (w < 0 ? Math.PI : 0);
    const run = ${Math.max(20, Math.round(+secs / 3))};
    const hits = new Set(), close = new Set(), hitAt = []; let turns = 0; // (hitAt: when each first touched you, s after you got there)
    const prevR = npcs.map(n => n.r);
    for (let s = 0; s < run * 60; s++) {
      const u = mode === 'creep' ? -10 + 1.2 * s / 60 : 0; // (creeping: from 10 m short of the point, across it)
      Object.assign(state, { x: x + Math.sin(head) * u, y, z: z + Math.cos(head) * u, heading: head, speed: mode === 'creep' ? 1.2 : 0 });
      if (mode === 'creep' && u > 12) break;
      tick(dt);
      if (s < 60) { npcs.forEach((n, i) => prevR[i] = n.r); continue; }
      npcs.forEach((n, i) => {
        if (Math.abs(n.at.x - state.x) > 30 || Math.abs(n.at.z - state.z) > 30 || Math.abs(n.at.y - y) > 3) { prevR[i] = n.r; return; }
        const g = youGap(n);
        if (g < 0) { if (!hits.has(n)) hitAt.push((s / 60).toFixed(1) + 's ' + nm(n.r) + ' ' + (n.v * 3.6).toFixed(0) + 'kmh'); hits.add(n); } else if (g < 0.75 && n.v > 0.5) close.add(n);
        if (n.r !== prevR[i] && Math.hypot(n.at.x - state.x, n.at.z - state.z) < 12) turns++;
        prevR[i] = n.r;
      });
    }
    res.total.hit += hits.size; res.total.close += close.size; res.total.turns += turns;
    res.spots.push([kind, mode, Math.round(x), Math.round(z), hits.size, close.size, turns].join(' ') + (${!!process.env.JDEBUG} && hitAt.length ? ' | ' + hitAt.join(', ') : ''));
  }
  return res;
})()`);
if (SCEN.includes('highway')) out.highway = await js(`(() => { ${COMMON}
  const A = E('A'), lane = 8.1, ps = 110 / 3.6;
  let sp = E('nearestSample')(A, 2008, -2500) ; // (A's northbound straight)
  const prevK = npcs.map(n => n.k), prevR = npcs.map(n => n.r);
  let cutAhead = 0, cutBehind = 0, mergeAhead = 0, mergeBehind = 0, tail = 0; const hits = new Set(), eg = [];
  const judge = (n, kind) => {
    let rel = (n.s - sp) * 3; if (rel > A.N * 1.5) rel -= A.N * 3; else if (rel < -A.N * 1.5) rel += A.N * 3;
    const gap = Math.abs(rel) - (n.len + CAR.length) / 2;
    if (rel > 0 && gap < ps * 1.0) { kind === 'lc' ? cutAhead++ : mergeAhead++; if (eg.length < 6) eg.push([kind, 'ahead', +gap.toFixed(1), Math.round(n.v * 3.6)]); }
    if (rel < 0 && (gap < 10 || (n.v > ps && gap / (n.v - ps) < 3))) { kind === 'lc' ? cutBehind++ : mergeBehind++; if (eg.length < 6) eg.push([kind, 'behind', +gap.toFixed(1), Math.round(n.v * 3.6)]); }
  };
  for (let s = 0; s < steps; s++) {
    sp = (sp + ps / 60 / 3) % A.N;
    const [x, y, z, h] = roadAt(A, sp, lane);
    Object.assign(state, { x, y, z, heading: h, speed: ps });
    tick(dt);
    npcs.forEach((n, i) => {
      if (n.r === A && n.d > 0 && s > 60) {
        let rel = (n.s - sp) * 3; if (rel > A.N * 1.5) rel -= A.N * 3; else if (rel < -A.N * 1.5) rel += A.N * 3;
        if (Math.abs(rel) < 200) {
          const lanes = laneSet(n.row, A, Math.floor(n.s));
          if (n.k !== prevK[i] && prevR[i] === A && Math.abs(lanes[n.k] - lane) < 0.5) judge(n, 'lc');
          if (prevR[i] !== A && Math.abs(lanes[n.k] - lane) < 0.5) judge(n, 'merge');
          if (rel < 0 && Math.abs(n.o - lane) < 1 && -rel - (n.len + CAR.length) / 2 < n.v * 0.5) tail++;
          if (Math.abs(rel) < 8 && youGap(n) < 0) hits.add(n);
        }
      }
      prevK[i] = n.k; prevR[i] = n.r;
    });
  }
  return { km: +(ps * ${+secs} / 1000).toFixed(1), cutAhead, cutBehind, mergeAhead, mergeBehind, hits: hits.size, tailgateSamples: tail, eg };
})()`);
const SIGS = `
  let SIG; try { SIG = E('SIGNALS'); } catch { SIG = null; }
  const X2 = E('X2'), Z2 = E('Z2'), X3 = E('X3'), Z3 = E('Z3'), X4 = E('X4'), Z4 = E('Z4'), CITY = E('CITY'), KQ = E('KQ');
  const inBox = (X, Z) => (x, z) => x > Math.min(...X) - 150 && x < Math.max(...X) + 150 && z > Math.min(...Z) - 150 && z < Math.max(...Z) + 150;
  const TOWNS = [['City', (x, z) => x > CITY.x0 - 150 && x < CITY.x1 + 150 && z > CITY.z0 - 300 && z < CITY.z1 + 400], ['Midtown', inBox(X2, Z2)], ['Southgate', inBox(X3, Z3)],
    ['Westhaven', inBox(X4, Z4)], ['Kuantan', (x, z) => Math.hypot(x - KQ.o[0], z - KQ.o[1]) < 4000]];
  const townOf = J => (TOWNS.find(([, f]) => f(J.x, J.z)) || ['other'])[0];
  const nearest = (x, z) => SIG.reduce((a, b) => Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a);
  const ahead = n => { let l = null, f = 400; for (const g of n.r.sg?.[n.d] || []) { const a = along(n.r, n.s, g.stop, n.d) - n.len / 2; if (a > -3 && a < f) f = a, l = g; } return [l, f]; }; // (its next stop line: m from its nose)
  const keyOf = l => l.J.id * 1e7 + l.J.c[l.p] * 2 + l.p; // (the not-green spell it's in)
`;
if (SCEN.includes('signals')) out.signals = await js(`(() => { ${COMMON} ${SIGS}
  if (!SIG) return 'no SIGNALS in this page';
  const perTown = {}; for (const J of SIG) perTown[townOf(J)] = (perTown[townOf(J)] || 0) + 1;
  state.x = 1e6; state.z = 1e6; state.speed = 0;
  const was = new Map(), excused = new Map(), seen = new Map(), prevSt = SIG.map(J => [...J.st]), pass = SIG.map(() => [0, 0]), cycles = SIG.map(() => 0);
  let c = { green: 0, committed: 0, late: 0, amberRun: 0, redRun: 0 }, eg = [];
  const step = () => {
    tick(dt);
    const onset = new Set();
    SIG.forEach((J, k) => { for (let p = 0; p < 2; p++) { if (prevSt[k][p] === 0 && J.st[p] === 1) cycles[k]++, onset.add(J.id * 2 + p); prevSt[k][p] = J.st[p]; } });
    for (const n of npcs) {
      const [l, f] = ahead(n), w = was.get(n), st = l ? l.J.st[l.p] : 0;
      if (st && seen.get(n) !== keyOf(l)) { // (first sight of it this spell: committed if too near to stop - 3 m/s² on amber, 6 on red - or over it)
        seen.set(n, keyOf(l));
        if (f < 0.5 || f < n.v * n.v / (st === 1 ? 6 : 12) + 1) excused.set(n, keyOf(l)), onset.has(l.J.id * 2 + l.p) || c.late++;
      }
      if (w && w[2] === n.r && w[1] > -1.5) { // (short of a line last tick: its nose 1.5 m over it now? - one stopped a hair over isn't)
        const a = along(n.r, n.s, w[0].stop, n.d) - n.len / 2, st = w[0].J.st[w[0].p];
        if (a <= -1.5 && a > -15) {
          if (!st) c.green++, pass[w[0].J.id][w[0].p]++;
          else if (excused.get(n) === keyOf(w[0])) c.committed++;
          else { st === 1 ? c.amberRun++ : c.redRun++; if (eg.length < 8) eg.push([st === 1 ? 'amber' : 'red', townOf(w[0].J), Math.round(n.at.x), Math.round(n.at.z), Math.round(n.v * 3.6) + 'kmh', 'go ' + n.go]); }
        }
      }
      was.set(n, l ? [l, f, n.r] : null);
    }
  };
  for (let s = 0; s < steps; s++) step();
  const free = { ...c, eg };
  const dead = SIG.filter(J => pass[J.id].some(k => !k)).map(J => [townOf(J), Math.round(J.x), Math.round(J.z), 'phase ' + pass[J.id].indexOf(0), J.legs.filter(g => g.p === pass[J.id].indexOf(0)).map(g => nm(g.r) + (g.r.curve.closed ? '(ring)' : '')).join('+')].join(' '));
  // you parked in the box of the busiest, and Westhaven's east entry: the NPCs on green never into you
  c = { green: 0, committed: 0, late: 0, amberRun: 0, redRun: 0 }; eg = [];
  const busy = [...SIG].sort((a, b) => pass[b.id][0] + pass[b.id][1] - pass[a.id][0] - pass[a.id][1]).slice(0, 10);
  const entry = nearest(-49000, -1850); if (!busy.includes(entry)) busy.push(entry);
  const parked = { hit: 0, close: 0, spots: [] };
  for (const J of busy) {
    const l = J.legs.find(g => J.legs.some(o => o !== g && o.r === g.r)) || J.legs[0], [x, y, z, h] = roadAt(l.r, Math.min(Math.max(l.s, 0), l.r.N - 0.001), 0), p0 = pass[J.id][0] + pass[J.id][1];
    const hits = new Set(), close = new Set(), early = new Set(), hitAt = [];
    for (let s = 0; s < 70 * 60; s++) {
      Object.assign(state, { x, y, z, heading: h + (l.d < 0 ? Math.PI : 0), speed: 0 });
      step();
      for (const n of npcs) if (Math.abs(n.at.x - x) < 30 && Math.abs(n.at.z - z) < 30 && Math.abs(n.at.y - y) < 3) { // (in the first second, one there as you appeared: listed, not counted - as in junction)
        const g = youGap(n);
        if (g < 0) { if (!hits.has(n) && !early.has(n)) hitAt.push((s / 60).toFixed(1) + 's ' + nm(n.r) + ' ' + (n.v * 3.6).toFixed(0) + 'kmh'); (s < 60 || early.has(n) ? early : hits).add(n); } else if (g < 0.75 && n.v > 0.5 && s >= 60) close.add(n);
      }
    }
    parked.hit += hits.size; parked.close += close.size;
    parked.spots.push([townOf(J), Math.round(x), Math.round(z), 'hit ' + hits.size, 'close ' + close.size, 'crossed on green ' + (pass[J.id][0] + pass[J.id][1] - p0)].join(' ') + (hitAt.length ? ' | ' + hitAt.join(', ') : ''));
  }
  return { junctions: SIG.length, perTown, heads: E('sigHeads').length, free, greensPerJunction: [Math.min(...cycles), Math.max(...cycles)], deadPhases: dead, parked, parkedRuns: { ...c, eg } };
})()`);
if (SCEN.includes('shots')) { // OUT: chase, in-car and top-down views of the signalled junctions nearest SITES
  const OUT = process.env.OUT || '.', SITES = (process.env.SITES || '-49000,-1850;499,-733;1007,-744;2450,-750;2700,-1000;-50021,-1863;-75788,43562;-77078,42431').split(';').map(s => s.split(',').map(Number));
  fs.mkdirSync(OUT, { recursive: true });
  out.shots = [];
  await js(`(() => { ${COMMON} const el = E('renderer').domElement; document.querySelectorAll('body *').forEach(e => { if (e !== el && !e.contains(el)) e.style.visibility = 'hidden'; }); return 0; })()`);
  for (const [k, [sx, sz]] of SITES.entries()) {
    out.shots.push(await js(`(() => { ${COMMON} ${SIGS}
      const J = nearest(${sx}, ${sz}), l = J.legs.reduce((a, b) => b.r.N > a.r.N ? b : a), lane = laneSet(trafficOf.get(l.r), l.r, Math.floor(l.stop))[0] * l.d;
      const at = s => roadAt(l.r, Math.min(Math.max(s, 0), l.r.N - 0.001), lane), me = at(l.stop - l.d * 0.8); // (your seat 2.4 m short of the line)
      for (let s = 0; s < 25 * 60; s++) { Object.assign(state, { x: me[0], y: me[1], z: me[2], heading: me[3] + (l.d < 0 ? Math.PI : 0), speed: 0 }); tick(dt); }
      const far = at(l.stop + l.d * 10), back = at(l.stop - l.d * 3.5);
      window.__views = [['incar', [me[0], me[1] + 1.15, me[2]], [far[0], far[1] + 1.4, far[2]], 70], ['chase', [back[0], back[1] + 3.2, back[2]], [far[0], far[1] + 1.2, far[2]], 60], ['top', [J.x, 400, J.z], [J.x, 0, J.z], 0]];
      return [${k}, townOf(J), Math.round(J.x), Math.round(J.z), 'leg ' + nm(l.r) + ' d' + l.d + ' phase ' + l.p, 'st ' + J.st.join('/'), 'max green ' + J.G.join('/')].join(' ');
    })()`));
    for (const v of [0, 1, 2]) {
      const name = await js(`(() => { const E = __ev, T = E('THREE'), el = E('renderer').domElement, scene = E('scene'), [name, p, t, fov] = window.__views[${v}];
        let cam;
        if (fov) { cam = new T.PerspectiveCamera(fov, el.width / el.height, 0.3, 6000); cam.position.set(...p); cam.lookAt(...t); }
        else { const h = 45, a = el.width / el.height; cam = new T.OrthographicCamera(-h * a, h * a, h, -h, 1, 1000); cam.up.set(0, 0, 1); cam.position.set(...p); cam.lookAt(...t); }
        const fog = scene.fog; if (!fov) scene.fog = null;
        E('renderer').render(scene, cam); scene.fog = fog; return name; })()`);
      fs.writeFileSync(`${OUT}/${k}-${name}.png`, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    }
  }
}
if (process.env.EVAL) out.eval = await js(`(() => { ${COMMON} return (${process.env.EVAL}); })()`);
console.log(JSON.stringify({ out, problems: [...new Set(problems)].slice(0, 20) }, null, 1));
process.exit(0);
