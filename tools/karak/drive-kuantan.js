// Kuantan (KQ, in its own frame: each mesh about KQ.o): Sungai Kuantan and the sea, the beaches, the parks; a paved patch
// round each junction (a turning circle at a dead end); the bridge over the river - parapets, the deck's edges and
// underside, piers; the buildings - walls in window bays as the towns', flat roofs, tiled on the low ones; the state
// mosque, turned as its footprint, its prayer hall under a great blue dome on a drum and four minarets; Menara Kuantan
// 188, its shaft, glass deck and spire
{
  const [ox, oz] = KQ.o, at = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.position.set(ox, 0, oz); scene.add(m); };
  const ground = (v, y, mat) => { // flat triangles [x, z, ...], facing up
    const p = new Float32Array(v.length * 1.5);
    for (let k = 0; k < v.length / 2; k++) p.set([v[2 * k], y, v[2 * k + 1]], 3 * k);
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.computeVertexNormals();
    at(g, mat);
  };
  ground(KQ.water, -0.06, new THREE.MeshStandardMaterial({ color: 0x2b6f8c, roughness: 0.12, metalness: 0.1 }));
  ground(KQ.sand, -0.04, new THREE.MeshLambertMaterial({ color: 0xe3d3a6 }));
  ground(KQ.green, -0.05, new THREE.MeshLambertMaterial({ color: 0x6f9a52 }));
  batch = new Map();
  const disc = (x, z, r, y, color) => { const g = new THREE.CircleGeometry(r, 24).rotateX(-Math.PI / 2).translate(ox + x, y, oz + z).toNonIndexed(); g.deleteAttribute('uv'); (batch.get(color) ?? batch.set(color, []).get(color)).push(g); };
  for (const [x, z, r] of KQ.junctions) { disc(x, z, Math.min(12 + r, 22), 0.01, 0x9a9890); disc(x, z, Math.min(7.5 + r * 0.6, 14), 0.0135, 0x3a3a3c); }
  const piers = [];
  for (const r of KUANTAN_STREETS.filter(r => r.P.some(p => p.y > 0.5))) {
    const up = i => r.P[i].y > 0.4;
    for (const s of [1, -1]) {
      strip(r, s * 7.5, 0, s * 7.5, 1.1, 0xd6d4ce, up);
      strip(r, s * 7.5, -1.5, s * 7.5, 0, 0xb8b5ad, up);
    }
    strip(r, -7.5, -1.5, 7.5, -1.5, 0xb8b5ad, i => r.P[i].y > 1.5);
    for (let i = 4; i < r.N; i += 8) {
      const p = r.P[i], L = r.L[i], h = p.y - 1.5;
      if (h < 1) continue;
      for (const o of [-4, 4]) {
        piers.push(new THREE.BoxGeometry(1.2, h + 0.2, 1.2).translate(p.x + L.x * o - ox, (h - 0.2) / 2, p.z + L.z * o - oz));
        solid(p.x + L.x * o, p.z + L.z * o, p.x + L.x * o, p.z + L.z * o, 0.85, -0.2, h);
      }
      piers.push(new THREE.BoxGeometry(1.6, 0.8, 13).rotateY(Math.atan2(L.x, L.z)).translate(p.x - ox, h - 0.4, p.z - oz));
    }
  }
  endBatch();
  if (piers.length) at(mergeGeometries(piers), new THREE.MeshLambertMaterial({ color: 0xc4c1b9 }));
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = 64;
  g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#56616c'; g.fillRect(9, 14, 46, 34); // one window, tinted with its building
  const windows = Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  const pos = [], uv = [], col = [], tint = new THREE.Color(), PLAIN = [0.05, 0.05];
  const WALLS = [0xe8dcc0, 0xf0ece4, 0xe6d59c, 0xb9cfd6, 0xbfd4b9, 0xdfb79c, 0xc9c4ba, 0xd8c7a8], GLASS = [0x9fb6c8, 0x8ea3b5, 0xbfc9d1, 0x7f95a8];
  const tri = (a, b, d, ua, ub, ud, hex) => { pos.push(...a, ...b, ...d); uv.push(...ua, ...ub, ...ud); tint.setHex(hex); for (let k = 0; k < 3; k++) col.push(tint.r, tint.g, tint.b); };
  for (const [foot, storeys, k] of KQ.buildings) { // (each footprint clockwise: its walls face out)
    const top = storeys * 3.5 + 0.5, v = top / 3.5, hex = storeys >= 8 ? GLASS[k % GLASS.length] : WALLS[k], roof = storeys > 2 ? 0x8d8a85 : 0x9c5a3f;
    let u = 0;
    foot.forEach(([ax, az], n) => {
      const [bx, bz] = foot[(n + 1) % foot.length], w = Math.hypot(bx - ax, bz - az) / 4;
      tri([ax, -0.5, az], [bx, -0.5, bz], [bx, top, bz], [u, 0], [u + w, 0], [u + w, v], hex);
      tri([ax, -0.5, az], [bx, top, bz], [ax, top, az], [u, 0], [u + w, v], [u, v], hex);
      solid(ox + ax, oz + az, ox + bx, oz + bz, 0, -0.5, top);
      u += w;
    });
    for (const [a, b, d] of THREE.ShapeUtils.triangulateShape(foot.map(([x, z]) => new THREE.Vector2(x, z)), [])) {
      const [p, q, r] = [foot[a], foot[b], foot[d]], up = (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]) > 0;
      tri([p[0], top, p[1]], ...(up ? [[q[0], top, q[1]], [r[0], top, r[1]]] : [[r[0], top, r[1]], [q[0], top, q[1]]]), PLAIN, PLAIN, PLAIN, roof);
    }
  }
  const piece = (geo, hex, m, girth = 0, height = 0) => { // a landmark's piece, placed by m: in window bays round its girth, or plain
    geo = geo.toNonIndexed().applyMatrix4(m);
    const p = geo.attributes.position, t = geo.attributes.uv;
    tint.setHex(hex);
    for (let k = 0; k < p.count; k++) { pos.push(p.getX(k), p.getY(k), p.getZ(k)); uv.push(girth ? t.getX(k) * girth / 4 : 0.05, girth ? t.getY(k) * height / 3.5 : 0.05); col.push(tint.r, tint.g, tint.b); }
  };
  const drum = (r0, r1, y0, y1, hex, m, sides = 16, x = 0, z = 0) => { // an open-ended tier, its roof capped plain
    piece(new THREE.CylinderGeometry(r1, r0, y1 - y0, sides, 1, true).translate(x, (y0 + y1) / 2, z), hex, m, Math.PI * (r0 + r1), y1 - y0);
    piece(new THREE.CircleGeometry(r1, sides).rotateX(-Math.PI / 2).translate(x, y1, z), hex, m);
  };
  const [mx, mz, rot] = KQ.mosque, mm = new THREE.Matrix4().makeRotationY(rot).setPosition(mx, 0, mz), wall = (x, z) => new THREE.Vector3(x, 0, z).applyMatrix4(mm);
  drum(38 * Math.SQRT2, 38 * Math.SQRT2, 0, 14, 0xf3f0e8, mm.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI / 4)), 4); // (the hall: 76 m square)
  drum(26, 26, 14, 24, 0xf3f0e8, mm, 32);
  piece(new THREE.SphereGeometry(27, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 24, 0), 0x2e6db4, mm);
  piece(new THREE.CylinderGeometry(0.4, 0.8, 9, 8).translate(0, 55, 0), 0xd9c27a, mm);
  [[-38, -38], [38, -38], [38, 38], [-38, 38]].map(([x, z]) => wall(x, z)).forEach((p, k, all) => solid(ox + p.x, oz + p.z, ox + all[(k + 1) % 4].x, oz + all[(k + 1) % 4].z, 0, 0, 14));
  for (const [x, z] of [[-50, -50], [50, -50], [-50, 50], [50, 50]]) {
    drum(3, 2.6, 0, 62, 0xf3f0e8, mm, 12, x, z);
    drum(3.6, 3.6, 46, 49, 0xe8e2d4, mm, 12, x, z);
    piece(new THREE.ConeGeometry(2.8, 9, 12).translate(x, 66.5, z), 0x2e6db4, mm);
    const p = wall(x, z);
    solid(ox + p.x, oz + p.z, ox + p.x, oz + p.z, 3);
  }
  const tm = new THREE.Matrix4().makeTranslation(KQ.tower[0], 0, KQ.tower[1]);
  drum(16, 14, 0, 8, 0xd9d6cf, tm, 24);
  piece(new THREE.CylinderGeometry(3.5, 5.5, 140, 16, 1, true).translate(0, 78, 0), 0xe6e4de, tm, 28, 140);
  drum(11, 13, 148, 160, 0x8fb0c4, tm, 24);
  piece(new THREE.CylinderGeometry(6, 11, 4, 24).translate(0, 162, 0), 0xd9d6cf, tm);
  piece(new THREE.CylinderGeometry(0.4, 1.5, 24, 8).translate(0, 176, 0), 0xc9cdd2, tm);
  solid(ox + KQ.tower[0], oz + KQ.tower[1], ox + KQ.tower[0], oz + KQ.tower[1], 16);
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  at(geo, new THREE.MeshLambertMaterial({ map: windows, vertexColors: true }));
}
