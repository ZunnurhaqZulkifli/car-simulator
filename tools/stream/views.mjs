// node tools/stream/views.mjs <out dir> - drive.html at fixed views, to hold a change to how the world is split into
// pieces to "looks and runs the same" (the scene's shape may change: more, smaller meshes):
//   built   the world as built, before the first frame (every piece's object, the far squares' too): objects,
//           triangles in all, and triangles per material - by its id, so the same materials made in the same order
//   views   per view - a teleport (or a spot on a road), the car set down there - with the page's own camera: frame
//           time (uncapped: mean, p95 over MS), draw calls and triangles drawn (medians), objects in the scene; then a
//           shot from a fixed camera behind and above the spot, of the world only (no piece's - the car, the traffic,
//           smoke - hidden; the clock, the ferris wheel, the SkyWay, the traffic lights and the headlights held; the
//           run's tiles exactly those in reach): <view>.png, and its pixels as <view>.rgba.gz. The first, bay: the start
//           bay in the basement, before any teleport, drawn as the page draws it there (drawWorld: what's down there,
//           INDOORS) from its own camera
// A view of a place in another country (?country=, QUERY) is left out: 'not in this country'.
// NIGHT=1 the views again at 21:00 (lamps, pools, halos, glints, the lights' glows lit). ROOT=<public dir> serves
// drive.html and js/drive/** from there (default: this checkout's public/), the rest from http://sim-app.test. MS (4000),
// SETTLE (5000) ms per view. ONLY=home,ring: those views. QUERY='&stream=0': more of the page's query.
// node tools/stream/views.mjs compare <a dir> <b dir> - what differs: built (exactly), each shot's pixels (how many
// differ, by how much), frame time and draw calls side by side.
// SAFE: ?test_drive=1; Math.random seeded; every non-GET answered here (never sent); sendBeacon and the pad relay
// (:8765, :8766) stubbed; headless Chrome (Metal, --mute-audio, a fresh profile in TMPDIR, killed on exit).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { modulesJs } from '../modular/stage.mjs';

if (process.argv[2] === 'compare') {
  const [a, b] = process.argv.slice(3), A = JSON.parse(fs.readFileSync(path.join(a, 'views.json'))), B = JSON.parse(fs.readFileSync(path.join(b, 'views.json')));
  let bad = 0;
  const same = (what, x, y) => { const ok = JSON.stringify(x) === JSON.stringify(y); if (!ok) bad++; console.log(`${ok ? 'same' : 'DIFF'} ${what}: ${JSON.stringify(x)}${ok ? '' : ' -> ' + JSON.stringify(y)}`); };
  same('built triangles', A.built.tris, B.built.tris);
  same('built materials', Object.keys(A.built.perMaterial).length, Object.keys(B.built.perMaterial).length);
  const mats = new Set([...Object.keys(A.built.perMaterial), ...Object.keys(B.built.perMaterial)]), off = [...mats].filter(k => A.built.perMaterial[k] !== B.built.perMaterial[k]);
  same('triangles per material (materials that differ)', off.map(k => [k, A.built.perMaterial[k], B.built.perMaterial[k]]), []);
  console.log(`objects built: ${A.built.objects} -> ${B.built.objects} (${B.built.objects - A.built.objects >= 0 ? '+' : ''}${B.built.objects - A.built.objects}), meshes ${A.built.meshes} -> ${B.built.meshes}, instanced ${A.built.instanced} -> ${B.built.instanced}, points ${A.built.points} -> ${B.built.points}, top-level ${A.built.children} -> ${B.built.children}`);
  console.log('\nview              ms        p95        calls        tris drawn            objects     pixels off (>2 / >8 levels of 255), max');
  for (const [name, v] of Object.entries(A.views)) {
    const w = B.views[name];
    if (!w) { bad++; console.log(name, 'MISSING in', b); continue; }
    const pa = zlib.gunzipSync(fs.readFileSync(path.join(a, name + '.rgba.gz'))), pb = zlib.gunzipSync(fs.readFileSync(path.join(b, name + '.rgba.gz')));
    let n2 = 0, n8 = 0, max = 0;
    if (pa.length !== pb.length) n2 = n8 = Infinity;
    else for (let k = 0; k < pa.length; k += 4) { const d = Math.max(Math.abs(pa[k] - pb[k]), Math.abs(pa[k + 1] - pb[k + 1]), Math.abs(pa[k + 2] - pb[k + 2])); if (d > 2) n2++; if (d > 8) n8++; if (d > max) max = d; }
    const px = pa.length / 4, pct = n => (100 * n / px).toFixed(3) + '%';
    console.log(name.padEnd(14) + [`${v.ms} > ${w.ms}`, `${v.p95} > ${w.p95}`, `${v.calls} > ${w.calls}`, `${v.tris} > ${w.tris}`, `${v.objects} > ${w.objects}`].map(s => s.padStart(11)).join(' ') + `   ${pct(n2)} / ${pct(n8)}, ${max}`);
  }
  console.log(bad ? `${bad} difference(s) in what was built` : 'built the same');
  process.exit(bad ? 1 : 0);
}

const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, '../..');
const WebSocket = createRequire(REPO + '/')('ws');
const ROOT = path.resolve(process.env.ROOT || path.join(REPO, 'public')), OUT = process.argv[2], MS = +(process.env.MS || 4000), SETTLE = +(process.env.SETTLE || 5000);
if (!OUT) { console.error('usage: node tools/stream/views.mjs <out dir> | compare <a dir> <b dir>'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
// [name, teleport name - or [road, fraction along it]]: core (home, the city, Westhaven), the ring, the Karak run (two
// squares), Genting (the top, Sempah), Kuantan (its middle, the sea), the run to Johor (the city link, the E2), its towns,
// the Ring road's end looking north (where the Nordschleife's pit lane was: Germany's now)
const VIEWS = [['bay', null], ['home', 'Home'], ['city', 'City'], ['westhaven', 'Westhaven'], ['ring', 'Nordschleife'], ['karak', 'Karak toll'], ['temerloh', 'Temerloh'],
  ['genting', 'Genting Highlands'], ['sempah', 'Genting Sempah'], ['kuantan', 'Kuantan'], ['teluk', 'Teluk Cempedak'], ['sungai-besi', 'Sungai Besi toll'],
  ['e2', ['E2', 0.45]], ['melaka', 'Melaka'], ['batu-pahat', 'Batu Pahat'], ['johor-bahru', 'Johor Bahru'], ['ring-road', ['NA', 0.97]]].filter(([n]) => !process.env.ONLY || process.env.ONLY.split(',').includes(n));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const port = 9300 + Math.floor(Math.random() * 600), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'views-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`,
  '--use-angle=metal', '--enable-gpu', '--disable-gpu-vsync', '--disable-frame-rate-limit', '--window-size=1280,720', '--force-device-scale-factor=1',
  '--mute-audio', '--no-first-run', '--disable-features=LocalNetworkAccessChecks', 'about:blank'], { stdio: 'ignore' });
let gone = false;
const quit = () => { if (gone) return; gone = true; try { chrome.kill('SIGKILL'); } catch {} try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} };
process.on('exit', quit);
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { quit(); process.exit(1); });
process.on('uncaughtException', e => { console.error(e); quit(); process.exit(1); });
setTimeout(() => { console.error('views timed out'); quit(); process.exit(1); }, 900e3).unref();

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
// the world as built: taken at the first frame (before it runs), every piece's object - the world, not the car or traffic
function BUILT(g) {
  const per = {}, top = [];
  let objects = 0, meshes = 0, instanced = 0, points = 0, tris = 0;
  for (const o of g.scene.children) if (g.FAR_SQUARES.includes(o)) top.push(...o.children); else if (g.ownerOf(o)) top.push(o);
  for (const o of top) o.traverse(c => {
    objects++;
    if (c.isInstancedMesh) instanced++; else if (c.isMesh) meshes++; else if (c.isPoints) points++;
    if (!c.isMesh || !c.geometry) return;
    const n = (c.geometry.index ? c.geometry.index.count : c.geometry.attributes.position.count) / 3 * (c.isInstancedMesh ? c.count : 1);
    tris += n;
    for (const m of [c.material].flat()) per[m.id + ' ' + m.type] = (per[m.id + ' ' + m.type] ?? 0) + n;
  });
  return { objects, meshes, instanced, points, children: g.scene.children.length, tris: Math.round(tris), perMaterial: per };
}
await send('Runtime.enable'); await send('Page.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  navigator.sendBeacon = () => true;
  const W = window.WebSocket; window.WebSocket = function (u, p) { if (/:876[56]/.test(String(u))) return { readyState: 3, send() {}, close() {}, addEventListener() {} }; return new W(u, p); };
  { let s = 20261130; Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  if (window === window.top) { const raf = window.requestAnimationFrame; window.requestAnimationFrame = function (cb) { return raf.call(this, t => { if (!window.__built && window.__dbg) { try { window.__built = (${BUILT.toString()})(window.__dbg); } catch (e) { window.__built = { error: String(e) }; } } cb(t); }); }; }
` });
await send('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] });
await send('Page.navigate', { url: 'http://sim-app.test/drive.html?car=x1&test_drive=1&hour=12&season=summer&sky=clear' + (process.env.QUERY ?? '') });
const ev = async (expr, wait = true) => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: wait }); if (r.exceptionDetails) throw new Error(expr.slice(0, 80) + ': ' + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)); return r.result?.value; };
let ready = false;
for (let i = 0; i < 160 && !ready; i++) { await sleep(500); ready = await ev('!!window.__dbg && !!window.__built').catch(() => false); }
if (!ready) { console.log('NOT READY', problems); process.exit(1); }
await sleep(3000);
const result = { built: await ev('window.__built'), views: {} };
await ev('(() => { const w = __dbg.weather; w.run = false; w.live = false; w.hour = 12; return 0; })()'); // (the clock held)
const spotOf = async v => ev(`(() => { const g = __dbg, v = ${JSON.stringify(v)};
  if (!v) return null;
  if (typeof v === 'string') return g.TELEPORTS.find(t => t[0] === v)[2] ?? 'away'; // (another country's: no spot here)
  if (!g[v[0]]) return 'away';
  const r = g[v[0]], i = Math.floor(r.N * v[1]), p = r.P[i], q = r.P[i + 1];
  return { x: p.x, y: p.y, z: p.z, heading: Math.atan2(q.x - p.x, q.z - p.z) }; })()`);
const frames = () => ev(`new Promise(res => { const g = __dbg, d = [], calls = [], tris = []; let last = performance.now(); const t0 = last;
  const med = a => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
  const f = now => { d.push(now - last); last = now; calls.push(g.renderer.info.render.calls); tris.push(g.renderer.info.render.triangles);
    if (now - t0 < ${MS}) requestAnimationFrame(f); else { d.shift(); d.sort((a, b) => a - b); let objects = 0; g.scene.traverse(() => objects++);
      res({ ms: +(d.reduce((a, b) => a + b, 0) / d.length).toFixed(2), p95: +d[Math.floor(d.length * 0.95)].toFixed(2), n: d.length, calls: med(calls), tris: med(tris), objects }); } };
  requestAnimationFrame(f); })`);
// the shot: all in one task (the frame loop can't run in between), then the page's own state back
const shot = (s, hour) => ev(`(async () => { const g = __dbg, T = g.THREE, cam = g.camera, s = ${JSON.stringify(s)}, view = g.gfx.view;
  const was = { pos: cam.position.clone(), q: cam.quaternion.clone(), fov: cam.fov };
  if (s) { const fx = Math.sin(s.heading), fz = Math.cos(s.heading); cam.position.set(s.x - fx * 14, s.y + 6, s.z - fz * 14); cam.fov = 65; cam.updateProjectionMatrix(); cam.lookAt(s.x + fx * 60, s.y + 1.5, s.z + fz * 60); }
  else { const r = (v, n) => +v.toFixed(n); cam.position.set(r(cam.position.x, 2), r(cam.position.y, 2), r(cam.position.z, 2)); cam.quaternion.set(r(cam.quaternion.x, 5), r(cam.quaternion.y, 5), r(cam.quaternion.z, 5), r(cam.quaternion.w, 5)).normalize(); } // (the bay: the page's camera as it settled, rounded)
  cam.updateMatrixWorld();
  for (const [run, R] of [[g.KARAK_TILES, g.RUNS.karak], [g.JOHOR_TILES, g.RUNS.johor]].filter(([run]) => run)) { // (the run's tiles: exactly those within reach of this camera)
    for (const key of [...run.built.keys()]) { const ti = Math.floor(key / 4096), tj = key - ti * 4096; if (Math.hypot(R.x0 + (ti + 0.5) * R.W - cam.position.x, R.z0 + (tj + 0.5) * R.W - cam.position.z) >= 2700 * view) run.drop(key); }
    for (let n = 0; n < 500; n++) { const k = run.built.size; run.tick(); if (run.built.size === k) break; }
  }
  for (const f of g.FAR_SQUARES) f.visible = f.userData.box.distanceToPoint(cam.position) < 4000 * view;
  g.weather.hour = ${hour}; g.skyTick(0);
  const lights = g.headlights.map(l => l.intensity); g.headlights.forEach(l => (l.intensity = 0)); g.glintTick();
  g.FERRIS.a = 0; g.turnFerris(0); if (g.SKYWAY) g.SKYWAY.at = 0; g.turnSkyway(0); // (the SkyWay: built while Genting is, streamed)
  for (const J of g.SIGNALS) { J.ph = 0; J.s = 0; J.t = 0; J.st[0] = J.st[1] = 9; }
  g.signalsTick(1e-6, ${hour} > 19 || ${hour} < 6);
  const hid = []; // (no piece's: the car, the traffic, smoke, rain - hidden, its lights kept: the same shaders)
  for (const o of g.scene.children) if (!o.isLight && !g.FAR_SQUARES.includes(o) && !g.ownerOf(o)) o.traverse(c => { if (c.visible && (c.isMesh || c.isPoints || c.isSprite || c.isLine)) hid.push(c), c.visible = false; });
  const indoors = !s && !g.seesOut(); // (the bay: whether only what's down there was drawn)
  if (s) g.renderer.render(g.scene, cam); else g.drawWorld();
  const gl = g.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const png = g.renderer.domElement.toDataURL('image/png');
  for (const c of hid) c.visible = true;
  g.headlights.forEach((l, n) => (l.intensity = lights[n]));
  cam.position.copy(was.pos); cam.quaternion.copy(was.q); cam.fov = was.fov; cam.updateProjectionMatrix();
  const gz = await new Response(new Blob([px]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer(), b = new Uint8Array(gz); let bin = '';
  for (let k = 0; k < b.length; k += 0x8000) bin += String.fromCharCode.apply(null, b.subarray(k, k + 0x8000));
  return { indoors, png, rgba: btoa(bin), w, h, tiles: [g.KARAK_TILES?.built.size ?? 0, g.JOHOR_TILES?.built.size ?? 0] }; })()`);
for (const night of process.env.NIGHT ? [false, true] : [false]) for (const [name, v] of VIEWS) {
  const s = await spotOf(v), key = name + (night ? '-night' : '');
  if (s === 'away') { console.log(key.padEnd(18), 'not in this country'); continue; } // (another country's place)
  if (!s && night) continue; // (the bay: by day only - it's the same down there)
  await ev(`(__dbg.weather.hour = ${night ? 21 : 12}, ${s ? `__dbg.teleport(${JSON.stringify(s)})` : 0}, 0)`);
  await sleep(SETTLE);
  const f = await frames(), p = await shot(s, night ? 21 : 12);
  fs.writeFileSync(path.join(OUT, key + '.png'), Buffer.from(p.png.split(',')[1], 'base64'));
  fs.writeFileSync(path.join(OUT, key + '.rgba.gz'), Buffer.from(p.rgba, 'base64'));
  result.views[key] = { ...f, size: [p.w, p.h], tiles: p.tiles, ...(s ? {} : { indoors: p.indoors }) };
  console.log(key.padEnd(18), JSON.stringify(result.views[key]));
}
result.problems = [...new Set(problems)];
fs.writeFileSync(path.join(OUT, 'views.json'), JSON.stringify(result, null, 1));
console.log('built', JSON.stringify({ ...result.built, perMaterial: Object.keys(result.built.perMaterial ?? {}).length + ' materials' }));
for (const p of result.problems) console.log('PROBLEM', p);
console.log('wrote', OUT);
quit();
process.exit(0);
