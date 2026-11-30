// node tools/carpages/gearbox-check.mjs <old git ref> [slug ...] - a page's own D-mode shift schedule (as it was at <old ref>)
// against the CarGearbox.auto call that replaced it, on 200,000 random frames each: the gear, the cooldown and every
// CarService.tipIn call's arguments must come out the same. The recordings (record.mjs) prove the drive; this reaches the
// rules a scripted drive rarely hits (the vmax rule, every program's brake downshift, odd cooldown / standstill corners).
// Both versions run in Node against the same random frame: the old branch text and the new call text cut out of the two
// page versions, the page's helpers (computeGearRpm, pickGearForSpeed, the torque curve) and CarService.tipIn stubbed
// deterministically. Exit 1 on the first mismatch, printing the frame.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const [ref, ...only] = process.argv.slice(2);
if (!ref) { console.error('usage: node tools/carpages/gearbox-check.mjs <old git ref> [slug ...]'); process.exit(2); }
const pages = only.length ? only : fs.readdirSync(path.join(REPO, 'resources/cars')).filter((f) => fs.readFileSync(path.join(REPO, 'resources/cars', f), 'utf8').includes('CarGearbox.auto(')).map((f) => f.replace('.html', ''));

const lineAt = (s, i) => s.lastIndexOf('\n', i - 1) + 1;
// the automatic's branch: from the line after its `else {` to the line that sets newGearIdx (any lines the page works out
// first - a topK, the 530e's fullK and system torque - come along in both versions)
function branch(html, marker, last) {
  const m = html.indexOf(marker);
  const a = html.indexOf('\n', html.lastIndexOf('else {', m)) + 1, b = html.indexOf('\n', html.indexOf(last, m)) + 1;
  return html.slice(a, b);
}
const oldBranch = (html) => branch(html, 'let g = gearIdx', 'newGearIdx = g;');
const newBranch = (html) => { const gb = html.match(/const GEARBOX = (\{[^\n]*\});/);
  return { text: branch(html, 'const shift = CarGearbox.auto(', 'shiftCooldown = shift.cooldown;'), GEARBOX: gb ? gb[1] : '{}' }; };

// a seeded PRNG so a failure can be replayed
let seed = 12345;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (...a) => a[Math.floor(rnd() * a.length)];
const num = (lo, hi) => lo + rnd() * (hi - lo);
const edge = (v, ...e) => (rnd() < 0.25 ? pick(...e) : v); // corners: exact 0, the thresholds

function frame() {
  const gears = pick(6, 7, 8, 9), K = num(5, 9);
  const prog = () => ({ shiftBaseK: num(1.2, 3.2), shiftFullK: num(3.5, 7.5), coastDownshiftK: num(1, 2.8), kickdownGap: num(0.1, 0.4),
    start2: rnd() < 0.3, ss: rnd() < 0.5, fx: pick(0.15, 0.5, 1, 1.2), startGear: pick(0, 0, 1) });
  const AUTO_SHIFT_RPM_MAX = num(4.2, 7.5), REV_LIMIT_K = AUTO_SHIFT_RPM_MAX + num(-0.2, 0.8), speed = edge(num(0, 300), 0, 0.3, 0.4, 0.5, 5, num(240, 275));
  return {
    gearIdx: Math.floor(rnd() * (gears + 1)) - 1, speed, throttlePct: edge(rnd(), 0, 0.01, 0.02, 0.03, 1), throttleRaw: edge(rnd(), 0.96, 0.97, 1),
    shiftCooldown: edge(num(-0.1, 0.4), 0), zeroThrottleTime: edge(num(0, 5), 0, 0.5), coastDownshiftReady: rnd() < 0.5, braking: edge(num(0, 100), 0, 30, 31, 40, 41),
    throttleTrendForKickdown: rnd(), idleK: num(0.5, 1.3), SHIFT_K: Array.from({ length: gears }, () => num(4, 7.5)), GEAR_RATIOS: Array.from({ length: gears }, (_, i) => 5 / (i + 1)), GEAR_RATIO: Array.from({ length: gears }, (_, i) => 5 / (i + 1)),
    GEAR_SPAN: Array.from({ length: gears }, (_, i) => 40 * (i + 1)), GEARS: gears, GEAR_COUNT: gears, sBox: rnd() < 0.3,
    engineRunning: rnd() < 0.7, SYS_TQ: 420, sysW: num(100e3, 220e3), ELEC_TORQUE_NM: 250, ELEC_W: 80e3, iceTorqueAt: (r) => 350 - (r / 1000 - 3) ** 2 * 8, AUTO_SHIFT_RPM_MAX, REV_LIMIT_K, topK: Math.min(AUTO_SHIFT_RPM_MAX, REV_LIMIT_K - 0.15),
    VMAX: pick(0, 250, 270), cfg: prog(), shiftCfg: prog(), currentMode: pick('comfort', 'sport', 'eco'), transmissionMode: pick('D', 'S'), mode: pick('comfort', 'sport', 'eco'),
    sportSel: rnd() < 0.5, drivelogic: { D: pick(1, 2, 3), S: pick(1, 2, 3) }, transSw: pick('normal', 'r', 'save'),
    CarDyno: { on: rnd() < 0.1, hold: rnd() < 0.1 }, newGearIdx: undefined,
    computeGearRpm: (c, spd, thr = 0) => Math.max(0, Math.min(REV_LIMIT_K, spd / (K * (gears - c) / gears * 12) + thr * 0.35)),
    pickGearForSpeed: (spd) => Math.min(gears - 1, Math.floor(spd / 40)), engineTorqueAt: (rpm) => 300 + rpm * 0.02 - (rpm / 1000) ** 2,
  };
}

let bad = 0;
const gbxSrc = fs.readFileSync(path.join(REPO, 'public/js/car-gearbox.js'), 'utf8');
for (const slug of pages) {
  const oldHtml = execFileSync('git', ['show', `${ref}:resources/cars/${slug}.html`], { cwd: REPO, encoding: 'utf8', maxBuffer: 64e6 });
  const newHtml = fs.readFileSync(path.join(REPO, 'resources/cars', slug + '.html'), 'utf8');
  const O = oldBranch(oldHtml), N = newBranch(newHtml);
  let log;
  const CarService = { tipIn: (a) => { // depends on every argument, so a different one shows in the result or the log
    let h = a.g * 7 + a.pedal * 13 + a.lead * 17 + a.gap * 19 + (a.floored ? 23 : 0) + a.max * 29 + a.tq(3000) * 47;
    for (let c = 0; c < a.ratio.length || c < 10; c++) { if (a.ratio(c) === undefined) break; h += a.rpm(c) * 31 + a.up(c) * 37 + a.up(c, 0.5) * 41 + a.ratio(c) * 43; }
    log.push(h); return Math.max(0, a.g - (Math.floor(Math.abs(h) * 1000) % 3 === 0 ? 1 : 0)); } };
  // one context per page (car-gearbox.js loaded once); each frame's values become its globals, each version runs in a block
  const ctx = vm.createContext({ CarService, Math });
  ctx.window = ctx;
  vm.runInContext(gbxSrc, ctx);
  const so = new vm.Script(`{\n${O}}`), sn = new vm.Script(`{ const GEARBOX = ${N.GEARBOX};\n${N.text}}`);
  const run = (script, s) => {
    log = [];
    Object.assign(ctx, s, { sProg: () => s.sportSel || s.mode === 'dynamic' });
    script.runInContext(ctx);
    return { g: ctx.newGearIdx, cooldown: ctx.shiftCooldown, tip: log.join(',') };
  };
  const fires = {};
  let n = 0;
  for (; n < 200000; n++) {
    const s = frame();
    const a = run(so, s), b = run(sn, s);
    if (a.g !== b.g || a.cooldown !== b.cooldown || a.tip !== b.tip) {
      console.log(`${slug}: MISMATCH on frame ${n}: old ${JSON.stringify(a)} new ${JSON.stringify(b)}\n  ${JSON.stringify(s, (k, v) => typeof v === 'function' ? undefined : v)}`);
      bad++; break;
    }
    const k = a.g === s.gearIdx ? 'held' : a.g > s.gearIdx ? 'up' : 'down';
    fires[k] = (fires[k] || 0) + 1;
  }
  if (n === 200000) console.log(`${slug}: same on ${n} random frames (${Object.entries(fires).map(([k, v]) => `${k} ${v}`).join(', ')})`);
}
process.exit(bad ? 1 : 0);
