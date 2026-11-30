// probe.mjs steps (extra '&at=basement'): where a car starts - its own basement bay (PARKED's order), on its deck, clear
export default async ({ ev, sleep }) => {
  await sleep(1500);
  console.log('bay', await ev(`(() => { const g = __dbg, n = g.PARKED.indexOf(g.CAR), b = g.UG_BAYS[n], s = g.state;
    return JSON.stringify({ car: g.CAR.page, parkedIndex: n, bay: b && [b.x, b.y, b.z], at: [+s.x.toFixed(2), +s.y.toFixed(2), +s.z.toFixed(2)], inBay: !!b && Math.abs(s.x - b.x) < 3 && Math.abs(s.z - b.z) < 1 && Math.abs(s.y - b.y) < 0.5 }); })()`));
};
