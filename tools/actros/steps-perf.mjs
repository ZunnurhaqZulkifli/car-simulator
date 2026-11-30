// probe.mjs steps, CARONLY=1 (the car page on its own, CARPAGE=<page>): start it, idle (the air building, the idle and its
// temperatures), then floored on the flat from a standstill (0-60 / 0-80 / 0-100, the gears it takes and when, its top
// speed - held until it stops gaining), then the brakes from 80 and from 100 (distance, the air they drew), the engine
// brake's pull at 80 in each stage. Prints RESULT json. Reads the page through CarDyno.tick and ActrosCluster.update
export default async ({ ev, sleep, shot }) => {
  await ev(`(() => { window.__log = []; window.__t = 0;
    const tick = CarDyno.tick; CarDyno.tick = i => { window.__i = i; tick(i); };
    const upd = ActrosCluster.update; ActrosCluster.update = s => { window.__s = s; upd(s); };
    const last = { t: performance.now() };
    (function loop(now) { const i = window.__i, s = window.__s; if (i && s) { const dt = (now - last.t) / 1000; last.t = now; window.__t += dt;
      __log.push([+__t.toFixed(3), +i.speed.toFixed(2), Math.round(i.rpm), i.gearLabel, +s.air1.toFixed(2), +s.air2.toFixed(2), Math.round(s.coolant)]); } requestAnimationFrame(loop); })(performance.now());
    return 0; })()`);
  const key = (k, type) => ev(`dispatchEvent(new KeyboardEvent('${type}', { key: '${k}', code: 'Key${k.toUpperCase()}', bubbles: true }))`);
  const tap = async k => { await key(k, 'keydown'); await sleep(80); await key(k, 'keyup'); };
  const now = () => ev('window.__t');
  const at = () => ev('JSON.stringify(__log.at(-1))').then(JSON.parse);
  await tap('i'); await sleep(800); await tap('i'); await sleep(2500);
  const idle0 = await at(); await sleep(20000); const idle1 = await at();
  await shot('idle');
  const r = { idle: { rpm: idle1[2], airRise: +((idle1[4] - idle0[4]) / (idle1[0] - idle0[0]) * 60).toFixed(2) + ' bar/min', air: [idle1[4], idle1[5]], coolant: idle1[6] } };
  // floored from a standstill
  const n0 = await ev('__log.length'), t0 = await now();
  await key('w', 'keydown');
  let top = 0, still = 0, prev = 0;
  for (let k = 0; k < 400; k++) {
    await sleep(1000);
    const s = await at();
    top = Math.max(top, s[1]);
    if (s[1] > 60 && s[1] - prev < 0.15) still++; else still = 0;
    prev = s[1];
    if (still > 12) break; // stopped gaining for 12 s
  }
  const run = await ev(`JSON.stringify(__log.slice(${n0}))`).then(JSON.parse);
  const reach = v => { const x = run.find(p => p[1] >= v); return x ? +(x[0] - run[0][0]).toFixed(1) : null; };
  const gears = []; for (let k = 1; k < run.length; k++) if (run[k][3] !== run[k - 1][3]) gears.push([run[k][3], +(run[k][0] - run[0][0]).toFixed(1), Math.round(run[k][1]), run[k - 1][2]]);
  Object.assign(r, { t60: reach(60), t80: reach(80), t100: reach(100), top: +top.toFixed(1), topRpm: run.at(-1)[2], topGear: run.at(-1)[3], shifts: gears.slice(0, 40) });
  await shot('top');
  // the brakes: from 100, then (after getting back up) from 80
  const stop = async from => {
    while ((await at())[1] > from + 1) { await key('w', 'keyup'); await key('s', 'keydown'); await sleep(50); await key('s', 'keyup'); await sleep(200); }
    await key('w', 'keydown'); while ((await at())[1] < from) await sleep(100);
    await key('w', 'keyup');
    const m = await ev('__log.length'), a0 = (await at())[4];
    await key('s', 'keydown');
    while ((await at())[1] > 0.05) await sleep(100);
    await key('s', 'keyup');
    const seg = await ev(`JSON.stringify(__log.slice(${m}))`).then(JSON.parse);
    let d = 0; for (let k = 1; k < seg.length; k++) d += (seg[k][1] + seg[k - 1][1]) / 2 / 3.6 * (seg[k][0] - seg[k - 1][0]);
    return { from, metres: +d.toFixed(1), secs: +(seg.at(-1)[0] - seg[0][0]).toFixed(2), airDrawn: +(a0 - (await at())[4]).toFixed(2) };
  };
  r.brake100 = await stop(100);
  await sleep(2000);
  r.brake80 = await stop(80);
  // the engine brake from 80, foot off, in each stage: its pull over the longest stretch of the next 6 s in one gear
  r.ebrake = {};
  for (const stage of [0, 1, 2]) {
    await key('w', 'keydown'); while ((await at())[1] < 82) await sleep(100); await key('w', 'keyup');
    while ((await at())[1] > 80.5) await sleep(20);
    for (let k = 0; k < stage; k++) await tap('b');
    const m0 = await ev('__log.length'); await sleep(6000);
    const w = await ev(`JSON.stringify(__log.slice(${m0}))`).then(JSON.parse); // the longest stretch in one gear (a downshift cuts the drive)
    let best = [0, 0]; for (let k = 0, s0 = 0; k <= w.length; k++) if (k === w.length || w[k][3] !== w[s0][3]) { if (k - s0 > best[1] - best[0]) best = [s0, k]; s0 = k; }
    const b = w[best[1] - 3], a = w.slice(best[0], best[1]).find(p => p[0] >= b[0] - 2) || w[best[0] + 3]; // its last 2 s (settled: past the shift and the flap's own lag)
    r.ebrake['stage' + stage] = { decel: +((a[1] - b[1]) / 3.6 / (b[0] - a[0])).toFixed(2) + ' m/s2', kmh: [Math.round(a[1]), Math.round(b[1])], rpm: [a[2], b[2]], gear: a[3], secs: +(b[0] - a[0]).toFixed(1) };
    for (let k = 0; k < (3 - stage) % 3; k++) await tap('b');
  }
  // half a pedal from a stop (the skips it takes, no hunting), then cruise control at 80 for 20 s (how often it shifts)
  const shiftsOf = seg => { const g = []; for (let k = 1; k < seg.length; k++) if (seg[k][3] !== seg[k - 1][3]) g.push([seg[k][3], +(seg[k][0] - seg[0][0]).toFixed(1), Math.round(seg[k][1]), seg[k - 1][2]]); return g; };
  await key('s', 'keydown'); while ((await at())[1] > 0.05) await sleep(100); await key('s', 'keyup'); await sleep(1500);
  let m = await ev('__log.length');
  await ev(`(() => { const t = document.getElementById('throttle'); window.__half = setInterval(() => { t.value = 50; t.dispatchEvent(new Event('input')); }, 50); return 0; })()`);
  await sleep(35000);
  await ev('clearInterval(window.__half)');
  let seg = await ev(`JSON.stringify(__log.slice(${m}))`).then(JSON.parse);
  r.half = { speed: Math.round(seg.at(-1)[1]), shifts: shiftsOf(seg) };
  await key('w', 'keydown'); while ((await at())[1] < 80) await sleep(100); await key('w', 'keyup'); await tap('f');
  await sleep(4000); m = await ev('__log.length'); await sleep(20000);
  seg = await ev(`JSON.stringify(__log.slice(${m}))`).then(JSON.parse);
  r.cruise80 = { from: Math.round(seg[0][1]), to: Math.round(seg.at(-1)[1]), rpm: seg.at(-1)[2], gear: seg.at(-1)[3], shifts: shiftsOf(seg).length };
  await tap('f');
  console.log('RESULT', JSON.stringify(r));
};
