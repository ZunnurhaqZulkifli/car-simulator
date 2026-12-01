// world/solids.js - every box in the world that stands at bumper height made solid. Uses: render, world/merge.
import { scene } from '../render.js';
import { boxSolid } from './merge.js';
import { setPiece, ownerOf } from './build.js';
// every box built above that stands at bumper height is solid round its four sides: the garages' and the workshop's
// walls, the lift, pumps, canopy legs, the gantry's legs, the grandstand, benches (not floors, roofs or lintels)
scene.updateMatrixWorld();
for (const c of scene.children) { setPiece(ownerOf(c)); c.traverse(o => { if (o.geometry?.type === 'BoxGeometry') boxSolid(o); }); } // (as scene.traverse, each child's in its piece: world/build)
setPiece(null); // (the world's built: what's added from here on is no piece's - the car, the traffic, the sky)
