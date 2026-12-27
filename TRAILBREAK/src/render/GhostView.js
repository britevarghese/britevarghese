// The ghost (game/Ghost.js) on the course: the car your best run was driven in, all of it one pale shape lit at its edges, that shows what is
// behind it and touches nothing. Made of the car's own farthest-off shapes, joined into one, so it is two draws.
import * as THREE from 'three';

const VERT = `varying vec3 vN, vV;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -p.xyz; gl_Position = projectionMatrix * p;
#include <logdepthbuf_vertex>
}`;
const FRAG = `uniform vec3 uColour; uniform float uK; varying vec3 vN, vV;
#include <common>
#include <logdepthbuf_pars_fragment>
void main() {
#include <logdepthbuf_fragment>
  float e = 1.0 - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uColour * (0.55 + 0.9 * e * e), uK * (0.27 + 0.68 * e * e));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;

/** A truck model's shape as one: every solid part of it, where it is on the truck at rest. */
export function shapeOf(model) {
  const root = model.root, was = model.level; model.detail(2); root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), M = new THREE.Matrix4(), N = new THREE.Matrix3(), v = new THREE.Vector3(), P = [], Q = [], I = [], cast = new Set(model.shadowCasters || []); let base = 0;
  root.traverseVisible((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || cast.has(o) || o.layers.mask !== 1 || o === model.under?.mesh || !o.geometry?.attributes.position || (Array.isArray(o.material) ? o.material[0] : o.material)?.colorWrite === false) return;
    const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, r = g.drawRange, count = g.index ? g.index.count : p.count; if (!n || !count) return; M.multiplyMatrices(inv, o.matrixWorld); N.getNormalMatrix(M);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(N).normalize(); Q.push(v.x, v.y, v.z); }
    const flip = M.determinant() < 0, a = r.start, b = Math.min(count, a + r.count); for (let i = a; i + 2 < b; i += 3) { const at = (k) => base + (g.index ? g.index.getX(k) : k); I.push(at(i), at(i + (flip ? 2 : 1)), at(i + (flip ? 1 : 2))); } base += p.count;
  });
  model.detail(was); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); g.setIndex(base > 65535 ? new THREE.Uint32BufferAttribute(I, 1) : new THREE.Uint16BufferAttribute(I, 1)); return g;
}

export class GhostView {
  constructor(scene) {
    this.scene = scene; this.group = new THREE.Group(); this.group.visible = false; this.group.name = 'ghost'; scene.add(this.group); this.key = '';
    this.U = { uColour: { value: new THREE.Color(0x6cc4ff) }, uK: { value: 1 } };
    // (first only how far off it is, so that its far side isn't seen through its near one)
    this.first = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }); this.skin = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.U, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  }

  /** The shape it goes about in (geometry: shapeOf), known by key. */
  wear(key, geometry) {
    this.strip(); this.key = key; const a = new THREE.Mesh(geometry, this.first), b = new THREE.Mesh(geometry, this.skin); a.renderOrder = 8; b.renderOrder = 9; for (const m of [a, b]) { m.castShadow = m.receiveShadow = false; m.raycast = () => {}; } this.group.add(a, b);
  }
  strip() { for (const m of [...this.group.children]) { this.group.remove(m); m.geometry.dispose(); } this.key = ''; }

  /** Where it is now (game/Ghost.js at), or not there; from: the camera, which it gives way to: right before it, it can't be seen. */
  show(s, from) { this.group.visible = !!s?.on && this.group.children.length > 0; if (!this.group.visible) return; this.group.position.set(...s.pos); this.group.quaternion.set(...s.quat); const d = this.group.position.distanceTo(from); this.U.uK.value = Math.min(1, Math.max(0, (d - 3.5) / 6)); if (this.U.uK.value <= 0) this.group.visible = false; }
  dispose() { this.strip(); this.scene.remove(this.group); this.first.dispose(); this.skin.dispose(); }
}
