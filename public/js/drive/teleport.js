// teleport.js - teleport(): the car set down somewhere, stopped, facing along the road (the teleport menu's buttons, the pad, probes). Uses: ui, carpage, state, car, camera, input, fx.
import { state } from './state.js';
import { rigReset } from './car/rig.js';
import { orbitYaw } from './input/look.js';
import { frame, carPage } from './carpage/frame.js';
import { setLastRoll } from './camera.js';
import { teleportEl, TELEPORTS, mapView } from './ui/map.js';
import { lapReset } from './ui/timers.js';
import { tracks } from './fx/skids.js';
import { sprung, setCamYaw } from './car/suspension.js';
teleportEl.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || !('to' in b.dataset || 'leave' in b.dataset)) return; // (a region tab: the menu stays)
  if (b.dataset.to) teleport(TELEPORTS[b.dataset.to][2]);
  teleportEl.hidden = true;
  frame.contentWindow.focus(); // its keys work natively again
});
export function teleport(to) {
  Object.assign(state, to, { speed: 0, steer: 0 });
  carPage.speed = 0;
  frame.contentWindow.crashSpeed = 0; // the car page carries on from a standstill
  sprung.speed = sprung.accel = setLastRoll(0); // no lurch from the speed it had
  setCamYaw(state.heading + orbitYaw); // the chase camera straight in behind it
  rigReset(); // (its trailer straight behind)
  for (const t of tracks) t.at = null; // no tyre mark across the map
  Object.assign(mapView, { x: state.x, z: state.z, look: 0 });
  lapReset();
}
