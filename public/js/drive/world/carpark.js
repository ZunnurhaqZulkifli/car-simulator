// world/carpark.js - the multi-storey car park built: slabs, walls, ramps, bays. Uses: world/build, roads, render, world/lamps, three.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scene } from '../render.js';
import { CP, CP_RAMPS } from '../roads/index.js';
import { batch, solid, setBatch, strip, endBatch, setPiece } from './build.js';
import { POOLS, GLOWS, roadPool, lampPost } from './lamps.js';
setPiece('core'); // (world/build: the piece it's built in)
// the car parks' concrete (the multi-storey's and the basement's): a box w x bh x d standing on y at (x, z), merged with
// the strips by colour; a wall 25 cm thick along x or z, standing on y, solid all the way up
export const deckBox = (w, bh, d, x, y, z, color) => {
  const g = new THREE.BoxGeometry(w, bh, d).toNonIndexed().translate(x, y + bh / 2, z);
  g.deleteAttribute('uv');
  if (!batch.has(color)) batch.set(color, []);
  batch.get(color).push(g);
};
export const deckWall = (ax, az, bx, bz, y, wh) => {
  deckBox(Math.abs(bx - ax) + 0.25, wh, Math.abs(bz - az) + 0.25, (ax + bx) / 2, y, (az + bz) / 2, 0xd6d4ce);
  solid(ax, az, bx, bz, 0.125, y, y + wh);
};
// the car park (CP): over the ground floor each deck a 30 cm slab, columns every three bays, white bay lines, a parapet
// round every deck - open to the ramp lane only where its ramps leave and arrive, and on the ground floor at the way in -
// and the ramps' own walls, the lane's outer side open between them. The lane's ends are closed: a wall at the south,
// the stair tower at the north with the P signs on top
{
  const { x0, x1, z0, z1, h, lane, door } = CP, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, top = (CP.levels - 1) * h;
  const CONC = 0xa9a69e, WALL = 0xd6d4ce, LINE = 0xeeeeee, box = deckBox, wall = deckWall;
  setBatch(new Map());
  for (let k = 0; k < CP.levels; k++) {
    const y = k * h;
    if (k) box(x1 - x0, 0.3, z1 - z0, cx, y - 0.28, cz, CONC);
    else box(x1 - x0, 0.02, z1 - z0 + 1.6, cx, 0, cz - 0.8, CONC); // the ground floor, out to the pavement
    wall(x0, z0, x0, z1, y - 0.28, 1.38);
    wall(x0, z1, x1, z1, y - 0.28, 1.38);
    wall(x0, z0, k ? x1 : door, z0, y - 0.28, 1.38);
    wall(x1, k ? z0 + 7.5 : z0, x1, k < CP.levels - 1 ? z1 - 7.5 : z1, y - 0.28, 1.38);
    for (let n = 0; n <= 22; n++) for (const [x, w] of [[x0 + 2.5, 5], [cx, 10], [x1 - 2.5, 5]]) box(w, 0.01, 0.12, x, y + 0.02, z0 + 7.5 + 2.5 * n, LINE);
    box(0.12, 0.01, 55, cx, y + 0.02, cz, LINE); // down the middle of the double row
  }
  for (const x of [x0, cx, x1, x1 + lane]) for (let n = 0; n < 7; n++) {
    box(0.5, top, 0.5, x, 0, z0 + 15 + 7.5 * n, WALL);
    solid(x, z0 + 15 + 7.5 * n, x, z0 + 15 + 7.5 * n, 0.3, 0, top);
  }
  for (const r of CP_RAMPS) { // (heading south, so + is the deck's side)
    strip(r, -lane / 2, 0.02, lane / 2, 0.02, CONC);
    strip(r, -lane / 2, -0.28, lane / 2, -0.28, CONC);
    strip(r, -lane / 2, -0.28, -lane / 2, 1.1, WALL);
    strip(r, lane / 2, -0.28, lane / 2, 1.1, WALL, i => r.P[i].z < z1 - 8 && r.P[i].z > z0 + 8);
  }
  wall(x1, z0, x1 + lane, z0, 0, top + 1.1);
  box(lane + 0.25, top + 6, 6, x1 + lane / 2, 0, z1 + 3, WALL); // the stair tower
  for (const [ax, az, bx, bz] of [[x1, z1, x1 + lane, z1], [x1 + lane, z1, x1 + lane, z1 + 6], [x1 + lane, z1 + 6, x1, z1 + 6], [x1, z1 + 6, x1, z1]]) solid(ax, az, bx, bz, 0, 0, top + 6);
  endBatch();
  const lights = []; // tube lights under every deck and ramp over a floor: along the aisles, and down the lane
  for (let k = 1; k < CP.levels; k++) for (let n = 0; n < 9; n++) for (const x of [x0 + 8.75, x1 - 8.75])
    lights.push(new THREE.BoxGeometry(0.15, 0.06, 1.5).translate(x, k * h - 0.31, z0 + 5 + 7.5 * n));
  for (const r of CP_RAMPS.slice(1)) for (let i = 1; i < r.N; i += 3) lights.push(new THREE.BoxGeometry(0.15, 0.06, 1.5).translate(r.P[i].x, r.P[i].y - 0.31, r.P[i].z));
  scene.add(new THREE.Mesh(mergeGeometries(lights), new THREE.MeshBasicMaterial({ color: 0xfffbe8 })));
  // at night their light on the floors under them and down every ramp, and lamps on the open roof's side walls
  for (let k = 0; k < CP.levels - 1; k++) for (let n = 0; n < 9; n++) for (const x of [x0 + 8.75, x1 - 8.75])
    POOLS.push([new THREE.Matrix4().makeScale(13, 1, 11).setPosition(x, k * h + 0.15, z0 + 5 + 7.5 * n), 0.9, true]), GLOWS.push([x, k * h + h - 0.35, z0 + 5 + 7.5 * n, 120, 16, true]);
  for (const r of CP_RAMPS.slice(1)) for (let i = 1; i < r.N; i += 3) GLOWS.push([r.P[i].x, r.P[i].y - 0.35, r.P[i].z, 120, 16, true]);
  for (const r of CP_RAMPS) for (let i = 1; i < r.N; i += 3) roadPool(r, i, 0, 9, 8, 0.9, true);
  for (let n = 0; n < 4; n++) for (const [x, to] of [[x0, 1], [x1, -1]]) {
    const z = z0 + 8.75 + 17.5 * n;
    lampPost(x, top, z, x + to, z, 0.7, 1, true);
    POOLS.push([new THREE.Matrix4().makeScale(18, 1, 20).setPosition(x + to * 8, top + 0.15, z), 1, true]);
  }
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = 128;
  g.fillStyle = '#1c4f8a'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#fff'; g.font = 'bold 104px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('P', 64, 72);
  const sign = new THREE.MeshBasicMaterial({ map: Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace }) });
  for (const [x, z, turn] of [[x1 - 0.15, z1 + 3, -Math.PI / 2], [x1 + lane / 2, z1 - 0.02, Math.PI]]) { // to the avenue, and south
    const p = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), sign);
    p.position.set(x, top + 3.5, z);
    p.rotation.y = turn;
    scene.add(p);
  }
}
