// node town-probe.mjs <drive.html (staged) | live> <out dir> - the base world's towns in headless Chrome (Metal; saves, sendBeacon
// and the phone pad relay stubbed; ?test_drive=1): a top-down plan of each (fog off, orthographic, north up, +x left as on
// the mini map) and a look across it from 45°, then the starts that must land where they did: ?at=home2 on Westhaven
// home's drive, ?at=bay<n> in its car park bay (and home, the plain start). Prints each start's spot, whether it's on a
// road / in the bay / at home, and every console error or failed assert. ENV: HOUR (e.g. 22: the street lamps at night),
// TOWNS=City,Midtown (only those), BAYS=0,57,431 (bays to start in), SIZE (px, 1400), CAR (x1)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { staging } from '../modular/stage.mjs';
const WebSocket = createRequire('/Users/zunnur/Development/projects/sim-app/')('ws');

const [page, out] = process.argv.slice(2), SIZE = +(process.env.SIZE || 1400);
fs.mkdirSync(out, { recursive: true });
const port = 9300 + Math.floor(Math.random() * 500), dir = fs.mkdtempSync('/Users/zunnur/Development/projects/sim-app/storage/framework/testing/town-chrome-');
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`,
  '--use-angle=metal', '--enable-gpu', `--window-size=${SIZE},${SIZE}`, '--force-device-scale-factor=1', '--mute-audio', '--no-first-run',
  '--disable-features=LocalNetworkAccessChecks', 'about:blank'], { stdio: 'ignore' });
process.on('exit', () => { chrome.kill(); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let targets;
for (let i = 0; i < 50; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break; } catch { await sleep(200); } }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.on('open', r));
let id = 0;
const pending = new Map(), send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const stage = staging({ page: page !== 'live' ? page : null }); // (window.__dbg is built in: js/drive/debug.js)
let errors = 0;
ws.on('message', async raw => {
  const m = JSON.parse(raw);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result ?? m.error); pending.delete(m.id); return; }
  if (m.method === 'Runtime.exceptionThrown') { errors++; console.log('EXC', m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); }
  if (m.method === 'Runtime.consoleAPICalled' && /error|assert/.test(m.params.type)) { errors++; console.log('console.' + m.params.type, m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300)); }
  if (m.method === 'Fetch.requestPaused' && stage.owns(m.params.request.url)) { // drive.html and its modules (js/drive/**): staged or live
    let live;
    if (page === 'live') { const b = await send('Fetch.getResponseBody', { requestId: m.params.requestId }); live = b.base64Encoded ? Buffer.from(b.body, 'base64').toString() : b.body; }
    const body = await stage.body(m.params.request.url, live);
    send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: stage.type(m.params.request.url) }], body: Buffer.from(body).toString('base64') });
  }
});
await send('Runtime.enable');
await send('Page.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  const f = window.fetch; window.fetch = (u, o) => (o && o.method && o.method !== 'GET') ? Promise.resolve(new Response('{}', { status: 200 })) : f(u, o);
  navigator.sendBeacon = () => true;
  const W = window.WebSocket; window.WebSocket = function (u, p) { if (String(u).includes(':8765')) return { readyState: 3, send() {}, close() {}, addEventListener() {} }; return new W(u, p); };
` });
await send('Fetch.enable', { patterns: [{ urlPattern: '*drive.html*', requestStage: 'Response' }, { urlPattern: '*/js/drive/*', requestStage: 'Response' }, { urlPattern: '*/drive/modules.js*', requestStage: 'Response' }] });
const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result?.value ?? r.exceptionDetails?.exception?.description ?? r; };
const open = async (extra = '') => {
  await send('Page.navigate', { url: `http://sim-app.test/drive.html?car=${process.env.CAR || 'x1'}&test_drive=1${process.env.HOUR ? '&hour=' + process.env.HOUR : ''}${extra}` });
  await sleep(1500);
  for (let i = 0; i < 60 && !(await ev('!!window.__dbg')); i++) await sleep(500);
  await sleep(4000);
};
await open();
// the plans: [name, middle x, z, span m]
const TOWNS = [['City', 2950, -480, 1350], ['Midtown', 1125, -625, 1550], ['Southgate', 1000, -2650, 1250], ['Westhaven', -50000, -1850, 2300]]
  .filter(t => !process.env.TOWNS || process.env.TOWNS.split(',').includes(t[0]));
for (const [name, x, z, span] of TOWNS) for (const [kind, pitch] of [['plan', 90], ['view', 45]]) {
  const png = await ev(`(() => { const { THREE, renderer, scene } = __dbg, fog = scene.fog, w = renderer.domElement.width, h = renderer.domElement.height; scene.fog = null;
    let cam;
    if (${pitch} === 90) { cam = new THREE.OrthographicCamera(-${span} / 2, ${span} / 2, ${span} / 2 * h / w, -${span} / 2 * h / w, 1, 5000); cam.position.set(${x}, 2000, ${z}); cam.up.set(0, 0, 1); }
    else { cam = new THREE.PerspectiveCamera(50, w / h, 5, 20000); cam.position.set(${x}, ${span} * 0.55, ${z} - ${span} * 0.75); }
    cam.lookAt(${x}, 0, ${z}); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    renderer.render(scene, cam); const url = renderer.domElement.toDataURL('image/png'); scene.fog = fog; return url; })()`);
  fs.writeFileSync(`${out}/${name.toLowerCase()}-${kind}.png`, Buffer.from(png.split(',')[1], 'base64'));
}
console.log('towns drawn', TOWNS.map(t => t[0]).join(', '));
// the towns' junctions (JUNCTIONS with grid: bent, with their streets' ways) and which of their four arms have a road,
// 20 m out: junctions.json [{ x, z, town, arms: 'xXzZ' (x: -x way, X: +x way, before the bend), ways: [x's dx, dz, z's dx, dz] }]
const junctions = await ev(`(() => { const { JUNCTIONS, onRoad } = __dbg, T = [['City', 2350, 3550, -1100, 100], ['Midtown', 400, 1850, -1350, 100], ['Southgate', 400, 1600, -3250, -2050], ['Westhaven', -51100, -48900, -2700, -1000]];
  return JUNCTIONS.filter(j => j.grid).map(j => ({ ...j, grid: j.grid === true ? [1, 0, 0, 1] : j.grid })).map(j => ({ x: +j.x.toFixed(1), z: +j.z.toFixed(1), town: (T.find(([, x0, x1, z0, z1]) => j.x > x0 && j.x < x1 && j.z > z0 && j.z < z1) || ['?'])[0],
    arms: [['x', -1, 0], ['X', 1, 0], ['z', -1, 2], ['Z', 1, 2]].filter(([, s, k]) => onRoad(j.x + s * j.grid[k] * 20, j.z + s * j.grid[k + 1] * 20, 0).d < 3).map(a => a[0]).join(''),
    ways: j.grid.map(v => +v.toFixed(3)) })); })()`);
fs.writeFileSync(`${out}/junctions.json`, JSON.stringify(junctions));
const count = {};
for (const j of junctions) { const k = j.town + ' ' + j.arms.length + '-way'; count[k] = (count[k] || 0) + 1; }
console.log('junctions', junctions.length, JSON.stringify(count), '| roundabout', JSON.stringify(await ev(`[Math.round(__dbg.ROUND.x), Math.round(__dbg.ROUND.z)]`)), '| city', JSON.stringify(await ev(`__dbg.CITY`)));
// the starts: home, home2, bays
const where = `(() => { const { state: s, onRoad, inBay, atHome } = __dbg, r = onRoad(s.x, s.z, s.y); return { x: +s.x.toFixed(1), y: +s.y.toFixed(1), z: +s.z.toFixed(1), on: r.on, bay: inBay() ?? null, home: atHome() }; })()`;
for (const at of ['', 'home2', ...(process.env.BAYS || '0,57,215,431').split(',').map(n => 'bay' + n)]) {
  await open(at ? '&at=' + at : '');
  const want = at.startsWith('bay') ? await ev(`(() => { const b = __dbg.CP_BAYS[${+at.slice(3)}]; return { x: b.x, y: b.y, z: b.z }; })()`)
    : await ev(`(() => { const h = __dbg.HOMES[${at === 'home2' ? 1 : 0}]; return { x: h.x, z: h.z }; })()`);
  console.log((at || 'home').padEnd(8), JSON.stringify(await ev(where)), 'want', JSON.stringify(want));
}
console.log(errors ? errors + ' errors' : 'no errors');
process.exit(0);
