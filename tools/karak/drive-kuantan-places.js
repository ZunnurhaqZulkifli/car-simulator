// Kuantan's car parks off its streets (KQ_PARKS, from karak.js's kuantan.places): the beach car park at Teluk
// Cempedak - three rows of bays, food stalls along its back facing the last, lamps, its board - and the lookout by the
// sea off Jalan Padang Golf, at Tanjung Tembeling - a kerb and a rail round its edge, coin binoculars, its board. Each
// on its apron, local +z out from its street
for (const p of KQ_PARKS) {
  strip(p.apron, -p.half, 0.012, p.half, 0.012, 0x4a4a4c, i => i >= 2);
  const q = p.r.P[p.i], g = site(q.x, q.y, q.z, away(p.r, p.i, p.s)), e = p.len, h = p.half;
  const board = (lines, x, z) => { const b = kBoard(lines, 7, 2, '#1f5f8b'); b.position.set(x, 3, z); b.rotation.y = Math.PI; g.add(b); for (const o of [-2.8, 2.8]) siteBox(g, 0.14, 4, 0.14, 0x8c9096, x + o, 2, z + 0.1); }; // (facing the street)
  if (p.kind === 'park') {
    for (const [z0, z1] of [[11, 16], [22, 27], [27, 32]]) for (let x = -h + 2; x <= h - 2 + 0.01; x += 2.6) siteBox(g, 0.12, 0.02, z1 - z0, 0xeeeeee, x, 0.03, (z0 + z1) / 2);
    const AWNING = [0xc0392b, 0x2e86c1, 0xf1c40f, 0x27ae60, 0xe67e22, 0x8e44ad];
    for (let x = -h + 5, k = 0; x <= h - 5; x += 7, k++) { siteBox(g, 5, 2.4, 3.5, 0xf3efe6, x, 1.2, e - 3); siteBox(g, 5.6, 0.25, 4.6, AWNING[k % AWNING.length], x, 2.55, e - 3.4); }
    board([['PANTAI TELUK CEMPEDAK', 0.6, 'center'], ['Letak kereta  ·  Gerai makan', 0.45, 'center']], -h + 5, 9);
    floodlit(g, [[-h + 1, 19, -h + 8, 19], [h - 1, 19, h - 8, 19], [-h + 1, 35, -h + 8, 35], [h - 1, 35, h - 8, 35]], [[0, 19, 2 * h, 12], [0, 35, 2 * h, 10]], 1, 1.1);
  } else {
    siteBox(g, 2 * h, 0.5, 0.5, CONC, 0, 0.25, e - 0.25); // the kerb round its edge, a rail along the front
    for (const x of [-h + 0.25, h - 0.25]) siteBox(g, 0.5, 0.5, e - 8, CONC, x, 0.25, (e + 8) / 2);
    siteBox(g, 2 * h, 0.08, 0.08, RAIL, 0, 1.15, e - 0.25);
    for (let x = -h + 0.5; x < h; x += 2.5) siteBox(g, 0.08, 0.7, 0.08, RAIL, x, 0.85, e - 0.25);
    for (const x of [-5, 5]) { siteBox(g, 0.14, 1.1, 0.14, 0x555a60, x, 0.55, e - 1.6); siteBox(g, 0.3, 0.3, 0.7, 0x2f3338, x, 1.25, e - 1.5); } // coin binoculars
    board([['TANJUNG TEMBELING', 0.7, 'center'], ['Laut China Selatan', 0.5, 'center']], -h + 5, 9);
    floodlit(g, [[-h + 1, e - 3, -h + 8, e - 10], [h - 1, e - 3, h - 8, e - 10]], [[0, e / 2 + 2, 2 * h, e - 6]], 1, 1.1, false);
  }
  mergeSite(g);
}
