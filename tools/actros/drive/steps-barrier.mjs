// probe.mjs steps: the rig at home - into the garage nose-first and on towards the way down: it should stop at the bar
// across the basement's ramp at the garage's back wall (a rig never goes down); prints where it stopped and the hits
export default async ({ ev, shot, sleep }) => {
  const key = (code, type) => `dispatchEvent(new KeyboardEvent('${type}', { code: '${code}', key: '${code.replace('Key', '').toLowerCase()}', bubbles: true }))`;
  const tap = async c => { await ev(key(c, 'keydown')); await sleep(90); await ev(key(c, 'keyup')); };
  for (let i = 0; i < 40 && !(await ev('!!__dbg.rig')); i++) await sleep(500);
  await tap('KeyI'); await sleep(700); await tap('KeyI'); await sleep(3000);
  // on the drive outside home's garage, facing in (south: the garage, then its back wall and the way down)
  const at = await ev(`(() => { const H = __dbg.HOME; __dbg.teleport({ x: H.x, y: __dbg.surfaceAt(H.x, H.z + 22), z: H.z + 22, heading: Math.PI }); return JSON.stringify({ H: [H.x, H.z], back: __dbg.UG.z1 - 6 }); })()`);
  await sleep(1500);
  await ev(`(() => { const st = __dbg.state, g = __dbg; let held = false; window.__hits = 0; window.__ap = () => { g.pad.s = 0; g.pad.at = performance.now(); if (st.hit) __hits++;
    const w = st.speed * 3.6 < 6; if (w !== held) { dispatchEvent(new KeyboardEvent(w ? 'keydown' : 'keyup', { code: 'KeyW', key: 'w', bubbles: true })); held = w; } }; return 0; })()`);
  await sleep(25000);
  await ev(`window.__ap = null; dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w', bubbles: true })); 0`);
  console.log('barrier', at, await ev(`JSON.stringify({ x: +__dbg.state.x.toFixed(2), y: +__dbg.state.y.toFixed(2), z: +__dbg.state.z.toFixed(2), front: +(__dbg.state.z - __dbg.rig.front).toFixed(2), hits: __hits })`));
  await shot('barrier');
};
