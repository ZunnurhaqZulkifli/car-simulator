// The MP1 Actros's cab inside (the model has only its shell's black inside and two seat blocks, which prep drops), built
// for prep-actros.mjs in the prepped frame (metres, the tractor's box centred, the ground at y 0, front +z). Left-hand
// drive (+x is the truck's left), by default: the model shows no drive side of its own (no front kerb mirror, steps and
// mirror arms both sides, its seat blocks symmetric, the roof's pipe and aerial say nothing), and MP1s were built
// left-hand drive first. The shell's inside, ray-cast from the eye: sides x ±1.08, back wall z 1.31, roof 2.74 m up
// sloping to the windscreen's top (2.63 at z 2.44); windscreen 1.92-2.61 m up (z 2.63 -> 2.44), door windows
// 1.84-2.50 m, z 1.65-2.50. A short day cab, so the seat backs sit at the back wall: floor 1.30 m, eye 2.40 m (through
// the windscreen's upper part), the cushion 0.75 m under it.
// Shapes: a grey wraparound dash under the windscreen with its centre panel angled to the driver and a hooded binnacle
// in front of him (its face 0.52 x 0.235: the live cluster's 2.27:1), the big 4-spoke wheel (500 mm, the star on its pad)
// flat, a truck's (its column 55° down; the rim's top just under the cluster from the eye), its column, two seats on air-sprung bases, the engine tunnel between them, sun visors, and a
// lining - floor, door cards, pillars, roof, back wall - so looking round never sees out through the shell's inside.
// Returns parts { name, mat: [r, g, b] (linear), metal, rough, pos, nrm, idx }: the wheel's are cabin_steering_N
// (drive.html turns them), the rest cabin_N; WHEEL / EYE / FACE: where the CARS entry's steering numbers come from
export const DRIVER_X = 0.55, WHEEL = { c: [DRIVER_X, 1.88, 2.08], tilt: 55, r: 0.245 }, EYE = [DRIVER_X, 2.40, 1.60];
export const FACE = { c: [DRIVER_X, 2.07, 2.42], w: 0.52, h: 0.235 }; // the binnacle's face: square to the eye

const lin = hex => [hex >> 16, (hex >> 8) & 255, hex & 255].map(v => +((v / 255) ** 2.2).toFixed(4)); // (glTF colours are linear)
const MATS = { dash: [lin(0x4b4f55), 0, 0.8], trim: [lin(0x6a6d70), 0, 0.85], lining: [lin(0xb4b2aa), 0, 0.9], seat: [lin(0x46505e), 0, 0.95],
  wheel: [lin(0x1d1e20), 0, 0.6], chrome: [lin(0xd0d4d8), 1, 0.25], floor: [lin(0x2a2b2d), 0, 0.95], face: [lin(0x0a0a0b), 0, 0.9], panel: [lin(0x2c2e31), 0, 0.7] };

// a little vector kit: frames are [origin, x axis, y axis, z axis] (unit axes), points p -> o + x*px + y*py + z*pz
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
const at = (F, p) => add(add(add(F[0], F[1], p[0]), F[2], p[1]), F[3], p[2]);
const rotX = deg => { const a = deg * Math.PI / 180; return [[1, 0, 0], [0, Math.cos(a), Math.sin(a)], [0, -Math.sin(a), Math.cos(a)]]; }; // (x, y up, z ahead) tipped about x: + leans the top back (away, +z)
const rotY = deg => { const a = deg * Math.PI / 180; return [[Math.cos(a), 0, -Math.sin(a)], [0, 1, 0], [Math.sin(a), 0, Math.cos(a)]]; };
const frame = (o, R = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) => [o, ...R];

function part(name, mat) { return { name, mat, pos: [], nrm: [], idx: [] }; }
function quad(P, a, b, c, d) { // flat, wound outward (a b c d counter-clockwise seen from outside)
  const n = norm(cross(b.map((v, i) => v - a[i]), d.map((v, i) => v - a[i]))), i0 = P.pos.length / 3;
  for (const v of [a, b, c, d]) P.pos.push(...v), P.nrm.push(...n);
  P.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
}
function cuboid(P, F, sx, sy, sz) { // centred on F's origin, sides along its axes
  const c = (i, j, k) => at(F, [i * sx / 2, j * sy / 2, k * sz / 2]);
  quad(P, c(1, -1, -1), c(1, 1, -1), c(1, 1, 1), c(1, -1, 1)); quad(P, c(-1, -1, 1), c(-1, 1, 1), c(-1, 1, -1), c(-1, -1, -1));
  quad(P, c(-1, 1, -1), c(-1, 1, 1), c(1, 1, 1), c(1, 1, -1)); quad(P, c(-1, -1, 1), c(-1, -1, -1), c(1, -1, -1), c(1, -1, 1));
  quad(P, c(-1, -1, 1), c(1, -1, 1), c(1, 1, 1), c(-1, 1, 1)); quad(P, c(1, -1, -1), c(-1, -1, -1), c(-1, 1, -1), c(1, 1, -1));
}
const box = (P, [x0, x1], [y0, y1], [z0, z1]) => cuboid(P, frame([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]), x1 - x0, y1 - y0, z1 - z0);
function cylinder(P, F, r, len, n = 20) { // along F's z from 0 to len, capped
  const ring = (z, k) => { const a = k / n * 2 * Math.PI; return at(F, [r * Math.cos(a), r * Math.sin(a), z]); };
  for (let k = 0; k < n; k++) {
    quad(P, ring(0, k), ring(0, k + 1), ring(len, k + 1), ring(len, k));
    // the caps' wedges
    for (const [z, s] of [[0, -1], [len, 1]]) { const c = at(F, [0, 0, z]), m = F[3].map(v => v * s), j = P.pos.length / 3;
      for (const v of s < 0 ? [c, ring(z, k + 1), ring(z, k)] : [c, ring(z, k), ring(z, k + 1)]) P.pos.push(...v), P.nrm.push(...m);
      P.idx.push(j, j + 1, j + 2); }
  }
}
function torus(P, F, R, r, n = 64, m = 10) { // in F's x-y plane about its origin
  const i0 = P.pos.length / 3;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const a = i / n * 2 * Math.PI, b = j / m * 2 * Math.PI, dir = [Math.cos(a), Math.sin(a), 0];
    const nl = [dir[0] * Math.cos(b), dir[1] * Math.cos(b), Math.sin(b)], p = [dir[0] * (R + r * Math.cos(b)), dir[1] * (R + r * Math.cos(b)), r * Math.sin(b)];
    P.pos.push(...at(F, p)); P.nrm.push(...norm(add(add(F[1].map(v => v * nl[0]), F[2], nl[1]), F[3], nl[2])));
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i0 + i * (m + 1) + j, b = a + m + 1; P.idx.push(a, b, a + 1, a + 1, b, b + 1); }
}

// a door's inside: one panel (x 1.04, z 1.35-2.62, y 1.30-2.68) round the door glass's outline (z, y: measured off
// glass_1, convex) and a reveal out to the glass. Swept round the window's middle: every outline vertex and panel
// corner gets a ray, so both edges are exact
const WIN = [[1.65, 2.03], [1.67, 1.98], [1.72, 1.95], [2.07, 1.90], [2.44, 1.84], [2.50, 1.90], [2.46, 2.15], [2.38, 2.41], [2.35, 2.45], [2.29, 2.48], [1.97, 2.49], [1.72, 2.50], [1.67, 2.48], [1.65, 2.43]];
const DOOR = [[1.35, 1.30], [2.62, 1.30], [2.62, 2.68], [1.35, 2.68]];
function door(P, s) {
  const c = [0, 1].map(a => WIN.reduce((t, p) => t + p[a], 0) / WIN.length);
  const hit = (loop, th) => { const d = [Math.cos(th), Math.sin(th)]; let best = Infinity; // the ray from c at th against a closed loop
    for (let i = 0; i < loop.length; i++) { const p = loop[i], q = loop[(i + 1) % loop.length], e = [q[0] - p[0], q[1] - p[1]], w = [p[0] - c[0], p[1] - c[1]];
      const den = d[0] * e[1] - d[1] * e[0]; if (Math.abs(den) < 1e-12) continue;
      const t = (w[0] * e[1] - w[1] * e[0]) / den, u = (w[0] * d[1] - w[1] * d[0]) / den; if (t > 0 && u >= -1e-9 && u <= 1 + 1e-9) best = Math.min(best, t); }
    return [c[0] + d[0] * best, c[1] + d[1] * best]; };
  const ang = p => Math.atan2(p[1] - c[1], p[0] - c[0]);
  const th = [...new Set([...WIN, ...DOOR].map(ang).map(a => +a.toFixed(9)))].sort((a, b) => a - b);
  const P3 = (x, [z, y]) => [s * x, y, z];
  for (let i = 0; i < th.length; i++) {
    const a = th[i], b = th[(i + 1) % th.length], wa = hit(WIN, a), wb = hit(WIN, b), da = hit(DOOR, a), db = hit(DOOR, b);
    quad(P, P3(1.04, wa), P3(1.04, da), P3(1.04, db), P3(1.04, wb));
    quad(P, P3(1.04, wa), P3(1.04, wb), P3(1.075, wb), P3(1.075, wa));
  }
}

export function cabInterior() {
  const P = {}, get = (k, mat) => (P[k] ??= part(k, mat));
  const lining = get('lining', 'lining'), trim = get('trim', 'trim'), dash = get('dash', 'dash'), floor = get('floor', 'floor'), seat = get('seat', 'seat'), panel = get('panel', 'panel'), face = get('face', 'face');
  // a lining just inside the model's own shell (its inside faces are black; the cab's back wall at z 1.31, its roof at
  // y 2.74 sloping down to the windscreen's top, 2.61 m up at z 2.44, its sides at x ±1.08): floor, tunnel, back wall,
  // roof and its slope, both doors (a panel round the window, a sill under it)
  box(floor, [-1.06, 1.06], [1.26, 1.30], [1.33, 2.62]);
  box(dash, [-0.31, 0.31], [1.30, 1.60], [1.38, 2.22]); // the engine tunnel
  box(lining, [-1.06, 1.06], [1.30, 2.68], [1.33, 1.35]);
  cuboid(lining, frame([0, 2.69, 1.375], rotX(-45)), 2.04, 0.02, 0.07); // (the corner over it, rounded in the shell)
  box(lining, [-1.02, 1.02], [2.70, 2.72], [1.40, 2.00]);
  const slope = rotX(Math.atan2(0.11, 0.43) * 180 / Math.PI), slopeAt = [0, 2.655, 2.215]; // the roof's slope down to the windscreen
  cuboid(lining, frame(slopeAt, slope), 2.04, 0.02, 0.444);
  for (const s of [1, -1]) {
    door(trim, s);
    box(trim, s > 0 ? [0.86, 1.06] : [-1.06, -0.86], [1.30, 1.46], [1.33, 2.62]); // the sill (the shell's floor curves up there)
    box(lining, s > 0 ? [1.0, 1.05] : [-1.05, -1.0], [2.66, 2.71], [1.35, 2.43]); // (the corner over the door)
    box(trim, s > 0 ? [0.97, 1.05] : [-1.05, -0.97], [1.88, 2.60], [2.45, 2.64]); // the A pillar's inside, along the windscreen's edge
    cuboid(trim, [at(frame([s * 0.5, slopeAt[1], slopeAt[2]], slope), [0, -0.025, 0.03]), ...slope], 0.62, 0.02, 0.2); // a sun visor, folded up under the slope
  }
  // the dash: its top under the windscreen, its face, the centre panel angled to the driver; the binnacle
  box(dash, [-1.06, 1.06], [1.80, 1.915], [2.22, 2.64]); // (up to the windscreen's bottom edge)
  box(dash, [-1.06, 1.06], [1.30, 1.80], [2.19, 2.25]);
  cuboid(panel, frame([0.08, 1.60, 2.14], rotY(-24)), 0.44, 0.40, 0.06); // (its switches and radio; turned toward the driver)
  {
    const E = EYE, C = FACE.c, zAx = norm(C.map((v, i) => v - E[i])), xAx = [1, 0, 0], yAx = cross(zAx, xAx); // z away from the eye, y its up
    const F = [C, xAx, yAx, zAx];
    cuboid(dash, [at(F, [0, 0, 0.055]), xAx, yAx, zAx], FACE.w + 0.08, FACE.h + 0.07, 0.10); // the housing behind the face
    quad(face, at(F, [FACE.w / 2, -FACE.h / 2, 0]), at(F, [FACE.w / 2, FACE.h / 2, 0]), at(F, [-FACE.w / 2, FACE.h / 2, 0]), at(F, [-FACE.w / 2, -FACE.h / 2, 0])); // (wound to face the eye)
    cuboid(dash, [at(F, [0, FACE.h / 2 + 0.035, -0.05]), xAx, yAx, zAx], FACE.w + 0.10, 0.025, 0.12); // the hood, over the face, out toward the driver
    for (const s of [1, -1]) cuboid(dash, [at(F, [s * (FACE.w / 2 + 0.045), 0.01, -0.03]), xAx, yAx, zAx], 0.02, FACE.h + 0.05, 0.08); // its cheeks
  }
  // seats (for the model's own two blocks, which prep drops): an air-sprung base, the cushion 0.75 m under the eye, the
  // back leaning 12°, a head rest behind the head
  for (const x of [DRIVER_X, -DRIVER_X]) {
    box(dash, [x - 0.2, x + 0.2], [1.30, 1.55], [1.46, 1.84]);
    box(seat, [x - 0.26, x + 0.26], [1.55, 1.66], [1.40, 1.90]);
    cuboid(seat, frame([x, 2.02, 1.48], rotX(-12)), 0.52, 0.72, 0.12);
    box(seat, [x - 0.15, x + 0.15], [2.40, 2.58], [1.37, 1.47]);
  }
  // the column, out of the dash to the wheel along its axis (static: only what's within the wheel's disc turns)
  const tilt = WHEEL.tilt * Math.PI / 180, up = [0, Math.cos(tilt), Math.sin(tilt)], ax = [0, -Math.sin(tilt), Math.cos(tilt)]; // the rim's up, its axis (away from the driver, down)
  const column = get('column', 'dash');
  cylinder(column, [add(WHEEL.c, ax, 0.07), [1, 0, 0], cross(ax, [1, 0, 0]), ax], 0.045, 0.40);
  // the wheel: rim, four spokes (two at 3 and 9 o'clock dipping a little, two down to the pad), the pad, the star in a ring
  const W = [WHEEL.c, [-1, 0, 0], up, ax.map(v => -v)]; // (its z toward the driver; x to the driver's left keeps it right-handed)
  const rim = get('steering_rim', 'wheel'), spokes = get('steering_spokes', 'wheel'), star = get('steering_star', 'chrome');
  torus(rim, W, WHEEL.r, 0.021, 72, 12);
  for (const deg of [-12, 192, -103, -77]) {
    const a = deg * Math.PI / 180, d = [Math.cos(a), Math.sin(a), 0], mid = (0.07 + WHEEL.r) / 2;
    const o = at(W, [d[0] * mid, d[1] * mid, -0.02]), along = norm(add(W[1].map(v => v * d[0]), W[2], d[1])); // (set back toward the column)
    cuboid(spokes, [o, along, norm(cross(W[3], along)), W[3]], WHEEL.r - 0.07 + 0.02, 0.05, 0.018);
  }
  cylinder(spokes, [at(W, [0, 0, -0.05]), W[1], W[2], W[3]], 0.085, 0.06, 28); // the pad
  torus(star, [at(W, [0, 0, 0.012]), W[1], W[2], W[3]], 0.042, 0.004, 40, 6); // the star's ring
  for (let k = 0; k < 3; k++) { // the three-pointed star: a slim blade from the middle to the ring, every 120°
    const a = (90 + 120 * k) * Math.PI / 180, d = [Math.cos(a), Math.sin(a), 0], along = norm(add(W[1].map(v => v * d[0]), W[2], d[1]));
    cuboid(star, [at(W, [d[0] * 0.021, d[1] * 0.021, 0.012]), along, norm(cross(W[3], along)), W[3]], 0.042, 0.008, 0.006);
  }
  return Object.values(P).map(p => ({ ...p, name: 'cabin_' + p.name, color: MATS[p.mat][0], metal: MATS[p.mat][1], rough: MATS[p.mat][2] }));
}
