// drive probe (tools/lamps/harness.mjs): start + EPB + creep, then per DYNAMIC SELECT mode (MODES, default comfort,sport)
// D floored 0-100 / 0-160 / 0-200 with the upshift points, 80-120 floored from a steady 80 (kickdown), 100-0, and flat out
// to the 250 limiter; then the page's last real /state POST body -> $OUT/state-body.json (post it through saveState:
// tests/Feature/CarTunePayloadTest with TUNE_PROBE_DIR). Times are page time (performance.now)
import { writeFileSync } from 'node:fs';
export default async ({ run, key, hold, wait, until, log }) => {
  await run(`window.__log = []; (function f(){ const a = window.__tap.tick; if(a) window.__log.push([performance.now(), a.speed, a.rpm, a.gearLabel, a.gear]); requestAnimationFrame(f); })()`);
  const st = () => run(`JSON.stringify({ speed: +(window.__tap.tick?.speed||0).toFixed(1), rpm: Math.round(window.__tap.tick?.rpm||0), gear: window.__tap.tick?.gearLabel, g: window.__tap.tick?.gear })`);
  const mode = m => run(`document.querySelector('#mode-seg [data-val="${m}"]').click()`);
  // upshifts since t0: the gear index change, the rpm just before it / the speed
  const shifts = t0 => run(`(() => { const L = window.__log.filter(r => r[0] >= ${t0}); const out = []; for(let i = 1; i < L.length; i++) if(L[i][4] !== L[i-1][4] && L[i][4] >= 0 && L[i-1][4] >= 0) out.push((L[i-1][4]+1) + '>' + (L[i][4]+1) + '@' + Math.round(Math.max(...L.slice(Math.max(0, i-4), i).map(r => r[2]))) + '/' + Math.round(L[i][1])); return out.join(' '); })()`);
  const timeTo = (t0, v) => run(`(() => { const r = window.__log.find(r => r[0] >= ${t0} && r[1] >= ${v}); return r ? ((r[0] - ${t0})/1000).toFixed(2) : '-'; })()`);
  const stop = async () => { await key('w', false); await key('s'); await until('window.__tap.tick.speed < 0.5', 40000); await key('s', false); await wait(1200); };
  await run('window.__warm = true');
  await key('i'); await wait(60); await key('i', false); await wait(400);
  await key('i'); await wait(60); await key('i', false); await wait(3000);
  log('started     ', await st(), 'epb', await run(`document.getElementById('wl-park').className`));
  await key('k'); await wait(60); await key('k', false); await wait(3000);
  log('D, 3 s      ', await st(), '(the EPB holds it until the throttle)');
  await key('w'); await wait(250); await key('w', false); await wait(5000);
  log('after a dab, creeping 5 s', await st(), 'epb', await run(`document.getElementById('wl-park').className`));
  await stop();
  for (const m of (process.env.MODES || 'comfort,sport').split(',')) {
    await mode(m); await wait(1200);
    const t0 = await run('performance.now()');
    await key('w'); await until('window.__tap.tick.speed >= 200', 60000).catch(() => {});
    log(`${m.padEnd(8)} D floored: 0-100 ${await timeTo(t0, 100)} s, 0-160 ${await timeTo(t0, 160)} s, 0-200 ${await timeTo(t0, 200)} s; ${await shifts(t0)}`);
    await stop();
    // 80-120: settle at a steady 80 on part throttle (cruise control), then floor it
    await key('w'); await until('window.__tap.tick.speed >= 80', 30000); await key('w', false);
    await key('f'); await wait(60); await key('f', false); await wait(6000);
    const before = await st(); const k0 = await run('performance.now()');
    await key('w'); await until('window.__tap.tick.speed >= 120', 30000).catch(() => {});
    log(`${m.padEnd(8)} 80-120 floored from ${before}: ${await timeTo(k0, 120)} s; ${await shifts(k0 - 50)}`);
    await stop();
  }
  // 100-0 from a steady 100
  await mode('comfort'); await key('w'); await until('window.__tap.tick.speed >= 101', 30000); await key('w', false); await wait(150);
  await key('s'); const b0 = await run('performance.now()'); await until('window.__tap.tick.speed < 0.5', 20000); await key('s', false);
  const dist = await run(`(() => { const L = window.__log.filter(r => r[0] >= ${b0}); let d = 0; for(let i = 1; i < L.length; i++) d += L[i][1]/3.6*(L[i][0]-L[i-1][0])/1000; return d.toFixed(1); })()`);
  log(`100-0 from ${(await run(`window.__log.find(r => r[0] >= ${b0})[1]`)).toFixed(1)}: ${dist} m`);
  await wait(1500);
  const f0 = await run('performance.now()');
  await key('w'); await wait(40000);
  log('flat out 40 s', await st(), 'shifts', await shifts(f0));
  await key('w', false);
  await run('window.saveCarState()'); await wait(300);
  const body = await run(`(() => { const p = window.__posts.filter(p => /\\/state/.test(p.u)); return p.length ? p[p.length-1].body : null; })()`);
  writeFileSync(process.env.OUT + '/state-body.json', body || 'null'); log('state posts', await run(`window.__posts.filter(p => /\\/state/.test(p.u)).length`), 'body bytes', (body||'').length);
};
