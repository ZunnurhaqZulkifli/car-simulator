// cars/bmw-335i-e90.js - the e90 (?car=e90 or ?car=bmw-335i-e90): its model, how its parts are found, its chassis.
import { addCar } from './registry.js';
// a BeamNG E90 kit cut down to one 335i: M Sport front and sills, LCI angel-eye lights, 18" double-spokes in black
// on made-up 225/40 R18 tyres, the sport seats moved in from the exploded set; levelled (it came 4.5° nose-down),
// spec-gloss swapped for plain materials and every part named by role
export default addCar('e90', {
  name: 'BMW 335i', page: 'bmw-335i-e90', model: '/models/bmw-335i-e90.glb', length: 4.549, wheelbase: 2.76, redline: 7000,
  credit: ['BMW 3 Series (E90) 2004-2012', 'https://sketchfab.com/3d-models/bmw-3-series-e90-2004-2012-1d3485a460a84fe6bde59bd8ee8f7334', 'by', 'DEMON_SCARY1235', 'https://sketchfab.com/szymonpasterczyk734'],
  grip: 1.9, stiff: 1.3, wind: 10,
  chassis: { m: 1600, front: 0.51, rear: 1 },
  paint: /^e90_paint\|/, paintColor: 0xb4b8bc, glass: /^e90_glass\|/, glassPlain: true, // Titanium Silver
  wheels: /\|wheel_/, tyre: /^e90_tyre\|/,
  steering: { re: /\|cabin_steering/, near: [0.369, 0.862, 0.404], look: 0.115, inset: 0.08, size: 0.295 }, // in front of its dial tubes' rims, whole in the wheel's upper opening
  tail: { re: /^e90_tail\|/, idle: 0.25, brake: 6 },
  lamps: { head: /^e90_lens\|/, tail: /^e90_tail\|/ },
  exhaustX: 0.48, exhaustBoth: true, // a tip each side
  arrows: [37.6, 62.4, 15.42], // where the E9x's own turn arrows sit (BMW ST502)
});
