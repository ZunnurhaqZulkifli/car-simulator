// world/ferris.js - Midtown's big wheel. Uses: roads, world/build, render, three.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scene } from '../render.js';
import { MID, X2, Z2 } from '../roads/index.js';
import { solid, setPiece } from './build.js';
setPiece('core'); // (world/build: the piece it's built in)
// Midtown's big wheel, in its park by the bridge: 110 m across on two pairs of legs, its axle 62 m up and along x (it
// faces the autobahn), 36 gondolas that hang level as it turns once every 15 minutes (turnFerris, each frame)
export const [ferrisX, ferrisZ] = MID.bend((X2[4] + X2[5]) / 2, (Z2[1] + Z2[2]) / 2); // (its park's middle, bent)
export const FERRIS = { x: ferrisX, y: 62, z: ferrisZ, r: 55, a: 0, at: new THREE.Matrix4() };
export const ferris = new THREE.Group(), gondolas = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 2.6, 3.4), new THREE.MeshLambertMaterial({ color: 0xd94a3a }), 36);
{
  const steel = new THREE.MeshLambertMaterial({ color: 0xeef0f2 }), hub = new THREE.Vector3(FERRIS.x, FERRIS.y, FERRIS.z), legs = [], spin = [];
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    const foot = new THREE.Vector3(FERRIS.x + sx * 10, 0, FERRIS.z + sz * 32), top = hub.clone().setX(FERRIS.x + sx * 4), d = top.clone().sub(foot);
    legs.push(new THREE.CylinderGeometry(0.9, 0.9, d.length(), 8).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()))
      .translate((foot.x + top.x) / 2, top.y / 2, (foot.z + top.z) / 2));
    solid(foot.x, foot.z, foot.x, foot.z, 1.2);
  }
  scene.add(new THREE.Mesh(mergeGeometries(legs), steel));
  for (const x of [-3, 3]) {
    spin.push(new THREE.TorusGeometry(FERRIS.r, 0.7, 8, 96).rotateY(Math.PI / 2).translate(x, 0, 0));
    for (let k = 0; k < 18; k++) spin.push(new THREE.CylinderGeometry(0.25, 0.25, FERRIS.r, 4).translate(0, FERRIS.r / 2, 0).rotateX(k * Math.PI / 9).translate(x, 0, 0));
  }
  spin.push(new THREE.CylinderGeometry(2.5, 2.5, 9, 16).rotateZ(Math.PI / 2));
  ferris.add(new THREE.Mesh(mergeGeometries(spin), steel));
  ferris.position.copy(hub);
  scene.add(ferris, gondolas);
}
export function turnFerris(dt) {
  ferris.rotation.x = FERRIS.a += dt * 2 * Math.PI / 900;
  for (let k = 0; k < 36; k++) {
    const a = FERRIS.a + k * Math.PI / 18;
    gondolas.setMatrixAt(k, FERRIS.at.makeTranslation(FERRIS.x, FERRIS.y + FERRIS.r * Math.cos(a) - 2.2, FERRIS.z + FERRIS.r * Math.sin(a)));
  }
  gondolas.instanceMatrix.needsUpdate = true;
}
turnFerris(0);
