// render.js - the WebGL renderer, its tone mapping, the scene, camera, sky reflections and the two lights; texture quality. Uses: settings, three.
import * as THREE from 'three';
import { gfx, camSet } from './settings.js';
// reversed depth: no flicker between road and paint far away, and unlike log depth no depth written per pixel (that
// made the GPU shade everything hidden behind the cabin; three r182: r183 on lights Lambert from scene.environment,
// washing out the world); alpha: the cluster's "hole" lets the CSS3D layer below show
export const renderer = new THREE.WebGLRenderer({ antialias: gfx.aa, reversedDepthBuffer: true, alpha: true });
// exposure: with physical light units (r155+) the sun and sky left a white wall in the shade at a third of its colour,
// and the lamps' light as dim. Khronos PBR Neutral's roll-off keeps what that lifts past white from clipping - without
// its toe, which squares everything under 0.08 (the whole night) down to black. The sky and fog are mixed in after it
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 color ) {
  color *= toneMappingExposure;
  float peak = max( color.r, max( color.g, color.b ) );
  if ( peak < 0.76 ) return color;
  float newPeak = 1. - 0.0576 / ( peak - 0.52 );
  color *= newPeak / peak;
  return mix( color, vec3( newPeak ), 1. - 1. / ( 0.15 * ( peak - newPeak ) + 1. ) );
}`);
renderer.toneMapping = THREE.CustomToneMapping;
renderer.toneMappingExposure = 1.6;
// r182 sorts see-through things by clip z, which reversed depth turns round (nearest first): the nearest faded smoke
// puff's depth then blanked every denser one behind it. Sorted back to front again here
renderer.setTransparentSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || a.z - b.z || a.id - b.id);
renderer.setPixelRatio(devicePixelRatio * gfx.scale);
renderer.setSize(innerWidth, innerHeight);
Object.assign(renderer.domElement.style, { position: 'fixed', inset: '0', zIndex: 1 });
document.body.appendChild(renderer.domElement);

export const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87a9c9);
scene.fog = new THREE.Fog(0x87a9c9, 150, 1600); // far enough to see the mountains
export const camera = new THREE.PerspectiveCamera(camSet.fovOut, innerWidth / innerHeight, 0.1, 3000 * gfx.view);
// reflections of the outdoors - blue overhead, pale at the horizon, grass below, a small sun for highlights - so glossy
// paint, glass and chrome read as glossy without mirroring a white studio (Standard/Physical materials only)
export const env = (() => {
  const sky = new THREE.Scene(), g = new THREE.SphereGeometry(1, 32, 16), col = [];
  for (let i = 0, p = g.attributes.position; i < p.count; i++) {
    const y = p.getY(i), c = y > 0 ? new THREE.Color(0xdfe9f2).lerp(new THREE.Color(0x5d8fc7), y) : new THREE.Color(0x9aa38f).lerp(new THREE.Color(0x3d4a35), -y);
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  sky.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const sunSpot = new THREE.Mesh(new THREE.SphereGeometry(0.06), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  sunSpot.position.set(0.4, 0.8, 0.25);
  sky.add(sunSpot);
  return new THREE.PMREMGenerator(renderer).fromScene(sky, 0.01).texture;
})();
scene.environment = env;
scene.environmentIntensity = 1;

export const hemi = new THREE.HemisphereLight(0xffffff, 0x445533, 2); // (the weather sets both lights, below)
scene.add(hemi);
export const sun = new THREE.DirectionalLight(0xffffff, 1.5);
sun.position.set(50, 100, 30);
scene.add(sun);
// texture quality: each texture's size capped (a smaller copy; the full image kept to go back to) and its anisotropic
// filtering - the car's, the traffic's (as they load) and the world's
export const TEX_Q = { low: [512, 1], medium: [1024, 4], high: [Infinity, 16] };
export function texQuality(root = scene) {
  const [max, an] = TEX_Q[gfx.tex], aniso = Math.max(1, Math.min(an, renderer.capabilities.getMaxAnisotropy()));
  root.traverse(o => {
    for (const m of [o.material].flat()) for (const t of Object.values(m ?? {})) {
      if (!t?.isTexture || t.isRenderTargetTexture || t.isDataTexture || t.isCompressedTexture) continue;
      const full = t.userData.full ??= t.image, k = Math.min(1, max / Math.max(full?.width, full?.height));
      if (!(k > 0)) continue; // (no image yet)
      const w = Math.max(1, Math.round(full.width * k)), h = Math.max(1, Math.round(full.height * k));
      if (t.image.width === w && t.anisotropy === aniso) continue;
      let img = full;
      if (k < 1) Object.assign(img = document.createElement('canvas'), { width: w, height: h }).getContext('2d').drawImage(full, 0, 0, w, h);
      Object.assign(t, { image: img, anisotropy: aniso, needsUpdate: true });
    }
  });
}
