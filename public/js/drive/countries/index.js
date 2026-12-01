// countries/index.js - the countries (COUNTRIES): one per page load, picked by ?country= (config.js: country); a flight to another is the page reloaded in it (countryUrl).
// An entry: its code (?country=), name, label (its card's tile), start (the ?at= a drive starts at without one:
// state.js), tz (its clock's zone) and world (what it loads). Malaysia is today's whole world. Germany and Japan are
// listed, not built (soon: their cards are greyed, and ?country= falls back to Malaysia); Germany's pack plugs in here,
// its entry with the roads and world modules it loads.
export const COUNTRIES = {
  // world 'all': every road and world module main.js imports. tz isn't read yet: Live weather keeps the Nordschleife's
  // clock and sky (weather/sky.js) till the Ring moves to Germany
  my: { code: 'my', name: 'Malaysia', label: 'MY', start: 'basement', tz: 'Asia/Kuala_Lumpur', world: 'all' },
  de: { code: 'de', name: 'Germany', label: 'DE', soon: true },
  jp: { code: 'jp', name: 'Japan', label: 'JP', soon: true },
};
// the country a code names if it's built; otherwise (unknown, missing, coming soon) Malaysia
export const countryOf = code => Object.hasOwn(COUNTRIES, code) && !COUNTRIES[code].soon ? COUNTRIES[code] : COUNTRIES.my;
// a flight: this page's query (search) with ?country=code, every other param kept (?car, ?at, ?test_drive ...)
export const countryUrl = (code, search = location.search) => { const q = new URLSearchParams(search); q.set('country', code); return '?' + q; };
console.assert(countryOf(null) === COUNTRIES.my && countryOf('xx') === COUNTRIES.my && countryOf('constructor') === COUNTRIES.my && countryOf('my') === COUNTRIES.my
  && countryUrl('jp', '?car=x1&at=bay3&test_drive=1&country=my') === '?car=x1&at=bay3&test_drive=1&country=jp', 'countries: an unknown ?country= is Malaysia; a flight keeps the other params');
