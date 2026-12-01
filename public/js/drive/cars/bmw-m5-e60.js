// cars/bmw-m5-e60.js - the e60 (?car=e60 or ?car=bmw-m5-e60): its model, how its parts are found, its chassis.
import { addCar } from './registry.js';
// merged by material under shuffled names: turned nose-first, its parts named by role (the rest cabin_) and its rims blacked
export default addCar('e60', {
  name: 'BMW M5 E60', page: 'bmw-m5-e60', model: '/models/bmw-m5-e60.glb?v=2', length: 4.855, wheelbase: 2.889, redline: 8250,
  credit: ['BMW M5 (E60)', 'https://sketchfab.com/3d-models/bmw-m5-e60-02b103c91e0947cb940a769851e69dd6', 'by', 'GT Cars: Hyperspeed', 'https://sketchfab.com/Car2022'],
  grip: 2.0, stiff: 1.7, wind: 8,
  chassis: { m: 1830, front: 0.52, rear: 1 },
  paint: /\|paint_\d+\|/, paintColor: 0xf2f2ee, glass: /\|glass_1\|/, glassPlain: true, // Alpine White
  wheels: /\|wheel_/, tyre: /\|wheel_tyre_1\|/,
  steering: { re: /\|cabin_/, near: [0.377, 0.903, 0.45], look: 0.13 }, // spread over several meshes: found by its rim
  tail: {},
  lamps: { head: /\|head_lights_1\|/, tail: /\|tail_lights_1\|/ },
  exhaustX: 0.5, exhaustBoth: true, // tips both sides
});
