// roads/circuit.js - the racetrack (T), its road (TR) and pit lane (PL), the team garage (PIT). Uses: roads/core.
import { makeRoad, nearestSample } from './core.js';
// the racetrack: ~9 km on the plain south of the hills, laid out as straights and arcs from the start line, heading
// east. Fast: the 1.5 km pit straight, then 300-500 m bends and esses down the east side. Slow: a left-right-left
// chicane, another splitting the back straight, then the infield - a tight left, a quick right, a 150° near-hairpin,
// two rights - before the west straight back to the pits
export function circuit(start, legs) { // [length] a straight, [radius, degrees] a bend (- = a left-hander); a point every ~50 m
  let [x, z, h] = start;
  const pts = [];
  for (const [a, deg] of legs) {
    if (deg === undefined) for (let k = 1, n = Math.ceil(a / 50); k <= n; k++) pts.push([x + Math.cos(h) * a * k / n, 0, z + Math.sin(h) * a * k / n]);
    else {
      const d = deg * Math.PI / 180, s = Math.sign(d), cx = x - s * a * Math.sin(h), cz = z + s * a * Math.cos(h);
      for (let k = 1, n = Math.ceil(Math.abs(d) * a / 40); k <= n; k++) pts.push([cx + s * a * Math.sin(h + d * k / n), 0, cz - s * a * Math.cos(h + d * k / n)]);
      h += d;
    }
    [x, , z] = pts.at(-1);
  }
  return pts;
}
// the back straight's 645 m and the west straight's 853.9 m are the lengths that bring it back round to the start
export const trackPts = circuit([2700, -2350, 0], [[1500], [300, -90], [300], [500, 40], [500, -40], [200], [35, -45], [35, 90], [35, -45], [300],
  [400, -90], [500], [30, 55], [30, -110], [30, 55], [645], [70, -90], [350], [120, 60], [200], [45, -150], [300], [60, 90], [250], [40, 90], [600],
  [80, -90], [853.9], [250, -90]]);
console.assert(Math.hypot(trackPts.at(-1)[0] - 2700, trackPts.at(-1)[2] + 2350) < 1, 'the circuit should close', trackPts.at(-1));
export const T = makeRoad(trackPts.slice(0, -1), true, 14, 0); // half: the track and its verges
export const ISF = nearestSample(T, 3100, -2350); // the start / finish line, by the grandstand
// the track road: south off the valley road 400 m past the mechanic, down to the circuit's main straight
export const TR = makeRoad([[3550, 0, -1231], [3555, 0, -1500], [3610, 0, -1800], [3600, 0, -2100], [3552, 0, -2343]], false, 5.6);
// the pit lane: off the track just out of the last bend, 30 m to its left past the garages, back on before turn 1.
// The garages open onto it; the team's own is the one at the start line (PIT), where the car is serviced, tuned,
// dyno'd, refuelled and swapped
export const PL = makeRoad([[2730, 0, -2352], [2800, 0, -2362], [2870, 0, -2376], [2930, 0, -2380], [3300, 0, -2380], [3670, 0, -2380],
  [3730, 0, -2376], [3800, 0, -2362], [3870, 0, -2352]], false, 6, 0);
export const PG = makeRoad([[2990, 0, -2395], [3100, 0, -2395], [3210, 0, -2395]], false, 8, 0); // the garages' floors (not drawn)
export const PIT = { x: 3100, z: -2396 };
export const PITS = [{ ...PIT, rot: 0, at: 'pits', piece: 'core' }]; // the team's garage, its ?at= for a car swapped there and its piece (roads/pieces.js)
