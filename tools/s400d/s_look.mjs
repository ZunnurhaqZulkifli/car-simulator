// look probe (tools/lamps/harness.mjs): off, key on (bulb check), running at idle, D, the bulbs held. Writes PNGs of the
// cluster and logs rpm / gear / lamps lit at each step
export default async ({ run, key, wait, shot, log }) => {
  const st = () => run(`JSON.stringify({ rpm: Math.round(window.__tap.tick?.rpm||0), gear: window.__tap.tick?.gearLabel, lit: [...document.querySelectorAll('.wl')].filter(w => /on-/.test(w.className)).map(w => w.id || w.title) })`);
  await shot('0-off', '.cluster');
  await key('i'); await wait(60); await key('i', false); await wait(1200);
  await shot('1-keyon', '.cluster'); log('key on  ', await st());
  await key('i'); await wait(60); await key('i', false); await wait(8000);
  await shot('2-idle', '.cluster'); log('idle    ', await st());
  await key('k'); await wait(60); await key('k', false); await wait(1500);
  await shot('3-drive', '.cluster'); log('D       ', await st());
  await run('window.__bulbs = true'); await wait(400);
  await shot('4-bulbs', '.cluster'); log('bulbs   ', await st());
  await run('window.__bulbs = false'); await wait(200);
  await shot('5-page');
};
