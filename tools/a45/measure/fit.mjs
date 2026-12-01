// Ellipse + circle fit to a dial's tick centroids (blobs.mjs output, ticks picked by radius), then the ticks' angles
// about the fitted centre in the un-squashed frame. usage: node fit.mjs blobs.txt rMin rMax
import fs from 'fs';
import { ellipse, circle } from '../../f80/measure/lib.mjs';
const [file, rMin, rMax] = process.argv.slice(2);
const T = fs.readFileSync(file, 'utf8').trim().split('\n').map(JSON.parse).filter(o => o.r >= +rMin && o.r <= +rMax);
const pts = T.map(o => [o.x, o.y]);
const c = circle(pts), e = ellipse(pts);
console.log('circle', c.cx.toFixed(2), c.cy.toFixed(2), 'R', c.R.toFixed(2), 'rms', c.rms.toFixed(2));
console.log('ellipse', e.cx.toFixed(2), e.cy.toFixed(2), 'axes', e.r1.toFixed(2), e.r2.toFixed(2), 'th', e.th.toFixed(1), 'rms', e.rms.toFixed(2), 'ratio', (Math.min(e.r1, e.r2) / Math.max(e.r1, e.r2)).toFixed(4));
// un-squash: rotate by -th, scale the short axis up to the long one, rotate back
const th = e.th * Math.PI / 180, k = Math.max(e.r1, e.r2) / Math.min(e.r1, e.r2), shortIsR2 = e.r2 < e.r1;
const un = (x, y) => { let dx = x - e.cx, dy = y - e.cy; let u = dx * Math.cos(th) + dy * Math.sin(th), v = -dx * Math.sin(th) + dy * Math.cos(th);
  if (shortIsR2) v *= k; else u *= k; return [u * Math.cos(th) - v * Math.sin(th), u * Math.sin(th) + v * Math.cos(th)]; };
const use = process.env.CIRCLE ? (x, y) => [x - c.cx, y - c.cy] : un;
for (const o of T) { const [dx, dy] = use(o.x, o.y); console.log(((Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360).toFixed(2).padStart(7), Math.hypot(dx, dy).toFixed(2), o.a); }
