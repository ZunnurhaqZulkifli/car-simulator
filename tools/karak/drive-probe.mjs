// node drive-probe.mjs <out dir> <runs json> - drive.html (live, ?test_drive=1, saves and the pad relay stubbed) in
// headless Chrome, a lane-keeping autopilot driving each run: [name, road, from m, to m, km/h, lane m left of the centre
// line]. road: one of the run's roads (or one in a list or table, 'jBy.AK1', 'MK_STREETS.0'), or several driven one after the other, 'GU>GA' (a ~ after one: driven against its
// line, 'GU~'), from and to along them all, lane one for all or [one each]. It steers (pad.s, pure pursuit) and holds
// the speed (W, S), and logs every 0.25 s how far it's off its lane, off the asphalt or hit; then the worst of each run -
// lane error, peak sideways g, peak vertical g (the car's height under its wheels, over 0.15 s: crests, sags, steps)
// and the roads' worst grade change - and a chase shot where it was furthest off. DATA=<gen.mjs OUT> serves karak.js
// and karak-terrain.bin from there, PAGE=<file> a staged drive.html instead of the live one; TRACE=<from>-<to> m logs every
// frame there (m along, time, height, m off the lane, x, z, speed) into the run's json. CAR (x1)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { staging } from '../modular/stage.mjs';
const WebSocket = createRequire('/Users/zunnur/Development/projects/sim-app/')('ws');

const [out, runsFile] = process.argv.slice(2), runs = JSON.parse(fs.readFileSync(runsFile, 'utf8'));
fs.mkdirSync(out, { recursive: true });
const port = 9300 + Math.floor(Math.random() * 500), dir = fs.mkdtempSync('/Users/zunnur/Development/projects/sim-app/storage/framework/testing/probe-chrome-');
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`,
  '--use-angle=metal', '--enable-gpu', '--window-size=1280,800', '--force-device-scale-factor=1',
  '--mute-audio', '--no-first-run', '--disable-features=LocalNetworkAccessChecks', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let targets;
for (let i = 0; i < 50; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break; } catch { await sleep(200); } }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.on('open', r));
let id = 0;
const pending = new Map(), send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
// the hook: the run's roads, the pad and the state for the probe, and the autopilot called first thing every frame
const hook = ['renderer.setAnimationLoop(() => {', 'renderer.setAnimationLoop(() => { window.__ap?.();']; // (js/drive/loop.js; window.__dbg is built in: js/drive/debug.js)
const stage = staging({ page: process.env.PAGE, patches: [hook] });
ws.on('message', async raw => {
  const m = JSON.parse(raw);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result ?? m.error); pending.delete(m.id); return; }
  if (m.method === 'Runtime.exceptionThrown') console.log('EXC', m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  if (m.method === 'Runtime.consoleAPICalled' && /error|assert/.test(m.params.type)) console.log('console.' + m.params.type, m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300));
  if (m.method === 'Fetch.requestPaused' && /\/js\/karak[.-]/.test(m.params.request.url)) {
    const f = fs.readFileSync(`${process.env.DATA}/${/terrain/.test(m.params.request.url) ? 'karak-terrain.bin' : 'karak.js'}`);
    send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: /terrain/.test(m.params.request.url) ? 'application/octet-stream' : 'text/javascript' }], body: f.toString('base64') });
    return;
  }
  if (m.method === 'Fetch.requestPaused' && stage.owns(m.params.request.url)) { // drive.html and its modules (js/drive/**): staged or live
    let live;
    if (!process.env.PAGE) { const b = await send('Fetch.getResponseBody', { requestId: m.params.requestId }); live = b.base64Encoded ? Buffer.from(b.body, 'base64').toString() : b.body; }
    const body = await stage.body(m.params.request.url, live);
    send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: stage.type(m.params.request.url) }], body: Buffer.from(body).toString('base64') });
  }
});
await send('Runtime.enable');
await send('Page.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  const f = window.fetch; window.fetch = (u, o) => (o && o.method && o.method !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, o);
  navigator.sendBeacon = () => true;
  const W = window.WebSocket; window.WebSocket = function (u, p) { if (/:876[56]/.test(String(u))) return { readyState: 3, send() {}, close() {}, addEventListener() {} }; return new W(u, p); };
` });
await send('Fetch.enable', { patterns: [{ urlPattern: '*drive.html*', requestStage: 'Response' }, { urlPattern: '*/js/drive/*', requestStage: 'Response' }, { urlPattern: '*/drive/modules.js*', requestStage: 'Response' }, { urlPattern: '*/js/johor*', requestStage: 'Response' }, ...(process.env.DATA ? [{ urlPattern: '*karak*', requestStage: 'Request' }] : [])] });
await send('Page.navigate', { url: `http://sim-app.test/drive.html?car=${process.env.CAR || 'x1'}&test_drive=1&hour=12` });
const ev = async (expr, wait = true) => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: wait }); return r.result?.value ?? r.exceptionDetails?.exception?.description ?? r; };
for (let i = 0; i < 60 && !(await ev('!!window.__dbg')); i++) await sleep(500);
await sleep(6000);
// stub the car page's save too (the local DB is real state)
await ev(`(() => { const w = document.querySelector('iframe')?.contentWindow; if (w?.CarAPI) w.CarAPI.save = () => Promise.resolve({}); return 0; })()`);
const shot = async name => fs.writeFileSync(`${out}/${name}.png`, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
// start the engine, Drive (as probe.mjs)
await ev(`(async () => { const k = (code, type) => dispatchEvent(new KeyboardEvent(type, { code, key: code.replace('Key', '').toLowerCase(), bubbles: true })), sleep = ms => new Promise(r => setTimeout(r, ms));
  const tap = async c => { k(c, 'keydown'); await sleep(80); k(c, 'keyup'); };
  await tap('KeyI'); await sleep(600); k('KeyS', 'keydown'); await sleep(100); await tap('KeyI'); await sleep(300); k('KeyS', 'keyup'); await sleep(2500); await tap('KeyK'); await sleep(400); return 0; })()`);
for (const [name, road, from, to, kmh, lane] of runs) {
  await ev(`(() => { const [parts, lanes] = ${JSON.stringify([road.split('>'), [].concat(lane)])}, P = [], L = []; // (the roads' lines one after the other, out in their lanes)
    parts.forEach((t, n) => { const q = t.replace('~', '').split('.').reduce((o, k) => o[k], __dbg), back = t.endsWith('~'), o = lanes[Math.min(n, lanes.length - 1)];
      for (let m = 0; m <= q.N; m++) { const i = back ? q.N - m : m, l = back ? q.L[i].clone().negate() : q.L[i]; P.push(q.P[i].clone().addScaledVector(l, o)); L.push(l); } });
    const r = { P, L, N: P.length - 1 }, s = [0]; for (let i = 1; i <= r.N; i++) s.push(s[i - 1] + Math.hypot(r.P[i].x - r.P[i - 1].x, r.P[i].z - r.P[i - 1].z));
    const i0 = s.findIndex(v => v >= ${from}), i1 = Math.min(r.N - 2, s.findIndex(v => v >= ${to}) >>> 0);
    __dbg.teleport({ x: r.P[i0].x, y: r.P[i0].y, z: r.P[i0].z, heading: Math.atan2(r.P[i0 + 1].x - r.P[i0].x, r.P[i0 + 1].z - r.P[i0].z) });
    const k = (code, type) => dispatchEvent(new KeyboardEvent(type, { code, key: code.replace('Key', '').toLowerCase(), bubbles: true }));
    const st = __dbg.state, held = new Set(), hold = (c, on) => { if (on !== held.has(c)) { k(c, on ? 'keydown' : 'keyup'); on ? held.add(c) : held.delete(c); } };
    let i = i0, last = performance.now(), acc = { t: 0, off: 0, hits: 0, worst: 0, at: 0, sat: 0, n: 0, ay: 0, ayAt: 0, av: 0, avAt: 0, dg: 0, dgAt: 0 }, log = [], ph = st.heading, gs = [], ys = [];
    window.__ap = () => {
      for (let j = i; j < Math.min(i + 40, r.N); j++) if (Math.hypot(r.P[j].x - st.x, r.P[j].z - st.z) < Math.hypot(r.P[i].x - st.x, r.P[i].z - st.z)) i = j; // (only forwards)
      const look = Math.max(4, Math.round(Math.max(12, st.speed * 0.9) / 3)), j = Math.min(i + look, r.N), tx = r.P[j].x, tz = r.P[j].z;
      let err = Math.atan2(tx - st.x, tz - st.z) - st.heading; err = Math.atan2(Math.sin(err), Math.cos(err));
      __dbg.pad.s = Math.max(-1, Math.min(1, err * 3)); __dbg.pad.at = performance.now();
      const v = st.speed * 3.6; hold('KeyW', v < ${kmh} - 2); hold('KeyS', v > ${kmh} + 8);
      const lat = (st.x - r.P[i].x) * r.L[i].x + (st.z - r.P[i].z) * r.L[i].z, on = __dbg.onRoad(st.x, st.z, st.y).on, now = performance.now(), dt = (now - last) / 1000; last = now;
      // what the car went through: sideways acceleration (speed x yaw rate, over ~0.2 s) and the road's grade change over 10 m under it
      let dh = st.heading - ph; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); ph = st.heading; gs.push([performance.now(), dh, s[i], st.y]); while (gs.length > 2 && gs[0][0] < performance.now() - 200) gs.shift();
      if (gs.length > 2 && dt > 0 && s[i] > s[i0] + 60) { const T = (gs.at(-1)[0] - gs[0][0]) / 1000, yaw = gs.slice(1).reduce((a, g) => a + g[1], 0) / T, ay = Math.abs(yaw * st.speed); if (ay > acc.ay) { acc.ay = ay; acc.ayAt = Math.round(s[i]); } }
      if (s[i] >= ${+(process.env.TRACE || '0-0').split('-')[0]} && s[i] <= ${+(process.env.TRACE || '0-0').split('-')[1]}) (acc.trace ??= []).push([Math.round(s[i] * 10) / 10, Math.round(now), +st.y.toFixed(3), +lat.toFixed(2), +st.x.toFixed(1), +st.z.toFixed(1), +(st.speed * 3.6).toFixed(1)]);
      ys.push([now, st.y]); while (ys.length > 2 && ys[0][0] < now - 300) ys.shift(); // (vertical: the second difference of its height over ~0.15 s either side, by the frames' own times - they aren't even, and a hitch on a steep grade read as a jolt)
      if (ys.length > 4 && now - ys[0][0] > 280 && s[i] > s[i0] + 30) { const m = ys.reduce((b, y) => Math.abs(y[0] - (now - 150)) < Math.abs(b[0] - (now - 150)) ? y : b), [t0, y0] = ys[0], t1 = m[0], t2 = now, av = Math.abs(2 * ((st.y - m[1]) / (t2 - t1) - (m[1] - y0) / (t1 - t0)) / (t2 - t0)) * 1e6; if (av > acc.av) { acc.av = av; acc.avAt = Math.round(s[i]); } }
      if (i - 3 >= i0) { const a = i - 3, b = Math.min(i + 3, r.N), ga = (r.P[i].y - r.P[a].y) / Math.max(1, s[i] - s[a]), gb = (r.P[b].y - r.P[i].y) / Math.max(1, s[b] - s[i]); if (Math.abs(gb - ga) > Math.abs(acc.dg)) { acc.dg = gb - ga; acc.dgAt = Math.round(s[i]); } }
      acc.n++; if (Math.abs(__dbg.pad.s) >= 1) acc.sat++; if (!on) acc.off += dt; if (st.hit) acc.hits++;
      if (Math.abs(lat) > Math.abs(acc.worst)) { acc.worst = lat; acc.at = Math.round(s[i]); }
      acc.t += dt; if (acc.t > 0.25) { acc.t = 0; log.push([Math.round(s[i]), Math.round(v), +lat.toFixed(1), on ? 1 : 0, +(st.hit || 0).toFixed(1)]); }
      if (i >= i1) { hold('KeyW', false); hold('KeyS', true); window.__ap = null; setTimeout(() => hold('KeyS', false), 3000); acc.done = 1; }
    };
    window.__apRes = () => ({ ...acc, log, i, of: i1 }); return 0; })()`);
  const t0 = Date.now(), limit = (to - from) / (Math.max(kmh, 30) / 3.6) * 1000 * 2.5 + 20000;
  let worstAt = 0, shotTaken = false;
  while (Date.now() - t0 < limit) {
    await sleep(1000);
    const r = await ev('__apRes()');
    if (!shotTaken && Math.abs(r.worst) > 2.5 && r.at !== worstAt) { worstAt = r.at; await shot(`${name}-worst`); shotTaken = true; }
    if (r.done) break;
  }
  const r = await ev('(__ap = null, __apRes())');
  const minV = Math.min(...r.log.slice(8).map(l => l[1]));
  console.log(name.padEnd(14), `${from}-${to} m @${kmh}`, 'reached', r.log.at(-1)?.[0] ?? 0, '| worst lane error', r.worst.toFixed(1), 'm @' + r.at, '| off asphalt', r.off.toFixed(1), 's | hits', r.hits, '| steer saturated', (100 * r.sat / r.n).toFixed(0) + '%', '| peak sideways', (r.ay / 9.81).toFixed(2) + ' g @' + r.ayAt, '| peak vertical', (r.av / 9.81).toFixed(2) + ' g @' + r.avAt, '| worst grade change/9m', (r.dg * 100).toFixed(1) + '% @' + r.dgAt, '| min speed after start', minV);
  fs.writeFileSync(`${out}/${name}.json`, JSON.stringify(r.trace ? { log: r.log, trace: r.trace } : r.log));
  if (!shotTaken) await shot(`${name}-end`);
}
chrome.kill();
await sleep(500);
try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
process.exit(0);
