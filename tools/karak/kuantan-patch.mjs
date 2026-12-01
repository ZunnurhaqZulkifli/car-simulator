// node kuantan-patch.mjs <drive.html> <out.html> - Kuantan from OpenStreetMap onto drive.html as anchored replacements
// (each anchor must match once), as sights-patch.mjs: the grid town (X5, Z5) gives way to karak.js's `kuantan`
// (town.mjs) - its real streets (KUANTAN_STREETS), their junctions (a paved patch each, kerbs kept off further where
// streets meet at a slant: JUNCTIONS' r), the bridge over Sungai Kuantan, the river and the sea, the beaches and parks,
// the buildings, the state mosque and Menara Kuantan 188; KU in to the first street's start; the home off Jalan Tanjung
// Api (turned, as the safe house); the map's places, the teleports and the lane self-check; karak.js and
// karak-terrain.bin's ?v=5. Already applied; kept as the record of what changed
import fs from 'node:fs';

const [src, out] = process.argv.slice(2);
let html = fs.readFileSync(src, 'utf8');
const swap = (a, b) => { const n = html.split(a).length - 1; if (n !== 1) throw new Error(`anchor matched ${n} times: ${a.slice(0, 80)}`); html = html.replace(a, () => b); };
const cut = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a); if (a < 0 || b < 0 || html.indexOf(from, a + 1) >= 0) throw new Error(`cut: ${from.slice(0, 60)}`); html = html.slice(0, a) + html.slice(b); };

swap(`import KARAK from './js/karak.js?v=4';`, `import KARAK from './js/karak.js?v=5';`);
swap(`fetch('/js/karak-terrain.bin?v=4')`, `fetch('/js/karak-terrain.bin?v=5')`);

// the town's frame, the home off Jalan Tanjung Api, KU along town.mjs's line
swap(`// Kuantan, 2 x 1.5 km on the plain at the end of the run, by the sea (east of it, -x); the Kuantan home in its corner
// block, laid out as the first; the safe house at the top of the Genting Highlands, off the loop round the resort on
// its left, facing it
const X5 = Array.from({ length: 9 }, (_, k) => -77600 + 250 * k), Z5 = Array.from({ length: 7 }, (_, k) => 41600 + 250 * k);
const HOME3 = { x: X5[0] + 125, z: Z5[1] - 54 };
const D3 = makeRoad([54, 33, 13, -5].map(z => [HOME3.x, 0, HOME3.z + z]), false, 3, 0.05);
const Y3 = makeRoad([21, 2, -17].map(z => [HOME3.x + 9, 0, HOME3.z + z]), false, 10, 0.05);
`, `// Kuantan, at the end of the run by the sea (east of it, -x): the town centre's real streets (KARAK.kuantan, from
// OpenStreetMap - tools/karak/town.mjs - in its own frame about KQ.o, the state mosque) and the Kuantan home off Jalan
// Tanjung Api, laid out as the safe house; the safe house at the top of the Genting Highlands, off the loop round the
// resort on its left, facing it
const KQ = KARAK.kuantan, kq = (x, y, z) => [KQ.o[0] + x, y, KQ.o[1] + z];
const HOME3 = { x: KQ.o[0] + KQ.home[0], z: KQ.o[1] + KQ.home[1], rot: KQ.home[2] };
`);
swap(`const D4 = makeRoad([39.5, 27, 13, -5].map(z => homeAt(HOME4, 0, z)), false, 3, 0.05), Y4 = makeRoad([21, 2, -17].map(z => homeAt(HOME4, 9, z)), false, 10, 0.05);`,
`const D4 = makeRoad([39.5, 27, 13, -5].map(z => homeAt(HOME4, 0, z)), false, 3, 0.05), Y4 = makeRoad([21, 2, -17].map(z => homeAt(HOME4, 9, z)), false, 10, 0.05);
const D3 = makeRoad([39.5, 27, 13, -5].map(z => homeAt(HOME3, 0, z)), false, 3, 0.05), Y3 = makeRoad([21, 2, -17].map(z => homeAt(HOME3, 9, z)), false, 10, 0.05);`);
swap(`const KU = (() => { const e = LP.P[LP.N], t = unit([LP.P[LP.N - 4].x, LP.P[LP.N - 4].z], [e.x, e.z]);
  return makeRoad([[e.x, e.y, e.z], ...bez([e.x, e.z], t, [X5.at(-1) + 7.5, Z5[3]], [-1, 0], 600, 16).map(([x, z], k) => [x, e.y * (1 - (k + 1) / 16), z])], false, 10.5, 0); })();`,
`const KU = makeRoad([LP.P[LP.N].toArray(), ...KQ.ku.map(([x, z]) => kq(x, 0, z))], false, 10.5, 0); // (from the LPT's end, round to the town's first street)`);
swap(`const KUANTAN_STREETS = grid(X5, Z5);`, `const KUANTAN_STREETS = KQ.streets.map(([, pts]) => makeRoad(pts.map(p => kq(...p)), false, 7.5, 0.05)), kqStreet = name => KUANTAN_STREETS[KQ.streets.findIndex(([n]) => n.startsWith(name))];`);
swap(`  ...crossings(X4, Z4), { x: HOME2.x, z: Z4[1] }, ...crossings(X5, Z5), { x: HOME3.x, z: Z5[1] }, { x: 2580, z: 0 }, { x: X5.at(-1), z: Z5[3] }];`,
  `  ...crossings(X4, Z4), { x: HOME2.x, z: Z4[1] }, ...KQ.junctions.map(([x, z, r]) => ({ x: KQ.o[0] + x, z: KQ.o[1] + z, r })), { x: KQ.o[0] + KQ.drive[0], z: KQ.o[1] + KQ.drive[1] },
  { x: 2580, z: 0 }, { x: KU.P[KU.N].x, z: KU.P[KU.N].z }]; // (r: how much further its kerbs stay off, where streets meet at a slant)`);
swap(`const gapOf = r => i => Math.min(...JUNCTIONS.map(j => Math.hypot(r.P[i].x - j.x, r.P[i].z - j.z)));`, `const gapOf = r => i => Math.min(...JUNCTIONS.map(j => Math.hypot(r.P[i].x - j.x, r.P[i].z - j.z) - (j.r ?? 0)));`);

// the grid town's buildings out; the sea block becomes the town's
cut(`  // Kuantan: its corner block the home's; the state mosque (Masjid Sultan Ahmad Shah) in its own block - the prayer`, `  // the airfield, between its runway and Midtown`);
cut(`// the sea at Kuantan, east of the town (-x), and its beach`, `{ // Kuantan's road in, from the LPT's end`);
swap(`{ // Kuantan's road in, from the LPT's end: as the west road's highway`, fs.readFileSync(new URL('drive-kuantan.js', import.meta.url), 'utf8') + `{ // Kuantan's road in, from the LPT's end: as the west road's highway`);

// the map's places, the teleports, the credit, and the lanes kept clear
swap(`['Kuantan', corners(X5[0], X5.at(-1), Z5[0], Z5.at(-1))],`, `['Kuantan', corners(KQ.o[0] + KQ.core[0], KQ.o[0] + KQ.core[1], KQ.o[1] + KQ.core[2], KQ.o[1] + KQ.core[3])],
  ['Teluk Cempedak', corners(KQ.o[0] + KQ.beach[2], KQ.o[0] + KQ.beach[3], KQ.o[1] + KQ.beach[4], KQ.o[1] + KQ.beach[5])],`);
swap(`  ['Kuantan', 'the town, by the sea', spotOn(KUANTAN_STREETS, -76600, Z5[3], -Math.PI / 2, 2.25)],`,
  `  ['Kuantan', 'Jalan Mahkota, by the state mosque', kTo(kqStreet('Jalan Tanah Putih'), nearestSample(kqStreet('Jalan Tanah Putih'), KQ.o[0] + KQ.mosque[0], KQ.o[1] + KQ.mosque[1]), 2.25)],
  ['Teluk Cempedak', 'the beach, at the end of the road', kTo(kqStreet('Jalan Teluk Sisik'), kqStreet('Jalan Teluk Sisik').N - 40, 2.25)],`);
swap(`  · Nordschleife, KL–Karak, Genting &amp; LPT:`, `  · Nordschleife, KL–Karak, Genting, LPT &amp; Kuantan:`);
swap(`[NW, [0], 'west flyover']]) for (const o of lanes) {`, `[NW, [0], 'west flyover'], ...KUANTAN_STREETS.map(r => [r, [-2.25, 2.25], 'Kuantan'])]) for (const o of lanes) {`);

fs.writeFileSync(out, html);
console.log('patched', out);
