// node probe.mjs <out> perf.mjs - frame cost (run with UNCAPPED=1): uncapped ms/frame, draws and triangles a frame - at home, on the bottom deck with
// the parked cars, the same with them hidden, in-car there; and the worst frame while a level's cars load
export default async ({ ev, sleep }) => {
  const measure = async (name, ms = 5000) => console.log(name.padEnd(28), await ev(`new Promise(res => { const d = [], c0 = __draws.calls, t0 = __draws.tris; let last = performance.now(), n = 0;
    const f = now => { d.push(now - last); last = now; n++; if (d.length && now - d0 < ${ms}) requestAnimationFrame(f); else { d.shift(); d.sort((a, b) => a - b); const avg = d.reduce((a, b) => a + b, 0) / d.length;
      res(JSON.stringify({ ms: +avg.toFixed(2), p95: +d[Math.floor(d.length * 0.95)].toFixed(1), max: +d.at(-1).toFixed(1), draws: Math.round((__draws.calls - c0) / n), ktris: Math.round((__draws.tris - t0) / n / 1000) })); } };
    const d0 = performance.now(); requestAnimationFrame(f); })`));
  const tp = (x, y, z, h) => ev(`(__dbg.teleport({ x: ${x}, y: ${y}, z: ${z}, heading: ${h} }), 0)`);
  const { UG } = JSON.parse(await ev(`JSON.stringify({ UG: __dbg.UG })`));
  const aisle = UG.x1 + 4.6;
  await tp(2700, 0, -1269, 0); await sleep(3000); await measure('home, chase');
  await tp(aisle, -4 * UG.h, UG.z0 + 6, 0);
  for (let i = 0; i < 60; i++) { await sleep(1000); if (await ev(`__dbg.ugCars.filter(p => p.g && p.g.children.length > 1).length`) >= 10) break; }
  await sleep(3000);
  console.log('tris of each parked car', await ev(`JSON.stringify(Object.fromEntries(__dbg.ugCars.filter(p => p.g?.children.length > 1).map(p => { let t = 0; p.g.traverse(o => o.isMesh && (t += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3)); return [p.C.page, Math.round(t / 1000) + 'k']; })))`));
  await measure('bottom deck, chase, 5 parked');
  await ev(`(__cam = () => __dbg.ugCars.forEach(p => p.g && (p.g.visible = false)), 0)`); await measure('bottom deck, chase, none'); await ev(`(__cam = null, 0)`);
  await ev(`(__dbg.setView(true), 0)`); await sleep(500); await measure('bottom deck, in-car'); await ev(`(__dbg.setView(false), 0)`);
  await tp(aisle, -4 * UG.h, UG.z0 + 24, 0); await sleep(1500); await measure('bottom deck, past the cars');
  // a level's cars loading: leave (300 m off home all are let go - up in the garage they're kept), then back to the
  // bottom deck - the worst frames while they come in
  await tp(3550, 0, -1231, 0); await sleep(2500);
  console.log('after leaving, groups', await ev(`__dbg.ugCars.filter(p => p.g).length`));
  await tp(aisle, -4 * UG.h, UG.z0 + 6, 0); await measure('bottom deck, cars loading', 15000);
};
