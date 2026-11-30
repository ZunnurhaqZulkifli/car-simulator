// Kuantan for drive.html, written into karak.js as `kuantan` by gen.mjs: the town centre's real streets, Sungai Kuantan,
// the coast, its beaches and parks and the buildings along the streets, from OpenStreetMap (fetch.mjs's kuantan.json,
// (c) OpenStreetMap contributors, ODbL), at real size - real east -x, north +z - in the town's own frame about the state
// mosque, which sits at world O. Mostly two to four storeys, a few tall ones where OSM has them; streets two-way (one-way
// pairs as two streets, dual carriageways as their middle)
import fs from 'node:fs';
import * as THREE from './.cache/three.module.js';
import { route, metres } from './osm.mjs';

export const O = [-77700, 42260];
const M = { lat: 3.80794, lon: 103.32801 }; // Masjid Sultan Ahmad Shah
const OSM = process.env.KUANTAN_OSM ?? new URL('./.cache', import.meta.url).pathname, els = JSON.parse(fs.readFileSync(`${OSM}/kuantan.json`)).elements;
const at = ({ lat, lon }) => { const [e, n] = metres(lat, lon, M.lat, M.lon); return [-e, n]; };
const P = (lat, lon) => ({ lat, lon });
const r1 = v => Math.round(v * 10) / 10;
const arc = pts => { const s = [0]; for (let k = 1; k < pts.length; k++) s.push(s[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1])); return s; };
function every(pts, step) { // a polyline resampled every ~step m, its ends kept
  const s = arc(pts), n = Math.max(1, Math.round(s.at(-1) / step)), out = [];
  for (let k = 0, j = 0; k <= n; k++) {
    const v = s.at(-1) * k / n;
    while (j < pts.length - 2 && s[j + 1] < v) j++;
    const t = (v - s[j]) / (s[j + 1] - s[j] || 1);
    out.push([pts[j][0] + (pts[j + 1][0] - pts[j][0]) * t, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * t]);
  }
  return out;
}
const smooth = (pts, r) => pts.map((p, i) => { // ends held
  if (!i || i === pts.length - 1) return p;
  const w = Math.min(r, i, pts.length - 1 - i);
  let x = 0, z = 0;
  for (let k = i - w; k <= i + w; k++) { x += pts[k][0]; z += pts[k][1]; }
  return [x / (2 * w + 1), z / (2 * w + 1)];
});
const nearestOn = (pts, q) => { // the nearest point on a polyline: [x, z, distance, segment, its tangent]
  let best = [0, 0, Infinity, 0, [1, 0]];
  for (let k = 1; k < pts.length; k++) {
    const [ax, az] = pts[k - 1], [bx, bz] = pts[k], dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1, t = Math.min(1, Math.max(0, ((q[0] - ax) * dx + (q[1] - az) * dz) / l));
    const x = ax + dx * t, z = az + dz * t, d = Math.hypot(q[0] - x, q[1] - z);
    if (d < best[2]) best = [x, z, d, k - 1, [dx / Math.sqrt(l), dz / Math.sqrt(l)]];
  }
  return best;
};

// --- the streets: [name, its OSM name, from, to, dual] - each the way along OSM's streets between the two (its own
// named ways preferred), the dual carriageways' two ways' middle. The first is the way in from the LPT (KU joins its start)
const highways = els.filter(e => e.type === 'way' && e.tags?.highway);
const twoWay = highways.map(w => ({ ...w, tags: { ...w.tags, oneway: 'no' } }));
const SPEC = [
  ['Jalan Al-Sultan Abdullah', /Al-Sultan Abdullah/, P(3.8200, 103.3110), P(3.8053, 103.3266), true],
  ['Jalan Tanah Putih - Jalan Mahkota', /Tanah Putih|Mahkota/, P(3.79496, 103.31467), P(3.8126, 103.3333), false],
  ['Jalan Besar', /Jalan Besar|Tanah Putih/, P(3.8008, 103.3233), P(3.8095, 103.3307), false],
  ['Jalan Beserah - Jalan Dato\' Abu Bakar', /Beserah|Abu Bakar|Tanjung Lumpur/, P(3.8210, 103.3322), P(3.7995, 103.3378), true],
  ['Jalan Teluk Sisik - Jalan Telok Cempedak', /Teluk Sisik|Telok Cempedak|Persiaran Teluk Cempedak/, P(3.8129, 103.3337), P(3.8123, 103.3709), true],
  ['Jalan Dato\' Wong Ah Jang', /Wong Ah Jang/, P(3.7952, 103.3152), P(3.8094, 103.3220), true],
  ['Jalan Mat Kilau Utama', /Mat Kilau Utama/, P(3.8068, 103.3201), P(3.8027, 103.3240), false],
  ['Jalan Darat Makbar', /Darat Makbar/, P(3.8093, 103.3166), P(3.8070, 103.3199), false],
  ['Jalan Gambut', /Jalan Gambut/, P(3.8074, 103.3243), P(3.8141, 103.3327), false],
  ['Jalan Tun Ismail', /Jalan Tun Ismail/, P(3.8099, 103.3223), P(3.8166, 103.3321), false],
  ['Jalan Bukit Sekilau', /Bukit Sekilau/, P(3.8205, 103.3229), P(3.8100, 103.32664), false],
  ['Jalan Dato\' Lim Hoe Lek', /Lim Hoe Lek/, P(3.8140, 103.3208), P(3.8210, 103.3247), false],
  ['Jalan Tanjung Api', /Tanjung Api/, P(3.8155, 103.3367), P(3.8099, 103.3470), false],
  ['Jalan Padang Lalang', /Padang Lalang/, P(3.8115, 103.3339), P(3.8125, 103.3378), false],
  ['Jalan Haji Abdul Aziz', /Haji Abdul Aziz/, P(3.8095, 103.3300), P(3.8130, 103.3324), false],
  ['Jalan Masjid', /Jalan Masjid/, P(3.8063, 103.3253), P(3.8067, 103.3281), false],
  ['Jalan Haji Abdul Rahman', /Haji Abdul Rahman/, P(3.8045, 103.3221), P(3.8042, 103.3256), false],
  ['Jalan Padang Golf', /Padang Golf/, P(3.81163, 103.36458), P(3.80277, 103.37035), false], // (by the sea round to Tanjung Tembeling)
];
const lines = SPEC.map(([name, re, from, to, dual]) => { // (a dual carriageway's middle: halfway between its two ways where both run within 25 m)
  const cost = w => re.test(w.tags.name || '') ? 1 : 6, line = (ways, a, b) => every(route(ways, () => true, a, b, cost, 40).map(at), 5);
  let pts = line(twoWay, from, to);
  if (dual) { const a = line(highways, from, to), b = line(highways, to, from); pts = pts.map(p => { const q = nearestOn(a, p), r = nearestOn(b, p); return q[2] < 25 && r[2] < 25 ? [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2] : p; }); }
  if (pts.length < 4) throw new Error(`no way along ${name}`);
  return { name, pts: every(smooth(smooth(every(pts, 5), 3), 3), 8) };
});
// ends onto the street they meet - cut back off its asphalt, then carried on straight up to 120 m to it (OSM's routes
// stop short) if that meets it at more than ~17 degrees, else across to the nearest within 30 m, or ahead within
// 120 m; KU joins the first's start. Then where streets meet: those ends, and where two cross; r: how much further from
// it a street's kerbs and pavements stay off, for one meeting it at a slant
const junctions = [], ends = [];
const slant = (t, u) => Math.max(0.1, Math.abs(t[0] * u[1] - t[1] * u[0])); // sin of the angle between
const reach = s => Math.min(60, Math.max(0, r1(7.5 / s + 4.5 * Math.sqrt(1 - s * s) / s - 9.5)));
const hit = (pts, e, d, len) => { // where the ray from e along d first meets the polyline, within len: [x, z, distance, segment, its tangent]
  let best = null;
  for (let k = 1; k < pts.length; k++) {
    const [ax, az] = pts[k - 1], [bx, bz] = pts[k], sx = bx - ax, sz = bz - az, den = d[0] * sz - d[1] * sx;
    if (!den) continue;
    const t = ((ax - e[0]) * sz - (az - e[1]) * sx) / den, u = ((ax - e[0]) * d[1] - (az - e[1]) * d[0]) / den, l = Math.hypot(sx, sz);
    if (t >= 0 && t <= len && u >= 0 && u <= 1 && (!best || t < best[2])) best = [e[0] + d[0] * t, e[1] + d[1] * t, t, k - 1, [sx / l, sz / l]];
  }
  return best;
};
lines.forEach((l, n) => {
  for (const end of [0, 1]) {
    if (!n && !end) continue;
    const pts = l.pts, others = lines.filter((_, m) => m !== n).map(o => o.pts), tip = () => end ? pts.at(-1) : pts[0];
    while (pts.length > 4 && others.some(o => nearestOn(o, tip())[2] < 15)) end ? pts.pop() : pts.shift(); // (not along another's asphalt: a slant merge is cut back to a fork)
    const e = tip(), prev = end ? pts.at(-2) : pts[1], dl = Math.hypot(e[0] - prev[0], e[1] - prev[1]), d = [(e[0] - prev[0]) / dl, (e[1] - prev[1]) / dl];
    let best = null;
    for (const o of others) { const q = hit(o, e, d, 120); if (q && slant(d, q[4]) > 0.3 && (!best || q[2] < best[2])) best = q; }
    if (!best) for (const o of others) { const q = nearestOn(o, e); if ((q[2] < 30 || (q[2] < 120 && ((q[0] - e[0]) * d[0] + (q[1] - e[1]) * d[1]) / q[2] > 0.3)) && (!best || q[2] < best[2])) best = q; }
    if (!best) { ends.push(e); continue; }
    if (best[2] > 4) { if (end) pts.push([best[0], best[1]]); else pts.unshift([best[0], best[1]]); } // (on to it, or across to it)
    else if (end) pts[pts.length - 1] = [best[0], best[1]]; else pts[0] = [best[0], best[1]];
    const p = [best[0], best[1]];
    const t = [p[0] - prev[0], p[1] - prev[1]], tl = Math.hypot(...t);
    if (!junctions.some(([x, z]) => Math.hypot(x - p[0], z - p[1]) < 3)) junctions.push([p[0], p[1], reach(slant([t[0] / tl, t[1] / tl], best[4]))]);
  }
});
for (let a = 0; a < lines.length; a++) for (let b = a + 1; b < lines.length; b++) { // crossings
  const A = lines[a].pts, B = lines[b].pts;
  for (let i = 1; i < A.length; i++) for (let j = 1; j < B.length; j++) {
    const [p, q] = [A[i - 1], A[i]], [r, s] = [B[j - 1], B[j]], d = (q[0] - p[0]) * (s[1] - r[1]) - (q[1] - p[1]) * (s[0] - r[0]);
    if (!d) continue;
    const t = ((r[0] - p[0]) * (s[1] - r[1]) - (r[1] - p[1]) * (s[0] - r[0])) / d, u = ((r[0] - p[0]) * (q[1] - p[1]) - (r[1] - p[1]) * (q[0] - p[0])) / d;
    if (t < 0 || t > 1 || u < 0 || u > 1) continue;
    const x = p[0] + (q[0] - p[0]) * t, z = p[1] + (q[1] - p[1]) * t;
    if (junctions.some(([jx, jz]) => Math.hypot(jx - x, jz - z) < 12)) continue;
    const ta = [q[0] - p[0], q[1] - p[1]], tb = [s[0] - r[0], s[1] - r[1]], la = Math.hypot(...ta), lb = Math.hypot(...tb);
    junctions.push([x, z, reach(slant([ta[0] / la, ta[1] / la], [tb[0] / lb, tb[1] / lb]))]);
  }
}
// streets closer than their pavements allow away from where they meet (none, with this list)
const near = lines.flatMap((l, n) => l.pts.filter(p => lines.some((o, m) => m !== n && nearestOn(o.pts, p)[2] < 15.5)
  && !junctions.some(([x, z, r]) => Math.hypot(x - p[0], z - p[1]) < 20 + 2 * r)).map(p => `${l.name} @${p.map(Math.round)}`));
if (near.length) console.warn('  Kuantan: streets too close', near.length, near.slice(0, 8));

// --- water: Sungai Kuantan (its multipolygon) and the sea (east of the coastline, out 20 km), the beaches and the parks,
// as triangles, cut to the box round the town (and short of the LPT); a polygon's rings: [outer, ...holes]
const rings = ways => { // joined end to end into closed rings
  const left = ways.map(w => w.map(at)), out = [];
  while (left.length) {
    const ring = left.shift();
    for (let grew = true; grew && Math.hypot(ring[0][0] - ring.at(-1)[0], ring[0][1] - ring.at(-1)[1]) > 0.01;) {
      grew = false;
      for (let k = 0; k < left.length; k++) {
        const w = left[k], e = ring.at(-1), f = Math.hypot(w[0][0] - e[0], w[0][1] - e[1]) < 0.01 ? w : Math.hypot(w.at(-1)[0] - e[0], w.at(-1)[1] - e[1]) < 0.01 ? w.slice().reverse() : null;
        if (f) { ring.push(...f.slice(1)); left.splice(k, 1); grew = true; break; }
      }
    }
    out.push(ring.slice(0, -1));
  }
  return out;
};
const inRing = (ring, [x, z]) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if ((ring[i][1] > z) !== (ring[j][1] > z) && x < (ring[j][0] - ring[i][0]) * (z - ring[i][1]) / (ring[j][1] - ring[i][1]) + ring[i][0]) c = !c; return c; };
function triangles(outers, holes, keep) { // flat [x, z, ...] of every triangle facing up, each cut to keep (a convex [x, z] ring, counter-clockwise)
  const v = [];
  for (const outer of outers) {
    const c = outer.map(([x, z]) => new THREE.Vector2(x, z)), hs = holes.filter(h => inRing(outer, h[0])).map(h => h.map(([x, z]) => new THREE.Vector2(x, z)));
    const faces = THREE.ShapeUtils.triangulateShape(c, hs), pts = [...c, ...hs.flat()].map(p => [p.x, p.y]);
    for (const [a, b, d] of faces) {
      let poly = [pts[a], pts[b], pts[d]];
      for (let k = 0; k < keep.length && poly.length; k++) { // Sutherland-Hodgman, one edge of keep at a time
        const [ex, ez] = keep[k], [fx, fz] = keep[(k + 1) % keep.length], side = ([x, z]) => (fx - ex) * (z - ez) - (fz - ez) * (x - ex), out = [];
        poly.forEach((p, i) => {
          const q = poly[(i + 1) % poly.length], sp = side(p), sq = side(q);
          if (sp >= 0) out.push(p);
          if ((sp >= 0) !== (sq >= 0)) out.push([p[0] + (q[0] - p[0]) * sp / (sp - sq), p[1] + (q[1] - p[1]) * sp / (sp - sq)]);
        });
        poly = out;
      }
      for (let k = 2; k < poly.length; k++) {
        const [p, q, r] = [poly[0], poly[k - 1], poly[k]], up = (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]) > 0;
        v.push(...p, ...(up ? [...q, ...r] : [...r, ...q]));
      }
    }
  }
  return v.map(r1);
}
const box = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const unit = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
const bez = (a, ta, b, tb, k, n) => Array.from({ length: n }, (_, j) => { // n points of a cubic from a (heading ta) to b (heading tb), handles k m
  const t = (j + 1) / n, u = 1 - t, c1 = [a[0] + ta[0] * k, a[1] + ta[1] * k], c2 = [b[0] - tb[0] * k, b[1] - tb[1] * k];
  return [0, 1].map(m => u ** 3 * a[m] + 3 * u * u * t * c1[m] + 3 * u * t * t * c2[m] + t ** 3 * b[m]);
});
export function kuantan(lp) { // lp: the LPT's line, world [x, z] - no water within 900 m of it; KU, the road in, from its end
  const lpLocal = lp.map(([x, z]) => [x - O[0], z - O[1]]), entry = lines[0].pts;
  const ku = bez(lpLocal.at(-1), unit(lpLocal.at(-5), lpLocal.at(-1)), entry[0], unit(entry[0], entry[1]), 900, 16), kuPts = every([lpLocal.at(-1), ...ku], 4);
  const west = Math.min(...lpLocal.filter(([, z]) => z > -4000 && z < 4000).map(([x]) => x)) - 900; // (east is -x: the box stops this far short of the LPT)
  const keep = box(-22000, Math.min(west, 3600), -3600, 3200);
  const river = els.find(e => e.type === 'relation' && e.tags.water === 'river');
  const part = role => rings(river.members.filter(m => m.role === role && m.geometry).map(m => m.geometry));
  const water = triangles(part('outer'), part('inner'), keep);
  // the coastline's ways chained (south to north, the land on their left), out round the sea 20 km east
  const coast = els.filter(e => e.type === 'way' && e.tags?.natural === 'coastline'), chain = [coast.find(w => !coast.some(o => o.nodes.at(-1) === w.nodes[0]))];
  for (let w; (w = coast.find(o => o.nodes[0] === chain.at(-1).nodes.at(-1)));) chain.push(w);
  const shore = chain.flatMap((w, k) => (k ? w.geometry.slice(1) : w.geometry).map(at)), sea = [...shore, [-24000, shore.at(-1)[1]], [-24000, shore[0][1]]];
  const seaTris = triangles([sea], [], box(-22000, 2000, -14000, 14000));
  const polys = test => els.filter(e => e.type === 'way' && test(e.tags || {}) && e.geometry?.length > 3).map(e => e.geometry.slice(0, -1).map(at));
  const sand = triangles(polys(t => t.natural === 'beach'), [], keep), green = triangles(polys(t => /^(park|pitch|stadium)$/.test(t.leisure)), [], keep);
  const wet = [...water, ...seaTris], wetCells = new Map(), big = []; // (point in water: in any of its triangles - by 100 m cell, the big ones always tried)
  for (let t = 0; t < wet.length; t += 6) {
    const xs = [wet[t], wet[t + 2], wet[t + 4]].map(v => Math.floor(v / 100)), zs = [wet[t + 1], wet[t + 3], wet[t + 5]].map(v => Math.floor(v / 100));
    if ((Math.max(...xs) - Math.min(...xs) + 1) * (Math.max(...zs) - Math.min(...zs) + 1) > 400) { big.push(t); continue; }
    for (let a = Math.min(...xs); a <= Math.max(...xs); a++) for (let b = Math.min(...zs); b <= Math.max(...zs); b++) { const k = a + ',' + b; (wetCells.get(k) ?? wetCells.set(k, []).get(k)).push(t); }
  }
  const inTri = (t, [x, z]) => { const [ax, az, bx, bz, cx, cz] = wet.slice(t, t + 6), s = (bx - ax) * (z - az) - (bz - az) * (x - ax), u = (cx - bx) * (z - bz) - (cz - bz) * (x - bx), w = (ax - cx) * (z - cz) - (az - cz) * (x - cx); return (s >= 0 && u >= 0 && w >= 0) || (s <= 0 && u <= 0 && w <= 0); };
  const isWet = p => [...(wetCells.get(Math.floor(p[0] / 100) + ',' + Math.floor(p[1] / 100)) ?? []), ...big].some(t => inTri(t, p));

  // --- heights: flat but for a street over the water - up to 6 m over it, on 5% ramps either side ---
  const streets = lines.map(l => {
    const s = arc(l.pts), wetAt = l.pts.map(isWet), on = s.filter((_, k) => wetAt[k]);
    if (on.length) console.log(`  Kuantan: ${l.name} over the water ${Math.round(on[0])}-${Math.round(on.at(-1))} m of ${Math.round(s.at(-1))}`);
    if (!on.length || on.at(-1) - on[0] < 60) return [l.name, l.pts.map(([x, z]) => [r1(x), 0, r1(z)])];
    const a = on[0] - 20, b = on.at(-1) + 20, ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
    console.log(`  Kuantan: ${l.name} bridges the water ${Math.round(on.at(-1) - on[0])} m`);
    return [l.name, l.pts.map(([x, z], k) => [r1(x), r1(6 * ease((s[k] - a + 120) / 120) * ease((b + 120 - s[k]) / 120)), r1(z)])];
  });

  // --- the places: the mosque (its footprint's middle, its long way, its size), Menara Kuantan 188, the home (44 m off
  // Jalan Tanjung Api on the land side, as the safe house), the town's box and Teluk Cempedak's beach ---
  const way = id => els.find(e => e.type === 'way' && e.id === id), foot = w => w.geometry.slice(0, -1).map(at), mid = f => f.reduce((a, p) => [a[0] + p[0] / f.length, a[1] + p[1] / f.length], [0, 0]);
  const mf = foot(way(498827244)), mc = mid(mf);
  let rot = 0, size = 0;
  for (let a = 0; a < 90; a++) { const t = a * Math.PI / 180, ext = mf.map(([x, z]) => Math.max(Math.abs((x - mc[0]) * Math.cos(t) - (z - mc[1]) * Math.sin(t)), Math.abs((x - mc[0]) * Math.sin(t) + (z - mc[1]) * Math.cos(t)))); const e = Math.max(...ext); if (!size || e < size) { size = e; rot = t; } }
  const tower = mid(foot(way(852794356)));
  const ta = lines.find(l => l.name === 'Jalan Tanjung Api').pts, hk = Math.round(ta.length * 0.62), tdir = [ta[hk + 1][0] - ta[hk - 1][0], ta[hk + 1][1] - ta[hk - 1][1]], tl = Math.hypot(...tdir);
  const L = [tdir[1] / tl, -tdir[0] / tl], side = isWet([ta[hk][0] + L[0] * 60, ta[hk][1] + L[1] * 60]) ? -1 : 1;
  const home = [ta[hk][0] + side * L[0] * 44, ta[hk][1] + side * L[1] * 44, Math.atan2(-side * L[0], -side * L[1])];
  const homeAt = (lx, lz) => [home[0] + lx * Math.cos(home[2]) + lz * Math.sin(home[2]), home[1] - lx * Math.sin(home[2]) + lz * Math.cos(home[2])];


  // --- the buildings: OSM's footprints near the streets, none within 8.5 m of one, on the water, on the mosque's, the
  // tower's or the home's ground. Storeys as tagged (or height / 3.5), else by kind and size - houses one or two,
  // shophouses and shops two to four; a colour (0-7) each. Footprints clockwise (so +x of each edge looking along it is out)
  const cells = new Map(), C = 25;
  for (const l of lines) for (const p of every(l.pts, 2)) { const k = Math.floor(p[0] / C) + ',' + Math.floor(p[1] / C); (cells.get(k) ?? cells.set(k, []).get(k)).push(p); }
  const streetGap = ([x, z], m) => { let d = Infinity; const n = Math.ceil(m / C); for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (const p of cells.get((Math.floor(x / C) + a) + ',' + (Math.floor(z / C) + b)) ?? []) d = Math.min(d, Math.hypot(p[0] - x, p[1] - z)); return d; };
  const hash = id => { let h = id >>> 0; h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32; };
  const TALL = { 'Kompleks Teruntum': 20 }; // (Menara Teruntum, untagged in OSM)
  const homeBox = p => { const dx = p[0] - home[0], dz = p[1] - home[1], lx = dx * Math.cos(home[2]) - dz * Math.sin(home[2]), lz = dx * Math.sin(home[2]) + dz * Math.cos(home[2]); return lx > -10 && lx < 22 && lz > -16 && lz < 48; };
  // --- the places off the streets: fuel stations and a workshop where OSM has them, the beach car park at the end of
  // Jalan Telok Cempedak, the lookout near the end of Jalan Padang Golf. Each a level rectangle straight out from its
  // street (as drive.html lays an apron: from the street's middle, out m deep, along m either way) on a side that's free:
  // dry, no other street in it, no junction or bend along it, flat, off the mosque's, the tower's and the home's ground.
  // [kind, street, x, z, side (1 its left), out, along]; buildings on them left out below
  const SIZE = { fuel: [46, 20], shop: [66, 9], park: [44, 28], view: [32, 20] };
  const rectOf = (kind, q, side, m = 0) => { const [out, along] = SIZE[kind], [fx, fz, , , t] = q, L = [t[1], -t[0]], pts = [];
    for (let o = -m; o <= out + m; o += 4) for (let a = -along - m; a <= along + m; a += 4) pts.push([fx + L[0] * side * o + t[0] * a, fz + L[1] * side * o + t[1] * a, o]);
    return pts; };
  const fits = (kind, n, q, side) => {
    const l = lines[n], [out, along] = SIZE[kind], k = q[3], w = Math.ceil((along + 12) / 8), hd = j => Math.atan2(l.pts[j + 1][1] - l.pts[j][1], l.pts[j + 1][0] - l.pts[j][0]);
    if (k - w < 0 || k + w + 1 >= l.pts.length) return false;
    for (let j = k - w; j <= k + w; j++) { const d = hd(j) - hd(k); if (Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) > 0.25 || streets[n][1][j][1] !== 0) return false; } // (straight and flat along it)
    if (junctions.some(([x, z]) => Math.hypot(x - q[0], z - q[1]) < along + 20) || ends.some(([x, z]) => Math.hypot(x - q[0], z - q[1]) < along + 20)) return false;
    return rectOf(kind, q, side, 3).every(([x, z, o]) => !isWet([x, z]) && !homeBox([x, z]) && Math.hypot(x - mc[0], z - mc[1]) > size * 1.15 + 10 && Math.hypot(x - tower[0], z - tower[1]) > 35
      && lines.every((o2, m) => m === n ? o < 12 || nearestOn(o2.pts, [x, z])[2] > 9 : nearestOn(o2.pts, [x, z])[2] > 9));
  };
  const nearStreet = (p, kind) => lines.flatMap((l, n) => { const q = nearestOn(l.pts, p); if (q[2] > 60) return []; const t = q[4], side = Math.sign((p[0] - q[0]) * t[1] - (p[1] - q[1]) * t[0]) || 1; return fits(kind, n, q, side) ? [[q[2], n, q, side]] : []; }).sort((a, b) => a[0] - b[0])[0];
  const poi = JSON.parse(fs.readFileSync(`${OSM}/kuantan-poi.json`)).elements.map(e => ({ t: e.tags || {}, p: at(e.center ?? e) }));
  const places = [];
  for (const [kind, test, most] of [['fuel', t => t.amenity === 'fuel', 3], ['shop', t => t.amenity === 'car_repair' || t.shop === 'car_repair', 1]]) {
    const found = poi.filter(({ t }) => test(t)).map(({ p }) => nearStreet(p, kind)).filter(Boolean).sort((a, b) => a[0] - b[0]);
    for (const [, n, q, side] of found) if (places.filter(p => p[0] === kind).length < most && places.every(p => Math.hypot(p[2] - q[0], p[3] - q[1]) > 700)) places.push([kind, lines[n].name, r1(q[0]), r1(q[1]), side, ...SIZE[kind]]);
  }
  for (const [kind, re, from] of [['park', /Telok Cempedak/, 50], ['view', /Padang Golf/, 40]]) { // (back from the street's end, the first that fits; the lookout facing the sea)
    const n = lines.findIndex(l => re.test(l.name)), pts = lines[n].pts, s = arc(pts);
    found: for (let k = pts.length - 2; k > 0; k--) if (s.at(-1) - s[k] >= from) {
      const q = nearestOn(pts, pts[k]);
      q[3] = Math.min(k, pts.length - 2); q[4] = unit(pts[q[3]], pts[q[3] + 1]);
      const L = [q[4][1], -q[4][0]], sea = side => isWet([q[0] + L[0] * side * (SIZE[kind][0] + 30), q[1] + L[1] * side * (SIZE[kind][0] + 30)]);
      for (const side of kind === 'view' ? [1, -1].filter(sea) : [1, -1]) if (fits(kind, n, q, side)) { places.push([kind, lines[n].name, r1(q[0]), r1(q[1]), side, ...SIZE[kind]]); break found; }
    }
  }
  console.log(`  Kuantan: places ${places.map(p => p[0] + ' ' + p[1].split(' - ')[0]).join(', ')}`);
  const onSite = p => places.some(([kind, n, x, z, side]) => { const l = lines.find(l => l.name === n), q = nearestOn(l.pts, [x, z]), [out, along] = SIZE[kind], t = q[4], L = [t[1], -t[0]], dx = p[0] - x, dz = p[1] - z;
    const o = (dx * L[0] + dz * L[1]) * side, a = dx * t[0] + dz * t[1]; return o > -4 && o < out + 4 && Math.abs(a) < along + 4; });
  const buildings = [];
  for (const w of els) {
    const t = w.tags || {};
    if (w.type !== 'way' || !t.building || w.geometry.length < 4 || [498827244, 852794356].includes(w.id) || /^(roof|carport|construction|bridge|toilets)$/.test(t.building)) continue;
    let f = foot(w).filter((p, k, a) => Math.hypot(p[0] - a[(k + a.length - 1) % a.length][0], p[1] - a[(k + a.length - 1) % a.length][1]) > 0.6);
    if (f.length < 3) continue;
    const area = f.reduce((a, p, k) => { const q = f[(k + 1) % f.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2, c = mid(f);
    if (Math.abs(area) < 25 || Math.abs(area) > 40000 || streetGap(c, 260) > 250) continue;
    if (f.some(p => streetGap(p, 9) < 8.5) || every([...f, f[0]], 3).some(p => streetGap(p, 9) < 8.5)) continue;
    if (Math.hypot(c[0] - entry[0][0], c[1] - entry[0][1]) < 2800 && every([...f, f[0]], 3).some(p => kuPts.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 13))) continue;
    if (f.some(isWet) || isWet(c) || f.some(homeBox) || onSite(c) || f.some(onSite) || every([...f, f[0]], 3).some(onSite) || Math.hypot(c[0] - mc[0], c[1] - mc[1]) < size * 1.15 + 8 || Math.hypot(c[0] - tower[0], c[1] - tower[1]) < 30) continue;
    if (area > 0) f = f.reverse();
    const h = hash(w.id), A = Math.abs(area), levels = +t['building:levels'] || (t.height ? Math.round(+t.height / 3.5) : 0) || TALL[t.name];
    const storeys = levels ? Math.min(40, levels) : /^(house|detached|residential|semidetached_house|bungalow|hut|shed|garage|kindergarten)$/.test(t.building) ? (h < 0.6 ? 1 : 2)
      : /^(school|hospital|government_office|office|hotel|dormitory|apartments)$/.test(t.building) ? 3 + Math.floor(h * 2) : /^(mosque|church|temple|grandstand|warehouse|industrial|service)$/.test(t.building) ? 1 + Math.floor(h * 2)
      : A < 120 ? 1 + Math.floor(h * 2) : 2 + Math.floor(h * h * 3);
    buildings.push([f.map(([x, z]) => [r1(x), r1(z)]), storeys, Math.floor(hash(w.id + 7) * 8)]);
  }
  if (streetGap(tower, 40) < 28) console.warn('  Kuantan: Menara Kuantan 188 stands within 28 m of a street');
  const all = streets.flatMap(([, p]) => p), core = streets.flatMap(([n, p]) => /Telok Cempedak/.test(n) ? p.filter(([x]) => x > -2600) : p);
  const bound = ps => [Math.min(...ps.map(p => p[0])), Math.max(...ps.map(p => p[0])), Math.min(...ps.map(p => p[2])), Math.max(...ps.map(p => p[2]))].map(Math.round);
  const beach = streets.find(([n]) => /Telok Cempedak/.test(n))[1].at(-1);
  console.log(`  Kuantan: ${streets.length} streets ${Math.round(lines.reduce((a, l) => a + arc(l.pts).at(-1), 0))} m, ${junctions.length} junctions, ${ends.length} dead ends, ${buildings.length} buildings (${buildings.filter(b => b[1] >= 8).length} of 8+ storeys), water ${water.length / 6} + sea ${seaTris.length / 6} triangles`);
  return {
    o: O, ku: ku.map(p => p.map(r1)), streets, junctions: [...junctions.map(([x, z, r]) => [r1(x), r1(z), r]), ...ends.map(([x, z]) => [r1(x), r1(z), 0])], water: [...water, ...seaTris], sand, green, buildings,
    mosque: [r1(mc[0]), r1(mc[1]), +rot.toFixed(3), r1(size)], tower: tower.map(r1), home: [r1(home[0]), r1(home[1]), +home[2].toFixed(4)], drive: homeAt(0, 44).map(r1), places,
    core: bound(core), beach: [r1(beach[0]), r1(beach[2]), ...bound(all.filter(([x]) => x < beach[0] + 900))],
  };
}
