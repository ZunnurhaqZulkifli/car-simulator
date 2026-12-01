// cars/porsche-911-gt3-rs.js - the gt3 (?car=gt3 or ?car=porsche-911-gt3-rs): its model, how its parts are found, its chassis.
import { addCar } from './registry.js';
// already nose-first: its front lid split off the paint onto a gloss black of its own ("bonnet") and its rims white
export default addCar('gt3', {
  name: 'Porsche 911 GT3 RS', page: 'porsche-911-gt3-rs', model: '/models/porsche-911-gt3-rs.glb', length: 4.557, wheelbase: 2.453, redline: 9000,
  credit: ['2019 Porsche 911 (991.2) GT3 RS', 'https://sketchfab.com/3d-models/2019-porsche-911-9912-gt3-rs-97ea84db846e4945961dffb8b2d7af18'],
  grip: 2.8, // Cup tyres and downforce: the garage's grippiest
  chassis: { m: 1420, front: 0.39, rear: 1, h: 0.45 }, // the engine behind the rear axle
  engine: 'rear',
  stiff: 3.6, // race-car springs and bars: it barely leans
  paint: /^991_2phong2SG1\|/, paintColor: 0x8fd41e, glass: /^991_2phong18SG1\|/, glassPlain: true, // lime
  wheels: /Wheel1A_3D|^991_2phong2[01]SG1\|/, tyre: /Wheel1A_3D/, // the calipers stay put
  steering: { re: /^991_2phong9SG1\|/, near: [0.338, 0.815, 0.245], look: 0.115, inset: 0.15 }, // over the rims of its five dial tubes
  tail: { keep: v => v.y > 0.7 && v.y < 0.9 }, // the clusters (not the bumper reflectors or third brake light)
  lamps: { head: /^991_2phong8SG1\|/, tail: /^991_2phong12SG1\|/ },
  exhaustX: 0.06, exhaustBoth: true, // twin tips in the middle
});
