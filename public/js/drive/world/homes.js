// world/homes.js - the homes built: garage and house. Uses: roads, render, world/lamps, world/merge, world/build, three.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scene } from '../render.js';
import { HOMES, HOME, pieceNear } from '../roads/index.js';
import { floodlit, glowAt, POOLS, homeGlass } from './lamps.js';
import { mergeSite } from './merge.js';
import { setPiece, piece, at } from './build.js';
// home: the garage, open to the drive (north), with the house beside it. Local +Z is north, +X east
for (const H of HOMES) {
  setPiece(pieceNear(H.x, H.z)); // (its drive's piece: world/build)
  at(piece, () => { // (streamed - the Kuantan home, the Genting safe house - built with its piece: world/build, at)
    const home = new THREE.Group();
    home.position.set(H.x, H.y ?? 0, H.z);
    home.rotation.y = H.rot ?? 0;
    const hBox = (w, h, d, color, x, y, z, Mat = THREE.MeshLambertMaterial) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new Mat({ color }));
      b.position.set(x, y, z);
      home.add(b);
    };
    const WALL = 0xece6da, ROOF = 0x4a3f3a;
    hBox(5.2, 0.05, 8.4, 0x55585c, 0, 0.03, 0);                        // garage floor
    for (const x of [-2.6, 2.6]) hBox(0.25, 3, 8.4, WALL, x, 1.5, 0);  // its side walls
    if (H !== HOME) hBox(5.45, 3, 0.25, WALL, 0, 1.5, -4.1);           // back wall (home's opens onto the basement's ramp)
    hBox(5.45, 0.6, 0.25, WALL, 0, 2.7, 4.1);                          // over the door
    hBox(5.8, 0.3, 9, ROOF, 0, 3.15, 0);                               // flat roof
    hBox(3, 0.05, 1.2, 0xfffbe8, 0, 2.97, 0, THREE.MeshBasicMaterial);  // ceiling light
    hBox(10, 5.6, 9, WALL, 7.9, 2.8, -0.2);                            // the house: two storeys
    const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-5.6, 0), new THREE.Vector2(5.6, 0), new THREE.Vector2(0, 2.8)]),
      { depth: 9.6, bevelEnabled: false }).translate(0, 0, -4.8), new THREE.MeshLambertMaterial({ color: ROOF }));
    roof.position.set(7.9, 5.6, -0.2);
    home.add(roof);
    const panes = [[4.6, 1.5], [10.9, 1.5], [4.6, 4.2], [7.9, 4.2], [10.9, 4.2]].map(([x, y]) => new THREE.BoxGeometry(1.4, 1.2, 0.1).translate(x, y, 4.31)); // windows (lit at night: kept out of the merge)
    hBox(1.1, 2.2, 0.1, 0x6b4a32, 7.9, 1.1, 4.31);                     // front door
    scene.add(home);
    // garden lamps down the drive and by the front door, and the garage lit
    floodlit(home, [[-3.8, 44, 0, 44], [-3.8, 22, 0, 22], [13.6, 7, 8, 7]], [[0, 42, 10, 16], [0, 22, 10, 18], [6, 9, 16, 9], [0, 0, 5, 8]], 0.5, 1.1, false);
    glowAt(home, [[0, 2.9, 0, 20, 7]]); // (a real light only near it: unshadowed, a longer reach shines through the roof onto the house's wall)
    for (const s of [-1, 1]) POOLS.push([home.matrixWorld.clone().multiply(new THREE.Matrix4().makeTranslation(-2.44 * s, 1.5, 0).multiply(new THREE.Matrix4().makeRotationZ(-s * Math.PI / 2)).scale(new THREE.Vector3(3, 1, 8))), 0.8, false]); // its side walls washed, inside: the garage lit seen from the drive
    mergeSite(home);
    home.add(new THREE.Mesh(mergeGeometries(panes), homeGlass));
  });
}
