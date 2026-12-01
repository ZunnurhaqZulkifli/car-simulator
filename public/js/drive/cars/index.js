// cars/index.js - the drivable cars: one import per car file (cars/<page slug>.js), in the order the garage lists them and the basement parks them; PARKED.
import { CARS } from './registry.js';
import './bmw-x1-xdrive20d.js';
import './bmw-m3-touring.js';
import './bmw-m5-cs.js';
import './bmw-140i.js';
import './bmw-320d.js';
import './bmw-550d-mk2.js';
import './bmw-m5-e60.js';
import './porsche-911-gt3-rs.js';
import './bmw-335i-e90.js';
import './honda-nsx-r.js';
import './nissan-gt-r-nismo.js';
import './audi-rs6-avant.js';
import './bmw-m3-f80.js';
import './bmw-x3-m40i.js';
import './mercedes-amg-a45s.js';
import './mercedes-s400d.js';
import './mercedes-actros-1848.js';
import './bmw-530e.js';
export { CARS };
// the cars the basement parks, each in its own bay (a rig doesn't fit down there: it starts at the fuel depot)
export const PARKED = Object.values(CARS).filter(C => !C.trailer);
