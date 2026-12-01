// world/ring-uturn.js - the Ring road's U-turn built, and the barrier at its end. Uses: roads, world/build, world/sites, world/merge, three.
import * as THREE from 'three';
import { NA, NU, naAt } from '../roads/index.js';
import { strip, paint, setPiece, extra } from './build.js';
import { site, siteBox } from './sites.js';
import { mergeSite } from './merge.js';
setPiece('core'); // (world/build: the piece it's built in)
// the Ring road's U-turn: its bulbs paved, an edge line and guardrail round their outsides (none across the Ring road
// or the pit lane's way in), the median - a 0.35 m kerbed island, black and white, solid lines along it - from 33 m short
// of the pit lane's middle back 90 m, a U-turn sign on its end, and U-turn arrows on the northbound lane before it
{
  const end = NA.P[NA.N], l = NA.L[NA.N], y = end.y, med = i => i >= NA.N - 41 && i < NA.N - 11;
  const out = (o, m) => i => Math.abs((NU.P[i].x + NU.L[i].x * o - end.x) * l.x + (NU.P[i].z + NU.L[i].z * o - end.z) * l.z) > m; // NU's edge o, m or more off the Ring road's line
  strip(NU, -4, 0.013, 4, 0.013, 0x3a3a3c);
  paint(NU, 3.4, 0.15, out(3.4, 4.6));
  strip(NU, 4, 0, 4, 0.75, 0x9aa0a6, out(4, 5.7));
  strip(NA, -0.6, 0.35, 0.6, 0.35, 0xc9c4b8, med);
  for (const s of [1, -1]) {
    for (const k of [0, 1]) strip(NA, s * 0.6, 0, s * 0.6, 0.35, k ? 0xf2f2f2 : 0x1d1d1f, i => med(i) && i % 2 === k);
    paint(NA, s * 0.75, 0.15, i => i >= NA.N - 46 && i < NA.N - 11);
  }
  const arrow = bg => { // a U-turn arrow, the way a keep-left one goes (up, over to the right and back), white
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = 128; c.height = 192;
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, 128, 192); }
    g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 16;
    g.beginPath(); g.moveTo(34, 180); g.lineTo(34, 70); g.arc(64, 70, 30, Math.PI, 0); g.lineTo(94, 112); g.stroke();
    g.beginPath(); g.moveTo(70, 110); g.lineTo(118, 110); g.lineTo(94, 150); g.closePath(); g.fill();
    return Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace });
  };
  const t = NA.curve.getTangentAt(1), rot = Math.atan2(t.x, t.z); // (local +z the way north, +x its left)
  for (const [a, k] of [[33, 0], [123, 1]]) { const [x, , z] = naAt(a, 0), g = site(x, y, z, rot); siteBox(g, 1.2, 0.35, 0.5, 0xc9c4b8, 0, 0.175, k ? 0.25 : -0.25); } // the median's ends
  const [nx, , nz] = naAt(32.6, 0), sign = site(nx, y, nz, rot); // its end: a post and the sign, to the traffic coming up
  siteBox(sign, 0.12, 2.2, 0.12, 0x9aa0a6, 0, 1.45, 0);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.2).rotateY(Math.PI), new THREE.MeshLambertMaterial({ map: arrow('#1f4fa3') }));
  board.position.set(0, 2.2, -0.08);
  sign.add(board);
  const paintTex = Object.assign(arrow(), { center: new THREE.Vector2(0.5, 0.5), rotation: Math.PI }); // (read from behind it: drawn the driver's way up)
  for (const a of [44, 70]) {
    const [x, , z] = naAt(a, 2.25), g = site(x, y + 0.025, z, rot);
    g.add(new THREE.Mesh(new THREE.PlaneGeometry(1.6, 4.8).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: paintTex, transparent: true, depthWrite: false })));
  }
  mergeSite(sign);
  // the road's end, past the U-turn (the Nordschleife's pit lane met it there: Germany's now): a barrier across it, red
  // and white on concrete, solid (world/solids.js: boxes at bumper height) - made aside (world/build: extra)
  extra(() => {
    const [bx, , bz] = naAt(-0.6, 0), bar = site(bx, y, bz, rot);
    siteBox(bar, 12, 0.8, 0.6, 0xc9c4b8, 0, 0.4, 0);
    for (let k = 0; k < 6; k++) siteBox(bar, 2, 0.35, 0.62, k % 2 ? 0xf2f2f2 : 0xd11f1f, -5 + 2 * k, 0.6, 0);
  });
}
