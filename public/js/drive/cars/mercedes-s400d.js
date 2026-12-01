// cars/mercedes-s400d.js - the s400d (?car=s400d or ?car=mercedes-s400d): its model, how its parts are found, its chassis.
import { addCar } from './registry.js';
// Nieve5677's W222 with its whole cabin, stood up nose-first (it came lying on its back), left-hand drive as built, in
// Obsidian Black on bright silver 19" turbine wheels. Prep names its parts by role, cuts the wheels and the steering
// wheel out of its merged meshes (the wheel shrunk to a real one's 0.385 m), keys its lamps (the LED eyebrows lit as
// DRLs, the projectors with the headlights, the tail lamps' red fins and lens, their white feet in R), blacks the
// widescreen's driver half, cuts what no camera sees and simplifies the rest
export default addCar('s400d', {
  name: 'Mercedes-Benz S 400 d', page: 'mercedes-s400d', model: '/models/mercedes-s400d.glb?v=1', length: 5.125, wheelbase: 3.035, redline: 5200,
  credit: ['Mercedes-Benz S-class (Mk6)(W222) HQ Interior', 'https://sketchfab.com/3d-models/mercedes-benz-s-class-mk6w222-hq-interior-c2fe0916576241b385ef4845bb916b61', 'by', 'Nieve5677', 'https://sketchfab.com/iori308408'],
  grip: 1.9, stiff: 0.85, // AIRMATIC in Comfort: a two-tonne saloon that leans
  chassis: { m: 2075, front: 0.52, rear: 0.55, h: 0.55 }, // 4MATIC: a fixed 45:55 split
  paint: /\|paint_\d+\|/, paintColor: 0x15171b, glass: /\|glass_\d+\|/, glassPlain: true, // Obsidian Black metallic
  paintMat: { metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.03 }, // metallic under clear coat
  wheels: /\|wheel_(rim|tyre|disc)_\d+\|/, tyre: /\|wheel_tyre_\d+\|/, // the calipers stay put
  // the rim's circle fit and lean (tilt), the wheel 7 cm under where it was modelled (its rim crossed the middle of the
  // widescreen from any seat) so the whole screen shows over it; the eye 0.455 over the wheel, 0.16 over the screen's
  // cowl, as the BMWs sit over their dash; the live cluster on the widescreen's blacked driver half, as tall and as wide
  steering: { re: /\|cabin_steering_\d+\|/, near: [0.391, 0.747, 0.602], tilt: 13.9, eye: [0, 0.455, -0.55], depth: 0.09, look: 0.245, inset: 0.02, size: 0.37 },
  tail: { re: /\|tail_lights_\d+\|/, idle: 0.25, brake: 6 }, // (1: the red fins, 2: the lens over them)
  // the signals and the brake glow on the body's outer lamps; reverse: the white foot of each tail lamp
  lamps: { head: /\|head_lights_\d+\|/, tail: /\|tail_lights_\d+\|/, mirror: /\|mirror_lights_\d+\|/, reverse: /\|reverse_lights_\d+\|/ },
  exhaustX: 0.55, exhaustBoth: true, // a trapezoid tip at each end of the bumper's chrome strip
});
