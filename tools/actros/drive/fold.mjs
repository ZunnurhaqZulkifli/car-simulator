// node fold.mjs <prepped glb> (ANGLES=90,100,... degrees) - how far the rig folds before trailer meets tractor:
// trailer vs tractor at each fold: the tractor's parts (not wheels) as x-extents per 10 cm height band x 10 cm length slice;
// a turned trailer vertex inside one is a clash. Prints the deepest clash and where, per fold angle
import { readGlb, meshNodes } from '../../rs6/drive/glb.mjs';
const { json, bin } = readGlb(process.argv[2]);
const groups = Object.fromEntries(json.nodes.filter(n => n.children && !n.mesh).map(n => [n.name, new Set(n.children)]));
const mn = meshNodes(json, bin), K = [0, 0.917, -1.322], key = (y, z) => Math.floor(y / 0.1) + ',' + Math.floor(z / 0.1), occ = new Map();
for (const n of mn) if (groups.tractor.has(n.node) && !/wheel/.test(n.name)) for (let v = 0; v < n.prims[0].pos.length; v += 3) {
  const [x, y, z] = n.prims[0].pos.slice(v, v + 3); if (y < 0.95) continue; // (under the trailer's frame: it passes over)
  const k = key(y, z), o = occ.get(k) || [Infinity, -Infinity]; o[0] = Math.min(o[0], x); o[1] = Math.max(o[1], x); occ.set(k, o);
}
const tr = [];
for (const n of mn) if (groups.trailer.has(n.node) && !/wheel/.test(n.name)) for (let v = 0; v < n.prims[0].pos.length; v += 3) { const [x, y, z] = n.prims[0].pos.slice(v, v + 3); if (y >= 0.95 && z > K[2] - 3) tr.push([x, y, z]); }
for (const g of (process.env.ANGLES || "60,70,80,90,95,100,110").split(",").map(Number)) {
  const a = g * Math.PI / 180; let deep = 0, at = null;
  for (const [x, y, z] of tr) { const dx = x - K[0], dz = z - K[2], rx = dx * Math.cos(a) + dz * Math.sin(a), rz = K[2] - dx * Math.sin(a) + dz * Math.cos(a);
    for (const s of [1, -1]) { const o = occ.get(key(y, rz)); const px = s * rx; if (o && px > o[0] && px < o[1]) { const d = Math.min(px - o[0], o[1] - px); if (d > deep) deep = d, at = [+px.toFixed(2), +y.toFixed(2), +rz.toFixed(2)]; } } }
  console.log('fold', g, 'deepest clash', deep.toFixed(2), 'm at', JSON.stringify(at));
}
