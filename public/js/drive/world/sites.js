// world/sites.js - sites things stand on in their own axes; start lines and pit garages. Uses: render, world/lamps, three.
import * as THREE from 'three';
import { scene } from '../render.js';
import { floodlit, glowAt } from './lamps.js';
// a group at (x, y, z) turned rot about the vertical, in the scene: a site things are built on in its own axes
export const site = (x, y, z, rot) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot; scene.add(g); return g; };
export const siteBox = (g, w, h, d, color, x, y, z, Mat = THREE.MeshLambertMaterial) => {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new Mat({ color }));
  b.position.set(x, y, z);
  g.add(b);
};
// the start / finish line across a track w wide, its gantry and start lights, on a site at the line (local +x along
// the track, +z to its right)
export function startLine(g, w) {
  const flag = document.createElement('canvas'), fg = flag.getContext('2d');
  flag.width = 2; flag.height = 14;
  for (let a = 0; a < 2; a++) for (let b = 0; b < 14; b++) { fg.fillStyle = (a + b) % 2 ? '#111' : '#f4f4f4'; fg.fillRect(a, b, 1, 1); }
  const line = new THREE.Mesh(new THREE.PlaneGeometry(3, w).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ map: Object.assign(new THREE.CanvasTexture(flag), { magFilter: THREE.NearestFilter, colorSpace: THREE.SRGBColorSpace }) }));
  line.position.y = 0.022;
  g.add(line);
  for (const z of [-1, 1]) siteBox(g, 0.5, 7.5, 0.5, 0xd6d6d0, 0, 3.75, z * (w / 2 + 2.5)); // the gantry
  siteBox(g, 1.2, 1.2, w + 5.5, 0x24272b, 0, 7.6, 0);
  for (let k = -2; k <= 2; k++) siteBox(g, 0.1, 0.5, 0.5, 0x6a0000, -0.65, 7.6, k * 1.2, THREE.MeshBasicMaterial); // start lights
}
// twelve garages, 14 m wide, open to the pit lane 16 m in front of the team's (the site's origin; local +x along the
// lane, +z towards it): the team's has its shutter up, a sign, a fuel rig and a tool chest, the rest are shut
export function pitGarages(g) {
  const gBox = (...a) => siteBox(g, ...a);
  gBox(168, 0.05, 16, 0x5e6266, -7, 0.02, 1);                             // floor
  gBox(168.6, 6, 0.3, 0xe8e8e8, -7, 3, -7.2);                             // back wall
  for (let k = 0; k <= 12; k++) gBox(0.3, 6, 16, 0xe8e8e8, -91 + 14 * k, 3, 1); // walls between
  gBox(170, 0.4, 18, 0x3a3d42, -7, 6.2, 0.5);                             // roof
  gBox(168.6, 1.4, 0.3, 0xe8e8e8, -7, 5.3, 9.1);                          // over the doors
  for (let k = 0; k < 12; k++) if (k !== 6) gBox(13.4, 4.6, 0.15, 0x8a9099, -84 + 14 * k, 2.3, 8.9); // shutters
  gBox(0.9, 1.9, 0.9, 0xd0302a, -5.2, 0.95, -4.5);                        // fuel rig
  gBox(1.6, 1.1, 0.6, 0xc0392b, 5, 0.55, -5.8);                           // tool chest
  gBox(4, 0.05, 1.2, 0xfffbe8, 0, 5.95, 1, THREE.MeshBasicMaterial);      // ceiling light
  for (const x of [-3.4, 3.4]) gBox(0.08, 0.03, 12, 0xf2c200, x, 0.06, 1); // bay lines
  const c = document.createElement('canvas'), ctx = c.getContext('2d');
  c.width = 512; c.height = 64;
  ctx.fillStyle = '#1c4f8a'; ctx.fillRect(0, 0, 512, 64);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 40px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('PIT  ·  SERVICE  ·  FUEL', 256, 34);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(12, 1.5), new THREE.MeshBasicMaterial({ map: Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace }) }));
  sign.position.set(0, 5.3, 9.3); // faces the pit lane (+z)
  g.add(sign);
  const posts = [-91, -63, -35, 21, 49, 77]; // floodlights on the walls between doors (not the team's), over the apron and lane
  floodlit(g, posts.map(x => [x, 9.6, x, 20]), [...posts.map(x => [x, 15, 28, 13]), [0, 15, 20, 13], [0, 1, 13, 15]]);
  glowAt(g, [[0, 5.9, 1, 120, 16]]); // the team's ceiling light
}
