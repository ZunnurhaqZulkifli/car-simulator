// node tools/ugpark/hide.mjs <out dir> - the basement drawn without the outdoors (loop.js drawWorld): the draw calls in
// the start bay, then a drive down from the drive outside through the garage, down the first ramp, round the top level
// and down the next to the level below - and the same back up - in the chase view and from the seat (the car set along
// the path each frame, 0.25 m a frame). Each frame the outdoors is left out, it's drawn again with everything and the
// two compared pixel for pixel (any difference: exit 1); every 350 ms a screenshot (<out>/<view>-<way>-<frame>.jpg).
// The car smokes all the way, as the page makes it - exhaust puffs, fumes off the engine's lid, tyre smoke at a rear
// wheel - so its smoke is there to be left out (a run where one of the three is never in a compared frame's view: exit
// 1); and everything in INDOORS has to be one of the scene's own children, as drawWorld looks for it (strays: exit 1).
// On a page without drawWorld (master before it) it records the draw calls and the screenshots only, to set beside.
// Headless Chrome (--mute-audio, a fresh profile, killed on exit), ROOT's drive.html + js/drive/** (default this
// checkout's public/), the rest from http://sim-app.test; ?test_drive=1, every non-GET answered here (never sent), the
// pad relay (:8765, :8766) stubbed. HOUR (12), CAR (x1).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { modulesJs } from '../modular/stage.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, '../..');
const WebSocket = createRequire(REPO + '/')('ws');
const ROOT = path.resolve(process.env.ROOT || path.join(REPO, 'public')), OUT = path.resolve(process.argv[2] || 'hide-probe');
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const port = 9300 + Math.floor(Math.random() * 600), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ug-hide-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`,
  '--use-angle=metal', '--enable-gpu', '--window-size=1280,800', '--force-device-scale-factor=1', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
  '--no-first-run', '--disable-features=LocalNetworkAccessChecks', 'about:blank'], { stdio: 'ignore' });
let gone = false;
const quit = () => { if (gone) return; gone = true; try { chrome.kill('SIGKILL'); } catch {} try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} };
process.on('exit', quit);
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { quit(); process.exit(1); });
process.on('uncaughtException', e => { console.error(e); quit(); process.exit(1); });
setTimeout(() => { console.error('hide probe timed out'); quit(); process.exit(1); }, 900e3).unref();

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
  if (window === window.top) { let last; const raf = window.requestAnimationFrame; window.requestAnimationFrame = function (cb) { return raf.call(this, t => { if (t !== last) last = t, window.__beforeFrame?.(); cb(t); }); }; } // (once a frame, before the frame loop)
` });
await send('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] });
await send('Page.navigate', { url: `http://sim-app.test/drive.html?car=${process.env.CAR || 'x1'}&test_drive=1&hour=${process.env.HOUR || 12}&season=summer&sky=clear` });
const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(expr.slice(0, 80) + ': ' + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)); return r.result?.value; };
let ready = false;
for (let i = 0; i < 160 && !ready; i++) { await sleep(500); ready = await ev('!!window.__dbg && !!document.querySelector("iframe")?.contentWindow?.CarTune?.on').catch(() => false); }
if (!ready) { console.log('NOT READY', problems); process.exit(1); }
await sleep(6000);
const result = { hide: await ev('typeof __dbg.drawWorld === "function"'), seqs: {} };
// what's in INDOORS but not a child of the scene (the trailer of a car without one aside), counted by kind
result.strays = result.hide ? await ev(`(() => { const g = __dbg, n = {}; for (const o of g.INDOORS) if (o.parent !== g.scene && (o !== g.trailer || g.rig)) { const k = o.type ?? '{' + Object.keys(o) + '}'; n[k] = (n[k] || 0) + 1; } return n; })()`) : {};
result.bay = await ev(`new Promise(res => setTimeout(() => res({ calls: __dbg.renderer.info.render.calls, tris: __dbg.renderer.info.render.triangles, programs: __dbg.renderer.info.programs.length, hidden: __dbg.seesOut ? !__dbg.seesOut() : null }), 300))`);
// the path, as [x, z, heading] every 0.25 m: down from the drive through the garage, the first ramp, round onto the top
// level, up it, round onto the next ramp, down it, round onto the level below; up is the same backwards
await ev(`(() => {
  const g = __dbg, { x0, x1, x2, z0, z1 } = g.UG, lane = g.HOME.x, deck = (x1 + x2) / 2, mid = (lane + deck) / 2, rad = (deck - lane) / 2, pts = [];
  const line = (ax, az, bx, bz) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.25); for (let i = 0; i < n; i++) pts.push([ax + (bx - ax) * i / n, az + (bz - az) * i / n]); };
  const turn = (cz, from, to) => { const n = Math.ceil(Math.PI * rad / 0.25); for (let i = 0; i < n; i++) { const a = from + (to - from) * i / n; pts.push([mid + rad * Math.cos(a), cz + rad * Math.sin(a)]); } };
  line(lane, g.HOME.z + 25, lane, z0 + 6.5); turn(z0 + 6.5, Math.PI, 2 * Math.PI); line(deck, z0 + 6.5, deck, z1 - 6.5); turn(z1 - 6.5, 0, Math.PI); line(lane, z1 - 6.5, lane, z0 + 6.5); turn(z0 + 6.5, Math.PI, 2 * Math.PI); line(deck, z0 + 6.5, deck, z0 + 15);
  const head = p => p.map(([x, z], i) => { const [bx, bz] = p[Math.min(i + 1, p.length - 1)], [ax, az] = p[Math.max(i - 1, 0)]; return [x, z, Math.atan2(bx - ax, bz - az)]; });
  window.__paths = { down: head(pts), up: head(pts.slice().reverse()) };
  const gl = g.renderer.getContext(), a = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4), b = new Uint8Array(a.length);
  const read = px => gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const pools = [g.puffs, g.fumes, g.tyreSmoke], view = new g.THREE.Frustum(), m = new g.THREE.Matrix4();
  const shown = () => { // how many of each pool's sprites are showing in the camera's view
    g.camera.updateMatrixWorld();
    view.setFromProjectionMatrix(m.multiplyMatrices(g.camera.projectionMatrix, g.camera.matrixWorldInverse), g.THREE.WebGLCoordinateSystem, g.camera.reversedDepth);
    return pools.map(l => l.reduce((n, p) => n + (p.s.visible && view.containsPoint(p.s.position)), 0));
  };
  const smoke = i => { // every 4th frame, thin (the view stays clear to compare): a puff out of the exhaust, a fume off the lid (as the blown engine's trickle), a tyre's puff (as fx/skids.js tyres lays one)
    if (i % 4) return;
    g.puffOut(1, 0x1a1a1a, 3.5, 0.2);
    g.fume(g.ENGINE.x, g.ENGINE.y + 0.03, g.ENGINE.z, 0, 0.8, 0, 3, 0.3, 1.6, 0x84878d, 0.2, false, -0.25, 0.6);
    const q = g.tyreSmoke[i / 4 % g.tyreSmoke.length];
    g.wheels.find(w => w.position.z <= 0).getWorldPosition(q.s.position);
    q.vel.set(0, 0.5, 0); q.age = 0; q.alpha = 0.2;
  };
  window.__beforeFrame = () => { // (the frame just drawn: what it left out, then drawn both ways and compared; then the car on along the path)
    const D = window.__drive; if (!D || D.i > D.path.length) return;
    if (D.i > 0) {
      const f = { i: D.i, y: +g.state.y.toFixed(2), calls: g.renderer.info.render.calls };
      if (g.seesOut) {
        f.hidden = !g.seesOut();
        if (f.hidden) {
          g.renderer.render(g.scene, g.camera); f.full = g.renderer.info.render.calls; read(a);
          g.drawWorld(); f.calls = g.renderer.info.render.calls; read(b);
          let px = 0; for (let k = 0; k < a.length; k += 4) if (a[k] !== b[k] || a[k + 1] !== b[k + 1] || a[k + 2] !== b[k + 2] || a[k + 3] !== b[k + 3]) px++;
          f.diff = px;
          f.smoke = shown();
        }
      }
      D.rec.push(f);
    }
    if (D.i < D.path.length) { const [x, z, h] = D.path[D.i]; g.state.x = x; g.state.z = z; g.state.heading = h; smoke(D.i); }
    D.i++;
  };
  return 0; })()`);
const SMOKE = ['puffs', 'fumes', 'tyres'];
for (const view of ['chase', 'incar']) for (const way of ['down', 'up']) {
  const key = view + '-' + way;
  await ev(`(() => { const g = __dbg, [x, z, h] = __paths.${way}[0]; g.setView(${view === 'incar'}); g.teleport({ x, y: ${way === 'down' ? 0 : '-2 * g.UG.h'}, z, heading: h }); return 0; })()`);
  await sleep(2500);
  await ev(`(window.__drive = { path: __paths.${way}, i: 0, rec: [] }, 0)`);
  for (let was = -1, still = 0; ;) {
    await sleep(350);
    const at = await ev('__drive.i');
    if (at === was && ++still > 15) { console.log(JSON.stringify({ ok: false, error: 'the frame loop stopped', at, problems }, null, 1)); quit(); process.exit(1); } // (an exception in it ends it)
    if (at !== was) was = at, still = 0;
    const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 70 });
    fs.writeFileSync(path.join(OUT, `${key}-${String(at).padStart(4, '0')}.jpg`), Buffer.from(shot.data, 'base64'));
    if (at > (await ev('__drive.path.length'))) break;
  }
  const rec = await ev('__drive.rec');
  const hid = rec.filter(f => f.hidden), avg = (l, k) => l.length ? Math.round(l.reduce((s, f) => s + f[k], 0) / l.length) : null;
  result.seqs[key] = { frames: rec.length, hidden: hid.length, diffFrames: hid.filter(f => f.diff).length, maxDiff: Math.max(0, ...hid.map(f => f.diff)),
    callsHidden: avg(hid, 'calls'), callsFull: avg(hid, 'full'), callsShown: avg(rec.filter(f => !f.hidden), 'calls'),
    smoke: Object.fromEntries(SMOKE.map((k, n) => [k, hid.filter(f => f.smoke?.[n]).length])), // the hidden frames with each in view
    switches: rec.reduce((n, f, i) => n + (i > 0 && !!f.hidden !== !!rec[i - 1].hidden), 0), firstDiff: hid.find(f => f.diff) ?? null,
    track: rec.filter((f, i) => i % 20 === 0).map(f => `${f.i}:${f.y}${f.hidden ? 'H' : ''}`).join(' ') };
}
result.programs = await ev('__dbg.renderer.info.programs.length');
result.problems = problems;
result.blind = result.hide ? SMOKE.filter(k => !Object.values(result.seqs).some(s => s.smoke[k])) : []; // smoke no compared frame had in view
fs.writeFileSync(path.join(OUT, 'hide.json'), JSON.stringify(result, null, 1));
const bad = result.hide && (Object.values(result.seqs).some(s => s.diffFrames) || Object.keys(result.strays).length || result.blind.length);
console.log(JSON.stringify({ ok: !bad && !problems.length, ...result }, null, 1));
quit();
process.exit(bad || problems.length ? 1 : 0);
