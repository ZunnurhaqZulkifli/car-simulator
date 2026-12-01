// cars/bmw-m3-touring.js - the m3 (?car=m3 or ?car=bmw-m3-touring): its model, how its parts are found, its chassis.
import { addCar } from './registry.js';
export default addCar('m3', {
  name: 'BMW M3 CS Touring', page: 'bmw-m3-touring', model: '/models/bmw-m3-cs-touring.glb', length: 4.801, wheelbase: 2.857, redline: 7200,
  grip: 2.4, // g: track-biased tyres, the GT-R's grip (everyday cars: 0.92)
  chassis: { m: 1850, front: 0.52, rear: 0.75 }, // M xDrive, rear-biased (all of it in 2WD)
  stiff: 2.4, // the GT-R's springs and bars (its page starts in M Chassis Sport, as the GT-R's in SUSP Normal)
  credit: ['2025 BMW M3 CS Touring', 'https://sketchfab.com/3d-models/2025-bmw-m3-cs-touring-ebda8c29a8ef4ec789391e918d52ef55'],
  glass: /Window_Material1\|/,
  glassPlain: true,
  wheels: /Wheel1A_3D/, tyre: /Wheel1A_3D/,
  // inside the one-piece interior, which comes twice: a see-through layer over a solid glow layer. Turned, the two
  // speckle through each other, so the see-through layer's wheel is left out
  steering: { re: /InteriorA_Material1\||^red_Int\|/, near: [0.375, 0.885, 0.35], drop: /^m3cs\w*InteriorA_Material1\|/ },
  // its lights are layered so that no layer's glow shows through: a soft red glow is laid over each tail light instead
  tail: { keep: v => v.y > 0.75 && v.y < 1 && Math.abs(v.x) > 0.45 }, // the clusters at the rear corners
  lamps: { head: /LightEmissiveA_Material1\|/, tail: /LightEmissiveA_Material1\|/ },
  exhaustX: 0.4, exhaustBoth: true, // tips both sides
});
