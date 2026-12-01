// settings.js - Settings kept by this browser: graphics (gfx), camera (camSet), this page's own sound volumes (vol).
// Settings (] or the gear at the bottom right), kept by this browser. Graphics: an FPS cap (0: none - the display's own rate),
// the render scale (x the screen's pixel ratio), texture quality, view distance (x the weather's fog, the far plane and
// the run's streamed tiles), antialiasing (read at load) and an FPS meter. Camera: the field of view from the seat and
// behind the car (vertical degrees; speed still widens them), the chase camera's distance and height (m) and the
// driver's head moved forward / up from where the seat puts it (m)
export const GFX0 = { fps: 0, scale: 1, tex: 'high', view: 1, aa: true, meter: false }, CAM0 = { fovIn: 70, fovOut: 65, dist: 8.4, height: 3.5, headZ: 0, headY: 0 };
export const GFX_OPTS = {
  fps: [[30, '30'], [60, '60'], [120, '120'], [0, 'Unlimited', 'vsync']],
  scale: [[0.5, '50%'], [0.67, '67%'], [0.75, '75%'], [1, '100%']],
  tex: [['low', 'Low', '512 px, 1x'], ['medium', 'Medium', '1024 px, 4x'], ['high', 'High', 'full size, 16x']],
  view: [[0.6, 'Near'], [1, 'Normal'], [1.5, 'Far']],
  aa: [[true, 'On'], [false, 'Off']],
  meter: [[false, 'Off'], [true, 'On']],
};
export const CAM_RANGE = { fovIn: [40, 100, 1], fovOut: [40, 100, 1], dist: [4, 16, 0.1], height: [1.5, 8, 0.1], headZ: [-0.1, 0.1, 0.01], headY: [-0.08, 0.08, 0.01] };
export const stored = (key, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem(key)) }; } catch { return { ...d }; } };
export const AUDIO0 = { wind: 1, crash: 1, tick: 1 }; // this page's own sounds' volumes, 0-2 (the engine's is the car page's mix)
export const gfx = stored('drive-gfx', GFX0), camSet = stored('drive-cam', CAM0), vol = stored('drive-audio', AUDIO0);
for (const k in GFX0) if (!GFX_OPTS[k].some(([v]) => v === gfx[k])) gfx[k] = GFX0[k]; // (a value from an older page, or none)
for (const k in CAM0) camSet[k] = Number.isFinite(camSet[k]) ? Math.min(CAM_RANGE[k][1], Math.max(CAM_RANGE[k][0], camSet[k])) : CAM0[k];
for (const k in AUDIO0) vol[k] = Number.isFinite(vol[k]) ? Math.min(2, Math.max(0, vol[k])) : AUDIO0[k];
export const keep = () => { try { localStorage.setItem('drive-gfx', JSON.stringify(gfx)); localStorage.setItem('drive-cam', JSON.stringify(camSet)); localStorage.setItem('drive-audio', JSON.stringify(vol)); } catch {} };
