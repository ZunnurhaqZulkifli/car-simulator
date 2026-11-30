// node ../ugpark/probe.mjs <out> load.mjs - a plain load: where it starts, the self-checks (the probe prints every failed
// console.assert and error), the new pieces' data (the U-turn, the depot hook, the home tank) and a first frame
export default async ({ ev, shot, sleep }) => {
  await sleep(3000);
  console.log(await ev(`JSON.stringify({ car: __dbg.CAR.page, st: [__dbg.state.x, __dbg.state.z].map(Math.round), nu: __dbg.NU ? [__dbg.NU.N, __dbg.NU.P[0].y.toFixed(2)] : null,
    depot: __dbg.TANKER_DEPOT ? { N: __dbg.TANKER_DEPOT.road.N, bays: __dbg.TANKER_DEPOT.bays.map(b => [b.x, b.z, b.heading].map(v => +v.toFixed(2))) } : null, tank: __dbg.homeFuel?.() })`));
  await shot('load');
};
