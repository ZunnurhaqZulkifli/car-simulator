// node tools/countries/probe.mjs [out.json] - the countries (world/country.js: one pack a page load), headless:
//   de        ?country=de boots clean - no console error, exception or failed self-check; the country's own pack only: no
//             Malaysian module or data fetched (the network log: js/drive/roads/ but core, cells and pieces;
//             js/drive/world/ but the engine's; countries/my/; physics/checks.js; js/karak.js, js/johor.js, the
//             runs' lands), and its start: the Nordschleife's pit lane outside the team garage
//   side      Germany's traffic keeps right: every NPC on the Nordschleife its own way round, after 30 s of driving every
//             one in its slow lane right of the centre line and every one passing left of it
//   lap       a lap of the Nordschleife timed: the car slid along the track, from behind the start line round to it
//             again - the lap timer shows, a lap is done (its time on the board, the car's best kept); then a lap driven on
//             the page's own physics (move: the tyres, the collisions), a pure-pursuit driver at each bend's traffic
//             speed - round, hitting nothing, on the track all the way
//   tp        a flight's landing (?at=tp<n>, state.js): ?country=de&at=tp3 at the Nordschleife's pits, ?at=tp7 there (a
//             Malaysian teleport) at Germany's start; ?country=my&at=tp7 at home's drive, ?at=tp2 (Germany's) at
//             Malaysia's start (the basement)
//   my        Malaysia's own pack: nothing of Germany's fetched, the Nordschleife's two teleports Germany's
// BOOT=<n>: only boot n times each - Malaysia, Germany, and Malaysia from MASTER (another checkout's public/), in turn
// - the first frame's time since navigation, JS heap and GPU geometries / textures then.
// ROOT=<public dir> serves drive.html and js/drive/** from there (default this checkout's public/), the rest from
// http://sim-app.test. SAFE: ?test_drive=1; every non-GET answered here (never sent); sendBeacon and the pad relay
// (:8765, :8766) stubbed; headless Chrome (Metal, --mute-audio, a fresh profile in TMPDIR, killed on exit). Exits 1 on
// a failed check. Not with another probe running (boot times).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { modulesJs } from '../modular/stage.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, '../..');
const WebSocket = createRequire(REPO + '/')('ws');
const ROOT = path.resolve(process.env.ROOT || path.join(REPO, 'public')), OUT = process.argv[2], BOOT = +(process.env.BOOT || 0), MASTER = process.env.MASTER;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8' };
const HOOK = ['renderer.setAnimationLoop(() => {', 'renderer.setAnimationLoop(() => { window.__boot ??= { t: performance.now(), heap: performance.memory.usedJSHeapSize, mem: { ...__dbg.renderer.info.memory } };'];

async function page(query, root = ROOT) {
  const port = 9300 + Math.floor(Math.random() * 600), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'countries-'));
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
  const pending = new Map(), problems = [], urls = [], send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const fulfil = (requestId, body, type, code = 200) => send('Fetch.fulfillRequest', { requestId, responseCode: code, responseHeaders: [{ name: 'Content-Type', value: type }, { name: 'Cache-Control', value: 'no-store' }], body: Buffer.from(body).toString('base64') });
  ws.on('message', async raw => {
    const m = JSON.parse(raw);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result ?? m.error); pending.delete(m.id); return; }
    if (m.method === 'Runtime.exceptionThrown') problems.push('EXC ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 300));
    if (m.method === 'Runtime.consoleAPICalled' && /error|assert/.test(m.params.type)) problems.push('console.' + m.params.type + ' ' + m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300));
    if (m.method !== 'Fetch.requestPaused') return;
    const { requestId, request } = m.params, url = new URL(request.url);
    if (url.host === 'sim-app.test') urls.push(url.pathname);
    try {
      if (request.method !== 'GET' && request.method !== 'HEAD') return fulfil(requestId, '{}', 'application/json'); // never to the server
      if (url.host === 'sim-app.test' && (url.pathname === '/drive.html' || url.pathname.startsWith('/js/drive/') || url.pathname === '/drive/modules.js' || /^\/js\/johor(\.js|-terrain\.bin)$/.test(url.pathname))) {
        if (url.pathname === '/drive/modules.js') return fulfil(requestId, modulesJs(root), TYPES['.js']);
        const file = path.join(root, url.pathname);
        if (!fs.existsSync(file)) return fulfil(requestId, 'not found', 'text/plain', 404);
        let body = fs.readFileSync(file);
        if (url.pathname === '/js/drive/loop.js') { const t = body.toString(); hooked = t.includes(HOOK[0]); body = t.replace(HOOK[0], HOOK[1]); }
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
  if (!ready || !hooked) { console.log('NOT READY', query, hooked ? '' : '(loop.js hook not found)', problems); quit(); process.exit(1); }
  return { ev, quit, problems, urls };
}

const result = {}, fails = [];
const check = (ok, what) => { console.log((ok ? 'PASS ' : 'FAIL ') + what); if (!ok) fails.push(what); };
if (BOOT) {
  const runs = [['my', '&country=my', ROOT], ['de', '&country=de', ROOT], ...(MASTER ? [['my (master)', '', path.resolve(MASTER)]] : [])], boots = Object.fromEntries(runs.map(([k]) => [k, []]));
  for (let n = 0; n < BOOT; n++) for (const [k, q, root] of runs) {
    const p = await page(q, root), b = await p.ev('window.__boot');
    boots[k].push(b); console.log(k.padEnd(12), JSON.stringify({ ms: Math.round(b.t), heapMB: Math.round(b.heap / 1e6), ...b.mem }));
    p.quit(); await sleep(1500);
  }
  const mean = (a, f) => Math.round(a.reduce((s, x) => s + f(x), 0) / a.length), median = (a, f) => a.map(f).sort((x, y) => x - y)[a.length >> 1];
  for (const [k] of runs) console.log(`${k}: first frame mean ${mean(boots[k], b => b.t)} ms, median ${median(boots[k], b => b.t)} ms (${boots[k].map(b => Math.round(b.t)).join(', ')}), heap ${mean(boots[k], b => b.heap / 1e6)} MB, geometries ${mean(boots[k], b => b.mem.geometries)}, textures ${mean(boots[k], b => b.mem.textures)}`);
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(boots, null, 1));
  process.exit(0);
}
// Malaysia's modules and data: what Germany's page must never fetch (and Malaysia's never Germany's)
const ENGINE_WORLD = new Set(['build', 'lamps', 'sites', 'merge', 'land', 'solids', 'country', 'reflectors', 'streetlights', 'stream']);
const malaysian = u => (/^\/js\/drive\/roads\//.test(u) && !/\/(core|cells|pieces)\.js$/.test(u)) || (/^\/js\/drive\/world\//.test(u) && !ENGINE_WORLD.has(u.match(/world\/([\w-]+)\.js/)?.[1])) || /^\/js\/drive\/countries\/my\//.test(u)
  || /^\/js\/drive\/physics\/checks\.js/.test(u) || /^\/js\/(karak|johor)(\.js|-terrain\.bin)/.test(u);
const german = u => /^\/js\/drive\/countries\/de\//.test(u) || /^\/js\/nordschleife\.js/.test(u);
{ // Germany
  const p = await page('&country=de'), ev = p.ev;
  await sleep(3000);
  const mods = [...new Set(p.urls.filter(u => u.startsWith('/js/')))], bad = mods.filter(malaysian);
  result.de = { modules: mods.length, malaysian: bad, problems: [...p.problems] };
  check(!p.problems.length, `?country=de boots clean (${p.problems.slice(0, 3).join(' | ') || 'no errors, exceptions or failed self-checks'})`);
  check(await ev('__dbg.country.code') === 'de' && mods.some(german), `Germany's pack loaded (${mods.filter(german).length} of its files)`);
  check(!bad.length, `no Malaysian module or data fetched (${mods.length} files from /js/: ${bad.length ? bad.join(', ') : 'none of Malaysia\'s'})`);
  const start = await ev('(() => { const g = __dbg, s = g.pitSpot(g.PITS[0]); return Math.hypot(g.state.x - s.x, g.state.z - s.z); })()');
  check(start < 1, `it starts outside the team garage on the Nordschleife's pit lane (${start.toFixed(2)} m off)`);
  // side: each NPC on the Nordschleife its own way round, most of them in the right lane once they've driven
  await sleep(30000);
  const side = await ev(`(() => { const g = __dbg, out = { n: 0, back: 0, slow: 0, slowRight: 0, fastLeft: 0, keep: g.NR.keep, oneWay: g.NR.oneWay };
    for (const n of g.npcs) { if (n.r !== g.NR) continue; out.n++; if (n.d !== 1) out.back++; if (n.k === 1) { out.slow++; if (n.o < 0) out.slowRight++; } else if (n.o > 0) out.fastLeft++; } // (o: its lane, m left of the centre line; k: 0 the fast lane, 1 the slow)
    return out; })()`);
  result.de.side = side;
  check(side.keep === -1 && side.oneWay === 1, `the Nordschleife keeps right, run its own way (keep ${side.keep}, oneWay ${side.oneWay})`);
  check(side.n > 50 && !side.back && side.slowRight === side.slow && side.fastLeft === side.n - side.slow, `its traffic keeps right: of ${side.n} NPCs, the ${side.slow} in the slow lane all right of the centre line, the ${side.n - side.slow} passing all left of it, none the wrong way round`);
  // lap: from the grid (teleport 2), slid along the track a sample at a time (the timer follows it within 30 m) round to the line again
  await ev(`(__dbg.goTo(2), 0)`); await sleep(1500);
  const lap = await ev(`new Promise(res => { const g = __dbg, R = g.NR, N = R.N; let i = (g.RIG - 3 + N) % N, k = 0;
    const f = () => { for (let s = 0; s < 3; s++) { i = (i + 1) % N; k++; } const t = R.curve.getTangentAt(i / N); Object.assign(g.state, { x: R.P[i].x + R.L[i].x * -2.4, z: R.P[i].z + R.L[i].z * -2.4, heading: Math.atan2(t.x, t.z) });
      if (k < N + 60) requestAnimationFrame(f); else setTimeout(() => res({ shown: !document.getElementById('laptime').hidden, last: document.getElementById('lap-last').textContent, best: g.lap.best[g.CAR.page], start: g.lap.start, k }), 300); };
    requestAnimationFrame(f); })`);
  result.de.lap = lap;
  check(lap.shown && lap.best > 0 && /\d:\d\d\.\d{3}/.test(lap.last), `a lap of the Nordschleife timed: the timer shows, the lap ${lap.last} on the board, the car's best kept (${lap.best?.toFixed(3)} s)`);
  // drive: a lap of the Nordschleife on the game's own physics (physics/collide.js: move - the tyres and the collisions
  // the page drives the car with), from the grid in the right lane, steered by a pure-pursuit driver at the traffic's top
  // speed for each bend (vmaxOf): round to the line again, hitting nothing (the NPCs set aside), on the track all the way
  const drive = await ev(`(() => { const g = __dbg, R = g.NR, N = R.N, v = g.vmaxOf(R, 1), o = -2.4, dt = 1 / 60, near = g.npcNear.splice(0);
    const lane = j => ({ x: R.P[j].x + R.L[j].x * o, z: R.P[j].z + R.L[j].z * o });
    let i = (g.RIG - 3 + N) % N, went = 0, hits = 0, off = 0, k = 0, d = 0;
    const s = lane(i), t0 = R.curve.getTangentAt(i / N), c = { x: s.x, z: s.z, heading: Math.atan2(t0.x, t0.z), speed: 10, steer: 0, hit: 0 };
    for (; k < 600000 && went < N; k++) {
      let best = Infinity, bi = i; for (let m = 0; m < 12; m++) { const j = (i + m) % N, p = lane(j), e = (p.x - c.x) ** 2 + (p.z - c.z) ** 2; if (e < best) best = e, bi = j; }
      went += (bi - i + N) % N; i = bi;
      const p = lane((i + Math.max(4, Math.round(c.speed * 0.6 / 3))) % N); let err = Math.atan2(p.x - c.x, p.z - c.z) - c.heading;
      err = Math.atan2(Math.sin(err), Math.cos(err));
      c.speed = Math.min(v[i] * 0.9, 45); c.hit = 0;
      const x0 = c.x, z0 = c.z;
      g.move(c, Math.max(-1, Math.min(1, err * 2.5)), dt);
      d += Math.hypot(c.x - x0, c.z - z0);
      if (c.hit) hits++;
      if (k % 10 === 0 && !g.onRoad(c.x, c.z).on) off++;
    }
    g.npcNear.push(...near);
    return { lapped: went >= N, km: +(d / 1000).toFixed(2), minutes: +(k * dt / 60).toFixed(1), kmh: Math.round(d / (k * dt) * 3.6), hits, off }; })()`);
  result.de.drive = drive;
  check(drive.lapped && !drive.hits && !drive.off, `a lap of the Nordschleife driven on the page's own physics: ${drive.km} km in ${drive.minutes} min (${drive.kmh} km/h), ${drive.hits} hits, ${drive.off} steps off the track`);
  p.quit(); await sleep(1500);
}
{ // a flight's landing in each, and Malaysia's own pack
  for (const [q, want, what] of [['&country=de&at=tp3', 'pits', "?country=de&at=tp3: at the Nordschleife's pits"], ['&country=de&at=tp7', 'start', '?country=de&at=tp7 (Malaysia\'s Home): Germany\'s start'],
    ['&country=my&at=tp7', 'home', "?country=my&at=tp7: at home's drive"], ['&country=my&at=tp2', 'basement', "?country=my&at=tp2 (Germany's Nordschleife): Malaysia's start, the basement"]]) {
    const p = await page(q), ev = p.ev;
    const at = await ev(`(() => { const g = __dbg, d = s => Math.hypot(g.state.x - s.x, g.state.z - s.z);
      return { pits: g.TP_SPOTS[1] && d(g.TP_SPOTS[1][2]), start: g.PITS[0] && d(g.pitSpot(g.PITS[0])), home: g.HOME_SPOT && d(g.HOME_SPOT), basement: g.startUg ? 0 : null, code: g.country.code }; })()`);
    check(!p.problems.length && at[want] !== null && at[want] < 1, what + ` (${JSON.stringify(at)})`);
    if (q === '&country=my&at=tp7') {
      const mods = [...new Set(p.urls.filter(u => u.startsWith('/js/')))], de = mods.filter(german);
      const tp = await ev(`__dbg.TELEPORTS.map((t, n) => [n, t[0], !!t[2], t[3]]).filter(t => !t[2])`);
      check(!de.length, `Malaysia fetches nothing of Germany's (${mods.length} files from /js/${de.length ? ': ' + de.join(', ') : ''})`);
      check(JSON.stringify(tp) === JSON.stringify([[2, 'Nordschleife', false, 'de'], [3, 'Nordschleife pits', false, 'de']]), `in Malaysia the Nordschleife's two teleports are Germany's: ${JSON.stringify(tp)}`);
      result.my = { modules: mods.length, german: de };
    }
    p.quit(); await sleep(1500);
  }
}
if (OUT) fs.writeFileSync(OUT, JSON.stringify(result, null, 1));
console.log(fails.length ? `${fails.length} FAILED` : 'all passed');
process.exit(fails.length ? 1 : 0);
