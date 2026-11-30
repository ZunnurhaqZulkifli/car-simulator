// config.js - what the page was opened with (?car=, ?test_drive=1, ?at=) and the car it drives (CAR); starts the Genting land's download. Uses: cars.
import { CARS } from './cars/index.js';
// ?car= takes a key above or the car page's slug (the main menu's Drive links); ?test_drive=1 runs the car page
// without saving - for trying things out, the drive otherwise saves the car like its own page does
export const query = new URLSearchParams(location.search), TEST_DRIVE = query.has('test_drive');
// the land round the Genting / Kuantan run, gzipped tiles of (height + 100) * 5 << 2 | flag (tools/karak/gen.mjs)
export const karakLandIn = fetch('/js/karak-terrain.bin?v=6').then(r => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
export const CAR = CARS[query.get('car')] || Object.values(CARS).find(c => c.page === query.get('car')) || CARS.x1;
