// node tools/stream/pieces-check.mjs [out.json] - the world's pieces (world/build.js: PIECES, PIECE) held to their
// contract once the page has booted (the warm-up and a tile of each run built): every road in exactly one piece and
// inside its box; every solid, POLE, POOL, GLOW, scene child and terrain tree owned by exactly one piece, or listed as
// shared; then a table per piece - roads, solids, glows, scene objects, triangles, rough GPU bytes - and what's shared:
// the plan feat/stream builds and drops by. Exits 1 on a broken contract.
// Headless Chrome (--mute-audio, a fresh profile in TMPDIR, killed on exit), ROOT's drive.html + js/drive/** (default
// this checkout's public/), the rest from http://sim-app.test; ?test_drive=1, every non-GET answered here (never sent),
// the pad relay (:8765, :8766) stubbed. EVAL=<js>: print that page expression's value instead. QUERY='&stream=0': more of
// the page's query. BUILT=1 (below): every streamed piece built first.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { modulesJs } from '../modular/stage.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, '../..');
const WebSocket = createRequire(REPO + '/')('ws');
const ROOT = path.resolve(process.env.ROOT || path.join(REPO, 'public')), OUT = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const port = 9300 + Math.floor(Math.random() * 600), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pieces-check-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`,
  '--use-angle=metal', '--enable-gpu', '--window-size=1200,800', '--mute-audio', '--no-first-run', '--disable-features=LocalNetworkAccessChecks', 'about:blank'], { stdio: 'ignore' });
let gone = false;
const quit = () => { if (gone) return; gone = true; try { chrome.kill('SIGKILL'); } catch {} try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} };
process.on('exit', quit);
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { quit(); process.exit(1); });
process.on('uncaughtException', e => { console.error(e); quit(); process.exit(1); });
setTimeout(() => { console.error('pieces-check timed out'); quit(); process.exit(1); }, 300e3).unref();

let targets;
for (let i = 0; i < 50; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break; } catch { await sleep(200); } }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.on('open', r));
let id = 0;
const pending = new Map(), send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const problems = [];
const fulfil = (requestId, body, type, code = 200) => send('Fetch.fulfillRequest', { requestId, responseCode: code, responseHeaders: [{ name: 'Content-Type', value: type }, { name: 'Cache-Control', value: 'no-store' }], body: Buffer.from(body).toString('base64') });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8' };
ws.on('message', async raw => {
  const m = JSON.parse(raw);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result ?? m.error); pending.delete(m.id); return; }
  if (m.method === 'Runtime.exceptionThrown') problems.push('EXC ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 300));
  if (m.method === 'Runtime.consoleAPICalled' && /error|assert/.test(m.params.type)) problems.push('console.' + m.params.type + ' ' + m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300));
  if (m.method !== 'Fetch.requestPaused') return;
  const { requestId, request } = m.params, url = new URL(request.url);
  try {
    if (request.method !== 'GET' && request.method !== 'HEAD') return fulfil(requestId, '{}', 'application/json'); // never to the server
    if (url.host === 'sim-app.test' && (url.pathname === '/drive.html' || url.pathname.startsWith('/js/drive/') || url.pathname === '/drive/modules.js' || /^\/js\/johor(\.js|-terrain\.bin)$/.test(url.pathname))) {
      if (url.pathname === '/drive/modules.js') return fulfil(requestId, modulesJs(ROOT), TYPES['.js']);
      const file = path.join(ROOT, url.pathname);
      if (!fs.existsSync(file)) return fulfil(requestId, 'not found', 'text/plain', 404);
      return fulfil(requestId, fs.readFileSync(file), TYPES[path.extname(file)] ?? 'application/octet-stream');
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
await send('Page.navigate', { url: 'http://sim-app.test/drive.html?car=x1&test_drive=1&hour=12&season=summer&sky=clear' + (process.env.QUERY ?? '') });
let ready = false;
for (let i = 0; i < 160 && !ready; i++) { await sleep(500); ready = await send('Runtime.evaluate', { expression: '!!window.__dbg', returnByValue: true }).then(r => r.result?.value).catch(() => false); }
if (!ready) { console.log('NOT READY', problems); process.exit(1); }
await sleep(3000);
if (process.env.EVAL) {
  const r = await send('Runtime.evaluate', { returnByValue: true, expression: process.env.EVAL });
  console.log(JSON.stringify(r.result?.value ?? r.exceptionDetails?.exception?.description ?? r, null, process.env.PRETTY ? 1 : 0));
  quit(); process.exit(0);
}
// ALL=1: every tile of both runs built once, a square at a time (measured, then let go): the squares' land, roads and
// trees as they'd stream, not only those near the start. BUILT=1: every streamed piece built (world/stream.js), so the
// checks and the table hold what each one's makers build, not only those near the start - and none of them makes a shader
// (a problem) or a kind of mesh (a warning) that the page's warm-up didn't draw: core's, the engine's, WARM_PIECES'
const r = await send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression: `(async () => {
  const g = __dbg, T = g.THREE, PIECES = g.PIECES, REC = g.PIECE, ids = [...PIECES.map(p => p.id), 'shared'], out = { problems: [], warnings: [] };
  const bad = m => out.problems.length < 60 && out.problems.push(m), warn = m => out.warnings.length < 60 && out.warnings.push(m);
  if (${!!process.env.ALL}) for (const [name, run] of [['karak', g.KARAK_TILES], ['johor', g.JOHOR_TILES]]) { // (a square's tiles built and measured, then dropped: memory stays bounded)
    const R = g.RUNS[name], bySq = new Map();
    for (const key of run.tiles) if (!run.built.has(key)) { const ti = Math.floor(key / 4096), tj = key - ti * 4096, sq = g.squareAt(name, R.x0 + (ti + 0.5) * R.W, R.z0 + (tj + 0.5) * R.W); (bySq.get(sq) ?? bySq.set(sq, []).get(sq)).push(key); }
    for (const [sq, keys] of bySq) { for (const k of keys) run.build(k); out.allTiles = (out.allTiles ?? 0) + keys.length; (out.measured ??= []).push(measure(keys.map(k => run.built.get(k)), sq)); for (const k of keys) run.drop(k); await new Promise(res => setTimeout(res)); }
  }
  if (${!!process.env.BUILT}) { // (BUILT=1: every streamed piece built, its makers run - none making a shader, nor a kind of mesh, the page's warm-up didn't draw)
    const S = g.modules['world/stream'], R = g.renderer, sc = g.scene, sig = o => { const m = [o.material].flat()[0], q = o.geometry; return m && q && (o.isMesh || o.isPoints || o.isLine || o.isSprite) ? [o.type, m.type, !!m.map, !!m.emissiveMap, m.vertexColors, m.side, m.transparent, m.blending, Object.keys(q.attributes).sort().join('+'), !!o.instanceColor].join('|') : null; };
    const drawAll = () => { const off = []; sc.traverse(o => { if (o.frustumCulled || !o.visible) { off.push([o, o.frustumCulled, o.visible]); o.frustumCulled = false; o.visible = true; } }); R.render(sc, g.camera); for (const [o, c, v] of off) Object.assign(o, { frustumCulled: c, visible: v }); };
    const kinds = new Set(), add = o => o.traverse(c => { const k = sig(c); if (k) kinds.add(k); }), streamed = o => { for (let p = o; p; p = p.parent) if (g.STREAMED.has(g.ownerOf(p))) return true; return false; };
    sc.traverse(o => { if (!streamed(o)) { const k = sig(o); if (k) kinds.add(k); } }); // (core's and the engine's: drawn wherever the drive starts)
    for (const id of g.WARM_PIECES) if (S.SP[id]) { const on = S.SP[id].on; if (!on) S.finish(S.jobOf('build', id)); for (const o of g.PIECE[id].scene) add(o); if (!on) S.finish(S.jobOf('drop', id)); } // (and the warm-up's places)
    drawAll(); const p0 = new Set(R.info.programs.map(p => p.cacheKey)); // (the engine's own never drawn yet - rain, snow: drawn now, not a piece's)
    const newKinds = new Map();
    for (const id in S.SP) { if (!S.SP[id].on) S.finish(S.jobOf('build', id)); for (const o of g.PIECE[id].scene) o.traverse(c => { const k = sig(c); if (k && !kinds.has(k)) newKinds.set(k, [...(newKinds.get(k) ?? []), id]); }); }
    drawAll(); const fresh = R.info.programs.filter(p => !p0.has(p.cacheKey));
    if (fresh.length) bad(fresh.length + ' shader(s) a streamed build made that the warm-up never drew (' + fresh.map(p => p.name || '?').join(', ') + '): add a piece making it to WARM_PIECES');
    for (const [k, ids] of newKinds) warn('a kind of mesh the warm-up never drew (its first sight may stall building its pipeline): ' + k + ' in ' + [...new Set(ids)].join(' '));
    out.builtAll = Object.keys(S.SP).length; out.newPrograms = fresh.length; out.newKinds = newKinds.size;
  }
  // what a list of objects draws: triangles (instances counted), objects, and rough GPU bytes - each geometry's buffers,
  // instance matrices and colours, textures (w x h x 4) - each counted once in the list
  function measure(objs, id) {
    const geos = new Set(), texs = new Set(); let tris = 0, n = 0, bytes = 0;
    for (const o of objs) o?.traverse(c => { n++;
      if (c.geometry) { const gi = c.geometry, cnt = gi.index ? gi.index.count : gi.attributes.position?.count ?? 0; if (c.isMesh) tris += cnt / 3 * (c.isInstancedMesh ? c.count : 1);
        if (!geos.has(gi)) { geos.add(gi); for (const a of Object.values(gi.attributes)) bytes += a.array.byteLength; if (gi.index) bytes += gi.index.array.byteLength; } }
      if (c.isInstancedMesh) bytes += c.instanceMatrix.array.byteLength + (c.instanceColor?.array.byteLength ?? 0);
      for (const m of [c.material].flat()) if (m) for (const t of [m.map, m.emissiveMap]) if (t?.image && !texs.has(t)) { texs.add(t); bytes += (t.image.width ?? 0) * (t.image.height ?? 0) * 4; }
    });
    return { id, objects: n, tris: Math.round(tris), bytes };
  }
  // roads: each in exactly one piece, its tag the same, inside its box
  const roadOf = new Map();
  for (const p of PIECES) for (const r of p.roads) { if (roadOf.has(r)) bad('road ' + g.ROADS.indexOf(r) + ' in ' + roadOf.get(r) + ' and ' + p.id); roadOf.set(r, p.id); if (r.piece !== p.id) bad('road ' + g.ROADS.indexOf(r) + ' tagged ' + r.piece + ', listed in ' + p.id); if (r.P.some(q => !g.inBox(p.box, q.x, q.z))) bad('road ' + g.ROADS.indexOf(r) + ' outside its piece ' + p.id + "'s box"); }
  g.ROADS.forEach((r, n) => { if (!roadOf.has(r)) bad('road ' + n + ' in no piece'); });
  out.roads = { total: g.ROADS.length, inPieces: roadOf.size };
  // solids: every capsule in a cell is one piece's (the cells' entries against the pieces' records)
  const per = new Map(), cellsOf = s => { let n = 0; for (let k = 0; k < s.length; k += 4) n += (s[k + 1] - s[k] + 1) * (s[k + 3] - s[k + 2] + 1); return n; };
  for (const id of ids) { const s = REC[id].solids; for (let k = 0; k < s.length; k += 4) for (let i = s[k]; i <= s[k + 1]; i++) for (let j = s[k + 2]; j <= s[k + 3]; j++) { const key = i + ',' + j; per.set(key, (per.get(key) ?? 0) + 1); } }
  let entries = 0, off = 0, offCells = 0;
  for (const [key, list] of g.solids) { const n = list.length / 7, c = per.get(key) ?? 0; entries += n; if (c !== n) off += Math.abs(n - c), offCells++; }
  for (const [key, c] of per) if (!g.solids.has(key)) off += c, offCells++;
  if (off) bad(off + ' solid entries in ' + offCells + ' cells not owned by exactly one piece');
  out.solids = { cells: g.solids.size, entries, notOwnedOnce: off };
  // POLES, POOLS, GLOWS, the terrain's trees: each index in exactly one piece's ranges
  for (const [name, n] of [['poles', g.POLES.length], ['pools', g.POOLS.length], ['glows', g.GLOWS.length], ['trees', g.TREES]]) {
    const hit = new Uint8Array(n); for (const id of ids) for (const [a, b] of REC[id][name]) for (let k = a; k < b; k++) hit[k]++;
    const none = hit.filter(h => !h).length, twice = hit.filter(h => h > 1).length;
    if (none || twice) bad(name + ': ' + none + ' in no piece, ' + twice + ' in two');
    out[name] = { total: n, none, twice };
  }
  // the scene: every child (a far square's children: loop.js) one piece's, or the engine's (the car, the traffic, the sky)
  const owners = o => ids.filter(id => REC[id].scene.has(o)), engine = {}, top = [];
  for (const o of g.scene.children) if (g.FAR_SQUARES.includes(o)) top.push(...o.children); else top.push(o);
  for (const o of top) { const w = owners(o); if (w.length > 1) bad('scene object in ' + w.join(' and ')); if (!w.length) { const k = o.type + (o.name ? ' ' + o.name : '') + (o.geometry ? ' ' + o.geometry.type : ''); engine[k] = (engine[k] ?? 0) + 1; } }
  const attached = o => { for (let p = o; p; p = p.parent) if (p === g.scene) return true; return false; };
  for (const id of ids) for (const o of REC[id].scene) if (!attached(o)) bad(id + ' holds an object no longer in the scene');
  out.engine = engine;
  // 'shared' (built for several pieces at once) stays empty: such a thing is split a piece each (world/build: byPiece,
  // squares' by); what must stay built whichever pieces are is core's (always built) or no piece's (the engine's)
  const sh = REC.shared, left = sh.scene.size + sh.solids.length / 4 + [sh.poles, sh.pools, sh.glows, sh.trees].flat().length;
  if (left) bad("'shared' holds " + sh.scene.size + ' objects and ' + (left - sh.scene.size) + ' solids, lamps or tree ranges: split them a piece each');
  // each place's objects inside its box (by their middles) - or, one reaching out past it (a town's sea and river), out
  // of sight wherever the piece may not be built: no triangle of it within SEEN (2.4 km, the fog's end at the Far view) of
  // a road over BUILD (6 km, the streaming's build radius) from its box. Else a warning
  const box = new T.Box3(), mid = new T.Vector3(), BUILD = 6000, SEEN = 2400;
  const boxD = (b, x, z) => Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - z, 0, z - b[3]));
  const segD = (px, pz, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l)) : 0; return Math.hypot(px - ax - t * dx, pz - az - t * dz); };
  const triD = (px, pz, [ax, az, bx, bz, cx, cz]) => { const s = (x1, z1, x2, z2) => (px - x2) * (z1 - z2) - (x1 - x2) * (pz - z2), d1 = s(ax, az, bx, bz), d2 = s(bx, bz, cx, cz), d3 = s(cx, cz, ax, az);
    return (d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0) ? Math.min(segD(px, pz, ax, az, bx, bz), segD(px, pz, bx, bz, cx, cz), segD(px, pz, cx, cz, ax, az)) : 0; };
  const seen = (o, p) => { // the nearest a road over BUILD from p's box comes to o's triangles (a plain mesh's; else its box's middle: Infinity, unchecked)
    if (!o.isMesh || o.isInstancedMesh) return 0;
    const pos = o.geometry.attributes.position, ix = o.geometry.index, v = new T.Vector3(), tris = [];
    o.updateWorldMatrix(true, false);
    for (let k = 0, n = ix ? ix.count : pos.count; k < n; k += 3) { const t = []; for (let j = 0; j < 3; j++) { v.fromBufferAttribute(pos, ix ? ix.getX(k + j) : k + j).applyMatrix4(o.matrixWorld); t.push(v.x, v.z); } tris.push(t); }
    let m = Infinity;
    for (const r of g.ROADS) if (r.piece !== p.id) for (let i = 0; i <= r.N; i += 3) { const q = r.P[i], d = boxD(p.box, q.x, q.z); if (d > BUILD && d < BUILD + SEEN + 30000) for (const t of tris) m = Math.min(m, triD(q.x, q.z, t)); }
    return m;
  };
  out.reaching = [];
  for (const p of PIECES) if (p.kind === 'town' || p.kind === 'square' || p.kind === 'ring') for (const o of REC[p.id].scene) {
    box.setFromObject(o); if (box.isEmpty()) continue; box.getCenter(mid); if (g.inBox(p.box, mid.x, mid.z)) continue;
    const m = seen(o, p), what = p.id + ': a ' + o.type + ' at ' + Math.round(mid.x) + ', ' + Math.round(mid.z) + ' reaching past its box (' + Math.round(box.max.x - box.min.x) + ' x ' + Math.round(box.max.z - box.min.z) + ' m)';
    if (m < SEEN) warn(what + ', ' + Math.round(m) + ' m from a road over ' + BUILD / 1000 + ' km from its box'); else out.reaching.push(what + ': ' + Math.round(m / 100) / 10 + ' km from any road over ' + BUILD / 1000 + ' km out');
  }
  // the table
  const span = rs => rs.reduce((a, [x, y]) => a + y - x, 0), meas = new Map((out.measured ?? []).map(m => [m.id, m]));
  out.table = ids.map(id => { const p = PIECES.find(q => q.id === id), m = measure([...REC[id].scene], id), t = meas.get(id) ?? { tris: 0, bytes: 0, objects: 0 };
    return { id, kind: p?.kind ?? 'shared', box: p?.box.map(Math.round), roads: p?.roads.length ?? 0, km: +((p?.roads ?? []).reduce((a, r) => a + r.N * 3, 0) / 1000).toFixed(1), solids: cellsOf(REC[id].solids), poles: span(REC[id].poles), pools: span(REC[id].pools), glows: span(REC[id].glows), trees: span(REC[id].trees), objects: REC[id].scene.size, tris: m.tris + t.tris, mb: +((m.bytes + t.bytes) / 2 ** 20).toFixed(1), tilesMb: +(t.bytes / 2 ** 20).toFixed(1) }; });
  out.shared = [...REC.shared.scene].map(o => { box.setFromObject(o); const m = measure([o]); return { type: o.type, geometry: o.geometry?.type, children: o.children.length, tris: m.tris, mb: +(m.bytes / 2 ** 20).toFixed(2), x: [Math.round(box.min.x), Math.round(box.max.x)], z: [Math.round(box.min.z), Math.round(box.max.z)] }; });
  out.runOwn = ['karak', 'johor'].filter(run => REC[run]).flatMap(run => [...REC[run].scene].map(o => { box.setFromObject(o); const m = measure([o]); return { run, type: o.type, tris: m.tris, mb: +(m.bytes / 2 ** 20).toFixed(2), x: [Math.round(box.min.x), Math.round(box.max.x)], z: [Math.round(box.min.z), Math.round(box.max.z)] }; }));
  out.teleports = g.TELEPORTS.map((t, n) => [n, t[0], t[5]]); out.pits = g.PITS.map(p => [p.at, p.piece]);
  for (const [n, name, id] of out.teleports) if (g.TELEPORTS[n][2] && !ids.includes(id)) bad('teleport ' + n + ' ' + name + ': no piece'); // (another country's has no spot here)
  delete out.measured;
  return out; })()` });
const res = r.result?.value ?? { problems: ['EVAL ' + (r.exceptionDetails?.exception?.description ?? JSON.stringify(r)).slice(0, 600)] };
res.problems.push(...problems);
if (OUT) fs.writeFileSync(OUT, JSON.stringify(res, null, 1));
const pad = (v, n) => String(v).padStart(n);
console.log('piece'.padEnd(16) + ['roads', 'km', 'solids', 'poles', 'pools', 'glows', 'trees', 'objects', 'tris', 'MB', 'tiles MB'].map((h, k) => pad(h, [6, 7, 8, 7, 7, 7, 7, 8, 10, 7, 9][k])).join(''));
for (const t of res.table ?? []) console.log(t.id.padEnd(16) + [t.roads, t.km, t.solids, t.poles, t.pools, t.glows, t.trees, t.objects, t.tris, t.mb, t.tilesMb].map((v, k) => pad(v, [6, 7, 8, 7, 7, 7, 7, 8, 10, 7, 9][k])).join(''));
const sum = k => (res.table ?? []).reduce((a, t) => a + t[k], 0), shared = res.table?.find(t => t.id === 'shared'), runs = (res.table ?? []).filter(t => t.kind === 'run');
if (res.table) console.log(`shared: ${shared.objects} objects, ${shared.tris} tris, ${shared.mb} MB of ${sum('tris')} tris, ${sum('mb').toFixed(1)} MB; the runs' own (spanning their places): ${runs.map(t => `${t.id} ${t.objects} objects, ${t.mb} MB`).join(', ')}`);
console.log(JSON.stringify({ roads: res.roads, solids: res.solids, poles: res.poles, pools: res.pools, glows: res.glows, trees: res.trees, engine: res.engine, allTiles: res.allTiles }));
for (const w of res.reaching ?? []) console.log('ok  ', w);
for (const w of res.warnings ?? []) console.log('warn', w);
for (const p of res.problems) console.log('PROBLEM', p);
const ok = !res.problems.length;
console.log(ok ? 'pieces: ok' : `pieces: ${res.problems.length} problem(s)`);
quit();
process.exit(ok ? 0 : 1);
