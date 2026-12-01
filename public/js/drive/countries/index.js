// countries/index.js - the countries (COUNTRIES): one per page load, picked by ?country= (config.js: country); a flight to another is the page reloaded in it (countryUrl).
// An entry: its code (?country=), name, label (its card's tile), flight, city and side (its line on the airport's
// departures board: the flight there, the city it lands in, the side of the road it drives on), start (the ?at= a drive
// starts at without one: state.js), tz (its clock's zone), wx (Live weather's spot: lat, lon), place (Live's name for it, else
// city), tropical (Live: no winter - weather/sky.js), world (what it loads) and lands (its runs' land tiles, gzipped: their
// downloads start as the page loads - config.js - and its world is built once they're in: world/land.js). Its world is
// its pack, countries/<code>/index.js (world/country.js imports the one driven in). Japan is listed, not built (soon:
// its card is greyed, and ?country=jp falls back to Malaysia). A country's code is in FuelTankController's
// list too: its stations' and pit lanes' fuel tanks (config.js: placeKey).
export const COUNTRIES = {
  // world 'all': every road and world module Malaysia's pack imports; its lands: the Genting / Kuantan run's
  // (tools/karak/gen.mjs: (height + 100) * 5 << 2 | flag) and the run to Johor Bahru's (tools/johor/gen.mjs) - their ?v=
  // as the runs' data's (js/karak.js, js/johor.js)
  my: { code: 'my', name: 'Malaysia', label: 'MY', flight: 'DR 101', city: 'Kuala Lumpur', side: 'left', start: 'basement', tz: 'Asia/Kuala_Lumpur', wx: [3.139, 101.687], tropical: true, world: 'all',
    lands: { karak: '/js/karak-terrain.bin?v=6', johor: '/js/johor-terrain.bin?v=1' } },
  // world 'ring': the Nordschleife (countries/de), a drive starting outside its team garage
  de: { code: 'de', name: 'Germany', label: 'DE', flight: 'DR 202', city: 'Nürburg', side: 'right', start: 'ring', tz: 'Europe/Berlin', wx: [50.335, 6.947], place: 'the Nürburgring', world: 'ring' },
  jp: { code: 'jp', name: 'Japan', label: 'JP', flight: 'DR 303', city: 'Tokyo', side: 'left', soon: true, tz: 'Asia/Tokyo', wx: [35.68, 139.76] },
};
// the country a code names if it's built; otherwise (unknown, missing, coming soon) Malaysia
export const countryOf = code => Object.hasOwn(COUNTRIES, code) && !COUNTRIES[code].soon ? COUNTRIES[code] : COUNTRIES.my;
// a flight: this page's query (search) with ?country=code, the car, ?test_drive and the time and weather kept; ?at= dropped
// (the only param naming a place: one in the country left), so the drive starts at the new country's own start - or set
// to at, a place there (a teleport's: tp<n>, countries/teleports.js)
export const countryUrl = (code, search = location.search, at) => { const q = new URLSearchParams(search); q.set('country', code); if (at) q.set('at', at); else q.delete('at'); return '?' + q; };
console.assert(countryOf(null) === COUNTRIES.my && countryOf('xx') === COUNTRIES.my && countryOf('constructor') === COUNTRIES.my && countryOf('my') === COUNTRIES.my
  && countryUrl('jp', '?car=x1&at=bay3&test_drive=1&country=my&hour=5&sky=rain') === '?car=x1&test_drive=1&country=jp&hour=5&sky=rain'
  && countryUrl('de', '?car=x1&at=bay3&test_drive=1', 'tp2') === '?car=x1&at=tp2&test_drive=1&country=de', 'countries: an unknown ?country= is Malaysia; a flight drops ?at= (or sets it to a teleport there), keeps the other params');
