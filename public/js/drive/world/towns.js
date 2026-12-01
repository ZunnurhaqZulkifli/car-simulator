// world/towns.js - the towns' buildings, landmarks and street lamps; the airfield's. Uses: world/build, roads, render, world/lamps, world/road-meshes, three.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scene } from '../render.js';
import { STREETS, KUANTAN_STREETS, CP, CITY_T, RB, MID, SOUTH, WEST, eachNear, DESK } from '../roads/index.js';
import { solid, setSolidBend, bentSolids, setPiece } from './build.js';
import { gapOf } from './road-meshes.js';
import { floodlit, litWalls, lampPost, roadPool, POOLS, nightLit } from './lamps.js';
setPiece('core'); // (world/build: the piece it's built in)
// the towns' buildings, each the same every drive (its own seeded random): 3-12 storey blocks round the sides of its
// blocks (none out past the ring's curves), towers in the middle ones, and its landmarks; then the airfield's. Window
// bays 4 m wide, storeys 3.5 m, all in one mesh. Street lamps along every street's pavements
{
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = 64;
  g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#56616c'; g.fillRect(9, 14, 46, 34); // one window, tinted with its building
  const windows = Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  const parts = [], col = new THREE.Color(), parkTrees = [];
  const fence = (x0, x1, z0, z1) => { solid(x0, z0, x1, z0); solid(x1, z0, x1, z1); solid(x1, z1, x0, z1); solid(x0, z1, x0, z0); }; // round a footprint
  const tint = (geo, color) => {
    col.setHex(color);
    geo.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: geo.attributes.position.count }, () => [col.r, col.g, col.b]).flat(), 3));
    parts.push(geo);
    return geo;
  };
  // a landmark's piece: walls in window bays (u round its girth, v up its height), or plain where girth is 0
  const piece = (geo, color, girth = 0, height = 0) => {
    const uv = geo.attributes.uv;
    for (let v = 0; v < uv.count; v++) uv.setXY(v, girth ? uv.getX(v) * girth / 4 : 0.05, girth ? uv.getY(v) * height / 3.5 : 0.05);
    return tint(geo, color);
  };
  // a block w x h x d standing on the ground at its middle (turned and moved after): walls in window bays, roof plain
  const slab = (w, h, d, color) => {
    const b = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), uv = b.attributes.uv;
    for (let v = 0; v < 24; v++) { // faces +x, -x, +y, -y, +z, -z
      const f = v >> 2;
      if (f === 2 || f === 3) uv.setXY(v, 0.05, 0.05);
      else uv.setXY(v, uv.getX(v) * (f < 2 ? d : w) / 4, uv.getY(v) * h / 3.5);
    }
    return tint(b, color);
  };
  const drum = (r0, r1, y0, y1, x, z, color, sides = 16) => { // an open-ended tier, its roof capped plain
    piece(new THREE.CylinderGeometry(r1, r0, y1 - y0, sides, 1, true).translate(x, (y0 + y1) / 2, z), color, Math.PI * (r0 + r1), y1 - y0);
    piece(new THREE.CircleGeometry(r1, sides).rotateX(-Math.PI / 2).translate(x, y1, z), color);
  };
  const plaza = (x0, x1, z0, z1, color) => piece(new THREE.PlaneGeometry(x1 - x0, z1 - z0, Math.ceil((x1 - x0) / 20), Math.ceil((z1 - z0) / 20)).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0.012, (z0 + z1) / 2), color);
  const WALLS = [0xd8cfc0, 0xc9c2b6, 0xe6e1d8, 0xb9a48c, 0xa7aeb5, 0xcfd6db, 0x9c8f80], GLASS = [0x9fb6c8, 0x8ea3b5, 0xbfc9d1, 0x7f95a8];
  // a park: gravel paths across it, n trees either side of them, clear of r round its middle
  const park = (rnd, x0, x1, z0, z1, n, r) => {
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    for (const [w, d] of [[x1 - x0, 4], [4, z1 - z0]]) piece(new THREE.PlaneGeometry(w, d, Math.ceil(w / 20), Math.ceil(d / 20)).rotateX(-Math.PI / 2).translate(mx, 0.01, mz), 0xb8ad97);
    for (let t = 0; t < n;) {
      const x = x0 + 6 + rnd() * (x1 - x0 - 12), z = z0 + 6 + rnd() * (z1 - z0 - 12);
      if (Math.abs(x - mx) > 6 && Math.abs(z - mz) > 6 && Math.hypot(x - mx, z - mz) > r) parkTrees.push([x, z]), t++;
    }
  };
  // the town streets' centre lines in 20 m cells: whether (x, z) is within d of one
  const near = new Map(), NC = 20;
  for (const r of STREETS) if (!KUANTAN_STREETS.includes(r) && !r.town) for (const p of r.P) { const k = Math.floor(p.x / NC) + ',' + Math.floor(p.z / NC); near.has(k) ? near.get(k).push(p) : near.set(k, [p]); }
  const nearStreet = (x, z, d) => {
    for (let a = Math.floor((x - d) / NC); a <= Math.floor((x + d) / NC); a++) for (let b = Math.floor((z - d) / NC); b <= Math.floor((z + d) / NC); b++)
      for (const p of near.get(a + ',' + b) || []) if ((p.x - x) ** 2 + (p.z - z) ** 2 < d * d) return true;
    return false;
  };
  const bendGeo = (g, bend) => { // a piece built square, bent: each corner moved, its normal turned with the ground round it (J^-T n)
    const p = g.attributes.position, n = g.attributes.normal;
    for (let v = 0; v < p.count; v++) {
      const x = p.getX(v), z = p.getZ(v), [a, b] = bend(x, z);
      if (n) {
        const [ax, az] = bend(x + 1, z), [bx, bz] = bend(x, z + 1), j00 = ax - a, j10 = az - b, j01 = bx - a, j11 = bz - b, det = j00 * j11 - j01 * j10, nx = n.getX(v), nz = n.getZ(v);
        n.setXYZ(v, (j11 * nx - j10 * nz) / det, n.getY(v), (j00 * nz - j01 * nx) / det);
      }
      p.setXYZ(v, a, p.getY(v), b);
    }
    if (n) g.normalizeNormals();
  };
  // a town (T: its lines, plan and bend): downtown towers tall[0] + up to tall[1] storeys; special(k, j, x0, x1, z0, z1, rnd)
  // builds block k, j's landmark (x0-x1, z0-z1: inside its streets) and says so, or leaves the block to the town. All of it
  // is laid out square (the plan) and bent after: its pieces, footprints (solid), park trees and the stadium's own meshes
  const town = (T, seed, tall, special) => {
    const { X, Z, plan, bend } = T, M = 12, RING_R = T.r; // the blocks' edges, in from their streets' centre lines (squeezed by the bend: still over 9)
    const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32, pick = a => a[Math.floor(rnd() * a.length)];
    const insideRing = (x, z) => { // 9 m in from the ring road's centre line, round its curves too
      const cx = Math.min(Math.max(x, X[0] + RING_R), X.at(-1) - RING_R), cz = Math.min(Math.max(z, Z[0] + RING_R), Z.at(-1) - RING_R);
      return Math.hypot(x - cx, z - cz) <= RING_R - 9 + 1e-6;
    };
    const building = (x0, x1, z0, z1, h, color) => {
      if (![[x0, z0], [x1, z0], [x0, z1], [x1, z1]].every(([x, z]) => insideRing(x, z))) return;
      if (x1 > CP.x0 - 3 && x0 < CP.x1 + CP.lane + 3 && z1 > CP.z0 - 3 && z0 < CP.z1 + 9) return; // the car park's site
      const c = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(p => bend(...p)); // (bent, its walls straight between its corners)
      for (let e = 0; e < 4; e++) { const [ax, az] = c[e], [bx, bz] = c[(e + 1) % 4], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 5);
        for (let t = 0; t < n; t++) if (nearStreet(ax + (bx - ax) * t / n, az + (bz - az) * t / n, 8.5)) return; } // squeezed onto a pavement
      fence(x0, x1, z0, z1);
      slab(x1 - x0, h + 0.5, z1 - z0, color).translate((x0 + x1) / 2, -0.5, (z0 + z1) / 2);
    };
    const p0 = parts.length, t0 = parkTrees.length, c0 = scene.children.length;
    setSolidBend(bend);
    for (let k = 0; k < X.length - 1; k++) for (let j = 0; j < Z.length - 1; j++) {
      const [bx0, bx1, bz0, bz1] = plan.block(k, j), x0 = bx0 + M, x1 = bx1 - M, z0 = bz0 + M, z1 = bz1 - M;
      if (special(k, j, x0, x1, z0, z1, rnd)) continue;
      if (k > 0 && k < X.length - 2 && j > 0 && j < Z.length - 2) { // downtown
        for (const [qx, qz] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
          const cx = x0 + (x1 - x0) * qx, cz = z0 + (z1 - z0) * qz, w = 28 + rnd() * 24, d = 28 + rnd() * 24;
          building(cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2, 3.5 * Math.round(tall[0] + rnd() * tall[1]), pick(GLASS));
        }
      } else {
        const row = (from, to, place) => { // buildings along one side of the block, from-to along it
          for (let t = from; to - t > 10;) {
            const w = Math.min(18 + rnd() * 22, to - t);
            place(t, t + w, 14 + rnd() * 14, 3.5 * Math.round(3 + rnd() * 9), pick(WALLS));
            t += w + rnd() * 4;
          }
        };
        row(x0, x1, (a, b, d, h, c) => building(a, b, z0, z0 + d, h, c));
        row(x0, x1, (a, b, d, h, c) => building(a, b, z1 - d, z1, h, c));
        row(z0 + 30, z1 - 30, (a, b, d, h, c) => building(x0, x0 + d, a, b, h, c));
        row(z0 + 30, z1 - 30, (a, b, d, h, c) => building(x1 - d, x1, a, b, h, c));
      }
    }
    for (const [[ax, az], [bx, bz]] of plan.paths) { // a footpath where a stretch of street was left out, pavement to pavement
      const len = Math.hypot(bx - ax, bz - az) - 15, n = Math.ceil(len / 20);
      piece((ax === bx ? new THREE.PlaneGeometry(4, len, 1, n) : new THREE.PlaneGeometry(len, 4, n, 1)).rotateX(-Math.PI / 2).translate((ax + bx) / 2, 0.012, (az + bz) / 2), 0xb8ad97);
    }
    setSolidBend(null);
    for (const g of parts.slice(p0)) bendGeo(g, bend);
    parkTrees.splice(t0, Infinity, ...parkTrees.slice(t0).map(p => bend(...p)).filter(p => !nearStreet(...p, 10)));
    for (const c of scene.children.slice(c0)) {
      if (!c.position.lengthSq()) { bendGeo(c.geometry, bend); continue; }
      const [x, z] = bend(c.position.x, c.position.z), [ax, az] = bend(c.position.x + 1, c.position.z);
      c.position.x = x; c.position.z = z; c.rotation.y -= Math.atan2(az - z, ax - x);
    }
  };
  // the city: twin towers joined by a skybridge, and a park with an observation tower
  town(CITY_T, 20261018, [16, 26], (k, j, x0, x1, z0, z1, rnd) => {
    if (k === 0 && j === 1) { // the park, and the tower on the plaza where its paths cross: a flared foot, a 200 m shaft, the glass pod, a mast
      park(rnd, x0, x1, z0, z1, 90, 22);
      const [tx, tz] = [(x0 + x1) / 2, (z0 + z1) / 2];
      solid(tx, tz, tx, tz, 14);
      piece(new THREE.CylinderGeometry(6, 14, 30, 16).translate(tx, 15, tz), 0xd9d6cf);
      piece(new THREE.CylinderGeometry(5.5, 6, 200, 16).translate(tx, 130, tz), 0xd9d6cf);
      drum(12, 18, 230, 252, tx, tz, 0x8fb0c4, 24);
      piece(new THREE.CylinderGeometry(9, 18, 6, 24).translate(tx, 255, tz), 0xd9d6cf);
      piece(new THREE.CylinderGeometry(1.2, 2.5, 80, 8).translate(tx, 298, tz), 0xc9cdd2);
      return true;
    }
    if (k === 2 && j === 2) { // the twin towers: eight tapering tiers each, spires, and the skybridge at 170 m
      for (const tx of [3035, 3125]) {
        solid(tx, -375, tx, -375, 21);
        let y = 0;
        for (const [r, h] of [[21, 110], [20, 40], [19, 30], [17.5, 30], [16, 25], [14, 20], [11.5, 15], [9, 12]]) { drum(r, r, y, y + h, tx, -375, 0xb9c6cf); y += h; }
        piece(new THREE.ConeGeometry(2.4, 75, 8).translate(tx, y + 37.5, -375), 0xdfe3e8);
      }
      piece(new THREE.BoxGeometry(48, 6, 5).translate(3080, 173, -375), 0x9fb6c8);
      return true;
    }
  });
  // the stadium: an oval bowl of seats in a white wall, 200 by 156 m, open at its east end where a way in runs between
  // the stands to the pitch; a roof ring over the seats and four floodlight masts
  const stadium = (cx, cz) => {
    const A = 100, B = 0.78, th = [Math.PI / 2 + 0.12, 2 * Math.PI - 0.24]; // the long radius (along x), the short one's share; round from the gap (+x)
    const bowl = (geo, color) => {
      const mesh = new THREE.Mesh(geo.scale(1, 1, B).translate(cx, 0, cz), new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }));
      scene.add(mesh);
    };
    bowl(new THREE.CylinderGeometry(A, A, 26, 64, 1, true, ...th).translate(0, 13, 0), 0xe9ecef);              // the wall
    bowl(new THREE.CylinderGeometry(A - 3, A - 40, 25, 64, 1, true, ...th).translate(0, 13.5, 0), 0x2b5d9b);  // the seats
    bowl(new THREE.CylinderGeometry(A - 40, A - 40, 1.5, 64, 1, true, ...th).translate(0, 0.75, 0), 0x24272b); // the pitch's barrier
    bowl(new THREE.RingGeometry(A - 30, A + 1, 64).rotateX(-Math.PI / 2).translate(0, 29, 0), 0xf6f6f4);      // the roof
    const oval = (r, a) => [cx + r * Math.sin(a), cz + r * B * Math.cos(a)];
    for (const r of [A, A - 40]) for (let n = 0; n < 48; n++) solid(...oval(r, th[0] + th[1] * n / 48), ...oval(r, th[0] + th[1] * (n + 1) / 48));
    for (const a of [th[0], th[0] + th[1]]) solid(...oval(A - 40, a), ...oval(A, a)); // the way in's sides
    const p = document.createElement('canvas'), pg = p.getContext('2d'); // the pitch: mown stripes and its lines
    p.width = 210; p.height = 136;
    for (let n = 0; n < 14; n++) { pg.fillStyle = n % 2 ? '#3f8a3a' : '#4a9a44'; pg.fillRect(n * 15, 0, 15, 136); }
    pg.strokeStyle = '#f4f4f4'; pg.lineWidth = 1.2;
    pg.strokeRect(2, 2, 206, 132); pg.strokeRect(2, 36, 33, 64); pg.strokeRect(175, 36, 33, 64);
    pg.beginPath(); pg.moveTo(105, 2); pg.lineTo(105, 134); pg.moveTo(123, 68); pg.arc(105, 68, 18, 0, 2 * Math.PI); pg.stroke();
    const pitch = new THREE.Mesh(new THREE.PlaneGeometry(105, 68).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: Object.assign(new THREE.CanvasTexture(p), { colorSpace: THREE.SRGBColorSpace }) }));
    pitch.position.set(cx, 0.03, cz);
    scene.add(pitch);
    for (const a of [Math.PI / 4, 3 * Math.PI / 4, 5 * Math.PI / 4, 7 * Math.PI / 4]) {
      const [mx, mz] = oval(A * 1.12, a);
      piece(new THREE.CylinderGeometry(0.6, 1, 52, 8).translate(mx, 26, mz), 0xbfc2c6);
      piece(new THREE.BoxGeometry(9, 5, 1).rotateY(Math.atan2(cx - mx, cz - mz)).translate(mx, 53, mz), 0xf2f2ea);
      solid(mx, mz, mx, mz, 1);
    }
  };
  // Midtown: taller towers; the twisting tower in the middle, the stadium, the museum's glass pyramid, and the big
  // wheel's park (the wheel itself turns, below)
  town(MID, 20261025, [20, 36], (k, j, x0, x1, z0, z1, rnd) => {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (k === 2 && j === 2) { // the twisting tower on its plaza: 66 floors of 4.8 m, each turned 1.5° on the one below and a
      // little narrower, a crown and a mast - 390 m to the tip
      plaza(x0, x1, z0, z1, 0xc9c4ba);
      fence(cx - 23, cx + 23, cz - 23, cz + 23);
      for (let f = 0; f < 66; f++) slab(46 - f * 0.2, 4.8, 46 - f * 0.2, 0x8fb0c8).rotateY(f * 0.026).translate(cx, f * 4.8, cz);
      drum(15, 9, 316.8, 330, cx, cz, 0xdfe3e8, 8);
      piece(new THREE.CylinderGeometry(0.6, 1.8, 60, 8).translate(cx, 360, cz), 0xdfe3e8);
      return true;
    }
    if (k === 0 && j === 3) { stadium(cx, cz); return true; }
    if (k === 1 && j === 1) { // the museum: a 52 m glass pyramid on a stone plaza, four small ones round it, pools in the corners
      plaza(x0, x1, z0, z1, 0xd9d2c3);
      piece(new THREE.ConeGeometry(40 * Math.SQRT2, 52, 4, 1, true).rotateY(Math.PI / 4).translate(cx, 26, cz), 0x9fc3d6, 320, 66);
      fence(cx - 40, cx + 40, cz - 40, cz + 40);
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        piece(new THREE.ConeGeometry(8 * Math.SQRT2, 10, 4, 1, true).rotateY(Math.PI / 4).translate(cx + a * 72, 5, cz + b * 72), 0x9fc3d6, 64, 13);
        fence(cx + a * 72 - 8, cx + a * 72 + 8, cz + b * 72 - 8, cz + b * 72 + 8);
      }
      for (const a of [1, -1]) for (const b of [1, -1]) piece(new THREE.PlaneGeometry(36, 36).rotateX(-Math.PI / 2).translate(cx + a * 75, 0.02, cz + b * 75), 0x4f9cc9);
      return true;
    }
    if (k === 4 && j === 1) { park(rnd, x0, x1, z0, z1, 60, 45); return true; }
  });
  // Southgate: an old town round its cathedral, lower towers, and the sphere
  town(SOUTH, 19070402, [8, 12], (k, j, x0, x1, z0, z1) => {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (k === 2 && j === 1) { // the sphere: a 90 m globe of panels on a drum, on its plaza
      plaza(x0, x1, z0, z1, 0x8d8f94);
      drum(22, 20, 0, 5, cx, cz, 0x3a3d42, 24);
      piece(new THREE.SphereGeometry(45, 48, 24).translate(cx, 48, cz), 0x4aa3ff, Math.PI * 90, Math.PI * 45);
      solid(cx, cz, cx, cz, 22);
      return true;
    }
    if (k === 1 && j === 2) { // the cathedral in its close, its front to the boulevard's street (+x): a nave and
      // transept under steep slate roofs, a round apse, a spire over the crossing, and two towers with spires, 118 m
      const STONE = 0xd8cdb8, SLATE = 0x5d6166, DARK = 0x2b3340;
      plaza(x0, x1, z0, z1, 0xb9b0a0);
      piece(new THREE.BoxGeometry(84, 26, 24).translate(cx - 8, 13, cz), STONE);                                        // nave
      piece(new THREE.CylinderGeometry(14.4, 14.4, 84, 3, 1, false, Math.PI / 2).rotateZ(Math.PI / 2).translate(cx - 8, 33.2, cz), SLATE);
      piece(new THREE.BoxGeometry(22, 26, 60).translate(cx - 20, 13, cz), STONE);                                       // transept
      piece(new THREE.CylinderGeometry(14.4, 14.4, 60, 3, 1, false, Math.PI).rotateX(Math.PI / 2).translate(cx - 20, 33.2, cz), SLATE);
      drum(12, 12, 0, 26, cx - 50, cz, STONE);                                                                          // apse
      piece(new THREE.ConeGeometry(12.5, 14, 16).translate(cx - 50, 33, cz), SLATE);
      drum(9, 9, 26, 52, cx - 20, cz, STONE, 8);                                                                         // the crossing's spire
      piece(new THREE.ConeGeometry(9.5, 40, 8).translate(cx - 20, 72, cz), SLATE);
      piece(new THREE.BoxGeometry(14, 34, 14).translate(cx + 40, 17, cz), STONE);                                       // the front, and its towers
      for (const s of [1, -1]) {
        piece(new THREE.BoxGeometry(14, 72, 14).translate(cx + 40, 36, cz + s * 14), STONE);
        piece(new THREE.ConeGeometry(10.5, 46, 4).rotateY(Math.PI / 4).translate(cx + 40, 95, cz + s * 14), SLATE);
        piece(new THREE.BoxGeometry(0.3, 9, 4).translate(cx + 47.1, 58, cz + s * 14), DARK);                            // belfries
        for (let x = cx - 44; x < cx + 30; x += 10) if (Math.abs(x - cx + 20) > 12) piece(new THREE.BoxGeometry(2.4, 11, 0.3).translate(x, 12, cz + s * 12.05), DARK); // lancets
      }
      piece(new THREE.CircleGeometry(6, 24).rotateY(Math.PI / 2).translate(cx + 47.1, 22, cz), DARK);                  // rose window
      piece(new THREE.BoxGeometry(0.3, 9, 6).translate(cx + 47.1, 4.5, cz), DARK);                                      // door
      fence(cx - 50, cx + 34, cz - 12, cz + 12); fence(cx - 31, cx - 9, cz - 30, cz + 30); fence(cx + 33, cx + 47, cz - 21, cz + 21);
      solid(cx - 50, cz, cx - 50, cz, 12);
      return true;
    }
  });
  town(WEST, 20261031, [10, 22], (k, j) => k === 0 && j === 0); // Westhaven
  for (let k = 0; k < bentSolids.length; k += 5) { // self-check: nothing the towns built stands on a street or its pavement
    const [ax, az, bx, bz, r] = bentSolids.slice(k, k + 5), n = Math.ceil(Math.hypot(bx - ax, bz - az) / 4);
    for (let t = 0; t <= n; t++) console.assert(!nearStreet(ax + (bx - ax) * t / (n || 1), az + (bz - az) * t / (n || 1), 7.5 + r), 'nothing built on a street', ax, az);
  }
  // the airfield, between its runway and Midtown: a concrete apron, the terminal with three jet bridges and an airliner
  // parked nose-in at the middle one, and north of the road in, two hangars and the control tower
  piece(new THREE.PlaneGeometry(120, 305).rotateX(-Math.PI / 2).translate(240, 0.011, -897.5), 0x9a9a94); // (out to the road)
  slab(40, 18, 260, 0x9fb6c8).translate(320, 0, -920);
  fence(300, 340, -1050, -790);
  piece(new THREE.BoxGeometry(52, 1.2, 270).translate(318, 18.6, -920), 0xe6e6e2);
  for (const z of [-990, -920, -850]) piece(new THREE.BoxGeometry(20, 3.4, 3.4).translate(290, 5, z), 0xc9ccd1);
  for (const z of [-650, -590]) {
    piece(new THREE.CylinderGeometry(24, 24, 56, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(230, 0, z), 0xb7bcc2);
    fence(202, 258, z - 24, z + 24);
  }
  drum(4.5, 3.5, 0, 46, 340, -700, 0xd9d6cf, 12);
  drum(7, 8.5, 46, 53, 340, -700, 0x6f8fa8, 12);
  drum(8.5, 6, 53, 55, 340, -700, 0xe6e6e2, 12);
  piece(new THREE.CylinderGeometry(0.15, 0.3, 14, 6).translate(340, 62, -700), 0xc9cdd2);
  solid(340, -700, 340, -700, 4.5);
  { // the airliner (local +x forward): fuselage, nose and tail cone, swept wings with an engine under each, the
    // tailplane and fin, and its wheels down
    const jet = (geo, color) => piece(geo.translate(252, 0, -920), color);
    jet(new THREE.CylinderGeometry(2.9, 2.9, 30, 20).rotateZ(Math.PI / 2).translate(0, 5, 0), 0xf4f4f4);
    jet(new THREE.SphereGeometry(2.9, 20, 12).scale(2.2, 1, 1).translate(15, 5, 0), 0xf4f4f4);
    jet(new THREE.ConeGeometry(2.9, 12, 20).rotateZ(Math.PI / 2).translate(-21, 5, 0), 0xf4f4f4);
    for (const s of [1, -1]) {
      jet(new THREE.BoxGeometry(5, 0.6, 17).translate(0, 0, s * 8.5).rotateY(-s * 0.5).translate(1, 3.6, s * 2.5), 0xdfe3e8);
      jet(new THREE.CylinderGeometry(1.5, 1.4, 4.5, 16).rotateZ(Math.PI / 2).translate(0.5, 2.3, s * 10), 0x5d6166);
      jet(new THREE.BoxGeometry(3, 0.35, 6).translate(0, 0, s * 3).rotateY(-s * 0.5).translate(-23, 5.8, 0), 0xdfe3e8);
      jet(new THREE.CylinderGeometry(0.3, 0.3, 2.6, 8).translate(-2, 1.3, s * 3), 0x3a3d42);
      solid(252.5, -920 + s * 10, 252.5, -920 + s * 10, 1.5, 0.8, 3.8);
      solid(250, -920 + s * 3, 250, -920 + s * 3, 0.5);
    }
    jet(new THREE.BoxGeometry(6, 9, 0.5).translate(0, 4.5, 0).rotateZ(0.45).translate(-22, 6.5, 0), 0x1c4f8a);
    jet(new THREE.CylinderGeometry(0.25, 0.25, 2.6, 8).translate(12, 1.3, 0), 0x3a3d42);
    solid(264, -920, 264, -920, 0.5);
  }
  { // the departures drop-off (DESK) on the forecourt between the road in and the terminal's north end: asphalt at the
    // ground's height (-0.1: the car rests on it), a pavement along the terminal, the yellow box to stop in, glass doors,
    // the sign over them (lit at night) and a lamp - no canopy: a chase camera swung round over it lost the car
    piece(new THREE.PlaneGeometry(36, 29).rotateX(-Math.PI / 2).translate(320, -0.089, -773.5), 0x3a3a3c);
    piece(new THREE.PlaneGeometry(36, 2).rotateX(-Math.PI / 2).translate(320, -0.085, -789), 0x9a9890);
    for (const [w, d, x, z] of [[7, 0.2, 0, 1.4], [7, 0.2, 0, -1.4], [0.2, 3, 3.4, 0], [0.2, 3, -3.4, 0]]) piece(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(DESK.x + x, -0.08, DESK.z + z), 0xffc94a);
    piece(new THREE.BoxGeometry(12, 3.4, 0.1).translate(320, 1.7, -789.95), 0x1d2731);
    const c = document.createElement('canvas'), g = c.getContext('2d'), plane = new Path2D('M12 2c.9 0 1.5 1 1.5 2.5V9l8 5v2l-8-2.5V19l2.5 2v1.5L12 21.6l-4 .9V21l2.5-2v-5.5l-8 2.5v-2l8-5V4.5C10.5 3 11.1 2 12 2z');
    c.width = 1024; c.height = 192;
    g.fillStyle = '#14202c'; g.fillRect(0, 0, 1024, 192);
    g.save(); g.translate(40, 24); g.scale(6, 6); g.fillStyle = '#ffc94a'; g.fill(plane); g.restore();
    g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = 'bold 88px system-ui, sans-serif'; g.fillText('Departures', 230, 74);
    g.fillStyle = '#ffc94a'; g.font = '600 46px system-ui, sans-serif'; g.fillText('Berlepas', 232, 150);
    const tex = Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace }), sign = new THREE.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0 });
    nightLit.push([sign, 0.8]);
    scene.add(new THREE.Mesh(new THREE.PlaneGeometry(16, 3), sign).translateX(320).translateY(6.4).translateZ(-789.9));
    lampPost(306, -0.1, -789, DESK.x, DESK.z, 1, 1, true);
    POOLS.push([new THREE.Matrix4().makeScale(16, 1, 12).setPosition(DESK.x, 0.05, DESK.z), 1, true]);
  }
  const masts = [-1035, -975, -915, -855, -795]; // floodlight masts down the apron's runway side, lighting it out to the terminal
  floodlit(new THREE.Object3D(), masts.map(z => [186, z, 300, z]), masts.map(z => [236, z, 100, 80]), 2, 1.4);
  scene.add(new THREE.Mesh(mergeGeometries(parts), litWalls(windows)));
  const pt = new THREE.InstancedMesh(new THREE.ConeGeometry(2.2, 9, 6).translate(0, 4.5, 0), new THREE.MeshLambertMaterial({ color: 0x2f5a2a }), parkTrees.length);
  parkTrees.forEach(([x, z], k) => { pt.setMatrixAt(k, new THREE.Matrix4().makeTranslation(x, 0, z)); solid(x, z, x, z, 2); });
  scene.add(pt);
  const clearOf = (r, i, x, z) => { let ok = true; eachNear(x, z, 1, (q, j) => { if ((q !== r || Math.abs(j - i) > 8) && Math.hypot(q.P[j].x - x, q.P[j].z - z) < q.half + 1.5) ok = false; }); return ok; }; // (the Johor run's towns: none on another road - a fuel bay's, an apron, a street it nears, its own street round a hairpin)
  for (const r of STREETS) { // on the pavements every 36 m, clear of the junctions, their heads out over the road
    setPiece(r.piece); // (Kuantan's and the Johor towns' streets too: each its own piece's lamps)
    const gap = gapOf(r);
    for (let i = 6; i < r.N; i += 12) if (gap(i) > 14.5) for (const s of r === RB ? [1] : [1, -1]) {
      const p = r.P[i];
      if (r.town && !clearOf(r, i, p.x + r.L[i].x * s * 6.8, p.z + r.L[i].z * s * 6.8)) continue;
      lampPost(p.x + r.L[i].x * s * 6.8, p.y, p.z + r.L[i].z * s * 6.8, p.x, p.z);
      roadPool(r, i, s * 4.3, 16, 16);
    }
  }
}
