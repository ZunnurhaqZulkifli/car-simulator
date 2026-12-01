// roads/batu-pahat.js - Batu Pahat's streets (BP_STREETS), at the end of FT50 in from Ayer Hitam (BL). Uses: roads/johor.
import { JT, townStreets } from './johor.js';
// Batu Pahat (JT.batuPahat, from OpenStreetMap - tools/johor/town.mjs - in its own frame about Jalan Rahmat): the town
// centre's real streets on the east bank of Sungai Batu Pahat, Jalan Kluang (FT50) in to its roundabout, Dataran Penggaram
export const BATU_PAHAT = JT.batuPahat, BP_STREETS = townStreets(BATU_PAHAT);
