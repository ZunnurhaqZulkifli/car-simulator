// input/pad-link.js - the phone pad's state: its input (pad), its socket, link health and log (kept by this browser).
import '../world/terrain.js'; // (after its top-level await, as when drive.html was one script)
// phone pad (scripts/pad-relay.mjs, public/pad.html). From the phone: tilt steering (-1-1, + = left), throttle /
// brake sliders (0-1) and the handbrake (h, held) at 30 Hz, taps of the car's keys, its drive modes, its traction
// switch, the headlights' brightness, look-around drags (lx / ly, as trackpad deltas), a view reset, Tab / Esc,
// drift mode, a teleport, a request for the map overview (answered with it), a sound layer's level, mute and a time &
// weather choice. To it: where the car is (pos), whether it's muted, its sound mixer's layers and the time & weather
// menu (once a second), gear, speed and revs, the traction setting, the lights (hl: 0 off, 1
// on, 2 high beam) and their brightness, this car's key hints (the buttons it shows), its drive modes and the
// cluster's set-up pop-ups. The throttle opens the car page's accelerator directly; the brake
// holds S with the brake limiter set to the slider (in the loop below), so the pedal ramps as S does
export const pad = { s: 0, t: 0, b: 0, h: false, at: 0 };
export let padWs, padHints = {}, padModes = []; export const setPadWs = v => (padWs = v), setPadHints = v => (padHints = v), setPadModes = v => (padModes = v);
// the link's health (Settings, Pad): the phone's pings (once a second, with the round trip it last timed by this page's
// pongs), its last input, and whether it went quiet mid-drive; and a log of what went on - this page's, the relay's and
// the phone's own events, newest last, the last 1,000 kept by this browser (drive.padLog), to find out why it drops
export const padLink = { rtt: null, rtts: [], pingAt: 0, inAt: 0, lost: false, openAt: 0, down: false };
export let padLog = [], padCleared = 0; export const setPadCleared = v => (padCleared = v);
try { padLog = JSON.parse(localStorage.getItem('drive.padLog')) || []; padCleared = +localStorage.getItem('drive.padLogCleared') || 0; } catch {}
if (!Array.isArray(padLog)) padLog = [];
export const padKey = e => `${e.src}|${e.t}|${e.ev}|${e.origin || ''}`, padSeen = new Set(padLog.map(padKey)); // (the relay sends its last 100 again on every connect)
