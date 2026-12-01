// smoke (tools/lamps/harness.mjs): off, key on (bulb check), running in P (road view), the AMG view, ?bulbs - cluster shots at 2x
export default async ({ run, key, wait, shot, log }) => {
  const st = () => run(`JSON.stringify({ rpm: Math.round(window.__tap.tick?.rpm || 0), gear: window.__tap.tick?.gearLabel, lit: [...document.querySelectorAll('.wl[class*=on-]')].map(n => n.id || n.title) })`);
  await shot('0-off', '.cluster');
  await key('i'); await wait(60); await key('i', false); await wait(700);
  await shot('1-keyon', '.cluster'); log('key on  ', await st());
  await wait(4000); log('key on 5s', await st());
  await key('i'); await wait(60); await key('i', false); await wait(3500);
  await shot('2-running', '.cluster'); log('running ', await st());
  await key('g'); await wait(80); await key('g', false); await wait(600); // Sport: the AMG view
  await shot('3-amg', '.cluster');
  await run('window.__bulbs = true'); await wait(400); await shot('4-bulbs', '.cluster'); await run('window.__bulbs = false');
  await shot('5-page');
};
