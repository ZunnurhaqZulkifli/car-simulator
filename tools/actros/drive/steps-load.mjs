// probe.mjs steps: the rig as it starts (the depot), C (into the cab), the menus a stock car keeps, a chase shot
export default async ({ ev, shot, sleep }) => {
  const key = (code, type) => `dispatchEvent(new KeyboardEvent('${type}', { code: '${code}', key: '${code.replace('Key', '').toLowerCase()}', bubbles: true }))`;
  for (let i = 0; i < 40 && !(await ev('!!__dbg.rig')); i++) await sleep(500);
  console.log('start', await ev(`JSON.stringify({ car: __dbg.CAR.page, st: [__dbg.state.x, __dbg.state.y, __dbg.state.z, __dbg.state.heading].map(v => +v.toFixed(2)), rig: __dbg.rig && { L: +__dbg.rig.L.toFixed(3), hK: +__dbg.rig.hK.toFixed(3), at: __dbg.rig.at.map(v => +v.toFixed(2)), front: +__dbg.rig.front.toFixed(2), rear: +__dbg.rig.rear.toFixed(2) }, CAR_R: __dbg.CAR_R })`));
  await shot('load-chase');
  await ev(key('KeyC', 'keydown')); await sleep(100); await ev(key('KeyC', 'keyup')); await sleep(800);
  console.log('after C, inCar =', await ev('__dbg.inCar'));
  console.log('menus', await ev(`JSON.stringify(['pit', 'home', 'shop'].map(id => [id, [...document.querySelectorAll('#' + id + ' [data-tab]')].map(b => b.dataset.tab)]))`));
  console.log('trailer pose', await ev(`JSON.stringify({ p: __dbg.trailer.position.toArray().map(v => +v.toFixed(3)), r: __dbg.trailer.rotation.toArray().slice(0, 3).map(v => +v.toFixed(4)), kids: __dbg.trailer.children.length })`));
};
