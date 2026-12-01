// Phone pad relay: serves public/pad.html and passes messages between the phone and the drive page. A login agent
// keeps it running (npm run pad:install); npm run pad runs it in a terminal instead.
// It listens on this Mac only - the phone reaches it through `tailscale serve` (https, which iOS needs before it hands
// out tilt), the drive page at ws://localhost:8765. Once there's a cert (npm run pad:cert) the phone can also come
// straight over home Wi-Fi, without Tailscale's hop: https://<this Mac>.local:8766/<token>
import { createServer } from 'node:http';
import { createServer as createHttps } from 'node:https';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { timingSafeEqual } from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { WebSocketServer } from 'ws';

const PORT = +process.env.PAD_PORT || 8765; // (PAD_PORT: a test copy beside the real one - tools/pad)
const plain = console.log;
console.log = (...a) => plain(new Date().toISOString(), ...a); // every line of storage/logs/pad-relay.log gets its time
const pad = at => async (req, res) => {
  if (!at(req.url)) return res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' }); // (the fonts never see the token)
  res.end(await readFile(new URL('../public/pad.html', import.meta.url)));
};
const server = createServer(pad(url => url === '/'));

// the Wi-Fi way in: https on PORT+1 on every interface. Anything on the Wi-Fi can reach it, and fake an Origin outside a
// browser, so the page and its websocket are only at the secret /<token>; no cert, no Wi-Fi way in (Tailscale only)
const CERTS = process.env.PAD_CERT_DIR || fileURLToPath(new URL('../storage/app/private/pad', import.meta.url)); // (PAD_CERT_DIR: tools/pad's own)
let lan = null;
try {
  const read = f => readFileSync(join(CERTS, f), 'utf8').trim(), host = read('host'), token = read('token');
  if (!/^[\w-]{22,}$/.test(token)) throw new Error('token is not 128-bit base64url - npm run pad:cert');
  const origin = `https://${host}:${PORT + 1}`, path = Buffer.from(`/${token}`);
  const at = url => Buffer.byteLength(url) === path.length && timingSafeEqual(Buffer.from(url), path); // (constant time)
  lan = { origin, link: `${origin}/${token}`, at, server: createHttps({ key: read('server.key'), cert: read('server.crt') }, pad(at)) };
} catch (e) { if (e.code !== 'ENOENT') console.log(`no wi-fi link: ${e.message}`); }

const run = (cmd, args) => new Promise(ok => execFile(cmd, args, (err, out) => ok(err ? '' : out)));
const tailscale = () => run('tailscale', ['status', '--json']).then(JSON.parse).catch(() => ({})); // (nothing, or not JSON: off)
// the phone's address: the Wi-Fi link once there's one, else Tailscale's. While Tailscale is up it's kept serving this
// relay either way (a no-op once it does) - the way in when the Wi-Fi one won't do. The link goes on the clipboard,
// which Universal Clipboard hands to the iPhone. Null with neither
async function phoneLink() {
  const status = await tailscale(), up = status.BackendState === 'Running';
  if (up) await run('tailscale', ['serve', '--bg', String(PORT)]);
  const url = lan?.server.listening ? lan.link : up ? `https://${status.Self.DNSName.replace(/\.$/, '')}/` : null;
  if (url) execFile('pbcopy').stdin.end(url);
  return url;
}

// The pad's mouse (Extras > Mouse): its touchpad moving and clicking this Mac's pointer. A phone gets it only after a
// yes in a dialog on this Mac, for as long as that connection lasts, and macOS only lets the events through once
// whatever runs this relay (node as the login agent, or Terminal) has Accessibility access. scripts/pad-mouse.swift
// posts them, built here on first use (swiftc, into storage/app, which git ignores)
const MOUSE_SRC = fileURLToPath(new URL('./pad-mouse.swift', import.meta.url)), MOUSE_BIN = fileURLToPath(new URL('../storage/app/pad-mouse', import.meta.url));
let mouse = null;
const answers = { trusted: [], at: [] }; // waiting for the helper's answer lines, by their first word
// a fresh helper each time the mouse is switched on: macOS settles a process's access to post input when it first
// tries, so one started before Accessibility was granted stays shut out
async function mouseHelper() {
  mouse?.kill();
  const [src, bin] = await Promise.all([stat(MOUSE_SRC), stat(MOUSE_BIN).catch(() => null)]);
  if (!bin || bin.mtimeMs < src.mtimeMs) await new Promise((ok, no) => execFile('swiftc', ['-O', MOUSE_SRC, '-o', MOUSE_BIN], e => e ? no(e) : ok()));
  const helper = mouse = spawn(MOUSE_BIN, [], { stdio: ['pipe', 'pipe', 'inherit'] });
  createInterface({ input: helper.stdout }).on('line', l => { const [word, ...rest] = l.split(' '); answers[word]?.splice(0).forEach(ok => ok(rest)); });
  helper.on('exit', () => { if (mouse === helper) mouse = null, Object.values(answers).forEach(w => w.splice(0).forEach(ok => ok(null))); });
}
const mouseSay = line => mouse?.stdin.write(line + '\n');
const ask = (word, line) => Promise.race([new Promise(ok => { answers[word].push(ok); mouseSay(line); }), new Promise(ok => setTimeout(ok, 2000, null))]);
const sleep = ms => new Promise(ok => setTimeout(ok, ms));
// whether macOS lets it post input (prompt: show the system's prompt to allow it, the first time)
const trusted = async prompt => (await ask('trusted', prompt ? 'a' : 't'))?.[0] === '1';
// whether its events really get through: a 1-point nudge (back the other way at a screen's edge), seen in where the
// pointer is, then put back
async function nudges() {
  for (const dx of [1, -1]) {
    const a = await ask('at', 'p');
    mouseSay(`m ${dx} 0`);
    for (let i = 0; i < 6; i++) { // (a new helper's first event can take a moment to land)
      await sleep(100);
      const b = await ask('at', 'p');
      if (a && b && a[0] !== b[0]) return mouseSay(`m ${-dx} 0`), true;
    }
  }
  return false;
}
const askMac = () => new Promise(ok => execFile('osascript', ['-e',
  'display dialog "Let the phone pad move and click this Mac\'s pointer, for as long as it stays connected?" with title "Drive pad" ' +
  'buttons {"Don\'t Allow", "Allow"} default button "Don\'t Allow" cancel button "Don\'t Allow" giving up after 30 with icon caution'],
  (err, out) => ok(!err && /button returned:Allow/.test(out) && !/gave up:true/.test(out))));
async function onMouse(ws, m) {
  const say = state => { console.log(`pad mouse: ${state}`); if (ws.readyState === ws.OPEN) ws.send(JSON.stringify({ mouseState: state })); };
  if ('on' in m) {
    if (!m.on) { if (ws.mouse) mouseSay('u'); ws.mouse = false; return say('off'); }
    if (ws.mouse) return say('on');
    if (ws.asking) return;
    ws.asking = true;
    say('asking');
    if (!ws.allowed) ws.allowed = await askMac(); // (once per connection: a second try after granting Accessibility doesn't ask again)
    ws.asking = false;
    if (!ws.allowed) return say('denied');
    try { await mouseHelper(); } catch (e) { console.log(`pad mouse: ${e.message}`); return say('error'); }
    if (!await trusted(!ws.prompted)) { ws.prompted = true; return say('no-access'); }
    if (!await nudges()) {
      // allowed, yet nothing gets through: this relay started before Accessibility was granted. As the login agent
      // (launchd starts it again at once) it restarts to pick that up - the pad reconnects and asks again
      if (process.ppid !== 1) return say('no-access');
      say('restarting');
      return setTimeout(() => process.exit(0), 300);
    }
    ws.mouse = true;
    return say('on');
  }
  if (!ws.mouse) return;
  const n = v => Math.max(-500, Math.min(500, +v || 0)).toFixed(1);
  if (Array.isArray(m.move)) mouseSay(`m ${n(m.move[0])} ${n(m.move[1])}`);
  if (Array.isArray(m.scroll)) mouseSay(`s ${n(m.scroll[0])} ${n(m.scroll[1])}`);
  if (m.click) mouseSay(m.click === 'right' ? 'c r' : 'c l');
  if ('hold' in m) mouseSay(m.hold ? 'd' : 'u');
  if (GESTURES.has(m.key)) mouseSay(`k ${m.key}`); // a 3- or 4-finger gesture's shortcut
  // the pad's keyboard: a character typed, or a key by name with the modifiers held
  if (typeof m.type === 'string' && m.type.length && m.type.length <= 4 && !/[\u0000-\u001f\u007f]/.test(m.type)) mouseSay(`y ${m.type}`);
  if (Array.isArray(m.keys) && KEYNAMES.has(m.keys[0]) && m.keys.slice(1).every(k => KEYMODS.has(k))) mouseSay(`K ${m.keys.join(' ')}`);
}
const KEYNAMES = new Set([...'abcdefghijklmnopqrstuvwxyz0123456789,./;\'-', 'esc', 'delete', 'tab', 'return', 'space', 'left', 'right', 'up', 'down']);
const KEYMODS = new Set(['shift', 'ctrl', 'opt', 'cmd']);
const GESTURES = new Set(['space-left', 'space-right', 'mission', 'expose', 'desktop', 'lookup', 'apps']);
const PHONE = new RegExp(String.raw`^(https://[\w-]+\.[\w-]+\.ts\.net|http://localhost:${PORT})$`); // the pad: over the tailnet, or opened on this Mac

// websockets skip CORS, so any page open on this Mac could connect: only the app, the pad itself, and the pad as the
// phone opens it - at this Mac's own tailnet name, not any *.ts.net (anyone can put a page up there with Funnel)
const LOCAL = new RegExp(String.raw`^https?://(sim-app\.test|localhost:${PORT})$`);
let tailnetName = null;
async function allowed(origin, req) {
  if (req.socket.encrypted) return origin === lan.origin; // (the Wi-Fi way in: only the pad, as the phone opens it there)
  if (LOCAL.test(origin)) return true;
  if (!/^https:\/\/[\w-]+\.[\w-]+\.ts\.net$/.test(origin)) return false;
  // (asked again on a miss: Tailscale may have come up, or the Mac been renamed, since the last time)
  if (origin !== `https://${tailnetName}`) tailnetName = (await tailscale()).Self?.DNSName?.replace(/\.$/, '');
  return origin === `https://${tailnetName}`;
}
const wss = new WebSocketServer({ server, verifyClient: ({ origin, req }, done) => allowed(origin, req).then(ok => { if (!ok) console.log(`refused ${origin}`); done(ok); }) });
// (the same wss, so a phone in either way reaches the drive page; a wrong path is cut off before the handshake)
lan?.server.on('upgrade', (req, socket, head) => lan.at(req.url) ? wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req)) : socket.destroy());

// what became of each connection, for working out why the pad drops: a line each in the log, and the last 100 on the
// drive page's Settings › Pad - all of them when it connects ({ padEvents }), then each as it happens
const events = [];
function logEvent(ev, o = {}) {
  const e = { t: Date.now(), ev, ...o };
  console.log(ev, JSON.stringify(o));
  if (events.push(e) > 100) events.shift();
  for (const c of wss.clients) if (c.kind === 'drive' && c.readyState === c.OPEN) c.send(JSON.stringify({ padEvents: [e] }));
}
// the pad's own log ({ padLog: [{ t, ev, ... }] }, pad.html): a line per entry, the phone's time on it
const iso = t => { const d = new Date(t); return isNaN(d) ? t : d.toISOString(); };
function writePadLog(data) {
  let list;
  try { list = JSON.parse(data).padLog; } catch {}
  if (Array.isArray(list)) for (const e of list) if (e && typeof e === 'object') console.log('pad', JSON.stringify({ ...e, t: iso(e.t) }));
}
// a link can die without a word (Wi-Fi, the phone's screen locking): a ping every 2 s, and whoever goes 6 s without
// answering is let go; and the phones get a sign of life each second, so they can tell a dead link from a quiet one
setInterval(() => {
  for (const c of wss.clients) {
    if (c.readyState !== c.OPEN) continue;
    if (Date.now() - c.pongAt > 6000) logEvent('client-timeout', { origin: c.origin, kind: c.kind, idle: Date.now() - c.heardAt }), c.terminate();
    else c.ping();
  }
}, 2000);
setInterval(() => { for (const c of wss.clients) if (c.kind === 'phone' && c.readyState === c.OPEN) c.send(JSON.stringify({ hb: Date.now() })); }, 1000);

wss.on('connection', async (ws, req) => {
  const origin = req.headers.origin, kind = origin.includes('sim-app.test') ? 'drive' : 'phone', at = Date.now();
  Object.assign(ws, { origin, kind, pongAt: at, heardAt: at });
  if (kind === 'drive') ws.send(JSON.stringify({ padEvents: events })); // (before its own open, which comes live)
  logEvent('client-open', { origin, kind });
  ws.on('pong', () => ws.pongAt = Date.now());
  ws.on('error', e => console.log(`client error: ${origin}: ${e.message}`)); // (a bad frame; it closes next - unheard, it would take the relay down)
  ws.on('close', (code, reason) => {
    logEvent('client-close', { origin, kind, code, reason: String(reason), up: Date.now() - at, idle: Date.now() - ws.heardAt });
    if (ws.mouse) mouseSay('u');
  });
  ws.on('message', (data, isBinary) => {
    ws.heardAt = Date.now();
    if (!isBinary && data.includes('"padLog"')) writePadLog(data); // (and on to the drive page, as it is)
    if (!isBinary && data.includes('"mouse"')) { // the pad's mouse is this Mac's, not the drive page's
      let m;
      try { m = JSON.parse(data).mouse; } catch {}
      if (m && typeof m === 'object') return void (PHONE.test(origin) && onMouse(ws, m));
    }
    for (const c of wss.clients) if (c !== ws && c.readyState === c.OPEN) c.send(data, { binary: isBinary });
  });
  // every time the drive page opens: the link goes on the clipboard and the page says so
  if (kind === 'drive') ws.send(JSON.stringify({ phone: await phoneLink() }));
});
server.listen(PORT, '127.0.0.1', () => logEvent('relay-start'));
// (a Wi-Fi side that can't start leaves the rest running, and the phone link stays Tailscale's)
lan?.server.on('error', e => console.log(`no wi-fi link: ${e.message}`)).listen(PORT + 1, () => console.log(`wi-fi link on :${PORT + 1}`));
