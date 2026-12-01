// cars/bmw-x1-xdrive20d.js - the x1 (?car=x1 or ?car=bmw-x1-xdrive20d): its model, how its parts are found, its chassis.
import { addCar } from './registry.js';
export default addCar('x1', {
  name: 'BMW X1 xDrive20d', page: 'bmw-x1-xdrive20d', model: '/models/bmw-x1-e84.glb?v=2', length: 4.477, wheelbase: 2.76, redline: 4850, // rpm, for the phone pad's shift lights
  credit: ['BMW X1 2013', 'https://sketchfab.com/3d-models/bmw-x1-2013-302b32456b054dbdb5b72a08aca2bb80', 'by', 'DEMON_SCARY1235', 'https://sketchfab.com/szymonpasterczyk734'],
  wheelsCredit: ['2020 BMW X1 xDrive 18d', 'https://sketchfab.com/3d-models/2020-bmw-x1-xdrive-18d-4ca3a2247af44e51919074565ed93486'], // its M Y-spoke wheels
  // the E84 LCI: its parts named by role in prep (the wheels and the steering wheel cut out of merged meshes, the
  // wheel scaled up to a real one's size), on black M Y-spoke wheels off the F48's model
  paint: /^x1_paint\|/, glass: /^x1_glass\|/,
  wheels: /^x1_(tyre|rim|disc|cap)/, tyre: /^x1_tyre/,
  steering: { re: /^cabin_steering\|/, near: [0.361, 1.038, 0.336], inset: 0.09 }, // (the rim's centre, by a circle fit); the cluster in front of the binnacle hood's lip
  tail: { re: /^x1_tail/, idle: 0.25, brake: 6, keep: v => v.y < 1.25 }, // (the clusters, not the third brake light up by the spoiler)
  lamps: { head: /^x1_head/, tail: /^x1_tail/ },
  exhaustX: 0.45,
  arrows: [37.6, 62.4, 15.42], // where the E84's own turn arrows sit (BMW ST1205)
  grip : 1.6,
  chassis: { m: 1650, front: 0.53, rear: 0.6, h: 0.6 }, // kg, the front's share of the weight, the rear's of the drive (xDrive), CG height m
  stiff: 0.6, // tall and softly sprung
});
