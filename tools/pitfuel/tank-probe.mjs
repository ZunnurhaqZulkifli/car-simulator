// node tank-probe.mjs <out dir> [car ...] - home's fuel tank, two (or more) cars in turn on one tank: each loads the drive
// page (PAGE=<staged drive.html>, else the live one) WITHOUT ?test_drive (so the page's tank writes go out), parks in
// home's garage with a low tank (FUEL, default 0.15) and refuels for SECS (default 12) - then the next car, on the same
// tank. Nothing reaches the database: /home-tank is answered here by a mock with the server's rules (one row, clamped
// to 0-1500), the car page's /raw is fetched here with ?test_drive=1 (no take-over of the real car's page, its saves
// held) and served with the low tank, every other non-GET fetch and sendBeacon is stubbed in the page, and the pad relay
// (ws :8765) too. Starts with drive.homeFuel = IMPORT (default 1400) in the browser's storage, to see it imported once.
// Prints the mock's log (every GET / POST and the level after), each car's gauges, and saves a shot of each at home.
// SPOT=bay parks it in its own basement bay instead of the garage floor
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const WebSocket = createRequire('/Users/zunnur/Development/projects/sim-app/')('ws');

const [out, ...cars] = process.argv.slice(2);
if (!cars.length) cars.push('x1', 's400d');
fs.mkdirSync(out, { recursive: true });
const BASE = 'http://sim-app.test', FUEL = +(process.env.FUEL ?? 0.15), SECS = +(process.env.SECS ?? 12);
const tank = { litres: 1500, log: [] }; // the mock home_tank row
const real = await (await fetch(BASE + '/home-tank')).json(); // (the real one, to show it's untouched at the end)
const hook = ['renderer.setAnimationLoop(() => {', 'window.__dbg = { state, carPage, teleport, homeFuel, atHome, HOME, CAR, CARS, UG_BAYS, ugSpot, inUgBay }; renderer.setAnimationLoop(() => {'];
const port = 9300 + Math.floor(Math.random() * 500), dir = fs.mkdtempSync('/Users/zunnur/Development/projects/sim-app/storage/framework/testing/tank-chrome-');
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`,
  '--use-angle=metal', '--enable-gpu', '--window-size=1512,982', '--force-device-scale-factor=2', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
  '--no-first-run', '--disable-features=LocalNetworkAccessChecks', 'about:blank'], { stdio: 'ignore' });
const quit = () => { try { chrome.kill(); } catch {} try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} };
process.on('exit', quit);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let targets;
for (let i = 0; i < 50; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break; } catch { await sleep(200); } }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.on('open', r));
let id = 0;
const pending = new Map(), send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const problems = [], unexpected = [];
const fulfil = (requestId, body, type = 'application/json', code = 200) => send('Fetch.fulfillRequest', { requestId, responseCode: code, responseHeaders: [{ name: 'Content-Type', value: type }], body: Buffer.from(body).toString('base64') });
ws.on('message', async raw => {
  const m = JSON.parse(raw);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result ?? m.error); pending.delete(m.id); return; }
  if (m.method === 'Runtime.exceptionThrown') problems.push('EXC ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text));
  if (m.method === 'Runtime.consoleAPICalled' && /error|assert/.test(m.params.type)) problems.push('console.' + m.params.type + ' ' + m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300));
  if (m.method !== 'Fetch.requestPaused') return;
  const { requestId, request } = m.params, url = request.url;
  if (/\/home-tank/.test(url)) { // the mock tank
    if (request.method === 'POST') {
      const body = JSON.parse(request.postData || '{}'), c = +body.change;
      if (!Number.isFinite(c) || Math.abs(c) > 1500) { tank.log.push(['POST', body, 'rejected']); return fulfil(requestId, '{"errors":{"change":["bad"]}}', 'application/json', 422); }
      tank.litres = Math.max(0, Math.min(1500, tank.litres + c));
      tank.log.push(['POST', c, +tank.litres.toFixed(2), request.headers['X-XSRF-TOKEN'] !== undefined ? 'xsrf header' : 'no xsrf header']);
    } else tank.log.push(['GET', +tank.litres.toFixed(2)]);
    return fulfil(requestId, JSON.stringify({ litres: tank.litres, capacity: 1500 }));
  }
  if (/\/raw/.test(url)) { // the car page, fetched here as a test drive, with a low tank
    const u = new URL(url); u.searchParams.set('test_drive', '1');
    const html = (await (await fetch(u)).text()).replace(/"fuelLevel":[\d.]+|"fuelLevel":null/, `"fuelLevel":${FUEL}`);
    return fulfil(requestId, html, 'text/html; charset=utf-8');
  }
  if (/drive\.html/.test(url)) {
    let body = process.env.PAGE ? fs.readFileSync(process.env.PAGE, 'utf8') : await (await fetch(url)).text();
    if (!body.includes(hook[0])) problems.push('HOOK MISSING');
    return fulfil(requestId, body.replace(hook[0], hook[1]), 'text/html');
  }
  if (request.method !== 'GET') unexpected.push(request.method + ' ' + url); // (stubbed in the page; none should get here)
  send('Fetch.continueRequest', { requestId });
});
await send('Runtime.enable');
await send('Page.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  const f = window.fetch; window.__posts = [];
  window.fetch = (u, o) => (o && o.method && o.method !== 'GET' && !String(u).includes('/home-tank')) ? (__posts.push(String(u)), Promise.resolve(new Response('{}', { status: 200 }))) : f(u, o);
  navigator.sendBeacon = () => true;
  const W = window.WebSocket; window.WebSocket = function (u, p) { if (String(u).includes(':8765')) return { readyState: 3, send() {}, close() {}, addEventListener() {} }; return new W(u, p); };
` });
await send('Fetch.enable', { patterns: [{ urlPattern: '*home-tank*', requestStage: 'Request' }, { urlPattern: '*/raw*', requestStage: 'Request' }, { urlPattern: '*drive.html*', requestStage: 'Request' }, { urlPattern: '*', requestStage: 'Request' }] });
const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result?.value ?? r.exceptionDetails?.exception?.description; };
// the old browser-only tank, as a drive before this change left it
await send('Page.navigate', { url: BASE + '/home-tank' }); await sleep(1500);
await ev(`localStorage.setItem('drive.homeFuel', '${process.env.IMPORT ?? 1400}')`);
for (const car of cars) {
  tank.log.push(['--- ' + car]);
  await send('Page.navigate', { url: `${BASE}/drive.html?car=${car}&hour=12` });
  for (let i = 0; i < 80 && !(await ev('!!window.__dbg')); i++) await sleep(500);
  await sleep(6000);
  await ev(process.env.SPOT === 'bay' ? `(__dbg.teleport(__dbg.ugSpot(__dbg.UG_BAYS[Object.values(__dbg.CARS).indexOf(__dbg.CAR)], __dbg.CAR.length)), 0)`
    : `(__dbg.teleport({ x: __dbg.HOME.x, y: 0, z: __dbg.HOME.z, heading: Math.PI }), 0)`);
  const fuel = () => ev(`document.querySelector('iframe').contentWindow.document.getElementById('fuel-pct')?.textContent`);
  const before = await fuel();
  await sleep(SECS * 1000);
  const state = JSON.parse(await ev(`JSON.stringify({ car: __dbg.CAR.page, home: __dbg.atHome(), bay: __dbg.inUgBay() ?? null, ignition: __dbg.carPage.ignition, pump: document.getElementById('pump').textContent,
    hudGauge: document.querySelector('#hud-tank b').textContent, hudShown: !document.getElementById('hud-tank').hidden, menuGauge: document.querySelector('#home-tank b').textContent,
    menuShown: !document.getElementById('home').hidden, left: __dbg.homeFuel(), storage: localStorage.getItem('drive.homeFuel'), posts: window.__posts.length })`));
  console.log(car, JSON.stringify({ ...state, fuelBefore: before, fuelAfter: await fuel() }));
  fs.writeFileSync(path.join(out, `home-tank-${car}.png`), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
}
console.log('mock tank log:', JSON.stringify(tank.log));
console.log('real tank before / after:', JSON.stringify(real), JSON.stringify(await (await fetch(BASE + '/home-tank')).json()));
console.log('non-GET requests that got past the page stubs:', JSON.stringify(unexpected));
console.log(problems.length ? 'PROBLEMS:\n' + [...new Set(problems)].join('\n') : 'no console errors');
quit();
process.exit(0);
