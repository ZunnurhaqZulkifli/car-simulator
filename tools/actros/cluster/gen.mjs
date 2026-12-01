// node gen.mjs - builds cluster.html: the Mercedes-Benz Actros MP1 (1996-2002) instrument cluster as one SVG in the reference
// photo's pixel space (~/Downloads/"images (3).jpeg", 547x365, de-rotated 0.5 deg: measure/README in ../README.md), its
// labels in Arimo stretched onto their measured ink boxes, and window.ActrosCluster.update(). Label metrics come from
// measure/metrics.html in headless Chrome once and are cached in measure/metrics.json (delete it to re-measure)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const here = path.dirname(new URL(import.meta.url).pathname);

// ======== measured geometry (photo px, the 0.5 deg de-rotated frame; see README) ========
const SP = { cx: 160.61, cy: 194.9 }, TA = { cx: 400.85, cy: 195.68 }; // dial pivots (tick-line fits, 0.86 / 0.47 px rms)
const AIR = [{ cx: 475.85, cy: 154.76 }, { cx: 476.32, cy: 221.65 }]; // air gauges (1) / (2) (0.58 / 0.34 px rms)
const COOL = { cx: 80.2, cy: 152.1 }, FUEL = { cx: 79.2, cy: 221 }; // under the glare: hub centres from the overlay (+-1 px)
// value -> degrees clockwise from 12 o'clock (piecewise linear tables)
const SP_T = [[0, -120], [80, 40], [90, 56.2], [100, 72.35], [110, 85.4], [120, 98.45], [130, 109.55], [140, 120.65], [160, 142.85]];
const TA_T = [[0, -135], [30, 135]]; // x100 rpm: 9.0 deg per 100 rpm, 1,500 at 12 o'clock
const AIR_T = [[0, 135.5], [2, 120.5], [4, 105.4], [6, 90.3], [7, 84.0], [8, 75.05], [10, 44.1], [10.6, 38]];
// the coolant ticks seen through the glare sit at -138.4, -108.7 and -40 deg (the ones between hide under the needle /
// glare): 40 / 60 / 120 C, 80 and 100 spaced evenly between (a guess)
const COOL_T = [[30, -146], [40, -138.4], [60, -108.7], [80, -79], [100, -59.5], [120, -40], [130, -32]];
const FUEL_T = [[-0.05, -143], [0, -138.4], [1, -44.5]]; // its top tick at -44.5 deg; empty at the bottom by the pump icon, where the photo's red reserve shows by the needle (a guess)
const at = (T, v) => { if (v <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (v <= T[i][0]) return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * (v - T[i - 1][0]) / (T[i][0] - T[i - 1][0]); return T.at(-1)[1]; };
const P = (c, r, deg) => { const a = deg * Math.PI / 180; return [c.cx + r * Math.sin(a), c.cy - r * Math.cos(a)]; };
const f = n => +n.toFixed(2);
const line = (c, r0, r1, deg, w, cls = '') => { const [x0, y0] = P(c, r0, deg), [x1, y1] = P(c, r1, deg); return `<line x1="${f(x0)}" y1="${f(y0)}" x2="${f(x1)}" y2="${f(y1)}" stroke-width="${w}"${cls ? ` class="${cls}"` : ''}/>`; };
const arc = (c, r, a0, a1) => { const [x0, y0] = P(c, r, a0), [x1, y1] = P(c, r, a1); return `M${f(x0)},${f(y0)}A${r},${r} 0 ${Math.abs(a1 - a0) > 180 ? 1 : 0} ${a1 > a0 ? 1 : 0} ${f(x1)},${f(y1)}`; };
// a band between radii ri(deg) and ro (deg) from a0 to a1, as a polygon
const band = (c, a0, a1, ri, ro, n = 48) => { const pts = []; for (let k = 0; k <= n; k++) { const d = a0 + (a1 - a0) * k / n; pts.push(P(c, typeof ro === 'function' ? ro(d) : ro, d)); }
  for (let k = n; k >= 0; k--) { const d = a0 + (a1 - a0) * k / n; pts.push(P(c, typeof ri === 'function' ? ri(d) : ri, d)); } return 'M' + pts.map(p => p.map(f).join(',')).join('L') + 'Z'; };

// ======== labels: [text, weight, x0, y0, x1, y1] ink boxes measured at the 50% edge (blobs.mjs, threshold 150 / 125) ========
const LABELS = [
  // speedo
  ['0', 400, 99.5, 218.25, 107.25, 229], ['20', 400, 88, 177.25, 102.75, 188.25], ['40', 400, 112, 139.25, 127, 149.75], ['60', 400, 153.75, 127, 168.25, 137.5],
  ['80', 400, 195, 139.75, 208.75, 150.25], ['100', 400, 215, 169.25, 233.25, 180], ['120', 400, 218, 200, 236, 210.25], ['140', 400, 213.5, 218.75, 231.75, 229.25],
  ['km/h', 400, 150.4, 222.8, 167.5, 227.8],
  // tach
  ['5', 400, 337.25, 191, 343.75, 200.5], ['10', 400, 350.5, 145.75, 361.25, 155.5], ['15', 400, 395.75, 128.75, 406.25, 138.25], ['20', 400, 441, 146, 454, 155.5],
  ['25', 400, 458.25, 191, 471.25, 200.5], ['min', 400, 393.5, 222.25, 405.25, 227.75], ['x100', 400, 394.25, 228.75, 407.75, 235],
  // air gauges (1) and (2), the governor's cut-out
  ['10', 400, 501.5, 136, 507, 141.25], ['6', 400, 505.5, 152.75, 509, 158], ['0', 400, 497.25, 174.75, 501.25, 180.5],
  ['10', 400, 502.25, 201.75, 508, 207.5], ['6', 400, 506.5, 219, 510.25, 224.25], ['0', 400, 498.25, 241.25, 502.5, 247.75],
  ['P 10.0', 400, 476.5, 182.25, 494, 186.5], ['bar', 400, 478.75, 190, 489.25, 194.25],
  // coolant, the middle label
  ['120', 400, 56, 124.5, 63.5, 130], ['SERVICES', 700, 270.75, 222.25, 291.75, 226],
];
const metricsFile = path.join(here, 'measure/metrics.json');
let M = fs.existsSync(metricsFile) ? JSON.parse(fs.readFileSync(metricsFile, 'utf8')) : {};
const key = (w, t) => `Arimo|${w}|${t}`;
const need = [...new Set(LABELS.map(([t, w]) => key(w, t)))].filter(k => !M[k]);
if (need.length) {
  const out = execFileSync('node', [path.join(here, 'measure/cdp.mjs'), here, '/measure/metrics.html?l=' + encodeURIComponent(need.join('~')), 'window.__res'], { encoding: 'utf8' });
  M = { ...M, ...JSON.parse(out.trim().split('\n').at(-1)) };
  fs.writeFileSync(metricsFile, JSON.stringify(M, null, 1));
}
// a label stretched onto its box: font size from the ink height, x scale from the ink width (Arimo's own ink, at 100 px)
const label = ([t, w, x0, y0, x1, y1], cls = 'pr') => {
  const [L, R, A, D] = M[key(w, t)], fs_ = 100 * (y1 - y0) / (A + D), sx = (x1 - x0) / ((L + R) * fs_ / 100);
  return `<text class="${cls}" font-weight="${w}" font-size="${f(fs_)}" transform="translate(${f(x0)} ${f(y0 + A * fs_ / 100)}) scale(${sx.toFixed(3)} 1)" x="${f(L * fs_ / 100)}">${t}</text>`;
};

// ======== the SVG ========
const VB = [26, 40, 510, 225], H1100 = 1100 * VB[3] / VB[2];
const s = [];
s.push(`<defs>
  <linearGradient id="ac-visor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b5f63"/><stop offset=".55" stop-color="#3c3f43"/><stop offset="1" stop-color="#2c2e31"/></linearGradient>
  <linearGradient id="ac-face" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4e555a"/><stop offset=".25" stop-color="#586066"/><stop offset="1" stop-color="#535a60"/></linearGradient>
  <radialGradient id="ac-hub" cx="38%" cy="34%" r="70%"><stop offset="0" stop-color="#7c8388"/><stop offset=".55" stop-color="#454b50"/><stop offset="1" stop-color="#25282b"/></radialGradient>
  <radialGradient id="ac-hubsh" cx="50%" cy="50%" r="50%"><stop offset=".6" stop-color="#000" stop-opacity=".35"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
  <linearGradient id="ac-ndl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c46a08"/><stop offset=".45" stop-color="#ffd27a"/><stop offset="1" stop-color="#d98412"/></linearGradient>
  <clipPath id="ac-win"><path id="ac-winp" d="${winPath()}"/></clipPath>
</defs>`);
function winPath() { // the glass's opening: the top an arc through the measured edge (high in the middle), rounded corners
  const top = [[48, 66.4], [60, 64.5], [80, 62], [100, 59.5], [150, 55.5], [200, 52.5], [250, 51], [283, 50.5], [300, 50.6], [350, 52.5], [400, 56], [450, 61], [480, 65.4], [500, 68.2], [516, 71]];
  return `M31.5,250 L31.5,84 Q31.5,67.5 48,66.4 ` + top.slice(1).map(([x, y]) => `L${x},${y}`).join(' ') + ` Q530.5,72.5 530.5,86 L530.5,250 Q530.5,259 521.5,259 L40.5,259 Q31.5,259 31.5,250Z`;
}
s.push(`<rect x="${VB[0]}" y="${VB[1]}" width="${VB[2]}" height="${VB[3]}" fill="url(#ac-visor)"/>`,
  `<rect x="${VB[0]}" y="259.6" width="${VB[2]}" height="1.6" fill="#a9adb0"/><rect x="${VB[0]}" y="261.2" width="${VB[2]}" height="${VB[1] + VB[3] - 261.2}" fill="#3a3c3f"/>`,
  `<use href="#ac-winp" fill="url(#ac-face)"/>`);
s.push('<g clip-path="url(#ac-win)">');
// ---- dead-front windows: the light bar round the top display, the top lamps and arrows, the bottom row ----
const LAMPS = [ // id, title, colour, x0, y0, x1, y1, symbol (drawn in a 24 x 18 box, dark on the lit colour)
  ['air', 'Reservoir pressure low', 'red', 167, 86, 182.5, 98.5, '<circle cx="12" cy="9" r="6.2"/><path d="M5 2.8a9 9 0 0 0 0 12.4M19 2.8a9 9 0 0 1 0 12.4"/><text x="12" y="12.2" class="s">!</text>'],
  ['brake', 'Parking brake', 'red', 166, 102, 182.5, 117.5, '<circle cx="12" cy="9" r="6.2"/><path d="M5 2.8a9 9 0 0 0 0 12.4M19 2.8a9 9 0 0 1 0 12.4"/><text x="12" y="12.2" class="s">P</text>'],
  ['highbeam', 'High beam', 'blue', 377, 85.5, 395, 99.7, '<path d="M12.5 3c5 0 7.5 2.7 7.5 6s-2.5 6-7.5 6z" class="f"/><path d="M3 4.5h7M3 7.5h7M3 10.5h7M3 13.5h7"/>'],
  ['lights', 'Side lights / dipped beam', 'green', 377, 101, 395, 116.5, '<path d="M9.5 4.5a4.5 4.5 0 0 0 0 9M14.5 4.5a4.5 4.5 0 0 1 0 9M5 5L2.5 3.5M5 9H2M5 13l-2.5 1.5M19 5l2.5-1.5M19 9h3M19 13l2.5 1.5"/>'],
  ['abs', 'ABS (tractor)', 'amber', 95.5, 238, 113.5, 251, '<circle cx="12" cy="9" r="6.5"/><path d="M4 3a9 9 0 0 0 0 12M20 3a9 9 0 0 1 0 12"/><text x="12" y="11.3" class="s t">ABS</text>'],
  ['trailerAbs', 'ABS (trailer)', 'amber', 117, 238, 135, 251, '<rect x="4" y="3.5" width="16" height="9" rx="1"/><path d="M7 12.5v2.5M17 12.5v2.5"/><text x="12" y="10.6" class="s t">ABS</text>'],
  ['asr', 'ASR (traction control)', 'amber', 139.5, 238, 157.5, 251, '<path d="M6 8.5l1.8-4.5h8.4L18 8.5M5 8.5h14v4H5zM7 12.5v1.8M17 12.5v1.8"/><path d="M6.5 17c1.5-1.2 0-2.2 1.5-3.6M15.5 17c1.5-1.2 0-2.2 1.5-3.6"/>'],
  ['retarder', 'Engine brake', 'amber', 162, 238, 180, 251, '<circle cx="12" cy="9" r="6.5"/><path d="M12 2.5v3M12 12.5v3M5.5 9h3M15.5 9h3"/><circle cx="12" cy="9" r="2" class="f"/>'],
  ['diff', 'Differential lock', 'amber', 184, 238, 202, 251, '<path d="M4 4h16M4 14h16M7 4v10M17 4v10"/><circle cx="12" cy="9" r="3"/>'],
  ['glow', 'Pre-heat (flame start)', 'amber', 206, 238, 224.5, 251, '<path d="M3 3.5h2v2c0 4 1.4 6 2.4 6S8.8 5.5 10.2 5.5s1.4 6 2.4 6 1.4-6 2.8-6 1.4 6 2.4 6S19 9.5 19 5.5v-2h2"/>'],
  ['stop', 'STOP', 'red', 261, 238, 300.5, 251, '<text x="12" y="12.6" class="s t2">STOP</text>'],
  ['battery', 'Charging', 'red', 338.5, 238, 356.5, 251, '<rect x="4" y="5" width="16" height="9.5"/><path d="M6.5 3.5h3M14.5 3.5h3M7 9.8h4M14 9.8h4M16 7.8v4"/>'],
  ['oil', 'Engine oil pressure', 'red', 360, 238, 378, 251, '<path d="M2.5 8h3l2-1.5h6l7-2.5-6.5 7.5H7L2.5 10z"/><path d="M10 6.5V4.5M8.5 4.5h3"/>'],
  ['coolant', 'Coolant temperature / level', 'red', 382, 238, 400, 251, '<path d="M12 2.5v8M12 4.5h3M12 7h3"/><circle cx="12" cy="11.5" r="2" class="f"/><path d="M3.5 15.5c2-1.4 3.6 1.4 5.6 0s3.6-1.4 5.6 0 3.6 1.4 5.6 0"/>'],
  ['engine', 'Engine diagnosis', 'amber', 403.5, 238, 421.5, 251, '<path d="M6 6h5V4H8M11 4h4M13 4v2h3.5l1.8 2h2V6h1.5v8h-1.5v-2h-2l-2 2.5H8L6 12.5H4.5v2H3V7.5h1.5v2H6z"/>'],
  ['fuel', 'Fuel reserve', 'amber', 425, 238, 443, 251, '<path d="M6 15V4.5a1.5 1.5 0 0 1 1.5-1.5h4.5a1.5 1.5 0 0 1 1.5 1.5V15M4.5 15h10.5M7.5 5h4.5v3H7.5zM13.5 6.5h1.7a1.2 1.2 0 0 1 1.2 1.2V12a1 1 0 0 0 2 0V7.5l-2-2"/>'],
  ['fogr', 'Rear fog light', 'amber', 446.5, 238, 464.5, 251, '<path d="M10 3.5C5.5 3.5 3.5 6 3.5 9s2 5.5 6.5 5.5z"/><path d="M13.5 5.5h7M13.5 9h7M13.5 12.5h7"/><path d="M17 2.5c-1 2 1 4.5 0 6.5s1 4.5 0 6.5"/>'],
];
for (const [id, title, col, x0, y0, x1, y1, sym] of LAMPS) {
  const w = x1 - x0, h = y1 - y0, k = Math.min(w / 24, h / 18) * 0.86;
  s.push(`<g class="lamp ${col}" data-lamp="${id}"><title>${title}</title><rect x="${x0}" y="${y0}" width="${f(w)}" height="${f(h)}" rx=".8"/>` +
    `<g class="sym" transform="translate(${f(x0 + w / 2 - 12 * k * (id === 'stop' ? 1.6 : 1))} ${f(y0 + h / 2 - 9 * k)}) scale(${f(k * (id === 'stop' ? 1.6 : 1))} ${f(k)})">${sym}</g></g>`);
}
// the turn signals: the tractor's arrow and the trailer's box (its own monitor), each side - green, flashing (drive.html)
s.push(`<g class="turn" data-turn="1"><path d="M99 99l8-5.6v3.3h11v4.6h-11v3.3z"/><rect x="121" y="96" width="10.5" height="6.2" rx=".6"/></g>`,
  `<g class="turn" data-turn="-1"><rect x="431" y="97.6" width="10.5" height="6.2" rx=".6"/><path d="M462 100.7l-8-5.6v3.3h-11v4.6h11v3.3z"/></g>`);
// the light bar framing the top display: dark, the lit run amber (as photographed, with the display on)
s.push(`<g class="bar"><path class="bar-off" d="M226.7,62.7h60v7.5h-60z M348.9,102h7.6v23.2h-7.6z"/>` +
  `<path class="bar-on" d="M286.7,62.7H350a6.5,6.5 0 0 1 6.5,6.5V102h-7.6V70.2H286.7z"/><path class="bar-gap" d="M308,62.7v7.5M334.8,62.7v7.5"/></g>`);
// ---- the two displays ----
s.push(`<g class="lcd"><rect x="225" y="76" width="114.4" height="49" rx="1.2" class="lcd-bg"/>` +
  `<path class="lcd-rule" d="M285.8,80V124.5M309,80V102.7H338.9"/>` +
  `<g class="lcd-on"><text id="ac-out" x="241" y="98.4" class="lt" font-size="8.6" textLength="25" lengthAdjust="spacingAndGlyphs">+16°C</text>` +
  `<text id="ac-axle" x="241" y="107.9" class="lt" font-size="8.6" textLength="25" lengthAdjust="spacingAndGlyphs">2,4 t</text>` +
  // the axle diagram: front axle (top), the spine, the driven axle's twin tyres (bottom); the display's I/S text
  `<path class="lg" d="M288,81.5v8.2M288,85.6H300.6M300.6,81.5v8.2M294.3,89.7V104.5M287.4,106.5h3.6v6.5h-3.6zM297.6,106.5h3.6v6.5h-3.6zM287.4,114.8h3.6v6.5h-3.6zM297.6,114.8h3.6v6.5h-3.6zM291,110h6.6M291,118h6.6"/>` +
  `<text x="311" y="93.6" class="lt" font-size="11" textLength="19" lengthAdjust="spacingAndGlyphs">I/S</text></g></g>`);
s.push(`<g class="lcd"><rect x="253.1" y="155.5" width="56.3" height="53.75" rx="1.2" class="lcd-bg"/>` +
  `<g class="lcd-on"><text id="ac-gear" x="299.6" y="173" class="lt lt-big" font-size="16.5" text-anchor="end">N</text>` +
  `<path class="lt-arc" d="M257.5,182.6Q276,186.2 297.6,176.6"/>` +
  `<text id="ac-odo" x="298.2" y="194.3" class="lt" font-size="8.6" text-anchor="end">145128 <tspan font-size="6.2">km</tspan></text>` +
  `<text id="ac-trip" x="290.2" y="206.8" class="lt" font-size="13" text-anchor="end">1130</text></g></g>`);
// ---- the speedometer ----
s.push('<g class="pr-ticks">');
for (let v = 0; v <= 140; v += 10) s.push(line(SP, 43.35, v % 20 ? 51.8 : 56.85, at(SP_T, v), v % 20 ? 2.1 : 3.1));
s.push('</g>');
// ---- the tachometer: the dark ring band, the green economy line, the white band, the red band; ticks every 100 rpm ----
const TAd = v => at(TA_T, v);
s.push(`<path class="tb-ring" d="${band(TA, TAd(8), TAd(22.8), 31, 39)}"/>`,
  `<path class="tb-green" d="${arc(TA, 40.3, TAd(8.02), TAd(15))}"/>`,
  `<path class="tb-white" d="${band(TA, TAd(15.05), TAd(22.8), d => 38.2 - 5 * Math.min(1, Math.max(0, (d - TAd(15)) / (TAd(20.3) - TAd(15)))), 41.2)}"/>`,
  `<path class="tb-red" d="${band(TA, TAd(22.8), TAd(28.3), 32.8, 42)}"/>`,
  '<g class="tb-stripe">' + [23, 24, 25].map(v => line(TA, 32.8, 42, TAd(v), 0.9)).join('') + '</g>');
s.push('<g class="pr-ticks">');
for (let v = 1; v <= 29; v++) s.push(line(TA, 43.3, v % 5 ? 50.8 : 55.6, TAd(v), v % 5 ? 1.9 : 3.0));
s.push('</g>');
// ---- coolant (top left) and fuel (bottom left): ticks on the left of their hubs ----
s.push('<g class="pr-ticks">');
for (const v of [40, 60, 80, 100, 120]) s.push(line(COOL, 18.5, v % 40 ? 23.5 : 26.6, at(COOL_T, v), v % 40 ? 1.8 : 2.4));
for (const v of [0, 0.25, 0.5, 0.75, 1]) s.push(line(FUEL, 18.5, v === 0.5 || v % 1 === 0 ? 26.6 : 23.5, at(FUEL_T, v), v === 0.5 || v % 1 === 0 ? 2.4 : 1.8));
s.push('</g>');
s.push(`<path class="tb-redline" d="${arc(FUEL, 22.5, at(FUEL_T, 0), at(FUEL_T, 0.1))}"/>`); // the reserve
// thermometer in waves + C, the pump
s.push(`<g class="pr-sym" transform="translate(83 123.4)"><path d="M3.5 1v8.2M3.5 3h2.4M3.5 5.2h2.4M3.5 7.4h2.4"/><circle cx="3.5" cy="10" r="1.6" class="f"/><path d="M0 12.6c1.2-.9 2.1.9 3.3 0s2.1-.9 3.3 0 2.1.9 3.3 0"/></g>`,
  `<text x="89.6" y="130.4" class="pr" font-weight="600" font-size="7.4">°C</text>`,
  `<g class="pr-sym" transform="translate(77 236.6) scale(.62)"><path d="M3 20V3.5A1.5 1.5 0 0 1 4.5 2h7A1.5 1.5 0 0 1 13 3.5V20M1.5 20h13M5 4.5h6v5H5zM13 7h2.2a1.5 1.5 0 0 1 1.5 1.5V15a1.4 1.4 0 0 0 2.8 0V8l-2.6-2.6"/></g>`);
// ---- air pressure (1) and (2): ticks on the right of their hubs, the 7-8 bar marks red ----
for (const [n, c] of AIR.entries()) {
  s.push('<g class="pr-ticks">' + [0, 2, 4, 6, 10].map(v => line(c, 20, 28, at(AIR_T, v), v === 10 ? 1.9 : 2.1)).join('') + '</g>');
  s.push('<g class="pr-ticks red">' + [7, 8].map(v => line(c, 20.5, 26.6, at(AIR_T, v), 1.4)).join('') + '</g>');
  const [x0, y0] = n ? [469, 237.25] : [467.75, 127.5];
  s.push(`<g class="pr-sym" transform="translate(${x0} ${y0})"><circle cx="7.7" cy="5.9" r="4.4"/><path d="M2.6 1.4a6.6 6.6 0 0 0 0 9M12.8 1.4a6.6 6.6 0 0 1 0 9"/>` +
    `<text x="7.7" y="8.15" class="s" font-size="6.2">${n + 1}</text></g>`);
}
for (const l of LABELS) s.push(label(l, l[0] === 'SERVICES' ? 'pr svc' : 'pr'));
// tach's -1 on min: a superscript
s.push(`<text x="405.9" y="224.4" class="pr" font-weight="600" font-size="4.4">-1</text>`);
// ---- needles (drawn pointing at 12 o'clock, turned about their pivots) and hubs ----
const needle = (id, c, len, w0, w1, tail = 5) => `<g id="${id}" class="ndl" transform="rotate(0 ${c.cx} ${c.cy})"><path d="M${f(c.cx - w0 / 2)},${f(c.cy + tail)}L${f(c.cx - w1 / 2)},${f(c.cy - len)}L${f(c.cx + w1 / 2)},${f(c.cy - len)}L${f(c.cx + w0 / 2)},${f(c.cy + tail)}Z"/></g>`;
const hub = (c, r) => `<circle cx="${f(c.cx + r * 0.18)}" cy="${f(c.cy + r * 0.22)}" r="${f(r * 1.25)}" fill="url(#ac-hubsh)"/><circle cx="${c.cx}" cy="${c.cy}" r="${r}" fill="url(#ac-hub)" stroke="#202326" stroke-width=".5"/>`;
s.push(needle('ac-n-cool', COOL, 24, 2.5, 1.5), hub(COOL, 7.4), needle('ac-n-fuel', FUEL, 24, 2.5, 1.5), hub(FUEL, 7.4),
  needle('ac-n-air1', AIR[0], 27.9, 2.4, 1.4), hub(AIR[0], 5.6), needle('ac-n-air2', AIR[1], 27.9, 2.4, 1.4), hub(AIR[1], 5.6),
  needle('ac-n-speed', SP, 57.5, 3.8, 2.6, 6), hub(SP, 8.3), needle('ac-n-rpm', TA, 46.4, 3.8, 2.5, 6), hub(TA, 8.3));
s.push('</g>'); // (clip)
s.push(`<use href="#ac-winp" fill="none" stroke="#141618" stroke-width="1.6"/>`);

const css = `
.cluster.actros { position: relative; width: 100%; max-width: 1100px; margin: 0 auto; container-type: inline-size; background: #2c2e31; border-radius: 10px; overflow: hidden; }
.cluster.actros > svg { display: block; width: 100%; height: auto; }
.cluster.actros > .warning-lights { position: absolute; inset: 0; display: block; pointer-events: none; }
.cluster.actros .pr { fill: #eef1ef; font-family: Arimo, Arial, Helvetica, sans-serif; }
.cluster.actros .pr.svc { fill: #dfe3e2; letter-spacing: .02em; }
.cluster.actros .pr-ticks { stroke: #eef1ef; stroke-linecap: butt; }
.cluster.actros .pr-ticks.red { stroke: #e0778c; }
.cluster.actros .pr-sym { fill: none; stroke: #e6e9e8; stroke-width: .9; stroke-linecap: round; stroke-linejoin: round; }
.cluster.actros .pr-sym .f, .cluster.actros .pr-sym text { fill: #e6e9e8; stroke: none; }
.cluster.actros .pr-sym text, .cluster.actros .lamp text { font-family: Arimo, Arial, sans-serif; font-weight: 700; text-anchor: middle; }
.cluster.actros .tb-ring { fill: #a59a8c; opacity: .22; }
.cluster.actros .tb-green { fill: none; stroke: #39b49b; stroke-width: 1.3; }
.cluster.actros .tb-white { fill: #dfe5e3; }
.cluster.actros .tb-red { fill: #ec9fb0; }
.cluster.actros .tb-stripe { stroke: #b5475d; }
.cluster.actros .tb-redline { fill: none; stroke: #d8495c; stroke-width: 2.2; }
.cluster.actros .ndl path { fill: url(#ac-ndl); stroke: #8a4a06; stroke-width: .35; }
/* dead-front windows: a smoky grey square, the symbol barely there; lit, the square glows its colour with the symbol dark in it */
.cluster.actros .lamp rect { fill: #6f777c; opacity: .45; }
.cluster.actros .lamp .sym { fill: none; stroke: #3a4044; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; opacity: .1; }
.cluster.actros .lamp .sym .f, .cluster.actros .lamp .sym text { fill: #3a4044; stroke: none; }
.cluster.actros .lamp text.s { font-size: 9px; } .cluster.actros .lamp text.t { font-size: 5.6px; } .cluster.actros .lamp text.t2 { font-size: 7.4px; letter-spacing: .04em; }
.cluster.actros .lamp.on rect { opacity: 1; }
.cluster.actros .lamp.on .sym { opacity: .8; stroke: #2a0a0a; } .cluster.actros .lamp.on .sym .f, .cluster.actros .lamp.on .sym text { fill: #2a0a0a; }
.cluster.actros .lamp.red.on rect { fill: #ff4a7a; filter: drop-shadow(0 0 2px #ff3060); }
.cluster.actros .lamp.amber.on rect { fill: #ffb21e; filter: drop-shadow(0 0 2px #ff9a00); }
.cluster.actros .lamp.green.on rect { fill: #43e06a; filter: drop-shadow(0 0 2px #20c050); }
.cluster.actros .lamp.blue.on rect { fill: #3f86ff; filter: drop-shadow(0 0 2px #2060ff); }
.cluster.actros .lamp.blink.on { animation: ac-blink .66s steps(1) infinite; }
@keyframes ac-blink { 50% { opacity: .25; } }
.cluster.actros .turn { fill: #6d7479; opacity: .55; }
.cluster.actros .turn.on-green { fill: #3ef06a; opacity: 1; filter: drop-shadow(0 0 2px #1fd050); }
.cluster.actros .bar-off { fill: #5d656a; opacity: .8; }
.cluster.actros .bar-on { fill: #5d656a; opacity: .8; }
.cluster.actros .bar-gap { stroke: #3b4246; stroke-width: .6; opacity: 0; }
.cluster.actros.on .bar-on { fill: #ffb72a; opacity: 1; filter: drop-shadow(0 0 1.5px #ff9800); }
.cluster.actros.on .bar-gap { opacity: 1; }
.cluster.actros .lcd-bg { fill: #2e3438; stroke: #1c2023; stroke-width: .8; }
.cluster.actros .lcd-rule { fill: none; stroke: #6e7a80; stroke-width: .5; opacity: .5; }
.cluster.actros .lcd-on { visibility: hidden; }
.cluster.actros.on .lcd-on { visibility: visible; }
.cluster.actros .lt { fill: #ff9a3c; font-family: Arimo, Arial, sans-serif; font-weight: 400; }
.cluster.actros .lt-big { font-weight: 400; }
.cluster.actros .lg { fill: none; stroke: #ff9d3a; stroke-width: 1.3; }
.cluster.actros .lt-arc { fill: none; stroke: #f08c32; stroke-width: 1.4; stroke-linecap: round; }
/* the headlights on: the printed scales lit from behind */
.cluster.actros.lit .pr, .cluster.actros.lit .pr-sym { filter: drop-shadow(0 0 1.2px rgba(255, 250, 235, .85)); }
.cluster.actros.lit .pr-ticks { filter: drop-shadow(0 0 1px rgba(255, 250, 235, .8)); }`;

const js = `
(function () {
  // MP1 Actros cluster: ActrosCluster.update(s) once a frame - s = { on, lit, speed (km/h), rpm, coolant (C), fuel (0-1),
  // air1, air2 (bar), gear ('N', 'R', '1'..'16'), odo, trip (km), outside (C), axle (t), lamps: { id: true | 'blink' | false } }.
  // Only what changed touches the DOM. Key off: displays dark, needles on their stops, lamps out. ?bulbs or window.__bulbs: every lamp lit
  const root = document.currentScript ? document.currentScript.previousElementSibling : null;
  const T = ${JSON.stringify({ SP: SP_T, TA: TA_T, AIR: AIR_T, COOL: COOL_T, FUEL: FUEL_T })};
  const at = (t, v) => { if (!(v > t[0][0])) return t[0][1]; for (let i = 1; i < t.length; i++) if (v <= t[i][0]) return t[i - 1][1] + (t[i][1] - t[i - 1][1]) * (v - t[i - 1][0]) / (t[i][0] - t[i - 1][0]); return t[t.length - 1][1]; };
  const PIV = ${JSON.stringify({ speed: SP, rpm: TA, cool: COOL, fuel: FUEL, air1: AIR[0], air2: AIR[1] })};
  let el = null, last = {}, txt = {}, cls = {};
  const find = () => {
    const c = root && root.classList && root.classList.contains('actros') ? root : document.querySelector('.cluster.actros');
    if (!c) return null;
    const q = s => c.querySelector(s);
    el = { c, n: Object.fromEntries(Object.keys(PIV).map(k => [k, q('#ac-n-' + k)])), out: q('#ac-out'), axle: q('#ac-axle'), gear: q('#ac-gear'), odo: q('#ac-odo'), trip: q('#ac-trip'),
      lamps: Object.fromEntries([...c.querySelectorAll('[data-lamp]')].map(g => [g.dataset.lamp, g])), turns: [...c.querySelectorAll('[data-turn]')] };
    return el;
  };
  const turn = (k, deg) => { if (Math.abs((last[k] ?? 1e9) - deg) < 0.05) return; last[k] = deg; const p = PIV[k]; el.n[k].setAttribute('transform', 'rotate(' + deg.toFixed(2) + ' ' + p.cx + ' ' + p.cy + ')'); };
  const text = (node, k, v) => { if (txt[k] === v) return; txt[k] = v; if (k === 'odo') node.firstChild.nodeValue = v + ' '; else node.textContent = v; };
  const flag = (node, c, on) => { const k = c + (node.dataset.lamp || ''); if (cls[k] === on) return; cls[k] = on; node.classList.toggle(c, on); };
  const bulbs = () => window.__bulbs || /[?&]bulbs\\b/.test(location.search);
  function update(s) {
    if (!el && !find()) return;
    const on = !!s.on, all = bulbs();
    flag(el.c, 'on', on || all); flag(el.c, 'lit', !!s.lit && on);
    turn('speed', at(T.SP, on ? s.speed || 0 : 0));
    turn('rpm', at(T.TA, on ? (s.rpm || 0) / 100 : 0));
    turn('cool', at(T.COOL, on ? s.coolant ?? 30 : 30));
    turn('fuel', at(T.FUEL, on ? Math.max(-0.04, s.fuel ?? 0) : -0.04));
    turn('air1', at(T.AIR, on ? s.air1 || 0 : 0));
    turn('air2', at(T.AIR, on ? s.air2 || 0 : 0));
    if (on) {
      const o = Math.round(s.outside ?? 16);
      text(el.out, 'out', (o > 0 ? '+' : o < 0 ? '\\u2212' : '') + Math.abs(o) + '°C');
      text(el.axle, 'axle', (s.axle ?? 0).toFixed(1).replace('.', ',') + ' t');
      text(el.gear, 'gear', String(s.gear ?? 'N'));
      text(el.odo, 'odo', String(Math.floor(s.odo || 0)));
      text(el.trip, 'trip', String(Math.floor(s.trip || 0)));
    }
    if (all !== last.bulbs) { last.bulbs = all; el.turns.forEach(t => t.classList.toggle('on-green', all)); } // (drive.html flashes them otherwise)
    const L = s.lamps || {};
    for (const id in el.lamps) { const v = all ? true : on ? L[id] : false; flag(el.lamps[id], 'on', !!v); flag(el.lamps[id], 'blink', v === 'blink'); }
  }
  window.ActrosCluster = { update, LAMPS: ${JSON.stringify(LAMPS.map(([id, t, c]) => [id, t, c]))} };
})();`;

const html = `<!-- Mercedes-Benz Actros MP1 instrument cluster, built by tools/actros/cluster/gen.mjs (do not edit by hand). Its numerals
     are Arimo: put this in the page's <head>:
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Arimo:wght@400;600;700&display=swap">
     ${f(H1100)} px tall at 1100 px wide (viewBox ${VB.join(' ')}: the reference photo's pixels, de-rotated 0.5 deg) -->
<style>${css}
</style>
<div class="cluster actros">
<svg viewBox="${VB.join(' ')}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Instrument cluster">
${s.join('\n')}
</svg>
<div class="warning-lights"></div>
</div>
<script>${js}
</script>
`;
fs.writeFileSync(path.join(here, 'cluster.html'), html);
fs.writeFileSync(path.join(here, 'measure/labels.json'), JSON.stringify({ VB, LABELS, SP, TA, AIR, SP_T, TA_T, AIR_T })); // for measure/resid.mjs
console.log('cluster.html', html.length, 'bytes, height at 1100 px', f(H1100));

// demo.html: the fragment in a page at 1100 px, set to the reference photo's state (running at idle in N, the parking brake
// lamp lit). ?photo=<url> lays the photo (cropped to the viewBox) over it at ?a= opacity, for checking the fit
const PHOTO = { on: true, lit: false, speed: 0, rpm: 552, coolant: 92, fuel: 0.26, air1: 8.84, air2: 8.84, gear: 'N', odo: 145128, trip: 1130, outside: 16, axle: 2.4, lamps: { brake: true } };
fs.writeFileSync(path.join(here, 'demo.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Actros MP1 cluster</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Arimo:wght@400;600;700&display=block">
<style>html,body{margin:0;background:#111}.wrap{position:relative;width:1100px}.ov{position:absolute;left:0;top:0;width:1100px;height:${f(H1100)}px;pointer-events:none;background-size:${f(1100 * 547 / VB[2])}px auto;background-position:${f(-VB[0] * 1100 / VB[2])}px ${f(-VB[1] * 1100 / VB[2])}px}</style></head>
<body><div class="wrap">
${html}<div class="ov" id="ov" hidden></div></div>
<script>
const q = new URLSearchParams(location.search), S = ${JSON.stringify(PHOTO)};
if (q.has('off')) S.on = false;
if (q.has('lit')) S.lit = true;
if (q.has('photo')) { const o = document.getElementById('ov'); o.hidden = false; o.style.backgroundImage = 'url(' + q.get('photo') + ')'; o.style.opacity = q.get('a') || 1; }
document.fonts.ready.then(() => { ActrosCluster.update(S); requestAnimationFrame(() => requestAnimationFrame(() => window.__done = true)); });
</script></body></html>
`);
console.log('demo.html');
