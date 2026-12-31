// The shapes the goods are made of (Wares.js, WaresShop.js), as three.js makes them, or with LITE.on in as few corners as one still knows them by from across the street: the same thing in the same place,
// made for less. A shop's shelves hold a hundred to four hundred things: a jeweller's half a million triangles in full.
import * as THREE from 'three';
export const LITE = { on: false };
const few = (n, k, lo) => (LITE.on ? Math.max(lo, Math.min(n, Math.round(n * k))) : n);
export const SHAPES = {
  ...THREE,
  SphereGeometry: function (r = 1, w = 32, h = 16, ...q) { return LITE.on && r < 0.0045 ? new THREE.TetrahedronGeometry(r * 1.45) : new THREE.SphereGeometry(r, few(w, 0.5, 5), few(h, 0.5, 3), ...q); },
  CylinderGeometry: function (a = 1, b = 1, h = 1, n = 32, ...q) { return new THREE.CylinderGeometry(a, b, h, few(n, 0.4, Math.max(a, b) < 0.012 ? 4 : 6), ...q); },
  ConeGeometry: function (r = 1, h = 1, n = 32, ...q) { return new THREE.ConeGeometry(r, h, few(n, 0.4, 5), ...q); },
  CircleGeometry: function (r = 1, n = 32, ...q) { return new THREE.CircleGeometry(r, few(n, 0.35, 6), ...q); },
  TorusGeometry: function (R = 1, r = 0.4, n = 12, m = 48, ...q) { return new THREE.TorusGeometry(R, r, few(n, 0.4, 3), few(m, 0.3, R < 0.004 ? 3 : R < 0.015 ? 5 : 8), ...q); },
  LatheGeometry: function (p, n = 12, ...q) { return new THREE.LatheGeometry(p, few(n, 0.35, 6), ...q); },
  TubeGeometry: function (p, n = 64, r = 1, m = 8, ...q) { return new THREE.TubeGeometry(p, few(n, 0.35, 3), r, few(m, 0.4, 3), ...q); },
  OctahedronGeometry: function (r = 1, d = 0) { return LITE.on && r < 0.004 ? new THREE.TetrahedronGeometry(r * 1.3) : new THREE.OctahedronGeometry(r, LITE.on ? 0 : d); },
  IcosahedronGeometry: function (r = 1, d = 0) { return new THREE.IcosahedronGeometry(r, LITE.on ? 0 : d); },
  ExtrudeGeometry: function (s, o = {}) { return new THREE.ExtrudeGeometry(s, LITE.on ? { ...o, bevelEnabled: false, curveSegments: 1, steps: 1 } : o); },
  ShapeGeometry: function (s, n = 12) { return new THREE.ShapeGeometry(s, LITE.on ? 1 : n); },
  CapsuleGeometry: function (r = 1, l = 1, a = 4, b = 8) { return new THREE.CapsuleGeometry(r, l, few(a, 0.4, 2), few(b, 0.5, 5)); },
};
