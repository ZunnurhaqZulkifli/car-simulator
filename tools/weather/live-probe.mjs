// node tools/weather/live-probe.mjs <out dir> - Live weather follows the country, headless (Chrome, --mute-audio, a fresh
// profile, killed on exit), with ROOT's drive.html + js/drive/** (default this checkout's public/), the rest from
// http://sim-app.test. Open-Meteo is answered here with a canned snow code (73), never fetched:
//   my   ?country=my, Live on: the clock is Asia/Kuala_Lumpur's, the request is for KL's lat/lon, the menu names Kuala
//        Lumpur, the season stays spring and the snow code falls as rain (tropical); a shot of the menu
//   de   the page's country made Germany's (its tz, spot, place; not tropical), Live again: Europe/Berlin's clock, the
//        Nürburg URL, "the Nürburgring" text, the season from the date, snow stays snow - today's behaviour
// SAFE: drive.html only with ?test_drive=1, car pages as /raw?test_drive=1, every non-GET answered here (never sent), the
// pad relay (:8765, :8766) stubbed.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { modulesJs, TYPES } from '../modular/stage.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, '../..');
const WebSocket = createRequire(REPO + '/')('ws');
if (!process.argv[2]) { console.error('usage: node tools/weather/live-probe.mjs <out dir>'); process.exit(2); }
const OUT = path.resolve(process.argv[2]), ROOT = path.resolve(process.env.ROOT || path.join(REPO, 'public'));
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
setTimeout(() => { console.error('probe timed out'); quit(); process.exit(1); }, 300e3).unref();

let targets;
for (let i = 0; i < 50; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break; } catch { await sleep(200); } }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.on('open', r));
let id = 0;
const pending = new Map(), send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const problems = [], blocked = [], meteo = [];
const fulfil = (requestId, body, type, code = 200) => send('Fetch.fulfillRequest', { requestId, responseCode: code, responseHeaders: [{ name: 'Content-Type', value: type }, { name: 'Cache-Control', value: 'no-store' }, { name: 'Access-Control-Allow-Origin', value: '*' }], body: Buffer.from(body).toString('base64') });
ws.on('message', async raw => {
  const m = JSON.parse(raw);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result ?? m.error); pending.delete(m.id); return; }
  if (m.method === 'Runtime.exceptionThrown') problems.push('EXC ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 300));
  if (m.method === 'Runtime.consoleAPICalled' && /error|assert/.test(m.params.type)) problems.push('console.' + m.params.type + ' ' + m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300));
  if (m.method !== 'Fetch.requestPaused') return;
  const { requestId, request } = m.params, url = new URL(request.url);
  try {
    if (request.method !== 'GET' && request.method !== 'HEAD') { blocked.push(request.method + ' ' + url.pathname); return fulfil(requestId, '{}', 'application/json'); } // never to the server
    if (url.host === 'api.open-meteo.com') { meteo.push(url.href); return fulfil(requestId, JSON.stringify({ current: { weather_code: 73 } }), 'application/json'); } // (snow; never the real network)
    if (url.host === 'sim-app.test' && (url.pathname === '/drive.html' || url.pathname.startsWith('/js/drive/') || url.pathname === '/drive/modules.js')) {
      if (url.pathname === '/drive/modules.js') return fulfil(requestId, modulesJs(ROOT), TYPES['.js']);
      const file = path.join(ROOT, url.pathname);
      if (!fs.existsSync(file)) return fulfil(requestId, 'not found', 'text/plain', 404);
      return fulfil(requestId, fs.readFileSync(file), TYPES[path.extname(file)] ?? 'application/octet-stream');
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
const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(expr.slice(0, 80) + ': ' + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)); return r.result?.value; };
const shot = async name => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(r.data, 'base64')); return path.join(OUT, name + '.png'); };
const ok = (cond, what) => { console.log((cond ? 'PASS ' : 'FAIL ') + what); if (!cond) process.exitCode = 1; };
// the zone's clock now, as hours (and its month), to compare with weather.hour
const zone = tz => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, month: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, +x.value])); return { hour: p.hour + p.minute / 60, month: p.month }; };
const near = (a, b) => Math.min(Math.abs(a - b), 24 - Math.abs(a - b)) < 3 / 60; // (within 3 min, round midnight)

await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'http://sim-app.test/drive.html?car=x1&test_drive=1&country=my&hour=12&season=summer&sky=clear' });
let ready = false;
for (let i = 0; i < 120 && !ready; i++) { await sleep(500); ready = await ev('!!window.__dbg && !!document.querySelector("iframe")?.contentWindow?.CarTune?.on').catch(() => false); }
if (!ready) { console.log('NOT READY', problems); quit(); process.exit(1); }
await sleep(2000);
ok(await ev('__dbg.country.code') === 'my' && meteo.length === 0, `?country=my: Malaysia, no Open-Meteo request before Live (${meteo.length})`);

// Live on, from the menu: one sync (the clock), the fetch answered here
const live = async () => { const n = meteo.length; await ev(`(__dbg.weather.live && __dbg.pickWeather('live'), __dbg.pickWeather('live'), 0)`); for (let i = 0; i < 40 && (meteo.length === n || !/^Following/.test(await ev('__dbg.wxMenu().note'))); i++) await sleep(100); await sleep(300); return meteo.slice(n); };
const state = () => ev(`({ hour: __dbg.weather.hour, season: __dbg.weather.season, sky: __dbg.weather.sky, live: __dbg.weather.live, note: document.getElementById('wx-note').textContent, small: document.querySelector('#weather-opts [data-set=live] small')?.textContent, on: document.querySelector('#weather-opts [data-set=live]')?.classList.contains('on') })`);
await ev(`(__dbg.toggleWeather(), 0)`); await sleep(300);
let asked = await live(), s = await state(), kl = zone('Asia/Kuala_Lumpur');
ok(s.live && s.on, 'my: Live is on (its button lit)');
ok(near(s.hour, kl.hour), `my: the clock is KL's (${__hm(s.hour)} vs Intl Asia/Kuala_Lumpur ${__hm(kl.hour)}; Berlin ${__hm(zone('Europe/Berlin').hour)})`);
ok(asked.length === 1 && new URL(asked[0]).searchParams.get('latitude') === '3.139' && new URL(asked[0]).searchParams.get('longitude') === '101.687', `my: Open-Meteo asked for KL: ${asked}`);
ok(s.note === 'Following Kuala Lumpur', `my: the note "${s.note}"`);
ok(s.small === "Kuala Lumpur now: Malaysia's clock, the season, the weather", `my: the Live button "${s.small}"`);
ok(s.sky === 'rain', `my: snow code 73 falls as ${s.sky} (tropical)`);
ok(s.season === 'spring', `my: the season stays ${s.season} all year (tropical: no winter)`);
console.log('shot', await shot('weather-live-my-1440'));
// manual picks still work in a tropical country: winter and snow by hand
await ev(`(__dbg.pickWeather('season', 'winter'), __dbg.pickWeather('sky', 'snow'), 0)`); await sleep(200);
s = await state();
ok(!s.live && s.season === 'winter' && s.sky === 'snow' && s.note === 'A day passes in 24 minutes', `my: picked by hand, winter and snow stay (live ${s.live}, ${s.season}, ${s.sky})`);

// Germany: the page's country given de's fields, on Malaysia's page (Live's clock, spot and text alone; ?country=de loads the Nordschleife - tools/countries/probe.mjs)
await ev(`(Object.assign(__dbg.country, { name: 'Germany', tz: __dbg.COUNTRIES.de.tz, wx: __dbg.COUNTRIES.de.wx, place: __dbg.COUNTRIES.de.place, tropical: false }), 0)`);
asked = await live(); s = await state();
const de = zone('Europe/Berlin'), SEASON_OF = await ev('__dbg.SEASON_OF');
ok(near(s.hour, de.hour), `de: the clock is Berlin's (${__hm(s.hour)} vs Intl Europe/Berlin ${__hm(de.hour)})`);
ok(asked.length === 1 && asked[0] === 'https://api.open-meteo.com/v1/forecast?latitude=50.335&longitude=6.947&current=weather_code', `de: today's Nürburg URL: ${asked}`);
ok(s.note === 'Following the Nürburgring', `de: the note "${s.note}"`);
ok(s.small === "the Nürburgring now: Germany's clock, the season, the weather", `de: the Live button "${s.small}"`);
ok(s.sky === 'snow' && s.season === SEASON_OF[de.month - 1], `de: snow stays snow (${s.sky}), the season from the date (${s.season})`);
console.log('shot', await shot('weather-live-de-1440'));

ok(problems.length === 0, `no page errors ${problems.length ? JSON.stringify(problems) : ''}`);
console.log('blocked (answered here, never sent)', [...new Set(blocked)]);
quit();
process.exit();
function __hm(h) { return `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')}`; }
