// world/tracks.js - the racetrack, the Nordschleife, the drift park, the drag strip and the mall built. Uses: roads, world/build, world/sites, render, world/lamps, three.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scene } from '../render.js';
import { T, TR, ISF, PL, PIT, NR, RIG, NPL, NA, NR_PIT, nearestSample, DP, DS, DRAG, MP } from '../roads/index.js';
import { opens, spot, strip, paint, solid, setPiece } from './build.js';
import { floodlit } from './lamps.js';
import { startLine, site, pitGarages } from './sites.js';
setPiece('core'); // (world/build: the piece each is built in - the Nordschleife, ring)
// the racetrack: asphalt with white edge lines, red and white kerbs through the bends, gravel on their outsides, a
// concrete wall all round 45 m out (open where the track road comes in, and along the pits), the start / finish line
// under its gantry, a grandstand over the main straight and the pit lane and garages across from it. Walls and
// gravel stop wherever they'd reach another part of the track (the infield, inside the tight bends)
{
  const TURN = Array.from({ length: T.N }, (_, i) => { // 1 bending left here, -1 right, 0 straight (or wider than 700 m)
    const a = T.P[(i + 1) % T.N], b = T.P[(i + 2) % T.N], k = ((b.x - a.x) * T.L[i].x + (b.z - a.z) * T.L[i].z) / Math.hypot(b.x - a.x, b.z - a.z);
    return Math.abs(k) > 4.5 / 700 ? Math.sign(k) : 0;
  });
  const open = opens(T, [spot(TR, TR.N, 35)]), pits = i => T.P[i].z > -2360 && T.P[i].x > 2650 && T.P[i].x < 3950;
  const clear = (i, o) => { // no other stretch of the track nearer to this point than its own centre line
    const x = T.P[i].x + T.L[i].x * o, z = T.P[i].z + T.L[i].z * o, r2 = (Math.abs(o) - 1.5) ** 2;
    for (let j = 0; j < T.N; j += 2) if ((T.P[j].x - x) ** 2 + (T.P[j].z - z) ** 2 < r2) return false;
    return true;
  };
  strip(T, -7, 0.01, 7, 0.01, 0x333336);
  for (const s of [1, -1]) {
    paint(T, s * 6.7, 0.3);
    strip(T, s * 7, 0.015, s * 8.4, 0.015, 0xd11f1f, i => TURN[i] && i % 2 === 0); // kerbs
    strip(T, s * 7, 0.015, s * 8.4, 0.015, 0xf2f2f2, i => TURN[i] && i % 2 === 1);
    strip(T, s * 8.4, 0.006, s * 40, 0.006, 0xc9b58c, i => TURN[i] === -s && clear(i, s * 40));
    strip(T, s * 45, 0, s * 45, 1.1, 0xd6d6d0, i => !open(i, s) && !(s > 0 && pits(i)) && clear(i, s * 45));
  }
  const sf = T.P[ISF]; // the main straight runs east along z -2350; its left (the pits) is to -z
  startLine(site(sf.x, 0, sf.z, 0), 14);
  const tBox = (w, h, d, color, x, y, z, Mat = THREE.MeshLambertMaterial) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new Mat({ color }));
    b.position.set(sf.x + x, y, sf.z + z);
    scene.add(b);
  };
  for (let t = 0; t < 4; t++) tBox(180, 1.5 + t * 2, 6, t % 2 ? 0x2b5d9b : 0x3a6fb0, 0, 0.75 + t, 55 + t * 6); // grandstand tiers
  tBox(184, 0.4, 30, 0xe4e4e0, 0, 12, 64);                                          // its roof
  for (const x of [-88, 0, 88]) tBox(0.6, 12, 0.6, 0xbfc2c6, x, 6, 78);
  // the pit lane, its white edges, and the pit wall between it and the track along its straight
  strip(PL, -6, 0.012, 6, 0.012, 0x38383a);
  for (const s of [1, -1]) paint(PL, s * 5.7, 0.2);
  strip(PL, -14, 0, -14, 1.1, 0xd6d6d0, i => PL.P[i].x > 2935 && PL.P[i].x < 3665);
  pitGarages(site(PIT.x, 0, PIT.z, 0)); // the team's at the start line
}
// the Nordschleife: asphalt, white edge lines, red and white kerbs through the corners, grass verges, skirts down into
// the ditch, Armco either side - on the left, along the pits, concrete out to the pit lane instead, and a wall between
// them. The pit lane: asphalt, white edges (open where the Ring road comes in), concrete in front of the garages; the
// start / finish line across the track from the team's garage
setPiece('ring');
{
  const TURN = Array.from({ length: NR.N }, (_, i) => { // 1 bending left here, -1 right, 0 straight (or wider than 300 m)
    const a = NR.P[i + 1], b = NR.P[(i + 2) % NR.N], k = ((b.x - a.x) * NR.L[i].x + (b.z - a.z) * NR.L[i].z) / Math.hypot(b.x - a.x, b.z - a.z);
    return Math.abs(k) > 4.5 / 300 ? Math.sign(k) : 0;
  });
  const pits = (i, m) => Math.abs(i - RIG) <= m; // within m samples of the line: the pit lane leaves and joins 130 out
  strip(NR, -4.75, 0.01, 4.75, 0.01, 0x333336);
  for (const s of [1, -1]) {
    paint(NR, s * 4.5, 0.25);
    strip(NR, s * 4.75, 0.015, s * 6, 0.015, 0xd11f1f, i => TURN[i] && i % 2 === 0); // kerbs
    strip(NR, s * 4.75, 0.015, s * 6, 0.015, 0xf2f2f2, i => TURN[i] && i % 2 === 1);
    strip(NR, s * 4.75, 0.006, s * 8.5, 0.006, 0x557a45, i => s < 0 || !pits(i, 100));
    strip(NR, s * 8.5, -2.5, s * 8.5, 0.006, 0x4a6a3c, i => s < 0 || !pits(i, 130));
    strip(NR, s * 8, 0, s * 8, 0.75, 0x9aa0a6, i => s < 0 || !pits(i, 130));
  }
  strip(NR, 4.75, 0.006, 20, 0.006, 0xa9a69e, i => pits(i, 100));
  strip(NR, 13, 0, 13, 1.1, 0xd6d6d0, i => pits(i, 80)); // the pit wall
  const road = opens(NPL, [spot(NA, NA.N - 4, 14)]);
  strip(NPL, -6, 0.012, 6, 0.012, 0x38383a);
  for (const s of [1, -1]) paint(NPL, s * 5.7, 0.2, i => !road(i, s));
  strip(NPL, 6, 0.008, 13.5, 0.008, 0xa9a69e, i => pits(nearestSample(NR, NPL.P[i].x, NPL.P[i].z), 85));
  startLine(site(NR.P[RIG].x, NR.P[RIG].y, NR.P[RIG].z, NR_PIT.rot), 9.5);
  pitGarages(site(NR_PIT.x, NR_PIT.y, NR_PIT.z, NR_PIT.rot));
}
setPiece('core');
// the drift park: asphalt, a painted figure of eight, concrete walls round three sides (open to the street), floodlit
{
  strip(DP, -60, 0.011, 60, 0.011, 0x38383a);
  for (const s of [1, -1]) strip(DP, s * 60, 0, s * 60, 0.8, 0xd6d6d0);
  const end = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.8, 120), new THREE.MeshLambertMaterial({ color: 0xd6d6d0 }));
  end.position.set(600, 0.4, 600);
  solid(600, 540, 600, 660, 0.2, -0.1, 0.8);
  const rings = [880, 720].map(x => new THREE.RingGeometry(24.85, 25.15, 96).rotateX(-Math.PI / 2).translate(x, 0.02, 600));
  scene.add(end, new THREE.Mesh(mergeGeometries(rings), new THREE.MeshLambertMaterial({ color: 0xeeeeee })));
  const xs = [650, 760, 870, 960];
  floodlit(new THREE.Object3D(), xs.flatMap(x => [[x, 538, x, 600], [x, 662, x, 600]]), xs.map(x => [x, 600, 110, 120]), 1.5, 1.2);
}
// the drag strip: asphalt, concrete aprons, two lanes, walls down the straight, a gantry at the start and the finish
{
  const straight = i => DS.P[i].x > 1240 && DS.P[i].z > 280 && DS.P[i].z < 1120;
  strip(DS, -6, 0.011, 6, 0.011, 0x333336);
  paint(DS, 0, 0.15, straight);
  for (const s of [1, -1]) {
    strip(DS, s * 6, 0.009, s * 9, 0.009, 0xa9a69e);
    paint(DS, s * 5.8, 0.2);
    strip(DS, s * 9, 0, s * 9, 0.8, 0xd6d6d0, straight);
  }
  for (const z of [DRAG.z0, DRAG.z1]) startLine(site(DRAG.x, 0, z, -Math.PI / 2), 12);
}
// the mall: its car park (bays in double rows, an aisle up the middle), the building, glass along its front, its sign
{
  strip(MP, -90, 0.011, 90, 0.011, 0x404042);
  const lines = [];
  for (const [z0, z1] of [[1320, 1340], [1375, 1395], [1430, 1440]]) for (let x = 912.5; x <= 1087.5; x += 2.5) if (Math.abs(x - 1000) > 8)
    lines.push(new THREE.BoxGeometry(0.12, 0.01, z1 - z0).translate(x, 0.02, (z0 + z1) / 2));
  const glass = new THREE.Mesh(new THREE.BoxGeometry(200, 5, 0.3), new THREE.MeshLambertMaterial({ color: 0x2a3d52 }));
  glass.position.set(1000, 3, 1464.9);
  const mall = new THREE.Mesh(new THREE.BoxGeometry(220, 18, 80), new THREE.MeshLambertMaterial({ color: 0xd9d4ca }));
  mall.position.set(1000, 9, 1505);
  [[890, 1465, 1110, 1465], [1110, 1465, 1110, 1545], [1110, 1545, 890, 1545], [890, 1545, 890, 1465]].forEach(([ax, az, bx, bz]) => solid(ax, az, bx, bz));
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = 512; c.height = 128;
  g.fillStyle = '#7a1f3d'; g.fillRect(0, 0, 512, 128);
  g.fillStyle = '#fff'; g.font = 'bold 84px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('NORTH MALL', 256, 70);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(32, 8), new THREE.MeshBasicMaterial({ map: Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace }) }));
  sign.position.set(1000, 12.5, 1464.7);
  sign.rotation.y = Math.PI; // faces the car park
  scene.add(new THREE.Mesh(mergeGeometries(lines), new THREE.MeshLambertMaterial({ color: 0xeeeeee })), glass, mall, sign);
  floodlit(new THREE.Object3D(), [[922, 1360, 1000, 1360], [1078, 1360, 1000, 1360], [922, 1420, 1000, 1420], [1078, 1420, 1000, 1420]],
    [[1000, 1335, 180, 70], [1000, 1405, 180, 80]], 1.4, 1.2);
}
