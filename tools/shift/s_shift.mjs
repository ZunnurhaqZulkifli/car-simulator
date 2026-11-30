// D-mode shift probe (tools/lamps/harness.mjs: file:// copy, POSTs captured, pad relay stubbed). In the page's default
// drive mode: (1) a PI cruise at 45 km/h, 40 % for 1.5 s, then 80 %: gear before / after and how long the box took;
// (2) slow (2 s) vs fast (0.15 s) pedal ramps from the cruise to 70 %: first downshift and lowest gear; (3) a 20 s PI cruise
// at 40 and 70 km/h with +-5 % pedal noise: shift count; (4) floored from a 60 km/h cruise: lowest gear, peak rpm;
// (5) 0-100 on the W key (as tools/a45/s_drive.mjs). Prints one RESULT {json} line. The pedal is the #throttle slider,
// driven by an in-page rAF loop (window.__ctl), the way the cruise control drives it.
export default async ({ run, key, wait, until, log }) => {
  await run(`(() => {
    window.__log = [];
    const el = document.getElementById('throttle');
    const gear = l => { const m = /(\\d+)/.exec(l || ''); return m ? +m[1] : 0; };
    let last = performance.now();
    window.__ctl = null;
    (function f(now){
      const a = window.__tap.tick, dt = Math.min(0.05, (now - last)/1000); last = now;
      const c = window.__ctl;
      if(c && a){
        const t = (now - c.t0)/1000;
        let p;
        if(c.v != null){ const e = c.v - a.speed; c.i = Math.max(-40, Math.min(60, (c.i || 0) + e*dt)); p = 0.1 + e*0.02 + c.i*0.004; }
        else p = c.f(t, c);
        if(c.noise) p += 0.05*(0.5*Math.sin(2*Math.PI*0.37*t) + 0.3*Math.sin(2*Math.PI*1.1*t + 1) + 0.2*Math.sin(2*Math.PI*2.3*t + 2));
        c.p = p = Math.max(0, Math.min(1, p));
        el.value = Math.round(p*100); el.dispatchEvent(new Event('input'));
      }
      if(a) window.__log.push([now, a.speed, a.rpm, gear(a.gearLabel), +el.value]);
      requestAnimationFrame(f);
    })(last);
    // gear changes in [t0, t1] (ms): [s after t0, from, to, km/h, rpm before]
    window.__shifts = (t0, t1 = 1e12) => { const L = window.__log, out = [];
      for(let i = 1; i < L.length; i++) if(L[i][0] >= t0 && L[i][0] <= t1 && L[i][3] !== L[i-1][3] && L[i][3] && L[i-1][3])
        out.push([+((L[i][0] - t0)/1000).toFixed(2), L[i-1][3], L[i][3], Math.round(L[i][1]), Math.round(L[i-1][2])]);
      return out; };
    window.__at = t => { const r = window.__log.find(r => r[0] >= t) || window.__log[window.__log.length - 1]; return { kmh: Math.round(r[1]), rpm: Math.round(r[2]), gear: r[3], pedal: r[4] }; };
    window.__peak = (t0, t1) => Math.round(Math.max(...window.__log.filter(r => r[0] >= t0 && r[0] <= t1).map(r => r[2])));
  })()`);
  const now = () => run('performance.now()');
  const ctl = c => run(`window.__ctl = ${c}; if(window.__ctl) window.__ctl.t0 = performance.now(); 1`);
  const stop = async () => {
    await ctl('null'); await run(`(() => { const el = document.getElementById('throttle'); el.value = 0; el.dispatchEvent(new Event('input')); })()`);
    await key('s'); await until('window.__tap.tick.speed < 0.5', 40000); await wait(400); await key('s', false); await wait(7000); // the coast downshifts back to 1st take a while (0-100 too)
  };
  const upTo = async (p, v) => { await ctl(`{ f: () => ${p} }`); await until(`window.__tap.tick.speed >= ${v}`, 40000); };
  const cruise = async (v, ms, noise = false) => { await ctl(`{ v: ${v}, i: 0, noise: ${noise} }`); await wait(ms); };
  const R = {};

  await run('window.__warm = true');
  await key('i'); await wait(60); await key('i', false); await wait(500);
  await key('i'); await wait(60); await key('i', false);
  await until('!!window.__tap.tick', 20000); await wait(4000); // cranking (the 530e wakes in EV: no rpm)
  await key('k'); await wait(60); await key('k', false); await wait(300);
  await key('s'); await wait(300); await key('s', false); await wait(1500);
  log('started', JSON.stringify(await run('window.__at(performance.now() - 50)')));

  // (1) 45 km/h cruise -> 40 % -> 80 %
  await upTo(0.35, 45); await cruise(45, 6000);
  const c0 = await now(); await ctl(`{ f: () => 0.4 }`); await wait(1500);
  const s0 = await now(); const before = await run(`window.__at(${s0} - 30)`);
  await ctl(`{ f: () => 0.8 }`); await wait(2500);
  const sh1 = await run(`window.__shifts(${s0}, ${s0} + 2500)`);
  R.tipin = { at40: await run(`window.__shifts(${c0}, ${s0})`), before, after05: await run(`window.__at(${s0} + 500)`), after15: await run(`window.__at(${s0} + 1500)`), shifts: sh1,
    firstDown: (sh1.find(s => s[2] < s[1]) || [null])[0], rpmTrace: await run(`[100, 200, 300, 400, 500].map(d => window.__at(${s0} + d).rpm)`) };
  log('40->80 ', JSON.stringify(R.tipin));
  await stop();

  // (2) slow vs fast ramp from the cruise to 70 %
  R.ramp = {};
  for (const [name, T] of [['slow', 2.0], ['fast', 0.15]]) {
    await upTo(0.35, 45); await cruise(45, 6000);
    const p0 = await run('window.__ctl.p');
    const t0 = await now(); const g0 = await run(`window.__at(${t0} - 30)`);
    await ctl(`{ f: t => ${p0} + (0.7 - ${p0})*Math.min(1, t/${T}) }`); await wait(3000);
    const sh = await run(`window.__shifts(${t0}, ${t0} + 3000)`);
    R.ramp[name] = { from: g0, shifts: sh, firstDown: (sh.find(s => s[2] < s[1]) || [null])[0], lowest: Math.min(g0.gear, ...sh.map(s => s[2])) };
    log(`ramp ${name}`, JSON.stringify(R.ramp[name]));
    await stop();
  }

  // (3) 20 s noisy cruises
  R.hunt = {};
  for (const v of [40, 70]) {
    await upTo(0.5, v); await cruise(v, 8000);
    const t0 = await now(); await cruise(v, 20000, true); const t1 = await now();
    const sh = await run(`window.__shifts(${t0}, ${t1})`);
    R.hunt[v] = { n: sh.length, shifts: sh, kmh: [await run(`Math.round(Math.min(...window.__log.filter(r => r[0] >= ${t0}).map(r => r[1])))`), await run(`Math.round(Math.max(...window.__log.filter(r => r[0] >= ${t0}).map(r => r[1])))`)] };
    log(`hunt ${v}  `, JSON.stringify(R.hunt[v]));
    await stop();
  }

  // (4) floored from a 60 km/h cruise
  await upTo(0.5, 60); await cruise(60, 6000);
  { const t0 = await now(); const g0 = await run(`window.__at(${t0} - 30)`);
    await ctl(`{ f: () => 1 }`); await wait(3000);
    const sh = await run(`window.__shifts(${t0}, ${t0} + 3000)`);
    R.kick = { from: g0, shifts: sh, lowest: Math.min(g0.gear, ...sh.map(s => s[2])), peakRpm: await run(`window.__peak(${t0}, ${t0} + 3000)`) };
    log('kickdown', JSON.stringify(R.kick)); }
  await stop();

  // (5) 0-100 on the W key
  { const t0 = await now(); await key('w'); await until('window.__tap.tick.speed >= 100', 40000).catch(() => {});
    R.t100 = await run(`(() => { const r = window.__log.find(r => r[0] >= ${t0} && r[1] >= 100); return r ? +((r[0] - ${t0})/1000).toFixed(2) : null; })()`);
    R.wot = await run(`window.__shifts(${t0})`);
    R.launch = await run(`[0, 250, 500, 750, 1000, 1500].map(d => { const a = window.__at(${t0} + d); return [d, a.kmh, a.gear, a.rpm, a.pedal]; })`);
    await key('w', false); log('0-100', R.t100, JSON.stringify(R.wot)); }
  log('RESULT ' + JSON.stringify(R));
};
