// node prep-actros.mjs <fuel_truck.glb> <out.glb> <work dir> - simonthedigger's Sketchfab "Fuel Truck" (CC BY 4.0): an
// MP1 Actros 4x2 tractor and a tandem-axle Shell tank semi-trailer in one model, for drive.html (CARS.actros). Prep
// - bakes every node's transform into its vertices (the root's z-up -> y-up and 1/89.6 scale: the model is in metres,
//   14.80 m long) and moves the tractor's box to the origin: x and z centred on it, its tyres on y = 0. Nose-first (+z)
//   as built; nothing is mirrored;
// - splits the rig into two top-level nodes, `tractor` and `trailer` (drive.html hangs the trailer on its own hitch).
//   The two big merged meshes (the cab/tank atlas and the chassis/tank-livery mesh) are split by position-welded
//   connected pieces: a piece is the trailer's when it ends behind the cab's back wall (z < 30.6 in the source) and
//   either sits above the fifth wheel's top (y > -1.42) or reaches back past the tractor's frame end (z < 27.0); the
//   pump cabinet and hose reel mesh is all trailer, the windows all tractor, the wheels by their axle;
// - names the parts by role: tractor body_N, glass_1, head_lights_1, tail_lights_1, wheel_tyre_N (each tyre + rim);
//   trailer trailer_N, trailer_tail_1, trailer_wheel_N;
// - the lamps: both emissive maps are baked fully lit (head lamps, amber markers, the tail bars), so the body materials
//   lose their glow; the head lamp units get a copy of the atlas with only the white glass left in its glow map, dark
//   (emissive 0) until drive.html lights them; the two red tail bars (tractor frame end, trailer rear) and the trailer's
//   small rear lamps share a copy with only the red left (drive.html scales it: dim, lights, braking); amber stays dark;
// - paints out the four stray "VOLVO" labels in the atlas (copies of the plain grey beside each);
// - drops the tangents and the second UV set (no material reads them) and keeps only the vertices each part uses;
// - builds the cab's inside, which the model doesn't have (cab.mjs: dash, binnacle, the wheel that turns, seats, lining),
//   dropping the model's two seat blocks for it.
// Prints the measurements the CARS entry takes. <work dir> gets the extracted / keyed textures.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { readGlb, writeGlb, accessor, meshNodes } from '../../rs6/drive/glb.mjs';
import { cabInterior } from './cab.mjs';

const [src, out, work] = process.argv.slice(2);
if (!work) throw new Error('usage: prep-actros.mjs <src.glb> <out.glb> <work dir>');
fs.mkdirSync(work, { recursive: true });
const { json, bin } = readGlb(src);
const mn = meshNodes(json, bin), byNode = new Map(mn.map(n => [n.node, n]));
const nodeOf = name => { const i = json.nodes.findIndex(n => n.name === name); if (i < 0) throw new Error('no node ' + name); return byNode.get(i); };

// ---- textures: the source images, the atlas without its VOLVO labels, the keyed glow maps ----
const imgBytes = json.images.map(im => { const bv = json.bufferViews[im.bufferView]; return bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength); });
const texImage = t => json.textures[t].source;
const atlas = texImage(json.materials.find(m => m.name === 'final1').pbrMetallicRoughness.baseColorTexture.index);
const atlasGlow = texImage(json.materials.find(m => m.name === 'final1').emissiveTexture.index);
const chassisGlow = texImage(json.materials.find(m => m.name === 'Material.003').emissiveTexture.index);
const file = n => `${work}/${n}.png`;
fs.writeFileSync(file('atlas'), imgBytes[atlas]); fs.writeFileSync(file('atlas-glow'), imgBytes[atlasGlow]); fs.writeFileSync(file('chassis-glow'), imgBytes[chassisGlow]);
const mk = args => execFileSync('magick', args, { stdio: ['ignore', 'ignore', 'inherit'] });
// the labels sit on plain grey: each is covered with the same-size patch just beside it
mk([file('atlas'), ...[[22, 541, 880, 515], [24, 582, 880, 608], [24, 359, 996, 330], [24, 643, 996, 617]].flatMap(([w, x, y, from]) =>
  ['(', file('atlas'), '-crop', `${w}x92+${from}+${y}`, '+repage', ')', '-geometry', `+${x}+${y}`, '-composite']), '-strip', file('atlas-clean')]);
// glow maps at 1024 (lamps only): the head lamps' white glass (no colour), the tail bars' red
mk([file('atlas-glow'), '-resize', '1024x1024', '-fx', '(max(r,max(g,b))-min(r,min(g,b)))>0.22 ? 0 : u', '-strip', file('head-glow')]);
mk([file('chassis-glow'), '-resize', '1024x1024', '-fx', '(r>0.25 && g<0.55*r && b<0.55*r) ? u : 0', '-strip', file('tail-glow')]);

// ---- every source mesh's triangles, sorted into output parts ----
const parts = new Map(); // name -> { group, mat (source material index or a new name), tris: [[node, t]] }
const put = (group, name, mat, node, t) => { let p = parts.get(name); if (!p) parts.set(name, p = { group, name, mat, tris: [] }); p.tris.push([node, t]); };
const box = () => [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
const grow = (b, pos, v) => { for (let a = 0; a < 3; a++) { b[a] = Math.min(b[a], pos[v * 3 + a]); b[a + 3] = Math.max(b[a + 3], pos[v * 3 + a]); } };
// position-welded connected pieces of a node: piece id per triangle, and each piece's box
function pieces(n) {
  const p = n.prims[0], nv = p.pos.length / 3, par = Array.from({ length: nv }, (_, i) => i), key = new Map();
  const f = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
  for (let v = 0; v < nv; v++) { const k = [0, 1, 2].map(a => Math.round(p.pos[v * 3 + a] * 1e4)).join(); if (key.has(k)) par[f(v)] = f(key.get(k)); else key.set(k, v); }
  for (let t = 0; t < p.idx.length; t += 3) { const a = f(p.idx[t]); par[f(p.idx[t + 1])] = a; par[f(p.idx[t + 2])] = a; }
  const boxes = new Map(), of = [];
  for (let t = 0; t < p.idx.length; t += 3) { const r = f(p.idx[t]); if (!boxes.has(r)) boxes.set(r, box()); for (let k = 0; k < 3; k++) grow(boxes.get(r), p.pos, p.idx[t + k]); of.push(r); }
  return { of, boxes };
}
const trailerPiece = b => b[5] < 30.6 && (b[1] > -1.42 || b[2] < 27.0); // (source metres: see the header)
const cabSeat = b => b[3] - b[0] < 0.7 && Math.abs(b[0] + b[3]) < 1.8 && b[1] > -1.0 && b[4] < 0.1 && b[2] > 31.9 && b[5] < 32.7; // the model's two seat blocks (cab.mjs builds seats)
const uvOf = n => accessor(json, bin, n.prims[0].prim.attributes.TEXCOORD_0);
const centroid = (n, t) => { const p = n.prims[0]; return [0, 1, 2].map(a => (p.pos[p.idx[t] * 3 + a] + p.pos[p.idx[t + 1] * 3 + a] + p.pos[p.idx[t + 2] * 3 + a]) / 3); };
const uvAt = (n, uv, t) => { const p = n.prims[0]; return [0, 1].map(a => (uv[p.idx[t] * 2 + a] + uv[p.idx[t + 1] * 2 + a] + uv[p.idx[t + 2] * 2 + a]) / 3 * 2048); };
const inBox = ([u, v], [u0, v0, u1, v1]) => u >= u0 && u <= u1 && v >= v0 && v <= v1;
const matIx = name => json.materials.findIndex(m => m.name === name);

{ // the cab / tank atlas: tractor, trailer, and the head lamp units on the cab's front face
  const n = nodeOf('Cube.004_final1_0'), { of, boxes } = pieces(n), uv = uvOf(n), mat = matIx('final1');
  const HEAD = [[40, 28, 176, 173], [767, 28, 904, 173]]; // the two units in the atlas (px of 2048)
  for (let t = 0, k = 0; t < n.prims[0].idx.length; t += 3, k++) {
    if (trailerPiece(boxes.get(of[k]))) { put('trailer', 'trailer_1', mat, n, t); continue; }
    if (cabSeat(boxes.get(of[k]))) continue;
    const c = centroid(n, t), w = uvAt(n, uv, t);
    put('tractor', c[2] > 33.1 && HEAD.some(b => inBox(w, b)) ? 'head_lights_1' : 'body_1', c[2] > 33.1 && HEAD.some(b => inBox(w, b)) ? 'lamp_head' : mat, n, t);
  }
}
{ // the chassis / tank livery mesh: tractor, trailer, and the red tail bars (both in one strip of its map)
  const n = nodeOf('Circle.010_Material.003_0'), { of, boxes } = pieces(n), uv = uvOf(n), mat = matIx('Material.003');
  const TAIL = [[1700, 836, 2036, 938], [300, 900, 366, 948]]; // the two bars; the trailer's small lamps under its rear
  for (let t = 0, k = 0; t < n.prims[0].idx.length; t += 3, k++) {
    const trailer = trailerPiece(boxes.get(of[k])), tail = TAIL.some(b => inBox(uvAt(n, uv, t), b)) && (trailer ? centroid(n, t)[2] < 19.3 : centroid(n, t)[2] < 27.8);
    if (trailer) put('trailer', tail ? 'trailer_tail_1' : 'trailer_3', tail ? 'lamp_tail' : mat, n, t);
    else put('tractor', tail ? 'tail_lights_1' : 'body_2', tail ? 'lamp_tail' : mat, n, t);
  }
}
{ const n = nodeOf('Circle.003_final3_0'); for (let t = 0; t < n.prims[0].idx.length; t += 3) put('trailer', 'trailer_2', matIx('final3'), n, t); } // pump cabinet, hose reel
{ const n = nodeOf('Cube.071_glass_0'); for (let t = 0; t < n.prims[0].idx.length; t += 3) put('tractor', 'glass_1', matIx('glass'), n, t); }
// the wheels: one tyre + rim per mesh; the tractor's two axles ahead of z 26, the trailer's tandem behind
const wheelNodes = mn.filter(n => /^Circle\.0(0[0-2]|0[4-9]|1[1-7])_/.test(n.name)).map(n => { const b = box(); for (let v = 0; v < n.prims[0].pos.length / 3; v++) grow(b, n.prims[0].pos, v); return { n, b, z: (b[2] + b[5]) / 2, x: (b[0] + b[3]) / 2 }; })
  .sort((a, b) => b.z - a.z || b.x - a.x);
if (wheelNodes.length !== 14) throw new Error('expected 14 wheels, found ' + wheelNodes.length);
let nT = 0, nR = 0;
for (const w of wheelNodes) {
  const tractor = w.z > 26, name = tractor ? `wheel_tyre_${++nT}` : `trailer_wheel_${++nR}`;
  for (let t = 0; t < w.n.prims[0].idx.length; t += 3) put(tractor ? 'tractor' : 'trailer', name, w.n.prims[0].prim.material, w.n, t);
}

// ---- the frame: the tractor's box centred, its tyres on the ground ----
const tb = box();
for (const p of parts.values()) if (p.group === 'tractor') for (const [n, t] of p.tris) for (let k = 0; k < 3; k++) grow(tb, n.prims[0].pos, n.prims[0].idx[t + k]);
const shift = [-(tb[0] + tb[3]) / 2, -tb[1], -(tb[2] + tb[5]) / 2];

// ---- write: materials, textures, one node per part under its group ----
const outJson = { asset: { ...json.asset, generator: 'tools/actros/drive/prep-actros.mjs', copyright: 'Fuel Truck by simonthedigger (https://sketchfab.com/abdullahjavedyo90), CC BY 4.0' },
  extensionsUsed: json.extensionsUsed, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [], textures: [], images: [], samplers: json.samplers, accessors: [], bufferViews: [], buffers: [] };
const chunks = []; let size = 0;
const addView = (buf, target) => { while (size % 4) { chunks.push(Buffer.alloc(1)); size++; } outJson.bufferViews.push({ buffer: 0, byteOffset: size, byteLength: buf.length, ...(target ? { target } : {}) }); chunks.push(buf); size += buf.length; return outJson.bufferViews.length - 1; };
const images = json.images.map((im, i) => i === atlas ? fs.readFileSync(file('atlas-clean')) : imgBytes[i]);
images.forEach((b, i) => outJson.images.push({ mimeType: 'image/png', bufferView: addView(b) }));
outJson.textures = json.textures.map(t => ({ sampler: t.sampler, source: t.source }));
const addTex = name => { outJson.images.push({ name, mimeType: 'image/png', bufferView: addView(fs.readFileSync(file(name))) }); outJson.textures.push({ sampler: 0, source: outJson.images.length - 1 }); return outJson.textures.length - 1; };
const unlit = m => { const c = JSON.parse(JSON.stringify(m)); delete c.emissiveTexture; delete c.emissiveFactor; return c; };
outJson.materials = json.materials.map(unlit); // the body's baked lamp glow goes; the lamps get their own below
const newMat = (from, name, glowTex, factor) => { outJson.materials.push({ ...unlit(json.materials[matIx(from)]), name, emissiveTexture: { index: glowTex }, emissiveFactor: factor }); return outJson.materials.length - 1; };
const MAT = { lamp_head: newMat('final1', 'lamp_head', addTex('head-glow'), [0, 0, 0]), lamp_tail: newMat('Material.003', 'lamp_tail', addTex('tail-glow'), [1, 1, 1]) };

const floatAcc = (arr, type) => { const n = type === 'VEC3' ? 3 : 2, f = Float32Array.from(arr), mn0 = [], mx0 = [];
  for (let a = 0; a < n; a++) { let lo = Infinity, hi = -Infinity; for (let i = a; i < f.length; i += n) { lo = Math.min(lo, f[i]); hi = Math.max(hi, f[i]); } mn0.push(lo); mx0.push(hi); }
  outJson.accessors.push({ bufferView: addView(Buffer.from(f.buffer), 34962), componentType: 5126, count: f.length / n, type, ...(type === 'VEC3' ? { min: mn0, max: mx0 } : {}) }); return outJson.accessors.length - 1; };
const groups = { tractor: { name: 'tractor', children: [] }, trailer: { name: 'trailer', children: [] } };
const normalsOf = new Map(), uvsOf = new Map();
const report = {};
for (const p of parts.values()) {
  const remap = new Map(), pos = [], nrm = [], uv = [], idx = [];
  for (const [n, t] of p.tris) {
    if (!normalsOf.has(n)) normalsOf.set(n, accessor(json, bin, n.prims[0].prim.attributes.NORMAL)), uvsOf.set(n, accessor(json, bin, n.prims[0].prim.attributes.TEXCOORD_0));
    const N = normalsOf.get(n), U = uvsOf.get(n), m = n.wm;
    for (let k = 0; k < 3; k++) {
      const v = n.prims[0].idx[t + k], key = n.node * 1e7 + v;
      if (!remap.has(key)) {
        remap.set(key, pos.length / 3);
        for (let a = 0; a < 3; a++) pos.push(n.prims[0].pos[v * 3 + a] + shift[a]);
        const q = [0, 1, 2].map(a => m[a] * N[v * 3] + m[4 + a] * N[v * 3 + 1] + m[8 + a] * N[v * 3 + 2]), l = Math.hypot(...q) || 1;
        nrm.push(q[0] / l, q[1] / l, q[2] / l);
        uv.push(U[v * 2], U[v * 2 + 1]);
      }
      idx.push(remap.get(key));
    }
  }
  const big = pos.length / 3 > 65535, ib = big ? Uint32Array.from(idx) : Uint16Array.from(idx);
  outJson.accessors.push({ bufferView: addView(Buffer.from(ib.buffer), 34963), componentType: big ? 5125 : 5123, count: idx.length, type: 'SCALAR' });
  const ix = outJson.accessors.length - 1;
  outJson.meshes.push({ name: p.name, primitives: [{ attributes: { POSITION: floatAcc(pos, 'VEC3'), NORMAL: floatAcc(nrm, 'VEC3'), TEXCOORD_0: floatAcc(uv, 'VEC2') }, indices: ix, material: typeof p.mat === 'string' ? MAT[p.mat] : p.mat }] });
  outJson.nodes.push({ name: p.name, mesh: outJson.meshes.length - 1 });
  groups[p.group].children.push(outJson.nodes.length - 1);
  const b = box(); for (let v = 0; v < pos.length / 3; v++) grow(b, pos, v);
  report[p.name] = { tris: idx.length / 3, box: b.map(x => +x.toFixed(3)) };
}
// the cab's inside (cab.mjs: the model has none), plain colours, on the tractor
const cabMat = {};
for (const c of cabInterior()) {
  cabMat[c.mat] ??= (outJson.materials.push({ name: 'cab_' + c.mat, doubleSided: true, pbrMetallicRoughness: { baseColorFactor: [...c.color, 1], metallicFactor: c.metal, roughnessFactor: c.rough } }), outJson.materials.length - 1);
  const big = c.pos.length / 3 > 65535, ib = big ? Uint32Array.from(c.idx) : Uint16Array.from(c.idx);
  outJson.accessors.push({ bufferView: addView(Buffer.from(ib.buffer), 34963), componentType: big ? 5125 : 5123, count: c.idx.length, type: 'SCALAR' });
  const ix = outJson.accessors.length - 1;
  outJson.meshes.push({ name: c.name, primitives: [{ attributes: { POSITION: floatAcc(c.pos, 'VEC3'), NORMAL: floatAcc(c.nrm, 'VEC3') }, indices: ix, material: cabMat[c.mat] }] });
  outJson.nodes.push({ name: c.name, mesh: outJson.meshes.length - 1 });
  groups.tractor.children.push(outJson.nodes.length - 1);
  const b = box(); for (let v = 0; v < c.pos.length / 3; v++) grow(b, c.pos, v);
  report[c.name] = { tris: c.idx.length / 3, box: b.map(x => +x.toFixed(3)) };
}
for (const g of Object.values(groups)) { outJson.nodes.push(g); outJson.scenes[0].nodes.push(outJson.nodes.length - 1); }
outJson.buffers.push({ byteLength: size });
writeGlb(out, outJson, Buffer.concat(chunks));

// ---- what the CARS entry takes (car space: metres, the tractor's box centred, front +z) ----
const at = (x, y, z) => [x + shift[0], y + shift[1], z + shift[2]].map(v => +v.toFixed(3));
const span = re => { const b = box(); for (const [k, r] of Object.entries(report)) if (re.test(k)) for (let a = 0; a < 3; a++) { b[a] = Math.min(b[a], r.box[a]); b[a + 3] = Math.max(b[a + 3], r.box[a + 3]); } return b.map(x => +x.toFixed(3)); };
const axleZ = re => { const zs = Object.entries(report).filter(([k]) => re.test(k)).map(([, r]) => (r.box[2] + r.box[5]) / 2); return [...new Set(zs.map(z => z.toFixed(2)))].map(Number); };
const tractor = span(/^(body|glass|head|tail|wheel)/), trailer = span(/^trailer/), front = axleZ(/^wheel_tyre_[12]$/)[0], rear = axleZ(/^wheel_tyre_[3-6]$/)[0];
const tyre = report.wheel_tyre_1.box, tw = span(/^trailer_wheel/);
console.log(JSON.stringify({
  tractor: { length: +(tractor[5] - tractor[2]).toFixed(3), width: +(tractor[3] - tractor[0]).toFixed(3), height: tractor[4], box: tractor },
  wheelbase: +(front - rear).toFixed(3), frontAxle: front, rearAxle: rear, tyreR: +((tyre[4] - tyre[1]) / 2).toFixed(3),
  kingpin: at(0, -1.39, 29.135), // the pin's middle (x, z) on the fifth wheel's top plate (y): where the trailer pivots
  trailer: { box: trailer, length: +(trailer[5] - trailer[2]).toFixed(3), axles: axleZ(/^trailer_wheel/), wheelsMinY: tw[1] },
  parts: Object.fromEntries(Object.entries(report).map(([k, r]) => [k, r.tris])),
}, null, 1));
