// cars/bmw-320d.js - the f30 (?car=f30 or ?car=bmw-320d): its model, how its parts are found, its chassis.
import { addCar } from './registry.js';
// a BeamNG car cut down to an M Sport 320d, its wheels, tyres and steering wheel fitted and its cabin's parts named cabin_
export default addCar('f30', {
  name: 'BMW 320d', page: 'bmw-320d', model: '/models/bmw-320d-f30.glb?v=3', length: 4.633, wheelbase: 2.81, redline: 5500,
  credit: ['BMW 3 Series MK6 (F30)', 'https://sketchfab.com/3d-models/bmw-3-series-mk6-f30-2011-2018-087efd9833714af2a68561bde9181985', 'by', 'DEMON_SCARY1235', 'https://sketchfab.com/szymonpasterczyk734'],
  grip: 1.6, stiff: 1.15, // M Sport springs
  chassis: { m: 1550, front: 0.49, rear: 1 },
  drift: true, // on a wet or snowy road, the road's real friction (the others keep their share of their dry grip)
  paint: /^F30paint\|/, paintColor: 0x1f3866, glass: /^F30_glass\|/, glassPlain: true, // blue, like the garage photo
  wheels: /\|wheel_/, tyre: /^F30_tyre\|/,
  // its wheel raised 6 cm over the column's cover (v=3, tools/f30/raise-wheel.mjs), the head left where it was: the hub
  // hides the cover's face, which showed over it as a plate floating in front of the dash, and the rim's top crosses the binnacle
  steering: { re: /\|cabin_steering$/, near: [0.366, 0.937, 0.339], eye: [0, 0.24, -0.55], look: 0.07, size: 0.3 }, // between the rim and the column's cover
  tail: {}, // its brake lights are thin strips: the red glow over each tail light shows braking
  lamps: { head: /^F30_headlight\|.*\|_12[01]$/, tail: /^F30_optikazad\|/, mirror: /^F30_signal_[LR]\|.*\|_10[01]$/ }, // (not the fog lights)
  exhaustX: 0.44,
});
