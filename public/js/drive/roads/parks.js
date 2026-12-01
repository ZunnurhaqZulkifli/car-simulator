// roads/parks.js - north of Midtown: the drift park (DP), the drag strip (DS), the mall (MP). Uses: roads/core.
import { makeRoad } from './core.js';
// north of Midtown, off its x 1000 street carried on out of its ring: the drift park, a 390 x 120 m pad on its west side;
// the drag strip, a loop off its east side - out along z 150, north up the strip (the start line at z 320, the finish
// 402.3 m on), back along z 1250; and the mall at its end, its car park first
export const DRAG = { x: 1250, z0: 320, z1: 722.3 };
export const DP = makeRoad([[992.5, 0, 600], [800, 0, 600], [600, 0, 600]], false, 60, 0.05);
export const DS = makeRoad([[1007.5, 0, 150], [1150, 0, 150], [1235, 0, 185], [1250, 0, 270], [1250, 0, DRAG.z0], [1250, 0, DRAG.z1], [1250, 0, 1080], [1250, 0, 1130],
  [1235, 0, 1215], [1150, 0, 1250], [1007.5, 0, 1250]], false, 9, 0.05);
export const MP = makeRoad([[1000, 0, 1300], [1000, 0, 1460]], false, 90, 0.05);
