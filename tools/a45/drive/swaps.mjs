// node swaps.mjs <entry.js | -> <out.json> [probe] [cam]  - [find, replace] pairs for drive.html: the CARS a45 entry (its
// comment and all) from entry.js - put after the X3's, or swapped for the one already in the file (- : keep that one) -
// and the opt-in `steering.tilt` (the rim's centre and lean fitted in prep: drive.html's ring search, which counts
// points 15-20 cm from a centre, climbs 3 cm up the AMG wheel's button panels and would turn it off-centre);
// `probe` adds window.__dbg (the model loader's locals, and snap: the model in car space as it loaded, the steering
// wheel's meshes tagged userData.sw - what score-a45.js raycasts); `cam` lets ?dist= / ?pitch= move the chase camera.
// Without them the pairs are the real edit: ../../x3/drive/apply.mjs writes it
import fs from 'node:fs';
const [entry, out, ...opt] = process.argv.slice(2);
const html = fs.readFileSync(new URL('../../../public/drive.html', import.meta.url), 'utf8');
const X3_END = "    arrows: [40.86, 61.32, 23.81], // over the OS7 display's own arrow telltales\n  },\n";
const a = html.search(/\n {2}\/\/ [^\n]*\n(?: {2}\/\/[^\n]*\n)* {2}a45: \{/) + 1, b = html.indexOf('\n  },\n', a) + 6; // (its comment, then the entry)
const swaps = entry === '-' ? [] : a > 0 ? [[html.slice(a, b), fs.readFileSync(entry, 'utf8').replace(/\n?$/, '\n')]]
  : [[X3_END, X3_END + fs.readFileSync(entry, 'utf8').replace(/\n?$/, '\n')]];
const SEARCHED = '    for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) for (let d = -4; d <= 4; d++) tryRim(seed.y + i * 0.005, seed.z + j * 0.005, a0 + d * Math.PI / 360);\n';
const DOC = "`depth`: how far behind the rim what turns reaches, 0.05 m; ";
if (!html.includes('CAR.steering.tilt')) swaps.push([SEARCHED, SEARCHED + '    if (CAR.steering.tilt !== undefined) Object.assign(rim, { cy: seed.y, cz: seed.z, a: -CAR.steering.tilt * Math.PI / 180 }); // fitted in prep: near is the centre\n'],
  [DOC, DOC + "`tilt`: the rim's lean back in degrees, fitted in prep with `near` as its centre - no search, for a rim whose ring the search can't pick out; "]);
if (opt.includes('probe')) {
  const SIZED = "dashAnchor.scale.setScalar((CAR.steering.size ?? 0.36) * at.distanceTo(EYE) / 1100); // about as wide, to the eye, as the model's own cluster\n";
  swaps.push([SIZED, SIZED + 'swMeshes.forEach(m => m.userData.sw = 1); window.__dbg = { THREE, root, parts, pivots, pivot, EYE: EYE.clone(), wheelAt, swMeshes, steeringWheel, dashAnchor, hit, look, body, car, modelReverse, modelTail, modelHead, snap: root.clone(true) };\n']);
}
if (opt.includes('cam')) swaps.push(['let PITCH = pitchOf(), CAM_DIST = camSet.dist;', 'let PITCH = query.has(\'pitch\') ? +query.get(\'pitch\') : pitchOf(), CAM_DIST = +(query.get(\'dist\') ?? camSet.dist);']);
fs.writeFileSync(out, JSON.stringify(swaps));
