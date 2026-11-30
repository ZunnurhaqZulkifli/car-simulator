// Self-check for the pad relay's Wi-Fi way in (scripts/pad-relay.mjs's https on PAD_PORT+1, and scripts/pad-cert.sh):
// makes a cert in a temp dir (PAD_CERT_DIR - never the real one), runs a relay copy on spare ports - never the real
// :8765/:8766 - with a fake tailscale and pbcopy on PATH, and checks that the cert is one iOS takes, that only /<token>
// answers on the Wi-Fi side and only to the pad's own origin, and that phones in either way reach a drive page.
// usage: node tools/pad/lan-test.mjs [relay.mjs]   (a few seconds; the relay's pad-cert.sh is the one beside it)
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:net';
import { request } from 'node:https';
import { get } from 'node:http';
import { X509Certificate } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import assert from 'node:assert/strict';
import WebSocket from 'ws';

const RELAY = resolve(process.argv[2] || new URL('../../scripts/pad-relay.mjs', import.meta.url).pathname);
const PHONE = 'https://test-mac.tail0000.ts.net', DRIVE = 'http://sim-app.test';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const free = p => new Promise(ok => { const s = createServer().once('error', () => ok(false)).listen(p, () => s.close(() => ok(true))); });
let port;
do port = 20000 + Math.floor(Math.random() * 30000); while (!(await free(port)) || !(await free(port + 1)));

const bin = mkdtempSync(join(tmpdir(), 'pad-lan-test-')), certs = join(bin, 'certs');
writeFileSync(join(bin, 'tailscale'), `#!/bin/sh\n[ "$1" = status ] && echo '{"BackendState":"Running","Self":{"DNSName":"${new URL(PHONE).host}."}}'\nexit 0\n`, { mode: 0o755 });
writeFileSync(join(bin, 'pbcopy'), `#!/bin/sh\ncat > '${join(bin, 'clipboard')}'\n`, { mode: 0o755 });
const padCert = () => execFileSync('sh', [join(dirname(RELAY), 'pad-cert.sh')], { env: { ...process.env, PAD_CERT_DIR: certs }, stdio: 'pipe' });
const file = f => readFileSync(join(certs, f), 'utf8');
let relay, log = '';
process.on('exit', () => relay?.kill());
const until = async (what, cond, ms = 3000) => {
  for (const end = Date.now() + ms; !cond();) { if (Date.now() > end) throw new Error(`timed out: ${what}`); await sleep(20); }
};
function client(url, origin, opts) {
  const ws = new WebSocket(url, { origin, ...opts });
  ws.got = [];
  ws.on('message', d => { let m; try { m = JSON.parse(d); } catch { m = {}; } ws.got.push(m ?? {}); });
  ws.opened = new Promise((ok, no) => { ws.once('open', ok); ws.once('error', no); });
  return ws;
}
let n = 0;
const ok = what => console.log(`ok ${++n} - ${what}`);

try {
  padCert();
  const ca = file('ca.pem'), token = file('token'), host = file('host'), first = file('server.crt');
  padCert();
  assert.equal(file('ca.pem'), ca, 'a rerun keeps the CA (a new one means installing it on the phone again)');
  assert.equal(file('token'), token, 'a rerun keeps the token');
  assert.notEqual(file('server.crt'), first, 'a rerun renews the cert');
  assert.match(token, /^[\w-]{22}$/, '128 bits, base64url');
  assert.match(host, /^[a-z0-9-]+\.local$/, 'this Mac\'s .local name, lower case');
  ok('pad-cert.sh: a rerun keeps the CA and the token, and renews the cert');

  const caX = new X509Certificate(ca), srv = new X509Certificate(file('server.crt'));
  const days = x => (new Date(x.validTo) - new Date(x.validFrom)) / 864e5;
  assert.ok(caX.ca && days(caX) >= 3649, 'the CA: CA:TRUE, 10 years');
  assert.match(execFileSync('openssl', ['x509', '-noout', '-text', '-in', join(certs, 'ca.pem')], { encoding: 'utf8' }), /Certificate Sign[\s\S]*Permitted:\s+DNS:local\b/);
  assert.ok(!srv.ca && srv.checkIssued(caX) && srv.verify(caX.publicKey), 'the cert: signed by the CA, not a CA');
  assert.equal(srv.subjectAltName, `DNS:${host}`);
  assert.deepEqual(srv.extKeyUsage ?? srv.keyUsage, ['1.3.6.1.5.5.7.3.1'], 'serverAuth');
  assert.ok(days(srv) <= 825, `${days(srv)} days`);
  assert.equal(srv.signatureAlgorithm, 'ecdsa-with-SHA256');
  assert.equal(srv.publicKey.asymmetricKeyDetails.namedCurve, 'prime256v1');
  // macOS's own verifier, on iOS's rules (it turns down an 826-day cert): throws unless it takes it
  execFileSync('security', ['verify-cert', '-c', join(certs, 'server.crt'), '-r', join(certs, 'ca.pem'), '-p', 'ssl', '-s', host, '-L', '-n'], { stdio: 'pipe' });
  ok('the CA: keyCertSign, 10 years, .local names only; the cert: SAN, serverAuth, <= 825 days, SHA-256, P-256; macOS\'s verifier takes it');

  relay = spawn(process.execPath, [RELAY], { env: { ...process.env, PAD_PORT: port, PAD_CERT_DIR: certs, PATH: `${bin}:${process.env.PATH}` } });
  relay.stdout.on('data', d => log += d);
  relay.stderr.on('data', d => log += d);
  await until('relay-start and the wi-fi link', () => /relay-start/.test(log) && /wi-fi link on/.test(log));

  // straight at 127.0.0.1 (it listens on every interface), checked against the cert's own name
  const LAN = `https://${host}:${port + 1}`, tls = { ca, servername: host };
  const page = path => new Promise((ok, no) => request({ host: '127.0.0.1', port: port + 1, path, ...tls }, res => {
    let body = '';
    res.on('data', d => body += d).on('end', () => ok({ status: res.statusCode, body, headers: res.headers }));
  }).on('error', no).end());
  const pad = await page(`/${token}`);
  assert.equal(pad.status, 200);
  assert.equal(pad.body, readFileSync(join(dirname(RELAY), '../public/pad.html'), 'utf8'));
  assert.equal(pad.headers['referrer-policy'], 'no-referrer');
  const wrong = token.slice(0, -1) + (token.at(-1) === 'A' ? 'B' : 'A');
  for (const path of ['/', `/${wrong}`, `/${token}x`, `/${token}/`, `/${token}?a`, `/x/${token}`, '/favicon.ico']) assert.equal((await page(path)).status, 404, `${path} is 404`);
  const old = await new Promise((ok, no) => get(`http://127.0.0.1:${port}/`, res => { res.resume(); ok(res.statusCode); }).on('error', no));
  assert.equal(old, 200, 'the http side still serves the pad at /');
  ok('the pad page is at /<token> only (404 at /, a wrong token, any other path); the http side is as it was');

  const wss = path => `wss://127.0.0.1:${port + 1}${path}`;
  for (const path of ['/', `/${wrong}`, `/${token}x`]) await assert.rejects(client(wss(path), LAN, tls).opened, /socket hang up|ECONNRESET/, `${path} cut off`);
  for (const origin of [`https://evil.local:${port + 1}`, DRIVE, PHONE, `https://${host}`, `http://${host}:${port + 1}`, undefined]) {
    await assert.rejects(client(wss(`/${token}`), origin, tls).opened, /401/, `${origin} refused`);
  }
  ok('wss with no token or a wrong one is cut off; with the token, any origin but the pad\'s own is refused');

  const drive = client(`ws://127.0.0.1:${port}`, DRIVE);
  await drive.opened;
  await until('the wi-fi phone link', () => drive.got.some(m => m.phone === `${LAN}/${token}`));
  await until('the link on the (fake) clipboard', () => { try { return readFileSync(join(bin, 'clipboard'), 'utf8') === `${LAN}/${token}`; } catch { return false; } });
  ok('the phone link (drive page and clipboard) is the wi-fi one');

  const phone = client(wss(`/${token}`), LAN, tls);
  await phone.opened;
  await until('client-open', () => drive.got.some(m => m.padEvents?.some(e => e.ev === 'client-open' && e.kind === 'phone' && e.origin === LAN)));
  phone.send(JSON.stringify({ ping: 42.5, rtt: null }));
  await until('ping at drive', () => drive.got.some(m => m.ping === 42.5));
  drive.send(JSON.stringify({ pong: 42.5 }));
  await until('pong at phone', () => phone.got.some(m => m.pong === 42.5));
  await until('hb at phone', () => phone.got.some(m => 'hb' in m), 1500);
  ok('a phone in over wi-fi is a phone: ping and pong pass both ways with a drive page on the http side, and it gets hb');

  const ts = client(`ws://127.0.0.1:${port}`, PHONE);
  await ts.opened;
  ts.send(JSON.stringify({ ping: 7.5, rtt: 3 }));
  await until('tailscale ping at drive', () => drive.got.some(m => m.ping === 7.5));
  drive.send(JSON.stringify({ pong: 7.5 }));
  await until('pong at the tailscale phone', () => ts.got.some(m => m.pong === 7.5));
  ok('the Tailscale way in still works beside it');

  assert.ok(!log.includes(token), 'the token is never logged');
  ok('the token is never in the log');
  console.log(`all ${n} passed`);
  process.exit(0);
} catch (e) {
  console.log(`not ok - ${e.message}\n--- relay log ---\n${log}`);
  process.exit(1);
}
