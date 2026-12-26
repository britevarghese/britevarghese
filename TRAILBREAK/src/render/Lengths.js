// A long thin thing (the paint on a map's roads, the wear on their tarmac) cut into lengths by where they lie, so that only those in the picture,
// and near enough to be seen in it, are drawn: whole, the lines and the wear of forty-five kilometres of road were a million
// triangles in every picture, most of them behind you. What is drawn is the same to the pixel.
import * as THREE from 'three';

/** g (indexed) cut into squares `cell` m across: a group of meshes of `mat`. Its userData.near(x, y, z, far): only those within far m left visible. */
export function inLengths(g, mat, cell = 320) {
  const group = new THREE.Group(), P = g.attributes.position.array, I = g.index.array, by = new Map();
  for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, k = `${Math.floor(P[a] / cell)},${Math.floor(P[a + 2] / cell)}`; let L = by.get(k); if (!L) by.set(k, (L = [])); L.push(I[i], I[i + 1], I[i + 2]); }
  for (const L of by.values()) {
    const at = new Map(), idx = new Array(L.length); L.forEach((v, i) => { let n = at.get(v); if (n === undefined) at.set(v, (n = at.size)); idx[i] = n; });
    const q = new THREE.BufferGeometry(); for (const [name, A] of Object.entries(g.attributes)) { const s = A.itemSize, out = new Float32Array(at.size * s); for (const [v, n] of at) for (let c = 0; c < s; c++) out[n * s + c] = A.array[v * s + c]; q.setAttribute(name, new THREE.BufferAttribute(out, s)); }
    q.setIndex(at.size > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1)); q.computeBoundingSphere(); q.computeBoundingBox(); const m = new THREE.Mesh(q, mat); m.receiveShadow = true; group.add(m);
  }
  const p = new THREE.Vector3(); group.userData.near = (x, y, z, far) => { p.set(x, y, z); for (const m of group.children) m.visible = m.geometry.boundingBox.distanceToPoint(p) < far; };
  g.dispose(); return group;
}
