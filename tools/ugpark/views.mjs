// node probe.mjs <out> views.mjs - views: the ramp mouth and cover from outside, the lane's bottom from the bottom deck, the ramp's top (what's what)
export default async (ctx) => { await outside(ctx); await ev0(ctx); await inside(ctx); };
const ev0 = ({ ev }) => ev(`(__cam = null, document.getElementById('clean')?.remove(), 0)`);
const outside = async ({ ev, shot, sleep }) => {
  await ev(`(document.head.insertAdjacentHTML('beforeend', '<style id=clean>#hud>*:not(.menu),#hud{background:none!important;color:transparent!important}#hud kbd,#hud b,#hud a{visibility:hidden}#tele,#map,#map-legend,#credit,#set-btn,#laptime,#carpage{visibility:hidden!important}</style>'), 0)`);
  const cam = async (name, p, t) => { await ev(`(__cam = c => { c.position.set(${p}); c.lookAt(${t}); }, 0)`); await sleep(700); await shot(name); };
  const tp = (x, y, z, h) => ev(`(__dbg.teleport({ x: ${x}, y: ${y}, z: ${z}, heading: ${h} }), 0)`);
  const { UG } = JSON.parse(await ev(`JSON.stringify({ UG: __dbg.UG })`));
  await tp(2730, 0, -1240, 0); await sleep(1500);
  await cam('s5-cover-east', '2716, 2.2, -1302', '2700, 0, -1296');
  await cam('s5-cover-sw', '2688, 7, -1322', '2700, 0, -1295');
  await cam('s5-door', '2700, 1.7, -1266', '2700, -0.5, -1295');
  await cam('s5-mouth-in', '2700, 2.2, -1285.5', '2700, -1.5, -1300');
  await ev(`(__dbg.scene.children.find(o => o.userData.kind).visible = false, __dbg.scene.children.find(o => o.geometry?.parameters?.width === 130000).visible = false, 0)`);
  await cam('s5-mouth-in-noland', '2700, 2.2, -1285.5', '2700, -1.5, -1300');
  await ev(`(__dbg.scene.children.find(o => o.userData.kind).visible = true, __dbg.scene.children.find(o => o.geometry?.parameters?.width === 130000).visible = true, 0)`);
  await cam('s5-wall-close', '2701.5, 1.5, -1289', '2697.4, 0, -1293');
  // the bottom deck's south end, looking north up the lane (the void under the last ramp walled off)
  await tp(UG.x1 + 4.6, -4 * UG.h, UG.z0 + 6, 0); await sleep(2000);
  await cam('s5-bottom-lane', `${UG.x1 + 5}, ${-4 * UG.h + 2}, ${UG.z0 + 2}`, `${UG.x0 + 1}, ${-4 * UG.h + 0.5}, ${UG.z0 + 20}`);
  await ev(`(__cam = null, 0)`); await sleep(1500); await shot('s5-bottom-chase');
};

// re-check: the ramp from the chase camera (z-fighting gone), the bottom deck lit, a night view, and no errors
const inside = async ({ ev, shot, sleep }) => {
  await ev(`(document.head.insertAdjacentHTML('beforeend', '<style id=clean>#hud>*:not(.menu),#hud{background:none!important;color:transparent!important}#hud kbd,#hud b,#hud a{visibility:hidden}#tele,#map,#map-legend,#credit,#set-btn,#laptime{visibility:hidden!important}</style>'), 0)`);
  const tp = (x, y, z, h) => ev(`(__dbg.teleport({ x: ${x}, y: ${y}, z: ${z}, heading: ${h} }), 0)`);
  const { UG } = JSON.parse(await ev(`JSON.stringify({ UG: __dbg.UG })`));
  await tp(2700, -1.2, -1297, Math.PI); await sleep(3000); await shot('s6-ramp0-chase');
  await ev(`(__dbg.setView(true), 0)`); await sleep(800); await shot('s6-ramp0-incar'); await ev(`(__dbg.setView(false), 0)`);
  await tp(UG.x1 + 4.6, -4 * UG.h, UG.z0 + 6, 0); for (let i = 0; i < 30; i++) { await sleep(1000); if (await ev(`__dbg.ugCars.filter(p => p.g?.visible && p.g.children.length > 1).length`) >= 5) break; }
  await sleep(1500); await shot('s6-bottom-chase');
  await ev(`(__dbg.setView(true), 0)`); await sleep(800); await shot('s6-bottom-incar'); await ev(`(__dbg.setView(false), 0)`);
};
