// car/parked.js - the basement's parked cars: every other drivable car's model in its bay, loaded and warmed as you near (ugTick). Uses: cars, roads, config, car/body, render, state, car/model, three.
import '../world/terrain.js'; // (after its top-level await, as when drive.html was one script)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PARKED } from '../cars/index.js';
import { CAR } from '../config.js';
import { env, renderer, scene, texQuality, camera } from '../render.js';
import { UG_BAYS, inBasement, UG, ugSpot, HOME } from '../roads/index.js';
import { state } from '../state.js';
import { windowGlass, shadow, envLit, paintOf } from './body.js';
import { modelParts, is } from './model.js';
// the basement's parked cars: every drivable car but this one, nose out in its own bay, its model made up as this car's
// (paint, glass), standing still. Loaded one at a time for the levels round the car (on a deck, the ones its ramps lead
// to), drawn only on the car's level (both, on a ramp), and kept - hidden up in the garage, so back down there's nothing
// to load again - until the car's 300 m from home (all of them: ~700 MB of textures and buffers; at the bottom deck they
// are all loaded anyway). Each is drawn once as it loads, wherever it is (behind a slab, out of view): on the Mac (ANGLE
// on Metal) a model's pipelines are built and its textures and buffers sent at its first draw, and a level's cars first
// coming into view together stalled that frame 200-500 ms. Instead its shaders compile in parallel, its textures go up
// a few a frame, then it's drawn once - one car at a time as they come in
export const ugCars = PARKED.map((C, n) => ({ C, b: UG_BAYS[n], g: null })).filter(p => p.C !== CAR);
export const parkedGlass = windowGlass.clone(); // (from the seat too)
export let ugQueue = Promise.resolve(), ugWarm = [], ugWarmed; // (loaded, not drawn yet - with its textures still to send; drawn this frame)
export function ugRelease(g) { // its geometry, materials and textures (not the scene's own reflections)
  const mats = new Set();
  g.traverse(o => { if (o.isMesh && o.material !== shadow.material) { o.geometry.dispose(); mats.add(o.material); } });
  for (const m of mats) if (m !== parkedGlass) { for (const t of Object.values(m)) if (t?.isTexture && t !== env) t.dispose(); m.dispose(); }
  for (let i = envLit.length; i--;) if (mats.has(envLit[i][0])) envLit.splice(i, 1);
  g.removeFromParent();
}
export function ugTick() {
  ugWarmed?.traverse(o => o.frustumCulled = true);
  ugWarmed = undefined;
  const w = ugWarm[0];
  if (w && !w.g.parent) ugWarm.shift(); // (let go meanwhile)
  else if (w?.tex.length) for (const t0 = performance.now(); w.tex.length && performance.now() - t0 < 4;) renderer.initTexture(w.tex.shift()); // its textures, ~4 ms a frame
  else if (w) ugWarmed = ugWarm.shift().g;
  const inside = inBasement(state.x, state.z, state.y), near = Math.hypot(state.x - HOME.x, state.z - HOME.z) < 300;
  for (const p of ugCars) {
    const dy = Math.abs(p.b.y - state.y);
    if (!near && p.g) ugRelease(p.g), p.g = null;
    if (!inside) { if (p.g) p.g.visible = p.g === ugWarmed; continue; }
    if (!p.g && dy < UG.h * 1.2) {
      const g = p.g = new THREE.Group(), at = ugSpot(p.b, p.C.length);
      g.position.set(at.x, at.y, at.z);
      g.rotation.y = at.heading;
      g.add(new THREE.Mesh(shadow.geometry, shadow.material)).children[0].position.y = 0.03;
      scene.add(g);
      ugQueue = ugQueue.then(() => p.g === g && new GLTFLoader().loadAsync(p.C.model)).then(m => {
        if (!m) return;
        const root = new THREE.Group();
        for (const q of modelParts(p.C, m.scene, paintOf(p.C))) root.add(new THREE.Mesh(q.geo, is(q, p.C.glass) ? parkedGlass : q.mat));
        g.add(root);
        texQuality(root);
        if (p.g !== g) return ugRelease(g); // (driven off while it loaded)
        const tex = new Set();
        root.traverse(o => o.isMesh && Object.values(o.material).forEach(t => t?.isTexture && tex.add(t)));
        renderer.compileAsync(g, camera, scene).then(() => ugWarm.push({ g, tex: [...tex] })); // (its shaders, in parallel - the next car's load doesn't wait)
      }).catch(e => console.warn(`${p.C.name} not parked:`, e));
    }
    if (p.g) p.g.visible = dy < UG.h - 0.2 || p.g === ugWarmed;
  }
  ugWarmed?.traverse(o => o.frustumCulled = false);
}
