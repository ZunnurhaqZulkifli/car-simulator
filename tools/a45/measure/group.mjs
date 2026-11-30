// Group blobs.mjs output into labels: blobs whose boxes lie within GAP px of each other merge; prints each group's ink box
// (x0 y0 x1 y1), its centre, width, height and the centre's angle / radius from (cx, cy). usage: node group.mjs blobs.txt cx cy [rMin rMax] [GAP]
import fs from 'fs';
const [file, cx, cy, rMin = 0, rMax = 1e9, GAP = 4] = process.argv.slice(2);
const B = fs.readFileSync(file, 'utf8').trim().split('\n').map(JSON.parse).filter(o => o.r >= +rMin && o.r <= +rMax && o.a >= 4);
const near = (a, b) => a[0] - +GAP <= b[2] && b[0] - +GAP <= a[2] && a[1] - +GAP <= b[3] && b[1] - +GAP <= a[3];
let G = B.map(o => ({ box: o.box.slice(), n: o.a }));
for (let merged = true; merged;) { merged = false;
  for (let i = 0; i < G.length && !merged; i++) for (let j = i + 1; j < G.length; j++) if (near(G[i].box, G[j].box)) {
    const a = G[i].box, b = G[j].box; G[i] = { box: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])], n: G[i].n + G[j].n }; G.splice(j, 1); merged = true; break; } }
for (const g of G.sort((p, q) => Math.atan2(p.box[0] - cx, cy - p.box[1]) - Math.atan2(q.box[0] - cx, cy - q.box[1]))) {
  const [x0, y0, x1, y1] = g.box, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  console.log(`box ${g.box.join(' ')}  c ${mx.toFixed(1)} ${my.toFixed(1)}  w ${x1 - x0} h ${y1 - y0}  rel ${(mx - cx).toFixed(1)} ${(my - cy).toFixed(1)}  deg ${((Math.atan2(mx - cx, cy - my) * 180 / Math.PI + 360) % 360).toFixed(1)} r ${Math.hypot(mx - cx, my - cy).toFixed(1)} px ${g.n}`);
}
