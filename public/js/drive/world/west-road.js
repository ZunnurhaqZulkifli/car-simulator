// world/west-road.js - the west road built. Uses: roads, world/build, world/road-meshes, world/stations, world/workshops, three.
import * as THREE from 'three';
import { W, XW, WS, NW } from '../roads/index.js';
import { opens, spot, batch, setBatch, strip, paint, dashed, endBatch, setPiece } from './build.js';
import { sideSpots, bayJoins } from './road-meshes.js';
import { fuelStation, away } from './stations.js';
import { workshop } from './workshops.js';
setPiece('core'); // (world/build: the piece it's built in)
// the west road: the highway's asphalt, double centre line, dashed lane lines, edges, gravel shoulders and rails (open
// at its roadside stations, and clear of the autobahn and the city at its ends); the autobahn's as the oval's, its
// rails open along the service area (fuel, then a workshop 120 m on, each side); and between, the asphalt widening and
// narrowing (lines and rails stop for the 180 m). Before W.iC only the westbound half, the slip out of the autobahn
{
  const { iA, iB, iS, auto } = W, open = opens(W, [...sideSpots(W), ...bayJoins(W), spot(XW, 14, 60), spot(WS, 14, 60), spot(NW, NW.N - 12, 90)]), hw = i => W.hw(i) && W.P[i].x < -424; // (drawn from the oval's edge on)
  const half = (i, s) => i >= W.iC ? hw(i) : s > 0; // where each side's drawn: before W.iC the slip's, out of the hard shoulder
  const ends = (i, s) => i < W.N - 12 && W.P[i].x + W.L[i].x * s * 10 < -418; // rails clear of the oval and the city's ring
  const taper = (i0, i1, a, b) => { // the asphalt's half-width from a to b over samples i0 to i1
    const v = [], at = (i, o) => [W.P[i].x + W.L[i].x * o, W.P[i].y + 0.013, W.P[i].z + W.L[i].z * o], h = i => a + (b - a) * (i - i0) / (i1 - i0);
    for (let i = i0; i < i1; i++) v.push(...at(i, -h(i)), ...at(i, h(i)), ...at(i + 1, -h(i + 1)), ...at(i, h(i)), ...at(i + 1, h(i + 1)), ...at(i + 1, -h(i + 1)));
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    batch.get(0x3a3a3c).push(g);
  };
  const stop = i => Math.abs(i - iS - 18) <= 44; // the service area's forecourt, both sides
  setBatch(new Map([[0x3a3a3c, []]]));
  strip(W, -7.6, 0.013, 0, 0.013, 0x3a3a3c, i => half(i, -1)); // (a hair over the oval's asphalt where it leaves it)
  strip(W, 0, 0.013, 7.6, 0.013, 0x3a3a3c, i => half(i, 1));
  paint(W, 0.2, 0.2, i => i < W.iC && W.P[i].x < -414); // (once off the hard shoulder's line)
  strip(W, -0.3, 0.009, -2.3, 0.009, 0x77706a, i => i < W.iC && hw(i));
  strip(W, -2.6, 0, -2.6, 0.75, 0x9aa0a6, i => i < W.iC && hw(i));
  taper(iA, iA + 60, 7.6, 16.75);
  taper(iB - 60, iB, 16.75, 7.6);
  strip(W, -16.75, 0.013, 16.75, 0.013, 0x3a3a3c, auto);
  strip(W, 0, 0, 0, 0.9, 0xb0b0a8, auto);
  for (const s of [1, -1]) {
    paint(W, s * 0.2, 0.15, i => i >= W.iC && hw(i));
    paint(W, s * 3.7, 0.15, i => half(i, s) && dashed(i));
    paint(W, s * 7.3, 0.2, i => half(i, s) && !open(i, s));
    strip(W, s * 7.6, 0.009, s * 9.6, 0.009, 0x77706a, i => half(i, s));
    strip(W, s * 10, 0, s * 10, 0.75, 0x9aa0a6, i => half(i, s) && hw(i) && ends(i, s) && !open(i, s));
    paint(W, s * 2.5, 0.3, auto);
    paint(W, s * 6.25, 0.15, i => auto(i) && dashed(i));
    paint(W, s * 10, 0.15, i => auto(i) && dashed(i));
    paint(W, s * 13.75, 0.3, auto);
    strip(W, s * 17.5, 0, s * 17.5, 0.75, 0x9aa0a6, i => auto(i) && !stop(i));
    strip(W, s * 16.75, 0.012, s * 46, 0.012, 0x4a4a4c, stop); // the forecourt
  }
  endBatch();
  for (const s of [1, -1]) {
    fuelStation(W, iS, s, 31);
    const j = iS + 40;
    workshop(W.P[j].x + W.L[j].x * s * 32, W.P[j].y, W.P[j].z + W.L[j].z * s * 32, away(W, j, s));
  }
}
