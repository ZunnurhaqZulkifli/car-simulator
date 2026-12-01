// evaluated in a probe page once the car page has loaded; works on __dbg.snap (swaps.mjs probe: the model in car space as
// it loaded, the wheel's meshes tagged). seat: the dash top straight ahead of the wheel (rays down at the wheel's x,
// 5-50 cm in front of it, past glass and the wheel) - good cars have hood - wheel centre 0.11-0.15 m, eye - hood
// 0.15-0.19. screen: where the model's own (blacked) cluster screen sits from the eye. rows (window.__SCORE set): for
// each look / inset, the biggest cluster size that keeps the MBUX display (its edges, both dials' scales and the centre
// readouts, sampled in the page's SVG) clear of the model, by raycasting them from EYE (a hit
// nearer than the cluster = something in front of it); `wheel`: the same with the steering wheel left out (what only
// the rim and hub hide, as they do in the car)
(() => {
  const { THREE, snap, EYE, wheelAt } = window.__dbg;
  snap.updateMatrixWorld(true);
  const glassy = o => o.material.transparent && o.material.opacity < 0.95;
  const solid = [], swMeshes = []; let screen = null;
  snap.traverse(o => { if (!o.isMesh) return; if (o.userData.sw) swMeshes.push(o); else if (!glassy(o)) solid.push(o); if (o.material.name === 'a45_screen_off') screen = o; });
  const rc = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
  let hood = -9, hoodDz = 0, hoodHit = '';
  for (let dz = 0.05; dz <= 0.5001; dz += 0.01) {
    rc.set(new THREE.Vector3(wheelAt.x, wheelAt.y + 0.45, wheelAt.z + dz), down);
    const h = rc.intersectObjects(solid, false)[0];
    if (h && h.point.y > hood) { hood = h.point.y; hoodDz = dz; hoodHit = h.object.name + '/' + h.object.material.name; }
  }
  const seat = { wheel: wheelAt.toArray().map(v => +v.toFixed(3)), eye: EYE.toArray().map(v => +v.toFixed(3)), hood: +hood.toFixed(3), hoodDz: +hoodDz.toFixed(2), hoodHit,
    hoodMinusWheel: +(hood - wheelAt.y).toFixed(3), eyeMinusHood: +(EYE.y - hood).toFixed(3) };
  let scr = null;
  if (screen) { screen.geometry.computeBoundingBox(); const b = screen.geometry.boundingBox.clone().applyMatrix4(screen.matrixWorld), c = b.getCenter(new THREE.Vector3());
    const dir = c.clone().sub(EYE).normalize(), m = new THREE.Matrix4().lookAt(EYE, c, new THREE.Vector3(0, 1, 0)), xr = new THREE.Vector3().setFromMatrixColumn(m, 0);
    // the look that aims the eye's ray at the screen's middle (as drive.html builds it: wheel + (0, look, 0) - EYE), and the angle it spans across
    const k = (wheelAt.z - EYE.z) / (c.z - EYE.z), lookAtScreen = EYE.y + (c.y - EYE.y) * k - wheelAt.y;
    const ends = [b.min.x, b.max.x].map(x => new THREE.Vector3(x, c.y, c.z).sub(EYE));
    scr = { centre: c.toArray().map(v => +v.toFixed(3)), size: b.getSize(new THREE.Vector3()).toArray().map(v => +v.toFixed(3)), dist: +c.distanceTo(EYE).toFixed(3), lookAtScreen: +lookAtScreen.toFixed(3),
      widthPerDist: +(Math.abs(ends[1].dot(xr) - ends[0].dot(xr)) / c.distanceTo(EYE)).toFixed(3) }; }
  if (!window.__SCORE && !window.__FIT) return { seat, screen: scr };
  const cp = document.getElementById('carpage').contentDocument, cl = cp.querySelector('.cluster').getBoundingClientRect(), H = cl.height;
  const svg = cp.getElementById('cl-svg'), ctm = svg.getScreenCTM(), sv = svg.getBoundingClientRect();
  const uv = (x, y) => { const p = svg.createSVGPoint(); p.x = x; p.y = y; const q = p.matrixTransform(ctm); return [(q.x - cl.left) / cl.width, (q.y - cl.top) / H]; };
  // the display in its own SVG units (viewBox 252 405 1490 565): the outline 12 px in, both dials (centres 538.7, 687.6 / 1444, 695.9;
  // the scales' outer ends r 254) and the centre readouts
  const [X0, Y0, W0, H0] = [252, 405, 1490, 565], ring = (cx, cy, r, n) => Array.from({ length: n }, (_, k) => uv(cx + r * Math.cos(k / n * 6.283), cy + r * Math.sin(k / n * 6.283)));
  const groups = { edge: [...Array(15).keys()].flatMap(k => [uv(X0 + 12 + k * (W0 - 24) / 14, Y0 + 12), uv(X0 + 12 + k * (W0 - 24) / 14, Y0 + H0 - 12)]).concat([0.25, 0.5, 0.75].flatMap(f => [uv(X0 + 12, Y0 + f * H0), uv(X0 + W0 - 12, Y0 + f * H0)])),
    speedo: ring(538.7, 687.6, 254, 16), tach: ring(1444, 695.9, 254, 16), centre: [uv(992, 560), uv(992, 690), uv(992, 820), uv(880, 690), uv(1104, 690)] };
  const near = []; solid.forEach(o => { o.geometry.computeBoundingSphere(); const s = o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld); if (s.center.distanceTo(wheelAt) < 0.9 + s.radius) near.push(o); });
  const first = (from, dir, withSw) => { rc.set(from, dir); return rc.intersectObjects(withSw ? [...near, ...swMeshes] : near, false)[0]; };
  if (window.__FIT) return { seat, screen: scr, fit: window.__FIT.map(([look, inset, size]) => { // given set-ups: what the dash alone, and the dash and wheel, hide (sample points per group)
    const dir = wheelAt.clone().add(new THREE.Vector3(0, look, 0)).sub(EYE).normalize(), hit = first(EYE, dir, false); if (!hit) return { look, none: 1 };
    const at = hit.point.clone().addScaledVector(dir, -inset), dist = at.distanceTo(EYE), m = new THREE.Matrix4().lookAt(EYE, at, new THREE.Vector3(0, 1, 0)), xr = new THREE.Vector3().setFromMatrixColumn(m, 0), yu = new THREE.Vector3().setFromMatrixColumn(m, 1);
    const W = size * dist, Hm = W * H / cl.width, b = withSw => { const r = {}; let by = ''; for (const [g, s] of Object.entries(groups)) r[g] = s.filter(([u, v]) => { const p = at.clone().addScaledVector(xr, (0.5 - u) * W).addScaledVector(yu, (0.5 - v) * Hm), d = p.clone().sub(EYE), L = d.length(); const h = first(EYE, d.normalize(), withSw); if (h && h.distance < L - 0.004) { by += (h.object.userData.sw ? 'wheel' : h.object.name) + ' '; return true; } }).length + '/' + s.length; r.by = [...new Set(by.trim().split(' '))].join(' '); return r; };
    return { look, inset, size, dist: +dist.toFixed(3), hit: hit.object.name, at: at.toArray().map(v => +v.toFixed(3)), widthM: +W.toFixed(3), heightM: +Hm.toFixed(3), dash: b(false), withWheel: b(true) }; }) };
  const rows = [];
  for (let look = 0.0; look <= 0.141; look += 0.02) {
    const dir = wheelAt.clone().add(new THREE.Vector3(0, look, 0)).sub(EYE).normalize(), hit = first(EYE, dir, false); if (!hit) continue;
    for (const inset of [0.01, 0.03, 0.06, 0.1]) {
      const at = hit.point.clone().addScaledVector(dir, -inset), dist = at.distanceTo(EYE); if (dist < 0.55) continue;
      const m = new THREE.Matrix4().lookAt(EYE, at, new THREE.Vector3(0, 1, 0)), xr = new THREE.Vector3().setFromMatrixColumn(m, 0), yu = new THREE.Vector3().setFromMatrixColumn(m, 1);
      const blockedAt = (size, withSw) => { const W = size * dist, Hm = W * H / cl.width, b = {}; let by = '';
        for (const [g, s] of Object.entries(groups)) b[g] = s.filter(([u, v]) => { const p = at.clone().addScaledVector(xr, (0.5 - u) * W).addScaledVector(yu, (0.5 - v) * Hm), d = p.clone().sub(EYE), L = d.length(); const h = first(EYE, d.normalize(), withSw); if (h && h.distance < L - 0.004) { by += (h.object.userData.sw ? 'wheel' : h.object.name) + ' '; return true; } }).length;
        b.by = [...new Set(by.trim().split(' '))].join(' '); return b; };
      const clear = b => !b.speedo && !b.tach && !b.centre && !b.edge;
      const biggest = withSw => { let lo = 0.16, hi = 0.8; if (!clear(blockedAt(lo, withSw))) return 0; for (let it = 0; it < 8; it++) { const mid = (lo + hi) / 2; if (clear(blockedAt(mid, withSw))) lo = mid; else hi = mid; } return +lo.toFixed(3); };
      const dash = biggest(false), all = biggest(true);
      rows.push({ look: +look.toFixed(2), inset, dist: +dist.toFixed(3), hit: hit.object.name, dashOnly: dash, withWheel: all, atDash: dash ? blockedAt(dash * 1.06, false).by : '', atWheel: all ? blockedAt(all * 1.06, true) : blockedAt(0.16, true) });
    }
  }
  return { seat, screen: scr, cluster: [cl.left, cl.top, cl.width, H].map(v => Math.round(v)), svgInCluster: [(sv.left - cl.left) / cl.width, (sv.right - cl.left) / cl.width].map(v => +v.toFixed(3)), rows };
})()
