// cars/nissan-gt-r-nismo.js - the gtr (?car=gtr or ?car=nissan-gt-r-nismo): its model, how its parts are found, its chassis.
import { addCar } from './registry.js';
// the N-Attack Package car, as it comes: nose-first, right-hand drive, Nismo white on black
// wheels and gold calipers. Prep merges each wheel's ~150 pieces (and each caliper's 24) into one mesh, so it draws as
// few meshes as the other cars, and cuts the steering wheel out of the one-piece interior (rim, spokes, pods, paddles)
export default addCar('gtr', {
  name: 'Nissan GT-R NISMO', page: 'nissan-gt-r-nismo', model: '/models/nissan-gt-r-nismo.glb', length: 4.69, wheelbase: 2.78, redline: 7100,
  credit: ['2017 Nissan GT-R Nismo (R35) N-Attack Package', 'https://sketchfab.com/3d-models/2017-nissan-gt-r-nismo-r35-n-attack-package-7cd3306866984e44979cb9b12e340c12'],
  grip: 2.4, stiff: 2.4, wind: 6, // the Nismo's sticky Dunlops, stiff springs and bars
  chassis: { m: 1720, front: 0.54, rear: 0.7, h: 0.48 }, // ATTESA E-TS: rear-biased, up to 50:50 when the rears slip
  glass: /Window_Material1\|/, glassPlain: true,
  wheels: /Wheel1A_3D/, tyre: /Wheel1A_3D/, // the calipers stay put
  // the wheel on its own (its spokes reach 9 cm behind the rim); the cluster in front of the binnacle's side walls,
  // which would clip the speedo and the small gauges, and over the model's own dials
  // + the hub's red R: a decal of the badge mesh (its other badges lie outside the wheel's disc, so stay put)
  steering: { re: /\|cabin_steering\||^\w*_2017BadgeA_Material1\|/, near: [-0.37, 0.889, 0.278], depth: 0.1, look: 0.12, inset: 0.15, size: 0.42 },
  tail: { re: /LightA_Material1\|/, fromMap: true, idle: 0.25, brake: 6, keep: v => v.y > 0.7 && Math.abs(v.x) > 0.4 }, // the four round lamps
  lamps: { head: /LightA_Material1\|/, tail: /LightA_Material1\|/ },
  exhaustX: 0.61, exhaustBoth: true, // a pair of tips at each corner
  arrows: [3.9, 90.85, 9.1], // in the binnacle's empty top corners
});
