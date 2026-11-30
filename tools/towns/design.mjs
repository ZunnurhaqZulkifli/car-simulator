// node design.mjs <drive.html> [out.svg] - the base world's towns as drive.html plans and bends them (its townOf / bender /
// townPlan code and town tables, lifted from the file and run here): per town the largest move, the stretch range (the
// bend's Jacobian columns: under ~0.75 squeezes blocks), the shear at crossings, the tightest bend of its ring and of its
// streets (m, at), how far a pin moved (fixed ones: 0) and the blocks' side lengths; with out.svg, the bent streets,
// their nodes (yellow) and pins (red fixed, blue float). ImprovedNoise comes from three's CDN (the page's version)
import fs from 'node:fs';

const [file, svgOut] = process.argv.slice(2);
// (drive.html's code is in its modules now - js/drive/**, docs/DRIVE-MODULES.md: they're read as one text)
const all = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(f => f.isDirectory() ? all(`${d}/${f.name}`) : f.name.endsWith('.js') ? [fs.readFileSync(`${d}/${f.name}`, 'utf8')] : []);
const page = fs.readFileSync(file, 'utf8'), mods = file.replace(/[^/]*$/, '') + 'js/drive';
const src = page.includes('const townOf') || !fs.existsSync(mods) ? page : page + all(mods).join('\n'); // (the page for three's version)
const stmt = name => { // the whole `const name ...;` statement
  const at = src.indexOf(`const ${name}`);
  if (at < 0) throw new Error('missing ' + name);
  let depth = 0, q = null;
  for (let i = at; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; }
    if (c === '/' && src[i + 1] === '/') { i = src.indexOf('\n', i); continue; } // (a comment: its apostrophes aren't quotes)
    if (c === "'"|| c === '"' || c === '`') q = c;
    else if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) depth--;
    else if (c === ';' && !depth) return src.slice(at, i + 1);
  }
};
const version = src.match(/three@([\d.]+)/)[1];
const noiseSrc = (await (await fetch(`https://cdn.jsdelivr.net/npm/three@${version}/examples/jsm/math/ImprovedNoise.js`)).text())
  .replace(/import \{ MathUtils \} from 'three';/, 'const MathUtils = { lerp: (x, y, t) => (1 - t) * x + t * y };');
const { ImprovedNoise } = await import('data:text/javascript,' + encodeURIComponent(noiseSrc));
const THREE = { MathUtils: { smoothstep: (x, a, b) => x <= a ? 0 : x >= b ? 1 : ((x - a) / (b - a)) ** 2 * (3 - 2 * (x - a) / (b - a)) } };
const code = ['townNoise', 'bender', 'densify', 'townPlan', 'townOf', 'STREET_X', 'RING_R', 'ROUND0', 'CITY_T', 'X2', 'MID', 'SOUTH', 'X4', 'WEST'].filter(n => n !== 'ROUND0' || src.includes('const ROUND0')).map(stmt).join('\n'); // (ROUND0: its own statement in roads/city.js)
const T = new Function('THREE', 'ImprovedNoise', code + '\nreturn { City: CITY_T, Midtown: MID, Southgate: SOUTH, Westhaven: WEST, densify };')(THREE, ImprovedNoise);
const { densify } = T;
const pinsOf = name => [...stmt({ City: 'CITY_T', Midtown: 'MID', Southgate: 'SOUTH', Westhaven: 'WEST' }[name]).matchAll(/\[(-?[\d.]+), (-?[\d.]+), ([\d.]+), ([\d.]+)(, 1)?\]/g)].map(m => [+m[1], +m[2], +m[3], +m[4], !!m[5]]);
const svg = [];
let oy = 0;
for (const name of ['City', 'Midtown', 'Southgate', 'Westhaven']) {
  const { X, Z, plan, bend, r: R = 80 } = T[name];
  let maxD = 0, sMin = 9, sMax = 0, shear = 0;
  for (let x = X[0] - 50; x <= X.at(-1) + 50; x += 10) for (let z = Z[0] - 50; z <= Z.at(-1) + 50; z += 10) {
    const [a, b] = bend(x, z), [ax, az] = bend(x + 1, z), [bx, bz] = bend(x, z + 1), s1 = Math.hypot(ax - a, az - b), s2 = Math.hypot(bx - a, bz - b);
    maxD = Math.max(maxD, Math.hypot(a - x, b - z)); sMin = Math.min(sMin, s1, s2); sMax = Math.max(sMax, s1, s2);
    shear = Math.max(shear, Math.abs(Math.acos(((ax - a) * (bx - a) + (az - b) * (bz - b)) / s1 / s2) * 180 / Math.PI - 90));
  }
  const ring = [[X[0] + R, Z[0]], [X.at(-1) - R, Z[0]], [X.at(-1), Z[0] + R], [X.at(-1), Z.at(-1) - R], [X.at(-1) - R, Z.at(-1)], [X[0] + R, Z.at(-1)], [X[0], Z.at(-1) - R], [X[0], Z[0] + R]];
  const ringPts = [0, 1, 2, 3].flatMap(c => { // its corners' arcs and the straights between, every ~5 m
    const [cx, cz] = [[X[0] + R, Z[0] + R], [X.at(-1) - R, Z[0] + R], [X.at(-1) - R, Z.at(-1) - R], [X[0] + R, Z.at(-1) - R]][c], a0 = [Math.PI, 1.5 * Math.PI, 0, Math.PI / 2][c];
    return [...Array.from({ length: 20 }, (_, k) => [cx + R * Math.cos(a0 + k * Math.PI / 40), cz + R * Math.sin(a0 + k * Math.PI / 40)]), ...densify([ring[[0, 2, 4, 6][c]], ring[[1, 3, 5, 7][c]]], 5).slice(0, -1)];
  });
  const streets = [{ pts: ringPts.map(p => bend(...p)), closed: true }, ...plan.lines.map(l => ({ pts: densify(l, 5).map(p => bend(...p)) }))];
  const tight = list => list.reduce((m, { pts }) => {
    for (let i = 2; i < pts.length - 2; i++) {
      const [a, b, c] = [pts[i - 2], pts[i], pts[i + 2]];
      let t = Math.abs(Math.atan2(c[0] - b[0], c[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1])); if (t > Math.PI) t = 2 * Math.PI - t;
      const r = Math.hypot(c[0] - a[0], c[1] - a[1]) / 2 / Math.max(t, 1e-6);
      if (r < m[0]) m = [Math.round(r), Math.round(b[0]), Math.round(b[1])];
    }
    return m;
  }, [Infinity]);
  const pins = pinsOf(name), lens = [];
  for (let k = 0; k < X.length - 1; k++) for (let j = 0; j < Z.length - 1; j++) {
    const [x0, x1, z0, z1] = plan.block(k, j), c = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(p => bend(...p));
    for (let e = 0; e < 4; e++) lens.push(Math.hypot(c[e][0] - c[(e + 1) % 4][0], c[e][1] - c[(e + 1) % 4][1]));
  }
  console.log(name.padEnd(10), JSON.stringify({ maxMove: Math.round(maxD), stretch: [+sMin.toFixed(2), +sMax.toFixed(2)], shearDeg: Math.round(shear),
    tightestRing: tight(streets.slice(0, 1)), tightestStreet: tight(streets.slice(1)), fixedPinMoved: Math.max(0, ...pins.filter(p => !p[4]).map(([x, z]) => Math.hypot(bend(x, z)[0] - x, bend(x, z)[1] - z))),
    blockSides: [Math.round(Math.min(...lens)), Math.round(Math.max(...lens))], nodes: plan.nodes.length, streets: plan.lines.length + 1 }));
  if (!svgOut) continue;
  const x0 = X[0] - 120, z0 = Z[0] - 120, W = X.at(-1) - X[0] + 240, H = Z.at(-1) - Z[0] + 240, s = 700 / Math.max(W, H);
  const xy = ([x, z]) => `${((x0 + W - x) * s).toFixed(1)},${((z0 + H - z) * s).toFixed(1)}`; // north up, +x left (the mini map's way)
  svg.push(`<g transform="translate(10,${oy + 30})"><text x="0" y="-8" font-size="16">${name}</text><rect width="${W * s}" height="${H * s}" fill="#e6efe0"/>`);
  for (const { pts, closed } of streets) svg.push(`<${closed ? 'polygon' : 'polyline'} fill="none" stroke="#444" stroke-width="${15 * s}" stroke-linejoin="round" points="${pts.map(xy).join(' ')}"/>`);
  for (const p of plan.nodes) { const [cx, cy] = xy(bend(...p)).split(','); svg.push(`<circle cx="${cx}" cy="${cy}" r="2.5" fill="#fc0"/>`); }
  for (const [px, pz, r0, , f] of pins) { const [cx, cy] = xy([px, pz]).split(','); svg.push(`<circle cx="${cx}" cy="${cy}" r="${Math.max(3, r0 * s)}" fill="none" stroke="${f ? 'blue' : 'red'}"/>`); }
  svg.push('</g>');
  oy += H * s + 50;
}
if (svgOut) fs.writeFileSync(svgOut, `<svg xmlns="http://www.w3.org/2000/svg" width="730" height="${oy}"><rect width="100%" height="100%" fill="#fff"/>${svg.join('')}</svg>`);
