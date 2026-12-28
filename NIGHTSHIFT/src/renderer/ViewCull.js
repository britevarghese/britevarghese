// What the camera sees, for everything that goes to the graphics card as one mesh of many copies (traffic, trees, the small things by the houses): the renderer takes or leaves such a
// mesh as a whole, so all its copies all round were drawn, two thirds of them behind one's back. Set once for each picture, after the camera has moved (Game).
import * as THREE from 'three';
const _f = new THREE.Frustum(), _m = new THREE.Matrix4();
class View {
  constructor() { this.P = new Float64Array(16); this.on = false; this.n = 0; }
  // off: seen from elsewhere too (the driving mirrors): nothing may be left out
  set(cam, off = false) {
    const was = this.on; this.on = !off; if (off) { if (was) this.n++; return; }
    cam.updateMatrixWorld(); _m.copy(cam.matrixWorld).invert().premultiply(cam.projectionMatrix); _f.setFromProjectionMatrix(_m, cam.coordinateSystem); const P = this.P, e = cam.matrixWorld.elements; let far = !was;
    for (let i = 0; i < 4; i++) { const p = _f.planes[i], q = i * 4; P[q] = p.normal.x; P[q + 1] = p.normal.y; P[q + 2] = p.normal.z; P[q + 3] = p.constant; }
    // (a new picking out of copies is due once it has turned four degrees, come two metres, or looks through another lens: what's picked has that much to spare)
    const L = this.last ||= { x: 1e9, y: 0, z: 0, fx: 0, fy: 0, fz: 0, fov: 0 }; if (far || Math.abs(e[12] - L.x) + Math.abs(e[13] - L.y) + Math.abs(e[14] - L.z) > 2 || L.fx * e[8] + L.fy * e[9] + L.fz * e[10] < 0.9976 || Math.abs(cam.projectionMatrix.elements[5] / (L.fov || 1) - 1) > 0.03) { L.x = e[12]; L.y = e[13]; L.z = e[14]; L.fx = e[8]; L.fy = e[9]; L.fz = e[10]; L.fov = cam.projectionMatrix.elements[5]; this.n++; }
  }
  sees(x, y, z, r) { if (!this.on) return true; const P = this.P; for (let q = 0; q < 16; q += 4) if (P[q] * x + P[q + 1] * y + P[q + 2] * z + P[q + 3] < -r) return false; return true; }
  // (for what's only picked out anew when n goes up: with room for the four degrees and the two metres)
  sees2(x, y, z, r) { const L = this.last, d = this.on ? Math.hypot(x - L.x, z - L.z) : 0; return this.sees(x, y, z, r + 2 + d * 0.085); }
}
export const VIEW = new View();

// a mesh of copies with those in the picture first, and after them those that only throw a shadow into it: so many for the picture, so many for the sun's shadow map
const inShadow = function () { this.count = this.userData.all; }, after = function () { this.count = this.userData.seen; };
export function twoCounts(mesh, seen, all) { const U = mesh.userData; U.seen = seen; U.all = all; mesh.count = seen; mesh.visible = all > 0; if (!U.two) { U.two = true; mesh.onBeforeShadow = inShadow; mesh.onAfterShadow = after; } }
