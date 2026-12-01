// node ../ugpark/probe.mjs <out> pit-joins.mjs (DBG=NR,NPL,NA,RIG,NJ,onRoad,surfaceAt,terrainAt,nearestSample,state) -
// the Nordschleife pit lane's joins: the road height the car rests on (onRoad with the track's height as the hint) on a
// 0.25 m grid in the track's frame - samples RIG-175..-50 (entry) and RIG+50..+175 (exit), -8..+26 m left of its centre
// line. Reports per join the biggest step between grid neighbours across and along (and where), the biggest cross-fall
// (height vs the track's centre at the same sample) and how many cells step > 2 cm; `drive` the same over what a car can
// reach (pairs across the Armco at +-8 m - open on the left within 130 samples of the line - or the pit wall at 13 m within
// 80 skipped), `asphalt` over the track's own asphalt (|o| <= 4.5). na: the Ring road's mouth on the pit lane, the same way in NA's frame. Writes <out>/pit-joins.json
import fs from 'node:fs';
import path from 'node:path';
export default async ({ ev, out }) => {
  const r = await ev(`(() => {
    const { NR, NPL, NA, RIG, onRoad } = __dbg, res = {};
    const at = (f, o) => { const i = Math.floor(f), t = f - i, a = NR.P[i], b = NR.P[i + 1], la = NR.L[i], lb = NR.L[i + 1];
      const lx = la.x + (lb.x - la.x) * t, lz = la.z + (lb.z - la.z) * t, n = Math.hypot(lx, lz);
      return [a.x + (b.x - a.x) * t + lx / n * o, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t + lz / n * o]; };
    for (const [name, k0, k1] of [['entry', -175, -50], ['exit', 50, 175]]) {
      const rows = [];
      for (let f = RIG + k0; f <= RIG + k1; f += 0.25 / 3) { // 0.25 m along (samples are 3 m apart)
        const row = [];
        for (let o = -8; o <= 26; o += 0.25) { const [x, y0, z] = at(f, o), q = onRoad(x, z, y0); row.push(q.on ? q.y : null); }
        rows.push({ k: f - RIG, y0: at(f, 0)[1], row });
      }
      const walled = (k, o1, o2) => [[-8, true], [8, Math.abs(k) > 130], [13, Math.abs(k) <= 80]].some(([w, on]) => on && (o1 - w) * (o2 - w) <= 0);
      const scan = drive => {
        let across = { d: 0 }, along = { d: 0 }, fall = { d: 0 }, steps = 0;
        rows.forEach((R, j) => R.row.forEach((y, c) => {
          if (y == null) return;
          const o = -8 + c * 0.25, a = R.row[c + 1], b = rows[j + 1]?.row[c];
          if (drive && (o <= -8 || (o >= 8 && Math.abs(R.k) > 130) || (drive === 'asphalt' && Math.abs(o) > 4.5))) return;
          const ok = !drive || !walled(R.k, o, o + 0.25);
          if (ok && a != null && Math.abs(a - y) > across.d) across = { d: Math.abs(a - y), k: +R.k.toFixed(2), o };
          if (b != null && Math.abs(b - y) > along.d) along = { d: Math.abs(b - y), k: +R.k.toFixed(2), o };
          if ((ok && a != null && Math.abs(a - y) > 0.02) || (b != null && Math.abs(b - y) - Math.abs(rows[j + 1].y0 - R.y0) > 0.02)) steps++;
          if (Math.abs(y - R.y0) > fall.d) fall = { d: Math.abs(y - R.y0), k: +R.k.toFixed(2), o };
        }));
        return { across, along, fall, steps };
      };
      const grade = Math.max(...rows.slice(1).map((R, j) => Math.abs(R.y0 - rows[j].y0) / 0.25));
      res[name] = { ...scan(false), drive: scan(true), asphalt: scan('asphalt'), trackGradeMax: +grade.toFixed(4),
        profile: rows.filter((_, j) => j % 12 === 0).map(R => ({ k: +R.k.toFixed(1), y0: +R.y0.toFixed(3), d: R.row.filter((_, c) => c % 8 === 0).map(y => y == null ? null : +(y - R.y0).toFixed(3)) })) };
    }
    { // the Ring road's last 60 m and the pit lane round its mouth: NA's frame, -20..+20 m across, 0.25 m grid
      const i0 = NA.N - 20, pts = []; let across = { d: 0 }, along = { d: 0 };
      for (let f = i0; f < NA.N; f += 0.25 / 3) { const i = Math.floor(f), t = f - i, a = NA.P[i], b = NA.P[i + 1], row = [];
        for (let o = -20; o <= 20; o += 0.25) { const x = a.x + (b.x - a.x) * t + NA.L[i].x * o, z = a.z + (b.z - a.z) * t + NA.L[i].z * o, q = onRoad(x, z, a.y); row.push(q.on ? q.y : null); }
        pts.push(row); }
      pts.forEach((row, j) => row.forEach((y, c) => { if (y == null) return; const a = row[c + 1], b = pts[j + 1]?.[c];
        if (a != null && Math.abs(a - y) > across.d) across = { d: Math.abs(a - y), j, o: -20 + c * 0.25 };
        if (b != null && Math.abs(b - y) > along.d) along = { d: Math.abs(b - y), j, o: -20 + c * 0.25 }; }));
      res.na = { across, along };
    }
    res.trackY = Array.from({ length: 27 }, (_, j) => -195 + 15 * j).map(k => [k, +NR.P[RIG + k].y.toFixed(3)]);
    return JSON.stringify(res);
  })()`);
  fs.writeFileSync(path.join(out, 'pit-joins.json'), r);
  const j = JSON.parse(r);
  for (const n of ['entry', 'exit']) console.log(n, JSON.stringify({ across: j[n].across, along: j[n].along, fall: j[n].fall, steps: j[n].steps, grade: j[n].trackGradeMax }), '\n  drivable', JSON.stringify(j[n].drive), '\n  track asphalt', JSON.stringify(j[n].asphalt));
  console.log('ring road mouth', JSON.stringify(j.na));
  console.log('track y by k', JSON.stringify(j.trackY));
};
