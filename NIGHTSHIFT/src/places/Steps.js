// Many small geometries made into one a slice at a time, for whatever is built while one drives.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// mergeGeometries in steps: the parts copied into the merged arrays a few at a time, a pause between when the build's
// slice of the frame is up (`due`). One merge of ~40k vertices of a tile's walls took up to an eighth of a second.
// Interleaved or mixed parts: the library's own merge, at once
export function* mergeSteps(geos, due) {
  if (!geos.length) return null;
  const names = Object.keys(geos[0].attributes), indexed = !!geos[0].index;
  for (const g of geos) {
    if (!!g.index !== indexed || Object.keys(g.attributes).length !== names.length) return mergeGeometries(geos);
    for (const n of names) { const a = g.attributes[n], a0 = geos[0].attributes[n]; if (!a || a.isInterleavedBufferAttribute || a.itemSize !== a0.itemSize || a.array.constructor !== a0.array.constructor || a.normalized !== a0.normalized) return mergeGeometries(geos); }
  }
  let nv = 0, ni = 0;
  for (const g of geos) { nv += g.attributes.position.count; if (indexed) ni += g.index.count; }
  const arrs = {};
  for (const n of names) { const a = geos[0].attributes[n]; arrs[n] = new a.array.constructor(nv * a.itemSize); }
  const idx = indexed ? (nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni)) : null;
  let vo = 0, io = 0;
  for (let k = 0; k < geos.length; k++) {
    const g = geos[k], c = g.attributes.position.count;
    for (const n of names) { const a = g.attributes[n]; arrs[n].set(a.array.length === c * a.itemSize ? a.array : a.array.subarray(0, c * a.itemSize), vo * a.itemSize); }
    if (indexed) { const I = g.index.array, m = g.index.count; for (let i = 0; i < m; i++) idx[io + i] = I[i] + vo; io += m; }
    vo += c;
    if ((k & 7) === 7 && due()) yield 'merge+';
  }
  const out = new THREE.BufferGeometry();
  for (const n of names) { const a = geos[0].attributes[n]; out.setAttribute(n, new THREE.BufferAttribute(arrs[n], a.itemSize, a.normalized)); }
  if (idx) out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}
