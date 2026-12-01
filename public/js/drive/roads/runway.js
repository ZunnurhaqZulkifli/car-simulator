// roads/runway.js - the airfield's runway (RW) and the departures desk's stop by its terminal (DESK). Uses: roads/core.
import { makeRoad } from './core.js';
export const RW = makeRoad([[150, 0, -2950], [150, 0, -450]], false, 30, 0); // half: out past its shoulders
// the departures desk: a yellow box 7 m by 3 along the terminal's north end, on the forecourt between it and the road in
// (AR) - flat ground off every road, clear of the street's lamps. Stopped in it with the engine off, its board opens
// (ui/menus.js); rot 0: the box's long side runs along x (state.js: atDesk)
export const DESK = { x: 320, z: -784, rot: 0 };
