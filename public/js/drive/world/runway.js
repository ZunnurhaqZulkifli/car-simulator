// world/runway.js - the runway: asphalt, markings, numbers. Uses: world/build, roads, render, three.
import * as THREE from 'three';
import { scene } from '../render.js';
import { RW } from '../roads/index.js';
import { strip, paint, endBatch, setPiece } from './build.js';
setPiece('core'); // (world/build: the piece it's built in)
// the runway: asphalt, paler shoulders, white edges, a dashed centre line, piano keys at the thresholds, the aiming
// point's bars 400 m in from each end, and its numbers, upright for the way in at each end
strip(RW, -22.5, 0.011, 22.5, 0.011, 0x333336);
for (const s of [1, -1]) {
  strip(RW, s * 22.5, 0.009, s * 30, 0.009, 0x8a8a84);
  paint(RW, s * 21.5, 0.9);
  paint(RW, s * 6, 3, i => Math.abs(i - 133) < 8 || Math.abs(i - (RW.N - 133)) < 8);
}
paint(RW, 0, 0.9, i => i > 60 && i < RW.N - 60 && i % 20 < 10);
for (let o = -18.9; o < 19; o += 3.15) paint(RW, o, 1.8, i => (i > 3 && i < 18) || (i > RW.N - 18 && i < RW.N - 3));
endBatch();
for (const [text, z, turn] of [['36', -2850, Math.PI], ['18', -550, 0]]) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = 256; c.height = 128;
  g.fillStyle = '#fff'; g.font = 'bold 120px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 128, 68);
  const n = new THREE.Mesh(new THREE.PlaneGeometry(18, 9).rotateX(-Math.PI / 2).rotateY(turn),
    new THREE.MeshLambertMaterial({ map: Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace }), transparent: true }));
  n.position.set(150, 0.025, z);
  scene.add(n);
}
