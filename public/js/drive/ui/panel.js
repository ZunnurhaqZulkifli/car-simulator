// ui/panel.js - the car menu (Tab): the car page over the view at 1:1 (setPanel, panelOpen). Uses: carpage/frame, render/css3d, three.
import '../world/terrain.js'; // (after its top-level await, as when drive.html was one script)
import * as THREE from 'three';
import { frame } from '../carpage/frame.js';
import { cssRenderer, hole } from '../render/css3d.js';
// Tab: the car menu - the car page itself, all of it, over the view at 1:1 and clickable: its controls, live data,
// setup and tuning, dyno, diagnostics, history, and every button they have. The car keeps driving underneath; the
// in-dash cluster comes back when it closes
export const panelAnchor = new THREE.Object3D();
// the car menu's own camera, standing back from the origin so the menu lies on the screen plane. Under the view's
// camera the CSS layer's camera plane lands wherever that camera is in the world - behind the eye facing most ways
// (the pit lane) - and Chrome then drops the clicks to everything in it: drawn right, but they hit the canvas
export const panelCam = new THREE.PerspectiveCamera();
panelCam.add(panelAnchor);
export const panelClose = document.getElementById('panel-close');
export let panelOpen = false, panelFit = 1, clusterH = 510; export const setClusterH = v => (clusterH = v);
export function setPanel(open, tab) {
  const w = frame.contentWindow, doc = w?.document;
  if (!doc?.querySelector('.cluster')) return; // still loading
  panelOpen = open;
  doc.documentElement.classList.toggle('drive-panel', open);
  // as wide as the window; a page arranged wider than that (a free layout made on a bigger screen) is shrunk to
  // fit its width rather than cut off, and scrolls for the rest
  panelFit = 1;
  if (open) {
    frame.style.width = innerWidth + 'px';
    panelFit = Math.min(1, innerWidth / doc.documentElement.scrollWidth);
  }
  frame.style.width = open ? innerWidth / panelFit + 'px' : '1100px';
  frame.style.height = (open ? innerHeight / panelFit : clusterH) + 'px';
  frame.style.pointerEvents = open ? 'auto' : 'none';
  cssRenderer.domElement.style.zIndex = open ? 3 : 0; // over the canvas and the HUD while open
  hole.visible = !open;
  panelClose.hidden = !open;
  document.body.classList.toggle('panel-open', open);
  if (open && tab) { // the dyno panel's tabs (car-service.js), opened on the one asked for if the car has it
    if (doc.querySelector('.dyno-panel.dyno-collapsed')) doc.getElementById('dyno-toggle-btn')?.click();
    const btn = doc.querySelector(`.cs-tab[data-tab="${tab}"]`);
    if (btn && !btn.hidden) btn.click();
  }
  w.focus();
}
panelClose.addEventListener('click', () => setPanel(false));
