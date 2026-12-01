// FUEL=0.5 node probe.mjs <out> drive.mjs (PAGE=<staged drive.html>, CAR=s400d for the longest): drive it: from the drive through the garage
// (nothing may pop) down every ramp to the bottom deck, round on it, and back up out onto the drive - hits by path index (none wanted);
// then home's menu in its bay and a swap
export default async (ctx) => { await drive(ctx); await after(ctx); };
const drive = async ({ ev, shot, sleep }) => {
  const key = (code, type) => `dispatchEvent(new KeyboardEvent('${type}', { code: '${code}', key: '${code.replace('Key', '').toLowerCase()}', bubbles: true }))`;
  const tap = async c => { await ev(key(c, 'keydown')); await sleep(90); await ev(key(c, 'keyup')); };
  const { UG } = JSON.parse(await ev(`JSON.stringify({ UG: __dbg.UG })`));
  // the path, for the car's middle: down the lane's centre, a U-turn onto each deck's aisle centre (x1 + 4.6, so the turn's
  // radius is 3.6 m - over the longest car's 3.3 at full lock) and back; its apex 0.95 + 0.8 m short of the end wall. On the
  // bottom deck a turnaround: up the aisle's west side, a U-turn tighter than any car's (it holds full lock and comes round on
  // its own 5.9 m), and back to the centre before the parked cars
  const path = [], marks = {}, aisle = UG.x1 + 4.6, lane = (UG.x0 + UG.x1) / 2, r = (aisle - lane) / 2, cx = (aisle + lane) / 2, zs = UG.z0 + 5.5, zn = UG.z1 - 5.5, west = UG.x1 + 1.6, rt = 3.2;
  const line = (x, z0, z1) => { for (let z = z0, s = Math.sign(z1 - z0); s * (z1 - z) > 0; z += s) path.push([x, z]); };
  const arc = (cz, dir, a0, a1, c = cx, rad = r) => { for (let i = 0; i <= 24; i++) { const a = a0 + (a1 - a0) * i / 24; path.push([c + rad * Math.cos(a), cz + dir * rad * Math.sin(a)]); } }; // (a: pi at the lane, 0 at the aisle)
  const slant = (x0, z0, x1, z1) => { for (let i = 0; i < 8; i++) path.push([x0 + (x1 - x0) * i / 8, z0 + (z1 - z0) * i / 8]); };
  line(lane, -1262, zs);
  for (let k = 1; k < UG.levels; k++) { arc(zs, -1, Math.PI, 0); line(aisle, zs, zn); if (k === 1) marks.uturn = path.length; arc(zn, 1, 0, Math.PI); line(lane, zn, zs); }
  arc(zs, -1, Math.PI, 0); slant(aisle, zs, west, zs + 8); line(west, zs + 8, zn); marks.bottom = path.length; arc(zn, 1, Math.PI, 0, west + rt, rt); slant(west + 2 * rt, zn, aisle, zn - 8); line(aisle, zn - 8, zs);
  for (let k = UG.levels - 1; k >= 1; k--) { arc(zs, -1, 0, Math.PI); line(lane, zs, zn); arc(zn, 1, Math.PI, 0); line(aisle, zn, zs); }
  arc(zs, -1, 0, Math.PI); line(lane, zs, -1262);
  await ev(`(__dbg.teleport({ x: ${lane}, y: 0, z: -1262, heading: Math.PI }), 0)`);
  await tap('KeyI'); await sleep(700); await ev(key('KeyS', 'keydown')); await sleep(100); await tap('KeyI'); await sleep(400); await ev(key('KeyS', 'keyup')); await sleep(2500); await tap('KeyK'); await sleep(500);
  await ev(`(() => { const P = ${JSON.stringify(path)}, st = __dbg.state, held = new Set(), k = (c, t) => dispatchEvent(new KeyboardEvent(t, { code: c, key: c[3].toLowerCase(), bubbles: true }));
    const hold = (c, on) => { if (on !== held.has(c)) { k(c, on ? 'keydown' : 'keyup'); on ? held.add(c) : held.delete(c); } };
    let i = 0, t = 0; window.__log = []; window.__pops = 0; window.__hits = 0;
    window.__ap = () => {
      for (let j = i; j < Math.min(i + 6, P.length); j++) if (Math.hypot(P[j][0] - st.x, P[j][1] - st.z) < Math.hypot(P[i][0] - st.x, P[i][1] - st.z)) i = j;
      const [tx, tz] = P[Math.min(i + 3, P.length - 1)]; let err = Math.atan2(tx - st.x, tz - st.z) - st.heading; err = Math.atan2(Math.sin(err), Math.cos(err));
      __dbg.pad.s = Math.max(-1, Math.min(1, err * 2.5)); __dbg.pad.at = performance.now();
      const v = st.speed * 3.6, want = Math.abs(err) > 0.5 ? 7 : 12; hold('KeyW', v < want - 1); hold('KeyS', v > want + 3);
      if (['garage', 'home', 'shop', 'pit'].some(id => !document.getElementById(id).hidden)) __pops++;
      if (st.hit) { __hits++; (window.__ha ||= {})[i] = Math.max(__ha[i] || 0, +st.hit.toFixed(2)); } // (how hard, m/s into it, by path index)
      if ((t += 1) % 15 === 0) __log.push([i, +st.x.toFixed(1), +st.y.toFixed(2), +st.z.toFixed(1), Math.round(v), __dbg.camera.position.y.toFixed(2)]);
      if (i >= P.length - 2) { hold('KeyW', false); hold('KeyS', true); window.__ap = null; window.__done = 1; }
    }; return 0; })()`);
  const t0 = Date.now(), shots = new Set();
  while (Date.now() - t0 < 600000) {
    await sleep(2000);
    const s = JSON.parse(await ev(`JSON.stringify({ done: window.__done, last: __log.at(-1), pops: __pops, hits: __hits, ha: window.__ha, n: ${path.length} })`));
    console.log(JSON.stringify(s));
    if (s.last && s.last[2] < -1 && !shots.has('ramp')) { shots.add('ramp'); await shot('s3-drive-ramp0'); }
    if (s.last && s.last[0] > marks.uturn + 8 && !shots.has('uturn')) { shots.add('uturn'); await shot('s3-drive-uturn'); }
    if (s.last && s.last[0] > marks.bottom - 20 && !shots.has('bottom')) { shots.add('bottom'); await shot('s3-drive-bottom'); }
    if (s.done) break;
  }
  await sleep(3000);
  console.log('end', await ev(`JSON.stringify({ st: [__dbg.state.x, __dbg.state.y, __dbg.state.z], pops: __pops, hits: __hits, ha: window.__ha, loaded: __dbg.ugCars.filter(p => p.g?.children.length > 1).map(p => p.C.page), shown: __dbg.ugCars.filter(p => p.g?.visible).map(p => p.C.page) })`));
  await shot('s3-drive-out');
  // stop and switch off in its own bay: home's menu, with the cars
  await ev(`(__dbg.teleport({ ...(() => { const b = __dbg.UG_BAYS[Object.values(__dbg.CARS).indexOf(__dbg.CAR)]; return { x: b.x - 0.4, y: b.y, z: b.z, heading: b.out }; })() }), 0)`); await sleep(1000);
  await tap('KeyI'); await sleep(2000);
  console.log('bay0 off', await ev(`JSON.stringify({ ign: __dbg.carPage.ignition, home: !document.getElementById('home').hidden, list: !document.getElementById('home-swap').hidden, cars: [...document.querySelectorAll('#home-cars button')].length })`));
  await shot('s3-bay-popup');
  // pick the GT3 RS: the page restarts in it, in its own bay
  await ev(`(document.querySelector('#home-cars button[data-car="porsche-911-gt3-rs"]').click(), 0)`);
};
export const after = async ({ ev, sleep, ...rest }) => {
  for (let i = 0; i < 80; i++) { await sleep(500); if (await ev(`!!window.__dbg && location.search.includes('basement')`) === true) break; }
  await sleep(6000);
  await ev(`(() => { const w = document.querySelector('iframe')?.contentWindow; if (w?.CarAPI) for (const k of ['save', 'saveName', 'saveEngineMix']) w.CarAPI[k] = () => Promise.resolve({}); return 0; })()`);
  await spawned({ ev, sleep, ...rest });
};

// after the swap (?at=basement): in its own bay, nose out, home's menu closed; then refuel at home down to an empty tank
const spawned = async ({ ev, shot, sleep }) => {
  console.log('spawn', await ev(`JSON.stringify({ url: location.search, car: __dbg.CAR.page, st: [__dbg.state.x, __dbg.state.y, __dbg.state.z, __dbg.state.heading], bay: __dbg.UG_BAYS[Object.values(__dbg.CARS).indexOf(__dbg.CAR)], garage: !document.getElementById('garage').hidden, ign: __dbg.carPage.ignition })`));
  await sleep(8000); await shot('s3b-spawn-chase');
  console.log('parked', await ev(`JSON.stringify({ loaded: __dbg.ugCars.filter(p => p.g?.children.length > 1).map(p => p.C.page), shown: __dbg.ugCars.filter(p => p.g?.visible).map(p => p.C.page) })`));
  await ev(`(__dbg.teleport({ x: 2700, y: 0, z: -1283, heading: Math.PI }), 0)`); await sleep(1500);
  console.log('kept up in the garage', await ev(`JSON.stringify({ groups: __dbg.ugCars.filter(p => p.g).length, shown: __dbg.ugCars.filter(p => p.g?.visible).length })`)); // (let go 300 m off)
  await ev(`(__dbg.tankUse('home', __dbg.carFuel(), (__dbg.level('home', __dbg.carFuel()) ?? 0) - 4), 0)`); // (a test drive: drawn on the page's own copy of the tank, nothing saved)
  for (let i = 0; i < 10; i++) { await sleep(700); console.log('refuel', await ev(`JSON.stringify({ pump: document.getElementById('pump').textContent, fuel: document.querySelector('iframe').contentWindow.document.getElementById('fuel-pct').textContent, tank: (__dbg.level('home', __dbg.carFuel()) ?? 0), home: !document.getElementById('home').hidden })`)); }
  await shot('s3b-home-empty');
};
