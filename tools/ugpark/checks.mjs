// node probe.mjs <out> checks.mjs - functional pass: views underground, parked cars loading, a bay's menu, the home menu and tank
export default async ({ ev, shot, sleep }) => {
  const clean = () => ev(`(document.head.insertAdjacentHTML('beforeend', '<style id=clean>#hud,#tele,#map,#map-legend,#credit,#set-btn,#laptime{visibility:hidden!important}</style>'), 0)`);
  const dirty = () => ev(`(document.getElementById('clean')?.remove(), 0)`);
  const tp = (x, y, z, h) => ev(`(__dbg.teleport({ x: ${x}, y: ${y}, z: ${z}, heading: ${h} }), 0)`);
  const info = () => ev(`JSON.stringify({ st: [__dbg.state.x.toFixed(2), __dbg.state.y.toFixed(2), __dbg.state.z.toFixed(2), __dbg.state.heading.toFixed(2)], cam: __dbg.camera.position.toArray().map(v => +v.toFixed(2)), ign: __dbg.carPage.ignition,
    loaded: __dbg.ugCars.filter(p => p.g && p.g.children.length > 1).map(p => p.C.page), groups: __dbg.ugCars.filter(p => p.g).length, visible: __dbg.ugCars.filter(p => p.g?.visible).length,
    garage: !document.getElementById('garage').hidden, home: !document.getElementById('home').hidden, pump: document.getElementById('pump').hidden ? '' : document.getElementById('pump').textContent,
    fuel: document.querySelector('iframe').contentWindow.document.getElementById('fuel-pct')?.textContent, bay: __dbg.inUgBay(), atHome: __dbg.atHome() })`);
  const { UG, UG_BAYS } = JSON.parse(await ev(`JSON.stringify({ UG: __dbg.UG, UG_BAYS: __dbg.UG_BAYS })`));
  const aisle = UG.x1 + 4.6;
  await clean();
  // R0 halfway down, chase and in-car
  await tp(2700, -1.6, -1297, Math.PI); await sleep(2500); console.log('ramp0', await info()); await shot('s2-ramp0-chase');
  await ev(`(__dbg.setView(true), 0)`); await sleep(800); await shot('s2-ramp0-incar'); await ev(`(__dbg.setView(false), 0)`);
  // the top level: spare bays
  await tp(aisle, -UG.h, UG.z0 + 6, 0); await sleep(4000); console.log('level1', await info()); await shot('s2-level1-chase');
  // the bottom level: parked cars
  await tp(aisle, -4 * UG.h, UG.z0 + 6, 0); for (let i = 0; i < 40; i++) { await sleep(1000); const r = JSON.parse(await info()); if (r.loaded.length >= 6 && i > 8) break; }
  console.log('bottom', await info()); await shot('s2-bottom-chase');
  await ev(`(__cam = c => { c.position.set(${aisle - 1.5}, ${-4 * UG.h + 2.2}, ${UG.z0 + 8}); c.lookAt(${UG.x2 - 3}, ${-4 * UG.h + 0.6}, ${UG.z0 + 18}); }, 0)`); await sleep(600); await shot('s2-bottom-bays'); await ev(`(__cam = null, 0)`);
  await ev(`(__dbg.setView(true), 0)`); await sleep(800); await shot('s2-bottom-incar'); await ev(`(__dbg.setView(false), 0)`);
  // level 2's spare bay (bay 17): in it, engine off -> home's menu with the car list; engine on -> none; in the aisle -> none
  const b = UG_BAYS[17]; console.log('bay17', JSON.stringify(b));
  await tp(b.x - 0.3, b.y, b.z, b.out); for (let i = 0; i < 20; i++) { await sleep(1000); const r = JSON.parse(await info()); if (r.loaded.length >= 10) break; }
  console.log('in bay17, engine', await info()); await shot('s2-bay-popup');
  const k = (code, type) => `document.querySelector('iframe').contentWindow.dispatchEvent(new KeyboardEvent('${type}', { code: '${code}', key: '${code.replace('Key', '').toLowerCase()}', bubbles: true }))`;
  const tap = async c => { await ev(k(c, 'keydown')); await sleep(90); await ev(k(c, 'keyup')); };
  await tap('KeyI'); await sleep(700); await ev(k('KeyS', 'keydown')); await sleep(100); await tap('KeyI'); await sleep(400); await ev(k('KeyS', 'keyup')); await sleep(2500);
  console.log('in bay17, engine on?', await info());
  await tap('KeyI'); await sleep(1500); console.log('in bay17, engine off again', await info());
  await tp(aisle, b.y, b.z, 0); await sleep(1000); console.log('aisle, engine off', await info());
  // home's garage: the service menu; the tank down to 3 L, the pump stops at 0
  await tp(2700, 0, -1283, Math.PI); await sleep(2500); console.log('home garage', await info()); await shot('s2-home-menu');
  await ev(`(__dbg.tankUse('home', __dbg.carFuel(), (__dbg.level('home', __dbg.carFuel()) ?? 0) - 3), 0)`); // (a test drive: drawn on the page's own copy of the tank, nothing saved)
  for (let i = 0; i < 12; i++) { await sleep(1000); console.log('refuel', i, await info()); }
  console.log('tank', await ev(`(__dbg.level('home', __dbg.carFuel()) ?? 0)`)); await dirty(); await shot('s2-home-empty');
  // driving through without stopping: nothing pops (W held from the drive, south into the ramp)
};
