// probe.mjs steps: the rig in pictures - where it starts (the depot), C (it stays behind), then on the drift pad at full
// lock at a walking pace until the trailer has folded past 80° (the chase view and one from above); HOUR=21 for the lamps
export default async ({ ev, shot, sleep }) => {
  const key = (code, type) => `dispatchEvent(new KeyboardEvent('${type}', { code: '${code}', key: '${code.replace('Key', '').toLowerCase()}', bubbles: true }))`;
  const tap = async c => { await ev(key(c, 'keydown')); await sleep(90); await ev(key(c, 'keyup')); };
  for (let i = 0; i < 40 && !(await ev('!!__dbg.rig')); i++) await sleep(500);
  await sleep(1500);
  await shot('start-depot');
  await tap('KeyI'); await sleep(700); await tap('KeyI'); await sleep(3000);
  if (process.env.HOUR) { await tap('KeyL'); await sleep(800); await shot('night-depot'); await ev(key('KeyS', 'keydown')); await sleep(1500); await shot('night-braking'); await ev(key('KeyS', 'keyup')); }
  await tap('KeyC'); await sleep(800);
  console.log('after C: inCar', await ev('__dbg.inCar'));
  await shot('after-c');
  // the drift pad: full left lock, ~8 km/h, until it folds past 80° (or 60 s)
  await ev(`__dbg.teleport({ x: 960, y: __dbg.surfaceAt(960, 600), z: 600, heading: -Math.PI / 2 }); 0`);
  await sleep(1500);
  await ev(`(() => { const st = __dbg.state, g = __dbg; let held = false; window.__ap = () => {
    g.pad.s = 1; g.pad.at = performance.now();
    const v = st.speed * 3.6, w = v < 8; if (w !== held) { dispatchEvent(new KeyboardEvent(w ? 'keydown' : 'keyup', { code: 'KeyW', key: 'w', bubbles: true })); held = w; }
    window.__fold = Math.abs(Math.atan2(Math.sin(st.heading - g.rig.yaw), Math.cos(st.heading - g.rig.yaw))) * 180 / Math.PI; }; return 0; })()`);
  let fold = 0;
  for (let t = 0; t < 60 && fold < 80; t++) { await sleep(1000); fold = await ev('window.__fold || 0'); }
  await ev(`window.__ap = null; dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w', bubbles: true })); dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyS', key: 's', bubbles: true })); 0`);
  await sleep(1500);
  console.log('fold', fold.toFixed(1), 'deg');
  await shot('fold-chase');
  await ev(`window.__cam = cam => { const p = __dbg.trailer.position; cam.position.set(p.x + 9, p.y + 16, p.z + 9); cam.up.set(0, 1, 0); cam.lookAt(p.x, p.y, p.z); }; 0`);
  await sleep(200); await shot('fold-above'); await ev('window.__cam = null; 0');
};
