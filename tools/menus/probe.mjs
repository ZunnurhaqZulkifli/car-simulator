// node tools/menus/probe.mjs <out dir> - the drive page's menus, headless (Chrome, --mute-audio, a fresh profile, killed
// on exit), with ROOT's drive.html + js/drive/** (default this checkout's public/), the rest from http://sim-app.test:
//   regions   every teleport's region and where it lands (to check the grouping against the map)
//   wheel     a wheel over the open Teleport, Settings and Weather menus scrolls them (scrollTop) and leaves the camera;
//             a wheel over the road still turns it (orbitYaw)
//   search    typing W A S D Space ` into the teleport search: no keys held, the car still, no menu toggled; filters; Esc
//             clears it, then closes
//   click     a card in each region, clicked with the mouse, lands on TELEPORTS[n]; the pad's { teleport: n } too
//   default   the region open on opening, at Home, Kuantan home and Melaka
//   shots     every menu at 1440x900 and 1280x720, and pad.html's places list at phone size (PNG in <out dir>)
//   country   the basement bay's countries (home's menu): Malaysia the one you're in, Germany and Japan greyed; a click or
//             Enter on Malaysia and a click on Germany do nothing; countryUrl drops ?at, keeps the rest; Germany made
//             clickable flies (the flight screen, then the page reloaded with ?country=de and the rest), which falls back
//             to Malaysia (not built yet)
//   desk      the airport's departures desk: shut 12 m off its box; in it, engine off, its board opens (not held): a line a
//             country (flight, city, country, side, status); greyed lines and Malaysia's do nothing (click, Enter, arrows);
//             Esc closes it for the stop; a line made clickable shows the flight screen ~1.6 s, then reloads with
//             ?country= set and ?at= dropped (the new page starts at its country's start: Malaysia's, the basement) - and
//             sends the server what a car swap does; shots at 1440 and 1280
// SAFE: drive.html only with ?test_drive=1, car pages as /raw?test_drive=1, every non-GET answered here (never sent), the
// pad relay (:8765, :8766) stubbed; the garage/mechanic/pit/home/depot menus are held open for their shots by a patch
// to the served loop.js and ui/fuel.js (window.__hold), not by driving into them.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { modulesJs } from '../modular/stage.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, '../..');
const WebSocket = createRequire(REPO + '/')('ws');
const OUT = path.resolve(process.argv[2] || 'menus-probe'), ROOT = path.resolve(process.env.ROOT || path.join(REPO, 'public'));
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const port = 9300 + Math.floor(Math.random() * 600), dir = fs.mkdtempSync(path.join(OUT, 'chrome-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`,
  '--use-angle=metal', '--enable-gpu', '--window-size=1440,900', '--force-device-scale-factor=1', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
  '--no-first-run', '--disable-features=LocalNetworkAccessChecks', 'about:blank'], { stdio: 'ignore' });
let gone = false;
const quit = () => { if (gone) return; gone = true; try { chrome.kill('SIGKILL'); } catch {} try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} };
process.on('exit', quit);
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { quit(); process.exit(1); });
process.on('uncaughtException', e => { console.error(e); quit(); process.exit(1); });
setTimeout(() => { console.error('probe timed out'); quit(); process.exit(1); }, 600e3).unref();

let targets;
for (let i = 0; i < 50; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break; } catch { await sleep(200); } }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.on('open', r));
let id = 0;
const pending = new Map(), send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const problems = [], blocked = [], pages = [], pageAt = []; // (pages: every drive.html loaded, its query; pageAt: when)
const fulfil = (requestId, body, type, code = 200) => send('Fetch.fulfillRequest', { requestId, responseCode: code, responseHeaders: [{ name: 'Content-Type', value: type }, { name: 'Cache-Control', value: 'no-store' }], body: Buffer.from(body).toString('base64') });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const HOLD = { '/js/drive/loop.js': /^(\s*)(garageEl|shopEl|pitEl|homeEl|homeSwap|deskEl)\.hidden = /gm, '/js/drive/ui/fuel.js': /^(\s*)(depotEl)\.hidden = (?=b\?\.place)/gm };
ws.on('message', async raw => {
  const m = JSON.parse(raw);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result ?? m.error); pending.delete(m.id); return; }
  if (m.method === 'Runtime.exceptionThrown') problems.push('EXC ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 300));
  if (m.method === 'Runtime.consoleAPICalled' && /error|assert/.test(m.params.type)) problems.push('console.' + m.params.type + ' ' + m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300));
  if (m.method !== 'Fetch.requestPaused') return;
  const { requestId, request } = m.params, url = new URL(request.url);
  try {
    if (request.method !== 'GET' && request.method !== 'HEAD') { blocked.push(request.method + ' ' + url.pathname); return fulfil(requestId, '{}', 'application/json'); } // never to the server
    if (url.host === 'sim-app.test' && url.pathname === '/drive.html') pages.push(url.search), pageAt.push(Date.now());
    if (url.host === 'sim-app.test' && (url.pathname === '/drive.html' || url.pathname === '/pad.html' || url.pathname.startsWith('/js/drive/') || url.pathname === '/drive/modules.js' || /^\/js\/johor(\.js|-terrain\.bin)$/.test(url.pathname))) {
      if (url.pathname === '/drive/modules.js') return fulfil(requestId, modulesJs(ROOT), TYPES['.js']);
      const file = path.join(ROOT, url.pathname);
      if (!fs.existsSync(file)) return fulfil(requestId, 'not found', 'text/plain', 404);
      let body = fs.readFileSync(file);
      if (HOLD[url.pathname]) body = body.toString().replace(HOLD[url.pathname], '$1if (!window.__hold) $2.hidden = ');
      return fulfil(requestId, body, TYPES[path.extname(file)] ?? 'application/octet-stream');
    }
    if (url.host === 'sim-app.test' && /^\/car\/[\w-]+\/raw$/.test(url.pathname)) { url.searchParams.set('test_drive', '1'); return send('Fetch.continueRequest', { requestId, url: url.href }); } // (a car page always as a test drive)
  } catch (e) { problems.push('PROBE ' + e.message); }
  send('Fetch.continueRequest', { requestId });
});
await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  navigator.sendBeacon = () => true;
  const W = window.WebSocket; window.WebSocket = function (u, p) { if (/:876[56]|\\/pad/.test(String(u))) return (window.__padWs = { readyState: 3, send() {}, close() {}, addEventListener() {} }); return new W(u, p); }; Object.assign(window.WebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });` });
await send('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] });
const ev = async (expr, wait = true) => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: wait }); if (r.exceptionDetails) throw new Error(expr.slice(0, 80) + ': ' + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)); return r.result?.value; };
const size = (width, height, mobile = false) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile });
const shot = async name => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(r.data, 'base64')); return path.join(OUT, name + '.png'); };
const mouse = (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, ...extra });
const click = async sel => { const r = await ev(`(() => { const b = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; })()`); await mouse('mousePressed', ...r); await mouse('mouseReleased', ...r); };
const wheel = (x, y, dy, dx = 0) => send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: dx, deltaY: dy });
const typeKey = async (key, code, text) => { await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, text, windowsVirtualKeyCode: key.length === 1 ? key.toUpperCase().charCodeAt(0) : 0 }); await sleep(40); await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code }); await sleep(40); };
const ok = (cond, what) => { console.log((cond ? 'PASS ' : 'FAIL ') + what); if (!cond) process.exitCode = 1; };
const pos = () => ev(`({ x: __dbg.state.x, z: __dbg.state.z, keys: __dbg.keys.size, yaw: __dbg.orbitYaw, open: [...document.querySelectorAll('.menu, #overview')].filter(m => !m.hidden).map(m => m.id), panel: __dbg.panelOpen })`);

await size(1440, 900);
await send('Page.navigate', { url: 'http://sim-app.test/drive.html?car=x1&test_drive=1&hour=12&season=summer&sky=clear' });
let ready = false;
const loaded = async () => { ready = false; for (let i = 0; i < 120 && !ready; i++) { await sleep(500); ready = await ev('!!window.__dbg && !!document.querySelector("iframe")?.contentWindow?.CarTune?.on').catch(() => false); } };
await loaded();
if (!ready) { console.log('NOT READY', problems); quit(); process.exit(1); }
await sleep(4000);

// regions: each teleport, its region, where it lands
const tps = await ev(`__dbg.TELEPORTS.map(([name, where, s, region, kind]) => [name, region, kind, s && Math.round(s.x), s && Math.round(s.z)])`); // (another country's: no spot here)
fs.writeFileSync(path.join(OUT, 'regions.txt'), tps.map((t, n) => `${n}\t${t.join('\t')}`).join('\n') + '\n');
ok(tps.every(t => t[1] && t[2]), `every teleport has a region and a kind (${tps.length})`);
ok(await ev(`__dbg.TELEPORTS.every(t => t[3] in __dbg.REGIONS && t[4] in __dbg.TP_KINDS)`), 'their regions and kinds are known');

// wheel: over each open menu it scrolls it, not the camera; over the road it turns the camera
await size(1000, 440); // (short, so each menu has something to scroll)
await sleep(300);
const toggles = { teleport: '__dbg.toggleTeleport()', settings: '__dbg.toggleSettings()', weather: '__dbg.toggleWeather()' };
for (const [m, open] of Object.entries(toggles)) {
  await ev(`(${open}, 0)`); await sleep(300);
  if (m === 'teleport') await click('#tp-tabs [data-region="kuantan"]'), await sleep(200);
  const at = await ev(`(() => { const b = document.querySelector('#${m} .menu-body').getBoundingClientRect(); return [b.x + b.width / 2, b.y + Math.min(b.height / 2, 120), document.querySelector('#${m} .menu-body').scrollHeight - document.querySelector('#${m} .menu-body').clientHeight]; })()`);
  const y0 = await ev('__dbg.orbitYaw'), s0 = await ev(`document.querySelector('#${m} .menu-body').scrollTop`);
  for (let i = 0; i < 4; i++) await wheel(at[0], at[1], 120, 40), await sleep(60);
  await sleep(300);
  const y1 = await ev('__dbg.orbitYaw'), s1 = await ev(`document.querySelector('#${m} .menu-body').scrollTop`);
  ok(at[2] > 0, `${m}: has more than fits at 1000x440 (${at[2]} px to scroll)`);
  ok(s1 > s0, `${m}: a wheel over it scrolls it (scrollTop ${s0} -> ${s1})`);
  ok(y1 === y0, `${m}: and leaves the camera (orbitYaw ${y0} -> ${y1})`);
  await ev(`(document.getElementById('${m}').hidden = true, 0)`);
}
{
  const y0 = await ev('__dbg.orbitYaw');
  await wheel(500, 300, 0, 120); await sleep(200);
  const y1 = await ev('__dbg.orbitYaw');
  ok(y1 !== y0, `over the road a wheel turns the camera (orbitYaw ${y0.toFixed(3)} -> ${y1.toFixed(3)})`);
  await ev('(__dbg.resetLook(), 0)');
}
await size(1440, 900); await sleep(300);

// search: typing into it drives nothing and toggles nothing
await ev('(__dbg.toggleTeleport(), 0)'); await sleep(200);
await click('#tp-find'); await sleep(100);
const p0 = await pos();
for (const [key, code, text] of [['w', 'KeyW', 'w'], ['a', 'KeyA', 'a'], ['s', 'KeyS', 's'], ['d', 'KeyD', 'd'], [' ', 'Space', ' '], ['`', 'Backquote', '`'], ['\\', 'Backslash', '\\'], [']', 'BracketRight', ']'], ["'", 'Quote', "'"], ['c', 'KeyC', 'c']]) {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, text }); await sleep(250); // (held a moment: a drive key would show in keys)
  const mid = await pos();
  if (mid.keys) ok(false, `typing ${code} in the search holds a drive key`);
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code }); await sleep(40);
}
const p1 = await pos(), typed = await ev(`document.getElementById('tp-find').value`);
ok(typed === "wasd `\\]'c", `the search got every key typed (${JSON.stringify(typed)})`);
ok(Math.hypot(p1.x - p0.x, p1.z - p0.z) < 0.05 && p1.keys === 0, `the car stayed put, no drive key held (moved ${Math.hypot(p1.x - p0.x, p1.z - p0.z).toFixed(3)} m)`);
ok(JSON.stringify(p1.open) === '["teleport"]' && !p1.panel, `only the teleport menu is open (${p1.open}), no car menu`);
await ev(`(document.getElementById('tp-find').value = '', 0)`);
for (const ch of 'mela') await typeKey(ch, 'Key' + ch.toUpperCase(), ch);
const found = await ev(`[...document.querySelectorAll('#teleport-places button')].map(b => b.textContent)`);
ok(found.length >= 1 && found.every(t => /mela/i.test(t)), `"mela" finds ${JSON.stringify(found)}`);
await ev(`(document.getElementById('tp-find').value = '', 0)`);
for (const ch of 'toll') await typeKey(ch, 'Key' + ch.toUpperCase(), ch);
const tolls = await ev(`[...document.querySelectorAll('#teleport-places button small')].map(b => b.textContent.split(' · ')[0])`);
ok(new Set(tolls).size > 1, `"toll" finds places in ${new Set(tolls).size} regions, each card naming its region (${[...new Set(tolls)]})`);
await shot('teleport-search-1440');
await typeKey('Escape', 'Escape');
ok(await ev(`document.getElementById('tp-find').value === '' && !document.getElementById('teleport').hidden`), 'Esc clears the search, the menu stays');
await typeKey('Escape', 'Escape');
ok(await ev(`document.getElementById('teleport').hidden`), 'Esc again closes it');

// click: a card in each region, with the mouse; then the pad's index
const regions = await ev('__dbg.HERE_REGIONS'), away = await ev('Object.keys(__dbg.COUNTRIES)'); // (the tabs: the regions with a teleport - another country's flies: below)
for (const r of regions.filter(r => !away.includes(r))) {
  await ev('(__dbg.toggleTeleport(), 0)'); await sleep(150);
  await click(`#tp-tabs [data-region="${r}"]`); await sleep(100);
  const n = await ev(`(() => { const b = [...document.querySelectorAll('#teleport-places button')]; const pick = b[Math.floor(b.length / 2)]; pick.scrollIntoView({ block: 'center' }); return +pick.dataset.to; })()`);
  await sleep(100);
  await click(`#teleport-places [data-to="${n}"]`); await sleep(400);
  const p = await pos(), t = tps[n];
  ok(Math.hypot(p.x - t[3], p.z - t[4]) < 3 && !p.open.includes('teleport'), `${r}: clicked "${t[0]}", landed at (${Math.round(p.x)}, ${Math.round(p.z)}) = TELEPORTS[${n}] (${t[3]}, ${t[4]})`);
}
for (const n of [1, tps.length - 1]) {
  await ev(`(window.__padWs.onmessage({ data: JSON.stringify({ teleport: ${n} }) }), 0)`); await sleep(300);
  const p = await pos();
  ok(Math.hypot(p.x - tps[n][3], p.z - tps[n][4]) < 3, `the pad's { teleport: ${n} } lands at "${tps[n][0]}"`);
}
const ovTo = await ev(`(() => { const o = __dbg.mapOverview(); return { to: o.to.slice(0, 2), n: o.to.length, regions: o.regions }; })()`);
ok(ovTo.n === tps.length && ovTo.to[0].length === 4 && ovTo.regions.length === regions.length, `mapOverview's to: [name, where, region, kind] ${JSON.stringify(ovTo.to[0])}`);

// default region: the nearest teleport's
for (const [name, want] of [['Home', 'city'], ['Kuantan home', 'kuantan'], ['Melaka', 'johor'], ['Genting lookout', 'karak'], ['Racetrack', 'tracks']]) {
  await ev(`(__dbg.teleport(__dbg.TELEPORTS.find(t => t[0] === ${JSON.stringify(name)})[2]), __dbg.state.x += 30, 0)`); await sleep(200); // (30 m off the spot)
  await ev('(__dbg.toggleTeleport(), 0)'); await sleep(150);
  const on = await ev(`document.querySelector('#tp-tabs .on')?.dataset.region`);
  ok(on === want, `near ${name} it opens on ${on} (want ${want})`);
  if (name === 'Kuantan home') await shot('teleport-kuantan-1440');
  await ev(`(document.getElementById('teleport').hidden = true, 0)`);
}

// shots: every menu at both sizes
const menus = { garage: '', shop: '', pit: '', home: `document.getElementById('home').hidden = document.getElementById('home-swap').hidden = false`, depot: '', desk: '', teleport: '__dbg.toggleTeleport()', weather: '__dbg.toggleWeather()',
  'settings-gfx': `__dbg.toggleSettings(), document.querySelector('#set-tabs [data-tab=gfx]').click()`, 'settings-cam': `__dbg.toggleSettings(), document.querySelector('#set-tabs [data-tab=cam]').click()`,
  'settings-audio': `__dbg.toggleSettings(), document.querySelector('#set-tabs [data-tab=audio]').click()`, 'settings-pad': `__dbg.toggleSettings(), document.querySelector('#set-tabs [data-tab=pad]').click()` };
const shots = [];
await ev('(window.__hold = true, 0)');
for (const [w, h] of [[1440, 900], [1280, 720]]) {
  await size(w, h); await sleep(400);
  for (const [m, open] of Object.entries(menus)) {
    const el = m.split('-')[0];
    await ev(`(document.querySelectorAll('.menu').forEach(e => e.hidden = true), ${open || `document.getElementById('${el}').hidden = false`}, 0)`); await sleep(350);
    const fit = await ev(`(() => { const r = document.getElementById('${el}').getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; })()`);
    ok(fit, `${m} at ${w}x${h} fits the window`);
    shots.push(await shot(`${m}-${w}`));
    if (m === 'teleport') { await click('#tp-tabs [data-region="karak"]'); await sleep(200); shots.push(await shot(`teleport-karak-${w}`)); }
  }
  await ev(`(document.querySelectorAll('.menu').forEach(e => e.hidden = true), 0)`);
}
await ev('(window.__hold = false, 0)');
await ev(`(__dbg.toggleOverview(), 0)`); await sleep(500); shots.push(await shot('overview-1280')); await ev(`(__dbg.toggleOverview(), 0)`);

// the pad: its places list, grouped, at phone size (landscape), fed the drive page's own overview
// country: the bay's countries in home's menu (held open), then a flight
await size(1440, 900); await sleep(300);
await ev(`(window.__hold = true, document.querySelectorAll('.menu').forEach(e => e.hidden = true), document.getElementById('home').hidden = document.getElementById('home-swap').hidden = false, document.getElementById('home-countries').scrollIntoView({ block: 'center' }), 0)`); await sleep(350);
const cards = await ev(`[...document.querySelectorAll('#home-countries button')].map(b => [b.dataset.country, b.classList.contains('on'), b.disabled, b.textContent])`);
ok(await ev('__dbg.country.code') === 'my' && await ev('__dbg.country === __dbg.COUNTRIES.my'), `no ?country=: the country is Malaysia (__dbg.country ${await ev('__dbg.country.name')})`);
ok(JSON.stringify(cards.map(c => c[0])) === '["my","de","jp"]', `three cards: ${JSON.stringify(cards.map(c => c[3]))}`);
ok(cards[0][1] && !cards[0][2] && /You are here/.test(cards[0][3]), 'Malaysia: on, enabled, "You are here"');
ok(!cards[1][1] && !cards[1][2] && /Fly there/.test(cards[1][3]) && !cards[2][1] && cards[2][2] && /Coming soon/.test(cards[2][3]), 'Germany: enabled, "Fly there"; Japan: disabled, "Coming soon"');
shots.push(await shot('home-countries-1440'));
const still = async (what, n0, href0) => { await sleep(800); const s = await ev(`({ href: location.href, home: !document.getElementById('home').hidden, panel: __dbg.panelOpen, keys: __dbg.keys.size })`);
  ok(pages.length === n0 && s.href === href0 && s.home && !s.panel && !s.keys, `${what}: nothing happens (no reload, home's menu still open, no car menu, no key held)`); };
{
  const n0 = pages.length, href0 = await ev('location.href');
  await click('#home-countries [data-country="my"]'); await still('a click on Malaysia', n0, href0);
  await click('#home-countries [data-country="jp"]'); await still('a click on greyed Japan', n0, href0);
  await ev(`(document.querySelector('#home-countries [data-country="my"]').focus(), 0)`);
  const arrow = async (key, vk) => { await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key, code: key, windowsVirtualKeyCode: vk }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: vk }); await sleep(100); return ev(`document.activeElement.dataset.country`); };
  const f1 = await arrow('ArrowRight', 39), f2 = await arrow('ArrowRight', 39), f3 = await arrow('ArrowLeft', 37);
  ok(f1 === 'de' && f2 === 'de' && f3 === 'my', `ArrowRight from Malaysia: on to Germany (${f1}), no further (Japan greyed: ${f2}); ArrowLeft back (${f3})`);
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', text: '\r', windowsVirtualKeyCode: 13 }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await still('Enter on Malaysia', n0, href0);
}
await size(1280, 720); await sleep(300); await ev(`(document.getElementById('home-countries').scrollIntoView({ block: 'center' }), 0)`); await sleep(200);
shots.push(await shot('home-countries-1280'));
await size(1440, 900); await sleep(300);
const url = await ev(`[__dbg.countryUrl('de'), __dbg.countryUrl('my', '?car=bmw-m3&at=bay3&test_drive=1&country=de&hour=5'), __dbg.countryUrl('de', '?car=x1&at=bay3&test_drive=1', 'tp2')]`);
ok(url[0] === '?car=x1&test_drive=1&hour=12&season=summer&sky=clear&country=de', `countryUrl('de') keeps this page's params: ${url[0]}`);
ok(url[1] === '?car=bmw-m3&test_drive=1&country=my&hour=5', `countryUrl('my', ...) replaces ?country=, drops ?at, keeps ?car, ?test_drive, ?hour: ${url[1]}`);
ok(url[2] === '?car=x1&at=tp2&test_drive=1&country=de', `countryUrl('de', ..., 'tp2') - a teleport's flight - sets ?at=tp2: ${url[2]}`);
// a flight lands on another page: wait for it (the new page, not the old one still up), then for it to be ready
const BASE = '?car=x1&test_drive=1&hour=12&season=summer&sky=clear';
const landed = async (n0, want) => { for (let i = 0; i < 100 && pages.length === n0; i++) await sleep(50); for (let i = 0; i < 100 && (await ev('location.search').catch(() => '')) !== want; i++) await sleep(100); await loaded(); await sleep(1500); };
const where = () => ev(`({ code: __dbg.country.code, x: __dbg.state.x, z: __dbg.state.z, desk: __dbg.atDesk(), tabs: __dbg.HERE_REGIONS, flight: !document.getElementById('flight').hidden && document.querySelector('#flight b').textContent })`);
const near = (w, s) => s && Math.hypot(w.x - s.x, w.z - s.z) < 3;
{ // MY -> DE from home's countries: a click on Germany, the flight, the page again in Germany at its start
  const n0 = pages.length;
  await click('#home-countries [data-country="de"]'); await sleep(300);
  ok(await ev(`!document.getElementById('flight').hidden && document.querySelector('#flight b').textContent === 'DR 202 to Nürburg' && document.querySelector('#flight small').textContent === 'Leaving Malaysia…'`), 'the flight screen: DR 202 to Nürburg, leaving Malaysia');
  shots.push(await shot('home-flight-1440'));
  await landed(n0, BASE + '&country=de');
  const w = await where(), start = await ev('__dbg.pitSpot(__dbg.PITS[0])');
  ok(ready && pages.length === n0 + 1 && pages.at(-1) === BASE + '&country=de', `MY -> DE (home's countries): the flight reloads with ${pages.at(-1)}`);
  ok(w.code === 'de' && near(w, start) && !problems.length, `in Germany, at its start: outside the Nordschleife's team garage (${Math.round(w.x)}, ${Math.round(w.z)}), no errors`);
  await ev('(__dbg.toggleTeleport(), 0)'); await sleep(300);
  const cardsDe = await ev(`[...document.querySelectorAll('#teleport-places button')].map(b => [+b.dataset.to, b.textContent])`);
  ok(JSON.stringify(w.tabs) === '["tracks","my"]' && JSON.stringify(cardsDe.map(c => c[0])) === '[2,3]', `Germany's teleport menu: its own tab ${JSON.stringify(w.tabs)}, open on the Nordschleife's ${JSON.stringify(cardsDe.map(c => c[1]))}`);
  shots.push(await shot('teleport-de-1440'));
  await click('#tp-tabs [data-region="my"]'); await sleep(200);
  const my = await ev(`[...document.querySelectorAll('#teleport-places button')].map(b => [+b.dataset.to, b.querySelector('small').textContent])`);
  ok(my.length === tps.length - 2 && my.every(([, t]) => /^Fly to Kuala Lumpur · /.test(t)), `its Malaysia tab: Malaysia's ${my.length} teleports, each "Fly to Kuala Lumpur · ..."`);
  shots.push(await shot('teleport-de-my-1440'));
}
{ // DE -> MY by a teleport: Malaysia's Home, clicked in Germany's menu - the flight lands on it
  const n0 = pages.length, home = tps.findIndex(t => t[0] === 'Home');
  await ev(`document.querySelector('#teleport-places [data-to="${home}"]').scrollIntoView({ block: 'center' })`); await sleep(100);
  await click(`#teleport-places [data-to="${home}"]`); await sleep(300);
  ok((await where()).flight === 'DR 101 to Kuala Lumpur', 'the flight screen: DR 101 to Kuala Lumpur');
  await landed(n0, BASE + `&country=my&at=tp${home}`);
  const w = await where();
  ok(pages.at(-1) === BASE + `&country=my&at=tp${home}` && w.code === 'my' && Math.hypot(w.x - tps[home][3], w.z - tps[home][4]) < 3 && !problems.length, `DE -> MY by a teleport: ${pages.at(-1)}, landed at Home (${Math.round(w.x)}, ${Math.round(w.z)})`);
}
{ // MY -> DE by a teleport: the Nordschleife, clicked in Malaysia's menu (its Germany tab)
  await ev('(__dbg.toggleTeleport(), 0)'); await sleep(300);
  ok(JSON.stringify(await ev('__dbg.HERE_REGIONS')) === JSON.stringify([...regions]) && regions.includes('de'), `Malaysia's teleport menu has a Germany tab: ${JSON.stringify(regions)}`);
  await click('#tp-tabs [data-region="de"]'); await sleep(200);
  const de = await ev(`[...document.querySelectorAll('#teleport-places button')].map(b => [+b.dataset.to, b.querySelector('small').textContent])`);
  ok(JSON.stringify(de.map(c => c[0])) === '[2,3]' && de.every(([, t]) => /^Fly to Nürburg · /.test(t)), `its Germany tab: the Nordschleife's two, "Fly to Nürburg · ..." (${JSON.stringify(de)})`);
  shots.push(await shot('teleport-my-de-1440'));
  const n0 = pages.length;
  await click('#teleport-places [data-to="2"]'); await sleep(300);
  ok((await where()).flight === 'DR 202 to Nürburg', 'the flight screen: DR 202 to Nürburg');
  await landed(n0, BASE + '&country=de&at=tp2');
  const w = await where(), grid = await ev('__dbg.TELEPORTS[2][2]');
  ok(pages.at(-1) === BASE + '&country=de&at=tp2' && w.code === 'de' && near(w, grid) && !problems.length, `MY -> DE by a teleport: ${pages.at(-1)}, on the Nordschleife's grid (${Math.round(w.x)}, ${Math.round(w.z)})`);
}
{ // the pad by index across countries: in Germany, { teleport: <Airport departures> } - Malaysia's - flies there, into the desk's box
  const n0 = pages.length, desk = tps.length - 1;
  await ev(`(window.__padWs.onmessage({ data: JSON.stringify({ teleport: ${desk} }) }), 0)`); await sleep(300);
  ok((await where()).flight === 'DR 101 to Kuala Lumpur', `the pad's { teleport: ${desk} } in Germany: the flight to Kuala Lumpur`);
  await landed(n0, BASE + `&country=my&at=tp${desk}`);
  const w = await where();
  ok(pages.at(-1) === BASE + `&country=my&at=tp${desk}` && w.code === 'my' && w.desk && !problems.length, `the pad by index across countries: ${pages.at(-1)}, in the departures desk's box`);
  const back = await ev(`(window.__padWs.onmessage({ data: JSON.stringify({ teleport: 1 }) }), 0)`); await sleep(400);
  ok(near(await where(), { x: tps[1][3], z: tps[1][4] }) && pages.length === n0 + 1, `and { teleport: 1 } in Malaysia lands at "${tps[1][0]}" (no flight)`);
}
const overviewMy = await ev('JSON.stringify(__dbg.mapOverview())');
{ // desk: the departures desk, opened for real (not held) by stopping in its box
  const tp = await ev(`__dbg.TELEPORTS.findIndex(t => t[0] === 'Airport departures')`);
  ok(tp === await ev('__dbg.TELEPORTS.length - 1') && await ev(`__dbg.TELEPORTS[${tp}][3] === 'tracks' && __dbg.TELEPORTS[${tp}][4] === 'road'`), `"Airport departures" is the last teleport (${tp}), in the airfield's region and kind`);
  const desk = () => ev(`({ open: !document.getElementById('desk').hidden, flight: !document.getElementById('flight').hidden, at: __dbg.atDesk(), ign: !!__dbg.carPage.ignition, href: location.href, panel: __dbg.panelOpen, keys: __dbg.keys.size })`);
  await ev(`(document.querySelectorAll('.menu').forEach(e => e.hidden = true), __dbg.teleport({ ...__dbg.TELEPORTS[${tp}][2], x: __dbg.TELEPORTS[${tp}][2].x + 12 }), 0)`); await sleep(600);
  let d = await desk();
  ok(!d.open && !d.at, 'off its box (12 m on): the desk stays shut');
  await ev(`(__dbg.teleport(__dbg.TELEPORTS[${tp}][2]), 0)`); await sleep(600);
  d = await desk();
  ok(d.open && d.at && !d.ign, `in its box, engine off: the board opens (${JSON.stringify({ open: d.open, at: d.at, ignition: d.ign })})`);
  const rows = await ev(`[...document.querySelectorAll('#desk-board button')].map(b => [b.dataset.country, b.classList.contains('on'), b.disabled, [...b.children].map(c => c.textContent)])`);
  ok(JSON.stringify(rows.map(r => r[3])) === JSON.stringify([['DR 101', 'Kuala Lumpur', 'Malaysia', 'Left', 'You are here'], ['DR 202', 'Nürburg', 'Germany', 'Right', 'Boarding'], ['DR 303', 'Tokyo', 'Japan', 'Left', 'Coming soon']]),
    `the board: ${JSON.stringify(rows.map(r => r[3].join(' | ')))}`);
  ok(rows[0][0] === 'my' && rows[0][1] && !rows[0][2] && !rows[1][1] && !rows[1][2] && !rows[2][1] && rows[2][2], 'Malaysia on (you are here), Germany boarding, Japan greyed');
  for (const [w, h] of [[1440, 900], [1280, 720]]) {
    await size(w, h); await sleep(400);
    ok(await ev(`(() => { const r = document.getElementById('desk').getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; })()`), `desk at ${w}x${h} fits the window`);
    shots.push(await shot(`desk-open-${w}`));
  }
  await size(1440, 900); await sleep(300);
  const quiet = async what => { const n0 = pages.length, href0 = (await desk()).href; await sleep(800); const s = await desk();
    ok(pages.length === n0 && s.href === href0 && s.open && !s.flight && !s.panel && !s.keys, `${what}: nothing happens (no flight, no reload, the board still open, no car menu, no key held)`); };
  await click('#desk-board [data-country="my"]'); await quiet('a click on Malaysia (you are here)');
  await click('#desk-board [data-country="jp"]'); await quiet('a click on greyed Japan');
  await ev(`(document.querySelector('#desk-board [data-country="my"]').focus(), 0)`);
  const arrow = async (key, vk) => { await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key, code: key, windowsVirtualKeyCode: vk }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: vk }); await sleep(100); return ev(`document.activeElement.dataset.country`); };
  const f1 = await arrow('ArrowDown', 40), f2 = await arrow('ArrowDown', 40), f3 = await arrow('ArrowUp', 38);
  ok(f1 === 'de' && f2 === 'de' && f3 === 'my', `ArrowDown from Malaysia: on to Germany (${f1}), no further (Japan greyed: ${f2}); ArrowUp back (${f3})`);
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', text: '\r', windowsVirtualKeyCode: 13 }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await quiet('Enter on Malaysia');
  await ev(`(document.activeElement.blur(), 0)`);
  await typeKey('Escape', 'Escape'); await sleep(600);
  d = await desk();
  ok(!d.open && d.at, 'Esc closes it, and it stays shut for this stop');
  await ev(`(__dbg.teleport({ ...__dbg.TELEPORTS[${tp}][2], x: __dbg.TELEPORTS[${tp}][2].x + 12 }), 0)`); await sleep(300);
  await ev(`(__dbg.teleport(__dbg.TELEPORTS[${tp}][2]), 0)`); await sleep(600);
  ok((await desk()).open, 'out of the box and back: it opens again');
  // a flight: Japan made clickable, this page's URL given an ?at= (a Malaysian start) - it must go, so Japan's start wins
  await size(1280, 720); await sleep(300);
  await ev(`(document.querySelector('#desk-board [data-country="jp"]').disabled = false, history.replaceState(null, '', location.pathname + location.search + '&at=home1'), 0)`);
  const n0 = pages.length, b0 = blocked.length, t0 = Date.now();
  await click('#desk-board [data-country="jp"]'); await sleep(300);
  const f = await ev(`({ on: !document.getElementById('flight').hidden, b: document.querySelector('#flight b').textContent, small: document.querySelector('#flight small').textContent, fits: (r => r.width === innerWidth && r.height === innerHeight)(document.getElementById('flight').getBoundingClientRect()) })`);
  ok(f.on && f.fits && f.b === 'DR 303 to Tokyo' && f.small === 'Leaving Malaysia…', `the flight screen, full-window: "${f.b}", "${f.small}"`);
  shots.push(await shot('desk-flight-1280'));
  for (let i = 0; i < 100 && pages.length === n0; i++) await sleep(50);
  const took = pageAt[n0] - t0;
  for (let i = 0; i < 100 && !/country=jp/.test(await ev('location.search').catch(() => '')); i++) await sleep(100);
  await loaded();
  ok(ready && pages.length === n0 + 1 && /&country=jp$/.test(pages.at(-1)) && !/at=/.test(pages.at(-1)), `the flight reloads with ${pages.at(-1)} (?at= dropped)`);
  ok(took >= 1400 && took <= 2600, `the flight screen held ${took} ms before the reload`);
  ok(await ev('__dbg.country.code') === 'my' && await ev('__dbg.inBasement(__dbg.state.x, __dbg.state.z, __dbg.state.y)'), "?country=jp (not built yet) is Malaysia, started at its start (the basement), not ?at=home1's drive");
  const flightSent = blocked.slice(b0).sort();
  await sleep(2000);
  const b1 = blocked.length;
  await ev(`(__dbg.swapCar(__dbg.CAR.page, 'basement'), 0)`); // (a car swap's reload, the same car, for what it sends)
  for (let i = 0; i < 100 && !/at=basement/.test(await ev('location.search').catch(() => '')); i++) await sleep(100); // (the new page, not the old one still up)
  await loaded();
  const swapSent = blocked.slice(b1).sort();
  ok(JSON.stringify(flightSent) === JSON.stringify(swapSent), `the flight sends the server what a car swap does: ${JSON.stringify(flightSent)} / swap ${JSON.stringify(swapSent)} (every non-GET answered here, never sent)`);
  await size(1440, 900); await sleep(2000);
  // MY -> DE by the desk: in its box, engine off, Germany's line - the flight, Germany at its start (?at= dropped)
  await ev(`(document.querySelectorAll('.menu').forEach(e => e.hidden = true), __dbg.teleport(__dbg.TELEPORTS[${tp}][2]), 0)`); await sleep(800);
  ok((await desk()).open, 'back at the desk (a new page, engine off): the board open');
  const n1 = pages.length;
  await click('#desk-board [data-country="de"]'); await sleep(300);
  ok((await where()).flight === 'DR 202 to Nürburg', 'a click on Germany: the flight screen, DR 202 to Nürburg');
  await landed(n1, BASE + '&country=de');
  const w = await where(), start = await ev('__dbg.pitSpot(__dbg.PITS[0])');
  ok(/&country=de$/.test(pages.at(-1)) && !/at=/.test(pages.at(-1)) && w.code === 'de' && near(w, start) && !problems.length, `MY -> DE by the desk: ${pages.at(-1)}, in Germany at its start (DE -> MY: by a teleport above - Germany has no desk yet)`);
}
const overviewDe = await ev('JSON.stringify(__dbg.mapOverview())');
await size(852, 393, true);
await send('Page.navigate', { url: 'http://sim-app.test/pad.html' }); await sleep(2500);
for (const [o, code, n] of [[overviewMy, 'my', regions.length], [overviewDe, 'de', 2]]) {
  await ev(`(gotWorld(${o}), document.getElementById('intro').hidden = true, document.getElementById('extras').hidden = false, 0)`); await sleep(800);
  const heads = await ev(`[...document.querySelectorAll('#places h4')].map(h => h.textContent)`), keys = await ev(`document.querySelectorAll('#places .key').length`);
  ok(heads.length === n && keys === tps.length, `pad (${code}'s overview): ${heads.length} region headings ${JSON.stringify(heads)}, every teleport (${keys}) under one`);
  shots.push(await shot(`pad-places-${code}`));
  await ev(`(document.getElementById('places').scrollTop = 99999, 0)`); await sleep(200); shots.push(await shot(`pad-places-${code}-end`));
}
console.log('problems', problems.length ? problems : 'none', 'blocked', [...new Set(blocked)]);
console.log('shots in', OUT);
quit();
process.exit();
