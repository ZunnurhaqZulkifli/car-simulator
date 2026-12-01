// gearbox + display probe (tools/lamps/harness.mjs): manual (M) on the limiter in 1st with the upshift arrow, paddles up and
// a refused downshift, DYNAMIC SELECT and ESP cycling, the box texts, the AMG view under load; shots of the cluster
export default async ({ run, key, hold, wait, until, shot, log }) => {
  const st = () => run(`JSON.stringify({ kmh: Math.round(window.__tap.tick.speed), rpm: Math.round(window.__tap.tick.rpm), gear: window.__tap.tick.gearLabel, box: document.getElementById('gear-box-t').textContent, prog: document.getElementById('prog-box-t').textContent, arrow: document.getElementById('up-arrow').getAttribute('opacity'), stroke: document.getElementById('gear-box-r').getAttribute('stroke'), msg: document.getElementById('msg').getAttribute('opacity') === '1' ? document.getElementById('msg').textContent : '' })`);
  await run('window.__warm = true');
  await key('i'); await wait(60); await key('i', false); await wait(300); await key('i'); await wait(60); await key('i', false); await wait(2500);
  await key('k'); await key('k', false); await wait(300); log('D          ', await st());
  await key('m'); await key('m', false); await wait(300); log('M          ', await st());
  await key('w'); await wait(4000); log('M1 floored ', await st()); await shot('m1-limiter', '.cluster');
  await key('e'); await key('e', false); await wait(1200); log('paddle up  ', await st());
  await key('q'); await key('q', false); await wait(100); log('down refused?', await st());
  await key('g'); await key('g', false); await wait(1500); await shot('amg-load', '.cluster'); log('AMG view   ', await run(`JSON.stringify([...['boost-fill','kw-fill','nm-fill'].map(id => document.getElementById(id).getAttribute('width')), document.querySelector('#amg-txt').textContent])`));
  await key('w', false); log('view       ', await run(`document.getElementById('view-amg').getAttribute('opacity')`)); // Sport: AMG view
  for (let i = 0; i < 5; i++) { await key('g'); await key('g', false); await wait(150); log('G          ', await st(), 'amg view', await run(`document.getElementById('view-amg').getAttribute('opacity')`)); }
  for (let i = 0; i < 3; i++) { await key('t'); await key('t', false); await wait(150); log('T          ', await st(), await run(`document.getElementById('wl-escoff').className`)); }
  await key('s'); await until('window.__tap.tick.speed < 0.5', 20000); await key('s', false);
  await key('m'); await key('m', false); await wait(300); log('M off      ', await st());
};
