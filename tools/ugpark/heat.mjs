// node heat.mjs <out dir> - what the car menu costs (the 2026-11-27 "fans at the service areas" fix): drive.html in
// headless Chrome (Metal), saves / sendBeacon / pad relay stubbed, ?test_drive=1, starting in the car's basement bay.
// Scenarios: the bay (no menu, home's menu), the car menu on each tab, the pit garage's menu and Servicing, the track
// parked / with Tab / driving. Per scenario: world draws/s (renderer.render calls), rAF/s in the page and the car page,
// process CPU % (renderer, GPU, browser; SystemInfo.getProcessInfo), main-thread task / script / layout / style ms per
// second (Performance.getMetrics), timers and DOM mutations per second in each frame, running CSS animations, and the
// system GPU utilisation (ioreg - system-wide, noisy). Rows go to <out dir>/rows.json.
// UNCAPPED=1: vsync off, so frame ms = frame cost. PAGE=<file>: a staged drive.html; SVC=<file>: a staged car-service.js.
// CAR (x1). SECS (5) per scenario. ONLY=<substring>: measure only those. TRACE=<substring>: a trace of those, summarised
// per thread, plus paint / raster counts and the invalidations by node. INSPECT=1: the car page's visible DOM writes per
// second and which service parts changed. Headless runs at 60 Hz: a 120 Hz display doubles every per-frame cost.
import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const WebSocket = createRequire('/Users/zunnur/Development/projects/sim-app/')('ws');
const OUT = process.argv[2] || '.';
fs.mkdirSync(OUT, { recursive: true });
const SECS = +(process.env.SECS || 5);
const DBG = 'THREE,state,car,scene,renderer,camera,frame,carPage,keys,pad,teleport,setView,setPanel,HOME,CARS,CAR,UG,UG_BAYS,level,tankUse,carFuel,atHome,inUgBay,inShop,inPit,PITS,TELEPORTS';
const hook = ['renderer.setAnimationLoop(() => {', `window.__dbg = { ${DBG}, get panelOpen() { return panelOpen; } }; renderer.setAnimationLoop(() => {`];
const port = 9300 + Math.floor(Math.random() * 500), dir = fs.mkdtempSync('/Users/zunnur/Development/projects/sim-app/storage/framework/testing/heat-chrome-');
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`,
  '--use-angle=metal', '--enable-gpu', '--window-size=1512,982', '--force-device-scale-factor=2', ...(process.env.UNCAPPED ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : []),
  '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--no-first-run', '--disable-features=LocalNetworkAccessChecks', 'about:blank'], { stdio: 'ignore' });
const quit = () => { try { chrome.kill(); } catch {} try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} };
process.on('exit', quit);
process.on('SIGINT', () => process.exit(1));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let targets, version;
for (let i = 0; i < 50; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); break; } catch { await sleep(200); } }
const conn = async url => {
  const ws = new WebSocket(url, { maxPayload: 1 << 30 });
  await new Promise(r => ws.on('open', r));
  let id = 0; const pending = new Map(), handlers = [];
  ws.on('message', raw => { const m = JSON.parse(raw); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result ?? m.error); pending.delete(m.id); return; } for (const h of handlers) h(m); });
  return { send: (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); }), on: h => handlers.push(h) };
};
const page = await conn(targets.find(t => t.type === 'page').webSocketDebuggerUrl), browser = await conn(version.webSocketDebuggerUrl);
const send = page.send, problems = [];
let traceEvents = [], traceDone;
page.on(async m => {
  if (m.method === 'Runtime.exceptionThrown') problems.push('EXC ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text));
  if (m.method === 'Runtime.consoleAPICalled' && /error|assert/.test(m.params.type)) problems.push('console.' + m.params.type + ' ' + m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300));
  if (m.method === 'Tracing.dataCollected') traceEvents.push(...m.params.value);
  if (m.method === 'Tracing.tracingComplete') traceDone?.();
  if (m.method === 'Fetch.requestPaused' && /car-service\.js/.test(m.params.request.url)) { // SVC: a staged car-service.js
    send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/javascript' }], body: Buffer.from(fs.readFileSync(process.env.SVC, 'utf8')).toString('base64') });
    return;
  }
  if (m.method === 'Fetch.requestPaused') {
    let body;
    if (process.env.PAGE) body = fs.readFileSync(process.env.PAGE, 'utf8');
    else { const b = await send('Fetch.getResponseBody', { requestId: m.params.requestId }); body = b.base64Encoded ? Buffer.from(b.body, 'base64').toString() : b.body; }
    if (!body.includes(hook[0])) problems.push('HOOK MISSING');
    body = body.replace(hook[0], hook[1]);
    send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/html' }], body: Buffer.from(body).toString('base64') });
  }
});
await send('Runtime.enable');
await send('Page.enable');
await send('Performance.enable', { timeDomain: 'threadTicks' });
// in every frame: saves and the pad relay stubbed; rAF / timer callbacks counted by where they were set up; DOM mutations counted
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  const f = window.fetch; window.__posts = []; window.fetch = (u, o) => (o && o.method && o.method !== 'GET') ? (__posts.push(String(u)), Promise.resolve(new Response('{}', { status: 200 }))) : f(u, o);
  navigator.sendBeacon = () => true;
  const W = window.WebSocket; window.WebSocket = function (u, p) { if (String(u).includes(':8765')) return { readyState: 3, send() {}, close() {}, addEventListener() {} }; return new W(u, p); };
  (() => {
    const C = window.__cnt = { raf: 0, to: 0, iv: 0, mut: 0, sites: {} }, where = new WeakMap();
    const site = fn => { let s = where.get(fn); if (!s) { s = (new Error().stack.split('\\n')[3] || '').trim().replace(/^at /, '').replace(/https?:\\/\\/[^/]+/, '').replace(/\\?[^:)]*/, ''); where.set(fn, s); } return s; };
    const R = window.requestAnimationFrame.bind(window), T = window.setTimeout.bind(window), I = window.setInterval.bind(window);
    window.requestAnimationFrame = fn => { const k = 'raf ' + site(fn); return R(t => { C.raf++; C.sites[k] = (C.sites[k] || 0) + 1; fn(t); }); };
    window.setTimeout = (fn, ms, ...a) => { if (typeof fn !== 'function') return T(fn, ms, ...a); const k = 'to ' + site(fn); return T(() => { C.to++; C.sites[k] = (C.sites[k] || 0) + 1; fn(...a); }, ms); };
    window.setInterval = (fn, ms, ...a) => { if (typeof fn !== 'function') return I(fn, ms, ...a); const k = 'iv ' + site(fn) + ' /' + ms; return I(() => { C.iv++; C.sites[k] = (C.sites[k] || 0) + 1; fn(...a); }, ms); };
    addEventListener('DOMContentLoaded', () => new MutationObserver(l => C.mut += l.length).observe(document, { subtree: true, childList: true, attributes: true, characterData: true }));
  })();
` });
await send('Fetch.enable', { patterns: [{ urlPattern: '*drive.html*', requestStage: 'Response' }, ...(process.env.SVC ? [{ urlPattern: '*car-service.js*', requestStage: 'Request' }] : [])] });
await send('Page.navigate', { url: `http://sim-app.test/drive.html?car=${process.env.CAR || 'x1'}&test_drive=1&hour=12` });
const ev = async (expr, wait = true) => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: wait }); return r.result?.value ?? r.exceptionDetails?.exception?.description ?? r; };
for (let i = 0; i < 80 && !(await ev('!!window.__dbg')); i++) await sleep(500);
await sleep(6000);
await ev(`(() => { const w = document.querySelector('iframe')?.contentWindow; if (w?.CarAPI) for (const k of ['save', 'saveName', 'saveEngineMix']) w.CarAPI[k] = () => Promise.resolve({}); return 0; })()`);

const IF = `document.querySelector('iframe').contentWindow`;
await ev(`(() => { const R = __dbg.renderer, r = R.render.bind(R); window.__renders = 0; R.render = (a, b) => { __renders++; return r(a, b); }; return 0; })()`);
const key = (code, type, win = 'window') => `${win}.dispatchEvent(new KeyboardEvent('${type}', { code: '${code}', key: '${code === 'Escape' ? 'Escape' : code === 'Tab' ? 'Tab' : code.replace('Key', '').toLowerCase()}', bubbles: true }))`;
const tap = async (c, win) => { await ev(key(c, 'keydown', win)); await sleep(90); await ev(key(c, 'keyup', win)); };
const snapCnt = () => ev(`JSON.stringify({ top: { ...__cnt, sites: { ...__cnt.sites } }, car: { ...${IF}.__cnt, sites: { ...${IF}.__cnt.sites } } })`).then(JSON.parse);
const metrics = async () => Object.fromEntries((await send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
const procs = async () => { const r = await browser.send('SystemInfo.getProcessInfo'); const o = {}; for (const p of r.processInfo) o[p.type] = (o[p.type] || 0) + p.cpuTime; return o; };
const gpuUtil = () => { try { return +execSync(`ioreg -r -d 1 -w 0 -c IOAccelerator`).toString().match(/"Device Utilization %"=(\d+)/)[1]; } catch { return NaN; } };
const where = () => ev(`JSON.stringify({ st: [__dbg.state.x, __dbg.state.y, __dbg.state.z].map(v => +v.toFixed(1)), v: +(__dbg.state.speed * 3.6).toFixed(1), ign: __dbg.carPage.ignition, panel: __dbg.panelOpen,
  tab: ${IF}.document.querySelector('.cs-tab[aria-selected="true"]')?.dataset.tab, menus: ['home', 'shop', 'pit', 'garage'].filter(id => !document.getElementById(id).hidden), bay: !!__dbg.inUgBay(), atHome: __dbg.atHome() })`);

const rows = [];
async function measure(name) {
  if (process.env.ONLY && !name.includes(process.env.ONLY)) return;
  await sleep(1500); // settle
  const tracing = process.env.TRACE && name.includes(process.env.TRACE);
  if (tracing) { traceEvents = []; await send('Tracing.start', { categories: 'disabled-by-default-devtools.timeline.invalidationTracking,devtools.timeline,disabled-by-default-devtools.timeline,disabled-by-default-devtools.timeline.frame,viz,gpu,cc,benchmark,toplevel,blink,v8', transferMode: 'ReportEvents' }); }
  const n0 = await ev('__renders'), c0 = await snapCnt(), m0 = await metrics(), p0 = await procs(), t0 = Date.now();
  await ev(`(window.__ft = [], window.__ftl = performance.now(), (function f(now) { if (!window.__ft) return; __ft.push(now - __ftl); __ftl = now; requestAnimationFrame(f); })(performance.now()), 0)`);
  const gpus = [];
  while (Date.now() - t0 < SECS * 1000) { gpus.push(gpuUtil()); await sleep(400); }
  const ft = JSON.parse(await ev(`(() => { const d = __ft.slice(2).sort((a, b) => a - b); window.__ft = null; return JSON.stringify(d); })()`));
  const n1 = await ev('__renders'), c1 = await snapCnt(), m1 = await metrics(), p1 = await procs(), s = (Date.now() - t0) / 1000;
  if (tracing) { const done = new Promise(r => traceDone = r); await send('Tracing.end'); await done; summariseTrace(name); }
  const per = (a, b) => +((b - a) / s).toFixed(1);
  const avg = ft.reduce((a, b) => a + b, 0) / ft.length;
  const sites = side => Object.entries(c1[side].sites).map(([k, v]) => [k, per(c0[side].sites[k] || 0, v)]).filter(([, v]) => v >= 1).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const r = {
    name, where: JSON.parse(await where()),
    frameMs: +avg.toFixed(2), p95: +ft[Math.floor(ft.length * 0.95)].toFixed(1),
    worldDraws: per(n0, n1), rafTop: per(Object.entries(c0.top.sites).filter(([k]) => /three/.test(k)).reduce((a, [, v]) => a + v, 0), Object.entries(c1.top.sites).filter(([k]) => /three/.test(k)).reduce((a, [, v]) => a + v, 0)), rafCar: per(c0.car.raf, c1.car.raf),
    cpuRenderer: +(100 * (p1.renderer - p0.renderer) / s).toFixed(0), cpuGpu: +(100 * (p1.GPU - p0.GPU) / s).toFixed(0), cpuBrowser: +(100 * (p1.browser - p0.browser) / s).toFixed(0),
    taskMsPerS: +(1000 * (m1.TaskDuration - m0.TaskDuration) / s).toFixed(0), scriptMsPerS: +(1000 * (m1.ScriptDuration - m0.ScriptDuration) / s).toFixed(0),
    layoutMsPerS: +(1000 * (m1.LayoutDuration - m0.LayoutDuration) / s).toFixed(0), styleMsPerS: +(1000 * (m1.RecalcStyleDuration - m0.RecalcStyleDuration) / s).toFixed(0),
    layouts: per(m0.LayoutCount, m1.LayoutCount), styles: per(m0.RecalcStyleCount, m1.RecalcStyleCount),
    timersTop: per(c0.top.to + c0.top.iv, c1.top.to + c1.top.iv), timersCar: per(c0.car.to + c0.car.iv, c1.car.to + c1.car.iv),
    mutTop: per(c0.top.mut, c1.top.mut), mutCar: per(c0.car.mut, c1.car.mut),
    sysGpu: +(gpus.reduce((a, b) => a + b, 0) / gpus.length).toFixed(0),
    sitesCar: sites('car'), sitesTop: sites('top'),
    anims: await ev(`JSON.stringify([...${IF}.document.getAnimations(), ...document.getAnimations()].filter(a => a.playState === 'running').map(a => (a.animationName || a.constructor.name) + ' ' + (a.effect?.target?.id || a.effect?.target?.className?.baseVal || a.effect?.target?.className || '')))`).then(JSON.parse),
  };
  if (process.env.INSPECT) r.inspect = JSON.parse(await ev(`new Promise(res => { const w = ${IF}, d = w.document, by = {}, desc = n => { const e = n.nodeType === 1 ? n : n.parentElement; if (!e) return '?'; const path = []; for (let x = e; x && path.length < 3; x = x.parentElement) path.unshift(x.tagName.toLowerCase() + (x.id ? '#' + x.id : x.classList?.length ? '.' + [...x.classList].join('.') : '')); return path.join('>'); };
    const vis = n => { const e = n.nodeType === 1 ? n : n.parentElement; return !!e?.getClientRects().length; };
    const mo = new w.MutationObserver(l => { for (const m of l) { const k = (vis(m.target) ? 'V ' : 'h ') + m.type + (m.attributeName ? '[' + m.attributeName + ']' : '') + ' ' + desc(m.target); by[k] = (by[k] || 0) + 1; } });
    mo.observe(d, { subtree: true, childList: true, attributes: true, characterData: true });
    const vals = () => w.CarService?.parts?.map(p => p.key + '=' + p.value) || [];
    const v0 = vals();
    setTimeout(() => { mo.disconnect(); const v1 = vals(); res(JSON.stringify({ muts: Object.entries(by).filter(([k]) => k[0] === 'V').sort((a, b) => b[1] - a[1]).slice(0, 30), changedParts: v1.filter((x, i) => x !== v0[i]) })); }, 1000); })`));
  rows.push(r);
  console.log(JSON.stringify(r));
}
function summariseTrace(name) {
  const thr = {}, pidName = {};
  for (const e of traceEvents) if (e.ph === 'M' && e.name === 'thread_name') thr[e.pid + ':' + e.tid] = e.args.name; else if (e.ph === 'M' && e.name === 'process_name') pidName[e.pid] = e.args.name;
  const self = {}, names = {};
  // top-level slices only (no double counting of nested 'X' events): per thread, sum the durations of events not inside another
  const by = {};
  for (const e of traceEvents) if (e.ph === 'X' && e.dur) (by[e.pid + ':' + e.tid] ??= []).push(e);
  for (const [k, list] of Object.entries(by)) {
    list.sort((a, b) => a.ts - b.ts || b.dur - a.dur);
    let end = -1, tot = 0;
    for (const e of list) {
      const tn = (pidName[k.split(':')[0]] || '?') + '/' + (thr[k] || k);
      if (e.ts >= end) { tot += e.dur; end = e.ts + e.dur; }
      (names[tn] ??= {})[e.name] = ((names[tn] ??= {})[e.name] || 0) + e.dur;
    }
    self[(pidName[k.split(':')[0]] || '?') + '/' + (thr[k] || k)] = tot;
  }
  const s = SECS + 0.0;
  const paints = traceEvents.filter(e => e.name === 'Paint' && e.ph === 'X'), raster = traceEvents.filter(e => /RasterTask|RasterizerTask|TileRaster/.test(e.name) && e.ph === 'X');
  const area = paints.reduce((a, e) => { const c = e.args?.data?.clip; if (!c) return a; const xs = [c[0], c[2], c[4], c[6]], ys = [c[1], c[3], c[5], c[7]]; return a + (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)); }, 0);
  const byFrame = {}; for (const e of paints) { const f = e.args?.data?.frame; byFrame[f] = (byFrame[f] || 0) + 1; }
  console.log(`TRACE ${name}: Paint ${(paints.length / s).toFixed(0)}/s, ${(area / s / 1e6).toFixed(1)} Mpx/s painted, by frame ${JSON.stringify(byFrame)}; raster tasks ${(raster.length / s).toFixed(0)}/s ${(raster.reduce((a, e) => a + e.dur, 0) / 1000 / s).toFixed(1)} ms/s`);
  const inv = {}; for (const e of traceEvents) if (/InvalidationTracking/.test(e.name) && e.args?.data) { const d = e.args.data; const k = e.name.replace('InvalidationTracking', '') + ' ' + (d.nodeName || '') + ' ' + (d.reason || '') ; inv[k] = (inv[k] || 0) + 1; }
  console.log(`TRACE ${name}: invalidations/s`, Object.entries(inv).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `${k} ${(v / s).toFixed(0)}`).join(' | '));
  console.log(`TRACE ${name}: busy ms/s per thread`);
  for (const [k, v] of Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, 12)) {
    console.log('  ', k.padEnd(50), (v / 1000 / s).toFixed(1), '  top:', Object.entries(names[k]).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([n, d]) => `${n} ${(d / 1000 / s).toFixed(1)}`).join(', '));
  }
  fs.writeFileSync(`${OUT}/trace-${name.replace(/\W+/g, '_')}.json`, JSON.stringify(traceEvents));
}

console.log('start', await where());
await measure('bay: no menu, engine off');
// home's menu: homeClosed resets when the car leaves home, so step out of the bay into the aisle and back
const bay = JSON.parse(await ev(`JSON.stringify(__dbg.UG_BAYS[Object.values(__dbg.CARS).indexOf(__dbg.CAR)])`));
const aisle = JSON.parse(await ev(`JSON.stringify(__dbg.UG)`));
await ev(`(__dbg.teleport({ x: ${aisle.x1 + 4.6}, y: ${bay.y}, z: ${bay.z}, heading: 0 }), 0)`); await sleep(800);
await ev(`(__dbg.teleport({ x: ${bay.x - 0.3}, y: ${bay.y}, z: ${bay.z}, heading: ${bay.out} }), 0)`); await sleep(1500);
console.log('back in the bay', await where());
await measure('bay: #home menu open, engine off');
await ev(`(document.querySelector('#home [data-tab="service"]').click(), 0)`); await sleep(800);
await measure('panel: Servicing (via #home)');
await ev(`(${IF}.document.querySelector('.cs-tab[data-tab="dyno"]')?.click(), 0)`); await sleep(500);
await measure('panel: Dyno tab');
await ev(`(${IF}.document.querySelector('.cs-tab[data-tab="tune"]')?.click(), 0)`); await sleep(500);
await measure('panel: Tuning tab');
await ev(`(${IF}.document.querySelector('.cs-tab[data-tab="handling"]')?.click(), 0)`); await sleep(500);
await measure('panel: Handling tab');
await ev(`(__dbg.setPanel(false), 0)`); await sleep(500);
await measure('bay: panel closed again');
// the pit garage at the racetrack: the #pit menu, then its Servicing (engine off)
const pit = JSON.parse(await ev(`JSON.stringify(__dbg.PITS[0])`));
await ev(`(__dbg.teleport({ x: ${pit.x}, y: 0, z: ${pit.z}, heading: ${pit.rot} }), 0)`); await sleep(4000);
console.log('pit', await where());
await measure('pit: #pit menu open, engine off');
await ev(`(document.querySelector('#pit [data-tab="service"]').click(), 0)`); await sleep(800);
await measure('pit: panel Servicing');
await ev(`(__dbg.setPanel(false), 0)`); await sleep(500);
// out on the racetrack, the engine running, then driving
await ev(`(__dbg.teleport(__dbg.TELEPORTS[0][2]), 0)`); await sleep(3000);
await tap('KeyI'); await sleep(700); await ev(key('KeyS', 'keydown')); await sleep(100); await tap('KeyI'); await sleep(400); await ev(key('KeyS', 'keyup')); await sleep(2500);
await tap('KeyK'); await sleep(500);
await measure('track: parked, engine on, no menu');
await tap('Tab'); await sleep(800);
await measure('track: Tab panel open (default tab)');
await tap('Tab'); await sleep(500);
await ev(key('KeyW', 'keydown')); await sleep(2500);
console.log('driving?', await ev(`JSON.stringify({ v: __dbg.state.speed * 3.6, car: __dbg.carPage.speed, gear: __dbg.carPage.gear })`));
await measure('track: driving, W held');
await ev(key('KeyW', 'keyup'));
console.log('posts', await ev(`JSON.stringify([...window.__posts, ...(${IF}.__posts || [])])`));
console.log(problems.length ? 'PROBLEMS:\n' + problems.slice(0, 20).join('\n') : 'no console errors');
fs.writeFileSync(`${OUT}/rows.json`, JSON.stringify(rows, null, 1));
quit();
process.exit(0);
