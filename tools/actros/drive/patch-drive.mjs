// node patch-drive.mjs <drive.html in> <out> - the Actros rig in drive.html: its CARS entry, the semi-trailer on its own
// fifth wheel (buildTrailer / rigStep / rigPose), its cab's in-car view, a stock car's menus, the depot start, the rig left
// out of the basement, its swept path through the Ring road's U-turn and the depot loop (self-checks). Every anchor must
// match exactly once (it throws otherwise), so it applies to the drive.html it was written against and nothing else
import fs from 'node:fs';
const [src, out] = process.argv.slice(2);
let s = fs.readFileSync(src, 'utf8');
const swap = (a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`anchor x${n}: ${a.slice(0, 90)}`); s = s.replace(a, () => b); };

// ---- the car ----
swap(`};
CARS.e530 = { ...CARS.m550,`, `  // simonthedigger's MP1 Actros 4x2 tractor and its tandem-axle Shell tank semi-trailer: one model, split in prep into the
  // tractor and its \`trailer\` (which rides the fifth wheel on its own: trailer, below), the parts named by role, the lamps
  // keyed (the head lamps' glass dark until lit, the red tail bars), and a cab inside built for it (the model has none:
  // tools/actros/drive/cab.mjs - dash, binnacle, seats, lining, the wheel that turns), left-hand drive. Every part as
  // delivered (stock: no tuning, dyno or handling in the menus). length: the tractor's; width its body's (no mirrors) -
  // its door windows clear from the cab too; track, tyreR its own
  actros: {
    name: 'Mercedes-Benz Actros 1848 LS', page: 'mercedes-actros-1848', model: '/models/mercedes-actros-1848.glb?v=3', length: 5.542, wheelbase: 3.57, redline: 2100,
    credit: ['Fuel Truck', 'https://sketchfab.com/3d-models/fuel-truck-443da3cd0f4547c980e52168bfbe7b76', 'by', 'simonthedigger', 'https://sketchfab.com/abdullahjavedyo90'],
    grip: 0.75, stiff: 0.5, // truck tyres; a tall cab on its own springs that leans
    chassis: { m: 14300, front: 0.55, rear: 1, h: 1.25 }, // the rig empty, the tractor's CG
    width: 2.5, track: 2.0, tyreR: 0.538,
    wheels: /\\|wheel_tyre_\\d\\|/, tyre: /\\|wheel_tyre_\\d\\|/, // (the rear duals: one pivot a side)
    tail: { re: /\\|tail_lights_\\d\\|/, idle: 0.25, brake: 6 }, // the bar at the tractor frame's end (the trailer's: trailer.tail)
    lamps: { head: /\\|head_lights_\\d\\|/, tail: /\\|tail_lights_\\d\\|/ },
    exhaust: [-1.15, 0.45, -0.6], // its tailpipe out to the right under the frame, ahead of the rear wheels (car space)
    glass: /\\|glass_1\\|/, glassPlain: true,
    // the built wheel (500 mm, its column 55° down: near, tilt; r: its disc, bigger than a car's), the eye 2.40 m up at the back
    // wall's seat; look / size: the live cluster on the binnacle's face (0.52 x 0.235, square to the eye), as wide
    steering: { re: /\\|cabin_steering_\\w+\\|/, near: [0.55, 1.88, 2.08], tilt: 55, r: 0.3, depth: 0.1, eye: [0, 0.52, -0.48], look: 0.327, inset: 0.01, size: 0.59 },
    stock: true,
    // the semi-trailer: its node in the model; hitch: the kingpin on the fifth wheel's plate (car space: 0.77 m ahead of the
    // rear axle); axle: its tandem's middle that far behind the pin; span: its front and tail (m along it from the pin);
    // nose: the tractor's front (m ahead of its mid-wheelbase); its wheels and tail lamps; jackknife: the furthest the two
    // fold (degrees: ISO 1726 has a semi clear at least 90°; this model's tank meets the cab's back only past ~135°: assumed, tools/actros/drive/README.md);
    // cam: the chase camera's distance (x Settings') and the height it looks at (m), for a 15 m rig
    trailer: { node: 'trailer', hitch: [0, 0.917, -1.017], axle: 6.943, span: [1.455, -10.705], nose: 3.076, wheels: /^trailer_wheel_/, tail: /^trailer_tail_/, jackknife: 100, cam: [2.2, 2.2] },
  },
};
CARS.e530 = { ...CARS.m550,`);
swap(`CARS.e530 = { ...CARS.m550, name: 'BMW 530e xDrive', grip: 2.2, page: 'bmw-530e', redline: 6500, paintColor: 0x1a3363 }; // the M550d's body, in blue like the garage photo`,
  `CARS.e530 = { ...CARS.m550, name: 'BMW 530e xDrive', grip: 2.2, page: 'bmw-530e', redline: 6500, paintColor: 0x1a3363 }; // the M550d's body, in blue like the garage photo
// the cars the basement parks, each in its own bay (a rig doesn't fit down there: it starts at the fuel depot)
const PARKED = Object.values(CARS).filter(C => !C.trailer);`);
swap(`const UG = { x0: HOME.x - 2.6, x1: HOME.x + 2.6, x2: HOME.x + 17.6, z0: HOME.z - 34.1, z1: HOME.z + 1.9, h: 3.2, levels: Math.ceil(Object.keys(CARS).length / 6) + 1 };`,
  `const UG = { x0: HOME.x - 2.6, x1: HOME.x + 2.6, x2: HOME.x + 17.6, z0: HOME.z - 34.1, z1: HOME.z + 1.9, h: 3.2, levels: Math.ceil(PARKED.length / 6) + 1 };`);
swap(`const CAR_AT = [-1, 0, 1].map(k => k * (CAR.length / 2 - CAR_R));`, `const CAR_AT = [-1, 0, 1].map(k => k * (CAR.length / 2 - CAR_R) + (CAR.trailer ? CAR.trailer.nose - CAR.length / 2 : 0)); // (a rig's tractor: its box sits 0.3 m ahead of its mid-wheelbase)`);
swap(`const CELL = 40, CAR_R = 0.95, solids = new Map();`, `const CELL = 40, CAR_R = (CAR.width ?? 1.9) / 2, solids = new Map(); // (CAR_R: half the car's width)`);

// ---- self-checks: the basement's are the parked cars'; the U-turn's every car's, a rig's with its trailer ----
swap(`for (const C of Object.values(CARS)) {
  const R = C.wheelbase / Math.tan(MAX_STEER), oh = (C.length - C.wheelbase) / 2, a0 = NU_TURN.nose - 0.5, off = [];`,
`for (const C of Object.values(CARS).filter(C => !C.trailer)) { // (a rig's swept path: rigSwept, below the trailer)
  const R = C.wheelbase / Math.tan(MAX_STEER), oh = (C.length - C.wheelbase) / 2, a0 = NU_TURN.nose - 0.5, off = [];`);
swap(`  const cars = Object.values(CARS);
  console.assert(UG.levels === Math.ceil(cars.length / 6) + 1`, `  const cars = PARKED;
  console.assert(UG.levels === Math.ceil(cars.length / 6) + 1`);
swap(`    if (cars[n] && cars[n] !== CAR) return;`, `    if (cars[n] && cars[n] !== CAR || CAR.trailer) return; // (a rig never parks down there)`);
// each car's own width (CAR_R is this car's)
swap(`    console.assert(2 * R + 2 * CAR_R + 1 < UG.x2 - 5.8 - UG.x1, 'the aisle should take a U-turn', C.page, 2 * R + 2 * CAR_R);
    console.assert(Math.hypot(R + CAR_R, (C.length + C.wheelbase) / 2) + 2 < UG.z1 - 0.125 - (UG.z0 + 27), 'the cross aisle should take the nose round a U-turn', C.page);`,
`    const w = (C.width ?? 1.9) / 2;
    console.assert(2 * R + 2 * w + 1 < UG.x2 - 5.8 - UG.x1, 'the aisle should take a U-turn', C.page, 2 * R + 2 * w);
    console.assert(Math.hypot(R + w, (C.length + C.wheelbase) / 2) + 2 < UG.z1 - 0.125 - (UG.z0 + 27), 'the cross aisle should take the nose round a U-turn', C.page);`);
swap(`  for (let f = 0; f <= Math.PI; f += 0.05) for (const [u, v] of [[-oh, -CAR_R], [-oh, CAR_R], [C.wheelbase + oh, -CAR_R], [C.wheelbase + oh, CAR_R]]) {`,
  `  for (let f = 0; f <= Math.PI; f += 0.05) for (const [u, v] of [[-oh, -1], [-oh, 1], [C.wheelbase + oh, -1], [C.wheelbase + oh, 1]].map(([u, v]) => [u, v * (C.width ?? 1.9) / 2])) {`);

// ---- the model: the rig's trailer off it first ----
swap(`  return parts;
}
new GLTFLoader().loadAsync(CAR.model).then(({ scene: gltf }) => {
  const parts = modelParts(CAR, gltf, bodyMat), v = new THREE.Vector3(), c = new THREE.Vector3();`, `  return Object.assign(parts, { norm }); // (norm: a rig's trailer goes into car space the same way)
}
new GLTFLoader().loadAsync(CAR.model).then(({ scene: gltf }) => {
  const trailerSrc = CAR.trailer && gltf.getObjectByName(CAR.trailer.node); // a rig: its trailer goes on its own hitch (buildTrailer)
  trailerSrc?.removeFromParent();
  const parts = modelParts(CAR, gltf, bodyMat), v = new THREE.Vector3(), c = new THREE.Vector3();`);
swap(`  dashAnchor.scale.setScalar((CAR.steering.size ?? 0.36) * at.distanceTo(EYE) / 1100); // about as wide, to the eye, as the model's own cluster
  EXHAUST.set(CAR.exhaustX, 0.3, -CAR.length / 2 - midZ + 0.05);`, `  dashAnchor.scale.setScalar((CAR.steering.size ?? 0.36) * at.distanceTo(EYE) / 1100); // about as wide, to the eye, as the model's own cluster
  if (CAR.exhaust) EXHAUST.set(...CAR.exhaust); // (where it says: under a truck's frame)
  else EXHAUST.set(CAR.exhaustX, 0.3, -CAR.length / 2 - midZ + 0.05);`);
swap(`  car.add(root);
  texQuality(car);
  usingModel = true;`, `  car.add(root);
  texQuality(car);
  if (trailerSrc) buildTrailer(trailerSrc, parts.norm, midZ);
  usingModel = true;`);

// ---- the trailer ----
swap(`// the basement's parked cars: every drivable car but this one,`, `// The semi-trailer (CAR.trailer): a body of its own on the tractor's fifth wheel. Its parts (the model's trailer node),
// baked into car space as the tractor's were, hang from its kingpin - the trailer's origin - with its tandem's middle L m
// behind. It follows as a real one does: its tyres roll only along it, so the pin drags its axles round after it (each
// frame they move to L behind the pin, on the line to where they were - a tractrix) and it cuts inside the tractor's
// path; reversing pushes it off the other way, as a real one folds unless it's steered back. It folds no further than
// \`jackknife\` degrees off the tractor: there it's dragged round (forwards) or the rig stops (reversing into it). On the
// road it rests on the pin and on its tyres (pitched to put them on the road under them, rolled with it); its wheels spin
// by how far its axles roll, its tail lamps glow and its signals flash with the tractor's; circles along it stop the rig
// where driving on would push it further into a wall
const trailer = new THREE.Group(), trailerSpin = [], HITCH = new THREE.Vector3(), K = new THREE.Vector3();
let rig = null; // { ax, az: the axles' middle (world), yaw, spin, L, hK: the pin over the tyres' foot, at: the circles' z, front, rear, pen }
function buildTrailer(src, norm, midZ) {
  const T = CAR.trailer, pin = new THREE.Vector3(T.hitch[0], T.hitch[1], T.hitch[2] + midZ), parts = [], b = new THREE.Box3(), wb = new THREE.Box3(), axles = new Map(); // (pin: in the model's frame, before its root shift)
  HITCH.set(...T.hitch);
  src.updateMatrixWorld(true);
  src.traverse(o => o.isMesh && parts.push({ id: \`\${o.material.name}|\${o.name}|\${o.parent.name}\`, mat: o.material, geo: o.geometry.clone().applyMatrix4(o.matrixWorld).applyMatrix4(norm).translate(-pin.x, -pin.y, -pin.z) }));
  for (const p of parts) {
    p.geo.computeBoundingBox();
    b.union(p.geo.boundingBox);
    if (!T.wheels.test(p.id.split('|')[1])) continue;
    wb.union(p.geo.boundingBox);
    const z = (p.geo.boundingBox.min.z + p.geo.boundingBox.max.z) / 2, k = Math.round(z * 4); // (one pivot an axle, both sides)
    axles.set(k, [...(axles.get(k) || []), p]);
  }
  for (const list of axles.values()) {
    const hub = new THREE.Box3();
    for (const p of list) hub.union(p.geo.boundingBox);
    const pivot = new THREE.Group();
    pivot.position.copy(hub.getCenter(new THREE.Vector3())).setX(0);
    for (const p of list) { const m = new THREE.Mesh(p.geo, p.mat); m.position.copy(pivot.position).negate(); pivot.add(m); }
    trailer.add(pivot);
    trailerSpin.push(pivot);
  }
  const tail = [];
  for (const p of parts) if (!T.wheels.test(p.id.split('|')[1])) {
    if (!T.tail.test(p.id.split('|')[1])) { trailer.add(new THREE.Mesh(p.geo, p.mat)); continue; }
    const glow = p.mat.clone(); // (dim, with the lights, braking: as the tractor's)
    modelTail.push([glow, glow.emissiveIntensity]);
    trailer.add(new THREE.Mesh(p.geo, glow));
    tail.push(p);
  }
  for (const s of [1, -1]) { // its signal and brake glow over each corner's tail lamp
    const lamp = new THREE.Box3();
    for (const p of tail) for (let i = 0, pos = p.geo.attributes.position, v = new THREE.Vector3(); i < pos.count; i++) if (Math.sign(v.fromBufferAttribute(pos, i).x) === s && Math.abs(v.x) > 0.3) lamp.expandByPoint(v);
    if (lamp.isEmpty()) continue;
    const at = lamp.getCenter(new THREE.Vector3()), size = lamp.getSize(new THREE.Vector3());
    const sig = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.01), new THREE.MeshBasicMaterial({ color: AMBER_ON }));
    sig.position.copy(at).setX(at.x + s * size.x * 0.35).setZ(lamp.min.z - 0.01);
    sig.visible = false;
    trailer.add(sig);
    modelLamps[s].push(sig);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(size.x * 1.6, size.y * 3.2), new THREE.MeshBasicMaterial({ map: blob('rgba(255,40,30,1)', 0.35), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: 0 }));
    glow.position.copy(at).setZ(lamp.min.z - 0.02);
    trailer.add(glow);
    modelTailGlow.push(glow.material);
  }
  const under = new THREE.Mesh(new THREE.PlaneGeometry(b.max.x - b.min.x + 0.3, b.max.z - b.min.z).rotateX(-Math.PI / 2), shadow.material); // (its shadow)
  under.position.set(0, wb.min.y + 0.025, (b.min.z + b.max.z) / 2);
  trailer.add(under);
  shadow.scale.set((CAR.width + 0.3) / 2.3, 1, (CAR.length + 0.5) / 5);
  const L = -[...trailerSpin].reduce((sum, p) => sum + p.position.z, 0) / trailerSpin.length, R = CAR_R * 0.95, at = [];
  for (let z = b.max.z - R; z > b.min.z + R - 0.01; z -= Math.min(2 * R, (b.max.z - b.min.z - 2 * R) / Math.ceil((b.max.z - b.min.z - 2 * R) / (1.8 * R)))) at.push(z);
  console.assert(Math.abs(L - T.axle) < 0.03 && Math.abs(b.max.z - T.span[0]) < 0.03 && Math.abs(b.min.z - T.span[1]) < 0.03 && Math.abs(CAR.length / 2 - midZ - T.nose) < 0.03, 'the trailer should be where CARS has it (the swept-path self-checks)', L, b.max.z, b.min.z, CAR.length / 2 - midZ);
  rig = { L, hK: -wb.min.y, at, front: T.nose, rear: b.min.z, yaw: 0, ax: 0, az: 0, spin: 0, pen: 0 };
  rigReset();
  texQuality(trailer);
  scene.add(trailer);
}
// the kingpin's place on the ground (x, z) for the tractor at s; the trailer straight behind it
const pinAt = s => [s.x + Math.cos(s.heading) * HITCH.x + Math.sin(s.heading) * HITCH.z, s.z - Math.sin(s.heading) * HITCH.x + Math.cos(s.heading) * HITCH.z];
function rigReset() {
  if (!rig) return;
  const [kx, kz] = pinAt(state);
  Object.assign(rig, { yaw: state.heading, ax: kx - Math.sin(state.heading) * rig.L, az: kz - Math.cos(state.heading) * rig.L, pen: 0 });
}
// the deepest the trailer's circles reach into a wall (static solids: the traffic sees it, below), lying at yaw from the pin
function trailerPen(kx, kz, yaw, y) {
  let pen = 0;
  for (const c of rig.at) {
    const px = kx + Math.sin(yaw) * c, pz = kz + Math.cos(yaw) * c, s = solids.get(Math.floor(px / CELL) + ',' + Math.floor(pz / CELL)) || [];
    for (let k = 0; k < s.length; k += 7) {
      if (s[k + 5] > y + 3 || s[k + 6] < y + 0.55) continue; // (a kerb its tyres climb, its frame 0.6 m up clears; up to the tank's top)
      const ax = s[k], az = s[k + 1], dx = s[k + 2] - ax, dz = s[k + 3] - az, l2 = dx * dx + dz * dz, t = l2 ? Math.min(1, Math.max(0, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
      pen = Math.max(pen, CAR_R + s[k + 4] - Math.hypot(px - ax - dx * t, pz - az - dz * t));
    }
  }
  return pen;
}
// a frame's move of the trailer after the tractor's (was: the tractor before it): its axles dragged after the pin, the
// fold held to the jackknife limit; pushed further into a wall (or reversed into the fold), the rig stays where it was
function rigStep(was) {
  const [kx, kz] = pinAt(state), lim = CAR.trailer.jackknife * Math.PI / 180;
  let yaw = Math.atan2(kx - rig.ax, kz - rig.az);
  const fold = Math.atan2(Math.sin(state.heading - yaw), Math.cos(state.heading - yaw));
  let stop = Math.abs(fold) > lim && state.speed < 0; // reversing into the fold: it can go no further
  if (Math.abs(fold) > lim) yaw = state.heading - Math.sign(fold) * lim;
  const pen = trailerPen(kx, kz, yaw, state.y || 0);
  stop ||= pen > rig.pen + 0.01;
  if (stop) {
    state.hit = Math.max(state.hit || 0, Math.abs(state.speed));
    Object.assign(state, was, { speed: 0 });
    return;
  }
  const ax = kx - Math.sin(yaw) * rig.L, az = kz - Math.cos(yaw) * rig.L;
  rig.spin += ((ax - rig.ax) * Math.sin(yaw) + (az - rig.az) * Math.cos(yaw)) / (CAR.tyreR ?? WHEEL_R);
  Object.assign(rig, { ax, az, yaw, pen });
}
// and its pose: on the fifth wheel (the tractor's frame, on the ground), its tyres on the road under them
function rigPose() {
  car.updateMatrixWorld();
  K.copy(HITCH).applyMatrix4(car.matrixWorld);
  const L = rig.L, h = surfaceAt(rig.ax, rig.az, K.y - rig.hK), c = Math.cos(rig.yaw), s = Math.sin(rig.yaw);
  const hl = surfaceAt(rig.ax + c, rig.az - s, h), hr = surfaceAt(rig.ax - c, rig.az + s, h);
  const pitch = Math.asin(THREE.MathUtils.clamp((K.y - h) / Math.hypot(rig.hK, L), -1, 1)) - Math.atan2(rig.hK, L); // + nose up: the tyres' foot L behind and hK under the pin, on the road
  trailer.position.copy(K);
  trailer.rotation.set(-pitch, rig.yaw, Math.atan2(hl - hr, 2), 'YXZ');
  for (const p of trailerSpin) p.rotation.x = rig.spin;
}
// the rig, end to end: its middle, heading and half its length (the tractor's nose to the trailer's tail) - what the
// traffic keeps clear of
function rigSpan() {
  const [kx, kz] = pinAt(state), fx = state.x + Math.sin(state.heading) * rig.front, fz = state.z + Math.cos(state.heading) * rig.front;
  const bx = kx + Math.sin(rig.yaw) * rig.rear, bz = kz + Math.cos(rig.yaw) * rig.rear;
  return { x: (fx + bx) / 2, z: (fz + bz) / 2, heading: Math.atan2(fx - bx, fz - bz), half: Math.hypot(fx - bx, fz - bz) / 2 };
}
// the basement's parked cars: every drivable car but this one,`);
swap(`const ugCars = Object.values(CARS).map((C, n) => ({ C, b: UG_BAYS[n], g: null })).filter(p => p.C !== CAR);`,
  `const ugCars = PARKED.map((C, n) => ({ C, b: UG_BAYS[n], g: null })).filter(p => p.C !== CAR);`);

// ---- a rig's chase camera, framed from further back ----
swap(`let PITCH = pitchOf(), CAM_DIST = camSet.dist;`, `const RIG_CAM = CAR.trailer?.cam ?? [1, 1]; // (a rig: further back, looking at its cab)
let PITCH = pitchOf(), CAM_DIST = camSet.dist * RIG_CAM[0];`);
swap(`  PITCH = pitchOf(); CAM_DIST = camSet.dist;`, `  PITCH = pitchOf(); CAM_DIST = camSet.dist * RIG_CAM[0];`);
swap(`    camera.position.set(cx, Math.min(Math.max(car.position.y + 1 + Math.sin(camPitch)`, `    camera.position.set(cx, Math.min(Math.max(car.position.y + RIG_CAM[1] + Math.sin(camPitch)`);
swap(`      const from = new THREE.Vector3(state.x, car.position.y + 1, state.z), to = camera.position.clone().sub(from), d = to.length();`,
  `      const from = new THREE.Vector3(state.x, car.position.y + RIG_CAM[1], state.z), to = camera.position.clone().sub(from), d = to.length();`);
swap(`    camera.lookAt(state.x, car.position.y + 1, state.z);`, `    camera.lookAt(state.x, car.position.y + RIG_CAM[1], state.z);`);

// ---- menus: a stock car has no tuning, dyno or handling; its car menu's tab after the mechanic: the first it has ----
swap(`const swapCar = (page, at) => { // the car page saves on its way out`, `if (CAR.stock) document.querySelectorAll('.menu [data-tab="tune"], .menu [data-tab="dyno"], .menu [data-tab="handling"]').forEach(b => b.remove()); // (the truck: every part as delivered)
const swapCar = (page, at) => { // the car page saves on its way out`);
swap(`?.parentNode.querySelector('.cs-tab[data-tab="dyno"]')?.click(); // drove off on the servicing tab`, `?.parentNode.querySelector('.cs-tab:not([hidden]):not([data-tab="service"])')?.click(); // drove off on the servicing tab (to its first: the dyno, or a stock car's diagnostics)`);

// ---- where it starts: a rig at the fuel depot's loading gantry, wherever it was picked ----
swap(`const startUg = query.get('at') === 'basement' ? UG_BAYS[Object.values(CARS).indexOf(CAR)] : undefined;`, `const startUg = query.get('at') === 'basement' ? UG_BAYS[PARKED.indexOf(CAR)] : undefined;`);
swap(`if (startUg) Object.assign(state, ugSpot(startUg, CAR.length));`, `if (startUg) Object.assign(state, ugSpot(startUg, CAR.length));
if (CAR.trailer) { const b = TANKER_DEPOT.bays[0]; Object.assign(state, { x: b.x - 40 * Math.sin(b.heading), y: b.y, z: b.z - 40 * Math.cos(b.heading), heading: b.heading }); } // a rig: at the fuel depot, in its left bay's lane 40 m short of the loading gantry, facing it (its trailer on the straight, the chase camera clear of the canopy)`);
swap(`  camYaw = state.heading + orbitYaw; // the chase camera straight in behind it`, `  camYaw = state.heading + orbitYaw; // the chase camera straight in behind it
  rigReset(); // (its trailer straight behind)`);

// ---- the loop: the trailer after the tractor; the ground under the tractor's own axles and track; wheels by tyre size ----
swap(`  if (handbrake) state.speed = Math.sign(state.speed) * Math.max(0, Math.abs(state.speed) - hbDecel * dt);
  move(state, steerIn, dt);`, `  if (handbrake) state.speed = Math.sign(state.speed) * Math.max(0, Math.abs(state.speed) - hbDecel * dt);
  const was = rig && { x: state.x, z: state.z, heading: state.heading, steer: state.steer, v: state.v, r: state.r };
  move(state, steerIn, dt);
  if (rig) rigStep(was);`);
swap(`  const hF = surfaceAt(state.x + sh * 1.38, state.z + ch * 1.38, state.y), hB = surfaceAt(state.x - sh * 1.38, state.z - ch * 1.38, state.y);
  const hL = surfaceAt(state.x + ch * 0.8, state.z - sh * 0.8, state.y), hR = surfaceAt(state.x - ch * 0.8, state.z + sh * 0.8, state.y);
  const settle = 1 - Math.exp(-dt * 10);
  tilt.pitch += (Math.atan2(hF - hB, 2.76) - tilt.pitch) * settle;
  tilt.roll += (Math.atan2(hL - hR, 1.6) - tilt.roll) * settle;`, `  const hF = surfaceAt(state.x + sh * AXLE, state.z + ch * AXLE, state.y), hB = surfaceAt(state.x - sh * AXLE, state.z - ch * AXLE, state.y);
  const hL = surfaceAt(state.x + ch * TRACK2, state.z - sh * TRACK2, state.y), hR = surfaceAt(state.x - ch * TRACK2, state.z + sh * TRACK2, state.y);
  const settle = 1 - Math.exp(-dt * 10);
  tilt.pitch += (Math.atan2(hF - hB, 2 * AXLE) - tilt.pitch) * settle;
  tilt.roll += (Math.atan2(hL - hR, 2 * TRACK2) - tilt.roll) * settle;`);
swap(`  car.rotation.set(-tilt.pitch, state.heading, tilt.roll, 'YXZ');`, `  car.rotation.set(-tilt.pitch, state.heading, tilt.roll, 'YXZ');
  if (rig) rigPose();`);
swap(`const tilt = { pitch: 0, roll: 0 };`, `const tilt = { pitch: 0, roll: 0 };
const AXLE = CAR.track ? WHEELBASE / 2 : 1.38, TRACK2 = (CAR.track ?? 1.6) / 2; // where the ground's read: under the axles and the wheels (a car's ~2.76 x 1.6, a truck's own)`);
swap(`  wheelSpin += roll * dt / WHEEL_R;`, `  wheelSpin += roll * dt / (CAR.tyreR ?? WHEEL_R);`);
swap(`BODY_PIVOT = new THREE.Vector3(0, 0.35, 0)`, `BODY_PIVOT = new THREE.Vector3(0, CAR.tyreR ?? 0.35, 0)`);

// ---- the traffic keeps clear of the whole rig ----
swap(`  eachNear(state.x, state.z, 1, (r, i) => {
    if (i >= r.N || !trafficOf.has(r) || Math.abs(r.P[i].y - (state.y || 0)) > 2) return;
    const dd = (state.x - r.P[i].x) ** 2 + (state.z - r.P[i].z) ** 2, y = youOn.get(r);
    if (!y || dd < y.dd) youOn.set(r, { i, dd });
  });
  for (const [r, y] of youOn) {
    const p = r.P[y.i], t = dirOf(r, y.i, 1), dx = state.x - p.x, dz = state.z - p.z, c = Math.sin(state.heading) * t[0] + Math.cos(state.heading) * t[1], sn = Math.sqrt(Math.max(0, 1 - c * c));
    Object.assign(y, { s: y.i + (dx * t[0] + dz * t[1]) / 3, o: dx * r.L[y.i].x + dz * r.L[y.i].z, c, wide: sn * CAR.length / 2 + Math.abs(c) * 0.95, long: Math.abs(c) * CAR.length / 2 + sn * 0.95 });`,
`  const you = rig ? rigSpan() : { x: state.x, z: state.z, heading: state.heading, half: CAR.length / 2 }; // (a rig: tractor and trailer)
  eachNear(you.x, you.z, 1, (r, i) => {
    if (i >= r.N || !trafficOf.has(r) || Math.abs(r.P[i].y - (state.y || 0)) > 2) return;
    const dd = (you.x - r.P[i].x) ** 2 + (you.z - r.P[i].z) ** 2, y = youOn.get(r);
    if (!y || dd < y.dd) youOn.set(r, { i, dd });
  });
  for (const [r, y] of youOn) {
    const p = r.P[y.i], t = dirOf(r, y.i, 1), dx = you.x - p.x, dz = you.z - p.z, c = Math.sin(you.heading) * t[0] + Math.cos(you.heading) * t[1], sn = Math.sqrt(Math.max(0, 1 - c * c));
    Object.assign(y, { s: y.i + (dx * t[0] + dz * t[1]) / 3, o: dx * r.L[y.i].x + dz * r.L[y.i].z, c, wide: sn * you.half + Math.abs(c) * CAR_R, long: Math.abs(c) * you.half + sn * CAR_R });`);

// ---- a rig's swept path: the Ring road's U-turn and the depot loop (self-checks, for every rig in CARS) ----
swap(`  console.assert(tight > 12.5 + 1 && 12.5 - 5.3 + 2 < 2 * TD.half, 'a tanker should fit the depot loop', tight);
}`, `  console.assert(tight > 12.5 + 1 && 12.5 - 5.3 + 2 < 2 * TD.half, 'a tanker should fit the depot loop', tight);
}
// and a rig's (a tractor and its semi-trailer), its trailer dragged after the kingpin as rigStep drags it, the tractor's
// middle along a line: every outline point of both on the paving, no wall in the way (the trailer's over 0.55 m: its
// tyres climb a kerb, its frame clears it - the median's 0.35 m nose) and the fold within its jackknife - round the
// U-turn on the U-turn road's own line (out into its bulb, round its 6 m radius, back into the southbound lane), and
// through the depot loop in its left bay's lane, on from the valley road's eastbound lane and back onto it
const rigSwept = (C, line) => { // line: [x, y, z] points for the tractor's middle, in order
  const T = C.trailer, W = C.width / 2, wb = C.wheelbase, at = (px, pz, u, s, a) => [px + Math.sin(a) * u + Math.cos(a) * s, pz + Math.cos(a) * u - Math.sin(a) * s];
  const wall = (px, pz, y, low) => { let p = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = 0, s = solids.get((Math.floor(px / CELL) + i) + ',' + (Math.floor(pz / CELL) + j)) || []; k < s.length; k += 7) {
    if (s[k + 5] > y + 3 || s[k + 6] < y + low) continue;
    const ax = s[k], az = s[k + 1], dx = s[k + 2] - ax, dz = s[k + 3] - az, l2 = dx * dx + dz * dz, t = l2 ? Math.min(1, Math.max(0, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
    p = Math.max(p, W + s[k + 4] - Math.hypot(px - ax - dx * t, pz - az - dz * t));
  } return p; };
  let A = null, off = 0, hit = 0, fold = 0;
  for (let n = 0; n < line.length - 1; n++) {
    const [x0, y, z0] = line[n], [x1, , z1] = line[n + 1];
    if (Math.hypot(x1 - x0, z1 - z0) < 0.01) continue;
    const h = Math.atan2(x1 - x0, z1 - z0);
    for (let f = 0; f < 1; f += 0.25) {
      const mx = x0 + (x1 - x0) * f, mz = z0 + (z1 - z0) * f, [kx, kz] = at(mx, mz, T.hitch[2], 0, h), d = A && Math.hypot(kx - A[0], kz - A[1]);
      A = A ? [kx - (kx - A[0]) / d * T.axle, kz - (kz - A[1]) / d * T.axle] : [kx - Math.sin(h) * T.axle, kz - Math.cos(h) * T.axle];
      const yaw = Math.atan2(kx - A[0], kz - A[1]);
      fold = Math.max(fold, Math.abs(Math.atan2(Math.sin(h - yaw), Math.cos(h - yaw))) * 180 / Math.PI);
      for (const s of [-W, W]) {
        for (const u of [T.nose, -wb / 2 - 0.7]) off += !onRoad(...at(mx, mz, u, s, h), y).on; // the tractor's nose and tail
        for (let k = 0; k <= 6; k++) off += !onRoad(...at(kx, kz, T.span[0] + (T.span[1] - T.span[0]) * k / 6, s, yaw), y).on; // the trailer's
      }
      for (const u of [T.nose - W, 0, -wb / 2 - 0.7 + W]) hit = Math.max(hit, wall(...at(mx, mz, u, 0, h), y, 0.3));
      for (let u = T.span[0] - W; u > T.span[1] + W - 0.1; u -= 1.8) hit = Math.max(hit, wall(...at(kx, kz, u, 0, yaw), y, 0.55));
    }
  }
  return { off, wall: +hit.toFixed(3), fold: +fold.toFixed(1) };
};
for (const C of Object.values(CARS).filter(C => C.trailer)) {
  const lane = (from, to, o) => Array.from({ length: Math.abs(to - from) + 1 }, (_, k) => naAt(from + Math.sign(to - from) * k, o));
  const u = rigSwept(C, [...lane(140, 57, 2.25), ...NU.P.map(p => [p.x, p.y, p.z]), ...lane(57, 110, -2.25)]);
  console.assert(!u.off && !u.wall && u.fold <= C.trailer.jackknife, 'a rig should make the U-turn on its line', C.page, JSON.stringify(u));
  const o = i => 3.5 * Math.min(1, i / 10, (TD.N - i) / 10), k1 = (x0, x1) => Array.from({ length: (x1 - x0) / 2 + 1 }, (_, k) => k1At(x0 + 2 * k, 2.25));
  const d = rigSwept(C, [...k1(2200, 2266), ...TD.P.map((p, i) => [p.x + TD.L[i].x * o(i), p.y, p.z + TD.L[i].z * o(i)]), ...k1(2466, 2530)]);
  console.assert(!d.off && !d.wall && d.fold <= C.trailer.jackknife, 'a rig should drive the depot loop', C.page, JSON.stringify(d));
}`);

// ---- the basement's drive-through checks are this car's: a rig never goes down there (its ramps are a car's width) ----
swap(`  for (const r of UG_DECKS) for (let z = UG.z0 + 4; z < UG.z1 - 4; z += 0.5) {`, `  if (!CAR.trailer) for (const r of UG_DECKS) for (let z = UG.z0 + 4; z < UG.z1 - 4; z += 0.5) {`);
swap(`  for (const r of UG_RAMPS) for (let i = 1; i < r.N; i++) {
    const c = { x: r.P[i].x, y: r.P[i].y, z: r.P[i].z, heading: Math.PI };`, `  if (!CAR.trailer) for (const r of UG_RAMPS) for (let i = 1; i < r.N; i++) {
    const c = { x: r.P[i].x, y: r.P[i].y, z: r.P[i].z, heading: Math.PI };`);

// ---- the basement's parked cars' walls, bay by bay as UG_BAYS hands them out: the parked cars' list ----
swap(`  Object.values(CARS).forEach((C, n) => { // the parked cars`, `  PARKED.forEach((C, n) => { // the parked cars`);
// ---- a rig can't go down: its ramps are a car's width (it would wedge on their walls) - a bar across the way down at
// the garage's back wall, there only while a rig is the car ----
swap(`    solid(s.x - dx, s.z - dz, s.x + dx, s.z + dz, 0.95, b.y, b.y + 1.5);
  });`, `    solid(s.x - dx, s.z - dz, s.x + dx, s.z + dz, 0.95, b.y, b.y + 1.5);
  });
  if (CAR.trailer) { solid(x0, back, x1, back, 0.2); box(x1 - x0, 0.16, 0.16, (x0 + x1) / 2, 2.3, back, 0xc8102e); } // a rig: the way down barred at the garage's back wall (the ramps are a car's width)`);

// ---- a car as wide as a truck: its door windows clear from the seat too; a truck's wheel turns over a bigger disc ----
swap(`      const [win, rest] = split(p, at => Math.abs(at.x) < 0.86 &&`, `      const [win, rest] = split(p, at => Math.abs(at.x) < (CAR.width ?? 1.72) / 2 &&`);
swap(`Math.sqrt(at.lengthSq() - h * h) < 0.22; // depth:`, `Math.sqrt(at.lengthSq() - h * h) < (CAR.steering.r ?? 0.22); // (r: a truck's bigger wheel) depth:`);

fs.writeFileSync(out, s);
console.log('patched', out, s.length - fs.readFileSync(src, 'utf8').length, 'chars added');
