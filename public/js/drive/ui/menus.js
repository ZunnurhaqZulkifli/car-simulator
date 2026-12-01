// ui/menus.js - the garage, mechanic, home, pit and departures menus: their car lists, swapCar, home's countries, the departures board and a flight (fly), when each opens. Uses: cars, countries, config, state, ui/panel, world.
import { CARS } from '../cars/index.js';
import { COUNTRIES, countryUrl } from '../countries/index.js';
import { CAR, query, country } from '../config.js';
import { startBay, inBay, atHome, inSite, startUg, inPit } from '../state.js';
import { SHOPS } from '../world/country.js';
import { setPanel } from './panel.js';
// the garage: stop inside it (or in a car park bay) and the car list opens; picking another car restarts the drive in
// it, here (in the bay: ?at=bay<n>; in a pit garage: ?at=pits at the racetrack, ?at=ring at the Nordschleife; the
// basement's bays have it in home's menu: ?at=basement, in the new car's own bay)
export const garageEl = document.getElementById('garage');
for (const id of ['garage-cars', 'pit-cars', 'home-cars']) document.getElementById(id).innerHTML = Object.values(CARS).map(c => {
  const [, make, model] = /^(\S+) (.+)$/.exec(c.name); // the make small over the model, M cars with the M stripes (as the main menu's cards)
  return `<button class="car${c === CAR ? ' on' : ''}" data-car="${c.page}"><span class="ph${c.thumb === false ? ' none' : ''}">${c.thumb === false ? ''
    : `<img src="/img/car-thumbs/${c.page}.jpg" alt="" loading="lazy" decoding="async">`}${c === CAR ? '<em>Driving now</em>' : ''}</span>`
    + `<small>${/\bM\d/.test(c.name) ? '<i class="m"></i>' : ''}${make}</small><span class="nm">${model}</span></button>`;
}).join('');
if (CAR.stock) document.querySelectorAll('.menu [data-tab="tune"], .menu [data-tab="dyno"], .menu [data-tab="handling"]').forEach(b => b.remove()); // (the truck: every part as delivered)
export const swapCar = (page, at) => { // the car page saves on its way out
  query.set('car', page);
  if (at) query.set('at', at); else query.delete('at');
  location.search = query;
};
export let garageClosed = !!startBay; export const setGarageClosed = v => (garageClosed = v); // closed for this visit (and in the bay a swap started in); reopens after driving out and back in
garageEl.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b?.dataset.car && b.dataset.car !== CAR.page) swapCar(b.dataset.car, inBay() ?? (atHome() > 0 ? 'home' + (atHome() + 1) : undefined));
  else if (b) { garageClosed = true; garageEl.hidden = true; }
});
// the mechanic: stop in its bay and its menu opens the car menu on the car's own servicing, tuning or dyno tab.
// Servicing and engine repairs only show in the car menu here - the mechanic is where the car gets fixed
export const shopEl = document.getElementById('shop');
export let shopClosed = false, wasInShop = false; export const setShopClosed = v => (shopClosed = v), setWasInShop = v => (wasInShop = v);
shopEl.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  shopClosed = true;
  shopEl.hidden = true;
  if (b.dataset.tab) setPanel(true, b.dataset.tab);
});
export const inShop = () => SHOPS.some(p => inSite(p, 4, 5));
// a flight to another country, from the departures desk, home's countries or a teleport there: its line over everything
// for a moment (#flight), then the page again with ?country= (countryUrl: the car, the test drive, the time and weather
// kept, ?at= dropped - or the teleport's, at: tp<n>) - a reload like a car swap's, the car page saving on its way out
export const flightEl = document.getElementById('flight');
export const fly = (code, at) => {
  if (!flightEl.hidden) return;
  const to = COUNTRIES[code];
  flightEl.querySelector('b').textContent = `${to.flight} to ${to.city}`;
  flightEl.querySelector('small').textContent = `Leaving ${country.name}…`;
  flightEl.hidden = false;
  setTimeout(() => location.search = countryUrl(code, location.search, at), 1600);
};
// home's garage, and its basement's bays with the engine off: the mechanic's tabs and the house's fuel tank (atPump);
// in a bay the car list and the countries too (closed in the bay a swap started in). Another country is a flight; the
// one you're in does nothing, one not built yet is greyed
export const homeEl = document.getElementById('home'), homeSwap = document.getElementById('home-swap');
document.getElementById('home-countries').innerHTML = Object.values(COUNTRIES).map(c => `<button data-country="${c.code}"${c === country ? ' class="on"' : ''}${c.soon ? ' disabled' : ''}>`
  + `<svg viewBox="0 0 24 24" aria-hidden="true"><text x="12" y="16" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor" stroke="none">${c.label}</text></svg>`
  + `${c.name}<small>${c === country ? 'You are here' : c.soon ? 'Coming soon' : 'Fly there'}</small></button>`).join('');
export let homeClosed = !!startUg; export const setHomeClosed = v => (homeClosed = v);
homeEl.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || b.disabled || b.dataset.car === CAR.page || b.dataset.country === country.code) return;
  if (b.dataset.car) return swapCar(b.dataset.car, 'basement');
  if (b.dataset.country) return fly(b.dataset.country);
  homeClosed = true;
  homeEl.hidden = true;
  if (b.dataset.tab) setPanel(true, b.dataset.tab);
});
// the pit garage: the mechanic's menu and the car list in one, and the fuel rig (atPump)
export const pitEl = document.getElementById('pit');
export let pitClosed = false; export const setPitClosed = v => (pitClosed = v);
pitEl.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || b.dataset.car === CAR.page) return;
  if (b.dataset.car) return swapCar(b.dataset.car, inPit()?.at ?? 'pits');
  pitClosed = true;
  pitEl.hidden = true;
  if (b.dataset.tab) setPanel(true, b.dataset.tab);
});
// the departures desk at the airfield (DESK, state.js: atDesk), stopped in its box with the engine off: the board, a line
// a country - its flight, city, country, side of the road and status. A flight's line flies there; yours (You are here)
// does nothing, one not built yet (Coming soon) is greyed
export const deskEl = document.getElementById('desk');
document.getElementById('desk-board').innerHTML = '<div><span>Flight</span><span>To</span><span>Country</span><span>Drives on</span><span>Status</span></div>'
  + Object.values(COUNTRIES).map(c => `<button data-country="${c.code}"${c === country ? ' class="on"' : ''}${c.soon ? ' disabled' : ''}><b>${c.flight}</b><span>${c.city}</span>`
  + `<span>${c.name}</span><span>${c.side === 'left' ? 'Left' : 'Right'}</span><em>${c === country ? 'You are here' : c.soon ? 'Coming soon' : 'Boarding'}</em></button>`).join('');
export let deskClosed = false; export const setDeskClosed = v => (deskClosed = v);
deskEl.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || b.disabled || b.dataset.country === country.code) return;
  if (b.dataset.country) return fly(b.dataset.country);
  deskClosed = true;
  deskEl.hidden = true;
});
