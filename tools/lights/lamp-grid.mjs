// node tools/lights/lamp-grid.mjs [out.json] - nearLightsTick's lamps from its grid (glowCells) against one pass down GLOWS
// (as it was before the grid), at thousands of spots: under every third glow (0.6 to 19.5 m below, off to the side), along
// every road (decks, ramps, the basement, tunnels, the runs, the towns), the bays, the squares' edges, a reach or a
// height off a glow exactly, random spots over the world and its far ends - the same lamps in the same order (and
// distances), or it exits 1. Also: a glow pushed after load is found, and taken out again isn't; each way's ms per frame.
// Headless Chrome (--mute-audio, a fresh profile, killed on exit), ROOT's drive.html + js/drive/** (default this
// checkout's public/), the rest from http://sim-app.test; ?test_drive=1, every non-GET answered here (never sent), the
// pad relay (:8765, :8766) stubbed.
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
const port = 9300 + Math.floor(Math.random() * 600), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lamp-grid-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`,
  '--use-angle=metal', '--enable-gpu', '--window-size=1200,800', '--mute-audio', '--no-first-run', '--disable-features=LocalNetworkAccessChecks', 'about:blank'], { stdio: 'ignore' });
let gone = false;
const quit = () => { if (gone) return; gone = true; try { chrome.kill('SIGKILL'); } catch {} try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} };
process.on('exit', quit);
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { quit(); process.exit(1); });
process.on('uncaughtException', e => { console.error(e); quit(); process.exit(1); });
setTimeout(() => { console.error('lamp-grid timed out'); quit(); process.exit(1); }, 300e3).unref();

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
await send('Page.navigate', { url: 'http://sim-app.test/drive.html?car=x1&test_drive=1&hour=23&season=summer&sky=clear' });
let ready = false;
for (let i = 0; i < 160 && !ready; i++) { await sleep(500); ready = await send('Runtime.evaluate', { expression: '!!window.__dbg', returnByValue: true }).then(r => r.result?.value).catch(() => false); }
if (!ready) { console.log('NOT READY', problems); process.exit(1); }
await sleep(3000);
const r = await send('Runtime.evaluate', { returnByValue: true, expression: `(() => {
  const g = __dbg, GLOWS = g.GLOWS, c = g.car.position, keep = c.clone(), lights = g.nearLights.length;
  const idx = new Map(GLOWS.map((gl, k) => [gl, k])), ix = gl => idx.get(gl) ?? GLOWS.indexOf(gl);
  const linearBest = () => { // nearLightsTick's pass down GLOWS, as it was before the grid
    const best = [];
    for (const gl of GLOWS) {
      const dy = gl[1] - c.y;
      if (dy < 0.5 || dy > 20) continue;
      const d = Math.hypot(gl[0] - c.x, dy, gl[2] - c.z);
      if (d > gl[4]) continue;
      let n = best.length;
      while (n > 0 && best[n - 1][0] > d) n--;
      if (n > lights) continue;
      best.splice(n, 0, [d, gl]);
      if (best.length > lights + 1) best.pop();
    }
    return best;
  };
  const linear = () => linearBest().map(([d, gl]) => [ix(gl), d]);
  const grid = () => { g.nearLightsTick(1); return g.nearBest.map(([d, gl]) => [ix(gl), d]); };
  let s = 20261201; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const spots = {}, add = (k, x, y, z) => (spots[k] ||= []).push([x, y, z]);
  GLOWS.forEach((gl, k) => { if (k % 3) return; for (const dy of [0.6, 3, 10, 19.5]) { const a = rnd() * 6.283, h = rnd() * gl[4]; add('glows', gl[0] + Math.cos(a) * h, gl[1] - dy, gl[2] + Math.sin(a) * h); } });
  GLOWS.forEach((gl, k) => { if (k % 7) return; const dy = 0.5 + rnd() * 19.5, h = Math.sqrt(Math.max(0, gl[4] ** 2 - dy * dy)); // (a reach off, a height off: on the edges)
    add('edges', gl[0] + h, gl[1] - dy, gl[2]); add('edges', gl[0], gl[1] - 0.5, gl[2] - h); add('edges', gl[0], gl[1] - 20, gl[2]); add('edges', gl[0] + gl[4] + 1e-9, gl[1] - 0.5, gl[2]); });
  for (const r of g.ROADS) for (let i = 0; i <= r.N; i += 25) { const p = r.P[i]; add('roads', p.x, p.y + 0.5, p.z); add('roads', p.x + r.L[Math.min(i, r.N - 1)].x * 3, p.y + 1.2, p.z + r.L[Math.min(i, r.N - 1)].z * 3); }
  for (const b of [...g.UG_BAYS, ...g.CP_BAYS]) add('bays', b.x, b.y + 0.5, b.z);
  GLOWS.forEach((gl, k) => { if (k % 11) return; const S = g.GLOW_SQ; add('squares', Math.round(gl[0] / S) * S, gl[1] - 2, Math.round(gl[2] / S) * S); add('squares', Math.floor(gl[0] / S) * S - 1e-7, gl[1] - 2, gl[2]); });
  const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity]; for (const gl of GLOWS) lo[0] = Math.min(lo[0], gl[0]), lo[1] = Math.min(lo[1], gl[2]), hi[0] = Math.max(hi[0], gl[0]), hi[1] = Math.max(hi[1], gl[2]);
  for (let n = 0; n < 3000; n++) add('random', lo[0] - 2000 + rnd() * (hi[0] - lo[0] + 4000), -30 + rnd() * 330, lo[1] - 2000 + rnd() * (hi[1] - lo[1] + 4000));
  for (const [x, z] of [[lo[0], lo[1]], [lo[0], hi[1]], [hi[0], lo[1]], [hi[0], hi[1]], [-1e6, -1e6], [1e6, 1e6], [0, 0]]) for (const y of [-100, 0, 50]) add('far', x, y, z);
  const out = { glows: GLOWS.length, finite: GLOWS.every(gl => gl.slice(0, 5).every(Number.isFinite)), reach: g.glowReach, squares: g.glowCells.size, checked: {}, lit: {}, diffs: [] };
  const check = (k, [x, y, z]) => { c.set(x, y, z); const a = linear(), b = grid(); out.checked[k] = (out.checked[k] || 0) + 1; if (a.length) out.lit[k] = (out.lit[k] || 0) + 1;
    if (JSON.stringify(a) !== JSON.stringify(b) && out.diffs.length < 20) out.diffs.push({ k, at: [x, y, z], linear: a, grid: b }); };
  for (const [k, list] of Object.entries(spots)) for (const p of list) check(k, p);
  // a glow pushed after load (grid indexes it on the next frame), then taken out again
  const p = g.ROADS[0].P[10], extra = [p.x + 1, p.y + 4, p.z + 1, 50, 12, true];
  GLOWS.push(extra); check('pushed', [p.x, p.y + 0.5, p.z]); out.pushedFound = g.nearBest.some(([, gl]) => gl === extra);
  GLOWS.pop(); check('popped', [p.x, p.y + 0.5, p.z]); out.poppedGone = !g.nearBest.some(([, gl]) => gl === extra);
  // ms per frame each way, at the lit spots under the glows
  const lit = spots.glows.slice(0, 2000), T = f => { const t = performance.now(); for (const q of lit) c.set(...q), f(); return +((performance.now() - t) / lit.length).toFixed(4); };
  out.ms = { linear: T(linearBest), grid: T(() => g.nearLightsTick(1)) };
  c.copy(keep); g.nearLightsTick(1);
  out.total = Object.values(out.checked).reduce((a, b) => a + b, 0);
  return out; })()` });
const res = r.result?.value ?? { error: r.exceptionDetails?.exception?.description };
res.problems = problems;
if (OUT) fs.writeFileSync(OUT, JSON.stringify(res, null, 1));
const ok = !res.error && res.finite && res.diffs?.length === 0 && res.pushedFound && res.poppedGone && !problems.length;
console.log(JSON.stringify({ ok, ...res, diffs: res.diffs?.slice(0, 3) }, null, 1));
quit();
process.exit(ok ? 0 : 1);
