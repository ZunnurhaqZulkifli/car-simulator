// roads/melaka.js - Melaka's streets (MK_STREETS), at the end of its road in from Ayer Keroh (ML). Uses: roads/johor.
import { JT, townStreets } from './johor.js';
// Melaka (JT.melaka, from OpenStreetMap - tools/johor/town.mjs - in its own frame about Christ Church): its real streets
// round the old town by the Melaka River - Jalan Laksamana by the Stadthuys, Jonker Street (Jalan Hang Jebat), Heeren
// Street (Jalan Tun Tan Cheng Lock), round St Paul's Hill (Jalan Kota) to Menara Taming Sari and the seafront
export const MELAKA = JT.melaka, MK_STREETS = townStreets(MELAKA);
