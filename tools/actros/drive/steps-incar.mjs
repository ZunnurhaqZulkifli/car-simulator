// probe.mjs steps (CAR=<any key>): any car's C into the seat - in-car or not, where its hub and its cluster's middle land
// on screen, a shot - and C back out (the actros's own look-round: steps-incab.mjs)
export default async ({ ev, shot, sleep }) => {
  const tap = async c => { for (const t of ['keydown', 'keyup']) { await ev(`dispatchEvent(new KeyboardEvent('${t}', { code: '${c}', key: 'c', bubbles: true }))`); await sleep(90); } };
  await sleep(3000);
  await tap('KeyC'); await sleep(1200);
  console.log(await ev(`(() => { const g = __dbg, v = new g.THREE.Vector3(), w = innerWidth, h = innerHeight;
    const px = o => { o.getWorldPosition(v); v.project(g.camera); return [Math.round((v.x + 1) / 2 * w), Math.round((1 - v.y) / 2 * h)]; };
    return JSON.stringify({ car: g.CAR.name, inCar: g.inCar, hub: px(g.steeringWheel), cluster: px(g.dashAnchor) }); })()`));
  await shot('incar');
  await tap('KeyC'); await sleep(800);
  console.log('back out: inCar =', await ev('__dbg.inCar'));
};
