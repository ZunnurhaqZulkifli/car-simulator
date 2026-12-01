// roads/village.js - the village in the mountain loop and its roads (CR, SL, VL). Uses: roads/core, roads/mountain.
import { makeRoad, nearestSample } from './core.js';
import { atM } from './mountain.js';
// the village: old stone houses round a church square at 80 m, on flattened land in the middle of the mountain loop.
// Winding country roads lead to it from three places on the loop: one through it from the second west hairpin to the
// eastern valley (CR), one from its square down to the southern run (SL); a little lane loops round its upper end (VL)
export const VIL = { x: 5240, z: 320, y: 80, r: 170 };
export const CR = makeRoad([atM(4632, 290), [4700, 75, 300], [4800, 77, 270], [4890, 80, 300], [4960, 84, 360], [5040, 82, 350], [5110, 80, 315],
  [5160, 80, 320], [5230, 80, 330], [5300, 80, 325], [5370, 80, 345], [5450, 83, 400], [5520, 88, 480], [5600, 92, 520], [5700, 89, 590],
  [5780, 85, 690], [5850, 82, 760], [5920, 80.5, 840], atM(5985, 905)], false, 4.2, 1);
export const onCR = (x, z) => { const p = CR.P[nearestSample(CR, x, z)]; return [p.x, p.y, p.z]; };
export const SL = makeRoad([onCR(5240, 330), [5241, 80, 300], [5243, 80, 250], [5250, 80, 200], [5230, 80, 130], [5185, 75, 50], [5172, 67, -40],
  [5215, 59, -130], [5295, 51, -200], [5340, 43, -290], [5322, 35, -390], [5282, 27, -470], [5298, 19, -570], [5370, 12, -660],
  [5440, 7, -750], atM(5480, -890)], false, 4.2, 1);
export const VL = makeRoad([onCR(5178, 321), [5170, 80, 360], [5190, 80, 410], [5240, 80, 440], [5295, 80, 428], [5322, 80, 390], [5318, 80, 352], onCR(5310, 326)], false, 3, 0.05);
