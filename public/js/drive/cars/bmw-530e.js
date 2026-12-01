// cars/bmw-530e.js - the e530 (?car=e530 or ?car=bmw-530e): its model, how its parts are found, its chassis.
import { addCar } from './registry.js';
import m550 from './bmw-550d-mk2.js';
export default addCar('e530', { ...m550, name: 'BMW 530e xDrive', grip: 2.2, page: 'bmw-530e', redline: 6500, paintColor: 0x1a3363 }); // the M550d's body, in blue like the garage photo
