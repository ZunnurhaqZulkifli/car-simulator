// roads/runway.js - the airfield's runway (RW). Uses: roads/core.
import { makeRoad } from './core.js';
export const RW = makeRoad([[150, 0, -2950], [150, 0, -450]], false, 30, 0); // half: out past its shoulders
