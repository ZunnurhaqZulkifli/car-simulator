// world/merge.js - a site's meshes merged by kind, its boxes made solid on the land. Uses: world/terrain, world/build, three.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { solid } from './build.js';
import { surfaceAt } from './terrain.js';
export function mergeSite(g) { // its untextured meshes, by kind (lit or not), into one each - its own frame kept, its boxes solid as before
  const kinds = new Map(), col = new THREE.Color();
  g.updateMatrixWorld(true);
  for (const m of [...g.children]) {
    if (!m.isMesh || m.material.map || m.isInstancedMesh) continue;
    if (m.geometry.type === 'BoxGeometry') boxSolid(m);
    m.updateMatrix();
    const geo = m.geometry.clone().applyMatrix4(m.matrix), n = geo.attributes.position.count, key = m.material.type + m.material.side;
    col.copy(m.material.color);
    geo.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, k) => [col.r, col.g, col.b][k % 3]), 3));
    for (const a of Object.keys(geo.attributes)) if (!['position', 'normal', 'color'].includes(a)) geo.deleteAttribute(a);
    if (!kinds.has(key)) kinds.set(key, [m.material, []]);
    kinds.get(key)[1].push(geo.index ? geo.toNonIndexed() : geo);
    g.remove(m);
  }
  for (const [mat, geos] of kinds.values()) g.add(new THREE.Mesh(mergeGeometries(geos), new mat.constructor({ vertexColors: true, side: mat.side })));
}
export function boxSolid(o) { // (and any merged into a site's mesh, before it was)
  const b = new THREE.Box3().setFromObject(o), ground = surfaceAt((b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2, b.min.y);
  if (b.min.y - ground > 1.2 || b.max.y - ground < 0.3) return;
  const { width: w, depth: d } = o.geometry.parameters;
  const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => new THREE.Vector3(sx * w / 2, 0, sz * d / 2).applyMatrix4(o.matrixWorld));
  c.forEach((p, k) => solid(p.x, p.z, c[(k + 1) % 4].x, c[(k + 1) % 4].z, 0, b.min.y, b.max.y));
}
