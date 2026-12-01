// CAR=s400d node ../ugpark/probe.mjs <out> drive.mjs (PAGE=<staged drive.html>; DBG must include state,pad,teleport,NA,NU,TD,
// naAt,TANKER_DEPOT,K1,k1At,camera) - drives the longest car round the Ring road's U-turn (up the northbound lane, round
// the U-turn road's line, back down the southbound lane) and through the fuel depot (off the valley road's eastbound
// lane, through the left loading bay, back on), steering for the path like tools/ugpark/drive.mjs; prints the wall hits
// (st.hit frames, how hard by path index - none wanted) and how far off the path it strayed; shots on the way
const run = async ({ ev, shot, sleep }, name, pathJs, start, kmh, shots) => {
  const key = (code, type) => `dispatchEvent(new KeyboardEvent('${type}', { code: '${code}', key: '${code.replace('Key', '').toLowerCase()}', bubbles: true }))`;
  const tap = async c => { await ev(key(c, 'keydown')); await sleep(90); await ev(key(c, 'keyup')); };
  const n = await ev(`(window.__P = ${pathJs}, __P.length)`);
  await ev(`(() => { const P = __P, [x, z] = P[0], h = Math.atan2(P[3][0] - x, P[3][1] - z); __dbg.teleport({ x, y: __dbg.surfaceAt(x, z), z, heading: h }); return 0; })()`);
  await sleep(800);
  for (const c of ['KeyW', 'KeyS']) await ev(key(c, 'keyup')); // (the last run ended on the brake)
  if (await ev(`__dbg.carPage.ignition`)) await tap('KeyK');
  else { await tap('KeyI'); await sleep(700); await ev(key('KeyS', 'keydown')); await sleep(100); await tap('KeyI'); await sleep(400); await ev(key('KeyS', 'keyup')); await sleep(2500); await tap('KeyK'); await sleep(500); } // (K: Drive)
  await ev(`(() => { const P = __P, st = __dbg.state, held = new Set(), k = (c, t) => dispatchEvent(new KeyboardEvent(t, { code: c, key: c[3].toLowerCase(), bubbles: true }));
    const hold = (c, on) => { if (on !== held.has(c)) { k(c, on ? 'keydown' : 'keyup'); on ? held.add(c) : held.delete(c); } };
    let i = 0, t = 0; window.__log = []; window.__hits = 0; window.__ha = {}; window.__off = 0; window.__done = 0;
    window.__ap = () => {
      for (let j = i; j < Math.min(i + 8, P.length); j++) if (Math.hypot(P[j][0] - st.x, P[j][1] - st.z) < Math.hypot(P[i][0] - st.x, P[i][1] - st.z)) i = j;
      window.__off = Math.max(__off, Math.hypot(P[i][0] - st.x, P[i][1] - st.z));
      const [tx, tz] = P[Math.min(i + 3, P.length - 1)]; let err = Math.atan2(tx - st.x, tz - st.z) - st.heading; err = Math.atan2(Math.sin(err), Math.cos(err));
      __dbg.pad.s = Math.max(-1, Math.min(1, err * 2.5)); __dbg.pad.at = performance.now();
      const v = st.speed * 3.6, want = Math.abs(err) > 0.35 ? ${kmh[1]} : ${kmh[0]}; hold('KeyW', v < want - 1); hold('KeyS', v > want + 3);
      if (st.hit) { __hits++; __ha[i] = Math.max(__ha[i] || 0, +st.hit.toFixed(2)); }
      if ((t += 1) % 20 === 0) __log.push([i, +st.x.toFixed(1), +st.y.toFixed(2), +st.z.toFixed(1), Math.round(v)]);
      if (i >= P.length - 2) { hold('KeyW', false); hold('KeyS', true); window.__ap = null; window.__done = 1; }
    }; return 0; })()`);
  const t0 = Date.now(), taken = new Set();
  while (Date.now() - t0 < 240000) {
    await sleep(1000);
    const s = JSON.parse(await ev(`JSON.stringify({ done: __done, i: __log.at(-1)?.[0] ?? 0 })`));
    for (const [at, nm] of shots) if (s.i >= at && !taken.has(nm)) { taken.add(nm); await shot(nm); }
    if (s.done) break;
  }
  await sleep(1500);
  console.log(name, await ev(`JSON.stringify({ car: __dbg.CAR.page, points: ${n}, done: __done, hits: __hits, hard: __ha, maxOffPath: +__off.toFixed(2), log: __log.filter((_, k) => k % 6 === 0) })`));
};
export default async ctx => {
  // the U-turn: the northbound lane from 120 m short of the pit lane, the U-turn road's line, the southbound lane back out
  await run(ctx, 'U-turn', `(() => { const g = __dbg, P = [];
    for (let a = 120; a > 58; a -= 2) { const [x, , z] = g.naAt(a, 2.25); P.push([x, z]); }
    for (let i = 0; i <= g.NU.N; i++) P.push([g.NU.P[i].x, g.NU.P[i].z]);
    for (let a = 60; a <= 130; a += 2) { const [x, , z] = g.naAt(a, -2.25); P.push([x, z]); }
    return P; })()`, 0, [14, 9], [[40, 'drive-uturn-in'], [52, 'drive-uturn-round']]);
  // the depot: the valley road's eastbound lane, the loop through the left bay (3.5 m left of its line, eased in and out), on
  await run(ctx, 'depot', `(() => { const g = __dbg, T = g.TD, P = [], o = i => 3.5 * Math.min(1, i / 10, (T.N - i) / 10);
    for (let x = 2150; x < 2268; x += 3) { const [px, , pz] = g.k1At(x, 2.25); P.push([px, pz]); }
    for (let i = 1; i < T.N; i++) P.push([T.P[i].x + T.L[i].x * o(i), T.P[i].z + T.L[i].z * o(i)]);
    for (let x = 2470; x < 2600; x += 3) { const [px, , pz] = g.k1At(x, 2.25); P.push([px, pz]); }
    return P; })()`, 0, [20, 12], [[60, 'drive-depot-in'], [95, 'drive-depot-bay'], [140, 'drive-depot-out']]);
};
