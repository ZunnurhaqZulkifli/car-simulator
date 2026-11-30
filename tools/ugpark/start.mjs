// node probe.mjs <out> start.mjs - a start: where it lands (?at=basement or none: its own bay, nose out; ?at=home1: home's drive), the popup closed, the console
export default async ({ ev, shot, sleep }) => {
  console.log(await ev(`JSON.stringify({ car: __dbg.CAR.page, at: new URLSearchParams(location.search).get('at'), st: [__dbg.state.x, __dbg.state.y, __dbg.state.z, __dbg.state.heading].map(v => +v.toFixed(2)), own: __dbg.UG_BAYS[Object.values(__dbg.CARS).filter(C => !C.trailer).indexOf(__dbg.CAR)], garage: !document.getElementById('garage').hidden, home: !document.getElementById('home').hidden, onDeck: __dbg.onRoad(__dbg.state.x, __dbg.state.z, __dbg.state.y) })`));
  await sleep(6000); await shot('s7-' + (await ev(`__dbg.CAR.page`)));
};
