// UNCAPPED=1 TRIPS=3 node probe.mjs <out> trip.mjs (PAGE=<staged drive.html>): the lag driving into the basement past the
// parked cars and back out. The drive.mjs route (the drive, the garage, down every ramp to the bottom deck, round, back up
// and out onto the drive) TRIPS times in one page. Per trip: frame times (worst, p99, frames over 33 / 50 / 100 ms) and
// what the page asked of the GPU meanwhile - GLB fetches, programs linked, texture and buffer uploads - and the worst
// frames: where (path index, y) and what was in them (render ms, links, uploads); the long-animation-frame scripts too
export default async ({ ev, sleep }) => {
  const key = (code, type) => `dispatchEvent(new KeyboardEvent('${type}', { code: '${code}', key: '${code.replace('Key', '').toLowerCase()}', bubbles: true }))`;
  const tap = async c => { await ev(key(c, 'keydown')); await sleep(90); await ev(key(c, 'keyup')); };
  const { UG } = JSON.parse(await ev(`JSON.stringify({ UG: __dbg.UG })`));
  // the route, as drive.mjs's
  const path = [], aisle = UG.x1 + 4.6, lane = (UG.x0 + UG.x1) / 2, r = (aisle - lane) / 2, cx = (aisle + lane) / 2, zs = UG.z0 + 5.5, zn = UG.z1 - 5.5, west = UG.x1 + 1.6, rt = 3.2;
  const line = (x, z0, z1) => { for (let z = z0, s = Math.sign(z1 - z0); s * (z1 - z) > 0; z += s) path.push([x, z]); };
  const arc = (cz, dir, a0, a1, c = cx, rad = r) => { for (let i = 0; i <= 24; i++) { const a = a0 + (a1 - a0) * i / 24; path.push([c + rad * Math.cos(a), cz + dir * rad * Math.sin(a)]); } };
  const slant = (x0, z0, x1, z1) => { for (let i = 0; i < 8; i++) path.push([x0 + (x1 - x0) * i / 8, z0 + (z1 - z0) * i / 8]); };
  line(lane, -1262, zs);
  for (let k = 1; k < UG.levels; k++) { arc(zs, -1, Math.PI, 0); line(aisle, zs, zn); arc(zn, 1, 0, Math.PI); line(lane, zn, zs); }
  arc(zs, -1, Math.PI, 0); slant(aisle, zs, west, zs + 8); line(west, zs + 8, zn); arc(zn, 1, Math.PI, 0, west + rt, rt); slant(west + 2 * rt, zn, aisle, zn - 8); line(aisle, zn - 8, zs);
  for (let k = UG.levels - 1; k >= 1; k--) { arc(zs, -1, 0, Math.PI); line(lane, zs, zn); arc(zn, 1, Math.PI, 0); line(aisle, zn, zs); }
  arc(zs, -1, 0, Math.PI); line(lane, zs, -1262);
  // the counters: WebGL2 calls wrapped (the main page's context), the GLB fetches, render time a frame, long animation frames
  await ev(`(() => {
    const P = WebGL2RenderingContext.prototype, c = window.__gpu = { link: 0, syncMs: 0, tex: 0, texMs: 0, buf: 0, bufMB: 0, glb: 0, renderMs: 0 };
    const wrap = (name, f) => { const o = P[name]; P[name] = function (...a) { const t = performance.now(), r = o.apply(this, a); f(performance.now() - t, a); return r; }; };
    wrap('linkProgram', () => c.link++);
    for (const n of ['getProgramParameter', 'getProgramInfoLog', 'getShaderInfoLog']) wrap(n, ms => c.syncMs += ms);
    for (const n of ['texImage2D', 'texSubImage2D', 'texStorage2D', 'texImage3D', 'compressedTexImage2D']) wrap(n, ms => { c.tex++; c.texMs += ms; });
    wrap('bufferData', (ms, a) => { c.buf++; c.bufMB += (a[1]?.byteLength ?? 0) / 1e6; });
    const f = window.fetch; window.fetch = (u, o) => { if (/\\/models\\//.test(String(u?.url ?? u))) c.glb++; return f(u, o); };
    const R = __dbg.renderer, render = R.render.bind(R); R.render = (s, cam) => { const t = performance.now(); render(s, cam); c.renderMs += performance.now() - t; };
    window.__loaf = [];
    new PerformanceObserver(l => { for (const e of l.getEntries()) if (window.__trip && e.duration > 50) __loaf.push([Math.round(e.duration), Math.round(e.renderStart ? e.startTime + e.duration - e.renderStart : 0),
      e.scripts.filter(s => s.duration > 15).map(s => [Math.round(s.duration), s.invoker, s.sourceFunctionName, s.sourceCharPosition])]); }).observe({ type: 'long-animation-frame' });
    return 0; })()`);
  const start = { x: lane, y: 0, z: -1262, heading: Math.PI };
  await ev(`(__dbg.teleport(${JSON.stringify(start)}), 0)`);
  await tap('KeyI'); await sleep(700); await ev(key('KeyS', 'keydown')); await sleep(100); await tap('KeyI'); await sleep(400); await ev(key('KeyS', 'keyup')); await sleep(2500); await tap('KeyK'); await sleep(500);
  const trips = +(process.env.TRIPS || 3), all = [];
  for (let n = 1; n <= trips; n++) {
    await ev(key('KeyS', 'keyup'));
    await ev(`(__dbg.teleport(${JSON.stringify(start)}), 0)`); await sleep(2500);
    await ev(`(() => { const P = ${JSON.stringify(path)}, st = __dbg.state, held = new Set(), k = (c, t) => dispatchEvent(new KeyboardEvent(t, { code: c, key: c[3].toLowerCase(), bubbles: true }));
      const hold = (c, on) => { if (on !== held.has(c)) { k(c, on ? 'keydown' : 'keyup'); on ? held.add(c) : held.delete(c); } };
      const c = __gpu, snap = () => [c.renderMs, c.link, c.tex, c.texMs, c.buf, c.bufMB, c.glb, c.syncMs];
      let i = 0, last = performance.now(), was = snap();
      window.__frames = []; window.__long = []; window.__hits = 0; window.__done = 0; window.__loaf.length = 0; window.__trip = 1; window.__t0 = snap();
      window.__ap = () => {
        const now = performance.now(), dt = now - last, s = snap(), d = s.map((v, j) => +(v - was[j]).toFixed(1));
        last = now; was = s; __frames.push(dt);
        if (dt > 33) __long.push([+dt.toFixed(1), i, +st.y.toFixed(1), +st.z.toFixed(1), ...d]); // [ms, path i, y, z, render ms, links, tex, tex ms, bufs, buf MB, glb, sync ms]
        for (let j = i; j < Math.min(i + 6, P.length); j++) if (Math.hypot(P[j][0] - st.x, P[j][1] - st.z) < Math.hypot(P[i][0] - st.x, P[i][1] - st.z)) i = j;
        const [tx, tz] = P[Math.min(i + 3, P.length - 1)]; let err = Math.atan2(tx - st.x, tz - st.z) - st.heading; err = Math.atan2(Math.sin(err), Math.cos(err));
        __dbg.pad.s = Math.max(-1, Math.min(1, err * 2.5)); __dbg.pad.at = performance.now();
        const v = st.speed * 3.6, want = Math.abs(err) > 0.5 ? 7 : 12; hold('KeyW', v < want - 1); hold('KeyS', v > want + 3);
        if (st.hit) __hits++;
        if (i >= P.length - 2) { hold('KeyW', false); hold('KeyS', true); window.__ap = null; window.__done = 1; window.__trip = 0; window.__t1 = snap(); }
      }; return 0; })()`);
    const t0 = Date.now();
    while (Date.now() - t0 < 600000 && !(await ev('window.__done'))) await sleep(2000);
    await sleep(500);
    const res = JSON.parse(await ev(`(() => { const f = __frames.slice(1).sort((a, b) => a - b), q = p => +f[Math.floor(f.length * p)].toFixed(1), d = __t1.map((v, j) => +(v - __t0[j]).toFixed(1));
      return JSON.stringify({ trip: ${n}, s: +((__frames.reduce((a, b) => a + b, 0)) / 1000).toFixed(0), frames: f.length, avg: +(f.reduce((a, b) => a + b, 0) / f.length).toFixed(2), p99: q(0.99), max: +f.at(-1).toFixed(1),
        over33: f.filter(v => v > 33).length, over50: f.filter(v => v > 50).length, over100: f.filter(v => v > 100).length, hits: __hits,
        glb: d[6], links: d[1], tex: d[2], texMs: d[3], bufs: d[4], bufMB: d[5], syncMs: d[7],
        worst: __long.sort((a, b) => b[0] - a[0]).slice(0, 8), loaf: __loaf.sort((a, b) => b[0] - a[0]).slice(0, 6),
        groups: __dbg.ugCars.filter(p => p.g).length }); })()`));
    all.push(res);
    console.log(JSON.stringify(res));
  }
  const row = k => all.map(r => r[k]).join(' / ');
  console.log(`SUMMARY max ${row('max')} | p99 ${row('p99')} | >50 ${row('over50')} | >33 ${row('over33')} | >100 ${row('over100')} | glb ${row('glb')} | links ${row('links')} | tex ${row('tex')} | bufMB ${row('bufMB')} | hits ${row('hits')}`);
};
