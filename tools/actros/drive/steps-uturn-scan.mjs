// probe.mjs steps: the rig round the Ring road's U-turn, worked out (no driving): the tractor's middle on the U-turn road's
// own line (NU: out into its bulb, round its 6 m radius, back into the southbound lane), moved out by d m; up the
// northbound lane before, down the southbound lane after. Per d: outline points off the paving, the deepest any circle
// along tractor or trailer reaches into a wall (trailer: walls over 0.55 m - its tyres climb the median's 0.35 m kerb,
// its frame clears it; tractor: over 0.3 m, as a car's) and where, the most it folds
export default async ({ ev }) => {
  for (let i = 0; i < 40 && !(await ev('!!__dbg.rig')); i++) await new Promise(r => setTimeout(r, 500));
  console.log(await ev(`(() => {
    const g = __dbg, C = g.CAR, T = C.trailer, W = C.width / 2, wb = C.wheelbase, rows = [];
    const pen = (px, pz, y, r, low) => { let p = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const s = g.solids.get((Math.floor(px / g.CELL) + i) + ',' + (Math.floor(pz / g.CELL) + j)) || [];
      for (let k = 0; k < s.length; k += 7) { if (s[k + 5] > y + 1.5 || s[k + 6] < y + low) continue; const ax = s[k], az = s[k + 1], dx = s[k + 2] - ax, dz = s[k + 3] - az, l2 = dx * dx + dz * dz, t = l2 ? Math.min(1, Math.max(0, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
        p = Math.max(p, r + s[k + 4] - Math.hypot(px - ax - dx * t, pz - az - dz * t)); } } return p; };
    for (const d of [0, 0.5, 1, 1.5, 2]) {
      const line = [];
      for (let a = 140; a > 56; a -= 1) { const [x, y, z] = g.naAt(a, 2.25); line.push([x, y, z]); }
      for (let i = 0; i <= g.NU.N; i++) { const p = g.NU.P[i], l = g.NU.L[i], k = Math.min(1, i / 8, (g.NU.N - i) / 8); line.push([p.x - l.x * d * k, p.y, p.z - l.z * d * k]); } // (NU's left is the inside of the turn: out is -L)
      for (let a = 56; a <= 110; a += 1) { const [x, y, z] = g.naAt(a, -2.25); line.push([x, y, z]); }
      let A = null, off = 0, wall = 0, wallAt = null, fold = 0;
      for (let n = 0; n < line.length - 1; n++) for (let t = 0; t < 1; t += 0.25) {
        const [x0, y, z0] = line[n], [x1, , z1] = line[n + 1], h = Math.atan2(x1 - x0, z1 - z0), mx = x0 + (x1 - x0) * t, mz = z0 + (z1 - z0) * t;
        const kx = mx + Math.sin(h) * T.hitch[2], kz = mz + Math.cos(h) * T.hitch[2], dd = A && Math.hypot(kx - A[0], kz - A[1]);
        A = A ? [kx - (kx - A[0]) / dd * T.axle, kz - (kz - A[1]) / dd * T.axle] : [kx - Math.sin(h) * T.axle, kz - Math.cos(h) * T.axle];
        const yaw = Math.atan2(kx - A[0], kz - A[1]), at = (px, pz, u, s, a) => [px + Math.sin(a) * u + Math.cos(a) * s, pz + Math.cos(a) * u - Math.sin(a) * s];
        fold = Math.max(fold, Math.abs(Math.atan2(Math.sin(h - yaw), Math.cos(h - yaw))) * 180 / Math.PI);
        for (const s of [-W, W]) {
          for (const u of [T.nose, -wb / 2 - 0.7]) off += !g.onRoad(...at(mx, mz, u, s, h), y).on;
          for (let k = 0; k <= 6; k++) off += !g.onRoad(...at(kx, kz, T.span[0] + (T.span[1] - T.span[0]) * k / 6, s, yaw), y).on;
        }
        const hit = (p, who) => { if (p > wall) wall = p, wallAt = [who, n]; };
        for (const u of [T.nose - W, 0, -wb / 2 - 0.7 + W]) hit(pen(...at(mx, mz, u, 0, h), y, W, 0.3), 'tractor');
        for (let u = T.span[0] - W; u > T.span[1] + W - 0.1; u -= 1.8) hit(pen(...at(kx, kz, u, 0, yaw), y, W, 0.55), 'trailer');
      }
      rows.push([d, off, +wall.toFixed(2), JSON.stringify(wallAt), +fold.toFixed(1)]);
    }
    return 'd off wall at fold\\n' + rows.map(r => r.join(' ')).join('\\n') + '\\nNU samples ' + g.NU.N;
  })()`));
};
