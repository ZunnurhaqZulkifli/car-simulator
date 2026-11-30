// cars/bmw-550d-mk2.js - the m550 (?car=m550 or ?car=bmw-550d-mk2): its model, how its parts are found, its chassis.
import { addCar } from './registry.js';
// a 540d M Sport turned nose-first, its rims cut out of its black trim so only they spin, Cerium Grey for its chrome,
// cognac seats, and every part named by its role
export default addCar('m550', {
  name: 'BMW M550d xDrive', page: 'bmw-550d-mk2', model: '/models/bmw-m550d-g30.glb', length: 4.963, wheelbase: 2.975, redline: 6200,
  credit: ['BMW 5-Series Sedan (G30) LCI', 'https://sketchfab.com/3d-models/bmw-5-series-sedan-g30-lci-c2910a4e0d154f2ebdc41e6265eaaac3', 'by', 'Mona x Supercars', 'https://sketchfab.com/Car2022'],
  grip: 2.2, stiff: 1.75,
  chassis: { m: 1950, front: 0.53, rear: 0.6 },
  paint: /\|paint_(body|parts)\|/, paintColor: 0x403c38, glass: /\|glass\|/, glassPlain: true, // dark graphite, like the garage photo
  wheels: /\|wheel_/, tyre: /\|wheel_tyre_\d\|/,
  steering: { re: /\|cabin_wheel\|/, near: [0.395, 0.92, 0.385] }, // (it shares its mesh with the centre console)
  tail: { re: /\|tail_lights\|/, fromMap: true, idle: 0.25, brake: 6 },
  lamps: { head: /\|head_accents\|/, tail: /\|tail_lights\|/ },
  exhaustX: 0.5, exhaustBoth: true, // tips both sides
});
