// Lighter copies of a truck's shapes, for when it is seen from a way off (render/TruckModel.js detail): the models are made
// to stand beside, some half a million triangles each, and at thirty metres most of those are smaller than a pixel. Points
// that fall in the same little cube are made one, and the triangles that come to nothing by it left out. As big a cube as a
// pixel is, where it is used, and there is nothing to see of it.
import * as THREE from 'three';

/** Triangles of a shape. */
export const triangles = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;

/** A shape (BufferGeometry) with its points gathered in cubes `cell` m wide; null if that would hardly make it lighter. */
export function lighter(g, cell) { const work = gather(g, cell); let s; do s = work.next(); while (!s.done); return s.value; }

/** The same a little at a time: turn() is awaited between (core/Idle.js idle). */
export async function lighterSlowly(g, cell, turn) { const work = gather(g, cell); for (;;) { const s = work.next(); if (s.done) return s.value; await turn(); } }

const SLICE = 30000;                                       // points or triangles between turns (some 5 ms)
function* gather(g, cell) {
  const P = g.attributes.position, N = g.attributes.normal, others = Object.entries(g.attributes).filter(([k]) => k !== 'position' && k !== 'normal'), n = P.count, ix = g.index, T = Math.floor((ix ? ix.count : n) / 3);
  // each point: its cube, and in it, those that face the same way together (so an edge stays an edge)
  const cubes = new Map(), faces = new Map(), cube = new Uint32Array(n), face = new Uint32Array(n), mid = [], nor = [], from = [], of = [];
  for (let i = 0; i < n; i++) {
    if (i && i % SLICE === 0) yield;
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), key = (Math.floor(x / cell) + 1024) + (Math.floor(y / cell) + 1024) * 2048 + (Math.floor(z / cell) + 1024) * 4194304;
    let c = cubes.get(key); if (c === undefined) { c = cubes.size; cubes.set(key, c); mid.push(0, 0, 0, 0); }
    cube[i] = c; mid[c * 4] += x; mid[c * 4 + 1] += y; mid[c * 4 + 2] += z; mid[c * 4 + 3]++;
    let way = 0, a = 0, b = 0, d = 0;
    if (N) { a = N.getX(i); b = N.getY(i); d = N.getZ(i); const u = Math.abs(a), v = Math.abs(b), w = Math.abs(d); way = u >= v && u >= w ? (a > 0 ? 1 : 2) : v >= w ? (b > 0 ? 3 : 4) : d > 0 ? 5 : 6; }
    const k = c * 8 + way; let f = faces.get(k); if (f === undefined) { f = faces.size; faces.set(k, f); nor.push(0, 0, 0); from.push(i); of.push(c); }
    face[i] = f; nor[f * 3] += a; nor[f * 3 + 1] += b; nor[f * 3 + 2] += d;
  }
  // the triangles that still are ones, each once
  const out = [], seen = new Set(), m = faces.size;
  for (let t = 0; t < T; t++) {
    if (t % SLICE === 0) yield;
    const i = ix ? ix.getX(t * 3) : t * 3, j = ix ? ix.getX(t * 3 + 1) : t * 3 + 1, k = ix ? ix.getX(t * 3 + 2) : t * 3 + 2;
    if (cube[i] === cube[j] || cube[j] === cube[k] || cube[i] === cube[k]) continue;
    let a = face[i], b = face[j], c = face[k]; while (a > b || a > c) { const q = a; a = b; b = c; c = q; }
    const key = m < 200000 ? (a * m + b) * m + c : `${a},${b},${c}`; if (seen.has(key)) continue;
    seen.add(key); out.push(a, b, c);
  }
  if (out.length / 3 > T * 0.75 || !out.length) return null;
  const pos = new Float32Array(m * 3), nrm = N && new Float32Array(m * 3);
  for (let f = 0; f < m; f++) {
    const c = of[f] * 4, i = from[f], q = mid[c + 3]; pos[f * 3] = mid[c] / q; pos[f * 3 + 1] = mid[c + 1] / q; pos[f * 3 + 2] = mid[c + 2] / q;
    if (nrm) { const l = Math.hypot(nor[f * 3], nor[f * 3 + 1], nor[f * 3 + 2]); if (l > 1e-6) for (let k = 0; k < 3; k++) nrm[f * 3 + k] = nor[f * 3 + k] / l; else { nrm[f * 3] = N.getX(i); nrm[f * 3 + 1] = N.getY(i); nrm[f * 3 + 2] = N.getZ(i); } }
  }
  const L = new THREE.BufferGeometry(); L.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (nrm) L.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  // (its colours, its places on the pictures and the like: each point's as one of those it was made of had them)
  for (const [k, A] of others) { const a = new Float32Array(m * A.itemSize); for (let f = 0; f < m; f++) for (let q = 0; q < A.itemSize; q++) a[f * A.itemSize + q] = A.getComponent(from[f], q); L.setAttribute(k, new THREE.BufferAttribute(a, A.itemSize)); }
  L.setIndex(m > 65535 ? new THREE.BufferAttribute(new Uint32Array(out), 1) : new THREE.BufferAttribute(new Uint16Array(out), 1)); L.computeBoundingSphere();
  return L;
}
