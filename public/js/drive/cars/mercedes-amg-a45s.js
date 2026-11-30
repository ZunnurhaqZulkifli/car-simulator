// cars/mercedes-amg-a45s.js - the a45 (?car=a45 or ?car=mercedes-amg-a45s): its model, how its parts are found, its chassis.
import { addCar } from './registry.js';
// as it comes: nose-first, left-hand drive, grey with its AMG side decals and red aero accents (its own paint: no
// `paint`, the decals are in its texture), on 19s with red calipers. Prep names its parts by role, splits the lamps'
// baked-lit glow map by role (the eyebrow DRLs lit, the projectors with the headlights, the third brake light only
// braking, the reversing lights in R), blacks the MBUX widescreen's driver half and cuts what no camera can see
export default addCar('a45', {
  name: 'Mercedes-AMG A 45 S', page: 'mercedes-amg-a45s', model: '/models/mercedes-amg-a45s.glb?v=1', length: 4.445, wheelbase: 2.729, redline: 7200,
  credit: ['2023 Mercedes-Benz A45 S AMG 4Matic', 'https://sketchfab.com/3d-models/2023-mercedes-benz-a45-s-amg-4matic-7dcef373c52c44ffb0bfbd85a1da1ed2'],
  grip: 2.1, stiff: 1.9, // Pilot Sport 4 S on AMG RIDE CONTROL: firmer than the M140i, about the RS 6 (its page's DYNAMIC SELECT firms it up)
  chassis: { m: 1720, front: 0.59, rear: 0.3, h: 0.5 }, // 4MATIC+: front-driven, up to half to the rear
  glass: /\|glass_\d+\|/, glassPlain: true,
  wheels: /\|wheel_(rim|tyre|disc)_\d\|/, tyre: /\|wheel_tyre_\d\|/, // the calipers stay put
  // the rim's circle fit and lean (tilt: its own buttons out-count it on drive.html's ring search), where it is modelled;
  // the eye 1.5 cm under the usual 0.3 (0.18 over the screen's top, as the others sit over their dash); the live
  // cluster inside the MBUX widescreen's blacked driver half (as tall; it follows the wheel's x, 1 cm left of the
  // screen's middle) - the rim's top crosses its upper corners, as in the car
  steering: { re: /\|cabin_steering_\d\|/, near: [0.355, 0.904, 0.269], tilt: 19.8, eye: [0, 0.285, -0.55], depth: 0.12, look: 0.116, inset: 0.02, size: 0.3 },
  tail: { re: /\|tail_lights_\d\|/, idle: 0.25, brake: 6 }, // (2: the third brake light, a third as bright: dark until braking)
  // the signals and the brake glow on the body's outer lamps; reverse: the white pane in each tailgate lamp
  lamps: { head: /\|head_lights_\d\|/, tail: /\|tail_lights_1\|/, mirror: /\|mirror_lights_\d\|/, reverse: /\|reverse_lights_\d\|/ },
  exhaustX: 0.52, exhaustBoth: true, // a pair of round tips at each end of the diffuser
});
