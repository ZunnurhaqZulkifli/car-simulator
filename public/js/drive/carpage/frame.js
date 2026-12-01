// carpage/frame.js - the car page's iframe (frame) and what it reports (carPage); the throttle and brake limiters.
import '../world/terrain.js'; // (after its top-level await, as when drive.html was one script)
// The car page drives: its own I/W/S/R keys run the engine, gearbox and brakes, and every frame it hands its speed
// to CarDyno.tick. It's same-origin, so this page can reach into it.
export const frame = document.getElementById('carpage');
export const carPage = { speed: 0, reverse: false, smoke: 0, braking: 0, ignition: false, gear: '', rpm: 0, tc: false, spin: 0, chassis: -1, dampers: 0, throttle: 0, coolant: null, boost: null };

// throttle and brake limiters: ↑/↓ and O/P set how far W and S open (20-100% in 20% steps), linearly up to that.
// The car page reads them (window.throttleLimit / brakeLimit); this browser remembers them between drives
export const limits = { throttle: 1, brake: 1 };
try { const saved = JSON.parse(localStorage.getItem('drive-limits')); for (const k in limits) if (saved?.[k] >= 0.2 && saved[k] <= 1) limits[k] = saved[k]; } catch {}
export const LIMIT_KEYS = { ArrowUp: ['throttle', 0.2], ArrowDown: ['throttle', -0.2], KeyP: ['brake', 0.2], KeyO: ['brake', -0.2] };
export function setLimit(which, by) {
  limits[which] = Math.min(1, Math.max(0.2, Math.round((limits[which] + by) * 5) / 5));
  try { localStorage.setItem('drive-limits', JSON.stringify(limits)); } catch {}
  showLimits();
}
export function showLimits() {
  for (const k of ['throttle', 'brake']) document.getElementById('lim-' + k).textContent = Math.round(limits[k] * 100) + '%';
}
showLimits();
