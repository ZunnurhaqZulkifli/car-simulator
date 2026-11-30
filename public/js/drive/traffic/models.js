// traffic/models.js - the NPCs' models (instanced, nearest 10 of each), their boxes and lamps. Uses: traffic/lanes, render, traffic/npcs, car/body, three.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { texQuality, scene } from '../render.js';
import { blob } from '../car/body.js';
import { NPC_MODELS } from './lanes.js';
import { npcs } from './npcs.js';
// drawing them: each model's parts (once loaded), a box for the rest, and their lamps at night
export const NPC_DETAIL = 10, npcParts = NPC_MODELS.map(() => null), npcM = new THREE.Matrix4(), npcE = new THREE.Euler(0, 0, 0, 'YXZ');
NPC_MODELS.forEach(([name], m) => new GLTFLoader().loadAsync(`/models/npc/${name}.glb`).then(({ scene: g }) => {
  texQuality(g);
  const parts = [];
  g.traverse(o => {
    if (!o.isMesh) return;
    const im = new THREE.InstancedMesh(o.geometry, o.material, NPC_DETAIL);
    if (o.material.name === 'npc_paint') im.setColorAt(0, new THREE.Color(1, 1, 1)); // (tinted per car)
    Object.assign(im, { count: 0, frustumCulled: false, visible: false });
    scene.add(im);
    parts.push(im);
  });
  npcParts[m] = parts;
}));
export const npcBox = new THREE.InstancedMesh(mergeGeometries([new THREE.BoxGeometry(1.8, 0.7, 4.4).translate(0, 0.6, 0), new THREE.BoxGeometry(1.5, 0.55, 2.2).translate(0, 1.2, -0.2)]),
  new THREE.MeshLambertMaterial(), npcs.length);
npcBox.setColorAt(0, new THREE.Color(1, 1, 1));
npcBox.frustumCulled = false;
export const NPC_LIT = 600, npcLamps = new THREE.Points(new THREE.BufferGeometry()
  .setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(NPC_LIT * 12), 3)).setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(NPC_LIT * 12), 3)),
  new THREE.PointsMaterial({ size: 0.5, map: blob('rgba(255,255,255,1)', 0.25), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
npcLamps.frustumCulled = false;
scene.add(npcBox, npcLamps);
