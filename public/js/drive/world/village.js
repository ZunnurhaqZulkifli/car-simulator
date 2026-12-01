// world/village.js - the village's buildings. Uses: world/build, roads, render, three.
import './terrain.js'; // (after its top-level await, as when drive.html was one script)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scene } from '../render.js';
import { VIL, CR, VL, SL, onRoad } from '../roads/index.js';
import { solid, setPiece } from './build.js';
setPiece('core'); // (world/build: the piece it's built in)
// the village's buildings, the same every drive (a seeded random): stone houses along its lanes, one or two
// storeys, each turned to face its lane with a door and small windows front and back, a chimney and a gabled roof of
// old tiles or slate; the church on the square's far side from the road, its bell tower by the south lane; the
// square, paved, a fountain in its middle
{
  let seed = 1873;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32, pick = a => a[Math.floor(rnd() * a.length)];
  const c = document.createElement('canvas'), g = c.getContext('2d'); // stone: courses of uneven blocks in mortar, tiling
  c.width = c.height = 128;
  g.fillStyle = '#6f6960'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    const ws = Array.from({ length: 5 + Math.floor(rnd() * 3) }, () => 0.6 + rnd()), sum = ws.reduce((a, b) => a + b);
    let x = rnd() * 128;
    for (const k of ws) {
      const w = k / sum * 128, v = 180 + rnd() * 60;
      g.fillStyle = `rgb(${v | 0},${(v - 6) | 0},${(v - 16) | 0})`;
      for (const dx of [0, -128]) g.fillRect(x + dx + 1.5, y + 1.5, w - 3, 13); // (a block past the edge wraps round)
      x = (x + w) % 128;
    }
  }
  const stone = Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  const STONE = [0xe8dcc4, 0xd9cdb5, 0xcfc6b8, 0xe2d2b0, 0xc8bfae], TILES = [0xa0583c, 0x8f4e37, 0xb0674a, 0x5d6166, 0x6a5f58];
  const walls = [], roofs = [], bits = [], col = new THREE.Color();
  const tint = (geo, hex) => {
    col.setHex(hex);
    geo.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: geo.attributes.position.count }, () => [col.r, col.g, col.b]).flat(), 3));
    return geo;
  };
  // on m (local y up from the foot, x along the front, z back from it): a stone block, its faces in 2.5 m tiles of
  // stone and solid round its sides; a gabled roof, its eaves at y; a detail
  const block = (m, w, h, d, hex) => {
    const b = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), uv = b.attributes.uv;
    for (let v = 0; v < 24; v++) { const f = v >> 2; uv.setXY(v, uv.getX(v) * (f < 2 ? d : w) / 2.5, uv.getY(v) * (f === 2 || f === 3 ? d : h) / 2.5); }
    walls.push(tint(b.applyMatrix4(m), hex));
    const k = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => new THREE.Vector3(sx * w / 2, 0, sz * d / 2).applyMatrix4(m));
    k.forEach((p, j) => solid(p.x, p.z, k[(j + 1) % 4].x, k[(j + 1) % 4].z));
  };
  const gable = (m, w, d, y, hex) => roofs.push(tint(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-d / 2 - 0.35, 0), new THREE.Vector2(d / 2 + 0.35, 0),
    new THREE.Vector2(0, d * 0.32)]), { depth: w + 0.5, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-(w + 0.5) / 2, y, 0).applyMatrix4(m), hex));
  const bit = (m, w, h, d, x, y, z, hex) => bits.push(tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z).applyMatrix4(m), hex));
  const house = (m, w, d, n) => {
    const h = 3.1 * n + 0.4;
    block(m, w, h, d, pick(STONE));
    gable(m, w, d, h, pick(TILES));
    for (let k = 0; k < n; k++) for (const sx of [-1, 1]) for (const sz of [-1, 1]) bit(m, 0.9, 1.1, 0.12, sx * w / 4, 1.9 + 3.1 * k, sz * (d / 2 + 0.03), 0x2b2f33);
    bit(m, 1.1, 2.1, 0.14, 0, 1.55, -d / 2 - 0.04, pick([0x5a3b22, 0x3f4a3a, 0x4a3a2c]));
    bit(m, 0.6, 1.6, 0.6, w * 0.3, h + d * 0.2 + 0.6, d * 0.12, 0x6b645a);
  };
  const at = (x, z, turn = 0) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, VIL.y - 0.5, z);
  // the church: nave, roof, tall windows, its door to the square; the tower, open belfry, slate spire and cross
  const nave = at(5272, 265.5), tower = at(5257, 265.5);
  block(nave, 24, 9.5, 11, 0xd9cdb5);
  gable(nave, 24, 11, 9.5, 0x8f4e37);
  for (const x of [-7, 0, 7]) for (const z of [-5.53, 5.53]) bit(nave, 0.8, 3, 0.1, x, 5.5, z, 0x2b2f33);
  bit(nave, 2, 3.4, 0.16, 4, 2.2, 5.56, 0x4a3020);
  block(tower, 6.5, 22, 6.5, 0xcfc6b8);
  for (const [x, z, w, d] of [[0, 3.27, 1.4, 0.1], [0, -3.27, 1.4, 0.1], [3.27, 0, 0.1, 1.4], [-3.27, 0, 0.1, 1.4]]) bit(tower, w, 2.4, d, x, 19, z, 0x1d2024);
  roofs.push(tint(new THREE.ConeGeometry(4.9, 7, 4).rotateY(Math.PI / 4).translate(0, 25.5, 0).applyMatrix4(tower).toNonIndexed(), 0x5d6166));
  bit(tower, 0.15, 1.6, 0.15, 0, 29.8, 0, 0x3a3d40);
  bit(tower, 0.9, 0.15, 0.15, 0, 30.1, 0, 0x3a3d40);
  // the houses: along each side of each lane in turn, wherever one fits - in the village, clear of every road (and the
  // square, the church and the other houses)
  const placed = [[5268.5, 298, 33], [5268.5, 265.5, 17]]; // [x, z, r]
  for (const r of [CR, VL, SL]) for (const s of [1, -1]) for (let i = 1; i < r.N;) {
    const w = 6.5 + rnd() * 4, d = 7 + rnd() * 3, n = rnd() < 0.55 ? 2 : 1, o = s * (r.half + 0.8 + rnd() * 1.5 + d / 2), R = Math.hypot(w, d) / 2;
    const x = r.P[i].x + r.L[i].x * o, z = r.P[i].z + r.L[i].z * o, m = at(x, z, Math.atan2(s * r.L[i].x, s * r.L[i].z) + (rnd() - 0.5) * 0.08);
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => new THREE.Vector3(sx * w / 2, 0, sz * d / 2).applyMatrix4(m));
    if (Math.hypot(x - VIL.x, z - VIL.z) < VIL.r - R && placed.every(([px, pz, pr]) => Math.hypot(px - x, pz - z) > pr + R) && corners.every(p => onRoad(p.x, p.z).out > 0.5)) {
      house(m, w, d, n);
      placed.push([x, z, R]);
      i += Math.ceil((w + 1 + rnd() * 3) / 3);
    } else i += 2;
  }
  scene.add(new THREE.Mesh(mergeGeometries(walls), new THREE.MeshLambertMaterial({ map: stone, vertexColors: true })),
    new THREE.Mesh(mergeGeometries(roofs), new THREE.MeshLambertMaterial({ vertexColors: true })), new THREE.Mesh(mergeGeometries(bits), new THREE.MeshLambertMaterial({ vertexColors: true })));
  // the square: paving from the south lane to the road, and the fountain - a basin, its water, a column and a bowl
  const square = (geo, color, y) => { const p = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color })); p.position.set(5268.5, VIL.y + y, 298); scene.add(p); };
  square(new THREE.PlaneGeometry(43, 52).rotateX(-Math.PI / 2), 0x9b9488, 0.004);
  square(new THREE.CylinderGeometry(3, 3.2, 0.8, 24), 0xbdb3a2, 0.4);
  square(new THREE.CircleGeometry(2.75, 24).rotateX(-Math.PI / 2), 0x4f8fb3, 0.72);
  square(new THREE.CylinderGeometry(0.35, 0.45, 2.4, 10), 0xbdb3a2, 1.2);
  square(new THREE.CylinderGeometry(1.1, 0.5, 0.4, 16), 0xbdb3a2, 2.4);
  solid(5268.5, 298, 5268.5, 298, 3.2);
}
