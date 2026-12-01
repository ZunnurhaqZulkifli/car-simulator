// Full-throttle hunt probe (tools/lamps/harness.mjs: file:// copy, POSTs captured, pad relay stubbed). Default D mode:
// the #throttle slider pinned at 100 % from a standstill for WOT_S seconds (default 45), then every gear change with
// [s, from, to, km/h, rpm before]. A hunt = a downshift into a gear the box upshifted out of < 3 s before.
// VMAX_OFF=1 lifts the speed limiter first (car-tune's Settings slider), so the stock 140i reaches 6->7 under WOT.
// TQMUL=1.5 scales car-tune's torque multiplier (a stand-in for a Stage 1-2 map) so 6th reaches the shift point.
// Prints one RESULT {json} line: { shifts, hunts, top, vmax }.
export default async ({ run, key, wait, until, log }) => {
  const S = +(process.env.WOT_S || 45);
  await run(`(() => {
    window.__log = [];
    const el = document.getElementById('throttle');
    const gear = l => { const m = /(\\d+)/.exec(l || ''); return m ? +m[1] : 0; };
    (function f(now){ const a = window.__tap.tick;
      if(window.__wot){ el.value = 100; el.dispatchEvent(new Event('input')); }
      if(a) window.__log.push([now, a.speed, a.rpm, gear(a.gearLabel)]);
      requestAnimationFrame(f); })(performance.now());
  })()`);
  if (process.env.VMAX_OFF) log('vmax off', await run(`(() => { const i = document.querySelector('.ct-row[data-k="vmax"] input'); if(!i) return 'no slider';
    i.value = 0; i.dispatchEvent(new Event('input')); i.dispatchEvent(new Event('change')); return 'ok'; })()`));
  if (process.env.TQMUL) await run(`{ const t = CarTune.tick; CarTune.tick = i => { const r = t.call(CarTune, i); r.tqMul *= ${+process.env.TQMUL}; return r; }; 1 }`);
  await run('window.__warm = true');
  await key('i'); await wait(60); await key('i', false); await wait(500);
  await key('i'); await wait(60); await key('i', false);
  await until('!!window.__tap.tick', 20000); await wait(4000);
  await key('k'); await wait(60); await key('k', false); await wait(300);
  await key('s'); await wait(300); await key('s', false); await wait(1500);
  const t0 = await run('window.__wot = true; performance.now()');
  await wait(S*1000);
  await run('window.__wot = false; const el = document.getElementById("throttle"); el.value = 0; el.dispatchEvent(new Event("input")); 1');
  const R = await run(`(() => { const L = window.__log.filter(r => r[0] >= ${t0}), sh = [];
    for(let i = 1; i < L.length; i++) if(L[i][3] !== L[i-1][3] && L[i][3] && L[i-1][3])
      sh.push([+((L[i][0] - ${t0})/1000).toFixed(2), L[i-1][3], L[i][3], Math.round(L[i][1]), Math.round(L[i-1][2])]);
    const hunts = sh.filter((s, i) => s[2] < s[1] && sh.slice(0, i).some(u => u[1] === s[2] && u[2] === s[1] && s[0] - u[0] < 3)).length;
    return { shifts: sh, hunts, top: Math.max(...L.map(r => r[3])), vmax: Math.round(Math.max(...L.map(r => r[1]))) }; })()`);
  log('RESULT ' + JSON.stringify(R));
};
