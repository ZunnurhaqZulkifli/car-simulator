// ui/settings.js - the Settings menu (]): graphics (setGfx), camera, audio and pad tabs, the pad's log and link status, the FPS meter. Uses: settings, render, input/pad-link, ui/panel, carpage/frame, input/look.
import '../world/terrain.js'; // (after its top-level await, as when drive.html was one script)
import { gfx, keep, GFX_OPTS, CAM_RANGE, camSet, vol, CAM0, AUDIO0 } from '../settings.js';
import { renderer, texQuality, camera } from '../render.js';
import { setCam } from '../input/look.js';
import { frame } from '../carpage/frame.js';
import { padLink, padWs, pad, padLog, setPadCleared, padCleared } from '../input/pad-link.js';
import { panelOpen } from './panel.js';
// the Settings menu (]): Graphics, Camera, Audio and the phone pad's link and log - each choice applied at once and kept
export const settingsEl = document.getElementById('settings'), setBody = document.getElementById('set-body'), fpsEl = document.getElementById('fps');
export let setTab = 'gfx';
export function setGfx(k, v) {
  gfx[k] = v;
  keep();
  if (k === 'scale') renderer.setPixelRatio(devicePixelRatio * gfx.scale);
  if (k === 'tex') texQuality();
  if (k === 'view') camera.far = 3000 * gfx.view, camera.updateProjectionMatrix();
  fpsEl.hidden = !gfx.meter;
}
export const fmtCam = { fovIn: v => `${v}°`, fovOut: v => `${v}°`, dist: v => `${v.toFixed(1)} m`, height: v => `${v.toFixed(1)} m`, headZ: v => `${Math.round(v * 100)} cm`, headY: v => `${Math.round(v * 100)} cm` };
export const logLine = e => `${new Date(e.t).toLocaleString('sv-SE')}.${String(e.t % 1000).padStart(3, '0')}  ${e.src.padEnd(5)}  ${e.ev}  ${Object.entries(e)
  .filter(([k]) => !['t', 'src', 'ev'].includes(k)).map(([k, v]) => `${k}=${v !== null && typeof v === 'object' ? JSON.stringify(v) : v}`).join(' ')}`;
export function padStatus() { // the link now, for the Pad tab
  const now = performance.now(), ago = t => t ? `${((now - t) / 1000).toFixed(1)} s ago` : 'never', r = padLink.rtts;
  return [['Relay', ['connecting', `open ${padLink.openAt ? Math.round((now - padLink.openAt) / 1000) : 0} s`, 'closing', 'closed - retrying every 3 s'][padWs?.readyState ?? 3]],
    ['Phone', padLink.pingAt && now - padLink.pingAt < 2500 ? `connected (ping ${ago(padLink.pingAt)})` : `not connected (last ping ${ago(padLink.pingAt)})`],
    ['RTT', r.length ? `${padLink.rtt ?? '-'} ms now · ${Math.round(r.reduce((a, b) => a + b) / r.length)} avg · ${Math.max(...r)} max (last ${r.length} pings)` : 'no pings yet'],
    ['Input', pad.at ? `${Math.round(now - padLink.inAt)} ms ago` : padLink.inAt ? `none for ${ago(padLink.inAt).replace(' ago', '')}` : 'none yet']];
}
export function drawSettings() {
  for (const b of document.querySelectorAll('#set-tabs button')) b.classList.toggle('on', b.dataset.tab === setTab);
  const row = (k, title, note = '') => `<h3>${title}</h3><div class="set-row">${GFX_OPTS[k].map(([v, name, small]) =>
    `<button data-gfx="${k}" data-v="${v}"${gfx[k] === v ? ' class="on"' : ''}>${name}${small ? `<small>${small}</small>` : ''}</button>`).join('')}</div>${note}`;
  const slider = (k, name) => `<label>${name}<input type="range" data-cam="${k}" min="${CAM_RANGE[k][0]}" max="${CAM_RANGE[k][1]}" step="${CAM_RANGE[k][2]}" value="${camSet[k]}"><b>${fmtCam[k](camSet[k])}</b></label>`;
  const px = s => `${Math.round(innerWidth * devicePixelRatio * s)}×${Math.round(innerHeight * devicePixelRatio * s)}`;
  if (setTab === 'gfx') setBody.innerHTML = row('fps', 'FPS cap') + row('scale', `Resolution <small>${px(gfx.scale)} px</small>`) + row('tex', 'Texture quality')
    + row('view', 'View distance', '<p>Fog, the far plane and the scenery built round you, by the weather\'s own distances</p>')
    + row('aa', 'Antialiasing', renderer.getContext().getContextAttributes().antialias === gfx.aa ? '' : '<p>Applies when the drive page reloads <button data-reload>Reload now</button></p>') + row('meter', 'FPS meter');
  else if (setTab === 'cam') setBody.innerHTML = '<h3>Field of view</h3>' + slider('fovIn', 'In car') + slider('fovOut', 'Chase')
    + '<h3>Chase camera</h3>' + slider('dist', 'Distance') + slider('height', 'Height') + '<h3>Seat</h3>' + slider('headZ', 'Head forward') + slider('headY', 'Head up')
    + '<button data-reset>Reset the camera</button>';
  else if (setTab === 'audio') setBody.innerHTML = '<h3>Volume</h3>' + [['wind', 'Wind'], ['crash', 'Crashes'], ['tick', 'Indicator tick']].map(([k, name]) =>
    `<label>${name}<input type="range" data-vol="${k}" min="0" max="2" step="0.05" value="${vol[k]}"><b>${Math.round(vol[k] * 100)} %</b></label>`).join('')
    + '<p>The engine, pops and the rest of the car are its own page\'s mix (the pad\'s Sound tab)</p><button data-vreset>Reset the volumes</button>';
  else {
    setBody.innerHTML = '<div id="set-status"></div><div class="set-row" style="margin-top:4px"><button data-copy>Copy the log</button><button data-clear>Clear it</button></div><pre id="set-log"></pre>';
    document.getElementById('set-log').textContent = padLog.length ? padLog.toReversed().map(logLine).join('\n') : 'Nothing logged yet';
    drawPadStatus();
  }
}
export function drawPadStatus() {
  const el = document.getElementById('set-status');
  if (!el) return;
  el.replaceChildren(...padStatus().flatMap(([k, v]) => [Object.assign(document.createElement('span'), { textContent: k }), Object.assign(document.createElement('b'), { textContent: v })]));
}
export function toggleSettings() {
  settingsEl.hidden = !settingsEl.hidden || panelOpen;
  if (!settingsEl.hidden) drawSettings();
}
document.getElementById('set-btn').addEventListener('click', toggleSettings);
document.getElementById('set-tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setTab = b.dataset.tab, drawSettings(); });
settingsEl.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || b.parentElement.id === 'set-tabs') return;
  if ('leave' in b.dataset) { settingsEl.hidden = true; frame.contentWindow.focus(); return; } // its keys work natively again
  if ('reload' in b.dataset) return location.reload();
  if (b.dataset.gfx) setGfx(b.dataset.gfx, GFX_OPTS[b.dataset.gfx].find(([v]) => String(v) === b.dataset.v)[0]);
  if ('reset' in b.dataset) for (const k in CAM0) setCam(k, CAM0[k]);
  if ('vreset' in b.dataset) Object.assign(vol, AUDIO0), keep();
  if ('clear' in b.dataset) {
    padLog.length = 0;
    setPadCleared(Date.now());
    try { localStorage.setItem('drive.padLog', '[]'); localStorage.setItem('drive.padLogCleared', padCleared); } catch {}
  }
  if ('copy' in b.dataset) { // (the app is served over plain http, where there's no navigator.clipboard)
    const text = padLog.toReversed().map(logLine).join('\n'), area = Object.assign(document.createElement('textarea'), { value: text });
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    b.textContent = ok ? `Copied ${padLog.length} lines` : 'Copy failed - select the log instead';
    return;
  }
  drawSettings();
});
settingsEl.addEventListener('input', e => {
  const v = e.target.dataset.vol;
  if (v) return vol[v] = +e.target.value, keep(), e.target.nextElementSibling.textContent = `${Math.round(vol[v] * 100)} %`; // (the wind's on its next tick)
  const k = e.target.dataset.cam;
  if (!k) return;
  setCam(k, +e.target.value);
  e.target.nextElementSibling.textContent = fmtCam[k](camSet[k]);
});
settingsEl.addEventListener('change', e => e.target.blur()); // so the arrow keys go back to the signals and the throttle limit
fpsEl.hidden = !gfx.meter;
texQuality(); // (before the warm-up below uploads them)
