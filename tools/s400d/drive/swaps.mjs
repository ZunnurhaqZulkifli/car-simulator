// node swaps.mjs <entry.js | -> <out.json> [probe] [cam]  - [find, replace] pairs for drive.html: the CARS s400d entry
// (its comment and all) from entry.js - put after the A 45 S's, or swapped for the one already in the file (- : keep
// that one); `probe` adds window.__dbg (the model loader's locals, and snap: the model in car space as it loaded, the
// steering wheel's meshes tagged userData.sw - what score-s400d.js raycasts); `cam` lets ?dist= / ?pitch= move the
// chase camera. Without them the pairs are the real edit: ../../x3/drive/apply.mjs writes it
import fs from 'node:fs';
const [entry, out, ...opt] = process.argv.slice(2);
const html = fs.readFileSync(new URL('../../../public/drive.html', import.meta.url), 'utf8');
const A45_END = "    exhaustX: 0.52, exhaustBoth: true, // a pair of round tips at each end of the diffuser\n  },\n";
const a = html.search(/\n {2}\/\/ [^\n]*\n(?: {2}\/\/[^\n]*\n)* {2}s400d: \{/) + 1, b = html.indexOf('\n  },\n', a) + 6; // (its comment, then the entry)
const swaps = entry === '-' ? [] : a > 0 ? [[html.slice(a, b), fs.readFileSync(entry, 'utf8').replace(/\n?$/, '\n')]]
  : [[A45_END, A45_END + fs.readFileSync(entry, 'utf8').replace(/\n?$/, '\n')]];
if (opt.includes('probe')) {
  const SIZED = "dashAnchor.scale.setScalar((CAR.steering.size ?? 0.36) * at.distanceTo(EYE) / 1100); // about as wide, to the eye, as the model's own cluster\n";
  swaps.push([SIZED, SIZED + 'swMeshes.forEach(m => m.userData.sw = 1); window.__dbg = { THREE, root, parts, pivots, pivot, EYE: EYE.clone(), wheelAt, swMeshes, steeringWheel, dashAnchor, hit, look, body, car, modelReverse, modelTail, modelHead, snap: root.clone(true) };\n']);
}
if (opt.includes('cam')) swaps.push(['let PITCH = pitchOf(), CAM_DIST = camSet.dist;', 'let PITCH = query.has(\'pitch\') ? +query.get(\'pitch\') : pitchOf(), CAM_DIST = +(query.get(\'dist\') ?? camSet.dist);']);
fs.writeFileSync(out, JSON.stringify(swaps));
