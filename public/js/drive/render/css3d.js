// render/css3d.js - the CSS3D layer under the WebGL canvas that draws the car page as the cluster, and the HUD anchor. Uses: carpage/frame, render, three.
import '../world/terrain.js'; // (after its top-level await, as when drive.html was one script)
import * as THREE from 'three';
import { CSS3DRenderer, CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js';
import { scene, camera } from '../render.js';
import { frame } from '../carpage/frame.js';
// Its live cluster is a web page, so a CSS3D layer under the WebGL canvas draws it in 3D. A transparent "hole" mesh
// in its exact place lets it show through the canvas, and anything nearer - the steering wheel - still covers it.
// The CSS layer has its own scene and camera: the camera stays at the origin and the cluster is placed where the view's
// camera sees it, CSS_SCALE times further out and bigger (the same picture). In world terms - thousands of metres out,
// the in-dash cluster under a metre from the eye at a 0.0002 scale - Chrome's GPU compositor loses it as the view
// turns and the gauges go blank
export const CSS_SCALE = 1000, cssScene = new THREE.Scene(), cssCam = new THREE.PerspectiveCamera(), cssPose = new THREE.Matrix4();
export const cssScaling = new THREE.Matrix4().makeScale(CSS_SCALE, CSS_SCALE, CSS_SCALE);
export const cssRenderer = new CSS3DRenderer();
cssRenderer.setSize(innerWidth, innerHeight);
Object.assign(cssRenderer.domElement.style, { position: 'fixed', inset: '0', zIndex: 0, pointerEvents: 'none' });
document.body.appendChild(cssRenderer.domElement);
export const cluster = new CSS3DObject(frame);
frame.style.pointerEvents = 'none';
export const hole = new THREE.Mesh(new THREE.PlaneGeometry(1100, 510),
  new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0, blending: THREE.NoBlending, side: THREE.DoubleSide, fog: false }));
cssScene.add(cluster);
scene.add(hole);
cssRenderer.render(cssScene, cssCam); // adopts the iframe now, while it's blank: moving it after it loads would reload the car page
// chase view: the cluster as a panel along the bottom of the screen, fixed to the camera
export const hudAnchor = new THREE.Object3D();
hudAnchor.position.set(0, -0.42, -1);
hudAnchor.scale.setScalar(0.00081);
camera.add(hudAnchor);
