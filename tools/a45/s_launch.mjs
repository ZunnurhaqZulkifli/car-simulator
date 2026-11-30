// RACE START only (tools/lamps/harness.mjs): the speed trace every 0.25 s to 200 km/h, with rpm, gear, boost and whether
// traction control / the launch hold is acting - for fitting grip, inertia and driveline loss to the published times
export default async ({ run, key, wait, until, log }) => {
  await run(`window.__log = []; (function f(){ const a = window.__tap.tick; if(a) window.__log.push([performance.now(), a.speed, a.rpm, a.gearLabel, a.boost, a.tc, a.tq]); requestAnimationFrame(f); })()`);
  await run('window.__warm = true');
  await key('i'); await wait(60); await key('i', false); await wait(300); await key('i'); await wait(60); await key('i', false); await wait(2500);
  await key('k'); await wait(60); await key('k', false); await wait(+(process.env.WARM_S || 26)*1000); // the oil warms up behind the coolant: RACE START wants it
  await run(`document.querySelector('#mode-seg [data-val="${process.env.MODE || 'race'}"]').click()`); await wait(1200);
  await key('s'); await key('w'); await wait(1800);
  const l0 = await run('performance.now()'); await key('s', false);
  await until('window.__tap.tick.speed >= 201', 40000).catch(() => {});
  const L = await run(`window.__log.filter(r => r[0] >= ${l0}).map(r => [((r[0] - ${l0})/1000), r[1], r[2], r[3], r[4], r[5], r[6]])`);
  for (const v of [50, 100, 130, 160, 200]) { const r = L.find(r => r[1] >= v); log(`0-${v}: ${r ? r[0].toFixed(2) : '-'} s`); }
  let next = 0; for (const r of L) if (r[0] >= next) { log(r[0].toFixed(2).padStart(6), r[1].toFixed(1).padStart(6), Math.round(r[2]).toString().padStart(5), r[3], (+r[4]).toFixed(2), r[5] ? 'TC' : '', Math.round(r[6])); next += +(process.env.STEP || 0.5); }
  await key('w', false);
};
