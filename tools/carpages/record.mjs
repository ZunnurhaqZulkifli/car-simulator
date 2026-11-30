// tools/carpages/record.mjs - a car page's behaviour and sound, recorded deterministically, to prove a refactor changed
// nothing. No server, no database: each page is copied to a file:// page built the way CarSimController@raw serves it
// (window.__CAR_STATE__ + the shared public/js scripts, in the controller's own order, read from the PHP) with
// tools/carpages/simkit.js first in <head> (seeded Math.random, a fake clock for performance.now / Date / timers /
// requestAnimationFrame, fetch / beacon / WebSocket stubbed so nothing is POSTed, a logging mock AudioContext).
// Headless Chrome (--mute-audio, the network mapped to nowhere, a fresh profile, killed on exit) then drives one scripted
// drive per page at a fixed 60 fps step and records, per frame: the CarDyno.tick, CarService.tick and CarTune.tick calls
// (args, and what CarTune returned), the audio log length; every 6th frame a hash of the whole <body>, the lamp classes and
// a few readouts. Plus the full audio log (every node, connect, property, AudioParam call), the saves (POST bodies) and errors.
//
//   node tools/carpages/record.mjs <out dir> [slug ...]          record (default: every page) -> <out>/<slug>.json.gz
//   node tools/carpages/record.mjs compare <dir a> <dir b> [slug ...]   exit 1 on any difference, printing the first one
// env: PAGES=<dir of car pages> (default resources/cars), JS=<dir of shared scripts> (default public/js),
//      CONTROLLER=<CarSimController.php> (default app/Http/Controllers/...) - the script list and its order come from it,
//      EVAL=<js expression> - printed per page after the drive (e.g. counters a patched copy of a shared script keeps)
//
// Proving a change (see docs/CAR-PAGES.md):
//   git worktree / git show the old pages, js and controller into a dir, record them as the baseline, record the new
//   ones, compare. Old pages + NEW scripts must also match the baseline (the go-live window, both at once).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { scriptList } from './scripts.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const load = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(f)));

// ---------------- compare ----------------
if (process.argv[2] === 'compare') {
  const [a, b, ...only] = process.argv.slice(3);
  const slugs = (only.length ? only : fs.readdirSync(a).filter((f) => f.endsWith('.json.gz')).map((f) => f.replace('.json.gz', '')));
  let bad = 0;
  for (const s of slugs) {
    const fa = path.join(a, s + '.json.gz'), fb = path.join(b, s + '.json.gz');
    if (!fs.existsSync(fb)) { console.log(`${s}: missing in ${b}`); bad++; continue; }
    const A = load(fa), B = load(fb), diffs = compare(A, B);
    console.log(`${s}: ${diffs.length ? 'DIFFERENT' : 'identical'} (${A.frames.length} frames, ${A.audio.length} audio events, ${A.posts.length} saves, ${A.errors.length} errors)`);
    for (const d of diffs) console.log('   ' + d);
    if (diffs.length) bad++;
  }
  process.exit(bad ? 1 : 0);
}

function firstDiff(x, y) {
  // two JSON strings: the first key path whose value differs, with both values and the numeric gap
  let X, Y; try { X = JSON.parse(x); Y = JSON.parse(y); } catch { return `${String(x).slice(0, 160)} != ${String(y).slice(0, 160)}`; }
  const walk = (p, u, v) => {
    if (u && v && typeof u === 'object' && typeof v === 'object') { for (const k of new Set([...Object.keys(u), ...Object.keys(v)])) { const r = walk(`${p}.${k}`, u[k], v[k]); if (r) return r; } return null; }
    if (JSON.stringify(u) === JSON.stringify(v)) return null;
    return `${p}: ${JSON.stringify(u)} -> ${JSON.stringify(v)}` + (typeof u === 'number' && typeof v === 'number' ? ` (gap ${Math.abs(u - v).toExponential(2)})` : '');
  };
  return walk('', X, Y);
}
export function compare(A, B) {
  const out = [];
  const n = Math.max(A.frames.length, B.frames.length);
  const names = { d: 'CarDyno.tick', s: 'CarService.tick', t: 'CarTune.tick [args, result]', h: 'body hash', l: 'lamps', x: 'readouts', a: 'audio events so far', e: 'errors so far', p: 'saves so far' };
  // per field, the first frame it differs on
  const first = {};
  for (let i = 0; i < n; i++) {
    const fa = A.frames[i], fb = B.frames[i];
    if (!fa || !fb) { out.push(`frame ${i}: only in ${fa ? 'a' : 'b'}`); break; }
    for (const k of Object.keys(names)) if (!(k in first) && fa[k] !== fb[k]) {
      const pa = String(fa[k] ?? '').split('|'), pb = String(fb[k] ?? '').split('|');
      let why = '';
      if ('dst'.includes(k)) for (let j = 0; j < Math.max(pa.length, pb.length); j++) if (pa[j] !== pb[j]) { why = firstDiff(pa[j], pb[j]); break; }
      first[k] = i;
      out.push(`frame ${i} (t=${(i / 60).toFixed(2)} s) ${names[k]} differs${why ? ': ' + why : `: ${String(fa[k]).slice(0, 200)} -> ${String(fb[k]).slice(0, 200)}`}`);
    }
  }
  const m = Math.max(A.audio.length, B.audio.length);
  for (let i = 0; i < m; i++) if (A.audio[i] !== B.audio[i]) {
    out.push(`audio event ${i} differs:\n      a: ${A.audio.slice(Math.max(0, i - 2), i + 3).join('\n         ')}\n      b: ${B.audio.slice(Math.max(0, i - 2), i + 3).join('\n         ')}`);
    break;
  }
  if (JSON.stringify(A.posts) !== JSON.stringify(B.posts)) out.push(`saves differ: ${JSON.stringify(A.posts).slice(0, 300)} -> ${JSON.stringify(B.posts).slice(0, 300)}`);
  if (JSON.stringify(A.errors) !== JSON.stringify(B.errors)) out.push(`errors differ: ${JSON.stringify(A.errors).slice(0, 400)} -> ${JSON.stringify(B.errors).slice(0, 400)}`);
  return out;
}

// ---------------- the scripted drive (seconds) ----------------
// keys as drive.html forwards them (a keydown / keyup on document.body); `key` = a 50 ms tap
const SCRIPT = [
  [0.5, 'key', 'i'],                 // ignition on: bulb check, chime (the engine is cold: 20 C)
  [2.5, 'key', 'i'],                 // start
  [7.0, 'key', 'n'],                 // neutral: free revs into the limiter and back
  [7.2, 'down', 'w'], [8.6, 'up', 'w'],
  [10.5, 'key', 'k'],                // D
  [11.0, 'down', 's'], [11.3, 'down', 'w'], // brake + throttle at a standstill: launch control armed
  [13.5, 'up', 's'],                 // launch, then full throttle up through the gears
  [33.0, 'up', 'w'],                 // lift: overrun, pops, coast downshifts
  [36.0, 'key', 'f'], [37.0, 'key', '.'], [40.0, 'key', ','], [42.0, 'key', 'f'], // cruise on, +5, -5, off
  [42.5, 'key', 'g'], [43.0, 'key', 'g'], [43.5, 'key', 't'], [44.0, 'key', 't'], [44.5, 'key', 'x'], [45.0, 'key', 'g'], // drive modes, DSC
  [45.5, 'slider', 35],              // part throttle: part-throttle shifts
  [48.0, 'down', 'w'], [51.0, 'up', 'w'], // tip-in from 35% to the floor: kickdown
  [51.5, 'slider', 15],
  [52.0, 'key', 'm'],                // manual at speed: down, down (one may be refused), up; pull, up, down
  [52.5, 'key', 'q'], [53.0, 'key', 'q'], [53.5, 'key', 'e'], [54.0, 'down', 'w'], [56.0, 'key', 'e'], [57.5, 'key', 'q'], [58.0, 'up', 'w'],
  [58.5, 'key', 'q'], [59.0, 'key', 'm'], [59.5, 'key', 'k'], // out of manual (M toggles it on most pages), D
  [60.0, 'down', 's'], [66.0, 'up', 's'], // braking to a stop: downshifts on the way down
  [66.5, 'key', 'r'], [67.0, 'down', 'w'], [68.0, 'up', 'w'], [68.5, 'down', 's'], [70.0, 'up', 's'], [70.5, 'key', 'k'], // reverse
  [71.0, 'key', 't'], [71.5, 'down', 'w'], [74.0, 'up', 'w'], // DSC off: wheelspin
  [75.0, 'down', 's'], [79.0, 'up', 's'],
  // each drive program in turn (G cycles it on most pages; K toggles S in D on some): a pull, then a hard stop - a sporty
  // program brakes down through the box
  ...[80, 89.5, 99, 108.5, 118].flatMap((t, i) => [[t, 'key', i < 4 ? 'g' : 'k'], [t + 0.5, 'down', 'w'], [t + 6.5, 'up', 'w'], [t + 6.7, 'down', 's'], [t + 9.2, 'up', 's']]),
  [128.0, 'down', 'w'], [190.0, 'up', 'w'], // flat out for a minute: top gear, the speed limiter
  [190.5, 'down', 's'], [197.0, 'up', 's'],
  [198.0, 'key', 'i'],                // engine off: run-down, shutdown thud
];
const SECONDS = 202, FPS = 60, EVERY = 6;
const actions = [];
for (const [t, kind, arg] of SCRIPT) {
  const f = Math.round(t * FPS);
  if (kind === 'key') actions.push([f, 'down', arg], [f + 3, 'up', arg]);
  else actions.push([f, kind, arg]);
}
actions.sort((a, b) => a[0] - b[0]);

// ---------------- record ----------------
const [out, ...only] = process.argv.slice(2);
if (!out) { console.error('usage: node tools/carpages/record.mjs <out dir> [slug ...] | compare <a> <b> [slug ...]'); process.exit(2); }
const PAGES = path.resolve(process.env.PAGES || path.join(REPO, 'resources/cars'));
const JS = path.resolve(process.env.JS || path.join(REPO, 'public/js'));
const CONTROLLER = path.resolve(process.env.CONTROLLER || path.join(REPO, 'app/Http/Controllers/CarSimController.php'));
fs.mkdirSync(out, { recursive: true });

const scripts = scriptList(CONTROLLER);
const kit = fs.readFileSync(path.join(REPO, 'tools/carpages/simkit.js'), 'utf8');
const slugs = only.length ? only : fs.readdirSync(PAGES).filter((f) => f.endsWith('.html')).map((f) => f.replace('.html', '')).sort();
const tmp = fs.mkdtempSync(path.join(path.resolve(out), '_tmp-'));

function build(slug) {
  const html = fs.readFileSync(path.join(PAGES, slug + '.html'), 'utf8');
  const state = { slug, name: 'Probe', nickname: null, odometer: null, fuelLevel: null, wearPct: null, engineMap: 1, engineMix: null,
    service: {}, serviceWear: {}, faultCodes: [], layout: {}, tune: null, handling: null, csrfToken: 'x', page: 'probe' };
  let h = html.replace(/<head[^>]*>/i, (m) => `${m}\n<script>${kit}</script>`);
  if (h === html) throw new Error(`${slug}: no <head>`);
  h = h.replace('</head>', `<script>window.__CAR_STATE__ = ${JSON.stringify(state)};</script>\n` +
    scripts.map((f) => `<script src="${pathToFileURL(path.join(JS, f)).href}"></script>`).join('\n') + '</head>');
  h = h.replace(/<\/body>(?![\s\S]*<\/body>)/, '<script>__sim.hook();</script></body>');
  const f = path.join(tmp, slug + '.html');
  fs.writeFileSync(f, h);
  return { file: f, sha: createHash('sha1').update(html).digest('hex').slice(0, 12) };
}

const PORT = 9300 + Math.floor(Math.random() * 600);
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${PORT}`, '--mute-audio',
  '--allow-file-access-from-files', '--host-resolver-rules=MAP * ~NOTFOUND', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows', '--hide-scrollbars', `--user-data-dir=${tmp}/prof`, 'about:blank'], { env: { ...process.env, TZ: 'UTC' }, stdio: 'ignore' });
const kill = () => { try { chrome.kill('SIGKILL'); } catch {} };
process.on('exit', kill); process.on('SIGINT', () => process.exit(130)); process.on('SIGTERM', () => process.exit(143));

let wsUrl;
for (let i = 0; i < 80 && !wsUrl; i++) { await sleep(150); try { wsUrl = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((x) => x.type === 'page').webSocketDebuggerUrl; } catch {} }
if (!wsUrl) throw new Error('Chrome did not come up');
const sock = new WebSocket(wsUrl);
await new Promise((r) => { sock.onopen = r; });
let id = 0;
const pend = {};
sock.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
const send = (method, params = {}) => new Promise((r) => { pend[++id] = r; sock.send(JSON.stringify({ id, method, params })); });
const run = async (expression) => { const r = (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result;
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value; };
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

let failed = 0;
for (const slug of slugs) {
  const t0 = Date.now();
  const { file, sha } = build(slug);
  await send('Page.navigate', { url: pathToFileURL(file).href });
  let ok = false;
  for (let i = 0; i < 200 && !ok; i++) { await sleep(100); ok = await run('document.readyState === "complete" && !!window.__sim && !!window.__sim.rec').catch(() => false); }
  if (!ok) { console.log(`${slug}: page never loaded`); failed++; continue; }
  await run('document.fonts.ready.then(() => 1)');
  const n = await run(`__sim.run(${JSON.stringify(actions)}, ${SECONDS * FPS}, ${EVERY}, ${1000 / FPS})`);
  const frames = JSON.parse(await run('JSON.stringify(__sim.frames)'));
  const total = await run('__sim.audio.length'), audio = [];
  for (let i = 0; i < total; i += 50000) audio.push(...(await run(`__sim.audio.slice(${i}, ${i + 50000}).join('\\n')`)).split('\n'));
  const posts = await run('__sim.posts'), errors = await run('__sim.errors');
  const rec = { slug, page: sha, scripts, frames, audio: total ? audio : [], posts, errors };
  fs.writeFileSync(path.join(out, slug + '.json.gz'), zlib.gzipSync(JSON.stringify(rec)));
  if (process.env.EVAL) console.log(`${slug} EVAL:`, JSON.stringify(await run(process.env.EVAL)));
  console.log(`${slug}: ${n} frames, ${total} audio events, ${posts.length} saves, ${errors.length} errors${errors.length ? ' (first: ' + errors[0][1] + ')' : ''} - ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
sock.close();
await new Promise((r) => { chrome.once('exit', r); kill(); setTimeout(r, 3000); });
try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch (e) { console.log(`(left ${tmp}: ${e.code})`); }
process.exit(failed ? 1 : 0);
