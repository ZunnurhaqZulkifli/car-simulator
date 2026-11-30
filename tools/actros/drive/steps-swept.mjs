// probe.mjs steps: the rig's swept path, worked out (no driving): the tractor's rear axle round an arc of radius R (the
// Ring road's U-turn, from the northbound lane, as the cars' self-check) or along a road's line (the depot loop), the
// trailer dragged after its pin (the same tractrix as drive.html's rigStep); every outline corner and side point of
// tractor and trailer checked on the paving (onRoad). Prints, for each case, how many points left it and the worst fold
export default async ({ ev }) => {
  for (let i = 0; i < 40 && !(await ev('!!__dbg.rig')); i++) await new Promise(r => setTimeout(r, 500));
  console.log(await ev(`(() => {
    const g = __dbg, C = g.CAR, rig = g.rig, wb = C.wheelbase, W = C.width / 2, hz = g.HITCH.z, out = {};
    // the rig at the tractor's rear axle (x, z) heading h, its trailer's axles at A: outline points off the paving
    const offAt = (rx, rz, h, A, y) => {
      const mx = rx + Math.sin(h) * wb / 2, mz = rz + Math.cos(h) * wb / 2, kx = mx + Math.sin(h) * hz, kz = mz + Math.cos(h) * hz;
      const yaw = Math.atan2(kx - A[0], kz - A[1]), pts = [];
      for (const z of [rig.front, rig.front - 2.8, -wb / 2 - 0.68]) for (const s of [-1, 1]) pts.push(['tractor', mx + Math.sin(h) * z + Math.cos(h) * W * s, mz + Math.cos(h) * z - Math.sin(h) * W * s]);
      for (let z = 1.45; z >= rig.rear - 0.01; z -= (1.45 - rig.rear) / 6) for (const s of [-1, 1]) pts.push(['trailer', kx + Math.sin(yaw) * z + Math.cos(yaw) * W * s, kz + Math.cos(yaw) * z - Math.sin(yaw) * W * s]);
      const fold = Math.atan2(Math.sin(h - yaw), Math.cos(h - yaw)) * 180 / Math.PI;
      return { off: pts.filter(([, x, z]) => !g.onRoad(x, z, y).on), fold, k: [kx, kz] };
    };
    const drag = (A, k) => { const dx = k[0] - A[0], dz = k[1] - A[1], d = Math.hypot(dx, dz); return [k[0] - dx / d * rig.L, k[1] - dz / d * rig.L]; };
    // the U-turn: straight up the northbound lane, then the rear axle round R about the cars' centre (a in m back from the pit lane, o left of the line)
    for (const R of [wb / Math.tan(g.MAX_STEER), 4.5, 5.5, 6.5]) {
      const a0 = g.NU_TURN.nose - 0.5, at = f => g.naAt(a0 - R * Math.sin(f), 2.25 - R + R * Math.cos(f));
      let A = null, worst = 0, offs = new Set(), maxFold = 0;
      for (let s = -40; s <= 0; s += 0.25) { const p = g.naAt(a0 - s, 2.25), q = g.naAt(a0 - s - 0.5, 2.25), h = Math.atan2(q[0] - p[0], q[2] - p[2]);
        const k = [p[0] + Math.sin(h) * (wb / 2 + hz), p[2] + Math.cos(h) * (wb / 2 + hz)]; A = A ? drag(A, k) : [k[0] - Math.sin(h) * rig.L, k[1] - Math.cos(h) * rig.L]; }
      for (let f = 0; f <= Math.PI + 0.6; f += 0.01) {
        const ff = Math.min(f, Math.PI), p = at(ff), q = at(ff + 0.01);
        let h = Math.atan2(q[0] - p[0], q[2] - p[2]), px = p[0], pz = p[2];
        if (f > Math.PI) { const d = (f - Math.PI) * R; px += Math.sin(h) * d; pz += Math.cos(h) * d; } // (then straight on, down the southbound lane)
        const k = [px + Math.sin(h) * (wb / 2 + hz), pz + Math.cos(h) * (wb / 2 + hz)];
        A = drag(A, k);
        const r = offAt(px, pz, h, A, p[1]);
        maxFold = Math.max(maxFold, Math.abs(r.fold));
        for (const [who] of r.off) offs.add(who);
        worst = Math.max(worst, r.off.length);
      }
      out['NU R=' + R.toFixed(2)] = { maxOffPoints: worst, who: [...offs], maxFold: +maxFold.toFixed(1) };
    }
    // the depot: the rear axle along TD's line in its left bay's lane, from the valley road round the loop and back on
    { const T = g.TD; let A = null, worst = 0, offs = new Set(), maxFold = 0;
      for (let i = 0; i < T.N; i++) {
        const o = 3.5 * Math.min(1, i / 10, (T.N - i) / 10), p = [T.P[i].x + T.L[i].x * o, T.P[i].z + T.L[i].z * o], q = [T.P[i + 1].x + T.L[i + 1].x * o, T.P[i + 1].z + T.L[i + 1].z * o];
        const h = Math.atan2(q[0] - p[0], q[1] - p[1]);
        for (let t = 0; t < 1; t += 0.1) {
          const px = p[0] + (q[0] - p[0]) * t, pz = p[1] + (q[1] - p[1]) * t, k = [px + Math.sin(h) * (wb / 2 + hz), pz + Math.cos(h) * (wb / 2 + hz)];
          A = A ? drag(A, k) : [k[0] - Math.sin(h) * rig.L, k[1] - Math.cos(h) * rig.L];
          if (i < 12) continue; // (lined up behind on the valley road first)
          const r = offAt(px, pz, h, A, T.P[i].y);
          maxFold = Math.max(maxFold, Math.abs(r.fold));
          for (const [who] of r.off) offs.add(who);
          worst = Math.max(worst, r.off.length);
        }
      }
      out.depot = { maxOffPoints: worst, who: [...offs], maxFold: +maxFold.toFixed(1) };
    }
    return JSON.stringify(out, null, 1);
  })()`));
};
