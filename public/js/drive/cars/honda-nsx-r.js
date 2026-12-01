// cars/honda-nsx-r.js - the nsx (?car=nsx or ?car=honda-nsx-r): its model, how its parts are found, its chassis.
import { addCar } from './registry.js';
// the stock JDM car - already nose-first and right-hand drive, as built, the steering wheel a node of
// its own, the spare wheel under the front lid left out of the wheels; prep paints its own white wheels (not grey
// metal), dims its lamps' baked glow and masks the cabin trim's alpha so the dash can't paint over the turned wheel
export default addCar('nsx', {
  name: 'Honda NSX-R', page: 'honda-nsx-r', model: '/models/honda-nsx-r-1992.glb', length: 4.42, wheelbase: 2.53, redline: 8000,
  credit: ['1992 Honda NSX-R', 'https://sketchfab.com/3d-models/1992-honda-nsx-r-a21edb35a7714774a10b74642e815ca2'],
  grip: 2.2, stiff: 2.3, // the NSX-R's stiffer springs and bars
  chassis: { m: 1230, front: 0.42, rear: 1, h: 0.42 }, engine: 'mid', // mid-engined
  paint: /^\w*MI_1213_Body_Paint_006\|/, paintColor: 0xd81a24, glass: /^\w*MI_Glass1\||^glass_light\|\w*SM_Body_/, glassPlain: true, // Formula Red, metallic; the black roof stays (the screen behind the seats is on its lamps' glass)
  paintMat: { metalness: 0.55, roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.03 },
  wheels: /Ani_(Wheel_[FB][LR]\d|Disc_Scale_FR)/, tyre: /^\w*MI_Tyre1\|\w*Ani_/, // (not the calipers, or the spare under the front lid)
  steering: { re: /SK_Body_Bones/, near: [-0.329, 0.707, 0.399], look: 0.085, inset: 0.03, size: 0.5 }, // the whole wide binnacle, both dials clear of the rim
  tail: { re: /^\w*MI_Light1\|/, idle: 0.25, brake: 6, keep: v => v.y < 0.85 }, // (the bar, not the third brake light on the spoiler)
  lamps: { head: /^(\w*MI_Light1|glass_light)\|\w*SM_Bumper_F/, tail: /^(\w*MI_Light1|glass_light)\|\w*SM_Light_B/ },
  popups: { re: /SK_Light_F/, lit: /^(\w*MI_Light1|glass_light)\|/, hinge: [0.67, 1.51], angle: 23 }, // the pods swing up about the lids' rear edge until the lenses face ahead
  exhaustX: 0.55, exhaustBoth: true, // a tip each side
  arrows: [14.7, 85.3, 25.8], // in the empty windows either side of the dials
});
