// node kuantan-places-patch.mjs <drive.html> <out.html> - Kuantan's places and the Genting road's joins onto drive.html as
// anchored replacements (each anchor must match once), as kuantan-patch.mjs: karak.js and karak-terrain.bin's ?v=6; a
// road's surface past its ends on at its last grade (onRoad held it flat there, so a wheel on the end of a steep road
// stepped where another carries on beside it: up to 1.4 g where the Genting road splits at S); the roadside aprons
// (SIDE) on either side of their road (s), Kuantan's fuel stations and workshop among them (KQ.places); its car parks
// (KQ_PARKS: the beach car park at Teluk Cempedak, the lookout at Tanjung Tembeling - drive-kuantan-places.js draws
// them); R&R Kuantan on the LPT, and a car park and food court at every R&R; the run's land shaded into the plain where
// it comes down to it (no seam on the way into Kuantan), and its tiles' cuts shaded alike on both sides of their shared
// edges; the teleports and the map's sights
import fs from 'node:fs';

const [src, out] = process.argv.slice(2);
let html = fs.readFileSync(src, 'utf8');
const swap = (a, b) => { const n = html.split(a).length - 1; if (n !== 1) throw new Error(`anchor matched ${n} times: ${a.slice(0, 80)}`); html = html.replace(a, () => b); };

swap(`import KARAK from './js/karak.js?v=5';`, `import KARAK from './js/karak.js?v=6';`);
swap(`fetch('/js/karak-terrain.bin?v=5')`, `fetch('/js/karak-terrain.bin?v=6')`);

// onRoad: past a road's first or last sample, its height carried on at its grade there, not held
swap(`    const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    const e = Math.hypot(a.x + dx * t - x, a.z + dz * t - z), h = a.y + (b.y - a.y) * t;`,
`    const raw = ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), t = Math.min(1, Math.max(0, raw));
    const e = Math.hypot(a.x + dx * t - x, a.z + dz * t - z), h = a.y + (b.y - a.y) * ((i === 0 && raw < 0) || (i === r.N - 1 && raw > 1) ? raw : t); // (past its ends on at its grade: held flat, a wheel there stepped where another road carries on)`);

// the roadside aprons either side (s: 1 the road's left), Kuantan's among them; its car parks
swap(`...[KP.gohtongFuel, KP.topFuel].map(({ r, i }) => [r, r.P[i].x, r.P[i].z, true]), ...[KP.sempahShop, KP.topShop].map(({ r, i }) => [r, r.P[i].x, r.P[i].z, false])].map(([r, x, z, fuel]) => {
  const i = nearestSample(r, x, z), half = fuel ? 20 : 9;
  return { r, i, fuel, half, apron: apron(r, i, fuel ? 46 : 66, half) };
});`, `...[KP.gohtongFuel, KP.topFuel].map(({ r, i }) => [r, r.P[i].x, r.P[i].z, true]), ...[KP.sempahShop, KP.topShop].map(({ r, i }) => [r, r.P[i].x, r.P[i].z, false]),
  ...(KQ.places ?? []).filter(([kind]) => kind === 'fuel' || kind === 'shop').map(([kind, name, x, z, s]) => [kqStreet(name), KQ.o[0] + x, KQ.o[1] + z, kind === 'fuel', s, name])].map(([r, x, z, fuel, s = 1, name]) => {
  const i = nearestSample(r, x, z), half = fuel ? 20 : 9; // (Kuantan's fuel stations and workshop where OSM has them, either side of their street)
  return { r, i, fuel, half, s, name, apron: apron(r, i, fuel ? 46 : 66, half, s) };
});`);
swap(`  return [n, { r, i, s, len: out - 4, half: along - 2, apron: apron(r, i, out - 4, along - 2, s) }];
}));`, `  return [n, { r, i, s, len: out - 4, half: along - 2, apron: apron(r, i, out - 4, along - 2, s) }];
}));
// Kuantan's car parks off its streets: the beach car park at Teluk Cempedak, the lookout at Tanjung Tembeling (KQ.places)
const KQ_PARKS = (KQ.places ?? []).filter(([kind]) => kind === 'park' || kind === 'view').map(([kind, name, x, z, s, out, along]) => {
  const r = kqStreet(name), i = nearestSample(r, KQ.o[0] + x, KQ.o[1] + z);
  return { kind, r, i, s, len: out, half: along, apron: apron(r, i, out, along, s) };
});`);
swap(`...SIDE.map(p => p.apron), ...Object.values(SIGHTS).map(p => p.apron), ...CP_ROADS,`, `...SIDE.map(p => p.apron), ...Object.values(SIGHTS).map(p => p.apron), ...KQ_PARKS.map(p => p.apron), ...CP_ROADS,`);
swap(`for (const p of SIDE) if (p.fuel) fuelStation(p.r, p.i, 1, 24);`, `for (const p of SIDE) if (p.fuel) fuelStation(p.r, p.i, p.s, 24);`);
swap(`for (const p of SIDE) if (!p.fuel) workshop(p.r.P[p.i].x + p.r.L[p.i].x * 58, p.r.P[p.i].y, p.r.P[p.i].z + p.r.L[p.i].z * 58, away(p.r, p.i, 1));`,
  `for (const p of SIDE) if (!p.fuel) workshop(p.r.P[p.i].x + p.r.L[p.i].x * 58 * p.s, p.r.P[p.i].y, p.r.P[p.i].z + p.r.L[p.i].z * 58 * p.s, away(p.r, p.i, p.s));`);

// R&R Kuantan, and at every R&R a car park and food court (medan selera): bays along the back of the forecourt between
// the pumps and the workshop (a line each 3 m sample), the food court behind them, lit
swap(`const RNR = ['sempahRR', 'bentongRR', 'temerlohRR', 'gambangRR'].map(`, `const RNR = ['sempahRR', 'bentongRR', 'temerlohRR', 'gambangRR', 'kuantanRR'].filter(n => KP[n]).map(`); // (as all the new ones: never a throw on an older karak.js)
swap(`gambangRR: 'Gambang' };`, `gambangRR: 'Gambang', kuantanRR: 'Kuantan' };`);
swap(`  workshop(p.r.P[j].x + p.r.L[j].x * s * o, p.r.P[j].y, p.r.P[j].z + p.r.L[j].z * s * o, away(p.r, j, s));
}`, `  workshop(p.r.P[j].x + p.r.L[j].x * s * o, p.r.P[j].y, p.r.P[j].z + p.r.L[j].z * s * o, away(p.r, j, s));
  const e = p.r === KK ? 46 : 42, k = p.i + 20, f = site(p.r.P[k].x + p.r.L[k].x * s * (e + 8), p.r.P[k].y, p.r.P[k].z + p.r.L[k].z * s * (e + 8), away(p.r, k, s)); // (the forecourt's back edge; local +z away from the road)
  kStrip(p.r, s * (e - 6), 0.025, s * (e - 0.6), 0.025, 0xeeeeee, i => i > p.i + 6 && i < p.i + 35 ? 0.04 : 0);
  siteBox(f, 34, 4, 9, 0xe8dcc0, 0, 2, 0);
  siteBox(f, 36, 0.4, 12, 0x9c5a3f, 0, 4.2, -1); // its roof, out over the walk in front
  siteBox(f, 30, 1.6, 0.1, 0x2a3440, 0, 1.6, -4.55);
  for (const x of [-17, -6, 6, 17]) siteBox(f, 0.3, 4, 0.3, 0xdddddd, x, 2, -6.7);
  const board = kBoard([['MEDAN SELERA', 0.7, 'center']], 8, 1.1, '#7a2e1b');
  board.position.set(0, 4.95, -7.05);
  board.rotation.y = Math.PI; // (facing the road)
  f.add(board);
  floodlit(f, [[-14, -10, -10, -16], [14, -10, 10, -16]], [[0, -11, 34, 9]], 1, 1.1, false);
  mergeSite(f);
}`);

// the run's land into the plain's green as it comes down to the plain (gen.mjs fades it there, by Kuantan): its last
// triangles stopped in a straight seam, rainforest and estate green against the plain's, across the road into town
swap(`      col.set([c.r, c.g, c.b], k * 3);`, `      c.lerp(ground.material.color, 1 - THREE.MathUtils.smoothstep(y, -0.1, 2.5)); // (no seam where it meets the plain)
      col.set([c.r, c.g, c.b], k * 3);`);
// and a tile's cuts (laterite within 40 m of a road) found from its neighbours' roads too: on its edge it only saw its own,
// so the two tiles sharing an edge shaded it differently - a straight seam across the red cuts
swap(`    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) if ((KARAK_LAND[t * N * N + b * N + a] & 3) === 1) for (let db = -2; db <= 2; db++)`,
  `    for (let b = -2; b < N + 2; b++) for (let a = -2; a < N + 2; a++) if (((a >= 0 && b >= 0 && a < N && b < N ? KARAK_LAND[t * N * N + b * N + a] : ktAt(ti * KT.tile + a, tj * KT.tile + b)?.[1]) & 3) === 1) for (let db = -2; db <= 2; db++)`);

// the car parks drawn, after the town
swap(`{ // Kuantan's road in, from the LPT's end: as the west road's highway`, fs.readFileSync(new URL('drive-kuantan-places.js', import.meta.url), 'utf8') + `{ // Kuantan's road in, from the LPT's end: as the west road's highway`);

// the teleports, and the map's sights
swap(`['Temerloh', 'its rest area on the LPT', kTo(LP, KP.temerlohRR.i - 60, 7.6)],`, `['Temerloh', 'its rest area on the LPT', kTo(LP, KP.temerlohRR.i - 60, 7.6)],
  ...(KP.kuantanRR ? [['R&R Kuantan', 'the last rest area on the LPT', kTo(LP, KP.kuantanRR.i - 60, 7.6)]] : []),`);
swap(`['Kuantan home', 'the drive outside the garage', HOME3_SPOT],`, `['Kuantan home', 'the drive outside the garage', HOME3_SPOT],
  ...SIDE.filter(p => p.name).map(p => [\`\${p.fuel ? 'Fuel' : 'Mechanic'} on \${p.name.split(' - ')[0]}\`, p.fuel ? 'Kuantan, at the pumps' : 'Kuantan, outside the workshop', kTo(p.apron, p.fuel ? 4 : 8)]),
  ...(kqStreet('Jalan Padang Golf') ? [['Jalan Padang Golf', 'by the sea, to Tanjung Tembeling', kTo(kqStreet('Jalan Padang Golf'), 10, 2.25)]] : []),
  ...KQ_PARKS.map(p => p.kind === 'park' ? ['Teluk Cempedak car park', 'by the beach and its food stalls', kTo(p.apron, 3)] : ['Tanjung Tembeling', 'the lookout over the sea', kTo(p.apron, 4)]),`);
swap(`...Object.values(SIGHTS).map(p => p.apron.P[p.apron.N])]]`, `...Object.values(SIGHTS).map(p => p.apron.P[p.apron.N]), ...KQ_PARKS.map(p => p.apron.P[p.apron.N])]]`);

fs.writeFileSync(out, html);
console.log('patched', out);
