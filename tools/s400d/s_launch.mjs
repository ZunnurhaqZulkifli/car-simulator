// launch trace (tools/lamps/harness.mjs): warm, D, Comfort, floored from rest - speed / rpm / gear / boost every 0.25 s for
// STEP_S (default 7) s, for fitting grip, converter, inertia and drag against the published 0-100
export default async ({ run, key, wait, log }) => {
  await run(`window.__log = []; (function f(){ const a = window.__tap.tick; if(a) window.__log.push([performance.now(), a.speed, a.rpm, a.gear, a.boost, a.tc]); requestAnimationFrame(f); })()`);
  await run('window.__warm = true');
  await key('i'); await wait(60); await key('i', false); await wait(400);
  await key('i'); await wait(60); await key('i', false); await wait(3000);
  await key('k'); await wait(60); await key('k', false); await wait(1500);
  const t0 = await run('performance.now()');
  await key('w'); await wait(1000*(+process.env.STEP_S || 7)); await key('w', false);
  log(await run(`(() => { const L = window.__log.filter(r => r[0] >= ${t0}); const out = []; for(let t = 0; t <= ${+process.env.STEP_S || 7}; t += 0.25){ const r = L.find(r => r[0] >= ${t0} + t*1000); if(r) out.push(t.toFixed(2) + ' ' + r[1].toFixed(1) + ' ' + Math.round(r[2]) + ' g' + (r[3]+1) + ' b' + r[4].toFixed(2) + (r[5] ? ' TC' : '')); } return out.join('\\n'); })()`));
};
