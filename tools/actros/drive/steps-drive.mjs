// probe.mjs steps (after tools/pitfuel/drive.mjs): an autopilot drives the rig round the Ring road's U-turn (up the
// northbound lane, the tractor's middle on the U-turn road's own line, down the southbound lane) and through the fuel depot (off the valley road's eastbound lane, through the left loading bay, back
// on), steering the pad for the path; prints wall hits, how far off the path, the most the rig folded and how many frames
// any trailer outline point left the paving; chase shots on the way and an overhead one at the deepest fold
const run = async ({ ev, shot, sleep }, name, pathJs, kmh, shots) => {
  const key = (code, type) => `dispatchEvent(new KeyboardEvent('${type}', { code: '${code}', key: '${code.replace('Key', '').toLowerCase()}', bubbles: true }))`;
  const tap = async c => { await ev(key(c, 'keydown')); await sleep(90); await ev(key(c, 'keyup')); };
  const n = await ev(`(window.__P = ${pathJs}, __P.length)`);
  await ev(`(() => { const P = __P, [x, z] = P[0], h = Math.atan2(P[3][0] - x, P[3][1] - z); __dbg.teleport({ x, y: __dbg.surfaceAt(x, z), z, heading: h }); return 0; })()`);
  await sleep(800);
  for (const c of ['KeyW', 'KeyS']) await ev(key(c, 'keyup'));
  if (await ev(`__dbg.carPage.ignition`)) await tap('KeyK');
  else { await tap('KeyI'); await sleep(700); await ev(key('KeyS', 'keydown')); await sleep(100); await tap('KeyI'); await sleep(400); await ev(key('KeyS', 'keyup')); await sleep(2500); await tap('KeyK'); await sleep(500); }
  await ev(`(() => { const P = __P, st = __dbg.state, held = new Set(), k = (c, t) => dispatchEvent(new KeyboardEvent(t, { code: c, key: c[3].toLowerCase(), bubbles: true }));
    const hold = (c, on) => { if (on !== held.has(c)) { k(c, on ? 'keydown' : 'keyup'); on ? held.add(c) : held.delete(c); } };
    let i = 0, t = 0; window.__log = []; window.__hits = 0; window.__ha = {}; window.__off = 0; window.__done = 0; window.__fold = 0; window.__foldAt = null; window.__offRoad = 0;
    window.__ap = () => {
      const rig = __dbg.rig, g = __dbg;
      for (let j = i; j < Math.min(i + 8, P.length); j++) if (Math.hypot(P[j][0] - st.x, P[j][1] - st.z) < Math.hypot(P[i][0] - st.x, P[i][1] - st.z)) i = j;
      window.__off = Math.max(__off, Math.hypot(P[i][0] - st.x, P[i][1] - st.z));
      // pure pursuit from the rear axle: the point Ld along the path (Ld grows with speed), steered for by the bicycle model
      const wb = g.CAR.wheelbase, rx = st.x - Math.sin(st.heading) * wb / 2, rz = st.z - Math.cos(st.heading) * wb / 2, Ld = Math.max(4.5, Math.abs(st.speed) * 1.1);
      let j = i, run = 0; while (j < P.length - 1 && run < Ld) { run += Math.hypot(P[j + 1][0] - P[j][0], P[j + 1][1] - P[j][1]); j++; }
      const [tx, tz] = P[j]; let err = Math.atan2(tx - rx, tz - rz) - st.heading; err = Math.atan2(Math.sin(err), Math.cos(err));
      const d = Math.hypot(tx - rx, tz - rz), delta = Math.atan(2 * wb * Math.sin(err) / Math.max(1, d));
      g.pad.s = Math.max(-1, Math.min(1, delta / g.MAX_STEER)); g.pad.at = performance.now();
      const v = st.speed * 3.6, want = Math.abs(err) > 0.35 ? ${kmh[1]} : ${kmh[0]}; hold('KeyW', v < want - 1); hold('KeyS', v > want + 3);
      if (st.hit) { __hits++; __ha[i] = Math.max(__ha[i] || 0, +st.hit.toFixed(2)); }
      const fold = Math.abs(Math.atan2(Math.sin(st.heading - rig.yaw), Math.cos(st.heading - rig.yaw))) * 180 / Math.PI;
      if (fold > __fold) { window.__fold = fold; window.__foldAt = { x: st.x, z: st.z, y: st.y, i }; }
      const [kx, kz] = [g.trailer.position.x, g.trailer.position.z], c = Math.cos(rig.yaw), s = Math.sin(rig.yaw);
      for (const u of [1.45, -4.6, -10.7]) for (const w of [-1.25, 1.25]) if (!g.onRoad(kx + s * u + c * w, kz + c * u - s * w, st.y).on) { window.__offRoad++; break; }
      if ((t += 1) % 20 === 0) __log.push([i, +st.x.toFixed(1), +st.y.toFixed(2), +st.z.toFixed(1), Math.round(v), Math.round(fold)]);
      if (i >= P.length - 2) { hold('KeyW', false); hold('KeyS', true); window.__ap = null; window.__done = 1; }
    }; return 0; })()`);
  const t0 = Date.now(), taken = new Set();
  let overhead = false;
  while (Date.now() - t0 < 240000) {
    await sleep(500);
    const s = JSON.parse(await ev(`JSON.stringify({ done: __done, i: __log.at(-1)?.[0] ?? 0, fold: __fold })`));
    for (const [at, nm] of shots) if (s.i >= at && !taken.has(nm)) { taken.add(nm); await shot(nm); }
    if (!overhead && s.fold > 60 && process.env.OVERHEAD !== '0') { // the fold, from above (the probe's own camera for one shot)
      overhead = true;
      await ev(`window.__cam = cam => { const t = __dbg.trailer.position; cam.position.set(t.x - 2, t.y + 26, t.z - 2); cam.up.set(0, 0, 1); cam.lookAt(t.x, t.y, t.z); }`);
      await sleep(150); await shot(name + '-fold-above'); await ev(`window.__cam = null`);
    }
    if (s.done) break;
  }
  await sleep(1500);
  console.log(name, await ev(`JSON.stringify({ car: __dbg.CAR.page, points: ${n}, done: __done, hits: __hits, hard: __ha, maxOffPath: +__off.toFixed(2), maxFold: +__fold.toFixed(1), trailerOffRoadFrames: __offRoad, log: __log.filter((_, k) => k % 8 === 0) })`));
};
export default async ctx => {
  for (let i = 0; i < 40 && !(await ctx.ev('!!__dbg.rig')); i++) await ctx.sleep(500);
  if (process.env.ONLY !== 'depot') await run(ctx, 'U-turn', `(() => { const g = __dbg, P = []; // the U-turn road's own line (the self-check's)
    for (let a = 150; a > 57; a -= 2) { const [x, , z] = g.naAt(a, 2.25); P.push([x, z]); }
    for (let i = 0; i <= g.NU.N; i++) P.push([g.NU.P[i].x, g.NU.P[i].z]);
    for (let a = 58; a <= 140; a += 2) { const [x, , z] = g.naAt(a, -2.25); P.push([x, z]); }
    return P; })()`, [14, 8], [[40, 'uturn-in'], [56, 'uturn-round'], [70, 'uturn-out']]);
  if (process.env.ONLY !== 'uturn') await run(ctx, 'depot', `(() => { const g = __dbg, T = g.TD, P = [], o = i => 3.5 * Math.min(1, i / 10, (T.N - i) / 10);
    for (let x = 2120; x < 2268; x += 3) { const [px, , pz] = g.k1At(x, 2.25); P.push([px, pz]); }
    for (let i = 1; i < T.N; i++) P.push([T.P[i].x + T.L[i].x * o(i), T.P[i].z + T.L[i].z * o(i)]);
    for (let x = 2470; x < 2620; x += 3) { const [px, , pz] = g.k1At(x, 2.25); P.push([px, pz]); }
    return P; })()`, [22, 14], [[60, 'depot-in'], [95, 'depot-bay'], [140, 'depot-out']]);
};
