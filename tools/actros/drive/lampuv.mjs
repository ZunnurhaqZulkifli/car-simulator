// node lampuv.mjs <glb> <node index> <emissive png> - which triangles use the lit parts of a baked glow map:
// for each lit blob in a node's emissive map: the triangles whose UV centroid falls on a lit pixel, grouped by blob, with their 3D bbox
import { readGlb, meshNodes, accessor } from '../../rs6/drive/glb.mjs';
import { execFileSync } from 'node:child_process';
const [glb, nodeIx, img] = process.argv.slice(2);
const { json, bin } = readGlb(glb);
const n = meshNodes(json, bin).find(m => m.node === +nodeIx), p = n.prims[0];
const uv = accessor(json, bin, p.prim.attributes.TEXCOORD_0);
const W = 512; // sample the emissive map at 512
const raw = execFileSync('magick', [img, '-resize', `${W}x${W}!`, '-depth', '8', 'rgb:-'], { maxBuffer: 1 << 26 });
const lit = (x, y) => { x = Math.min(W - 1, Math.max(0, Math.floor(x))); y = Math.min(W - 1, Math.max(0, Math.floor(y))); const o = (y * W + x) * 3; return [raw[o], raw[o + 1], raw[o + 2]]; };
const groups = new Map();
for (let t = 0; t < p.idx.length; t += 3) {
  const c = [0, 1, 2].map(k => p.idx[t + k]);
  const u = c.reduce((s, i) => s + uv[i * 2], 0) / 3, v = c.reduce((s, i) => s + uv[i * 2 + 1], 0) / 3;
  const [r, g, b] = lit(u * W, v * W), m = Math.max(r, g, b);
  if (m < 40) continue;
  const kind = r > 150 && g < 90 ? 'red' : r > 150 && g > 80 && b < 90 ? 'amber' : 'white';
  const key = kind + '@' + Math.floor(u * 16) + ',' + Math.floor(v * 16);
  let gr = groups.get(key); if (!gr) groups.set(key, gr = { n: 0, b: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], uv: [1, 1, 0, 0] });
  gr.n++;
  for (const i of c) { for (let a = 0; a < 3; a++) { gr.b[a] = Math.min(gr.b[a], p.pos[i * 3 + a]); gr.b[a + 3] = Math.max(gr.b[a + 3], p.pos[i * 3 + a]); } gr.uv[0] = Math.min(gr.uv[0], uv[i * 2]); gr.uv[1] = Math.min(gr.uv[1], uv[i * 2 + 1]); gr.uv[2] = Math.max(gr.uv[2], uv[i * 2]); gr.uv[3] = Math.max(gr.uv[3], uv[i * 2 + 1]); }
}
for (const [k, g] of [...groups].sort()) console.log(k.padEnd(16), 't', String(g.n).padStart(4), 'x', g.b[0].toFixed(2), g.b[3].toFixed(2), 'y', g.b[1].toFixed(2), g.b[4].toFixed(2), 'z', g.b[2].toFixed(2), g.b[5].toFixed(2), 'uv', g.uv.map(x => (x * 2048).toFixed(0)).join(','));
