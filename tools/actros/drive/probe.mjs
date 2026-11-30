// node probe.mjs <out dir> <steps.mjs> [extra query] - drive.html in headless Chrome (Metal), the Actros's probe (after
// tools/ugpark/probe.mjs): saves (non-GET fetch, sendBeacon, CarAPI.save) and the pad relay (ws :8765) stubbed, a fresh
// profile, ?test_drive=1. PAGE=<file>: a staged drive.html; GLB=<file>: the truck's model; CARPAGE=<file>: its car page,
// served as /car/<page>/raw is (state + the shared scripts injected, a fresh car: nothing read from or written to the DB).
// CAR (actros); UNCAPPED=1 frees the frame rate. window.__dbg has the page's insides (DBG: their names, as getters - live, so a binding the model load reassigns reads its new value); the steps
// module's default export gets { ev, shot, sleep, out, send }. Chrome is killed on every way out (exit, signals, errors)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const WebSocket = createRequire('/Users/zunnur/Development/projects/sim-app/')('ws');

const [out, stepsFile, extra = ''] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const DBG = process.env.DBG || 'THREE,state,car,scene,renderer,camera,frame,carPage,keys,pad,onRoad,surfaceAt,terrainAt,teleport,setView,CARS,CAR,trailer,TANKER_DEPOT,TD,NA,NU,NU_TURN,naAt,K1,k1At,drift,solids,CELL,CAR_R,HITCH,MAX_STEER,trailerPen,dashAnchor,steeringWheel,EYE,PITCH';
const hook = ['renderer.setAnimationLoop(() => {', `window.__dbg = { ${DBG.split(',').map(n => `get ${n}() { return ${n}; }`).join(', ')}, get inCar() { return inCar; }, get rig() { return rig; } }; renderer.setAnimationLoop(() => { window.__ap?.();`];
const CAM = ['renderer.render(scene, camera);\n  cssRenderer.render(', '(window.__cam?.(camera), renderer.render(scene, camera));\n  cssRenderer.render('];
const port = 9300 + Math.floor(Math.random() * 500), dir = fs.mkdtempSync('/Users/zunnur/Development/projects/sim-app/storage/framework/testing/actros-chrome-');
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`,
  '--use-angle=metal', '--enable-gpu', '--window-size=1512,982', '--force-device-scale-factor=2', ...(process.env.UNCAPPED ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : []),
  '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--no-first-run', '--disable-features=LocalNetworkAccessChecks', 'about:blank'], { stdio: 'ignore' });
let gone = false;
const quit = () => { if (gone) return; gone = true; try { chrome.kill('SIGKILL'); } catch {} try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} };
process.on('exit', quit);
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { quit(); process.exit(1); });
process.on('uncaughtException', e => { console.error(e); quit(); process.exit(1); });
setTimeout(() => { console.error('probe timed out'); quit(); process.exit(1); }, +(process.env.TIMEOUT || 600) * 1000).unref();
const sleep = ms => new Promise(r => setTimeout(r, ms));
let targets;
for (let i = 0; i < 50; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break; } catch { await sleep(200); } }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.on('open', r));
let id = 0;
const pending = new Map(), send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const problems = [];
const car = process.env.CAR || 'actros';
// a car page as /car/{slug}/raw serves it: a fresh car's state and the shared scripts in its head, held (a test drive)
const rawOf = (file, slug) => fs.readFileSync(file, 'utf8').replace('</head>', `<script>window.__CAR_STATE__ = ${JSON.stringify({ slug, name: slug, nickname: null, odometer: null, fuelLevel: null, wearPct: null,
  engineMap: null, engineMix: null, service: {}, serviceWear: {}, faultCodes: [], layout: {}, tune: null, handling: null, csrfToken: 'probe', page: 'probe' })};</script>
<script src="/js/car-api.js"></script><script>CarAPI.hold();</script>${['car-service', 'car-diagnostics', 'car-dyno', 'car-perf', 'car-tune-data', 'car-tune', 'car-handling', 'car-history', 'car-mixer', 'car-layout'].map(f => `<script src="/js/${f}.js"></script>`).join('')}</head>`);
const fulfil = (requestId, body, type) => send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: type }], body: Buffer.from(body).toString('base64') });
ws.on('message', async raw => {
  const m = JSON.parse(raw);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result ?? m.error); pending.delete(m.id); return; }
  if (m.method === 'Runtime.exceptionThrown') problems.push('EXC ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text));
  if (m.method === 'Runtime.consoleAPICalled' && /error|assert|warn/.test(m.params.type)) problems.push('console.' + m.params.type + ' ' + m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 400));
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') problems.push('log ' + m.params.entry.text.slice(0, 300) + ' ' + (m.params.entry.url || ''));
  if (m.method !== 'Fetch.requestPaused') return;
  const u = m.params.request.url, rq = m.params.requestId;
  if (/\/models\/mercedes-actros-1848\.glb/.test(u) && process.env.GLB) return fulfil(rq, fs.readFileSync(process.env.GLB), 'model/gltf-binary');
  const rawM = /\/car\/([\w-]+)\/raw/.exec(u);
  if (rawM && process.env.CARPAGE) return fulfil(rq, rawOf(process.env.CARPAGE, rawM[1]), 'text/html; charset=utf-8');
  if (/drive\.html/.test(u)) {
    let body = process.env.PAGE ? fs.readFileSync(process.env.PAGE, 'utf8') : await (await fetch(u)).text();
    for (const [a, b] of [hook, CAM]) { if (!body.includes(a)) problems.push('HOOK MISSING: ' + a.slice(0, 40)); body = body.replace(a, b); }
    return fulfil(rq, body, 'text/html');
  }
  send('Fetch.continueRequest', { requestId: rq });
});
await send('Runtime.enable');
await send('Log.enable');
await send('Page.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  const f = window.fetch; window.__posts = []; window.fetch = (u, o) => (o && o.method && o.method !== 'GET') ? (__posts.push(String(u)), Promise.resolve(new Response('{}', { status: 200 }))) : f(u, o);
  navigator.sendBeacon = () => true;
  const W = window.WebSocket; window.WebSocket = function (u, p) { if (String(u).includes(':8765')) return { readyState: 3, send() {}, close() {}, addEventListener() {} }; return new W(u, p); };
` });
await send('Fetch.enable', { patterns: [{ urlPattern: '*drive.html*', requestStage: 'Request' }, { urlPattern: '*/models/mercedes-actros-1848.glb*', requestStage: 'Request' }, { urlPattern: '*/raw*', requestStage: 'Request' }] });
// CARONLY=1: the car page on its own (/car/<page>/raw, served from CARPAGE above - never the DB's), no drive.html
await send('Page.navigate', { url: process.env.CARONLY ? `http://sim-app.test/car/mercedes-actros-1848/raw?test_drive=1${extra}` : `http://sim-app.test/drive.html?car=${car}&test_drive=1&hour=${process.env.HOUR || 12}${extra}` });
const ev = async (expr, wait = true) => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: wait }); return r.result?.value ?? r.exceptionDetails?.exception?.description ?? r; };
for (let i = 0; i < 80 && !process.env.CARONLY && !(await ev('!!window.__dbg')); i++) await sleep(500);
await sleep(+(process.env.SETTLE || 6000));
await ev(`(() => { const w = ${process.env.CARONLY ? 'window' : "document.querySelector('iframe')?.contentWindow"}; if (w?.CarAPI) for (const k of ['save', 'saveName', 'saveEngineMix']) w.CarAPI[k] = () => Promise.resolve({}); return 0; })()`);
const shot = async name => fs.writeFileSync(path.join(out, name + '.png'), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
try { await (await import(path.resolve(stepsFile))).default({ ev, shot, sleep, out, send }); } catch (e) { problems.push('STEPS ' + e.stack); }
const posts = await ev('JSON.stringify([...window.__posts, ...(document.querySelector("iframe")?.contentWindow.__posts || [])])');
console.log('stubbed POSTs:', posts);
console.log(problems.length ? 'PROBLEMS:\n' + [...new Set(problems)].join('\n') : 'no console errors');
await new Promise(r => { chrome.once('exit', r); try { chrome.kill('SIGKILL'); } catch { r(); } setTimeout(r, 3000); }); // (its profile goes once it has let go of it)
quit();
process.exit(0);
