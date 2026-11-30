// drive probe (tools/lamps/harness.mjs): start + creep, 0-100 / 0-200 floored in D (Comfort, then Sport+), RACE START in
// RACE, 100-0, top speed, the full-throttle upshift points; then the page's last real /state POST body -> $OUT/state-body.json
// (post it through saveState: tests/Feature/CarTunePayloadTest with TUNE_PROBE_DIR). Times are page time (performance.now).
import { writeFileSync } from 'node:fs';
export default async ({ run, key, hold, wait, until, log }) => {
  await run(`window.__log = []; (function f(){ const a = window.__tap.tick; if(a) window.__log.push([performance.now(), a.speed, a.rpm, a.gearLabel]); requestAnimationFrame(f); })()`);
  const st = () => run(`JSON.stringify({ speed: +(window.__tap.tick?.speed||0).toFixed(1), rpm: Math.round(window.__tap.tick?.rpm||0), gear: window.__tap.tick?.gearLabel })`);
  const mode = m => run(`document.querySelector('#mode-seg [data-val="${m}"]').click()`);
  // full-throttle upshifts since t0: the rpm just before each gear change
  const shifts = t0 => run(`(() => { const L = window.__log.filter(r => r[0] >= ${t0}); const out = []; for(let i = 1; i < L.length; i++) if(L[i][3] !== L[i-1][3] && /\\d/.test(L[i][3])) out.push(L[i-1][3] + '>' + L[i][3] + '@' + Math.round(Math.max(...L.slice(Math.max(0, i-4), i).map(r => r[2]))) + '/' + Math.round(L[i][1])); return out.join(' '); })()`);
  const timeTo = (t0, v) => run(`(() => { const r = window.__log.find(r => r[0] >= ${t0} && r[1] >= ${v}); return r ? ((r[0] - ${t0})/1000).toFixed(2) : '-'; })()`);
  await run('window.__warm = true');
  await key('i'); await wait(60); await key('i', false); await wait(400);
  await key('i'); await wait(60); await key('i', false); await wait(2500);
  log('started     ', await st(), 'epb', await run(`document.getElementById('wl-park').className`));
  await key('k'); await wait(60); await key('k', false); await wait(4000);
  log('D, creep 4 s', await st(), '(the EPB holds it until the throttle)');
  await key('w'); await wait(300); await key('w', false); await wait(4000);
  log('after a dab ', await st(), 'epb', await run(`document.getElementById('wl-park').className`));
  await hold('s', 3000);
  for (const m of ['comfort', 'sportplus']) {
    await mode(m); await wait(1500);
    const t0 = await run('performance.now()');
    await key('w'); await until('window.__tap.tick.speed >= 200', 40000).catch(() => {});
    log(`${m.padEnd(9)} D floored: 0-100 ${await timeTo(t0, 100)} s, 0-200 ${await timeTo(t0, 200)} s; ${await shifts(t0)}`);
    await key('w', false);
    await key('s'); await until('window.__tap.tick.speed < 0.5', 30000); await key('s', false); await wait(1500);
  }
  // 100-0 from a steady 100
  await mode('comfort'); await key('w'); await until('window.__tap.tick.speed >= 101', 20000); await key('w', false); await wait(200);
  await key('s'); const b0 = await run('performance.now()'); await until('window.__tap.tick.speed < 0.5', 20000); await key('s', false);
  const dist = await run(`(() => { const L = window.__log.filter(r => r[0] >= ${b0}); let d = 0; for(let i = 1; i < L.length; i++) d += L[i][1]/3.6*(L[i][0]-L[i-1][0])/1000; return d.toFixed(1); })()`);
  log(`100-0 from ${(await run(`window.__log.find(r => r[0] >= ${b0})[1]`)).toFixed(1)}: ${dist} m`);
  await wait(1500);
  // RACE START in RACE: brake, floor it, let the brake go
  await mode('race'); await wait(1500);
  await key('s'); await key('w'); await wait(1800);
  log('RACE START armed', await st(), await run(`document.getElementById('msg').textContent`));
  const l0 = await run('performance.now()'); await key('s', false);
  await until('window.__tap.tick.speed >= 200', 40000).catch(() => {});
  log(`RACE START: 0-100 ${await timeTo(l0, 100)} s, 0-160 ${await timeTo(l0, 160)} s, 0-200 ${await timeTo(l0, 200)} s; ${await shifts(l0)}`);
  await wait(30000);
  log('flat out 30 s more', await st());
  await key('w', false);
  await run('window.saveCarState()'); await wait(300);
  const body = await run(`(() => { const p = window.__posts.filter(p => /\\/state/.test(p.u)); return p.length ? p[p.length-1].body : null; })()`);
  writeFileSync(process.env.OUT + '/state-body.json', body || 'null'); log('state posts', await run(`window.__posts.filter(p => /\\/state/.test(p.u)).length`), 'body bytes', (body||'').length);
};
