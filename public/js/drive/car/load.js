// car/load.js - the car's model loaded (CAR.model): its parts found by name, painted, glass cleared, wheels hung, the steering wheel and cluster placed, lamps keyed; the trailer built. Uses: config, car/model, car/body, camera, car/lights, render, car/rig, three.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CAR } from '../config.js';
import { texQuality } from '../render.js';
import { bodyMat, windowGlass, column, setSteeringWheel, steeringWheel, AMBER_ON, blob, EYE, dashAnchor, EXHAUST, ENGINE, car, body, shadow, wheels } from './body.js';
import { modelParts, is, popup, modelHead, modelTail, modelReverse, modelLamps, modelTailGlow, modelHeadGlow, setUsingModel } from './model.js';
import { buildTrailer } from './rig.js';
import { tintGlass } from '../camera.js';
import { headlights } from './lights.js';
new GLTFLoader().loadAsync(CAR.model).then(({ scene: gltf }) => {
  const trailerSrc = CAR.trailer && gltf.getObjectByName(CAR.trailer.node); // a rig: its trailer goes on its own hitch (buildTrailer)
  trailerSrc?.removeFromParent();
  const parts = modelParts(CAR, gltf, bodyMat), v = new THREE.Vector3(), c = new THREE.Vector3();
  tintGlass();
  const ofRole = re => parts.filter(p => is(p, re));
  const subMesh = (p, triangles, mat = p.mat) => { // some of a part's triangles, sharing its vertex data
    const g = new THREE.BufferGeometry();
    for (const [name, attr] of Object.entries(p.geo.attributes)) g.setAttribute(name, attr);
    g.setIndex(triangles);
    return new THREE.Mesh(g, mat);
  };
  const centroid = (p, t) => {
    c.set(0, 0, 0);
    for (let i = 0; i < 3; i++) c.add(v.fromBufferAttribute(p.geo.attributes.position, p.geo.index.array[t + i]));
    return c.divideScalar(3);
  };
  const split = (p, test) => { // a part's triangles, sorted by test(centroid)
    const yes = [], no = [];
    for (let t = 0, ix = p.geo.index.array; t < ix.length; t += 3) (test(centroid(p, t)) ? yes : no).push(ix[t], ix[t + 1], ix[t + 2]);
    return [yes, no];
  };
  const sideBox = (re, s, end = 0, keep = () => true) => { // bounds of one side (and, given end, the front +1 or rear -1 60 cm) of a role
    const b = new THREE.Box3();
    for (const p of ofRole(re)) for (let i = 0, pos = p.geo.attributes.position; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      if (Math.sign(v.x) === s && (!end || v.z * end > CAR.length / 2 - 0.6) && keep(v)) b.expandByPoint(v);
    }
    return b;
  };

  // wheels: each part split by which corner its triangles are in, then hung on a pivot at that wheel's hub, spinning
  // about the tyre's own axle - its least-spread direction - since some lean in at the top (camber: the M3's rears 2.4°),
  // and spun about the car's x axis those wobble
  const cornerOf = at => (at.x > 0) + 2 * (at.z > 0);
  const hubs = [0, 1, 2, 3].map(() => new THREE.Box3()), sums = hubs.map(() => new Array(10).fill(0)); // n, x, y, z, xx, xy, xz, yy, yz, zz
  for (const p of ofRole(CAR.tyre)) for (let t = 0, ix = p.geo.index.array; t < ix.length; t += 3) {
    const corner = cornerOf(centroid(p, t)), m = sums[corner];
    for (let i = 0; i < 3; i++) {
      hubs[corner].expandByPoint(v.fromBufferAttribute(p.geo.attributes.position, ix[t + i]));
      m[0]++; m[1] += v.x; m[2] += v.y; m[3] += v.z; m[4] += v.x * v.x; m[5] += v.x * v.y; m[6] += v.x * v.z; m[7] += v.y * v.y; m[8] += v.y * v.z; m[9] += v.z * v.z;
    }
  }
  const axleOf = ([n, x, y, z, xx, xy, xz, yy, yz, zz]) => { // the covariance's smallest eigenvector, by power iteration on (trace - it)
    const c = [[xx - x * x / n, xy - x * y / n, xz - x * z / n], [xy - x * y / n, yy - y * y / n, yz - y * z / n], [xz - x * z / n, yz - y * z / n, zz - z * z / n]];
    const tr = c[0][0] + c[1][1] + c[2][2], a = [1, 0, 0];
    for (let k = 0; k < 60; k++) {
      const b = c.map((row, i) => tr * a[i] - row[0] * a[0] - row[1] * a[1] - row[2] * a[2]), l = Math.hypot(...b);
      for (let i = 0; i < 3; i++) a[i] = b[i] / l;
    }
    return new THREE.Vector3(...a).multiplyScalar(Math.sign(a[0]));
  };
  const root = new THREE.Group(), pivots = hubs.map((b, n) => {
    const pivot = new THREE.Group();
    pivot.position.copy(b.getCenter(new THREE.Vector3()));
    pivot.userData.axle = axleOf(sums[n]);
    root.add(pivot);
    return pivot;
  });
  const steerParts = ofRole(CAR.steering.re);
  const corner = v => Math.abs(v.x) > 0.3, lenses = [1, -1].flatMap(s => [sideBox(CAR.lamps.head, s, 1, corner), sideBox(CAR.lamps.tail, s, -1, v => corner(v) && (CAR.tail.keep?.(v) ?? true))])
    .map(b => b.expandByScalar(0.04)); // the corner lamps (not a third brake light), a lens' depth round them
  if (CAR.popups) { popup.position.set(0, ...CAR.popups.hinge); root.add(popup); }
  for (const p of parts) {
    if (steerParts.includes(p)) continue; // below
    if (is(p, CAR.wheels)) {
      const ids = [[], [], [], []];
      for (let t = 0, ix = p.geo.index.array; t < ix.length; t += 3) ids[cornerOf(centroid(p, t))].push(ix[t], ix[t + 1], ix[t + 2]);
      ids.forEach((list, n) => {
        if (!list.length) return;
        const mesh = subMesh(p, list);
        mesh.position.copy(pivots[n].position).negate();
        pivots[n].add(mesh);
      });
    } else if (is(p, CAR.popups?.re)) { // a pop-up headlamp pod, on its hinge; its lenses light with the headlights
      let mat = p.mat;
      if (is(p, CAR.popups.lit)) { mat = p.mat.clone(); modelHead.push([mat, mat.emissive.clone(), mat.emissiveIntensity]); }
      const mesh = new THREE.Mesh(p.geo, mat);
      mesh.position.copy(popup.position).negate();
      popup.add(mesh);
    } else if (is(p, CAR.tail.re) || is(p, CAR.lamps.head)) {
      // the lamps on materials of their own: braking lights only the tail lights (a tail part's rear half), the
      // headlights only the headlamps (a head part's front 60 cm)
      const tailP = is(p, CAR.tail.re), headP = is(p, CAR.lamps.head), tris = [[], [], []]; // tail, head, the rest
      for (let t = 0, ix = p.geo.index.array; t < ix.length; t += 3) {
        const at = centroid(p, t);
        tris[tailP && at.z < 0 ? 0 : headP && at.z > CAR.length / 2 - 0.6 ? 1 : 2].push(ix[t], ix[t + 1], ix[t + 2]);
      }
      if (tris[2].length) root.add(subMesh(p, tris[2]));
      if (tris[0].length) {
        const glow = p.mat.clone();
        if (CAR.tail.fromMap) { glow.emissiveMap = glow.map; glow.emissive.setHex(0xff2020); glow.emissiveIntensity = 1; }
        modelTail.push([glow, glow.emissiveIntensity]);
        root.add(subMesh(p, tris[0], glow));
      }
      if (tris[1].length) {
        const lit = p.mat.clone();
        if (lit.emissive) modelHead.push([lit, lit.emissive.clone(), lit.emissiveIntensity]); // (its own glow, kept for when they're off)
        root.add(subMesh(p, tris[1], lit));
      }
    } else if (is(p, CAR.lamps.reverse)) { // reversing lamps: their own copy, lit warm white in reverse (below, every frame)
      const lamp = p.mat.clone();
      lamp.emissive.setHex(0xfff4e6);
      lamp.userData.on = 2.5;
      modelReverse.push(lamp);
      root.add(new THREE.Mesh(p.geo, lamp));
    } else if (is(p, CAR.glass)) { // the windows: not the lenses in the front and rear 90 cm (over its lamps, or low down), or the mirrors' glass out past the windows
      const [win, rest] = split(p, at => Math.abs(at.x) < (CAR.width ?? 1.72) / 2 && !(Math.abs(at.z) > CAR.length / 2 - 0.9 && (at.y < 0.9 || lenses.some(b => b.containsPoint(at)))));
      if (win.length) root.add(subMesh(p, win, windowGlass));
      if (rest.length) root.add(subMesh(p, rest));
    } else root.add(new THREE.Mesh(p.geo, p.mat));
  }

  // steering wheel: its mesh carries more than the wheel (the column and stalks, or the whole cabin), so find the rim -
  // the centre and tilt that put the most points on a ~0.17 m ring lying flat in one plane, its sides along x -
  // starting from CAR.steering.near or the part's widest points; then turn what lies within the wheel's disc (rim,
  // spokes, hub, airbag) about the rim's axis, leaving the column, stalks and dash
  let pivot;
  const swMeshes = [];
  if (!steerParts.length) { // a model without one: the built wheel and column stand in, at CAR.steering.near
    pivot = new THREE.Vector3(...CAR.steering.near);
    column.position.copy(pivot);
    root.add(column);
    column.traverse(o => o.isMesh && swMeshes.push(o));
  } else {
    let pts = [];
    for (const p of steerParts) for (let i = 0, pos = p.geo.attributes.position; i < pos.count; i += 3) pts.push(new THREE.Vector3().fromBufferAttribute(pos, i));
    let seed;
    if (CAR.steering.near) {
      seed = new THREE.Vector3(...CAR.steering.near);
      pts = pts.filter(p => p.distanceTo(seed) < 0.3);
    } else {
      const b = steerParts[0].geo.boundingBox, cx = (b.min.x + b.max.x) / 2, wide = pts.filter(p => Math.abs(p.x - cx) > 0.9 * (b.max.x - cx)); // 3 and 9 o'clock
      seed = new THREE.Vector3(cx, wide.reduce((s, p) => s + p.y, 0) / wide.length, wide.reduce((s, p) => s + p.z, 0) / wide.length);
    }
    const rim = { n: -1 };
    const tryRim = (cy, cz, a) => {
      const ny = Math.sin(a), nz = Math.cos(a);
      let n = 0;
      for (const p of pts) {
        const y = p.y - cy, z = p.z - cz;
        if (Math.abs(y * ny + z * nz) > 0.02) continue; // off the plane
        const r = Math.hypot(p.x - seed.x, y * nz - z * ny);
        if (r > 0.15 && r < 0.2) n++;
      }
      if (n > rim.n) Object.assign(rim, { n, cy, cz, a });
    };
    for (let a = 0; a < Math.PI; a += Math.PI / 90) tryRim(seed.y, seed.z, a);
    const a0 = rim.a;
    for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) for (let d = -4; d <= 4; d++) tryRim(seed.y + i * 0.005, seed.z + j * 0.005, a0 + d * Math.PI / 360);
    if (CAR.steering.tilt !== undefined) Object.assign(rim, { cy: seed.y, cz: seed.z, a: -CAR.steering.tilt * Math.PI / 180 }); // fitted in prep: near is the centre
    pivot = new THREE.Vector3(seed.x, rim.cy, rim.cz); const axis = new THREE.Vector3(0, Math.sin(rim.a), Math.cos(rim.a));
    if (axis.z < 0) axis.negate(); // forward, like the built column, so the same sign turns it the same way
    const colQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis), inv = colQ.clone().invert();
    const swOuter = new THREE.Group();
    swOuter.position.copy(pivot);
    swOuter.quaternion.copy(colQ);
    setSteeringWheel(new THREE.Group());
    swOuter.add(steeringWheel);
    for (const p of steerParts) {
      const [turning, fixed] = split(p, at => {
        const h = at.sub(pivot).dot(axis); // along the column, + into the dash
        return h > -0.15 && h < (CAR.steering.depth ?? 0.05) && Math.sqrt(at.lengthSq() - h * h) < (CAR.steering.r ?? 0.22); // (r: a truck's bigger wheel) depth: a wheel cut out on its own may reach further back
      });
      root.add(subMesh(p, fixed, is(p, CAR.glass) ? windowGlass : p.mat)); // (a model all in one: its windows clear too)
      if (is(p, CAR.steering.drop)) continue;
      const m = subMesh(p, turning);
      m.quaternion.copy(inv);
      m.position.copy(pivot).negate().applyQuaternion(inv);
      steeringWheel.add(m);
      swMeshes.push(m);
    }
    root.add(swOuter);
  }

  // signal lamps on the face of the model's own headlights and tail lights, and its mirror caps (hidden when off)
  const lampMat = new THREE.MeshBasicMaterial({ color: AMBER_ON });
  for (const s of [1, -1]) {
    const head = sideBox(CAR.lamps.head, s, 1), tail = sideBox(CAR.lamps.tail, s, -1, CAR.tail.keep), spots = [
      [head.getCenter(new THREE.Vector3()).setZ(head.max.z + 0.01), [0.14, 0.03, 0.01]],
      [tail.getCenter(new THREE.Vector3()).setZ(tail.min.z - 0.01), [0.12, 0.04, 0.01]]];
    if (CAR.lamps.mirror) {
      const mirror = sideBox(CAR.lamps.mirror, s);
      spots.push([mirror.getCenter(new THREE.Vector3()).setX(s > 0 ? mirror.max.x : mirror.min.x), [0.012, 0.025, 0.12]]);
    }
    for (const [at, size] of spots) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(...size), lampMat);
      lamp.position.copy(at);
      lamp.visible = false;
      root.add(lamp);
      modelLamps[s].push(lamp);
    }
    { // the brake glow, over the tail light (off until braking)
      const size = tail.getSize(new THREE.Vector3()), glow = new THREE.Mesh(new THREE.PlaneGeometry(size.x * 2, size.y * 3.2),
        new THREE.MeshBasicMaterial({ map: blob('rgba(255,40,30,1)', 0.35), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: 0 }));
      glow.position.copy(tail.getCenter(new THREE.Vector3())).setZ(tail.min.z - 0.02);
      root.add(glow);
      modelTailGlow.push(glow.material);
    }
    const rev = CAR.lamps.reverse && sideBox(CAR.lamps.reverse, s);
    if (rev && !rev.isEmpty()) { // the reversing lamp's glow, this side (off until reversing; many cars have only one)
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(rev.getSize(new THREE.Vector3()).x * 2.5, 0.22),
        new THREE.MeshBasicMaterial({ map: blob('rgba(255,250,240,1)', 0.3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: 0 }));
      glow.position.copy(rev.getCenter(new THREE.Vector3())).setZ(rev.min.z - 0.02);
      glow.material.userData.on = 0.8;
      root.add(glow);
      modelReverse.push(glow.material);
    }
    // the headlight's glow round its lamp (off until the lights are on)
    const lens = head.getSize(new THREE.Vector3()), beamGlow = new THREE.Mesh(new THREE.PlaneGeometry(lens.x * 2, lens.y * 3.2),
      new THREE.MeshBasicMaterial({ map: blob('rgba(255,246,228,1)', 0.3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
    beamGlow.position.copy(head.getCenter(new THREE.Vector3())).setZ(head.max.z + 0.02);
    root.add(beamGlow);
    modelHeadGlow.push(beamGlow.material);
  }

  // mid-wheelbase at the car's origin; the eye, the cluster and the exhaust follow the model
  const front = pivots.filter(p => p.position.z > 0), rear = pivots.filter(p => p.position.z <= 0);
  const midZ = (front[0].position.z + rear[0].position.z) / 2;
  root.position.z = -midZ;
  headlights.forEach((l, n) => { // each beam from one of the model's own lamps
    const at = sideBox(CAR.lamps.head, n ? -1 : 1, 1).getCenter(new THREE.Vector3());
    l.position.set(at.x, at.y, at.z - midZ + 0.05);
  });
  const wheelAt = pivot.clone().setZ(pivot.z - midZ);
  EYE.copy(wheelAt).add(new THREE.Vector3(...(CAR.steering.eye ?? [0, 0.3, -0.55])));
  // the car page's cluster covers the model's own: whatever the driver sees through the top of the steering wheel
  root.updateMatrixWorld(true); // root has no parent yet, so this is car space
  const look = wheelAt.clone().add(new THREE.Vector3(0, CAR.steering.look ?? 0.1, 0)).sub(EYE).normalize();
  const hit = new THREE.Raycaster(EYE, look).intersectObject(root, true).find(h => !swMeshes.includes(h.object));
  const at = hit ? hit.point.addScaledVector(look, -(CAR.steering.inset ?? 0.01)) : wheelAt.clone().add(new THREE.Vector3(0, 0.11, 0.32));
  dashAnchor.position.copy(at);
  dashAnchor.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(EYE, at, new THREE.Vector3(0, 1, 0))); // faces the driver
  dashAnchor.scale.setScalar((CAR.steering.size ?? 0.36) * at.distanceTo(EYE) / 1100); // about as wide, to the eye, as the model's own cluster
  if (CAR.exhaust) EXHAUST.set(...CAR.exhaust); // (where it says: under a truck's frame)
  else EXHAUST.set(CAR.exhaustX, 0.3, -CAR.length / 2 - midZ + 0.05);
  // the engine: behind the front axle, ahead of the rear one (mid) or behind it (rear); its smoke comes off the lid over it
  const ez = { front: front[0].position.z - 0.3, mid: rear[0].position.z + 0.55, rear: rear[0].position.z - 0.4 }[CAR.engine ?? 'front'] - midZ;
  const lid = new THREE.Raycaster(new THREE.Vector3(0, 3, ez), new THREE.Vector3(0, -1, 0)).intersectObject(root, true).find(h => h.object.material !== windowGlass && h.point.y < 1.25); // (not a wing)
  ENGINE.set(0, lid ? lid.point.y : 0.9, ez);

  for (const c of [...car.children, ...body.children]) c.visible = c === body || c === dashAnchor || c === shadow || headlights.includes(c); // retire the built car (not the headlights)
  wheels.length = 0;
  wheels.push(...pivots);
  const shell = new THREE.Group(); // all but the wheels rides on the springs
  shell.position.copy(root.position);
  for (const c of [...root.children]) if (!pivots.includes(c)) shell.add(c);
  body.add(shell);
  car.add(root);
  texQuality(car);
  if (trailerSrc) buildTrailer(trailerSrc, parts.norm, midZ);
  setUsingModel(true);
}).catch(e => console.warn(`${CAR.name} model not loaded - keeping the built car:`, e));
