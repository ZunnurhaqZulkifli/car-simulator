// car/model.js - the car's model's parts by name (modelParts), its lamp groups and pop-up pods, usingModel. Uses: render, car/body, three.
import '../world/terrain.js'; // (after its top-level await, as when drive.html was one script)
import * as THREE from 'three';
import { env } from '../render.js';
import { envLit } from './body.js';
// The car's model, once it loads; until then (or if it can't) the car built above stands in. Every mesh is baked into
// car space (metres, front +Z, left +X) so it can be sized, its
// wheels hung on pivots that spin and steer, and its steering wheel turned about its own rim. CAR's patterns say which
// part is which
export let usingModel = false; export const setUsingModel = v => (usingModel = v);
export const modelLamps = { 1: [], [-1]: [] }, modelTail = [], modelTailGlow = [], modelHeadGlow = [], modelHead = [], modelReverse = [];
export const popup = new THREE.Group(); export let popK = 0; export const setPopK = v => (popK = v); // pop-up headlamps (CAR.popups: the pods' parts, the ones that light, hinge [y, z], degrees up): their hinge, and how far up (0-1)
// a model's parts ({ id: "material|mesh|parent", mat, geo }) baked into car space - C's real length, tyres on the
// ground, centred - its paint parts in `paint`, its glass made up as C says: this car's, and the basement's parked ones
export const is = (p, re) => !!re && re.test(p.id);
export function modelParts(C, gltf, paint) {
  gltf.updateMatrixWorld(true);
  const parts = [], all = new THREE.Box3();
  gltf.traverse(o => o.isMesh && parts.push({ id: `${o.material.name}|${o.name}|${o.parent.name}`, mat: o.material, geo: o.geometry.clone().applyMatrix4(o.matrixWorld) }));
  for (const p of parts) { p.geo.computeBoundingBox(); all.union(p.geo.boundingBox); }
  const k = C.length / (all.max.z - all.min.z); // its real length; tyres on the ground, centred
  const norm = new THREE.Matrix4().makeScale(k, k, k)
    .multiply(new THREE.Matrix4().makeTranslation(-(all.min.x + all.max.x) / 2, -all.min.y, -(all.min.z + all.max.z) / 2));
  for (const p of parts) {
    p.geo.applyMatrix4(norm);
    p.geo.computeBoundingBox();
    if (is(p, C.paint)) p.mat = paint;                // Black Sapphire, or its paintColor
    if (p.mat.transmission) p.mat.transmission = 0;    // plain tinted glass: no second render pass every frame
    if (p.mat.clearcoat) Object.assign(p.mat, { envMap: env, envMapIntensity: 0.2 }), envLit.push([p.mat, 0.2]); // clear-coated paint/carbon: the studio lights would wash it white
    if (is(p, C.glass)) { // its windows go clear (below); the lamp lenses and mirror glass in it stay tinted (its own copy: a lens may share the material)
      p.mat = p.mat.clone();
      p.mat.opacity = 0.45;
      // glassPlain: a texture that's only the black frit round the edges (clear elsewhere, made for the transmission
      // above) goes for an even tint, and black "metal" glass, which reflects nothing, becomes glass that reflects
      // the sky through the transparency
      if (C.glassPlain) {
        Object.assign(p.mat, { map: null, metalness: 0, ior: 2.33, opacity: 0.6 });
        p.mat.specularColor?.setScalar(2.5);
      }
    }
  }
  return Object.assign(parts, { norm }); // (norm: a rig's trailer goes into car space the same way)
}
