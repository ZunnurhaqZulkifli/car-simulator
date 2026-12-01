// config.js - what the page was opened with (?car=, ?test_drive=1, ?at=, ?country=, ?stream=0), the car it drives (CAR), the country (country) and its fuel tanks' places (placeKey); starts the downloads of its lands (LANDS_IN). Uses: cars, countries.
import { CARS } from './cars/index.js';
import { countryOf } from './countries/index.js';
// ?car= takes a key above or the car page's slug (the main menu's Drive links); ?test_drive=1 runs the car page
// without saving - for trying things out, the drive otherwise saves the car like its own page does
export const query = new URLSearchParams(location.search), TEST_DRIVE = query.has('test_drive');
// the world streamed (world/stream.js: the run to Johor Bahru's towns and squares built near the car, dropped far from
// it); ?stream=0 builds it all as the page loads, as before
export const STREAM = query.get('stream') !== '0';
export const CAR = CARS[query.get('car')] || Object.values(CARS).find(c => c.page === query.get('car')) || CARS.x1;
export const country = countryOf(query.get('country')); // (read once: another country is another page load)
// its lands' tiles (countries/index.js: lands - Malaysia's runs', gzipped), downloading from now on: each awaited by
// world/land.js before its world is built. Another country's aren't fetched
export const LANDS_IN = Object.fromEntries(Object.entries(country.lands ?? {}).map(([k, url]) => [k, fetch(url).then(r => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())]));
// a station's or pit lane's place in the fuel tanks (/tanks/<place>): Malaysia's as it always was, another country's
// with its code first (de:station:<x>,<z>, de:pit:<at>). home and tanker aren't put through it: shared by every country
export const placeKey = key => country.code === 'my' ? key : `${country.code}:${key}`;
