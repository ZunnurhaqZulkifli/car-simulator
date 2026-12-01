// node fetch.mjs - caches the OpenStreetMap data the Johor run is built from (Overpass, (c) OpenStreetMap contributors,
// ODbL) in .cache/: the North-South Expressway's southern route (E2), the roads off it into Melaka and Batu Pahat, the
// three towns (streets, water, coast, parks, buildings) and the places along the way. Only missing files are fetched
// (--fresh: all again); the public server is often busy: it backs off and retries. Elevation tiles and three.js come
// from tools/karak (dem.mjs, its .cache)
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const DIR = new URL('./.cache/', import.meta.url), UA = 'sim-app-route-builder/1.0 (personal project)';
fs.mkdirSync(DIR, { recursive: true });
fs.writeFileSync(new URL('.gitignore', DIR), '*\n');
const streets = '"highway"~"^(trunk|primary|secondary|tertiary|unclassified|residential)(_link)?$"';
const town = (s, w, n, e, coast) => `(way[${streets}](${s},${w},${n},${e});way["natural"~"^(coastline|beach)$"](${coast});relation["natural"="water"](${s},${w},${n},${e});way["natural"="water"](${s},${w},${n},${e});way["waterway"="riverbank"](${s},${w},${n},${e});way["leisure"~"^(park|pitch|stadium|garden)$"](${s},${w},${n},${e});way["landuse"="grass"](${s},${w},${n},${e});way["building"](${s},${w},${n},${e});way["man_made"~"^(pier|breakwater)$"](${s},${w},${n},${e});way["bridge"]["highway"](${s},${w},${n},${e}););out geom;`;
const QUERIES = {
  // the E2, Sungai Besi to Johor Bahru, both carriageways
  'e2.json': 'way["highway"="motorway"]["ref"~"(^|;)E2(;|$)"](1.40,101.60,3.10,103.85);out geom;',
  // the roads off it: Ayer Keroh to Melaka, Ayer Hitam to Batu Pahat (FT50), the E2's end into Johor Bahru
  'links.json': '(way["highway"~"^(motorway|trunk|primary|secondary)(_link)?$"](2.17,102.22,2.33,102.34);way["highway"~"^(motorway|trunk|primary|secondary)(_link)?$"](1.83,102.90,1.95,103.22);way["highway"~"^(motorway|trunk|primary|secondary)(_link)?$"](1.45,103.60,1.58,103.79););out geom;',
  // the towns: Melaka's old town and seafront, Batu Pahat's centre by Sungai Batu Pahat, Johor Bahru's centre and its waterfront
  'melaka.json': town(2.175, 102.225, 2.218, 102.272, '2.05,102.05,2.35,102.40'),
  'batu-pahat.json': town(1.832, 102.912, 1.872, 102.955, '1.70,102.75,1.95,103.00'),
  'jb.json': town(1.452, 103.732, 1.488, 103.785, '1.40,103.60,1.56,103.90'),
  // toll plazas, rest areas, fuel and workshops, and the towns' landmarks by name
  'poi.json': '(node["barrier"="toll_booth"](1.40,101.60,3.10,103.85);nwr["highway"~"^(services|rest_area)$"](1.40,101.60,3.10,103.85);nwr["amenity"~"^(fuel|car_repair)$"](2.17,102.22,2.22,102.28);nwr["amenity"~"^(fuel|car_repair)$"](1.83,102.91,1.875,102.96);nwr["amenity"~"^(fuel|car_repair)$"](1.45,103.73,1.49,103.79);nwr["shop"~"^(car_repair|tyres)$"](1.40,101.60,2.25,103.85);nwr["name"~"Stadthuys|Taming Sari|Christ Church|Famosa|Santiago|Paul|Jonker|Penggaram|Sultan Ibrahim|JB Sentral|Sultan Iskandar|Causeway|Tambak|Wong Ah Fook|Merdeka"](1.44,102.20,2.25,103.80););out center tags;',
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SERVERS = ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter']; // (tried in turn: the first is often full)
for (const [file, q] of Object.entries(QUERIES)) {
  const path = new URL(file, DIR);
  if (fs.existsSync(path) && !process.argv.includes('--fresh')) { console.log('have', file); continue; }
  for (let wait = 15000, n = 0; ; wait *= 2, n++) { // (curl: Node's own fetch can't resolve hosts in the sandboxed shell)
    let text = '';
    try { text = execFileSync('curl', ['-s', '-m', '300', '-A', UA, '--data-urlencode', 'data=[out:json][timeout:240];' + q, SERVERS[n % SERVERS.length]], { maxBuffer: 1 << 28 }).toString(); } catch {}
    if (text.includes('"elements"')) { fs.writeFileSync(path, text); console.log('fetched', file, text.length); break; }
    if (wait > 480000) throw new Error(`${file}: ${text.slice(0, 200)}`);
    console.log(file, 'busy, retrying in', wait / 1000, 's'); await sleep(wait);
  }
}
