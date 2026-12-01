// A town on the Johor run for drive.html (gen.mjs writes each into johor.js's `towns`): its real streets, water (rivers,
// ponds and the sea), parks and beaches, the buildings along the streets and its landmarks, from OpenStreetMap (fetch.mjs,
// (c) OpenStreetMap contributors, ODbL), at real size - real east -x, north +z - in the town's own frame about its middle
// M. As Kuantan (tools/karak/town.mjs): streets two-way (one-way pairs as two streets, dual carriageways as their middle),
// mostly low buildings, tall ones only where OSM has them, fuel stations and a workshop where OSM has them by a street
import fs from 'node:fs';
import { route, metres } from '../karak/osm.mjs';
import { r1, arc, every, smooth, nearestOn, slant, reach, hit, rings, inRing, triangles, box, unit } from '../karak/town-lib.mjs';

const CACHE = process.env.JOHOR_OSM ?? new URL('./.cache', import.meta.url).pathname;
const POI = JSON.parse(fs.readFileSync(`${CACHE}/poi.json`)).elements;
const hash = id => { let h = id >>> 0; h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32; };
const mid = f => f.reduce((a, p) => [a[0] + p[0] / f.length, a[1] + p[1] / f.length], [0, 0]);

// cfg: { name, file, M ({lat, lon}), spec ([name, OSM name, from, to, dual]: the first the way in), sea ({lat, lon} in the
// sea, or none), keep ([x0, x1, z0, z1], m about M: water and parks cut to it), colour ({osm id: palette index}), tall
// ({osm id: storeys}), skip ([osm ids] drawn as landmarks instead), marks (at => {name: [x, z, ...]}: the landmarks),
// avoid ([[x, z, r]]: no places there), link ([x, z] local: the road in, no buildings on it) }
export function town(cfg) {
  const els = JSON.parse(fs.readFileSync(`${CACHE}/${cfg.file}`)).elements;
  const at = ({ lat, lon }) => { const [e, n] = metres(lat, lon, cfg.M.lat, cfg.M.lon); return [-e, n]; };
  const highways = els.filter(e => e.type === 'way' && e.tags?.highway && e.geometry);
  const twoWay = highways.map(w => ({ ...w, tags: { ...w.tags, oneway: 'no' } }));
  // --- the streets, each the way along OSM's between its two ends (its own named ways preferred; a dual carriageway
  // halfway between its two ways where both run within 25 m), then smoothed
  const unspur = pts => { // (a way out and back the route took - into a cul-de-sac on the street's own name - cut out)
    for (let i = 0; i < pts.length; i++) for (let j = Math.min(pts.length - 1, i + 30); j > i + 2; j--) if (Math.hypot(pts[j][0] - pts[i][0], pts[j][1] - pts[i][1]) < 4) { pts.splice(i + 1, j - i); break; }
    return pts; };
  const lines = cfg.spec.map(([name, re, from, to, dual, upTo]) => { // (upTo: m, where it stops short of `to`)
    const cost = w => re.test(w.tags.name || '') ? 1 : 6, line = (ways, a, b) => { const r = route(ways, () => true, a, b, cost, 40).map(at); if (r.length < 2) throw new Error(`${cfg.name}: no way along ${name}`); return unspur(every(r, 5)); };
    let pts = Array.isArray(from) ? every(from.map(at), 5) : line(twoWay, from, to); // (from: a list of points, a street drawn through them)
    if (dual) { const a = line(highways, from, to), b = line(highways, to, from); pts = pts.map(p => { const q = nearestOn(a, p), r = nearestOn(b, p); return q[2] < 25 && r[2] < 25 ? [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2] : p; }); }
    if (upTo) { const s = arc(pts); pts = pts.filter((_, k) => s[k] <= upTo); }
    if (pts.length < 4) throw new Error(`${cfg.name}: no way along ${name}`);
    return { name, pts: every(smooth(smooth(every(pts, 5), 3), 3), 8) };
  });
  // ends onto the street they meet (as Kuantan's: cut back off its asphalt, carried on up to 120 m to it, or across to the
  // nearest within 30 m), the way in's start left where the road in joins it; then where streets meet and cross
  const junctions = [], ends = [];
  lines.forEach((l, n) => {
    for (const end of [0, 1]) {
      if (!n && !end) continue;
      const pts = l.pts, others = lines.filter((_, m) => m !== n).map(o => o.pts), tip = () => end ? pts.at(-1) : pts[0];
      while (pts.length > 4 && others.some(o => nearestOn(o, tip())[2] < 15)) end ? pts.pop() : pts.shift();
      const e = tip(), prev = end ? pts.at(-2) : pts[1], dl = Math.hypot(e[0] - prev[0], e[1] - prev[1]), d = [(e[0] - prev[0]) / dl, (e[1] - prev[1]) / dl];
      let best = null;
      for (const o of others) { const q = hit(o, e, d, 120); if (q && slant(d, q[4]) > 0.3 && (!best || q[2] < best[2])) best = q; }
      if (!best) for (const o of others) { const q = nearestOn(o, e), ahead = ((q[0] - e[0]) * d[0] + (q[1] - e[1]) * d[1]) / Math.max(q[2], 1e-6); if (((q[2] < 30 && ahead > -0.2) || (q[2] < 120 && ahead > 0.3)) && (!best || q[2] < best[2])) best = q; } // (not back over itself)
      if (!best) { ends.push(e); continue; }
      if (best[2] > 4) { if (end) pts.push([best[0], best[1]]); else pts.unshift([best[0], best[1]]); }
      else if (end) pts[pts.length - 1] = [best[0], best[1]]; else pts[0] = [best[0], best[1]];
      const p = [best[0], best[1]], t = [p[0] - prev[0], p[1] - prev[1]], tl = Math.hypot(...t);
      if (!junctions.some(([x, z]) => Math.hypot(x - p[0], z - p[1]) < 3)) junctions.push([p[0], p[1], reach(slant([t[0] / tl, t[1] / tl], best[4]))]);
    }
  });
  for (let a = 0; a < lines.length; a++) for (let b = a + 1; b < lines.length; b++) {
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
  const near = lines.flatMap((l, n) => l.pts.filter(p => lines.some((o, m) => m !== n && nearestOn(o.pts, p)[2] < 15.5)
    && !junctions.some(([x, z, r]) => Math.hypot(x - p[0], z - p[1]) < 20 + 2 * r)).map(p => `${l.name} @${p.map(Math.round)}`));
  if (near.length) console.warn(`  ${cfg.name}: streets too close`, near.length, near.slice(0, 6));

  // --- water: rivers and ponds (OSM's water polygons) and the sea (its side of the coastline, out to the box), the
  // beaches and parks, as triangles cut to the box
  const keep = box(...cfg.keep), [x0, x1, z0, z1] = cfg.keep;
  const polys = test => els.filter(e => e.type === 'way' && test(e.tags || {}) && e.geometry?.length > 3).map(e => e.geometry.slice(0, -1).map(at));
  const rels = els.filter(e => e.type === 'relation' && e.tags?.natural === 'water');
  const relPart = role => rels.flatMap(r => rings(r.members.filter(m => m.role === role && m.geometry).map(m => m.geometry), at));
  const lakes = [...relPart('outer'), ...polys(t => t.natural === 'water' || t.waterway === 'riverbank')];
  const water = triangles(lakes, relPart('inner'), keep);
  let seaTris = [];
  if (cfg.sea) { // the coastline's ways chained end to end; the longest chain through the box closed round the box on the sea's side
    const coast = els.filter(e => e.type === 'way' && e.tags?.natural === 'coastline'), left = [...coast], chains = [];
    while (left.length) {
      const c = [left.shift()];
      for (let grew = true; grew;) { grew = false; for (let k = 0; k < left.length; k++) { const w = left[k]; if (w.nodes[0] === c.at(-1).nodes.at(-1)) { c.push(w); left.splice(k, 1); grew = true; break; } if (w.nodes.at(-1) === c[0].nodes[0]) { c.unshift(w); left.splice(k, 1); grew = true; break; } } }
      chains.push({ pts: c.flatMap((w, k) => (k ? w.geometry.slice(1) : w.geometry).map(at)), closed: c[0].nodes[0] === c.at(-1).nodes.at(-1) });
    }
    // the town's own coast (the nearest long chain - not the far shore's), closed far out towards the sea point; its
    // islands (closed chains) left out of it
    const sp = at(cfg.sea), v = unit([0, 0], sp), far = 60000;
    const main = chains.filter(c => !c.closed && arc(c.pts).at(-1) > 2000).sort((a, b) => Math.min(...a.pts.map(p => Math.hypot(...p))) - Math.min(...b.pts.map(p => Math.hypot(...p))))[0];
    const islands = chains.filter(c => c.closed && c.pts.some(([x, z]) => x > x0 && x < x1 && z > z0 && z < z1)).map(c => c.pts.slice(0, -1));
    if (main) {
      const poly = [...main.pts, [main.pts.at(-1)[0] + v[0] * far, main.pts.at(-1)[1] + v[1] * far], [main.pts[0][0] + v[0] * far, main.pts[0][1] + v[1] * far]];
      if (inRing(poly, sp)) seaTris = triangles([poly], islands, keep); else console.warn(`  ${cfg.name}: its coast closed out to sea doesn't hold its sea point`);
    }
  }
  const wet = [...water, ...seaTris], wetCells = new Map(), big = [];
  for (let t = 0; t < wet.length; t += 6) {
    const xs = [wet[t], wet[t + 2], wet[t + 4]].map(v => Math.floor(v / 100)), zs = [wet[t + 1], wet[t + 3], wet[t + 5]].map(v => Math.floor(v / 100));
    if ((Math.max(...xs) - Math.min(...xs) + 1) * (Math.max(...zs) - Math.min(...zs) + 1) > 400) { big.push(t); continue; }
    for (let a = Math.min(...xs); a <= Math.max(...xs); a++) for (let b = Math.min(...zs); b <= Math.max(...zs); b++) { const k = a + ',' + b; (wetCells.get(k) ?? wetCells.set(k, []).get(k)).push(t); }
  }
  const inTri = (t, [x, z]) => { const [ax, az, bx, bz, cx, cz] = wet.slice(t, t + 6), s = (bx - ax) * (z - az) - (bz - az) * (x - ax), u = (cx - bx) * (z - bz) - (cz - bz) * (x - bx), w = (ax - cx) * (z - cz) - (az - cz) * (x - cx); return (s >= 0 && u >= 0 && w >= 0) || (s <= 0 && u <= 0 && w <= 0); };
  const isWet = p => [...(wetCells.get(Math.floor(p[0] / 100) + ',' + Math.floor(p[1] / 100)) ?? []), ...big].some(t => inTri(t, p));
  const dry = list => list.filter(f => !isWet(mid(f))); // (none out at sea: the far shore's parks)
  const sand = triangles(polys(t => t.natural === 'beach'), [], keep), green = triangles(dry(polys(t => /^(park|pitch|stadium|garden)$/.test(t.leisure) || t.landuse === 'grass')), [], keep);

  // --- heights: flat but for a street over water for 60 m or more - up to 6 m over it, on 5% ramps either side
  const streets = lines.map(l => {
    const s = arc(l.pts), on = s.filter((_, k) => isWet(l.pts[k]));
    if (!on.length || on.at(-1) - on[0] < 60 || cfg.embank?.includes(l.name)) return [l.name, l.pts.map(([x, z]) => [r1(x), 0, r1(z)])]; // (an embankment's at the land's level)
    const a = on[0] - 20, b = on.at(-1) + 20, ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
    console.log(`  ${cfg.name}: ${l.name} bridges the water ${Math.round(on.at(-1) - on[0])} m`);
    return [l.name, l.pts.map(([x, z], k) => [r1(x), r1(6 * ease((s[k] - a + 120) / 120) * ease((b + 120 - s[k]) / 120)), r1(z)])];
  });

  // --- the landmarks (cfg.marks: OSM footprints found by id, or their middles), and the ground they stand on
  const way = id => els.find(e => e.type === 'way' && e.id === id), foot = w => w.geometry.slice(0, -1).map(at);
  const named = re => els.find(e => e.type === 'way' && e.tags?.building && re.test(e.tags.name || ''));
  const marks = cfg.marks ? cfg.marks({ at, way, named, foot, mid, lines, isWet }) : {};
  const taken = [...(cfg.avoid ?? []), ...Object.values(marks).filter(m => m.clear).map(m => [m.at[0], m.at[1], m.clear])];
  const onMark = (p, m = 0) => taken.some(([x, z, r]) => Math.hypot(p[0] - x, p[1] - z) < r + m);

  // --- the places off the streets: fuel stations and a workshop where OSM has them (as Kuantan's: a level rectangle out
  // from its street on a free side - dry, no other street in it, no junction or bend along it, flat, off the landmarks)
  const cells = new Map(), CELL = 25;
  for (const l of lines) for (const p of every(l.pts, 2)) { const k = Math.floor(p[0] / CELL) + ',' + Math.floor(p[1] / CELL); (cells.get(k) ?? cells.set(k, []).get(k)).push(p); }
  const streetGap = ([x, z], m) => { let d = Infinity; const n = Math.ceil(m / CELL); for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (const p of cells.get((Math.floor(x / CELL) + a) + ',' + (Math.floor(z / CELL) + b)) ?? []) d = Math.min(d, Math.hypot(p[0] - x, p[1] - z)); return d; };
  const SIZE = { fuel: [46, 20], shop: [66, 9] };
  const rectOf = (kind, q, side, m = 0) => { const [out, along] = SIZE[kind], [fx, fz, , , t] = q, L = [t[1], -t[0]], pts = [];
    for (let o = -m; o <= out + m; o += 4) for (let a = -along - m; a <= along + m; a += 4) pts.push([fx + L[0] * side * o + t[0] * a, fz + L[1] * side * o + t[1] * a, o]);
    return pts; };
  const fits = (kind, n, q, side) => {
    const l = lines[n], [, along] = SIZE[kind], k = q[3], w = Math.ceil((along + 12) / 8), hd = j => Math.atan2(l.pts[j + 1][1] - l.pts[j][1], l.pts[j + 1][0] - l.pts[j][0]);
    if (!n || k - w < 0 || k + w + 1 >= l.pts.length) return false; // (not on the way in: the road in's traffic comes in there)
    for (let j = k - w; j <= k + w; j++) { const d = hd(j) - hd(k); if (Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) > 0.25 || streets[n][1][j][1] !== 0) return false; }
    if ([...junctions, ...ends].some(([x, z]) => Math.hypot(x - q[0], z - q[1]) < along + 20)) return false;
    return rectOf(kind, q, side, 3).every(([x, z, o]) => !isWet([x, z]) && !onMark([x, z], 6) && lines.every((o2, m) => m === n ? o < 12 || nearestOn(o2.pts, [x, z])[2] > 9 : nearestOn(o2.pts, [x, z])[2] > 9));
  };
  const nearStreet = (p, kind) => lines.flatMap((l, n) => { const q = nearestOn(l.pts, p); if (q[2] > 60) return []; const t = q[4], side = Math.sign((p[0] - q[0]) * t[1] - (p[1] - q[1]) * t[0]) || 1; return fits(kind, n, q, side) ? [[q[2], n, q, side]] : []; }).sort((a, b) => a[0] - b[0])[0];
  const poi = POI.map(e => ({ t: e.tags || {}, p: at(e.center ?? e) })).filter(({ p }) => p[0] > x0 && p[0] < x1 && p[1] > z0 && p[1] < z1);
  const places = [];
  for (const [kind, test, most] of [['fuel', t => t.amenity === 'fuel', 3], ['shop', t => t.amenity === 'car_repair' || t.shop === 'car_repair' || t.shop === 'tyres', 1]]) {
    const found = poi.filter(({ t }) => test(t)).map(({ p }) => nearStreet(p, kind)).filter(Boolean).sort((a, b) => a[0] - b[0]);
    for (const [, n, q, side] of found) if (places.filter(p => p[0] === kind).length < most && places.every(p => Math.hypot(p[2] - q[0], p[3] - q[1]) > 500)) places.push([kind, lines[n].name, r1(q[0]), r1(q[1]), side, ...SIZE[kind]]);
  }
  console.log(`  ${cfg.name}: places ${places.map(p => p[0] + ' ' + p[1].split(' - ')[0]).join(', ')}`);
  const onSite = p => places.some(([kind, n, x, z, side]) => { const l = lines.find(l => l.name === n), q = nearestOn(l.pts, [x, z]), [out, along] = SIZE[kind], t = q[4], L = [t[1], -t[0]], dx = p[0] - x, dz = p[1] - z;
    const o = (dx * L[0] + dz * L[1]) * side, a = dx * t[0] + dz * t[1]; return (o > -4 && o < out + 4 && Math.abs(a) < along + 4) || (kind === 'fuel' && o > 5 && o < 18 && Math.abs(a) < 85); }); // (and a fuel station's tanker bay beside its street, either way along)

  // --- the buildings: OSM's footprints near the streets, none within 8.5 m of one, on the water, on a landmark's ground or
  // a place, or by the road in. Storeys as tagged (or height / 3.5; cfg.tall), else by kind and size; a colour (0-7, or
  // cfg.colour's). Footprints clockwise
  const link = cfg.link ?? [], skip = new Set([...(cfg.skip ?? []), ...Object.values(marks).flatMap(m => m.id ? [m.id] : [])]), buildings = [];
  for (const w of els) {
    const t = w.tags || {};
    if (w.type !== 'way' || !t.building || !w.geometry || w.geometry.length < 4 || skip.has(w.id) || /^(roof|carport|construction|bridge|toilets)$/.test(t.building)) continue;
    let f = foot(w).filter((p, k, a) => Math.hypot(p[0] - a[(k + a.length - 1) % a.length][0], p[1] - a[(k + a.length - 1) % a.length][1]) > 0.6);
    if (f.length < 3) continue;
    const area = f.reduce((a, p, k) => { const q = f[(k + 1) % f.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2, c = mid(f), edge = every([...f, f[0]], 3);
    if (Math.abs(area) < 25 || Math.abs(area) > 40000 || c[0] < x0 || c[0] > x1 || c[1] < z0 || c[1] > z1 || streetGap(c, 260) > 250) continue;
    if (f.some(p => streetGap(p, 9) < 8.5) || edge.some(p => streetGap(p, 9) < 8.5)) continue;
    if (link.length && edge.some(p => link.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 14))) continue;
    if (f.some(isWet) || isWet(c) || onMark(c, 4) || f.some(p => onMark(p, 4)) || onSite(c) || f.some(onSite) || edge.some(onSite)) continue;
    if (area > 0) f = f.reverse();
    const h = hash(w.id), A = Math.abs(area), levels = cfg.tall?.[w.id] || +t['building:levels'] || (t.height ? Math.round(+t.height / 3.5) : 0);
    const storeys = levels ? Math.min(45, levels) : /^(house|detached|residential|semidetached_house|terrace|bungalow|hut|shed|garage|kindergarten)$/.test(t.building) ? (h < 0.6 ? 1 : 2)
      : /^(school|hospital|government_office|office|hotel|dormitory|apartments|public)$/.test(t.building) ? 3 + Math.floor(h * 2) : /^(mosque|church|chapel|temple|ruins|grandstand|warehouse|industrial|service)$/.test(t.building) ? 1 + Math.floor(h * 2)
      : A < 120 ? 1 + Math.floor(h * 2) : 2 + Math.floor(h * h * 3);
    buildings.push([f.map(([x, z]) => [r1(x), r1(z)]), storeys, cfg.colour?.[w.id] ?? Math.floor(hash(w.id + 7) * 8)]);
  }
  const all = streets.flatMap(([, p]) => p), bound = ps => [Math.min(...ps.map(p => p[0])), Math.max(...ps.map(p => p[0])), Math.min(...ps.map(p => p[2])), Math.max(...ps.map(p => p[2]))].map(Math.round);
  console.log(`  ${cfg.name}: ${streets.length} streets ${Math.round(lines.reduce((a, l) => a + arc(l.pts).at(-1), 0))} m, ${junctions.length} junctions, ${ends.length} dead ends, ${buildings.length} buildings (${buildings.filter(b => b[1] >= 8).length} of 8+ storeys), water ${water.length / 6} + sea ${seaTris.length / 6} triangles`);
  return {
    streets, junctions: [...junctions.map(([x, z, r]) => [r1(x), r1(z), r]), ...ends.map(([x, z]) => [r1(x), r1(z), 0])], water: [...water, ...seaTris], sand, green, buildings, places,
    marks: Object.fromEntries(Object.entries(marks).map(([k, { clear, id, ...m }]) => [k, { ...m, at: m.at.map(r1) }])), core: bound(all),
  };
}
