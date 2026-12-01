// cars/bmw-140i.js - the m140 (?car=m140 or ?car=bmw-140i): its model, how its parts are found, its chassis.
import { addCar } from './registry.js';
export default addCar('m140', {
  name: 'BMW M140i xDrive', page: 'bmw-140i', model: '/models/bmw-m140i.glb?v=4', length: 4.324, wheelbase: 2.69, redline: 7400, 
  grip: 2.2, stiff: 1.45,
  chassis: { m: 1600, front: 0.54, rear: 0.6 },
  credit: ['2018 BMW M140i', 'https://sketchfab.com/3d-models/2018-bmw-m140i-24f09cc46773424fb2a3922427f1c37d', 'by'],
  paint: /^iBody1\|/, glass: /^iGlass_Clear_Windshield1\|/, glassPlain: true,
  wheels: /^(iRim1|iTyres1|iBreak1)\|/, tyre: /^iTyres1\|/, // the (blue) calipers stay put
  steering: { re: /\|cabin_steering$/, near: [-0.37, 0.905, 0.2], inset: 0.06, size: 0.33, from: 'f30' }, // right-hand drive as built: the 320d's wheel (the same M Sport one) in place of its low-poly one; the cluster in front of the binnacle's lip
  tail: {}, // its lights are already full red, so they can't glow brighter: only the red glow over them shows braking
  lamps: { head: /^iWhite_Glow1\|/, tail: /^iRed_Glow1\|/, mirror: /^iMirror1\|/ },
  exhaustX: 0.5, exhaustBoth: true, // tips both sides
});
