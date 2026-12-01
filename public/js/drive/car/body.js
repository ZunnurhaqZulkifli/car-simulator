// car/body.js - the car: its groups (car, body), materials, the stand-in X1 built from primitives until the model loads, the cabin, wheels, the dash anchor. Uses: render, config, three.
import '../world/country.js'; // (after the country's world, as when drive.html was one script)
import * as THREE from 'three';
import { CAR } from '../config.js';
import { env, scene } from '../render.js';
// BMW X1 xDrive20d (E84) from primitives at real size: 4.45 m long, 1.80 wide, 1.55 tall.
// Origin is mid-wheelbase on the ground; front is +Z, left is +X. The wheels and shadow hang on car, everything else on
// body, which pitches and rolls on the springs (suspension(), in the loop)
export const car = new THREE.Group(), body = new THREE.Group();
car.add(body);
// Black Sapphire metallic, or the car's own colour; its own, dimmer reflections - at the scene's strength the studio
// lights wash it to silver
export const paintOf = C => new THREE.MeshPhysicalMaterial({ color: C.paintColor ?? 0x070809, metalness: 0.3, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.1, envMap: env, envMapIntensity: 0.07, ...C.paintMat }); // paintMat: a metallic finish
export const bodyMat = paintOf(CAR);
export const envLit = [[bodyMat, 0.07]]; // materials with their own reflections, and how strong: the weather dims them at night
// the windows: clear, with a faint sky reflection from outside so they still read as glass; from the seat none at all
// (hidden, tintGlass), as if they were wound down
export const windowGlass = new THREE.MeshPhysicalMaterial({ color: 0x000000, metalness: 0, roughness: 0, ior: 2.33, specularColor: new THREE.Color().setScalar(2.5),
  transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide });
export const blackMat = new THREE.MeshLambertMaterial({ color: 0x1a1a1a });
export const gloss = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.2 });   // high-gloss black trim
export const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdfe3e8, metalness: 1, roughness: 0.12 });
export const tailMat = new THREE.MeshLambertMaterial({ color: 0xa00d0d, emissive: 0x500000 }); // glows bright while braking
export const AMBER_OFF = 0x3d2600, AMBER_ON = 0xffa31a;
export const indMats = { 1: new THREE.MeshBasicMaterial({ color: AMBER_OFF }), [-1]: new THREE.MeshBasicMaterial({ color: AMBER_OFF }) }; // 1 = left
export const trims = []; // outside window trim: hidden from the driver's seat along with the body
export const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); body.add(m); return m; };
export const box = (w, h, d, mat, x, y, z) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
// side profile drawn in (z, y), extruded across the width; bevel rounds the edges and grows the outline by `bevel`
export function profile(shape, width, mat, bevel = 0) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: width - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 16 });
  return add(g.translate(0, 0, bevel - width / 2).rotateY(-Math.PI / 2), mat);
}

// body up to the beltline, points inset 4 cm for the bevel; arches clear the 0.33 m tyres
export const arch = Math.asin(0.01 / 0.44);
export const bodyMesh = profile(new THREE.Shape()
  .moveTo(2.11, 0.32).quadraticCurveTo(2.19, 0.34, 2.18, 0.44).lineTo(2.18, 0.74)  // rounded bumper, grille face
  .quadraticCurveTo(2.17, 0.83, 2.06, 0.85)                                         // nose rolls into the bonnet
  .quadraticCurveTo(1.4, 0.96, 0.80, 0.99).lineTo(-2.08, 1.04)                     // crowned long bonnet, beltline
  .quadraticCurveTo(-2.19, 1.02, -2.19, 0.92).lineTo(-2.21, 0.45)                  // tailgate
  .quadraticCurveTo(-2.21, 0.33, -2.12, 0.32)                                       // rear bumper
  .absarc(-1.38, 0.33, 0.44, Math.PI + arch, -arch, true)
  .absarc(1.38, 0.33, 0.44, Math.PI + arch, -arch, true), 1.8, bodyMat, 0.04);

// glasshouse with blacked-out pillars; sides lean in toward the roof (tumblehome)
export const glass = profile(new THREE.Shape([[0.80, 1.0], [0.0, 1.50], [-1.55, 1.48], [-1.85, 1.44], [-2.10, 1.05]].map(([z, y]) => new THREE.Vector2(z, y))), 1.62, windowGlass);
export const gp = glass.geometry.attributes.position;
for (let i = 0; i < gp.count; i++) gp.setX(i, gp.getX(i) * (1 - 0.2 * Math.max(0, (gp.getY(i) - 1.03) / 0.47)));
glass.geometry.computeVertexNormals();
profile(new THREE.Shape([[0.02, 1.495], [-1.55, 1.475], [-1.86, 1.435], [-1.84, 1.465], [-1.55, 1.505], [0.02, 1.525]].map(([z, y]) => new THREE.Vector2(z, y))), 1.3, bodyMat); // roof
for (const s of [1, -1]) {
  box(0.04, 0.035, 1.6, chromeMat, s * 0.55, 1.53, -0.85);  // roof rails
  box(0.12, 0.11, 0.2, bodyMat, s * 0.95, 1.1, 0.68);       // mirrors
  box(0.03, 0.12, 1.9, blackMat, s * 0.905, 0.34, 0);      // side skirts
  for (const z of [1.38, -1.38]) {                           // black arch trims
    add(new THREE.TorusGeometry(0.42, 0.03, 6, 24, Math.PI).rotateY(Math.PI / 2), blackMat, s * 0.89, 0.33, z);
    box(1.2, 0.45, 0.9, blackMat, 0, 0.55, z);              // dark wheel wells
  }
  // front: slatted twin kidneys, headlight housing with two angel-eye rings, M Sport side intakes with fog lights
  box(0.2, 0.17, 0.04, chromeMat, s * 0.13, 0.66, 2.225);
  box(0.17, 0.14, 0.04, blackMat, s * 0.13, 0.66, 2.232);
  for (let k = -2; k <= 2; k++) box(0.008, 0.13, 0.012, chromeMat, s * 0.13 + k * 0.03, 0.66, 2.247);
  box(0.42, 0.13, 0.04, new THREE.MeshPhongMaterial({ color: 0x2a2f36, shininess: 120 }), s * 0.6, 0.7, 2.225);
  for (const x of [0.48, 0.7]) add(new THREE.TorusGeometry(0.05, 0.012, 8, 24), new THREE.MeshBasicMaterial({ color: 0xf4f8ff }), s * x, 0.7, 2.25);
  box(0.26, 0.11, 0.04, blackMat, s * 0.66, 0.45, 2.22);
  add(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 16).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xdfe6ee }), s * 0.66, 0.45, 2.245);
  // rear: L-shaped tail lights wrapping onto the sides
  box(0.42, 0.12, 0.05, tailMat, s * 0.66, 0.9, -2.23);
  box(0.1, 0.2, 0.05, tailMat, s * 0.82, 0.8, -2.235);
  box(0.04, 0.11, 0.22, tailMat, s * 0.9, 0.9, -2.06);
  // turn signals: under the headlight, the inner end of the tail light, the mirror cap
  box(0.12, 0.03, 0.02, indMats[s], s * 0.6, 0.62, 2.235);
  box(0.13, 0.05, 0.02, indMats[s], s * 0.52, 0.9, -2.26);
  box(0.012, 0.025, 0.12, indMats[s], s * 1.012, 1.09, 0.7);
  // side windows: chrome surround with the Hofmeister kink, black B- and C-pillars; door handles, shoulder line
  const glassX = y => 0.81 * (1 - 0.2 * Math.max(0, (y - 1.03) / 0.47)) + 0.006; // just proud of the glass
  const dlo = new THREE.CurvePath();
  const pts = [[0.74, 1.05], [0.02, 1.455], [-1.5, 1.44], [-1.8, 1.4], [-1.97, 1.2], [-1.92, 1.1], [-1.78, 1.065], [0.74, 1.05]]
    .map(([z, y]) => new THREE.Vector3(s * glassX(y), y, z));
  for (let i = 1; i < pts.length; i++) dlo.add(new THREE.LineCurve3(pts[i - 1], pts[i]));
  trims.push(add(new THREE.TubeGeometry(dlo, 240, 0.011, 6, true), chromeMat));
  for (const [z, w] of [[-0.52, 0.09], [-1.52, 0.05]]) {
    const pillar = box(0.012, 0.38, w, gloss, s * glassX(1.25), 1.25, z);
    pillar.rotation.z = s * 0.33; // leans in with the glass
    trims.push(pillar);
  }
  for (const z of [0.25, -0.95]) box(0.018, 0.025, 0.13, chromeMat, s * 0.905, 0.985, z);
  box(0.004, 0.012, 3.9, new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.3 }), s * 0.902, 0.93, -0.15);
}
box(0.7, 0.13, 0.04, blackMat, 0, 0.46, 2.225);                                      // lower intake
box(1.15, 0.035, 0.22, bodyMat, 0, 1.458, -1.93);                                    // roof spoiler
export const hmbl = new THREE.MeshBasicMaterial({ color: 0x3a0606 });
box(0.32, 0.025, 0.02, hmbl, 0, 1.43, -1.98);                                        // high-mounted brake light
// a soft shadow pinned under the car
export const blob = (rgba, core = 0) => { // core: how far out (0-1) it stays at full strength
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = 64;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, rgba); r.addColorStop(core, rgba); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
};
export const shadow = add(new THREE.PlaneGeometry(2.3, 5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blob('rgba(0,0,0,0.6)'), transparent: true, depthWrite: false }), 0, 0.025, 0);
car.add(shadow); // (on the road, not the body)
export const plateMat = new THREE.MeshLambertMaterial({ color: 0xf2f2f2 });
box(0.52, 0.11, 0.02, plateMat, 0, 0.47, 2.25);                                      // number plates
box(0.52, 0.11, 0.02, plateMat, 0, 0.62, -2.255);
add(new THREE.CylinderGeometry(0.04, 0.04, 0.15, 12).rotateX(Math.PI / 2), chromeMat, 0.55, 0.3, -2.22); // exhaust
export const EXHAUST = new THREE.Vector3(0.55, 0.3, -2.32);
export const ENGINE = new THREE.Vector3(0, 0.95, 1.2); // the top of the lid over the engine: its smoke comes off it (the model moves it)

// Cabin, right-hand drive. All of it sits inside the opaque glass, so it only shows from the driver's seat - where
// the solid body is swapped for just its bonnet (the body's top would otherwise be a floor at beltline height).
export const EYE = new THREE.Vector3(-0.37, 1.22, -0.4);
export const dashMat = new THREE.MeshLambertMaterial({ color: 0x2a2b2f });
export const hood = profile(new THREE.Shape([[0.80, 1.035], [2.10, 0.885], [2.10, 0.865], [0.80, 1.015]].map(([z, y]) => new THREE.Vector2(z, y))), 1.74, bodyMat);
hood.visible = false;
box(1.6, 0.26, 0.45, dashMat, 0, 0.9, 0.55);           // dashboard
box(0.46, 0.025, 0.2, dashMat, -0.37, 1.12, 0.22);     // binnacle hood over the cluster
for (const x of [-0.6, -0.14]) box(0.025, 0.14, 0.2, dashMat, x, 1.05, 0.22);
box(0.24, 0.12, 0.015, new THREE.MeshPhongMaterial({ color: 0x05080d, emissive: 0x0a1830, shininess: 100 }), 0, 1.09, 0.42); // iDrive screen
box(1.7, 0.04, 2.8, dashMat, 0, 0.45, -0.6);           // floor
for (const s of [1, -1]) {
  box(0.05, 0.58, 2.6, dashMat, s * 0.86, 0.77, -0.5); // door panels
  const a = new THREE.Vector3(s * 0.79, 1.03, 0.8), b = new THREE.Vector3(s * 0.64, 1.48, 0.02); // A-pillar, along the windscreen edge
  const pillar = add(new THREE.CylinderGeometry(0.022, 0.022, a.distanceTo(b), 8), dashMat);
  pillar.position.copy(a).lerp(b, 0.5);
  pillar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
}
// steering wheel, tilted on its column; it turns 15x the front wheels' angle
export const wheelMat = new THREE.MeshLambertMaterial({ color: 0x151515 });
export let steeringWheel = new THREE.Group(); export const setSteeringWheel = v => (steeringWheel = v); // the model's own wheel takes over once it loads
export const column = new THREE.Group();
steeringWheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.018, 10, 40), wheelMat));
for (const [w, h, x, y] of [[0.16, 0.035, 0.09, 0], [0.16, 0.035, -0.09, 0], [0.035, 0.15, 0, -0.095]]) {
  const spoke = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), wheelMat);
  spoke.position.set(x, y, 0);
  steeringWheel.add(spoke);
}
steeringWheel.add(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.045, 20).rotateX(Math.PI / 2), wheelMat));
column.add(steeringWheel, new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.3, 12).rotateX(Math.PI / 2).translate(0, 0, 0.16), wheelMat));
column.position.set(-0.37, 0.985, 0);
column.rotation.x = 0.35;
body.add(column);
// where the cluster sits in the dash, facing the driver: 1100 px wide page -> 0.33 m (the model moves it to its own dash)
export const dashAnchor = new THREE.Object3D();
dashAnchor.position.set(-0.37, 1.0, 0.3);
dashAnchor.rotation.set(-0.23, Math.PI, 0, 'YXZ');
dashAnchor.scale.setScalar(0.0003);
body.add(dashAnchor);

// 225/45 R18 tyres on double-spoke rims; steer (y) is applied outside spin (x)
export const WHEEL_R = 0.33;
export const tyreGeo = new THREE.LatheGeometry([[0.235, -0.11], [0.315, -0.112], [0.33, -0.095], [0.33, 0.095], [0.315, 0.112], [0.235, 0.11]].map(([r, y]) => new THREE.Vector2(r, y)), 28).rotateZ(Math.PI / 2);
export const tyreMat = new THREE.MeshLambertMaterial({ color: 0x161616, side: THREE.DoubleSide });
export const rimGeo = new THREE.CylinderGeometry(0.235, 0.235, 0.2, 28).rotateZ(Math.PI / 2);
export const rimMat = new THREE.MeshLambertMaterial({ color: 0x2a2c30 });
export const spokeGeo = new THREE.BoxGeometry(0.21, 0.028, 0.21).translate(0, 0, 0.12);
export const spokeMat = new THREE.MeshStandardMaterial({ color: 0xc8ccd0, metalness: 0.85, roughness: 0.3 });
export const hubGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.215, 12).rotateZ(Math.PI / 2);
export const wheels = [];
for (const [x, z] of [[0.75, 1.38], [-0.75, 1.38], [0.75, -1.38], [-0.75, -1.38]]) {
  const w = new THREE.Group();
  w.rotation.order = 'YXZ';
  w.add(new THREE.Mesh(tyreGeo, tyreMat), new THREE.Mesh(rimGeo, rimMat), new THREE.Mesh(hubGeo, chromeMat));
  for (let k = 0; k < 10; k++) { const s = new THREE.Mesh(spokeGeo, spokeMat); s.rotation.x = (k >> 1) * Math.PI * 2 / 5 + (k & 1 ? 0.11 : -0.11); w.add(s); } // 5 spoke pairs
  w.position.set(x, WHEEL_R, z);
  car.add(w);
  wheels.push(w);
}
scene.add(car);
