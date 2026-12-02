// node tools/stream/edge-probe.mjs [out.json] - the streaming at its edge (world/stream.js): the page loaded headless,
// frames uncapped, and the car moved down the E2 at 300 km/h - 1/60 s of it each frame, so per frame it's a 60 fps drive,
// run as fast as the machine draws it - KM (30) km out from FROM (0.4 of the way along) and back, on its own lane, twice.
//   ?stream=0 first: the drive only, its frame times the baseline
//   streamed: the drive - each frame's loader work (BUDGET ms at most), frame time (p95 within +1 ms of ?stream=0's,
//     none over 33 ms while the streaming works: the page has stalls of its own, loader idle, master's too), no piece
//     unbuilt within the fog's end; the second lap back at the start, renderer.info.memory
//     (geometries, textures), the solids, glows, lamps and lists as the first left them. Then a teleport into each of the run's pieces: faded
//     (if it wasn't built), how long till it isn't, nothing unbuilt in sight after. Then, home, each piece whose tiles
//     aren't built dropped and built again at once: its own solids, objects, glows and the lists back the same
// The NPCs on a piece not built held, not drawn. RUN=karak: the Karak run instead - the drive the KL-Karak from Gombak to
// the Genting Sempah exit, by its slips up the Genting Highlands road to the top and down again, on along the KL-Karak
// and the LPT and into Kuantan, then all of it back (each road on its own lane, a hop of under 160 m where one road
// meets the next; KM and FROM unused), the teleports and drops into the Karak run's pieces. Exits 1 on a failed check. BOOT=<n>: only boot n times each, ?stream=0 and streamed alternating - the first frame's
// time since navigation, the pack (its modules fetched, the world built) and streamInit in ms, JS heap, GPU geometries / textures and the scene (objects, triangles) then. MODES=1: streamed only. ROOT=<public dir> serves
// drive.html and js/drive/** from there (default this checkout's public/), the rest from http://sim-app.test.
// SAFE: ?test_drive=1; every non-GET answered here (never sent); sendBeacon and the pad relay (:8765, :8766) stubbed;
// headless Chrome (Metal, --mute-audio, a fresh profile in TMPDIR, killed on exit). Not with another probe running.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { modulesJs } from '../modular/stage.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, '../..');
const WebSocket = createRequire(REPO + '/')('ws');
const ROOT = path.resolve(process.env.ROOT || path.join(REPO, 'public')), OUT = process.argv[2], KM = +(process.env.KM || 30), FROM = +(process.env.FROM || 0.4);
const BUDGET = 2, BOOT = +(process.env.BOOT || 0), MODES = (process.env.MODES || '0,1').split(','), RUN = process.env.RUN || 'johor';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8' };
const HOOK = ['renderer.setAnimationLoop(() => {', 'renderer.setAnimationLoop(() => { window.__boot ??= { t: performance.now(), heap: performance.memory.usedJSHeapSize, mem: { ...__dbg.renderer.info.memory }, pack: window.__pack, si: window.__si, ...window.__count() }; window.__pre?.();'];
// (BOOT's figures: the country's pack imported - its modules fetched and the world built - and streamInit, in ms; the scene's objects and triangles at the first frame)
const TIMED = [['/js/drive/world/country.js', 'export const W = await import(', 'const __t0 = performance.now(); window.__count = () => { let objects = 0, tris = 0; __dbg.scene.traverse(o => { objects++; const g = o.geometry; if (o.isMesh && g) tris += (g.index ? g.index.count : g.attributes.position?.count ?? 0) / 3 * (o.isInstancedMesh ? o.count : 1); }); return { objects, tris: Math.round(tris) }; };\nexport const W = await import('],
  ['/js/drive/world/country.js', "/index.js`);\n", "/index.js`);\nwindow.__pack = performance.now() - __t0;\n"], ['/js/drive/loop.js', 'streamInit();\n', '{ const __t = performance.now(); streamInit(); window.__si = performance.now() - __t; }\n']];

async function page(query) { // a fresh Chrome on drive.html?...query, ready: { ev, quit, problems }
  const port = 9300 + Math.floor(Math.random() * 600), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'edge-'));
  const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`,
    '--use-angle=metal', '--enable-gpu', '--disable-gpu-vsync', '--disable-frame-rate-limit', '--window-size=1280,720', '--force-device-scale-factor=1',
    '--mute-audio', '--no-first-run', '--disable-features=LocalNetworkAccessChecks', '--enable-precise-memory-info', 'about:blank'], { stdio: 'ignore' });
  let gone = false;
  const quit = () => { if (gone) return; gone = true; process.off('exit', quit); try { chrome.kill('SIGKILL'); } catch {} try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} };
  process.on('exit', quit);
  let targets;
  for (let i = 0; i < 50; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break; } catch { await sleep(200); } }
  const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => ws.on('open', r));
  let id = 0, hooked = false;
  const pending = new Map(), problems = [], send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const fulfil = (requestId, body, type, code = 200) => send('Fetch.fulfillRequest', { requestId, responseCode: code, responseHeaders: [{ name: 'Content-Type', value: type }, { name: 'Cache-Control', value: 'no-store' }], body: Buffer.from(body).toString('base64') });
  ws.on('message', async raw => {
    const m = JSON.parse(raw);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result ?? m.error); pending.delete(m.id); return; }
    if (m.method === 'Runtime.exceptionThrown') problems.push('EXC ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 300));
    if (m.method === 'Runtime.consoleAPICalled') { const text = m.params.args.map(a => a.value ?? a.description).join(' '); if (/error|assert/.test(m.params.type) || /^stream:/.test(text)) problems.push('console.' + m.params.type + ' ' + text.slice(0, 300)); }
    if (m.method !== 'Fetch.requestPaused') return;
    const { requestId, request } = m.params, url = new URL(request.url);
    try {
      if (request.method !== 'GET' && request.method !== 'HEAD') return fulfil(requestId, '{}', 'application/json'); // never to the server
      if (url.host === 'sim-app.test' && (url.pathname === '/drive.html' || url.pathname.startsWith('/js/drive/') || url.pathname === '/drive/modules.js' || /^\/js\/johor(\.js|-terrain\.bin)$/.test(url.pathname))) {
        if (url.pathname === '/drive/modules.js') return fulfil(requestId, modulesJs(ROOT), TYPES['.js']);
        const file = path.join(ROOT, url.pathname);
        if (!fs.existsSync(file)) return fulfil(requestId, 'not found', 'text/plain', 404);
        let body = fs.readFileSync(file);
        if (url.pathname === '/js/drive/loop.js') { const t = body.toString(); hooked = t.includes(HOOK[0]); body = t.replace(HOOK[0], HOOK[1]); }
        for (const [file, a, b] of TIMED) if (url.pathname === file) { const t = body.toString(); if (!t.includes(a)) problems.push('PROBE timing anchor not found: ' + a); body = t.replace(a, b); }
        return fulfil(requestId, body, TYPES[path.extname(file)] ?? 'application/octet-stream');
      }
    } catch (e) { problems.push('PROBE ' + e.message); }
    send('Fetch.continueRequest', { requestId });
  });
  await send('Runtime.enable'); await send('Page.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    navigator.sendBeacon = () => true;
    const W = window.WebSocket; window.WebSocket = function (u, p) { if (/:876[56]/.test(String(u))) return { readyState: 3, send() {}, close() {}, addEventListener() {} }; return new W(u, p); };
  ` });
  await send('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] });
  await send('Page.navigate', { url: 'http://sim-app.test/drive.html?car=x1&test_drive=1&hour=12&season=summer&sky=clear' + query });
  const ev = async (expr, wait = true) => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: wait }); if (r.exceptionDetails) throw new Error(expr.slice(0, 60) + ': ' + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)); return r.result?.value; };
  let ready = false;
  for (let i = 0; i < 200 && !ready; i++) { await sleep(300); ready = await ev('!!window.__dbg && !!window.__boot').catch(() => false); }
  if (!ready || !hooked) { console.log('NOT READY', hooked ? '' : '(loop.js hook not found)', problems); quit(); process.exit(1); }
  return { ev, quit, problems };
}

// in the page: frames until cond() (or n frames), each frame's ms and loader ms, whether it was faded, the nearest piece
// unbuilt within the fog's end (-1: none) - each read as the frame starts: the frame before's, as drawn; the car driven by
// drive() if given
const FRAMES = `(n, cond, drive) => new Promise(res => { const g = __dbg, S = g.modules['world/stream'], out = { dt: [], load: [], faded: [], fog: [], last: [], prog: [], geo: [], heap: [] }; let last = performance.now(), k = 0;
  window.__pre = () => { const now = performance.now(), c = g.camera.position; out.dt.push(now - last); last = now; out.load.push(S?.loader?.ms ?? 0); out.prog.push(g.renderer.info.programs?.length ?? 0); out.geo.push(g.renderer.info.memory.geometries); out.heap.push(Math.round(performance.memory.usedJSHeapSize / 1e6)); out.last.push(S?.loader?.last ?? ''); if (S?.loader) S.loader.last = ''; out.faded.push(S?.fadeEl?.style.opacity === '1');
    let worst = -1; if (S?.SP) for (const id in S.SP) { const P = S.SP[id], d = S.boxD(P.box, c.x, c.z); if (!P.on && d < g.scene.fog.far && (worst < 0 || d < worst)) worst = d; } out.fog.push(worst);
    const more = drive ? drive() : true; if (++k >= n || !more || (k > 2 && cond && cond())) { window.__pre = null; res(out); } }; })`; // (cond: not before the page has seen a jump)
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };
const round = v => Math.round(v * 100) / 100;
const most = a => a.reduce((m, v) => v > m ? v : m, -Infinity), least = a => a.reduce((m, v) => v < m ? v : m, Infinity); // (not Math.max(...a): a long drive's frames overflow the stack)
// the drive: s along the E2 (its samples), out KM km and back, 300 km/h a 60th of a second a frame, on the lane kept to
const DRIVE = km => `(() => { const g = __dbg, r = g.E2, V = 300 / 3.6 / 60, s0 = Math.floor(r.N * ${FROM}); let s = s0, d = 1, went = 0;
  const put = () => { const i = Math.min(r.N - 1, Math.floor(s)), t = s - i, a = r.P[i], b = r.P[i + 1], L = r.L[i], o = d * 5.75;
    Object.assign(g.state, { x: a.x + (b.x - a.x) * t + L.x * o, z: a.z + (b.z - a.z) * t + L.z * o, heading: Math.atan2(b.x - a.x, b.z - a.z) + (d < 0 ? Math.PI : 0), speed: 0 }); };
  return () => { const i = Math.min(r.N - 1, Math.floor(s)), seg = Math.hypot(r.P[i + 1].x - r.P[i].x, r.P[i + 1].z - r.P[i].z) || 3; s += d * V / seg; went += V;
    if (d > 0 && (went >= ${km * 1000} || s >= r.N - 2)) d = -1; if (d < 0 && s <= s0) { s = s0; put(); return false; } put(); return true; }; })()`;
const SPOT = `(() => { const r = __dbg.E2, i = Math.floor(r.N * ${FROM}), a = r.P[i], b = r.P[i + 1], L = r.L[i]; return { x: a.x + L.x * 5.75, y: a.y, z: a.z + L.z * 5.75, heading: Math.atan2(b.x - a.x, b.z - a.z) }; })()`;
// RUN=karak: the route, [road, from sample, to sample] each, out and then all of it back; driven as DRIVE drives the E2
const KROUTE = `(() => { const g = __dbg, ex = g.nearestSample(g.KK, g.EX1.P[0].x, g.EX1.P[0].z), en = g.nearestSample(g.KK, g.EN1.P[g.EN1.N].x, g.EN1.P[g.EN1.N].z); // (off at Genting Sempah, by its slips)
  const out = [[g.KK, 10, ex], [g.EX1, 0, g.EX1.N], [g.GH, 0, g.GH.N], [g.GU, 0, g.GU.N], [g.GA, 0, g.GA.N], [g.GA, g.GA.N, 0], [g.GU, g.GU.N, 0], [g.GH, g.GH.N, 0], [g.EN1, 0, g.EN1.N], [g.KK, en, g.KK.N - 1], [g.LP, 0, g.LP.N - 1], [g.KU, 0, g.KU.N - 1]];
  return [...out, ...out.slice().reverse().map(([r, a, b]) => [r, b, a])]; })()`;
const KDRIVE = `(() => { const g = __dbg, V = 300 / 3.6 / 60, route = ${KROUTE}; let k = 0, s = route[0][1];
  const put = () => { const [r, a, b] = route[k], d = b > a ? 1 : -1, i = Math.max(0, Math.min(r.N - 1, Math.floor(s))), t = s - i, p = r.P[i], q = r.P[i + 1], L = r.L[i], o = d * Math.min(5.75, r.half * 0.5);
    Object.assign(g.state, { x: p.x + (q.x - p.x) * t + L.x * o, z: p.z + (q.z - p.z) * t + L.z * o, heading: Math.atan2(q.x - p.x, q.z - p.z) + (d < 0 ? Math.PI : 0), speed: 0 }); };
  return () => { const [r, , b] = route[k], d = b > route[k][1] ? 1 : -1, i = Math.max(0, Math.min(r.N - 1, Math.floor(s))), seg = Math.hypot(r.P[i + 1].x - r.P[i].x, r.P[i + 1].z - r.P[i].z) || 3; s += d * V / seg;
    if ((s - b) * d >= 0) { if (++k >= route.length) { k = 0; s = route[0][1]; put(); return false; } s = route[k][1]; }
    put(); return true; }; })()`;
const KSPOT = `(() => { const r = __dbg.KK, i = 10, a = r.P[i], b = r.P[i + 1], L = r.L[i]; return { x: a.x + L.x * 5.75, y: a.y, z: a.z + L.z * 5.75, heading: Math.atan2(b.x - a.x, b.z - a.z) }; })()`;
const drive = () => RUN === 'karak' ? KDRIVE : DRIVE(KM), spot = RUN === 'karak' ? KSPOT : SPOT;
// the world's counts that a drop and a build must leave as they were
const COUNTS = `(() => { const g = __dbg, S = g.modules['world/stream']; let solids = 0; for (const a of g.solids.values()) solids += a.length / 7;
  return { geometries: g.renderer.info.memory.geometries, textures: g.renderer.info.memory.textures, solids, cells: g.solids.size, glows: g.GLOWS.length, glowsLit: g.GLOWS.filter(x => x[1] > -1e8).length,
    poles: g.POLES.length, pools: g.POOLS.length, nightLamps: g.nightLamps.length, poolMeshes: g.poolMeshes.length, glints: g.glints.length, sigLit: g.sigLit.filter(Boolean).length, sigGlow: g.sigGlow.filter(Boolean).length,
    nightLit: g.nightLit.length, greens: g.greens.length, asphalt: g.asphalt.length, children: g.scene.children.length, built: S ? Object.keys(S.SP).filter(id => S.SP[id].on).join(' ') : '',
    tiles: g.JOHOR_TILES.built.size + '/' + g.KARAK_TILES.built.size, heapMB: Math.round(performance.memory.usedJSHeapSize / 1e6) }; })()`;
const IDLE = `(n => new Promise(res => { const S = __dbg.modules['world/stream']; let k = 0; const f = () => { k = S && (S.loadJob || S.lifted) ? 0 : k + 1; if (k >= n) res(true); else requestAnimationFrame(f); }; requestAnimationFrame(f); }))`;
const same = (a, b, skip = ['heapMB']) => Object.keys(a).filter(k => !skip.includes(k) && a[k] !== b[k]).map(k => `${k} ${a[k]} -> ${b[k]}`);

const result = { run: RUN, km: KM, from: FROM }, fails = [];
const check = (ok, what) => { console.log((ok ? 'PASS ' : 'FAIL ') + what); if (!ok) fails.push(what); };
if (BOOT) {
  const boots = { 0: [], 1: [] };
  for (let n = 0; n < BOOT; n++) for (const m of ['0', '1']) {
    const p = await page(m === '0' ? '&stream=0' : '');
    const b = await p.ev('window.__boot');
    boots[m].push(b); console.log(`stream=${m}`, JSON.stringify({ ms: Math.round(b.t), packMs: Math.round(b.pack), streamInitMs: Math.round(b.si), heapMB: Math.round(b.heap / 1e6), ...b.mem, objects: b.objects, tris: b.tris }), p.problems.length ? p.problems : '');
    p.quit(); await sleep(1500);
  }
  const mean = (a, f) => Math.round(a.reduce((s, x) => s + f(x), 0) / a.length);
  for (const m of ['0', '1']) console.log(`stream=${m}: first frame ${mean(boots[m], b => b.t)} ms (${boots[m].map(b => Math.round(b.t)).join(', ')}), the pack (fetched, the world built) ${mean(boots[m], b => b.pack)} ms (${boots[m].map(b => Math.round(b.pack)).join(', ')}), streamInit ${mean(boots[m], b => b.si)} ms, heap ${mean(boots[m], b => b.heap / 1e6)} MB, geometries ${mean(boots[m], b => b.mem.geometries)}, textures ${mean(boots[m], b => b.mem.textures)}, scene ${mean(boots[m], b => b.objects)} objects, ${mean(boots[m], b => b.tris)} triangles`);
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(boots, null, 1));
  process.exit(0);
}
for (const mode of MODES) {
  const p = await page(mode === '0' ? '&stream=0' : ''), ev = p.ev, key = 'stream' + mode;
  await sleep(3000);
  await ev(`(__dbg.teleport(${spot}), 0)`);
  await ev(IDLE + '(180)');
  // two laps: what the first leaves - each piece's first build taking its slots in GLOWS, what stayed built drawn (sent
  // to the GPU) once, pieces 6-10 km on still built (the build and drop radii's gap) - is the second's start, and the
  // second must end where it started. Frames from both
  if (RUN === 'karak' && mode === MODES[0]) console.log('route hops (m):', JSON.stringify(await ev(`(() => { const R = ${KROUTE}; return R.slice(1).map(([r, a], k) => { const [q, , b] = R[k], p = q.P[b], n = r.P[a]; return Math.round(Math.hypot(p.x - n.x, p.z - n.z)); }); })()`)));
  const t = Date.now(), f1 = await ev(`(${FRAMES})(1e7, null, ${drive()})`);
  await ev(`(__dbg.teleport(${spot}), 0)`); // (facing as it started: the camera where it was)
  await ev(IDLE + '(240)');
  const before = await ev(COUNTS);
  const f = await ev(`(${FRAMES})(1e7, null, ${drive()})`), secs = (Date.now() - t) / 1000;
  await ev(`(__dbg.teleport(${spot}), 0)`);
  await ev(IDLE + '(240)');
  const after = await ev(COUNTS);
  for (const k of Object.keys(f)) f[k] = [...f1[k].slice(5), ...f[k].slice(5)]; // (each lap's first few frames still the teleport's)
  const run = f.dt, load = f.load.slice(1); // (load read at a frame's start: the frame before's)
  const R = result[key] = { frames: run.length, secs, p50: round(pct(run, 0.5)), p95: round(pct(run, 0.95)), p99: round(pct(run, 0.99)), max: round(most(run)), over33: run.filter(d => d > 33).length,
    loadMax: round(most(load)), loadP99: round(pct(load, 0.99)), loadOver: load.filter(m => m > BUDGET).length,
    gcOver: load.filter((m, k) => m > BUDGET && f.heap[k] - f.heap[k + 1] >= 4).length, loadMaxNoGc: round(most(load.filter((m, k) => f.heap[k] - f.heap[k + 1] < 4))), fogMiss: f.fog.filter(d => d >= 0).length, fogNearest: round(least(f.fog.filter(d => d >= 0))), before, after };
    // (gcOver: frames the JS heap fell 4 MB or more in - V8 collecting garbage, in the loader as often as not)
  console.log(key, JSON.stringify({ ...R, before: undefined, after: undefined }));
  R.spikes = run.map((d, k) => [k, round(d), round(f.load[k + 1] ?? 0), f.last[k], f.last[k + 1], (f.prog[k + 1] ?? 0) - (f.prog[k] ?? 0), (f.geo[k + 1] ?? 0) - (f.geo[k] ?? 0), (f.heap[k + 1] ?? 0) - (f.heap[k] ?? 0)]).filter(([, d, l]) => d > 20 || l > BUDGET); // (a frame: its ms, its loader ms, the jobs, new shader programs and geometries sent to the GPU in it, the JS heap's change, MB)
  for (const x of R.spikes.slice(0, 20)) console.log('      frame', JSON.stringify(x));
  if (mode === '1') {
    const base = result.stream0;
    check(R.loadMaxNoGc <= BUDGET, `loader work per frame ≤ ${BUDGET} ms (max ${R.loadMaxNoGc}, p99 ${R.loadP99}; ${R.gcOver} of ${run.length} frames over with V8 collecting garbage in them, max ${R.loadMax}${R.loadOver > R.gcOver ? `; ${R.loadOver - R.gcOver} over without` : ''})`);
    if (base) check(R.p95 <= base.p95 + 1, `frame p95 ${R.p95} ms within +1 ms of ?stream=0's ${base.p95} ms`);
    const ours = R.spikes.filter(([, d, l, , , p, n]) => d > 33 && (l > 0.5 || p > 0 || n > 0)); // (the streaming's: its loader busy, or what it built first sent to the GPU)
    check(!ours.length, `no frame over 33 ms with the streaming at work (${R.over33} over 33 ms in all, max ${R.max}, every one with the loader idle and nothing new sent to the GPU; ?stream=0: ${base?.over33 ?? '-'}, max ${base?.max ?? '-'} - the page's own stalls, on master too)`);
    check(R.fogMiss === 0, `no piece unbuilt within the fog's end (${R.fogMiss} frames; nearest ${R.fogNearest} m)`);
    const npc = await ev(`(() => { const g = __dbg, held = g.npcs.filter(n => n.off); return { npcs: g.npcs.length, held: held.length, wrong: held.filter(n => !g.unbuiltAt(n)).length + g.npcs.filter(n => !n.off && g.unbuiltAt(n)).length, drawn: held.filter(n => n.detail || n.cd < Infinity).length }; })()`);
    result.npcs = npc;
    check(npc.held > 0 && !npc.wrong && !npc.drawn, `NPCs on a piece not built held, not drawn: ${npc.held} of ${npc.npcs} held, ${npc.wrong} wrongly, ${npc.drawn} drawn`);
    const off = same(before, after);
    check(!off.length, `the second lap ends as it started: memory ${before.geometries}/${before.textures} -> ${after.geometries}/${after.textures} (geometries/textures), solids ${before.solids}, glows lit ${before.glowsLit}, lists${off.length ? ': ' + off.join(', ') : ''}`);
    // a teleport into each of the run's pieces
    result.teleports = [];
    for (const id of await ev(`Object.keys(__dbg.modules['world/stream'].SP).filter(id => __dbg.PIECE_OF[id].run === '${RUN}')`)) {
      const spot = await ev(`(() => { const g = __dbg, b = g.PIECE_OF['${id}'].box, mx = (b[0] + b[2]) / 2, mz = (b[1] + b[3]) / 2; let best = null, d = Infinity;
        for (const r of g.ROADS) if ((g.RUNS[r.piece] ? r.piece : g.PIECE_OF[r.piece].run) === '${RUN}') for (let i = 0; i < r.N; i += 5) { const p = r.P[i]; if (g.pieceAt('${RUN}', p.x, p.z) !== '${id}') continue; const e = Math.hypot(p.x - mx, p.z - mz); if (e < d) d = e, best = { x: p.x + r.L[i].x * 2, y: p.y, z: p.z + r.L[i].z * 2, heading: Math.atan2(r.P[i + 1].x - p.x, r.P[i + 1].z - p.z) }; }
        return best; })()`);
      if (!spot) { result.teleports.push({ id, spot: null }); console.log('     ', id, 'no road in it: not teleported to'); continue; }
      const was = await ev(`__dbg.modules['world/stream'].SP['${id}'].on`);
      await ev(`(__dbg.teleport(${JSON.stringify(spot)}), 0)`);
      const g = await ev(`(${FRAMES})(3000, () => { const S = __dbg.modules['world/stream']; return !S.lifted && S.fadeEl.style.opacity === '0'; })`);
      const after = await ev(`(${FRAMES})(60, null)`), S = await ev(`(() => { const S = __dbg.modules['world/stream'], c = __dbg.camera.position; return { on: S.SP['${id}'].on, inSight: S.inSight(c) }; })()`);
      const T = { id, wasBuilt: was, faded: g.faded.slice(1).some(Boolean), frames: g.dt.length, ms: Math.round(g.dt.slice(1).reduce((a, b) => a + b, 0)), maxFrame: round(most(g.dt.slice(1))),
        shownUnbuilt: g.fog.filter((d, k) => k > 0 && d >= 0 && !g.faded[k]).length + after.fog.filter(d => d >= 0).length, maxAfter: round(most(after.dt.slice(1))), ...S }; // (drawn with a piece unbuilt in sight, unfaded)
      result.teleports.push(T);
      console.log('     ', JSON.stringify(T));
    }
    const tp = result.teleports.filter(t => t.spot !== null);
    check(tp.every(t => !t.shownUnbuilt), `a teleport never draws a piece unbuilt within the fog's end unfaded (${tp.filter(t => !t.wasBuilt).length} of ${tp.length} weren't built: ${tp.filter(t => t.faded).length} faded, the rest built in the jump's own frame)`);
    check(tp.every(t => t.on && t.inSight), `after each teleport's fade its piece is built, nothing unbuilt in sight (slowest ${Math.max(...tp.map(t => t.ms))} ms, ${Math.max(...tp.map(t => t.frames))} frames)`);
    check(tp.every(t => t.maxAfter <= 33), `no frame over 33 ms in the second after the fade (max ${Math.max(...tp.map(t => t.maxAfter))})`);
    // home, then each piece whose tiles aren't built dropped and built again at once
    await ev(`(__dbg.teleport(__dbg.TELEPORTS.find(t => t[0] === 'Home')[2]), 0)`);
    await ev(IDLE + '(240)');
    const cyc = await ev(`(() => { const g = __dbg, S = g.modules['world/stream'], out = [];
      const T = ${RUN === 'karak' ? 'g.KARAK_TILES' : 'g.JOHOR_TILES'}, tiled = new Set([...T.built.keys()].map(k => T.square(k)));
      const rec = id => { const P = g.PIECE[id], Q = S.SP[id]; let vals = 0; for (const a of P.vals.values()) vals += a.length; let solids = 0; for (const a of g.solids.values()) solids += a.length;
        return { scene: P.scene.size, ranges: P.solids.length, vals, made: Q.made?.size ?? 0, slots: Q.slots ? Q.slots[1] - Q.slots[0] : 0, solids, glowsLit: g.GLOWS.filter(x => x[1] > -1e8).length, glows: g.GLOWS.length,
          poles: g.POLES.length, pools: g.POOLS.length, nightLamps: g.nightLamps.length, poolMeshes: g.poolMeshes.length, glints: g.glints.length, sig: g.sigGlow.filter(Boolean).length, nightLit: g.nightLit.length, greens: g.greens.length, asphalt: g.asphalt.length, children: g.scene.children.length }; };
      for (const id of Object.keys(S.SP).filter(id => g.PIECE_OF[id].run === '${RUN}')) {
        if (tiled.has(id)) { out.push({ id, skipped: 'its tiles are built' }); continue; }
        const was = S.SP[id].on;
        if (!was) S.finish(S.jobOf('build', id));
        const a = rec(id); S.finish(S.jobOf('drop', id)); const dropped = rec(id); S.finish(S.jobOf('build', id)); const b = rec(id);
        if (!was) S.finish(S.jobOf('drop', id));
        out.push({ id, a, b, dropped: { scene: dropped.scene, vals: dropped.vals, solids: dropped.solids, glowsLit: dropped.glowsLit } });
      }
      return out; })()`);
    result.cycles = cyc;
    let bad = 0;
    for (const c of cyc) {
      if (c.skipped) { console.log('     ', c.id, c.skipped); continue; }
      const off = same(c.a, c.b, []);
      if (off.length || c.dropped.scene || c.dropped.vals) bad++;
      console.log('     ', c.id.padEnd(12), off.length ? 'DIFF ' + off.join(', ') : `same: ${c.a.scene} objects, ${c.a.vals / 7} solids its own (${c.a.solids / 7 - c.dropped.solids / 7} out while dropped), ${c.a.glowsLit - c.dropped.glowsLit} glows, ${c.a.made} made`);
    }
    check(!bad, `each piece dropped and built again: its objects, solids, glows and the lists back the same (${cyc.filter(c => !c.skipped).length} pieces, ${cyc.filter(c => c.skipped).length} skipped)`);
  }
  result[key].problems = [...new Set(p.problems)];
  for (const x of result[key].problems) console.log('PROBLEM', key, x);
  if (result[key].problems.length) fails.push(key + ': page problems');
  p.quit(); await sleep(1500);
}
if (OUT) fs.writeFileSync(OUT, JSON.stringify(result, null, 1));
console.log(fails.length ? `edge-probe: ${fails.length} failed` : 'edge-probe: ok');
process.exit(fails.length ? 1 : 0);
