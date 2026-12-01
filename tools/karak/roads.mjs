// node roads.mjs <dir with karak.js> <ROAD[:from:to],...> - worst numbers per road (drive.html's curve, 3 m samples): steepest grade, worst grade change over ~9 m, tightest radius over ~18 m,
// count of grade changes > 3% and radii < 60 m; optional from-to metres (FROM/TO). RUN=johor: johor.js (tools/johor) instead; roads 'all': every one
import * as THREE from './.cache/three.module.js';
const K = (await import(`file://${process.argv[2]}/${process.env.RUN || 'karak'}.js`)).default;
for (const name of process.argv[3] === 'all' ? Object.keys(K.roads) : process.argv[3].split(',')) {
  const [nm, a = 0, b = 1e9] = name.split(':'); const c = new THREE.CatmullRomCurve3(K.roads[nm].map(([x, y, z]) => new THREE.Vector3(x, y, z))); c.arcLengthDivisions = 20000;
  const N = Math.round(c.getLength() / 3), P = c.getSpacedPoints(N), S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z));
  const hd = P.map((p, i) => i ? Math.atan2(p.x - P[i - 1].x, p.z - P[i - 1].z) : 0);
  let g = 0, gj = [0], R = [1e9], nj = 0, nr = 0;
  for (let i = 4; i < P.length - 4; i++) { if (S[i] < +a || S[i] > +b) continue;
    g = Math.max(g, Math.abs((P[i].y - P[i - 1].y) / (S[i] - S[i - 1])));
    const ga = (P[i].y - P[i - 3].y) / (S[i] - S[i - 3]), gb = (P[i + 3].y - P[i].y) / (S[i + 3] - S[i]); if (Math.abs(gb - ga) > Math.abs(gj[0])) gj = [gb - ga, Math.round(S[i])]; if (Math.abs(gb - ga) > 0.03) nj++;
    let dh = hd[i + 3] - hd[i - 3]; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); const r = (S[i + 3] - S[i - 3]) / Math.max(1e-6, Math.abs(dh)); if (r < R[0]) R = [r, Math.round(S[i]), Math.round(P[i].x), Math.round(P[i].z)]; if (r < 60) nr++; }
  console.log(nm.padEnd(4), `${a}-${Math.min(b, Math.round(S.at(-1)))} m`, 'steepest', (g * 100).toFixed(1) + '%', '| worst grade change/9m', (gj[0] * 100).toFixed(1) + '% @' + gj[1], `(${nj} samples >3%)`, '| tightest R', Math.round(R[0]) + ' m @' + R.slice(1).join(','), `(${nr} samples <60 m)`);
}
