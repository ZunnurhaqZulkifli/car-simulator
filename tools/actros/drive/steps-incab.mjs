// probe.mjs steps: the truck from its cab (DBG must include dashAnchor, steeringWheel, EYE, PITCH) - C into the seat; shots
// ahead, down at the wheel straight and at full lock, looking left / right / back (the look-round swipe); the hub and the cluster's middle on screen (the
// cluster sits square over the hub's x); a chase shot first (the windows from outside); HOUR: night (lamps on, ahead
// only); UNCAPPED=1: the frame time standing at the depot, chase vs in-cab
export default async ({ ev, shot, sleep }) => {
  const key = (code, type) => `dispatchEvent(new KeyboardEvent('${type}', { code: '${code}', key: '${code.replace('Key', '').toLowerCase()}', bubbles: true }))`;
  const tap = async c => { await ev(key(c, 'keydown')); await sleep(90); await ev(key(c, 'keyup')); };
  const look = (dx, dy = 0) => ev(`dispatchEvent(new WheelEvent('wheel', { deltaX: ${dx}, deltaY: ${dy}, bubbles: true, cancelable: true })); 0`);
  const fps = async () => ev(`new Promise(r => { let n = 0; const t0 = performance.now(); (function f() { n++; if (performance.now() - t0 < 5000) requestAnimationFrame(f); else r(+(5000 / n).toFixed(2)); })(); })`);
  for (let i = 0; i < 40 && !(await ev('!!__dbg.rig')); i++) await sleep(500);
  await tap('KeyI'); await sleep(700); await tap('KeyI'); await sleep(2500);
  if (process.env.HOUR) { await tap('KeyL'); await sleep(500); }
  const chaseMs = process.env.UNCAPPED ? await fps() : null;
  await shot(`chase-${process.env.HOUR ? 'night' : 'day'}`);
  await tap('KeyC'); await sleep(1200);
  console.log('in cab', await ev('__dbg.inCar'));
  const cabMs = process.env.UNCAPPED ? await fps() : null;
  if (chaseMs) console.log('frame ms: chase', chaseMs, 'in-cab', cabMs);
  // where the hub and the cluster's middle land on screen (px of the canvas)
  console.log('on screen', await ev(`(() => { const g = __dbg, cam = g.camera, v = new g.THREE.Vector3(), w = innerWidth, h = innerHeight;
    const px = o => { o.getWorldPosition(v); v.project(cam); return [Math.round((v.x + 1) / 2 * w), Math.round((1 - v.y) / 2 * h)]; };
    return JSON.stringify({ hub: px(g.steeringWheel), cluster: px(g.dashAnchor), eyeY: +g.EYE.y.toFixed(3), viewport: [w, h] }); })()`));
  const tag = process.env.HOUR ? 'night' : 'day';
  await shot(`cab-ahead-${tag}`);
  if (process.env.HOUR) return;
  await look(0, 200); await sleep(1000); await shot('cab-down'); // (a truck's hub sits under the view: look down at it)
  await ev(key('KeyA', 'keydown')); await sleep(1500);
  console.log('at lock', await ev(`JSON.stringify({ steer: +__dbg.state.steer.toFixed(3), wheelDeg: Math.round(__dbg.steeringWheel.rotation.z * 180 / Math.PI), turning: __dbg.steeringWheel.children.length })`));
  await shot('cab-lock');
  await ev(key('KeyA', 'keyup')); await look(0, -(await ev('__dbg.PITCH') - 0.05) / 0.005); await sleep(1500); // (down hit the clamp at 0.05: back to rest)
  await look(314); await sleep(1200); await shot('cab-left');
  await look(-628); await sleep(1200); await shot('cab-right');
  await look(-314); await sleep(1200); await shot('cab-back');
  await look(628); await sleep(800);
};
