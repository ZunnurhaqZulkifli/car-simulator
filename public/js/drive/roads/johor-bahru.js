// roads/johor-bahru.js - Johor Bahru's streets (JB_STREETS), at the end of the E2 and Jalan Tebrau (JL). Uses: roads/johor.
import { JT, townStreets } from './johor.js';
// Johor Bahru (JT.johorBahru, from OpenStreetMap - tools/johor/town.mjs - in its own frame about JB Sentral): the city
// centre's real streets - Jalan Tebrau in to Jalan Wong Ah Fook, Jalan Tun Abdul Razak, the inner ring road, the Straits
// of Johor's waterfront - and the Causeway, as far as the border halfway over (a barrier across: no Singapore)
export const JOHOR_BAHRU = JT.johorBahru, JB_STREETS = townStreets(JOHOR_BAHRU);
