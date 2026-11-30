// cars/mercedes-actros-1848.js - the actros (?car=actros or ?car=mercedes-actros-1848): its model, how its parts are found, its chassis.
import { addCar } from './registry.js';
// simonthedigger's MP1 Actros 4x2 tractor and its tandem-axle Shell tank semi-trailer: one model, split in prep into the
// tractor and its `trailer` (which rides the fifth wheel on its own: trailer, below), the parts named by role, the lamps
// keyed (the head lamps' glass dark until lit, the red tail bars), and a cab inside built for it (the model has none:
// tools/actros/drive/cab.mjs - dash, binnacle, seats, lining, the wheel that turns), left-hand drive. Every part as
// delivered (stock: no tuning, dyno or handling in the menus). length: the tractor's; width its body's (no mirrors) -
// its door windows clear from the cab too; track, tyreR its own
export default addCar('actros', {
  name: 'Mercedes-Benz Actros 1848 LS', page: 'mercedes-actros-1848', thumb: false, model: '/models/mercedes-actros-1848.glb?v=3', length: 5.542, wheelbase: 3.57, redline: 2100,
  credit: ['Fuel Truck', 'https://sketchfab.com/3d-models/fuel-truck-443da3cd0f4547c980e52168bfbe7b76', 'by', 'simonthedigger', 'https://sketchfab.com/abdullahjavedyo90'],
  grip: 0.75, stiff: 0.5, // truck tyres; a tall cab on its own springs that leans
  chassis: { m: 14300, front: 0.55, rear: 1, h: 1.25 }, // the rig empty, the tractor's CG
  width: 2.5, track: 2.0, tyreR: 0.538,
  wheels: /\|wheel_tyre_\d\|/, tyre: /\|wheel_tyre_\d\|/, // (the rear duals: one pivot a side)
  tail: { re: /\|tail_lights_\d\|/, idle: 0.25, brake: 6 }, // the bar at the tractor frame's end (the trailer's: trailer.tail)
  lamps: { head: /\|head_lights_\d\|/, tail: /\|tail_lights_\d\|/ },
  exhaust: [-1.15, 0.45, -0.6], // its tailpipe out to the right under the frame, ahead of the rear wheels (car space)
  glass: /\|glass_1\|/, glassPlain: true,
  // the built wheel (500 mm, its column 55° down: near, tilt; r: its disc, bigger than a car's), the eye 2.40 m up at the back
  // wall's seat; look / size: the live cluster on the binnacle's face (0.52 x 0.235, square to the eye), as wide
  steering: { re: /\|cabin_steering_\w+\|/, near: [0.55, 1.88, 2.08], tilt: 55, r: 0.3, depth: 0.1, eye: [0, 0.52, -0.48], look: 0.327, inset: 0.01, size: 0.59 },
  stock: true,
  // the semi-trailer: its node in the model; hitch: the kingpin on the fifth wheel's plate (car space: 0.77 m ahead of the
  // rear axle); axle: its tandem's middle that far behind the pin; span: its front and tail (m along it from the pin);
  // nose: the tractor's front (m ahead of its mid-wheelbase); its wheels and tail lamps; jackknife: the furthest the two
  // fold (degrees: ISO 1726 has a semi clear at least 90°; this model's tank meets the cab's back only past ~135°: assumed, tools/actros/drive/README.md);
  // cam: the chase camera's distance (x Settings') and the height it looks at (m), for a 15 m rig
  trailer: { node: 'trailer', hitch: [0, 0.917, -1.017], axle: 6.943, span: [1.455, -10.705], nose: 3.076, wheels: /^trailer_wheel_/, tail: /^trailer_tail_/, jackknife: 100, cam: [2.2, 2.2] },
});
