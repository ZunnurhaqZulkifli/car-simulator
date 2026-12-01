// node prep-s400d.mjs <mercedes-_benz_s-class_mk6w222_hq_interior.glb> <out.glb> <work dir>  - Nieve5677's "Mercedes-Benz
// S-class (Mk6)(W222) HQ Interior" (Sketchfab, CC BY 4.0; a Humster3D-style model, its plates read HUMSTER3D) for
// drive.html. One Sketchfab export: 176 meshes Object_2..177 under a holder, each one material, 21 plain materials (no
// textures), 3.28M triangles with the whole cabin (macchiato leather, wood, the W222 widescreen as two grey quads). The
// pre-facelift W222 short wheelbase, left-hand drive (kept: nothing is mirrored), white, 19" 15-spoke turbine wheels.
// The Sketchfab root lays it on its back (length along y, z up): a root turn of -90 deg about x stands it up nose-first.
// Prep
// - names every part by role (paint_N, glass_N, lens_N, wheel_rim_N, wheel_tyre_N, wheel_disc_N, body_caliper_N,
//   head_lights_N, tail_lights_N, reverse_lights_N, mirror_lights_N, cabin_steering_N, cabin_N inside, body_N outside),
//   one primitive per node, so drive.html's "material|node|parent" ids are these names. Cut out of the merged meshes:
//   - the wheels by cylinder: a triangle whose 3 corners lie inside one tyre's cylinder goes to that role by material -
//     tyre, rim (the 15 spokes), disc, the chrome star caps (rim_2) - and spins; the black calipers stay;
//   - the steering wheel by its rim's circle fit (the wood-and-leather rim): everything inside its disc (the stalks, the
//     dash's black and its two leather pieces that reach into the disc not), shrunk to a real W222 wheel's size
//     (SW_SCALE) and, with the rest of its mesh (the column's shroud), moved RAISE - down, so the whole widescreen shows
//     over the rim from the seat drive.html derives from it (EYE_UP over the wheel); steering.near is printed;
// - lamps: the headlamps' LED eyebrow and lower torch strips head_lights_1 (lit white, as the W222's DRLs), the projector
//   bowls head_lights_2 (dark until drive.html lights the headlamps); the tail lamps' red LED fins tail_lights_1 and their
//   red outer lens tail_lights_2 (emissives drive.html scales: dim, lights, braking), not the bumper reflectors; the white
//   foot of each tail lamp's housing reverse_lights_1; the mirror caps' clear signal strips mirror_lights_1;
// - the widescreen: its driver quad black (the live cluster goes there), the centre one a dim screen;
// - materials for three r182 (everything came metal 0, roughness 0.75-0.97): Obsidian Black metallic paint (CARS paint /
//   paintMat repaint it in drive.html too), bright silver painted rims, real chrome, gloss black trim outside and satin
//   black inside, a darker mirror, glossier wood; black and chrome that serve both outside and in are split by where they
//   are seen (what the chase camera sees with the windows made opaque is outside);
// - cuts what no drive.html camera can see (tools/x3/drive/vis.html: the chase camera all round at every pitch and
//   distance, the in-car eye every way, each triangle in its own id colour; kept: what any view saw plus its neighbours) -
//   engine bay, underbody, door and seat insides - and merges each role's pieces into one primitive;
// - simplifies each primitive (tools/f80/drive/simplify.mjs: collapses that move no surface and turn no normal more than
//   SIMP allows - tight on the paint and near the driver, looser on the far cabin and the clear lenses; borders, creases
//   and the bounds stay) and keeps only the vertices it uses. Same bytes every run.
// <work dir> gets stage-a.glb (roles, before the cut). STOP=a ends there.
import fs from 'node:fs';
import { readGlb, writeGlb, accessor, meshNodes, mul, local } from '../../rs6/drive/glb.mjs';
import { runVis } from '../../x3/drive/run.mjs';
import { simplify } from '../../f80/drive/simplify.mjs';

const [src, out, work] = process.argv.slice(2);
if (!work) throw new Error('usage: prep-s400d.mjs <src.glb> <out.glb> <work dir>');
fs.mkdirSync(work, { recursive: true });
const LENGTH = 5.125; // the W222 SWB facelift's, as drive.html scales it (the model's axles land 3.072 apart, the car's 3.035)

// ======== stage a: roles ========
const { json, bin } = readGlb(src);
if (json.meshes.length !== 176 || json.nodes[1]?.children?.length !== 176) throw new Error('not the expected Mercedes-Benz S-class (W222) export');
const holder = json.nodes[1]; // every mesh is a child of it, with no transform of its own
holder.name = 'mercedes_s_w222';
for (const c of holder.children) if (['matrix', 'translation', 'rotation', 'scale'].some(k => json.nodes[c][k])) throw new Error('a part has its own transform');
json.nodes.push({ name: 's400d', rotation: [-Math.SQRT1_2, 0, 0, Math.SQRT1_2], children: json.scenes[0].nodes }); // stood up, nose-first
json.scenes[0].nodes = [json.nodes.length - 1];
const mn = meshNodes(json, bin), byName = new Map(mn.map(n => [n.name, n]));
const B = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
for (const n of mn) for (let v = 0, p = n.prims[0].pos; v < p.length; v += 3) for (let k = 0; k < 3; k++) { B[k] = Math.min(B[k], p[v + k]); B[k + 3] = Math.max(B[k + 3], p[v + k]); }
const K = LENGTH / (B[5] - B[2]);
// car space as drive.html makes it: metres, centred, tyres on the ground. Per part: its corners there, once
for (const n of mn) { const p = n.prims[0].pos, c = new Float64Array(p.length);
  for (let v = 0; v < p.length; v += 3) { c[v] = (p[v] - (B[0] + B[3]) / 2) * K; c[v + 1] = (p[v + 1] - B[1]) * K; c[v + 2] = (p[v + 2] - (B[2] + B[5]) / 2) * K; }
  n.car = c; n.idx = n.prims[0].idx; n.mat = json.materials[n.prims[0].prim.material].name; n.tris = n.idx.length / 3; }
const part = name => { const n = byName.get(name); if (!n) throw new Error('no ' + name); return n; };
const corner = (n, t, i) => { const v = n.idx[t * 3 + i] * 3; return [n.car[v], n.car[v + 1], n.car[v + 2]]; };
const centroid = (n, t) => [0, 1, 2].map(k => (corner(n, t, 0)[k] + corner(n, t, 1)[k] + corner(n, t, 2)[k]) / 3);
const inBox = ([x0, x1, y0, y1, z0, z1]) => (n, t) => { const [x, y, z] = centroid(n, t), ax = Math.abs(x); return ax >= x0 && ax <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1; };

// every triangle gets one group (its final node); unassigned ones are 'rest:<material>' (outside or cabin: decided by the
// visibility pass); DROP = gone
const DROP = '-';
const groupOf = new Map(mn.map(n => [n.name, new Array(n.tris).fill(null)]));
const assign = (name, test, group) => { const n = part(name), g = groupOf.get(name); let c = 0;
  for (let t = 0; t < n.tris; t++) if (g[t] === null && test(n, t)) { g[t] = group; c++; } return c; };
const counts = {};
const all = () => true;

// ---- the steering wheel: its rim fitted on the wood-and-leather mesh (rim and hub back) ----
const fit = R => { // plane (PCA) + circle (Kasa) in it
  const c = [0, 1, 2].map(i => R.reduce((s, q) => s + q[i], 0) / R.length), Mx = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const q of R) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) Mx[i][j] += (q[i] - c[i]) * (q[j] - c[j]);
  const tr = Mx[0][0] + Mx[1][1] + Mx[2][2]; let N = [0, 0.3, 1];
  for (let t = 0; t < 300; t++) { const b = Mx.map((row, i) => tr * N[i] - row[0] * N[0] - row[1] * N[1] - row[2] * N[2]), l = Math.hypot(...b); N = b.map(x => x / l); }
  if (N[2] < 0) N = N.map(x => -x);
  const U = [1, 0, 0].map((x, i) => x - N[0] * N[i]), ul = Math.hypot(...U); for (let i = 0; i < 3; i++) U[i] /= ul;
  const V = [N[1] * U[2] - N[2] * U[1], N[2] * U[0] - N[0] * U[2], N[0] * U[1] - N[1] * U[0]];
  const uv = R.map(q => { const d = q.map((x, i) => x - c[i]); return [d[0] * U[0] + d[1] * U[1] + d[2] * U[2], d[0] * V[0] + d[1] * V[1] + d[2] * V[2]]; });
  let su = 0, sw = 0, suu = 0, sww = 0, suw = 0, suz = 0, swz = 0, sz = 0; const m = uv.length;
  for (const [u, w] of uv) { const z = u * u + w * w; su += u; sw += w; suu += u * u; sww += w * w; suw += u * w; suz += u * z; swz += w * z; sz += z; }
  const A = [[suu, suw, su, suz], [suw, sww, sw, swz], [su, sw, m, sz]];
  for (let i = 0; i < 3; i++) { let pv = i; for (let k = i + 1; k < 3; k++) if (Math.abs(A[k][i]) > Math.abs(A[pv][i])) pv = k; [A[i], A[pv]] = [A[pv], A[i]]; for (let k = 0; k < 3; k++) if (k !== i) { const ff = A[k][i] / A[i][i]; for (let j = i; j < 4; j++) A[k][j] -= ff * A[i][j]; } }
  const cu = A[0][3] / A[0][0] / 2, cw = A[1][3] / A[1][1] / 2, rad = Math.sqrt(A[2][3] / A[2][2] + cu * cu + cw * cw);
  return { C: c.map((x, i) => x + cu * U[i] + cw * V[i]), N, rad, rms: Math.sqrt(uv.reduce((s, [u, w]) => s + (Math.hypot(u - cu, w - cw) - rad) ** 2, 0) / m), m };
};
const hr = (q, r) => { const d = q.map((x, i) => x - r.C[i]), h = d[0] * r.N[0] + d[1] * r.N[1] + d[2] * r.N[2]; return [h, Math.sqrt(Math.max(0, d[0] ** 2 + d[1] ** 2 + d[2] ** 2 - h * h))]; };
let rim;
{ const n = part('Object_108'), SEED = [0.39, 0.8, 0.6], P = []; // (interior_fourth: the rim's wood and leather, and the hub's back)
  for (const v of new Set(n.idx)) { const q = [n.car[v * 3], n.car[v * 3 + 1], n.car[v * 3 + 2]]; if (Math.hypot(...q.map((x, i) => x - SEED[i])) < 0.26) P.push(q); }
  rim = fit(P); // the whole wheel: its plane and centre
  const rs = P.map(q => hr(q, rim)[1]), far = Math.max(...rs);
  rim = fit(P.filter((q, i) => rs[i] > 0.8 * far)); // the outer ring
  for (let it = 0; it < 8; it++) rim = fit(P.filter(q => { const [h, r] = hr(q, rim); return Math.abs(h) < 0.03 && Math.abs(r - rim.rad) < 0.03; })); // the grip's centreline
  console.log(`rim fit: centre ${rim.C.map(x => x.toFixed(4))} axis ${rim.N.map(x => x.toFixed(4))} tilt ${(Math.atan2(-rim.N[1], rim.N[2]) * 180 / Math.PI).toFixed(1)}° r ${rim.rad.toFixed(4)} rms ${rim.rms.toFixed(4)} (${rim.m} pts)`);
}
// what turns: inside the wheel's disc, from WFRONT in front of the rim's plane to WBACK behind it (the hub's back); the
// column shroud and the stalks (Object_99, _102) start further back or outside the rim and stay
const WFRONT = 0.07, WBACK = 0.08;
const inWheel = (n, t) => [0, 1, 2].every(i => { const [h, r] = hr(corner(n, t, i), rim); return h > -WFRONT && h < WBACK && r < rim.rad + 0.035; });
counts.steering = {};
{ let k = 0; const near = n => { for (let v = 0; v < n.car.length; v += 3) if (Math.hypot(n.car[v] - rim.C[0], n.car[v + 1] - rim.C[1], n.car[v + 2] - rim.C[2]) < rim.rad + 0.05) return true; return false; };
  for (const n of mn) if (!['Object_99', 'Object_102', 'Object_141', 'Object_146'].includes(n.name) && /^(interior_|chrome)/.test(n.mat) && near(n)) {
    const c = assign(n.name, inWheel, `cabin_steering_${{ interior_fourth: 1, interior_third: 2, chrome: 3 }[n.mat] ?? (() => { throw new Error('steering: ' + n.mat); })()}`); if (c) counts.steering[n.name] = c; } } // rim + hub back, airbag + lower spoke, trim + buttons + star

counts.column = assign('Object_108', all, 'cabin_column_1'); // the rest of the rim's mesh: the column's leather shroud (it goes down with the wheel)

// ---- the wheels: each tyre's cylinder from the tyre meshes ----
const TYRES = mn.filter(n => n.mat === 'tire'), W = [0, 1, 2, 3].map(() => [9, -9, 9, -9, 9, -9]); // x, y, z ranges
const cornerOf = q => (q[0] > 0) + 2 * (q[2] > 0);
for (const n of TYRES) for (let v = 0; v < n.car.length; v += 3) { const q = [n.car[v], n.car[v + 1], n.car[v + 2]];
  const w = W[cornerOf(q)]; for (let k = 0; k < 3; k++) { w[k * 2] = Math.min(w[k * 2], q[k]); w[k * 2 + 1] = Math.max(w[k * 2 + 1], q[k]); } }
const cyl = W.map(([x0, x1, y0, y1, z0, z1]) => ({ x0, x1, c: [(y0 + y1) / 2, (z0 + z1) / 2], R: Math.max(y1 - y0, z1 - z0) / 2 }));
const wheelOf = q => cyl.findIndex(w => q[0] > w.x0 - 0.02 && q[0] < w.x1 + 0.02 && Math.hypot(q[1] - w.c[0], q[2] - w.c[1]) < w.R + 0.005);
const inTyre = (n, t) => { const w = wheelOf(corner(n, t, 0)); return w >= 0 && wheelOf(corner(n, t, 1)) === w && wheelOf(corner(n, t, 2)) === w; };
const hubR = (n, t) => { const q = centroid(n, t), w = cyl[wheelOf(q)]; return Math.hypot(q[1] - w.c[0], q[2] - w.c[1]); };
const WHEEL_ROLE = { tire: 'wheel_tyre_1', material: 'wheel_rim_1', brakedisk: 'wheel_disc_1' };
counts.wheels = {};
for (const n of mn) {
  const role = WHEEL_ROLE[n.mat] ?? (n.mat === 'chrome' ? 'wheel_rim_2' : n.mat === 'black' ? 'body_caliper_1' : null); if (!role) continue;
  const test = n.mat === 'chrome' ? (m, t) => inTyre(m, t) && hubR(m, t) < 0.045 : inTyre; // (the chrome: only the star caps)
  const c = assign(n.name, test, role); if (c) counts.wheels[role] = (counts.wheels[role] || 0) + c;
}
for (const n of mn) if (WHEEL_ROLE[n.mat] && groupOf.get(n.name).some(g => g === null)) throw new Error(`${n.name} (${n.mat}) outside the wheels`);
console.log('tyres:', cyl.map(w => `x ${w.x0.toFixed(3)}..${w.x1.toFixed(3)} hub y ${w.c[0].toFixed(4)} z ${w.c[1].toFixed(4)} R ${w.R.toFixed(4)}`).join(' | '),
  `wheelbase ${((cyl[2].c[1] + cyl[3].c[1] - cyl[0].c[1] - cyl[1].c[1]) / 2).toFixed(4)}`);

// ---- lamps, lenses, glass, the screen ----
const HEAD = [0.45, 0.95, 0.55, 1.0, 2.0, 2.6], TAIL = [0.4, 0.95, 0.6, 1.05, -2.6, -1.95]; // |x|, y, z boxes in car space
counts.lamps = {
  drl: ['Object_63', 'Object_66', 'Object_68'].reduce((s, o) => s + assign(o, inBox(HEAD), 'head_lights_1'), 0), // the LED eyebrow and torch strips
  projectors: assign('Object_92', inBox(HEAD), 'head_lights_2'),
  fins: assign('Object_158', all, 'tail_lights_1'), // the red LED fins inside each tail lamp
  lens: ['Object_157', 'Object_159'].reduce((s, o) => s + assign(o, inBox(TAIL), 'tail_lights_2'), 0), // the red outer lens (below: the bumper reflectors)
  reverse: assign('Object_59', inBox([0.4, 0.95, 0.6, 0.74, -2.6, -1.95]), 'reverse_lights_1'), // the white foot of each lamp's housing
  mirror: assign('Object_16', all, 'mirror_lights_1'), // the clear signal strips in the mirror caps
};
for (const o of ['Object_157', 'Object_159']) assign(o, all, 'lens_2'); // the bumper reflectors
for (const n of mn) if (n.mat === 'clearglass') assign(n.name, all, 'lens_1');
for (const n of mn) if (n.mat === 'windowglass') assign(n.name, all, 'glass_1');
for (const n of mn) if (n.mat === 'carpaint') assign(n.name, all, 'paint_1');
{ const n = part('Object_10'); // the widescreen: two quads, the driver's on +x
  for (let t = 0; t < n.tris; t++) groupOf.get(n.name)[t] = centroid(n, t)[0] > 0.18 ? 'cabin_screen_1' : 'cabin_screen_2';
  console.log('screen quads x:', [...Array(n.tris).keys()].map(t => centroid(n, t)[0].toFixed(3)).join(' '), 'corners', [...new Set(n.idx)].map(v => `(${[0, 1, 2].map(k => n.car[v * 3 + k].toFixed(3))})`).join(' ')); }
for (const n of mn) { const g = groupOf.get(n.name); for (let t = 0; t < n.tris; t++) if (g[t] === null) g[t] = 'rest:' + n.mat; }
console.log('stage a:', JSON.stringify(counts));

// stage-a.glb: one node per (group, source mesh), each a new index list over the source's vertices
let tail = bin.length; const extra = [], stageNodes = []; // [node index, group, source part, triangle list]
const addIndices = list => {
  const ta = list.some(x => x > 65535) ? Uint32Array.from(list) : Uint16Array.from(list), buf = Buffer.from(ta.buffer);
  while (tail % 4) { extra.push(Buffer.alloc(1)); tail++; }
  json.bufferViews.push({ buffer: 0, byteOffset: tail, byteLength: buf.length, target: 34963 }); extra.push(buf); tail += buf.length;
  json.accessors.push({ bufferView: json.bufferViews.length - 1, componentType: ta instanceof Uint32Array ? 5125 : 5123, count: list.length, type: 'SCALAR' });
  return json.accessors.length - 1;
};
holder.children = [];
for (const n of mn) {
  const g = groupOf.get(n.name), by = new Map();
  for (let t = 0; t < n.tris; t++) if (g[t] !== DROP) { if (!by.has(g[t])) by.set(g[t], []); by.get(g[t]).push(t); }
  for (const [group, tris] of by) {
    const list = []; for (const t of tris) list.push(n.idx[t * 3], n.idx[t * 3 + 1], n.idx[t * 3 + 2]);
    json.meshes.push({ name: group, primitives: [{ ...n.prims[0].prim, indices: addIndices(list) }] });
    json.nodes.push({ name: group.replace(':', '_') + '_' + n.name, mesh: json.meshes.length - 1 });
    holder.children.push(json.nodes.length - 1);
    stageNodes.push([json.nodes.length - 1, group, n, tris]);
  }
}
json.buffers = [{ byteLength: tail }];
writeGlb(`${work}/stage-a.glb`, json, Buffer.concat([bin, ...extra]));
if (process.env.STOP === 'a') process.exit(0);

// ======== the visibility passes (vis.html in headless Chrome) ========
// A, the cut: candidates are the solid parts but the moving ones (wheels, calipers, steering wheel and column: what is behind them
// must stay) and the see-through ones (they hide nothing); B, outside or in: the chase camera only, everything else
// drawn as an occluder - the windows too, so what it can see is the outside
const ALPHA = new Set(['clearglass', 'darkglass', 'orangeglass', 'redglass', 'windowglass']);
const solid = ([, group, n]) => !/^(wheel_|body_caliper|cabin_steering|cabin_column|glass_|lens_|tail_lights|mirror_lights)/.test(group) && !ALPHA.has(n.mat);
const candA = stageNodes.filter(solid).map(s => s[0]);
const candB = stageNodes.filter(s => s[1].startsWith('rest:')).map(s => s[0]), occB = stageNodes.filter(s => !/^(rest:|lens_|tail_lights|mirror_lights)/.test(s[1])).map(s => s[0]); // (the lamps' lenses don't hide their insides)
// the wheel (and its column's shroud) goes RAISE m up; drive.html's eye is its centre + (0, EYE_UP, -0.55) (CARS
// steering.eye). As modelled the widescreen's cowl stands 0.225 over the wheel's centre and the rim's top crossed the
// middle of the screen from any eye under the roof: the wheel goes 5.5 cm down (a W222's electric column travels about
// that) and the eye sits 0.435 over it - 0.155 over the cowl, as the BMWs sit over their dash, the whole screen over the rim
const RAISE = -0.07, SW_SCALE = 0.88, EYE_UP = 0.455, near = [rim.C[0], rim.C[1] + RAISE, rim.C[2]];
const eye = [near[0], near[1] + EYE_UP, near[2] - 0.55];
const midZ = (cyl[0].c[1] + cyl[2].c[1]) / 2, t0 = Date.now();
const V = await runVis(`${work}/stage-a.glb`, LENGTH, `return { a: await vis(${JSON.stringify({ cand: candA, eye, midZ })}), b: await vis(${JSON.stringify({ cand: candB, eye, midZ, occlude: occB, chaseOnly: true })}) };`);
console.log(`vis: cut ${V.a.views} views, ${V.a.visible} of ${V.a.tris} candidate triangles seen; outside ${V.b.views} views, ${V.b.visible} of ${V.b.tris} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
// a pass's bits for a stage node, grown by one ring (every triangle sharing a corner position with a seen one: a sliver
// can fall between pixels)
const grown = (bits64, n, tris) => {
  const bits = Buffer.from(bits64, 'base64'), seen = new Set(), hot = new Set(), key = v => `${n.car[v * 3].toFixed(5)},${n.car[v * 3 + 1].toFixed(5)},${n.car[v * 3 + 2].toFixed(5)}`;
  tris.forEach((t, k) => { if (bits[k >> 3] >> (k & 7) & 1) { seen.add(t); for (let i = 0; i < 3; i++) hot.add(key(n.idx[t * 3 + i])); } });
  return new Set(tris.filter(t => seen.has(t) || [0, 1, 2].some(i => hot.has(key(n.idx[t * 3 + i])))));
};

// ======== stage b: materials, final groups, compaction ========
const SRC = Object.fromEntries(json.materials.map((m, i) => [m.name, i]));
const copy = (name, over = {}) => { const m = JSON.parse(JSON.stringify(json.materials[SRC[name]])); delete m.extensions; return { ...m, ...over, pbrMetallicRoughness: { ...m.pbrMetallicRoughness, ...over.pbrMetallicRoughness } }; };
const plain = (base, metal, rough, over = {}) => ({ doubleSided: true, ...over, pbrMetallicRoughness: { baseColorFactor: base.length === 4 ? base : [...base, 1], metallicFactor: metal, roughnessFactor: rough } });
const grey = g => [g, g, g];
const MATS = { // linear colours
  paint: plain([0.0075, 0.0082, 0.0098], 0.55, 0.32), // Obsidian Black metallic (CARS paint / paintMat repaint it in drive.html, clear coat on top)
  glass: copy('windowglass'), lens: plain([0.9, 0.92, 0.95, 0.12], 0, 0.02, { alphaMode: 'BLEND' }), reflector: copy('redglass', { pbrMetallicRoughness: { roughnessFactor: 0.1 } }),
  rim: plain(grey(0.78), 0.6, 0.32), // bright silver paint, not chrome
  chrome: plain(grey(0.9), 1, 0.06), // the star caps, grille, window line and bumper strips, exhaust tips
  disc: plain(grey(0.22), 0.7, 0.45), tyre: plain(grey(0.022), 0, 0.82), caliper: plain(grey(0.025), 0.2, 0.5),
  drl: plain(grey(0.8), 0, 0.15, { emissiveFactor: [0.85, 0.88, 0.95] }), // the LED eyebrow and torch strips: lit as DRLs
  projector: plain(grey(0.85), 1, 0.1), // chrome bowls: dark until the headlamps light them
  tailFins: plain([0.25, 0.005, 0.005], 0, 0.3, { emissiveFactor: [0.5, 0.008, 0.004] }), // (drive.html scales it up to 6x: no green or blue to turn it white)
  tailLens: copy('redglass', { emissiveFactor: [0.25, 0.004, 0.002], pbrMetallicRoughness: { roughnessFactor: 0.05 } }),
  reverse: plain([0.75, 0.75, 0.77], 0.6, 0.15),
  screenOff: plain(grey(0.003), 0, 0.15), screenOn: plain(grey(0.004), 0, 0.15, { emissiveFactor: [0.012, 0.02, 0.035] }), // the driver's quad under the live cluster; COMAND's, dimly lit
  // outside
  black: plain(grey(0.008), 0, 0.3), // the grilles' mesh, window frames, lower bumper
  mirror: plain([0.45, 0.45, 0.46], 1, 0.03), // (the sky in it, not a white slab)
  plate1: copy('Material__1', { pbrMetallicRoughness: { roughnessFactor: 0.4 } }), plate2: copy('Material__2'), plate3: copy('Material__3'), plate4: copy('Material__4'),
  // the cabin
  cabinBlack: plain(grey(0.012), 0, 0.6), cabinChrome: plain(grey(0.7), 1, 0.18), white: copy('white', { pbrMetallicRoughness: { roughnessFactor: 0.5 } }),
  beige: copy('interior_second', { pbrMetallicRoughness: { roughnessFactor: 0.7 } }), leather: copy('interior_third', { pbrMetallicRoughness: { roughnessFactor: 0.65 } }),
  wood: copy('interior_fourth', { pbrMetallicRoughness: { roughnessFactor: 0.35 } }), wheelWood: copy('interior_fourth', { pbrMetallicRoughness: { roughnessFactor: 0.45 } }),
  darkglass: copy('darkglass'), orangeglass: copy('orangeglass'),
};
const ROLE_MAT = { paint_1: 'paint', glass_1: 'glass', lens_1: 'lens', lens_2: 'reflector', wheel_rim_1: 'rim', wheel_rim_2: 'chrome', wheel_disc_1: 'disc', wheel_tyre_1: 'tyre',
  body_caliper_1: 'caliper', head_lights_1: 'drl', head_lights_2: 'projector', tail_lights_1: 'tailFins', tail_lights_2: 'tailLens', reverse_lights_1: 'reverse', mirror_lights_1: 'lens',
  cabin_screen_1: 'screenOff', cabin_screen_2: 'screenOn', cabin_steering_1: 'wheelWood', cabin_steering_2: 'leather', cabin_steering_3: 'cabinChrome', cabin_column_1: 'wheelWood' };
const OUT = { chrome: 'chrome', black: 'black', white: 'white', mirror: 'mirror', interior_second: 'beige', interior_third: 'leather', interior_fourth: 'wood', darkglass: 'darkglass', orangeglass: 'orangeglass',
  Material__1: 'plate1', Material__2: 'plate2', Material__3: 'plate3', Material__4: 'plate4' };
const IN = { ...OUT, chrome: 'cabinChrome', black: 'cabinBlack' };
for (const [, group] of stageNodes) if (group.startsWith('rest:') && !OUT[group.slice(5)]) throw new Error('no material for ' + group);
const final = new Map(); // final name -> { mat, pieces: [[part, triangles]] }
const put = (name, mat, n, tris) => { if (!tris.length) return; if (!final.has(name)) final.set(name, { mat, pieces: [] }); final.get(name).pieces.push([n, tris]); };
let before = 0, after = 0, simplified = 0;
const EPS_OUT = 0.0005, EPS_IN = 0.0003; // m: the most a surface may move - 0.5 mm outside (a sixth of a pixel at the chase camera), 0.3 inside
const COS_PAINT = 0.99; // the paint's normals may turn 8 degrees at most (its reflections show any more), the rest 14
// per final node (first match): how far a surface may move, how far a vertex's normal may turn. The far cabin and the
// clear lenses take more: a subdivided seat's normals turn 14 degrees every centimetre or so, which held it at 1.2M
const SIMP = [[/^glass/, 0], [/^cabin_rear/, 0.002, 0.87], [/^(lens|mirror_lights)/, 0.001, 0.9], [/^paint/, EPS_OUT, COS_PAINT],
  [/^cabin/, EPS_IN, 0.9], [/^head_lights/, EPS_IN, 0.97], [/./, EPS_OUT, 0.97]];
const restNames = new Map(), restCount = {}; // (where, material) -> body_N / cabin_N / cabin_rear_N, numbered in order of first use
const restName = (where, mat) => { const k = where + '|' + mat; if (!restNames.has(k)) restNames.set(k, `${where}_${restCount[where] = (restCount[where] || 0) + 1}`); return restNames.get(k); };
// the cabin behind the front seats and more than 1.1 m from the eye (rear seats, rear doors, parcel shelf): only seen over
// a shoulder or through the windows from the chase camera, so it simplifies further (SIMP)
const far = (n, t) => { const c = centroid(n, t); return c[2] < eye[2] - 0.35 || Math.hypot(c[0] - eye[0], c[1] - eye[1], c[2] - eye[2]) > 1.1; };
for (const [node, group, n, tris] of stageNodes) {
  before += tris.length;
  const kept = node in V.a.bits ? [...grown(V.a.bits[node], n, tris)].sort((a, b) => a - b) : tris;
  after += kept.length;
  if (!group.startsWith('rest:')) { put(group, ROLE_MAT[group] ?? (() => { throw new Error('no material for ' + group); })(), n, kept); continue; }
  const mat = group.slice(5), same = OUT[mat] === IN[mat];
  const outside = same ? new Set(tris.filter(t => { const [x, y, z] = centroid(n, t); return !(Math.abs(x) < 0.85 && y > 0.2 && y < 1.42 && z > -1.75 && z < 1.25); })) : grown(V.b.bits[node], n, tris); // (the cabin's box: the firewall back to the parcel shelf)
  const o = kept.filter(t => outside.has(t)), i = kept.filter(t => !outside.has(t));
  if (o.length) put(restName('body', OUT[mat]), OUT[mat], n, o);
  const fr = i.filter(t => far(n, t)), nr = i.filter(t => !far(n, t));
  if (nr.length) put(restName('cabin', IN[mat]), IN[mat], n, nr);
  if (fr.length) put(restName('cabin_rear', IN[mat]), IN[mat], n, fr);
}
// one primitive per final node: POSITION, NORMAL of the vertices it uses (nothing here is textured)
const views = [], accs = [], chunks = []; let off = 0;
const push = (buf, target) => { const pad = (4 - off % 4) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); off += pad; } views.push({ buffer: 0, byteOffset: off, byteLength: buf.length, ...(target ? { target } : {}) }); chunks.push(buf); off += buf.length; return views.length - 1; };
const floats = (arr, type, minmax) => {
  const w = { VEC2: 2, VEC3: 3 }[type], acc = { bufferView: push(Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), 34962), componentType: 5126, count: arr.length / w, type };
  if (minmax) { acc.min = [0, 1, 2].map(k => { let m = Infinity; for (let j = k; j < arr.length; j += 3) m = Math.min(m, arr[j]); return m; }); acc.max = [0, 1, 2].map(k => { let m = -Infinity; for (let j = k; j < arr.length; j += 3) m = Math.max(m, arr[j]); return m; }); }
  accs.push(acc); return accs.length - 1;
};
const srcAttr = new Map(), attrOf = (n, a) => { const k = n.name + a; if (!srcAttr.has(k)) srcAttr.set(k, accessor(json, bin, n.prims[0].prim.attributes[a])); return srcAttr.get(k); };
const matList = [], matIx = new Map();
const nodes = [], meshes = [], order = [...final.keys()].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
const BL = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; // the parts' own bounds (before the root's turns): the vertices on them stay
for (const n of mn) for (let v = 0, p = attrOf(n, 'POSITION'); v < p.length; v += 3) for (let k = 0; k < 3; k++) { BL[k] = Math.min(BL[k], p[v + k]); BL[k + 3] = Math.max(BL[k + 3], p[v + k]); }
for (const name of order) {
  const { mat, pieces } = final.get(name);
  if (!matIx.has(mat)) { matIx.set(mat, matList.length); matList.push({ ...MATS[mat], name: 's400d_' + mat }); }
  let P = [], Nn = [], I = [];
  for (const [n, tris] of pieces) {
    const remap = new Map(), pos = attrOf(n, 'POSITION'), nor = attrOf(n, 'NORMAL');
    for (const t of tris) for (let k = 0; k < 3; k++) { const v = n.idx[t * 3 + k];
      if (!remap.has(v)) { remap.set(v, P.length / 3); P.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); Nn.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]); }
      I.push(remap.get(v)); }
  }
  // fewer triangles where it can't show
  const [, eps, cos] = SIMP.find(([re]) => re.test(name));
  if (eps) {
    const S = simplify(P, Nn, I, { eps, scale: K, cos, lock: v => [0, 1, 2].some(k => P[v * 3 + k] === BL[k] || P[v * 3 + k] === BL[k + 3]) }), used = new Map(), P2 = [], N2 = [];
    for (const v of S) if (!used.has(v)) { used.set(v, P2.length / 3); P2.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); N2.push(Nn[v * 3], Nn[v * 3 + 1], Nn[v * 3 + 2]); }
    I = [...S].map(v => used.get(v)); P = P2; Nn = N2;
  }
  simplified += I.length / 3;
  const attributes = { POSITION: floats(Float32Array.from(P), 'VEC3', true), NORMAL: floats(Float32Array.from(Nn), 'VEC3') };
  const ia = P.length / 3 > 65535 ? Uint32Array.from(I) : Uint16Array.from(I);
  accs.push({ bufferView: push(Buffer.from(ia.buffer), 34963), componentType: ia instanceof Uint32Array ? 5125 : 5123, count: I.length, type: 'SCALAR' });
  meshes.push({ name, primitives: [{ attributes, indices: accs.length - 1, material: matIx.get(mat), mode: 4 }] });
  nodes.push({ name, mesh: meshes.length - 1 });
}
const root = json.nodes[json.scenes[0].nodes[0]], sk = json.nodes[0];
// the steering wheel at SW_SCALE about its rim's centre: modelled 0.44 m across, a W222's is ~0.385 (and drive.html turns
// only what lies within 0.22 m of the axis). Under the root's turns (both rotations) a node's own frame is M^T of the car's
{ const M = mul(local(root), sk.matrix), Cw = [near[0] / K + (B[0] + B[3]) / 2, rim.C[1] / K + B[1], near[2] / K + (B[2] + B[5]) / 2], up = RAISE / K;
  const toLocal = w => [0, 1, 2].map(i => M[i * 4] * w[0] + M[i * 4 + 1] * w[1] + M[i * 4 + 2] * w[2]); // (M^T: its columns are the local axes in the world)
  const Cl = toLocal(Cw), Ul = toLocal([0, up, 0]);
  for (const n of nodes) if (n.name.startsWith('cabin_steering')) Object.assign(n, { translation: Cl.map((c, i) => c * (1 - SW_SCALE) + Ul[i]), scale: [SW_SCALE, SW_SCALE, SW_SCALE] });
  for (const n of nodes) if (n.name.startsWith('cabin_column')) n.translation = Ul; }
const outNodes = [{ name: root.name, rotation: root.rotation, children: [1] }, { name: sk.name, matrix: sk.matrix, children: [2] }, { name: holder.name, children: nodes.map((n, i) => i + 3) }, ...nodes];
const outJson = { asset: { ...json.asset, extras: { ...json.asset.extras, prepared: 'sim-app drive.html: stood up nose-first, parts cut out and named by role, lamps keyed, finishes for three.js, unseen triangles cut, merged per role and simplified (tools/s400d/drive/prep-s400d.mjs)' } },
  scene: 0, scenes: [{ name: 's400d', nodes: [0] }], nodes: outNodes, meshes, materials: matList, accessors: accs, bufferViews: views, buffers: [{ byteLength: off }] };
writeGlb(out, outJson, Buffer.concat(chunks));
// drive.html sizes the model by its bounds: they must not have moved
const fin = meshNodes(outJson, Buffer.concat(chunks)), F = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
for (const n of fin) for (let v = 0, p = n.prims[0].pos; v < p.length; v += 3) for (let k = 0; k < 3; k++) { F[k] = Math.min(F[k], p[v + k]); F[k + 3] = Math.max(F[k + 3], p[v + k]); }
if (F.some((x, k) => Math.abs(x - B[k]) > 1e-4)) throw new Error('bounds moved: ' + F + ' vs ' + B);
console.log(`steering.near: [${near.map(x => +x.toFixed(3)).join(', ')}] tilt ${(Math.atan2(-rim.N[1], rim.N[2]) * 180 / Math.PI).toFixed(1)} (raised ${RAISE}; rim r ${rim.rad.toFixed(3)} x ${SW_SCALE}; eye +${EYE_UP}); triangles ${before} -> ${after} (cut) -> ${simplified} (simplified); nodes ${nodes.length}: ${order.map(n => `${n}=${matList[matIx.get(final.get(n).mat)].name.slice(6)}`).join(' ')}; bytes ${off}`);
