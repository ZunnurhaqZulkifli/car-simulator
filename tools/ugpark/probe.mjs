// node probe.mjs <out dir> <steps.mjs> [extra query] - drive.html in headless Chrome (Metal, like the user's MBP), the
// underground car park's probe: saves (non-GET fetch, sendBeacon, CarAPI.save) and the pad relay (ws :8765) stubbed, a
// fresh profile, ?test_drive=1 (home's tank: the page's own copy, never saved). PAGE=<file> serves a staged
// drive.html instead of the live one; CAR (x1); UNCAPPED=1 frees the frame rate (frame cost); FUEL=0-1 loads the car with that
// much in its tank (its /raw rewritten in the page - nothing saved). The steps module's
// default export gets { ev, shot, sleep, out } and drives it; window.__dbg has the page's insides (built in: js/drive/debug.js),
// window.__draws the WebGL draws / triangles, and every console error or failed assert is printed
// Steps: start.mjs (where a drive starts: &at=basement or none), views.mjs (the ramp cover from outside, the tunnel,
// the decks), checks.mjs (a bay's menu with the engine on / off, home's menu and tank), drive.mjs (FUEL=0.5: down every
// ramp to the bottom, a swap, the home tank run dry), perf.mjs (UNCAPPED=1: frame cost with and without the parked cars),
// trip.mjs (UNCAPPED=1 TRIPS=3: the worst frames driving down past the parked cars and back out, and what the GPU did),
// bay.mjs (FUEL=0.5: the tank gauge round the garage and basement, home's menu and the refuel in a bay, a swap from it)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { staging } from '../modular/stage.mjs';
const WebSocket = createRequire('/Users/zunnur/Development/projects/sim-app/')('ws');

const [out, stepsFile, extra = ''] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const hook = ['renderer.setAnimationLoop(() => {', 'renderer.setAnimationLoop(() => { window.__ap?.();']; // (in js/drive/loop.js) window.__ap(): a probe's autopilot, each frame
const CAM = ['renderer.render(scene, camera);\n  cssRenderer.render(', '(window.__cam?.(camera), renderer.render(scene, camera));\n  cssRenderer.render(']; // window.__cam(camera): a probe's own view
const stage = staging({ page: process.env.PAGE, patches: [hook, CAM] });
const port = 9300 + Math.floor(Math.random() * 500), dir = fs.mkdtempSync('/Users/zunnur/Development/projects/sim-app/storage/framework/testing/ugpark-chrome-');
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`,
  '--use-angle=metal', '--enable-gpu', '--window-size=1512,982', '--force-device-scale-factor=2', ...(process.env.UNCAPPED ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : []),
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
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') problems.push('log ' + m.params.entry.text.slice(0, 300) + ' ' + (m.params.entry.url || ''));
  if (m.method === 'Fetch.requestPaused' && /\/raw/.test(m.params.request.url)) { // FUEL: the car's tank as loaded (0-1), in the page only
    const b = await send('Fetch.getResponseBody', { requestId: m.params.requestId });
    const body = (b.base64Encoded ? Buffer.from(b.body, 'base64').toString() : b.body).replace(/"fuelLevel":[\d.]+/, `"fuelLevel":${+process.env.FUEL}`);
    send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/html; charset=utf-8' }], body: Buffer.from(body).toString('base64') });
    return;
  }
  if (m.method === 'Fetch.requestPaused' && stage.owns(m.params.request.url)) { // drive.html and its modules: staged (PAGE) or live, patched
    const url = m.params.request.url;
    let live;
    if (!process.env.PAGE) { const b = await send('Fetch.getResponseBody', { requestId: m.params.requestId }); live = b.base64Encoded ? Buffer.from(b.body, 'base64').toString() : b.body; }
    const body = await stage.body(url, live);
    send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: stage.type(url) }], body: Buffer.from(body).toString('base64') });
  }
});
await send('Runtime.enable');
await send('Log.enable');
await send('Page.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  const f = window.fetch; window.__posts = []; window.fetch = (u, o) => (o && o.method && o.method !== 'GET') ? (__posts.push(String(u)), Promise.resolve(new Response('{}', { status: 200 }))) : f(u, o);
  navigator.sendBeacon = () => true;
  const W = window.WebSocket; window.WebSocket = function (u, p) { if (String(u).includes(':8765')) return { readyState: 3, send() {}, close() {}, addEventListener() {} }; return new W(u, p); };
  if (window === window.top) {
    window.__draws = { calls: 0, tris: 0 };
    const P = WebGL2RenderingContext.prototype;
    for (const [name, ci, ii] of [['drawElements', 1, -1], ['drawArrays', 2, -1], ['drawElementsInstanced', 1, 4], ['drawArraysInstanced', 2, 3]]) {
      const o = P[name]; P[name] = function (...a) { __draws.calls++; if (a[0] === 4) __draws.tris += a[ci] / 3 * (ii >= 0 ? a[ii] : 1); return o.apply(this, a); };
    }
  }
` });
await send('Fetch.enable', { patterns: [{ urlPattern: '*drive.html*', requestStage: 'Response' }, { urlPattern: '*/js/drive/*', requestStage: 'Response' }, { urlPattern: '*/drive/modules.js*', requestStage: 'Response' }, ...(process.env.FUEL ? [{ urlPattern: '*/raw*', requestStage: 'Response' }] : [])] });
await send('Page.navigate', { url: `http://sim-app.test/drive.html?car=${process.env.CAR || 'x1'}&test_drive=1&hour=12${extra}` });
const ev = async (expr, wait = true) => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: wait }); return r.result?.value ?? r.exceptionDetails?.exception?.description ?? r; };
for (let i = 0; i < 80 && !(await ev('!!window.__dbg')); i++) await sleep(500);
for (const a of stage.missing()) problems.push('HOOK MISSING: ' + a);
await sleep(5000);
await ev(`(() => { const w = document.querySelector('iframe')?.contentWindow; if (w?.CarAPI) for (const k of ['save', 'saveName', 'saveEngineMix']) w.CarAPI[k] = () => Promise.resolve({}); return 0; })()`);
const shot = async name => fs.writeFileSync(path.join(out, name + '.png'), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
try { await (await import(path.resolve(stepsFile))).default({ ev, shot, sleep, out }); } catch (e) { problems.push('STEPS ' + e.stack); }
const posts = await ev('JSON.stringify([...window.__posts, ...(document.querySelector("iframe")?.contentWindow.__posts || [])])');
console.log('stubbed POSTs:', posts);
console.log(problems.length ? 'PROBLEMS:\n' + problems.join('\n') : 'no console errors');
quit();
process.exit(0);
