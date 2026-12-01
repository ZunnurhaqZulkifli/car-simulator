// node tools/modular/fingerprint.mjs <out.json> - drive.html's fingerprint, to hold a refactor to "nothing changed":
// the page loaded headless (Chrome on Metal, uncapped frame rate, --mute-audio, a fresh profile, killed on exit) for
// each car in CARS (x1,actros,nsx) with ?test_drive=1&hour=12&season=summer&sky=clear, Math.random seeded, and per car:
//   problems   console errors, exceptions and failed console.asserts (the page's self-checks)
//   scene      objects, meshes, instanced, points, lights, triangles, materials, geometries, programs; a hash of the
//              scene's shape in traversal order (type, geometry, vertex count, material) - what was built, in what order
//   roads      roads, samples, streets, junctions, cells, solids, lamps (poles, pools, glows), teleports, stations, shops
//   traffic    NPCs and a hash of where they started (seeded)
//   menus      the static HUD and menu markup (car lists, teleports, legends, the depot's fuels, the credit, every
//              Settings tab) as hashes
//   samples    deterministic calls: surfaceAt / onRoad along every road, step() on a fixed input (the car's tyres)
//   drive      real time: the Autobahn teleport (in another country, its first), the engine started, W held 6 s - it moved
//              (speed, distance shown only)
//   frame      uncapped ms per frame (mean, p95) at the start (the basement bay) and on the autobahn, chase view
// node tools/modular/fingerprint.mjs compare <a.json> <b.json> prints what differs (drive and frame with tolerances).
// SAFE: drive.html only with ?test_drive=1; the car pages as /raw?test_drive=1; every non-GET answered here (never
// sent); the pad relay (:8765, :8766) stubbed; /car/*/raw and /tanks/* answered from CACHE (recorded on the first run,
// so later runs see the same car state and tank levels whatever the user drives meanwhile). A cached /raw is keyed on the
// served checkout's controller, car page and car-*.js mtimes (SERVED, default the main checkout): a code change refetches it.
// ROOT=<public dir> serves drive.html, js/drive/** and css/drive.css from there (default: this worktree's public/);
// everything else comes from http://sim-app.test. CACHE (storage/framework/testing/fingerprint-cache). SETTLE ms (6000).
// EVAL=<js>: a page expression's value too (r.eval), after the rest; DUMP=1: the menus' markup itself. QUERY='&stream=0':
// more of the page's query.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { modulesJs } from './stage.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, '../..');
const WebSocket = createRequire(REPO + '/')('ws');
const hash = s => createHash('sha1').update(String(s)).digest('hex').slice(0, 12);

if (process.argv[2] === 'compare') {
  const [a, b] = process.argv.slice(3).map(f => JSON.parse(fs.readFileSync(f, 'utf8')));
  let bad = 0;
  const loose = { 'drive.speed': 9, 'drive.dist': 9, 'traffic.start': 'info', 'frame.bay.ms': 0.25, 'frame.road.ms': 0.25, 'frame.bay.p95': 0.5, 'frame.road.p95': 0.5, 'frame.bay.n': 1, 'frame.road.n': 1,
    'scene.objects': 0.02, 'scene.meshes': 0.02, 'scene.instanced': 0.02, 'scene.points': 0.02, 'scene.lights': 0, 'scene.tris': 0.02, 'scene.materials': 0.02, 'scene.geometries': 0.02, 'scene.children': 0.02 }; // (settled: streamed tiles, loads)
  const walk = (x, y, at) => {
    if (x && typeof x === 'object' && y && typeof y === 'object') { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) walk(x[k], y[k], at ? at + '.' + k : k); return; }
    const key = at.replace(/^[^.]+\./, ''), tol = loose[key];
    if (tol === 'info') { if (x !== y) console.log(`info ${at}: ${x} -> ${y} (not compared: the random sequence before the traffic spawns varies run to run)`); return; }
    if (tol !== undefined && typeof x === 'number' && typeof y === 'number') {
      const d = Math.abs(x - y) / Math.max(Math.abs(x), 1e-9);
      console.log(`${d > tol ? 'DIFF' : 'ok  '} ${at}: ${x} -> ${y} (${(100 * (y - x) / (x || 1)).toFixed(1)}%, allowed ${tol * 100}%)`);
      if (d > tol && !key.startsWith('frame')) bad++;
      return;
    }
    if (JSON.stringify(x) !== JSON.stringify(y)) { bad++; console.log(`DIFF ${at}: ${JSON.stringify(x)?.slice(0, 300)} -> ${JSON.stringify(y)?.slice(0, 300)}`); }
  };
  walk(a, b, '');
  console.log(bad ? `${bad} difference(s)` : 'fingerprints match');
  process.exit(bad ? 1 : 0);
}

const [out] = process.argv.slice(2);
if (!out) { console.error('usage: node tools/modular/fingerprint.mjs <out.json> | compare <a.json> <b.json>'); process.exit(1); }
const ROOT = path.resolve(process.env.ROOT || path.join(REPO, 'public')), CARS = (process.env.CARS || 'x1,actros,nsx').split(',');
const CACHE = process.env.CACHE || '/Users/zunnur/Development/projects/sim-app/storage/framework/testing/fingerprint-cache';
fs.mkdirSync(CACHE, { recursive: true });
// a cached /car/<slug>/raw is replayed only while what built it is unchanged in the checkout sim-app.test serves (SERVED):
// the controller, the car's page and the shared car-*.js scripts (their mtimes - the ?v= the page carries). Any change
// refetches it: a /raw recorded before car-tune-data.js existed, replayed after, gave a false "CarTuneData is missing"
const SERVED = process.env.SERVED || '/Users/zunnur/Development/projects/sim-app';
const mtime = f => { try { return fs.statSync(path.join(SERVED, f)).mtimeMs; } catch { return 0; } };
const rawKey = slug => hash(['app/Http/Controllers/CarSimController.php', `storage/app/public/cars/${slug}.html`,
  ...fs.readdirSync(path.join(SERVED, 'public/js')).filter(f => /^car-[\w-]+\.js$/.test(f)).sort().map(f => 'public/js/' + f)].map(f => f + '@' + mtime(f)).join('|'));
const BASE = 'http://sim-app.test', SETTLE = +(process.env.SETTLE || 6000);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const port = 9300 + Math.floor(Math.random() * 600), dir = fs.mkdtempSync('/Users/zunnur/Development/projects/sim-app/storage/framework/testing/fp-chrome-');
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`,
  '--use-angle=metal', '--enable-gpu', '--disable-gpu-vsync', '--disable-frame-rate-limit', '--window-size=1512,982', '--force-device-scale-factor=1',
  '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--no-first-run', '--disable-features=LocalNetworkAccessChecks', 'about:blank'], { stdio: 'ignore' });
let gone = false;
const quit = () => { if (gone) return; gone = true; try { chrome.kill('SIGKILL'); } catch {} try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} };
process.on('exit', quit);
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { quit(); process.exit(1); });
process.on('uncaughtException', e => { console.error(e); quit(); process.exit(1); });
setTimeout(() => { console.error('fingerprint timed out'); quit(); process.exit(1); }, +(process.env.TIMEOUT || 900) * 1000).unref();

let targets;
for (let i = 0; i < 50; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break; } catch { await sleep(200); } }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.on('open', r));
let id = 0;
const pending = new Map(), send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
let problems = [];
const blocked = [];
const fulfil = (requestId, body, type, code = 200) => send('Fetch.fulfillRequest', { requestId, responseCode: code, responseHeaders: [{ name: 'Content-Type', value: type }, { name: 'Cache-Control', value: 'no-store' }], body: Buffer.from(body).toString('base64') });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json' };
// the page's own files, staged (ROOT); a probe that patches the page names the file and the text: none here
const staged = p => p === '/drive.html' || p.startsWith('/js/drive/') || p === '/css/drive.css' || p === '/drive/modules.js' || /^\/js\/johor(\.js|-terrain\.bin)$/.test(p); // (the Johor run's data: not on the live server till it's switched over)
ws.on('message', async raw => {
  const m = JSON.parse(raw);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result ?? m.error); pending.delete(m.id); return; }
  if (m.method === 'Runtime.exceptionThrown') problems.push('EXC ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 400));
  if (m.method === 'Runtime.consoleAPICalled' && /error|assert/.test(m.params.type)) problems.push('console.' + m.params.type + ' ' + m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300));
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && !/favicon/.test(m.params.entry.url || '')) problems.push('log ' + m.params.entry.text.slice(0, 300) + ' ' + (m.params.entry.url || ''));
  if (m.method !== 'Fetch.requestPaused') return;
  const { requestId, request } = m.params, url = new URL(request.url);
  try {
    if (request.method !== 'GET' && request.method !== 'HEAD') { blocked.push(request.method + ' ' + url.pathname); return fulfil(requestId, '{}', 'application/json'); } // never to the server
    if (url.host === 'sim-app.test' && staged(url.pathname)) {
      if (url.pathname === '/drive/modules.js') return fulfil(requestId, modulesJs(ROOT), TYPES['.js']); // (DriveController's import map, for the staged files)
      const file = path.join(ROOT, url.pathname);
      if (!fs.existsSync(file)) return fulfil(requestId, 'not found', 'text/plain', 404);
      let body = fs.readFileSync(file);
      // the single-script page (before the split) has no window.__dbg of its own: one that reads its scope goes in, as
      // the old probes put it
      const A = 'renderer.setAnimationLoop(() => {';
      if (url.pathname === '/drive.html' && body.includes(A)) body = body.toString().replace(A, `window.__dbg = new Proxy({}, { get: (_, k) => eval(String(k)) }); ${A}`);
      return fulfil(requestId, body, TYPES[path.extname(file)] ?? 'application/octet-stream');
    }
    if (url.host === 'sim-app.test' && (/^\/car\/[\w-]+\/raw$/.test(url.pathname) || url.pathname.startsWith('/tanks/') || url.pathname === '/home-tank')) {
      url.searchParams.set('test_drive', '1'); // (a car page always as a test drive: the user's own tab keeps saving)
      const raw = url.pathname.match(/^\/car\/([\w-]+)\/raw$/), base = url.pathname.replace(/\W+/g, '_');
      const f = path.join(CACHE, base + (raw ? '_' + rawKey(raw[1]) : '') + '.cache');
      if (!fs.existsSync(f)) {
        const r = await fetch(url);
        for (const old of fs.readdirSync(CACHE)) if (raw && (old === base + '.cache' || old.startsWith(base + '_') && old.endsWith('.cache'))) fs.rmSync(path.join(CACHE, old)); // stale: built by other code
        fs.writeFileSync(f, JSON.stringify({ status: r.status, type: r.headers.get('content-type'), body: await r.text() }));
      }
      const c = JSON.parse(fs.readFileSync(f, 'utf8'));
      return fulfil(requestId, c.body, c.type, c.status);
    }
  } catch (e) { problems.push('PROBE ' + e.message); }
  send('Fetch.continueRequest', { requestId });
});
// the scene's shape: counts, and a hash-able signature in traversal order (type, geometry, vertices, materials, count)
function SHAPE(g) {
  const sig = []; let objects = 0, meshes = 0, instanced = 0, points = 0, lights = 0, tris = 0; const mats = new Set(), geos = new Set();
  const walk = (o, depth) => { objects++;
    if (o.isLight) lights++;
    if (o.isInstancedMesh) instanced++; else if (o.isMesh) meshes++; else if (o.isPoints) points++;
    if (o.geometry) { geos.add(o.geometry.uuid); const n = o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position?.count ?? 0; if (o.isMesh) tris += n / 3 * (o.isInstancedMesh ? o.count : 1); }
    for (const m of [o.material].flat()) if (m) mats.add(m.uuid);
    sig.push(depth + o.type + ':' + (o.geometry?.type ?? '') + ':' + (o.geometry?.attributes?.position?.count ?? '') + ':' + [o.material].flat().map(m => m?.type ?? '').join('+') + ':' + (o.count ?? ''));
    for (const c of o.children) walk(c, depth + 1); };
  walk(g.scene, 0);
  return { objects, meshes, instanced, points, lights, tris: Math.round(tris), materials: mats.size, geometries: geos.size, children: g.scene.children.length, shape: sig.join('|') };
}
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  navigator.sendBeacon = () => true;
  const W = window.WebSocket; window.WebSocket = function (u, p) { if (/:876[56]/.test(String(u))) return { readyState: 3, send() {}, close() {}, addEventListener() {} }; return new W(u, p); };
  // the scene as evaluation left it: taken just before the first frame runs (before anything streamed or loaded joins it)
  if (window === window.top) { const raf = window.requestAnimationFrame; window.requestAnimationFrame = function (cb) { return raf.call(this, t => { if (!window.__scene0 && window.__dbg) { try { window.__scene0 = (${SHAPE.toString()})(window.__dbg); } catch (e) { window.__scene0 = { error: String(e) }; } } cb(t); }); }; }
  { let s = 20261130; Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
` });
await send('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] });
const ev = async (expr, wait = true) => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: wait }); if (r.exceptionDetails) throw new Error(expr.slice(0, 80) + ': ' + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)); return r.result?.value; };
const key = (code, type) => `dispatchEvent(new KeyboardEvent('${type}', { code: '${code}', key: '${code.replace('Key', '').toLowerCase()}', bubbles: true }))`;
const tap = async c => { await ev(key(c, 'keydown')); await sleep(90); await ev(key(c, 'keyup')); };

const result = {};
for (const car of CARS) {
  problems = [];
  await send('Page.navigate', { url: `${BASE}/drive.html?car=${car}&test_drive=1&hour=12&season=summer&sky=clear${process.env.QUERY ?? ''}` });
  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) { await sleep(500); ready = await ev('!!window.__dbg && !!document.querySelector("iframe")?.contentWindow?.CarTune?.on').catch(() => false); }
  if (!ready) { result[car] = { problems: [...problems, 'NOT READY: no window.__dbg or no car page after 60 s'] }; console.log(car, 'NOT READY', problems.slice(0, 5)); continue; }
  await sleep(SETTLE);
  const r = { problems: null };
  r.scene0 = await ev('window.__scene0');
  if (r.scene0?.shape) { r.scene0.shapeHash = hash(r.scene0.shape); delete r.scene0.shape; }
  r.scene = await ev(`(${SHAPE.toString()})(__dbg)`); // (settled: with what's loaded and streamed since - loose)
  delete r.scene.shape;
  r.roads = await ev(`(() => { const g = __dbg; return { roads: g.ROADS.length, samples: g.ROADS.reduce((a, r) => a + r.N, 0), streets: g.STREETS.length, karak: (g.KARAK_ROADS ?? []).length, junctions: (g.JUNCTIONS ?? []).length,
    cells: g.cells.size, solids: g.solids.size, solidCaps: [...g.solids.values()].reduce((a, l) => a + l.length, 0), poles: g.POLES.length, pools: g.POOLS.length, glows: g.GLOWS.length,
    teleports: g.TELEPORTS.map(t => t[0]), stations: g.STATIONS.length, shops: g.SHOPS.length, fuelSites: g.FUEL_SITES.length, pits: g.PITS.length, traffic: g.TRAFFIC.length, signals: g.SIGNALS.length,
    mapRoads: g.MAP_ROADS.length, markers: g.MARKERS.length, cars: Object.keys(g.CARS), parked: g.PARKED.length, ugBays: g.UG_BAYS.length, cpBays: g.CP_BAYS.length, car: g.CAR.page }; })()`);
  r.traffic = await ev(`(() => { const n = __dbg.npcs; return { npcs: n.length, start: n.map(c => [c.model, c.k0, c.d, c.pace.toFixed(6), c.paint.getHex(), c.look.toFixed(6)]).join(';') }; })()`); // (what each was spawned as: they've moved since)
  r.traffic.start = hash(r.traffic.start);
  const menus = {};
  const raw = {}; // (DUMP=1: the markup itself, in <out>.<car>.menus.json, to see what differs)
  for (const sel of ['#garage-cars', '#pit-cars', '#home-cars', '#teleport-places', '#map-legend', '#ov-legend', '#depot-fuels', '#credit', '#hud', '#set-tabs']) menus[sel] = hash(raw[sel] = await ev(`document.querySelector('${sel}')?.innerHTML.replace(/<script[^]*?<\\/script>/g, '') ?? null`)); // (#hud runs to the page's end: its scripts aren't the HUD)
  if (process.env.DUMP) fs.writeFileSync(`${out}.${car}.menus.json`, JSON.stringify(raw, null, 1));
  for (const tab of ['gfx', 'cam', 'audio']) { await ev(`(document.getElementById('settings').hidden && document.getElementById('set-btn').click(), document.querySelector('#set-tabs [data-tab="${tab}"]').click(), 0)`); await sleep(150); menus['settings.' + tab] = hash(await ev(`document.getElementById('set-body').innerHTML`)); }
  await ev(`(!document.getElementById('settings').hidden && document.getElementById('set-btn').click(), 0)`);
  r.menus = menus;
  r.samples = await ev(`(() => { const g = __dbg, out = [];
    for (const road of g.ROADS) for (let i = 0; i < road.N; i += 47) { const p = road.P[i], o = g.onRoad(p.x + 1.3, p.z - 0.7, p.y); out.push(+g.surfaceAt(p.x + 1.3, p.z - 0.7, p.y).toFixed(4), o.on ? 1 : 0, +o.d.toFixed(3)); }
    for (let x = -52000; x < 10000; x += 777) for (let z = -4000; z < 8000; z += 555) out.push(+g.terrainAt(x, z).toFixed(3));
    const c = { x: 0, z: 0, heading: 0, speed: 30, steer: 0 }; for (let i = 0; i < 240; i++) g.step(c, i < 120 ? 0.6 : -0.3, 1 / 60);
    return { n: out.length, hash: out.join(','), step: [c.x, c.z, c.heading, c.speed, c.steer].map(v => +v.toFixed(6)) }; })()`);
  r.samples.hash = hash(r.samples.hash);
  // frame cost: in the start bay (the basement), then on the autobahn
  const frames = (ms = 4000) => ev(`new Promise(res => { const d = []; let last = performance.now(); const t0 = last; const f = now => { d.push(now - last); last = now; if (now - t0 < ${ms}) requestAnimationFrame(f); else { d.shift(); d.sort((a, b) => a - b); res({ ms: +(d.reduce((a, b) => a + b, 0) / d.length).toFixed(2), p95: +d[Math.floor(d.length * 0.95)].toFixed(2), n: d.length }); } }; requestAnimationFrame(f); })`);
  r.frame = { bay: await frames() };
  const tp = await ev(`JSON.stringify((__dbg.TELEPORTS.find(t => t[0] === 'Autobahn' && t[2]) ?? __dbg.TELEPORTS.find(t => t[2]))[2])`); // (another country's first teleport there: ?country=de's, the Nordschleife)
  await ev(`(__dbg.teleport(${tp}), 0)`); await sleep(2500);
  r.frame.road = await frames();
  // drive: the engine on (I, then I with S held), W 6 s
  await tap('KeyI'); await sleep(700); await ev(key('KeyS', 'keydown')); await sleep(100); await tap('KeyI'); await sleep(400); await ev(key('KeyS', 'keyup')); await sleep(2500);
  const s0 = await ev(`({ x: __dbg.state.x, z: __dbg.state.z })`);
  await ev(key('KeyW', 'keydown')); await sleep(6000);
  const s1 = await ev(`({ x: __dbg.state.x, z: __dbg.state.z, speed: __dbg.state.speed, ign: !!__dbg.carPage.ignition })`);
  await ev(key('KeyW', 'keyup'));
  const dist = Math.hypot(s1.x - s0.x, s1.z - s0.z);
  r.drive = { ignition: s1.ign, moved: dist > 3, speed: +(s1.speed * 3.6).toFixed(1), dist: +dist.toFixed(1) }; // (speed, dist: real time, frame timing - shown, not held)
  if (process.env.EVAL) r.eval = await ev(process.env.EVAL); // (EVAL=<js>: a page expression's value, after the rest)
  r.problems = [...new Set(problems)];
  r.blocked = [...new Set(blocked)];
  result[car] = r;
  if (r.eval !== undefined) console.log(car, 'eval', JSON.stringify(r.eval));
  console.log(car, JSON.stringify({ problems: r.problems.length, scene0: r.scene0, scene: r.scene, npcs: r.traffic.npcs, frame: r.frame, drive: r.drive }));
  if (r.problems.length) console.log('  ' + r.problems.slice(0, 10).join('\n  '));
}
fs.writeFileSync(out, JSON.stringify(result, null, 1));
console.log('wrote', out);
quit();
process.exit(0);
