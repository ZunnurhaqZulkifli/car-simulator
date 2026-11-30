// node tools/fuelrun/probe.mjs <out dir> - fuel by type, and the fuel tanker's run, in headless Chrome (Metal):
//   rig       the Actros at the fuel depot picks RON 95 and loads to its 44,000 L (from 42,500, seeded); drives the valley
//             road and the house's loop by autopilot, stops in the house's bay and unloads into the house's RON 95 (seeded
//             300 L) till it's full; then, put in the K1 station's tanker bay, unloads into its RON 95 (seeded 40,000)
//   diesel    the X1 (a diesel) at that station's pump draws diesel; its petrol tanks don't move
//   empty     the M140i at that station, its grade's tank seeded empty: it's refused
//   dump      the rig at the depot carrying RON 98 (seeded 2,000): Unload all, engine off, it drains to 0 and the other
//             fuels can be picked
//   testdrive the rig loading at the depot with ?test_drive=1: the HUD fills, nothing is sent
// Nothing reaches the database: every /tanks request is answered here by a mock with FuelTankController's rules (places,
// capacities, clamping, one fuel in the tanker, unloading from it), every other non-GET request is answered here too, the
// car pages are fetched with ?test_drive=1 (no take-over of a real car's page, its saves held) and the pad relay sockets
// (:8765, :8766) are stubbed. PAGE=<staged drive.html> (else the live one); PHASES=rig,diesel,... (default all); SHOTS=0
// skips screenshots. Prints each phase's checks (PASS / FAIL), the mock's log, and any console errors or failed asserts.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const WebSocket = createRequire('/Users/zunnur/Development/projects/sim-app/')('ws');

const [out] = process.argv.slice(2);
if (!out) { console.error('usage: node tools/fuelrun/probe.mjs <out dir>'); process.exit(1); }
fs.mkdirSync(out, { recursive: true });
const BASE = 'http://sim-app.test', PHASES = (process.env.PHASES || 'rig,diesel,empty,dump,testdrive').split(','), SHOTS = process.env.SHOTS !== '0';
const DBG = 'npcs,state,CAR,carPage,pad,teleport,rig,rigSpan,inTankerBay,TANKER_DEPOT,HOME_BAY,HT,FUEL_SITES,STATIONS,tanks,level,carFuel,k1At,trailer,surfaceAt,loadFuel,haulBay';
const STATION = 'station:3899,-1251'; // the valley road's station, past home

// the mock: FuelTankController's rules, in memory
const FUELS = ['95', '98', '102', 'e85', 'diesel'], capOf = p => p === 'home' ? 1500 : p === 'tanker' ? 44000 : /^(station:-?\d{1,6},-?\d{1,6}|pit:[a-z]{1,12})$/.test(p) ? 44000 : null;
let db = {}, log = [];
const lv = (p, f) => db[p]?.[f] ?? (p === 'tanker' ? 0 : capOf(p)), put = (p, f, l) => (db[p] ??= {})[f] = Math.round(l * 100) / 100;
const levels = p => ({ place: p, capacity: capOf(p), fuels: Object.fromEntries(FUELS.map(f => [f, lv(p, f)])) });
const tankReply = (method, place, body) => {
  const cap = capOf(place);
  if (cap === null) return [404, { message: 'Not found' }];
  if (method !== 'POST') { log.push(['GET', place]); return [200, levels(place)]; }
  const { fuel, change, from } = body, c = +change;
  if (!FUELS.includes(fuel) || !Number.isFinite(c) || Math.abs(c) > cap || (from !== undefined && (from !== 'tanker' || from === place || !(c > 0)))) { log.push(['POST', place, body, 'rejected']); return [422, { message: 'invalid' }]; }
  if (from) {
    const moved = Math.max(0, Math.min(c, lv(from, fuel), cap - lv(place, fuel)));
    put(from, fuel, lv(from, fuel) - moved); put(place, fuel, lv(place, fuel) + moved);
    log.push(['POST', place, fuel, `+${moved.toFixed(1)} from ${from}`, lv(place, fuel), lv(from, fuel)]);
    return [200, { ...levels(place), from: levels(from) }];
  }
  if (place === 'tanker' && c > 0 && FUELS.some(f => f !== fuel && lv('tanker', f) > 0)) { log.push(['POST', place, body, 'rejected: another fuel aboard']); return [422, { message: 'another fuel' }]; }
  put(place, fuel, Math.max(0, Math.min(cap, lv(place, fuel) + c)));
  log.push(['POST', place, fuel, c.toFixed(1), lv(place, fuel)]);
  return [200, levels(place)];
};

const port = 9300 + Math.floor(Math.random() * 500), dir = fs.mkdtempSync('/Users/zunnur/Development/projects/sim-app/storage/framework/testing/fuelrun-chrome-');
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`,
  '--use-angle=metal', '--enable-gpu', '--window-size=1512,982', '--force-device-scale-factor=2', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
  '--no-first-run', '--disable-features=LocalNetworkAccessChecks', 'about:blank'], { stdio: 'ignore' });
let gone = false;
const quit = () => { if (gone) return; gone = true; try { chrome.kill('SIGKILL'); } catch {} try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} };
process.on('exit', quit);
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { quit(); process.exit(1); });
process.on('uncaughtException', e => { console.error(e); quit(); process.exit(1); });
setTimeout(() => { console.error('probe timed out'); quit(); process.exit(1); }, +(process.env.TIMEOUT || 900) * 1000).unref();
const sleep = ms => new Promise(r => setTimeout(r, ms));
let targets;
for (let i = 0; i < 50; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break; } catch { await sleep(200); } }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.on('open', r));
let id = 0;
const pending = new Map(), send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const problems = [], blocked = [];
let fuelLevel; // the car page's tank, as a fraction (undefined: as the database has it)
const hook = ['renderer.setAnimationLoop(() => {', `window.__dbg = { ${DBG.split(',').map(n => `get ${n}() { return ${n}; }`).join(', ')} }; renderer.setAnimationLoop(() => { window.__ap?.();`];
const CAM = ['renderer.render(scene, camera);\n  cssRenderer.render(', '(window.__cam?.(camera), renderer.render(scene, camera));\n  cssRenderer.render('];
const fulfil = (requestId, body, type = 'application/json', code = 200) => send('Fetch.fulfillRequest', { requestId, responseCode: code, responseHeaders: [{ name: 'Content-Type', value: type }], body: Buffer.from(body).toString('base64') });
ws.on('message', async raw => {
  const m = JSON.parse(raw);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result ?? m.error); pending.delete(m.id); return; }
  if (m.method === 'Runtime.exceptionThrown') problems.push('EXC ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text));
  if (m.method === 'Runtime.consoleAPICalled' && /error|assert/.test(m.params.type)) problems.push('console.' + m.params.type + ' ' + m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300));
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && !/favicon/.test(m.params.entry.url || '')) problems.push('log ' + m.params.entry.text.slice(0, 300) + ' ' + (m.params.entry.url || ''));
  if (m.method !== 'Fetch.requestPaused') return;
  const { requestId, request } = m.params, url = new URL(request.url);
  try {
    if (url.host === 'sim-app.test' && url.pathname.startsWith('/tanks/')) {
      const [code, body] = tankReply(request.method, decodeURIComponent(url.pathname.slice(7)), JSON.parse(request.postData || '{}'));
      return fulfil(requestId, JSON.stringify(body), 'application/json', code);
    }
    if (url.host === 'sim-app.test' && /^\/car\/[\w-]+\/raw$/.test(url.pathname)) { // the car page as a test drive: held, the user's own page left live
      url.searchParams.set('test_drive', '1');
      let html = await (await fetch(url)).text();
      if (fuelLevel !== undefined) html = html.replace(/"fuelLevel":(?:[\d.]+|null)/, `"fuelLevel":${fuelLevel}`);
      return fulfil(requestId, html, 'text/html; charset=utf-8');
    }
    if (url.host === 'sim-app.test' && url.pathname === '/drive.html') {
      let body = process.env.PAGE ? fs.readFileSync(process.env.PAGE, 'utf8') : await (await fetch(url)).text();
      for (const [a, b] of [hook, CAM]) { if (!body.includes(a)) problems.push('HOOK MISSING ' + a.slice(0, 40)); body = body.replace(a, b); }
      return fulfil(requestId, body, 'text/html');
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') { blocked.push(request.method + ' ' + url.pathname); return fulfil(requestId, '{}'); } // (never to the server)
  } catch (e) { problems.push('PROBE ' + e.message); }
  send('Fetch.continueRequest', { requestId });
});
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  navigator.sendBeacon = () => true;
  const W = window.WebSocket; window.WebSocket = function (u, p) { if (/:876[56]/.test(String(u))) return { readyState: 3, send() {}, close() {}, addEventListener() {} }; return new W(u, p); };
` });
await send('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] });
const ev = async (expr, wait = true) => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: wait }); return r.result?.value ?? r.exceptionDetails?.exception?.description ?? r; };
const shot = async name => { if (SHOTS) fs.writeFileSync(path.join(out, name + '.png'), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64')); };
const key = (code, type) => `dispatchEvent(new KeyboardEvent('${type}', { code: '${code}', key: '${code.replace('Key', '').toLowerCase()}', bubbles: true }))`;
const tap = async c => { await ev(key(c, 'keydown')); await sleep(90); await ev(key(c, 'keyup')); };
const results = [];
const check = (name, ok, got) => { results.push([ok ? 'PASS' : 'FAIL', name, JSON.stringify(got)]); console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(got)); };
const open = async (car, extra = '') => {
  await send('Page.navigate', { url: `${BASE}/drive.html?car=${car}&hour=12${extra}` });
  for (let i = 0; i < 90 && !(await ev('!!window.__dbg && !!document.querySelector("iframe")?.contentWindow?.CarTune?.on')); i++) await sleep(500);
  await sleep(+(process.env.SETTLE || 5000));
};
const hud = () => ev(`JSON.stringify({ pump: document.getElementById('pump').hidden ? null : document.getElementById('pump').textContent, tank: document.getElementById('hud-tank').hidden ? null : document.getElementById('hud-tank').innerText.replace(/\\n/g, ' | '), load: document.getElementById('hud-load').hidden ? null : document.getElementById('hud-load').innerText.replace(/\\n/g, ' | '), ignition: __dbg.carPage.ignition })`).then(JSON.parse);
const placeRig = bay => ev(`(() => { const g = __dbg, b = ${bay}; g.teleport({ x: b.x, y: b.y, z: b.z, heading: b.heading }); const m = g.rigSpan(); g.teleport({ x: 2 * b.x - m.x, y: b.y, z: 2 * b.z - m.z, heading: b.heading }); return 0; })()`); // (its middle on the bay's)
const startEngine = async () => { await tap('KeyI'); await sleep(700); await ev(key('KeyS', 'keydown')); await sleep(100); await tap('KeyI'); await sleep(400); await ev(key('KeyS', 'keyup')); await sleep(2500); await tap('KeyK'); await sleep(500); };
const engineOff = async () => { for (let k = 0; k < 3 && await ev('__dbg.carPage.ignition'); k++) { await tap('KeyI'); await sleep(800); } };
const above = (h = 34) => ev(`(window.__cam = c => { const s = __dbg.rigSpan?.() ?? __dbg.state; c.position.set(s.x + 14, ${h}, s.z + 14); c.up.set(0, 1, 0); c.lookAt(s.x, 0, s.z); }, 0)`);
const real0 = await Promise.all(['/tanks/home', '/home-tank'].map(u => fetch(BASE + u).then(async r => `${u} ${r.status} ${(await r.text()).slice(0, 160)}`).catch(e => `${u} ${e.message}`)));

if (PHASES.includes('rig')) {
  db = { tanker: { 95: 42500 }, home: { 95: 300 }, [STATION]: { 95: 40000 } }; log = [];
  await open('actros');
  await placeRig('g.TANKER_DEPOT.bays[0]'); await sleep(1500);
  check('depot menu opens under the gantry', await ev(`!document.getElementById('depot').hidden && __dbg.inTankerBay()?.place === 'depot'`), await ev(`__dbg.inTankerBay()?.place ?? null`));
  await ev(`document.querySelector('#depot-fuels [data-fuel="95"]').click(), 0`);
  await sleep(12000);
  const loaded = { page: await ev(`__dbg.level('tanker', '95')`), mock: lv('tanker', '95'), hud: await hud(), otherDisabled: await ev(`document.querySelector('#depot-fuels [data-fuel="98"]').disabled`) };
  check('the rig loads RON 95 to 44,000 L and stops there', loaded.page === 44000 && loaded.mock === 44000 && /Full: 44,000 L of RON 95/.test(loaded.hud.pump) && loaded.otherDisabled, loaded);
  await shot('1-depot-loaded');
  await ev(`document.querySelector('#depot .menu-leave').click(), 0`);
  // the run: from the house road's mouth on the valley road (the way in off it is rigSwept's, as the page loads; out on the
  // valley road the traffic can box a slow rig in), round its loop to the bay
  await ev(`(() => { const g = __dbg, a = g.HT.P[3], b = g.HT.P[5]; g.teleport({ x: a.x, y: 0, z: a.z, heading: Math.atan2(b.x - a.x, b.z - a.z) }); return 0; })()`);
  await sleep(1500);
  await startEngine();
  const n = await ev(`(window.__P = (() => { const g = __dbg, P = []; for (let i = 3; i <= g.HOME_BAY.i + 30; i++) P.push([g.HT.P[i].x, g.HT.P[i].z]); return P; })(), __P.length)`);
  await ev(`(() => { const P = __P, st = __dbg.state, held = new Set(), k = (c, t) => dispatchEvent(new KeyboardEvent(t, { code: c, key: c[3].toLowerCase(), bubbles: true }));
    const hold = (c, on) => { if (on !== held.has(c)) { k(c, on ? 'keydown' : 'keyup'); on ? held.add(c) : held.delete(c); } };
    let i = 0; window.__hits = 0; window.__npcHits = 0; window.__hitAt = []; window.__off = 0; window.__done = 0; window.__trace = [];
    window.__ap = () => {
      for (let j = i; j < Math.min(i + 8, P.length); j++) if (Math.hypot(P[j][0] - st.x, P[j][1] - st.z) < Math.hypot(P[i][0] - st.x, P[i][1] - st.z)) i = j;
      window.__off = Math.max(__off, Math.hypot(P[i][0] - st.x, P[i][1] - st.z));
      const [tx, tz] = P[Math.min(i + 3, P.length - 1)]; let err = Math.atan2(tx - st.x, tz - st.z) - st.heading; err = Math.atan2(Math.sin(err), Math.cos(err));
      __dbg.pad.s = Math.max(-1, Math.min(1, err * 2.5)); __dbg.pad.at = performance.now();
      const v = st.speed * 3.6, bay = __dbg.inTankerBay()?.place === 'home', want = bay ? 0 : Math.abs(err) > 0.3 ? 9 : 16;
      hold('KeyW', !bay && v < want - 1); hold('KeyS', bay || v > want + 3);
      if (st.hit) { const npc = Math.min(...__dbg.npcs.map(n => Math.hypot(n.at.x - st.x, n.at.z - st.z))); if (npc < 12) __npcHits++; else { __hits++; __hitAt.push([i, Math.round(st.x), Math.round(st.z), +st.hit.toFixed(2)]); } } // (a car of the traffic within 12 m: its knock, not the road's)
      if (performance.now() % 1000 < 17) __trace.push([Math.round(st.x), Math.round(st.z), Math.round(v)]);
      if (bay && Math.abs(st.speed) < 0.2) { hold('KeyW', false); window.__ap = null; window.__done = 1; }
    }; return 0; })()`);
  const t0 = Date.now(); let shotIn = false;
  while (Date.now() - t0 < 240000 && !(await ev('__done'))) { await sleep(1000); if (!shotIn && await ev(`__dbg.HT.P.some((p, k) => k > 4 && Math.hypot(p.x - __dbg.state.x, p.z - __dbg.state.z) < 4)`)) { shotIn = true; await sleep(3000); await shot('2-house-road'); } }
  const run = JSON.parse(await ev(`JSON.stringify({ done: __done, hits: __hits, trafficKnocks: __npcHits, hitAt: __hitAt.slice(0, 8), maxOffPath: +__off.toFixed(2), bay: __dbg.inTankerBay()?.place ?? null, points: ${n} })`));
  check('the rig drives the house road into its bay, touching nothing of the road\'s (the traffic\'s knocks counted apart)', run.done && !run.hits && run.maxOffPath < 4 && run.bay === 'home', run);
  await ev(key('KeyS', 'keyup'));
  await engineOff();
  await sleep(30000);
  const home = { home: levels('home').fuels, tanker95: lv('tanker', '95'), hud: await hud() };
  check('it unloads into the house\'s RON 95 till full (300 -> 1,500), nothing else moves', home.home['95'] === 1500 && FUELS.slice(1).every(f => home.home[f] === 1500) && Math.abs(home.tanker95 - 42800) < 0.1 && /RON 95 tank is full/.test(home.hud.pump), home);
  await shot('3-house-bay-chase'); await above(); await sleep(400); await shot('4-house-bay-above'); await ev('window.__cam = null, 0');
  // the K1 station's tanker bay
  await placeRig(`g.FUEL_SITES.find(f => f.key === '${STATION}').bay`); await sleep(1500);
  const st0 = levels(STATION).fuels, k0 = lv('tanker', '95');
  await sleep(10000);
  const st1 = { before: st0, after: levels(STATION).fuels, tanker95: [k0, lv('tanker', '95')], bay: await ev(`__dbg.haulBay?.place ?? null`), hud: await hud() };
  check('at the station\'s bay it unloads into its RON 95 only', st1.bay === STATION && st1.after['95'] > st0['95'] + 300 && FUELS.slice(1).every(f => st1.after[f] === 44000) && Math.abs((st1.after['95'] - st0['95']) - (k0 - st1.tanker95[1])) < 0.1, st1);
  await shot('5-station-bay-chase'); await above(40); await sleep(400); await shot('6-station-bay-above'); await ev('window.__cam = null, 0');
  console.log('mock log (rig):', JSON.stringify(log.filter(l => l[0] === 'POST').slice(0, 4)), '...', JSON.stringify(log.filter(l => l[0] === 'POST').slice(-3)), `(${log.length} requests)`);
}

if (PHASES.includes('diesel')) {
  db = { [STATION]: { diesel: 30000, 95: 40000 } }; log = []; fuelLevel = 0.15;
  await open('x1', '&at=home1'); // (on the drive: its basement bay is a pump too)
  const fuel = await ev('__dbg.carFuel()');
  const at = off => ev(`(() => { const g = __dbg, p = g.STATIONS.find(s => s.key === '${STATION}'), b = g.FUEL_SITES.find(f => f.key === '${STATION}').bay; g.teleport({ x: p.x + Math.sin(b.heading) * ${off}, y: p.y, z: p.z + Math.cos(b.heading) * ${off}, heading: b.heading }); return 0; })()`);
  const carL = () => ev(`parseFloat(document.querySelector('iframe').contentWindow.document.getElementById('fuel-pct')?.textContent)`);
  await at(-40); await sleep(1500); // (short of the pump, then onto it, then on past it: what the car took and the station gave, in full)
  const car0 = await carL(), st0 = levels(STATION).fuels;
  await at(0); await sleep(12000);
  const hudAt = await hud();
  await shot('7-diesel-pump');
  await at(40); await sleep(2500);
  const d = { fuel, car: [car0, await carL()], station: levels(STATION).fuels, hud: hudAt };
  check('a diesel car draws the station\'s diesel - what went into it - its petrol untouched', fuel === 'diesel' && d.car[1] > d.car[0] + 20 && Math.abs((st0.diesel - d.station.diesel) - (d.car[1] - d.car[0])) <= 1.5
    && d.station['95'] === 40000 && ['98', '102', 'e85'].every(f => d.station[f] === 44000), d);
  fuelLevel = undefined;
}

if (PHASES.includes('empty')) {
  log = []; fuelLevel = 0.15;
  await open('m140', '&at=home1');
  const fuel = await ev('__dbg.carFuel()');
  db = { [STATION]: { [fuel]: 0 } };
  await ev(`(() => { const g = __dbg, p = g.STATIONS.find(s => s.key === '${STATION}'), b = g.FUEL_SITES.find(f => f.key === '${STATION}').bay; g.teleport({ x: p.x, y: p.y, z: p.z, heading: b.heading }); return 0; })()`);
  await sleep(1500);
  const car0 = await ev(`document.querySelector('iframe').contentWindow.document.getElementById('fuel-pct')?.textContent`);
  await sleep(6000);
  const e = { fuel, carBefore: car0, carAfter: await ev(`document.querySelector('iframe').contentWindow.document.getElementById('fuel-pct')?.textContent`), station: levels(STATION).fuels, posts: log.filter(l => l[0] === 'POST' && l[1] === STATION).length, hud: await hud() };
  check('an empty station turns a car away (its grade, petrol)', fuel !== 'diesel' && e.carAfter === e.carBefore && e.station[fuel] === 0 && !e.posts && /No .* left here/.test(e.hud.pump), e);
  await shot('8-empty-station');
  fuelLevel = undefined;
}

if (PHASES.includes('dump')) {
  db = { tanker: { 98: 2000 } }; log = [];
  await open('actros');
  await placeRig('g.TANKER_DEPOT.bays[0]'); await sleep(1500);
  const before = { otherDisabled: await ev(`document.querySelector('#depot-fuels [data-fuel="95"]').disabled`), dump: await ev(`document.getElementById('depot-dump').disabled`) };
  await ev(`document.getElementById('depot-dump').click(), 0`);
  await sleep(1000);
  const hudOn = await hud();
  await engineOff();
  await sleep(20000);
  const d = { before, hudOn, page: await ev(`__dbg.level('tanker', '98')`), mock: levels('tanker').fuels, hud: await hud(),
    otherDisabled: await ev(`document.querySelector('#depot-fuels [data-fuel="95"]').disabled`), dump: await ev(`document.getElementById('depot-dump').disabled`) };
  check('Unload all at the depot drains the tanker to 0, then any fuel can be picked', before.otherDisabled && !before.dump && /Unloading RON 98 back to the depot|switch the engine off \(I\) to unload the RON 98/.test(hudOn.pump)
    && d.page === 0 && FUELS.every(f => d.mock[f] === 0) && !d.otherDisabled && d.dump && /pick the fuel/.test(d.hud.pump), d);
  await shot('9-depot-dumped');
}

if (PHASES.includes('testdrive')) {
  db = {}; log = [];
  await open('actros', '&test_drive=1');
  await placeRig('g.TANKER_DEPOT.bays[1]'); await sleep(1500);
  await ev(`document.querySelector('#depot-fuels [data-fuel="diesel"]').click(), 0`);
  await sleep(5000);
  const t = { page: await ev(`__dbg.level('tanker', 'diesel')`), mock: levels('tanker').fuels, posts: log.filter(l => l[0] === 'POST').length };
  check('a test drive loads on its own copy and sends nothing', t.page > 300 && !t.posts && FUELS.every(f => t.mock[f] === 0), t);
}

const real1 = await Promise.all(['/tanks/home', '/home-tank'].map(u => fetch(BASE + u).then(async r => `${u} ${r.status} ${(await r.text()).slice(0, 160)}`).catch(e => `${u} ${e.message}`)));
console.log('real tanks before:', JSON.stringify(real0), '\nreal tanks after: ', JSON.stringify(real1));
console.log('non-GET requests answered here (never sent):', JSON.stringify([...new Set(blocked)]));
console.log(results.filter(r => r[0] === 'FAIL').length ? `${results.filter(r => r[0] === 'FAIL').length} FAILED` : `all ${results.length} checks passed`);
console.log(problems.length ? 'PROBLEMS:\n' + [...new Set(problems)].join('\n') : 'no console errors');
await new Promise(r => { chrome.once('exit', r); try { chrome.kill('SIGKILL'); } catch { r(); } setTimeout(r, 3000); });
quit();
process.exit(0);
