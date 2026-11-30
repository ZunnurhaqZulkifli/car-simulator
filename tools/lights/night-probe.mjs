// node tools/lights/night-probe.mjs <out dir> - drive.html's lighting in headless Chrome (Metal, like the user's MBP): a
// chase-view shot per place, headlights off (<place>-dark) and on (<place>-lit). Saves (non-GET fetch, sendBeacon,
// CarAPI.save) and the pad relay (ws :8765) are stubbed, ?test_drive=1, a fresh profile, Math.random seeded (trees).
// env: PAGE=<file> serves a staged drive.html instead of the live one; HOUR (2.5), SKY (cloudy), SEASON (autumn), CAR (x1);
// PLACES=home,homeOut,city,midtown,fuel,carpark,deck,basement,mechanic (all); LIGHTS=dark,lit (both); DPR (1);
// INCAR=1 adds <place>-incar (the seat view, last lights state); PERF=1 also prints the uncapped frame cost at each place (run with UNCAPPED=1 DPR=2 for numbers like the user's);
// EVAL=<js> prints the result of a page expression after load (window.__dbg has the page's insides)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const WebSocket = createRequire('/Users/zunnur/Development/projects/sim-app/')('ws');

const [out] = process.argv.slice(2), E = process.env;
fs.mkdirSync(out, { recursive: true });
const HOUR = +(E.HOUR ?? 2.5), SKY = E.SKY || 'cloudy', SEASON = E.SEASON || 'autumn';
const PLACES = (E.PLACES || 'home,homeOut,city,midtown,fuel,carpark,deck,basement,mechanic').split(','), LIGHTS = (E.LIGHTS || 'dark,lit').split(',');
const DBG = 'THREE,state,car,scene,renderer,camera,frame,carPage,teleport,setView,HOME_SPOT,TELEPORTS,STATIONS,A,CP_BAYS,UG_BAYS,PARKED,CAR,SHOPS,weather,sun,hemi,nearLights,lampHeads,lampPools,GLOWS,headlights,npcs';
const hook = ['renderer.setAnimationLoop(() => {', `window.__dbg = { ${DBG} }; renderer.setAnimationLoop(() => {`];
const port = 9300 + Math.floor(Math.random() * 500), dir = fs.mkdtempSync('/Users/zunnur/Development/projects/sim-app/storage/framework/testing/lights-chrome-');
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`,
  '--use-angle=metal', '--enable-gpu', '--window-size=1512,982', `--force-device-scale-factor=${E.DPR || 1}`, ...(E.UNCAPPED ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : []),
  '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--no-first-run', '--disable-features=LocalNetworkAccessChecks', 'about:blank'], { stdio: 'ignore' });
const quit = () => { try { chrome.kill(); } catch {} try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} };
process.on('exit', quit);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let targets;
for (let i = 0; i < 50; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break; } catch { await sleep(200); } }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.on('open', r));
let id = 0;
const pending = new Map(), send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const problems = [];
ws.on('message', async raw => {
  const m = JSON.parse(raw);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result ?? m.error); pending.delete(m.id); return; }
  if (m.method === 'Runtime.exceptionThrown') problems.push('EXC ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text));
  if (m.method === 'Runtime.consoleAPICalled' && /error|assert/.test(m.params.type)) problems.push('console.' + m.params.type + ' ' + m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300));
  if (m.method === 'Fetch.requestPaused') {
    let body;
    if (E.PAGE) body = fs.readFileSync(E.PAGE, 'utf8');
    else { const b = await send('Fetch.getResponseBody', { requestId: m.params.requestId }); body = b.base64Encoded ? Buffer.from(b.body, 'base64').toString() : b.body; }
    if (!body.includes(hook[0])) problems.push('HOOK MISSING');
    send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/html' }], body: Buffer.from(body.replace(...hook)).toString('base64') });
  }
});
await send('Runtime.enable');
await send('Page.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  const f = window.fetch; window.__posts = []; window.fetch = (u, o) => (o && o.method && o.method !== 'GET') ? (__posts.push(String(u)), Promise.resolve(new Response('{}', { status: 200 }))) : f(u, o);
  navigator.sendBeacon = () => true;
  const W = window.WebSocket; window.WebSocket = function (u, p) { if (String(u).includes(':8765')) return { readyState: 3, send() {}, close() {}, addEventListener() {} }; return new W(u, p); };
  if (window === window.top) {
    let s = 12345; Math.random = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
    try { localStorage.setItem('drive-weather', JSON.stringify({ hour: ${HOUR}, season: '${SEASON}', sky: '${SKY}', live: false, run: false })); } catch {}
    window.__draws = { calls: 0, tris: 0 };
    const P = WebGL2RenderingContext.prototype;
    for (const [name, ci, ii] of [['drawElements', 1, -1], ['drawArrays', 2, -1], ['drawElementsInstanced', 1, 4], ['drawArraysInstanced', 2, 3]]) {
      const o = P[name]; P[name] = function (...a) { __draws.calls++; if (a[0] === 4) __draws.tris += a[ci] / 3 * (ii >= 0 ? a[ii] : 1); return o.apply(this, a); };
    }
  }
` });
await send('Fetch.enable', { patterns: [{ urlPattern: '*drive.html*', requestStage: 'Response' }] });
await send('Page.navigate', { url: `http://sim-app.test/drive.html?car=${E.CAR || 'x1'}&test_drive=1&at=home1&hour=${HOUR}&sky=${SKY}&season=${SEASON}` });
const ev = async (expr, wait = true) => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: wait }); return r.result?.value ?? r.exceptionDetails?.exception?.description ?? r; };
for (let i = 0; i < 80 && !(await ev('!!window.__dbg')); i++) await sleep(500);
await sleep(6000);
await ev(`(() => { const w = document.querySelector('iframe')?.contentWindow; if (w?.CarAPI) for (const k of ['save', 'saveName', 'saveEngineMix']) w.CarAPI[k] = () => Promise.resolve({}); return 0; })()`);
await ev(`(document.head.insertAdjacentHTML('beforeend', '<style>#hud>*:not(.menu),#hud{background:none!important;color:transparent!important}#hud kbd,#hud b,#hud a{visibility:hidden}#tele,#map,#map-legend,#credit,#set-btn,#laptime{visibility:hidden!important}#garage,#shop,#pit,#home{display:none!important}</style>'), 0)`);
if (E.EVAL) console.log('EVAL', await ev(E.EVAL));
const shot = async name => fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 })).data, 'base64'));
const key = async (code, k) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: k.toUpperCase().charCodeAt(0) }); };
const measure = ms => ev(`new Promise(res => { const d = [], c0 = __draws.calls; let last = performance.now(), n = 0;
  const f = now => { d.push(now - last); last = now; n++; if (now - d0 < ${ms}) requestAnimationFrame(f); else { d.shift(); d.sort((a, b) => a - b);
    res(JSON.stringify({ ms: +(d.reduce((a, b) => a + b, 0) / d.length).toFixed(2), p95: +d[Math.floor(d.length * 0.95)].toFixed(1), draws: Math.round((__draws.calls - c0) / n) })); } };
  const d0 = performance.now(); requestAnimationFrame(f); })`);
// where: [spot js, seconds to settle]; the chase camera sits behind the car, so each faces what's worth seeing
const SPOTS = {
  home: `({ ...__dbg.HOME_SPOT, heading: __dbg.HOME_SPOT.heading + Math.PI })`, // looking into the garage, the house beside it
  homeOut: `__dbg.HOME_SPOT`, // down the drive, its garden lamps
  city: `__dbg.TELEPORTS.find(t => t[0] === 'City')[2]`,
  midtown: `__dbg.TELEPORTS.find(t => t[0] === 'Midtown')[2]`,
  fuel: `(() => { const s = __dbg.STATIONS[0], A = __dbg.A; let i = 0, b = Infinity; A.P.forEach((p, k) => { const d = Math.hypot(p.x - s.x, p.z - s.z); if (d < b) b = d, i = k; });
    const t = A.P[i + 1].clone().sub(A.P[i]).normalize(); return { x: s.x - t.x * 24, y: s.y, z: s.z - t.z * 24, heading: Math.atan2(t.x, t.z) }; })()`,
  carpark: `__dbg.TELEPORTS.find(t => t[0] === 'Car park')[2]`,
  deck: `(b => ({ x: b.x, y: b.y, z: b.z, heading: b.heading ?? b.out ?? 0 }))(__dbg.CP_BAYS[2])`,
  basement: `(b => ({ x: b.x, y: b.y, z: b.z, heading: b.heading ?? b.out ?? 0 }))(__dbg.UG_BAYS[__dbg.PARKED.indexOf(__dbg.CAR)])`,
  mechanic: `__dbg.TELEPORTS.find(t => t[0] === 'Mechanic')[2]`,
};
try {
  for (const p of PLACES) {
    await ev(`(__dbg.teleport(${SPOTS[p]}), 0)`);
    await sleep(p === 'basement' ? 4500 : 2500);
    for (const l of LIGHTS) {
      const on = await ev(`!!__dbg.carPage.ignition && __dbg.frame.contentWindow.document.getElementById('lights-btn')?.classList.contains('active')`);
      if ((l === 'lit') !== on) {
        if (!(await ev(`__dbg.carPage.ignition`))) { await key('KeyI', 'i'); await sleep(600); }
        await ev(`(__dbg.frame.contentWindow.document.getElementById('lights-btn').click(), 0)`);
        await sleep(800);
      }
      await shot(`${p}-${l}`);
    }
    if (E.INCAR) { await ev(`(__dbg.setView(true), 0)`); await sleep(900); await shot(`${p}-incar`); await ev(`(__dbg.setView(false), 0)`); await sleep(300); }
    if (E.PERF) console.log(p.padEnd(10), await measure(4000));
  }
  console.log('lights', await ev(`JSON.stringify({ hour: __dbg.weather.hour, sky: __dbg.weather.sky, sun: +__dbg.sun.intensity.toFixed(3), hemi: +__dbg.hemi.intensity.toFixed(3), env: +__dbg.scene.environmentIntensity.toFixed(3),
    heads: __dbg.lampHeads.visible, near: __dbg.nearLights.map(l => +l.intensity.toFixed(1)), beams: __dbg.headlights.map(l => l.intensity), tone: __dbg.renderer.toneMapping, exp: __dbg.renderer.toneMappingExposure })`));
} catch (e) { problems.push('STEPS ' + e.stack); }
console.log('stubbed POSTs:', await ev('JSON.stringify([...window.__posts, ...(document.querySelector("iframe")?.contentWindow.__posts || [])])'));
console.log(problems.length ? 'PROBLEMS:\n' + problems.join('\n') : 'no console errors');
quit();
process.exit(0);
