// FUEL=0.2 node probe.mjs <out> bay.mjs (PAGE=<staged drive.html>): home's menu in a basement bay and the HUD's tank gauge.
// With the engine running (nothing refuels yet): the gauge on the drive (hidden), in the garage, down the ramp (its top,
// behind the garage, and halfway), on a deck, in a bay - and off it in the yard by the house. In the car's own bay with
// the engine on (no menu, the pump's hint) and off (home's menu: the services, the car list; the pump draws on the
// house's tank as much as goes into the car, once); home's garage floor as before (menu without the car list, refuel);
// a swap from the bay's list lands in the new car's bay
export default async ({ ev, shot, sleep }) => {
  const tp = (x, y, z, h) => ev(`(__dbg.teleport({ x: ${x}, y: ${y}, z: ${z}, heading: ${h} }), 0)`);
  const k = (code, type) => `document.querySelector('iframe').contentWindow.dispatchEvent(new KeyboardEvent('${type}', { code: '${code}', key: '${code.replace('Key', '').toLowerCase()}', bubbles: true }))`;
  const tap = async c => { await ev(k(c, 'keydown')); await sleep(90); await ev(k(c, 'keyup')); };
  const info = () => ev(`JSON.stringify({ st: [+__dbg.state.x.toFixed(1), +__dbg.state.y.toFixed(2), +__dbg.state.z.toFixed(1)], ign: __dbg.carPage.ignition,
    gauge: !document.getElementById('hud-tank').hidden, menu: !document.getElementById('home').hidden, list: !document.getElementById('home-swap').hidden,
    services: [...document.querySelectorAll('#home [data-tab]')].length, cars: document.querySelectorAll('#home-cars button').length, popup: !document.getElementById('garage').hidden,
    pump: document.getElementById('pump').hidden ? '' : document.getElementById('pump').textContent, fuel: document.querySelector('iframe').contentWindow.document.getElementById('fuel-pct')?.textContent,
    tank: +(__dbg.level('home', __dbg.carFuel()) ?? 0).toFixed(2), bay: __dbg.inUgBay() ?? null, atHome: __dbg.atHome() })`);
  const { UG, HOME } = JSON.parse(await ev(`JSON.stringify({ UG: __dbg.UG, HOME: __dbg.HOME })`));
  const lane = (UG.x0 + UG.x1) / 2, aisle = UG.x1 + 4.6;
  const own = JSON.parse(await ev(`JSON.stringify(__dbg.UG_BAYS[Object.values(__dbg.CARS).indexOf(__dbg.CAR)])`));
  await tap('KeyI'); await sleep(700); await ev(k('KeyS', 'keydown')); await sleep(100); await tap('KeyI'); await sleep(400); await ev(k('KeyS', 'keyup')); await sleep(2500);
  // the gauge: where it shows and where not
  for (const [name, x, y, z, h, pic] of [['drive', lane, 0, -1262, Math.PI], ['garage', HOME.x, 0, HOME.z, Math.PI], ['ramp top', lane, 0, HOME.z - 4.6, Math.PI],
    ['ramp halfway', lane, -1.6, HOME.z - 14, Math.PI, 'gauge-ramp'], ['deck 2', aisle, -2 * UG.h, UG.z0 + 12, 0, 'gauge-deck'], ['yard', 2712, 0, -1295, 0]]) {
    await tp(x, y, z, h); await sleep(2500);
    console.log('gauge at', name.padEnd(12), await info());
    if (pic) await shot(pic);
  }
  // in its own bay: the engine on - no menu (the pump's hint); off - the menu with the list, and the pump on the house's tank
  await tp(own.x - 0.3, own.y, own.z, own.out); await sleep(2500);
  console.log('bay, engine on ', await info());
  await tap('KeyI'); await sleep(1000);
  const a = JSON.parse(await info());
  console.log('bay, engine off', JSON.stringify(a)); await shot('bay-menu');
  await ev(`(document.getElementById('home').scrollTop = 1e4, 0)`); await sleep(300); await shot('bay-menu-cars'); await ev(`(document.getElementById('home').scrollTop = 0, 0)`); // (it scrolls: taller than the window)
  await sleep(3000);
  const b = JSON.parse(await info());
  console.log('bay, refuelled ', JSON.stringify(b));
  const gained = parseFloat(b.fuel) - parseFloat(a.fuel), drawn = a.tank - b.tank;
  console.log(`bay refuel: car +${gained.toFixed(1)} L, house tank -${drawn.toFixed(1)} L`, Math.abs(gained - drawn) <= 1.01 && gained > 0 ? 'OK (once)' : 'MISMATCH');
  // home's garage floor, as before: the menu without the list, the refuel
  await tp(HOME.x, 0, HOME.z, Math.PI); await sleep(2500);
  const c = JSON.parse(await info()); await sleep(3000); const d = JSON.parse(await info());
  console.log('garage floor   ', JSON.stringify(c));
  console.log(`garage refuel: car +${(parseFloat(d.fuel) - parseFloat(c.fuel)).toFixed(1)} L, house tank -${(c.tank - d.tank).toFixed(1)} L`); await shot('garage-menu');
  // a swap from the bay's list: the page restarts in the GT3 RS, in its own bay, the menu closed there
  await tp(own.x - 0.3, own.y, own.z, own.out); await sleep(2000);
  console.log('bay again      ', await info());
  await ev(`(document.querySelector('#home-cars button[data-car="porsche-911-gt3-rs"]').click(), 0)`);
  for (let i = 0; i < 80; i++) { await sleep(500); if (await ev(`!!window.__dbg && location.search.includes('basement')`) === true) break; }
  await sleep(6000);
  await ev(`(() => { const w = document.querySelector('iframe')?.contentWindow; if (w?.CarAPI) for (const k of ['save', 'saveName', 'saveEngineMix']) w.CarAPI[k] = () => Promise.resolve({}); return 0; })()`);
  console.log('after swap     ', await ev(`JSON.stringify({ url: location.search, car: __dbg.CAR.page, st: [__dbg.state.x, __dbg.state.y, __dbg.state.z].map(v => +v.toFixed(2)), bay: __dbg.UG_BAYS[Object.values(__dbg.CARS).indexOf(__dbg.CAR)],
    inBay: __dbg.inUgBay() ?? null, menu: !document.getElementById('home').hidden, popup: !document.getElementById('garage').hidden, gauge: !document.getElementById('hud-tank').hidden })`));
  await shot('after-swap');
};
