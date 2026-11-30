// ui/menus.js - the garage, mechanic, home and pit menus: their car lists, swapCar, when each opens. Uses: cars, config, state, ui/panel, world/workshops.
import { CARS } from '../cars/index.js';
import { CAR, query } from '../config.js';
import { startBay, inBay, atHome, inSite, startUg, inPit } from '../state.js';
import { SHOPS } from '../world/workshops.js';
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
// home's garage, and its basement's bays with the engine off: the mechanic's tabs and the house's fuel tank (atPump);
// in a bay the car list too (closed in the bay a swap started in)
export const homeEl = document.getElementById('home'), homeSwap = document.getElementById('home-swap');
export let homeClosed = !!startUg; export const setHomeClosed = v => (homeClosed = v);
homeEl.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || b.dataset.car === CAR.page) return;
  if (b.dataset.car) return swapCar(b.dataset.car, 'basement');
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
