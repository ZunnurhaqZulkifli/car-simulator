// evaluated in a probe page once the car page has loaded; works on __dbg.snap (swaps.mjs probe: the model in car space as
// it loaded, the wheel's meshes tagged). seat: the dash top straight ahead of the wheel (rays down at the wheel's x, 5-50
// cm in front of it, past glass and the wheel) - the BMWs have hood - wheel centre 0.11-0.15 m, eye - hood 0.15-0.19.
// screen: where the model's blacked driver screen sits from the eye (lookAtScreen: the `look` that aims at its middle;
// angle: its width and height over the distance). fit (window.__FIT = [[look, inset, size], ...]): where the live cluster
// lands, its size in metres and as angles next to the screen's, and how many of a 9 x 5 grid over it the dash alone, and
// the dash and steering wheel, hide (raycast from EYE: a hit nearer than the cluster = in front of it)
(() => {
  const { THREE, snap, EYE, wheelAt } = window.__dbg;
  snap.updateMatrixWorld(true);
  const glassy = o => o.material.transparent && o.material.opacity < 0.95;
  const solid = [], swMeshes = []; let screen = null;
  snap.traverse(o => { if (!o.isMesh) return; if (o.userData.sw) swMeshes.push(o); else if (!glassy(o)) solid.push(o); if (o.material.name === 's400d_screenOff') screen = o; });
  const rc = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
  let hood = -9, hoodDz = 0, hoodHit = '';
  for (let dz = 0.05; dz <= 0.5001; dz += 0.01) {
    rc.set(new THREE.Vector3(wheelAt.x, EYE.y - 0.05, wheelAt.z + dz), down);
    const h = rc.intersectObjects(solid, false)[0];
    if (h && h.point.y > hood) { hood = h.point.y; hoodDz = dz; hoodHit = h.object.name + '/' + h.object.material.name; }
  }
  let roof = 9; { rc.set(EYE.clone(), new THREE.Vector3(0, 1, 0)); const h = rc.intersectObjects(solid, false)[0]; if (h) roof = h.distance; }
  const seat = { wheel: wheelAt.toArray().map(v => +v.toFixed(3)), eye: EYE.toArray().map(v => +v.toFixed(3)), hood: +hood.toFixed(3), hoodDz: +hoodDz.toFixed(2), hoodHit,
    hoodMinusWheel: +(hood - wheelAt.y).toFixed(3), eyeMinusHood: +(EYE.y - hood).toFixed(3), eyeToHeadliner: +roof.toFixed(3) };
  screen.geometry.computeBoundingBox();
  const b = screen.geometry.boundingBox.clone().applyMatrix4(screen.matrixWorld), c = b.getCenter(new THREE.Vector3()), dist = c.distanceTo(EYE);
  const k = (wheelAt.z - EYE.z) / (c.z - EYE.z), lookAtScreen = EYE.y + (c.y - EYE.y) * k - wheelAt.y;
  const ang = p => { const d = p.clone().sub(EYE); return [Math.atan2(d.x, d.z) * 180 / Math.PI, Math.atan2(d.y, Math.hypot(d.x, d.z)) * 180 / Math.PI]; };
  const sc = [new THREE.Vector3(b.min.x, b.max.y, b.max.z), new THREE.Vector3(b.max.x, b.min.y, b.min.z)].map(ang); // (top edge leans back)
  const scr = { centre: c.toArray().map(v => +v.toFixed(3)), size: b.getSize(new THREE.Vector3()).toArray().map(v => +v.toFixed(3)), dist: +dist.toFixed(3), lookAtScreen: +lookAtScreen.toFixed(3),
    deg: { x: [sc[1][0], sc[0][0]].map(v => +v.toFixed(2)), y: [sc[1][1], sc[0][1]].map(v => +v.toFixed(2)) } };
  if (!window.__FIT) return { seat, screen: scr };
  const cp = document.getElementById('carpage').contentDocument, cl = cp.querySelector('.cluster').getBoundingClientRect(), H = cl.height;
  const grid = []; for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) grid.push([0.04 + i * 0.115, 0.06 + j * 0.22]);
  const near = []; solid.forEach(o => { o.geometry.computeBoundingSphere(); const s = o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld); if (s.center.distanceTo(wheelAt) < 0.9 + s.radius) near.push(o); });
  const first = (from, dir, withSw) => { rc.set(from, dir); return rc.intersectObjects(withSw ? [...near, ...swMeshes] : near, false)[0]; };
  return { seat, screen: scr, clusterPx: [Math.round(cl.width), Math.round(H)], fit: window.__FIT.map(([look, inset, size]) => {
    const dir = wheelAt.clone().add(new THREE.Vector3(0, look, 0)).sub(EYE).normalize(), hit = first(EYE, dir, false); if (!hit) return { look, none: 1 };
    const at = hit.point.clone().addScaledVector(dir, -inset), d = at.distanceTo(EYE), m = new THREE.Matrix4().lookAt(EYE, at, new THREE.Vector3(0, 1, 0)), xr = new THREE.Vector3().setFromMatrixColumn(m, 0), yu = new THREE.Vector3().setFromMatrixColumn(m, 1);
    const W = size * d, Hm = W * H / cl.width, P = (u, v) => at.clone().addScaledVector(xr, (0.5 - u) * W).addScaledVector(yu, (0.5 - v) * Hm);
    const hid = withSw => { let by = ''; const n = grid.filter(([u, v]) => { const p = P(u, v), q = p.clone().sub(EYE), L = q.length(); const h = first(EYE, q.normalize(), withSw); if (h && h.distance < L - 0.004) { by += (h.object.userData.sw ? 'wheel' : h.object.material.name) + ' '; return true; } }).length; return n + '/45 ' + [...new Set(by.trim().split(' '))].join(' '); };
    const cA = [P(0, 0), P(1, 1)].map(ang);
    return { look, inset, size, dist: +d.toFixed(3), hit: hit.object.material.name + (hit.object.userData.sw ? ' (sw)' : ''), at: at.toArray().map(v => +v.toFixed(3)), widthM: +W.toFixed(3), heightM: +Hm.toFixed(3),
      deg: { x: [cA[1][0], cA[0][0]].map(v => +v.toFixed(2)), y: [cA[1][1], cA[0][1]].map(v => +v.toFixed(2)) }, dash: hid(false), withWheel: hid(true) }; }) };
})()
