// node npc-probe.mjs <served drive.html|live> [steps] - steps trafficTick headless (animation loop stopped) and counts
// NPC faults per road: jump (moved > 2.5 m more than its speed), spin (heading > 0.35 rad in a step), wrong side
// (two-way road, lane offset on the wrong side of its way for the side the road keeps to), wrong way (a one-way road
// driven against its way: d -1, or +1 on one flipped to the other side than its country's), stack (two NPCs < 2.5 m
// apart), head-on (every 15th step: on another road's lane that runs the other way). Saves, sendBeacon and the pad relay stubbed; ?test_drive=1. EVAL=<js> runs after (has __dbg)
// DATA=<dir> serves karak.js and karak-terrain.bin from there (tools/karak/gen.mjs's OUT)
// SEED=<n>: Math.random seeded and the page's frame loop never started, so the same page steps the same every run (and two
// pages compare: master's, a branch's). FAR=1: the NPCs out of sight moved every 8th step as on the page (not every NPC
// every step), jump and spin judged per step's worth of the time each was moved by; ROAM=<steps>: the camera (what's out of sight is
// judged from) hops to another NPC every <steps> steps, so the edge sweeps over every kind of road
// DT=<s>: each step's dt (1/60) - 0.05 is the page's cap, a slow frame's: with FAR=1 those out of sight move 0.4 s at once.
// SIDE=right (or left): every road with traffic set to keep to that side (road.side, patched in before traffic/lanes.js
// builds its tables) - in Malaysia, right flips the world: two-way roads' halves swapped, one-way roads (slips,
// roundabouts, U-turns) run backwards; wrong side and wrong way are judged by each road's side
// A step that throws (the result is its error): exit 1. QUERY='&stream=0': more of the page's query
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import { createRequire } from 'node:module';
import { staging } from '../modular/stage.mjs';
const WebSocket = createRequire('/Users/zunnur/Development/projects/sim-app/')('ws');
const [served, steps = '20000'] = process.argv.slice(2), NOSIM = !!process.env.NOSIM;
const port = 9300 + Math.floor(Math.random() * 500), dir = fs.mkdtempSync(os.tmpdir() + '/npc-probe-');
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
const SIDE = process.env.SIDE, TRAFFIC_OF = 'export const trafficOf = new Map(TRAFFIC.flatMap(row => row[0].map(r => [r, row])));';
const stage = staging({ page: served === 'live' ? null : served, patches: SIDE ? [[TRAFFIC_OF, `${TRAFFIC_OF} for (const r of trafficOf.keys()) r.side = '${SIDE}';`]] : [] }); // (window.__dbg is built in: js/drive/debug.js)
ws.on('message', async raw => {
  const m = JSON.parse(raw);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result ?? m.error); pending.delete(m.id); return; }
  if (m.method === 'Runtime.consoleAPICalled' && /error|assert|warn/.test(m.params.type)) problems.push(m.params.type + ' ' + m.params.args.map(a => a.value ?? a.description).join(' '));
  if (m.method === 'Runtime.exceptionThrown') problems.push('EXC ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text));
  if (m.method === 'Fetch.requestPaused' && /\/js\/karak[.-]/.test(m.params.request.url)) { // DATA=<dir>: karak.js and karak-terrain.bin from there (gen.mjs's OUT)
    const f = fs.readFileSync(`${process.env.DATA}/${/terrain/.test(m.params.request.url) ? 'karak-terrain.bin' : 'karak.js'}`);
    return send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: /terrain/.test(m.params.request.url) ? 'application/octet-stream' : 'text/javascript' }], body: f.toString('base64') });
  }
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
  ${process.env.SEED ? `{ let s = ${+process.env.SEED} >>> 0; Math.random = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); } if (window === window.top) window.requestAnimationFrame = () => 0;` : ''}
  const f = window.fetch; window.fetch = (u, o) => (o && o.method && o.method !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, o);
  navigator.sendBeacon = () => true;
  const W = window.WebSocket; window.WebSocket = function (u, p) { if (/:876[56]/.test(String(u))) return { readyState: 3, send() {}, close() {}, addEventListener() {} }; return new W(u, p); };
` });
await send('Fetch.enable', { patterns: [{ urlPattern: '*drive.html*', requestStage: 'Response' }, { urlPattern: '*/js/drive/*', requestStage: 'Response' }, { urlPattern: '*/drive/modules.js*', requestStage: 'Response' }, { urlPattern: '*/js/johor*', requestStage: 'Response' }, ...(process.env.DATA ? [{ urlPattern: '*karak*', requestStage: 'Request' }] : [])] });
await send('Page.navigate', { url: `http://sim-app.test/drive.html?car=m5&test_drive=1&hour=13&sky=clear${process.env.QUERY ?? ''}` });
for (let k = 0; k < 300; k++) { await sleep(100); const r = await send('Runtime.evaluate', { expression: '!!window.__dbg', returnByValue: true }); if (r.result?.value) break; }
await sleep(4000);
const js = async expr => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result?.value ?? r.exceptionDetails?.exception?.description; };
const result = NOSIM ? {} : await js(`(() => {
  const g = __dbg, names = new Map();
  for (const k of ['A', 'W', 'ON', 'K1', 'K2', 'K3', 'NR', 'T', 'XK', 'XW', 'KS', 'WS', 'NW', ...(${JSON.stringify(process.env.NAMES || '')}).split(',').filter(Boolean)]) if (g[k]) names.set(g[k], k);
  (g.UTURNS ?? []).forEach((u, i) => names.set(u, 'U' + i)); // (Malaysia's: QUERY='&country=de' has none)
  const nm = r => names.get(r) || (r.town ? r.town.name : (g.KUANTAN_STREETS || []).includes(r) ? 'kuantan' : g.STREETS.includes(r) ? 'street' : r.name || 'road' + g.ROADS.indexOf(r)); // (the runs' roads by name, the Johor run's towns by town)
  g.renderer.setAnimationLoop(null);
  g.state.x = 1e6; g.state.z = 1e6; // (the car out of everyone's way)
  if (!${!!process.env.FAR}) g.setFarEvery?.(1); // (and every NPC moved every step: those out of sight are otherwise moved every 8th)
  const ROAM = ${+(process.env.ROAM || 0)}; let rs = 7; const rnd = () => ((rs = (rs * 1664525 + 1013904223) >>> 0) / 4294967296); // (its own: the page's sequence untouched)
  const keep = r => (r.side ?? g.country.side) === 'right' ? -1 : 1, oneWay = r => (r.side ?? g.country.side) === g.country.side ? 1 : -1; // (the side each road keeps to; a one-way road's way)
  const faults = {}, eg = {}, add = (kind, n, info) => { const k = kind + ' ' + nm(n.r); faults[k] = (faults[k] || 0) + 1; if (!eg[k]) eg[k] = info; };
  const dt = ${+(process.env.DT || 0)} || 1 / 60, prev = g.npcs.map(n => [n.at.x, n.at.z, n.heading, n.r]);
  let tickMs = 0, top = 0, moves = 0, farMoves = 0; const pairs = new Set(); // (stack counts every step two stand stacked; pairs, each two once)
  for (let s = 0; s < ${+steps}; s++) {
    if (ROAM && s % ROAM === 0) { const n = g.npcs[Math.floor(rnd() * g.npcs.length)]; g.camera.position.set(n.at.x, n.at.y + 2, n.at.z); }
    const t0 = performance.now(); g.trafficTick(dt); tickMs += performance.now() - t0;
    const grid = new Map();
    g.npcs.forEach((n, i) => {
      if (n.v > top) top = n.v;
      const [x, z, h, r] = prev[i], moved = Math.hypot(n.at.x - x, n.at.z - z);
      let dh = Math.abs(n.heading - h) % (2 * Math.PI); if (dh > Math.PI) dh = 2 * Math.PI - dh;
      const step = Math.max(dt, n.step || dt); // (how long it was moved by: out of sight, up to 8 steps' worth)
      if (moved > 0) moves++, farMoves += step > dt * 1.5;
      if (s > 0 && moved > (n.v * dt + 2.5) * step / dt) add('jump', n, { from: nm(r), to: nm(n.r), moved: +moved.toFixed(1), at: [Math.round(n.at.x), Math.round(n.at.z)] });
      if (s > 0 && dh > Math.min(3, 0.35 * step / dt)) add('spin', n, { from: nm(r), to: nm(n.r), dh: +dh.toFixed(2), v: +n.v.toFixed(1), at: [Math.round(n.at.x), Math.round(n.at.z)] });
      const lanes = g.laneSet(n.row, n.r, Math.floor(n.s));
      if (n.row[2] && lanes.every(l => l > 0) && Math.sign(n.o) !== n.d * keep(n.r) && Math.abs(n.o) > 0.3) add('wrongside', n, { o: +n.o.toFixed(1), d: n.d, at: [Math.round(n.at.x), Math.round(n.at.z)] });
      if (!n.row[2] && n.d !== oneWay(n.r)) add('wrongway', n, { at: [Math.round(n.at.x), Math.round(n.at.z)] });
      // head-on: within 1.3 m of another road's lane (same level) that runs the other way
      if (s % 15 === 0) g.eachNear(n.at.x, n.at.z, 1, (q, j) => {
        const row = q !== n.r && g.trafficOf.get(q);
        if (!row || Math.abs(q.P[j].y - n.at.y) > 1.5) return;
        for (const w of row[2] ? [1, -1] : [oneWay(q)]) for (const l of g.laneSet(row, q, j)) {
          const o = keep(q) * w * l; // (m left of its centre line)
          if (o < 0 && (g.CLOSED || []).some(([c, b]) => c === q && j < b + 2)) continue; // (a closed lane: its right half, by the barrier)
          const lx = q.P[j].x + q.L[j].x * o, lz = q.P[j].z + q.L[j].z * o, dir = g.dirOf(q, j, w);
          if (Math.hypot(lx - n.at.x, lz - n.at.z) < 1.3 && dir[0] * Math.sin(n.heading) + dir[1] * Math.cos(n.heading) < -0.5) add('headon', n, { on: nm(q), d: n.d, s: Math.round(n.s), at: [Math.round(n.at.x), Math.round(n.at.z)] });
        }
      });
      const key = Math.floor(n.at.x / 5) + ',' + Math.floor(n.at.z / 5);
      for (const o of grid.get(key) || []) if (Math.hypot(o.at.x - n.at.x, o.at.z - n.at.z) < 2.5 && Math.abs(o.at.y - n.at.y) < 2) add('stack', n, { with: nm(o.r), at: [Math.round(n.at.x), Math.round(n.at.z)] }), pairs.add(Math.min(i, o.pi) * 1e5 + Math.max(i, o.pi));
      n.pi = i; if (!grid.has(key)) grid.set(key, []); grid.get(key).push(n);
      prev[i] = [n.at.x, n.at.z, n.heading, n.r];
    });
  }
  const kmh = g.npcs.map(n => n.v * 3.6);
  return { npcs: g.npcs.length, farEvery: g.farEvery, moves, farMoves, stackPairs: pairs.size, msPerTick: +(tickMs / ${+steps}).toFixed(3), topKmh: Math.round(top * 3.6), over250: kmh.filter(v => v > 250).length, over300: kmh.filter(v => v > 300).length, meanKmh: Math.round(kmh.reduce((a, b) => a + b, 0) / kmh.length), faults, eg };
})()`);
if (process.env.EVAL) result.eval = await js(process.env.EVAL);
// SNAP=name: a plain screenshot of the page as it is after EVAL (half a second on), saved to OUT
if (process.env.SNAP) { await sleep(500); fs.writeFileSync(`${process.env.OUT || '.'}/${process.env.SNAP}.png`, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64')); }
// SHOTS="name:x:z:half,..." - top-down orthographic shots (+x on the left, as the mini map), fog off, saved to OUT
if (process.env.SHOTS) for (const spec of process.env.SHOTS.split(',')) {
  const [name, x, z, half] = spec.split(':');
  await js(`(() => { const g = __dbg, T = g.THREE, el = g.renderer.domElement, a = el.width / el.height, h = ${+half};
    g.renderer.setAnimationLoop(null);
    document.querySelectorAll('body *').forEach(e => { if (e !== el && !e.contains(el)) e.style.visibility = 'hidden'; });
    const cam = new T.OrthographicCamera(-h * a, h * a, h, -h, 1, 3000); cam.up.set(0, 0, 1); cam.position.set(${+x}, 1500, ${+z}); cam.lookAt(${+x}, 0, ${+z});
    const fog = g.scene.fog; g.scene.fog = null; g.renderer.render(g.scene, cam); g.scene.fog = fog; return 0; })()`);
  fs.writeFileSync(`${process.env.OUT || '.'}/${name}.png`, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
}
if (stage.missing().length) problems.push('PATCH not applied: ' + stage.missing().join(', '));
console.log(JSON.stringify({ result, problems: [...new Set(problems)].slice(0, 20) }, null, 1));
// VIEWS="name:x:y:z:tx:ty:tz,..." - perspective shots (60° fov), saved to OUT
if (process.env.VIEWS) for (const spec of process.env.VIEWS.split(',')) {
  const [name, ...v] = spec.split(':'), [x, y, z, tx, ty, tz] = v.map(Number);
  await js(`(() => { const g = __dbg, T = g.THREE, el = g.renderer.domElement;
    g.renderer.setAnimationLoop(null);
    document.querySelectorAll('body *').forEach(e => { if (e !== el && !e.contains(el)) e.style.visibility = 'hidden'; });
    const cam = new T.PerspectiveCamera(60, el.width / el.height, 0.5, 6000); cam.position.set(${x}, ${y}, ${z}); cam.lookAt(${tx}, ${ty}, ${tz});
    g.renderer.render(g.scene, cam); return 0; })()`);
  fs.writeFileSync(`${process.env.OUT || '.'}/${name}.png`, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
}
process.exit(typeof result === 'string' ? 1 : 0);
