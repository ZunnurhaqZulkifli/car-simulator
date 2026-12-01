// world/reflectors.js - reflector posts, plates and their glints in the headlights. Uses: roads, world/karak, world/lamps, world/build, car, three.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { eachNear, A, KK, LP, EX1, EN1, EX2, EN2, EC, GH, GRR, GU, TL, JR, RR, GA, GD, W, K1, K2, K3, TR, PL, T, ON, BP1, BP2, KS, WS, XK, XW, NW, DS, UTURNS, NPL, NA, NR, M, CR, SL, VL, V, E2, JSLIPS, JOVER, JRINGS, JP, JRNR } from '../roads/index.js';
import { SQ, setPiece, pieceHere, byPiece } from './build.js';
import { lampPost, roadPool } from './lamps.js';
import { plazaAt, atRnr } from './karak.js';
import { blob } from '../car/body.js';
import { headlights, BEAMS } from '../car/lights.js';
// every other road's lamps, [roads, every (samples), first, sides, out (m from the centre line; 0: in the middle, a head
// over each side), pool [its middle's m in from the post, across, along], size, brightness, white, m]: the autobahn a
// tall mast in the median every 48 m; the links, ramps, flyovers and pit lanes one side every 36 m; the circuit
// floodlights outside its walls; the mountain, village and Ring roads, the lay-by and the Nordschleife smaller, dimmer
// lamps behind their rails. None where another road comes within m of its edge (a junction, a flyover overhead), or
// another stretch of the same road nearer than its own centre line (the inside of a hairpin)
export const clearOf = (x, z, r, o, m = 1) => {
  let ok = true;
  eachNear(x, z, Math.abs(o) > 20 ? 2 : 1, (q, j) => { const d = Math.hypot(q.P[j].x - x, q.P[j].z - z); if (q === r ? d < Math.abs(o) - 1.5 : d < q.half + m) ok = false; });
  return ok;
};
for (const [roads, every, first, sides, out, [reach, w, d], size = 1, k = 1, white = false, m = 1, on = () => true] of [
  [[A], 16, 8, [1, -1], 0, [7.5, 14, 48], 1.4, 1.1, false, 3],
  [[KK], 16, 8, [1, -1], 0, [7.5, 14, 48], 1.4, 1.1, false, 3, i => !KK.tunnel(i)], // the expressways: twin-arm masts down the median, all the way
  [[LP], 16, 8, [1, -1], 0, [7.5, 14, 48], 1.4, 1.1, false, 3],
  [[EX1, EN1, EX2, EN2], 12, 6, [1], 4.6, [2.6, 9, 12], 0.9, 0.9], [[EC], 14, 6, [1, -1], 5.3, [3, 9, 12], 0.8, 0.85], // (and Genting Sempah's slips)
  [[GH], 14, 6, [1, -1], 9.4, [3, 9, 12], 0.8, 0.85, false, 1, i => plazaAt(GH, i) || GH.P[i].distanceTo(GRR.P[0]) < 450],
  [[GU], 14, 6, [1, -1], 9.4, [3, 9, 12], 0.8, 0.85, false, 1, i => GU.P[i].distanceTo(GRR.P[0]) < 450],
  [[TL], 10, 4, [1, -1], 5.3, [2.6, 9, 12], 0.8, 0.9], [[JR, RR, GRR], 4, 2, [1], 6.6, [2.5, 8, 10], 0.8, 0.9],
  [[W], 16, 8, [1, -1], 0, [7.5, 14, 48], 1.4, 1.1, false, 3, W.auto], // the west road: masts down the autobahn's median,
  [[W], 20, 6, [1], 10.4, [4.5, 12, 20], 1, 1, false, 1, W.hw], [[W], 20, 16, [-1], 10.4, [4.5, 12, 20], 1, 1, false, 1, i => W.hw(i) && i >= W.iC], // the highway's either side
  [[K1, K2, K3, TR, ON, BP1, BP2, KS, WS], 12, 6, [1], 5.4, [3, 12, 16]],
  [[DS], 12, 6, [1, -1], 9.6, [4, 12, 16]],
  [[...UTURNS, XK, XW, NW], 10, 4, [1, -1], 4.05, [2.5, 10, 14]],
  [[PL], 12, 6, [-1], 7.3, [3, 12, 16]],
  [[NPL], 10, 4, [-1], 7.5, [3, 12, 14]],
  [[T], 26, 6, [1], 46, [46, 26, 64], 1.8, 1.2, true], [[T], 26, 20, [-1], 46, [46, 26, 64], 1.8, 1.2, true],
  [[M, NA], 14, 6, [1], 5.4, [2.6, 9, 12], 0.6, 0.55],
  [[CR, SL], 14, 6, [1], 3.9, [1.6, 8, 11], 0.6, 0.55],
  [[VL], 12, 4, [1], 2.9, [1.2, 7, 10], 0.6, 0.55],
  [[V], 8, 4, [1], 8.1, [3, 10, 12], 0.6, 0.55],
  [[NR], 26, 6, [1], 8.25, [3.5, 10, 12], 0.6, 0.5], [[NR], 26, 20, [-1], 8.25, [3.5, 10, 12], 0.6, 0.5], // (even samples: the posts below take the odd)
  [[E2], 16, 8, [1, -1], 0, [7.5, 14, 48], 1.4, 1.1, false, 3, i => [JP.sungaiBesiToll, JP.skudaiToll, JP.ayerKerohExit, JP.ayerHitamExit, ...JRNR].some(p => Math.abs(i - p.i) < 300)], [JSLIPS, 12, 6, [1], 4.6, [2.6, 9, 12], 0.9, 0.9], [JOVER, 8, 4, [1, -1], 5.3, [3, 9, 12], 0.8, 0.85], [JRINGS, 4, 2, [1], 6.6, [2.5, 8, 10], 0.8, 0.9], // (the run to Johor Bahru's, as the LPT's and Genting Sempah's: the E2 lit only through its plazas, exits and rest areas, as the real one)
]) for (const r of roads) { setPiece(r.piece); for (let i = first; i < r.N; i += every) for (const s of sides) { // (each road's lamps its piece's: world/build)
  const p = r.P[i], o = s * out, x = p.x + r.L[i].x * o, z = p.z + r.L[i].z * o, toward = out ? -s : s; // the way its head reaches across
  if (!on(i) || !clearOf(x, z, r, o, m)) continue;
  lampPost(x, p.y, z, x + r.L[i].x * toward, z + r.L[i].z * toward, size, k, white);
  roadPool(r, i, o + toward * reach, w, d, k, white);
} }
setPiece(null); // (the posts', plates' and glints' meshes below: each split a piece each - world/build: byPiece)
// reflector posts just over the rails, a black band round each reflector: Lambert, so only the car's own headlights
// light them, where its beams reach. The Nordschleife's white, facing its one way; elsewhere, as on left-hand-traffic
// roads, red where the post is on the driver's left and white on the right - both ways on two-lane roads, each
// carriageway's own way on the autobahn. [roads, every (samples, from the 3rd), out, the ways each side's faces, white].
// POST_PIECE, PLATE_PIECE: each one's piece (its road's; a run's: its place there)
export const REFLECTOR_POSTS = [], REFLECTOR_PLATES = [], POST_PIECE = [], PLATE_PIECE = [], RED_LENS = new THREE.Color(0xd01005), WHITE_LENS = new THREE.Color(0xffffff);
for (const [roads, every, out, ways, white, on = () => true] of [
  [[NR], 12, 8.2, () => [1], true], [[M, K1, K2, K3, TR, NA, BP1, BP2], 16, 5.45, () => [1, -1]], [[CR, SL], 16, 3.95, () => [1, -1]],
  [[ON, KS, WS], 12, 4.95, () => [1]], [[A], 16, 17.7, s => [s]], [[KK], 16, 17.7, s => [s], false, i => !KK.tunnel(i) && !plazaAt(KK, i) && !atRnr(KK, i)],
  [[GH, GU], 16, 9.2, s => [s], false, i => !plazaAt(GH, i)], [[GA, GD, TL], 12, 4.95, () => [1]], [[W], 16, 17.7, s => [s], false, W.auto], [[W], 16, 10.2, () => [1, -1], false, (i, s) => W.hw(i) && (s > 0 || i >= W.iC)],
  [[E2], 24, 12.8, s => [s], false, i => !plazaAt(E2, i) && !atRnr(E2, i)],
]) for (const r of roads) for (let i = 3; i < r.N; i += every) for (const s of [1, -1]) {
  const p = r.P[i], x = p.x + r.L[i].x * s * out, z = p.z + r.L[i].z * s * out, yaw = Math.atan2(r.L[i].z, -r.L[i].x); // local +z back down the road
  if (!on(i, s) || !clearOf(x, z, r, s * out, 0.5)) continue;
  const id = pieceHere(x, z, r.piece);
  REFLECTOR_POSTS.push(new THREE.Matrix4().makeRotationY(yaw).setPosition(x, p.y, z)); POST_PIECE.push(id);
  for (const d of ways(s)) REFLECTOR_PLATES.push([new THREE.Matrix4().makeRotationY(d > 0 ? yaw : yaw + Math.PI).setPosition(x, p.y, z), white || s !== d ? WHITE_LENS : RED_LENS]), PLATE_PIECE.push(id);
}
{
  const col = new THREE.Color(), tint = (geo, hex) => {
    col.setHex(hex);
    return geo.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: geo.attributes.position.count }, () => [col.r, col.g, col.b]).flat(), 3));
  };
  const postGeo = mergeGeometries([tint(new THREE.BoxGeometry(0.1, 1.05, 0.12).translate(0, 0.525, 0), 0xe8e8e2), tint(new THREE.BoxGeometry(0.104, 0.26, 0.124).translate(0, 0.89, 0), 0x1d1d1f)]);
  const postMat = new THREE.MeshLambertMaterial({ vertexColors: true }), plateGeo = new THREE.PlaneGeometry(0.07, 0.18).translate(0, 0.89, 0.063), plateMat = new THREE.MeshLambertMaterial();
  const bySquare = list => list.reduce((m, it, n) => { const at = it[0] ?? it, k = Math.floor(at.elements[12] / SQ) + ',' + Math.floor(at.elements[14] / SQ); if (!m.has(k)) m.set(k, []); m.get(k).push(n); return m; }, new Map()); // (each square's, by index)
  for (const [geo, mat, list, of] of [[postGeo, postMat, REFLECTOR_POSTS, POST_PIECE], [plateGeo, plateMat, REFLECTOR_PLATES, PLATE_PIECE]]) for (const [k, ns] of bySquare(list)) { // (6 km squares, about their middles)
    const [i, j] = k.split(',').map(Number), mesh = new THREE.InstancedMesh(geo, mat, ns.length), to = new THREE.Matrix4().makeTranslation(-(i + 0.5) * SQ, 0, -(j + 0.5) * SQ);
    mesh.position.set((i + 0.5) * SQ, 0, (j + 0.5) * SQ);
    ns.forEach((n, c) => { const it = list[n]; mesh.setMatrixAt(c, to.clone().multiply(it[0] ?? it)); if (it[1]) mesh.setColorAt(c, it[1]); });
    byPiece(mesh, ns.map(n => of[n])); // (a square's own a mesh a piece)
  }
}
// a lit diffuse plate can't outshine the white post round it, so each reflector also has a glint over its lens, as
// bright as the headlights' beam on it (inside the cone, within reach, the lens turned towards the car), each frame.
// A piece's glints are its own points (left out of a frame when out of sight): glints [piece, points, its plates]
export const glints = byPiece(new THREE.Points(new THREE.BufferGeometry()
  .setAttribute('position', new THREE.Float32BufferAttribute(REFLECTOR_PLATES.flatMap(([at]) => new THREE.Vector3(0, 0.89, 0.07).applyMatrix4(at).toArray()), 3))
  .setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(REFLECTOR_PLATES.length * 3), 3)),
  new THREE.PointsMaterial({ size: 0.8, map: blob('rgba(255,255,255,1)', 0.15), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })), PLATE_PIECE);
export const glintFace = REFLECTOR_PLATES.map(([at]) => new THREE.Vector3(0, 0, 1).transformDirection(at)), glintFrom = new THREE.Vector3(), glintAim = new THREE.Vector3();
export let glintsOn = true; // (cleared once when the lights go off)
export function glintTick() {
  const l = headlights[0], k0 = 1.5 * l.intensity / BEAMS.low.power;
  if (!k0 && !glintsOn) return;
  glintsOn = k0 > 0;
  l.getWorldPosition(glintFrom);
  l.target.getWorldPosition(glintAim).sub(glintFrom).normalize();
  const outer = Math.cos(l.angle), inner = Math.cos(l.angle * (1 - l.penumbra));
  for (const [, g, ns] of glints) { // (m: the glint in its piece's points, n: its plate)
    const at = g.geometry.attributes.position.array, col = g.geometry.attributes.color;
    for (let m = 0; m < ns.length; m++) {
      const n = ns[m], dx = at[m * 3] - glintFrom.x, dy = at[m * 3 + 1] - glintFrom.y, dz = at[m * 3 + 2] - glintFrom.z, d = Math.hypot(dx, dy, dz), c = REFLECTOR_PLATES[n][1];
      const k = !k0 || d > l.distance ? 0 : k0 * (1 - (d / l.distance) ** 2) * THREE.MathUtils.smoothstep((dx * glintAim.x + dy * glintAim.y + dz * glintAim.z) / d, outer, inner)
        * THREE.MathUtils.smoothstep(-(dx * glintFace[n].x + dz * glintFace[n].z) / d, 0.2, 0.6);
      col.setXYZ(m, c.r * k, c.g * k, c.b * k);
    }
    col.needsUpdate = true;
  }
}
