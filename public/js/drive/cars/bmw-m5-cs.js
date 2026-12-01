// cars/bmw-m5-cs.js - the m5 (?car=m5 or ?car=bmw-m5-cs): its model, how its parts are found, its chassis.
import { addCar } from './registry.js';
export default addCar('m5', {
  name: 'BMW M5 CS', page: 'bmw-m5-cs', model: '/models/bmw-m5-competition.glb', length: 4.983, wheelbase: 2.982, redline: 7200, 
  grip: 2.4, stiff: 2.4, // as agile as the GT-R: its grip, springs and bars (M Chassis Sport by default, as the GT-R's SUSP Normal)
  chassis: { m: 1825, front: 0.53, rear: 0.75 },
  credit: ['2021 BMW M5 Competition', 'https://sketchfab.com/3d-models/2021-bmw-m5-competition-29a4c13761cb40e6a050871bd40a0963'],
  glass: /^bMAT_Glass1\|(?!bSM_FrontKit)/, glassPlain: true, // (not the headlight lenses)
  wheels: /Wheel1A_3D|\|bSM_(Hub|Disk)_/, tyre: /Wheel1A_3D/, // the calipers (bSM_Brake_) stay put
  // in the interior's merged meshes: found by its rim, which sits here
  steering: { re: /^bMAT_Details_(MAT1|INT1)\|bD_Body_/, near: [0.4, 0.96, 0.405] },
  // one light material for every lamp: its rear half (tail lights, third brake light) glows
  tail: { re: /^bMAT_Lights1\|/, fromMap: true, idle: 0.25, brake: 6, keep: v => v.y > 0.8 }, // (signals: up in the clusters, not on the bumper)
  lamps: { head: /^bMAT_Lights1\|bSM_FrontKit/, tail: /^bMAT_Lights1\|bSM_RearKit/, mirror: /^bMAT_Lights1\|bANC_Door_[LR]_0[456]_/ },
  exhaustX: 0.5, exhaustBoth: true, // tips both sides
});
