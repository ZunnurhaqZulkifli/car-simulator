// probe.mjs steps (swaps.mjs probe cam, "&dist=3.6&pitch=0.06"): the wheels - each pivot's hub, axle and what hangs on it
// (rim, tyre, disc: three meshes; the calipers share the discs' material, so they are counted on the body), the tyres'
// lowest point (on the ground: 0), the wheelbase between the pivots; a side close-up steered; then D and full throttle
// for 4 s: each pivot's spin axis from its quaternion against its axle, and a moving shot (its cluster shows the speed)
const piv = `(() => { const d = window.__dbg;
  return d.pivots.map(p => { let low = 9, n = 0, tris = 0; p.traverse(o => { if (!o.isMesh) return; n++; tris += o.geometry.index.count / 3; o.geometry.computeBoundingBox(); low = Math.min(low, o.geometry.boundingBox.min.y + p.position.y + o.position.y); });
    const q = p.quaternion, s = Math.hypot(q.x, q.y, q.z), ax = s > 1e-6 ? [q.x / s, q.y / s, q.z / s] : null;
    return { hub: p.position.toArray().map(v => +v.toFixed(4)), axle: p.userData.axle.toArray().map(v => +v.toFixed(5)), meshes: n, tris, lowest: +low.toFixed(4),
      spinAxis: ax && ax.map(v => +v.toFixed(4)), spinDeg: +(2 * Math.acos(Math.min(1, Math.abs(q.w))) * 180 / Math.PI).toFixed(1) }; }); })()`;
export default async ({ shot, sleep, orbit, key, tap, ev }) => {
  const out = { rest: await ev(piv) };
  out.wheelbase = +(out.rest.filter(p => p.hub[2] > 0)[0].hub[2] - out.rest.filter(p => p.hub[2] <= 0)[0].hub[2]).toFixed(4);
  out.calipersOnBody = await ev(`(() => { let n = 0; window.__dbg.body.traverse(o => { if (o.isMesh && o.material.name === 'A45MI_Change_Brake1') n++; }); return n; })()`);
  await orbit(-310, 0); await sleep(900); await shot('side');
  await key('KeyA', 'keyDown'); await sleep(1200); await shot('side-steer'); await key('KeyA', 'keyUp'); await sleep(800);
  await tap('KeyI'); await sleep(600); await key('KeyS', 'keyDown'); await sleep(100); await tap('KeyI'); await sleep(400); await key('KeyS', 'keyUp'); await sleep(3000);
  await key('KeyS', 'keyDown'); await tap('KeyK'); await sleep(500); await key('KeyS', 'keyUp'); await sleep(300);
  await key('KeyW', 'keyDown'); await sleep(4000); await shot('moving');
  out.moving = await ev(piv);
  await key('KeyW', 'keyUp');
  return out;
};
