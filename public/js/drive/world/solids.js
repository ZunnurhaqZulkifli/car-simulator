// world/solids.js - every box in the world that stands at bumper height made solid. Uses: render, world/merge.
import { scene } from '../render.js';
import { boxSolid } from './merge.js';
// every box built above that stands at bumper height is solid round its four sides: the garages' and the workshop's
// walls, the lift, pumps, canopy legs, the gantry's legs, the grandstand, benches (not floors, roofs or lintels)
scene.updateMatrixWorld();
scene.traverse(o => { if (o.geometry?.type === 'BoxGeometry') boxSolid(o); });
