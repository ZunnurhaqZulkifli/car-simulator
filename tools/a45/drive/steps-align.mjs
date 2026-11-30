// probe.mjs steps (swaps.mjs probe): the live cluster's corners and the model's blacked screen's corners as yaw / pitch (deg) from
// EYE, in car space - does the cluster line up on the screen
export default async ({ ev }) => ev(`(() => { const { THREE, snap, EYE, dashAnchor } = window.__dbg; snap.updateMatrixWorld(true);
  const ang = p => { const d = p.clone().sub(EYE); return [+(Math.atan2(d.x, d.z) * 180 / Math.PI).toFixed(2), +(Math.atan2(d.y, Math.hypot(d.x, d.z)) * 180 / Math.PI).toFixed(2)]; };
  const H = document.getElementById('carpage').contentDocument.querySelector('.cluster').getBoundingClientRect().height;
  const m = new THREE.Matrix4().compose(dashAnchor.position, dashAnchor.quaternion, dashAnchor.scale);
  const cl = [[-550, H / 2], [550, H / 2], [-550, -H / 2], [550, -H / 2]].map(([x, y]) => ang(new THREE.Vector3(x, y, 0).applyMatrix4(m)));
  let scr; snap.traverse(o => { if (o.isMesh && o.material.name === 'a45_screen_off') scr = o; });
  const pos = scr.geometry.attributes.position, idx = [...new Set(scr.geometry.index.array)], pts = idx.map(i => ang(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(scr.matrixWorld)));
  return { clusterTL_TR_BL_BR: cl, screenCorners: pts, clusterH: H }; })()`);
