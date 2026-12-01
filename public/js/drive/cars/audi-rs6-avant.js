// cars/audi-rs6-avant.js - the rs6 (?car=rs6 or ?car=audi-rs6-avant): its model, how its parts are found, its chassis.
import { addCar } from './registry.js';
// as it comes: nose-first, left-hand drive, on 22s with red calipers; painted Nardo Grey, the solid grey the RS 6 launched
// in. Prep merges each wheel's ~140 pieces (and each caliper's) into one mesh and cuts the steering wheel - rim, spokes,
// badges, buttons and the paddles behind it - out of the interior meshes
export default addCar('rs6', {
  name: 'Audi RS 6 Avant', page: 'audi-rs6-avant', model: '/models/audi-rs6-avant.glb?v=2', length: 4.995, wheelbase: 2.929, redline: 6900,
  credit: ['2020 Audi RS6 Avant', 'https://sketchfab.com/3d-models/2020-audi-rs6-avant-980dbda2cbbb4bae8decaed2fa80aa0c'],
  grip: 2.2, stiff: 1.9, wind: 4, // quattro on 285/30 R22s, the RS sport suspension's springs and bars
  chassis: { m: 1950, front: 0.57, rear: 0.6, h: 0.55 }, // the V8 ahead of the front axle; quattro's 40:60
  paint: /Paint_Material1\|/, paintColor: 0x717476, glass: /Window_Material1\|/, glassPlain: true,
  paintMat: { metalness: 0.05, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.03 }, // solid paint under clear coat
  wheels: /Wheel1A_3D/, tyre: /Wheel1A_3D/, // the calipers stay put
  // (depth: the paddles reach 16 cm behind the rim); the cluster in the C8's screen opening, on the screen, above its lower lip
  steering: { re: /\|cabin_steering/, near: [0.381, 0.913, 0.465], depth: 0.18, look: 0.095, inset: 0.02, size: 0.38 },
  tail: { re: /LightA_Material1\|/, fromMap: true, idle: 0.25, brake: 6, keep: v => v.y > 0.7 && v.y < 1.1 }, // the clusters, not the bumper reflectors or the roof's brake light
  lamps: { head: /LightA_Material1\|/, tail: /LightA_Material1\|/ },
  exhaustX: 0.62, exhaustBoth: true, // the big oval tips at the diffuser's ends
});
