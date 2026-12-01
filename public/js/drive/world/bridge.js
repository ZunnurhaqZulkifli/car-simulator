// world/bridge.js - the bridge over the autobahn. Uses: roads, world/build, render, three.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scene } from '../render.js';
import { BR, nearestSample } from '../roads/index.js';
import { setBatch, strip, solid, setPiece } from './build.js';
setPiece('core'); // (world/build: the piece it's built in)
// the bridge: parapets along its pavements once it's off the ground, the deck's edges and underside, and piers every
// ~21 m - two columns under a cap - none on the autobahn's carriageways or the on-ramp, one in the median
{
  const up = i => BR.P[i].y > 0.4, mid = nearestSample(BR, 2000, -750), piers = [];
  setBatch(new Map());
  for (const s of [1, -1]) {
    strip(BR, s * 7.5, 0, s * 7.5, 1.1, 0xd6d4ce, up);
    strip(BR, s * 7.5, -1.5, s * 7.5, 0, 0xb8b5ad, up);
  }
  strip(BR, -7.5, -1.5, 7.5, -1.5, 0xb8b5ad, i => BR.P[i].y > 1.5);
  for (let i = 0; i < BR.N; i++) {
    const p = BR.P[i], h = p.y - 1.5;
    if (h < 1 || !(i === mid || (i % 7 === 0 && Math.abs(p.x - 2000) > 21))) continue;
    for (const o of [-4, 4]) {
      piers.push(new THREE.BoxGeometry(1.2, h + 0.1, 1.2).translate(p.x, (h - 0.1) / 2, p.z + o));
      solid(p.x, p.z + o, p.x, p.z + o, 0.85, -0.1, h);
    }
    piers.push(new THREE.BoxGeometry(1.6, 0.8, 13).translate(p.x, h - 0.4, p.z));
  }
  scene.add(new THREE.Mesh(mergeGeometries(piers), new THREE.MeshLambertMaterial({ color: 0xc4c1b9 })));
}
