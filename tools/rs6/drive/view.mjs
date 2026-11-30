// node view.mjs <name=glb path>... - a plain GLTFLoader viewer (three r182, RoomEnvironment): serves view.html + the GLBs and renders
// each cabin view of each GLB to $OUT (default cwd)/<name>-<view>.png
// EVAL=<js> runs after load (e.g. an A/B material change); VIEWS=driver,left
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn } from 'node:child_process';
const here = path.dirname(new URL(import.meta.url).pathname), out = process.env.OUT || process.cwd();
const glbs = Object.fromEntries(process.argv.slice(2).map(a => a.split('=')));
const views = (process.env.VIEWS || 'driver,dash,left,right,console,rear,pass,wheel').split(',');
const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/view.html') { res.setHeader('content-type', 'text/html'); return res.end(fs.readFileSync(here + '/view.html')); }
  const name = u.pathname.slice(1).replace(/\.glb$/, '');
  if (glbs[name]) { res.setHeader('content-type', 'model/gltf-binary'); return res.end(fs.readFileSync(glbs[name])); }
  res.statusCode = 404; res.end();
}).listen(0);
const hp = srv.address().port, port = 9800 + Math.floor(Math.random() * 150), dir = fs.mkdtempSync(os.tmpdir() + '/chrome-');
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`,
  '--use-angle=metal', '--enable-gpu', '--window-size=1512,982', '--force-device-scale-factor=1', '--mute-audio', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let t; for (let i = 0; i < 50 && !t; i++) { try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page'); } catch { await sleep(200); } }
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map();
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result ?? m.error); pend.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') console.log('EXC', m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async x => (await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true })).result?.value;
await send('Runtime.enable');
try {
  for (const name of Object.keys(glbs)) {
    await send('Page.navigate', { url: `http://127.0.0.1:${hp}/view.html?m=/${name}.glb` });
    for (let i = 0; i < 300 && !(await ev('!!window.__done')); i++) await sleep(200);
    if (process.env.EVAL) console.log(name, JSON.stringify(await ev(process.env.EVAL)));
    for (const v of views) fs.writeFileSync(`${out}/${name}-${v}.png`, Buffer.from((await ev(`view('${v}')`)).split(',')[1], 'base64'));
    console.log('done', name);
  }
} finally { chrome.kill(); srv.close(); setTimeout(() => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} process.exit(0); }, 300); }
