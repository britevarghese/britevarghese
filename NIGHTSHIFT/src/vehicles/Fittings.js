// What a model came without, put on it as it's loaded, once for all of its kind: the mini truck's dashboard, wheel, wipers, the bars behind its rear window, bumper and stakes round its bed (its cab was a hollow
// painted shell); and what of a vehicle that is all one picture isn't painted when it's given a colour (a blue Bolero had blue headlamps, a blue grille and a blue spare wheel).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const mats = {}; const mat = (name, color, roughness, metalness = 0) => (mats[name] ||= new THREE.MeshStandardMaterial({ name, color, roughness, metalness }));
class Parts {
  constructor() { this.by = new Map(); }
  put(m, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)); if (!this.by.has(m)) this.by.set(m, []); this.by.get(m).push(g); return this; }
  box(m, w, h, d, x, y, z, rx, ry, rz) { return this.put(m, new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz); }
  rod(m, r, l, x, y, z, rx = 0, ry = 0, rz = 0) { return this.put(m, new THREE.CylinderGeometry(r, r, l, 8), x, y, z, rx, ry, rz); }
  meshes() { return [...this.by].map(([m, L]) => { const o = new THREE.Mesh(mergeGeometries(L), m); o.name = 'fitting'; return o; }); }
}
const FIT = {
  minitruck(far) {
    let inside = []; const P = new Parts(), black = mat('fit_black', 0x141516, 0.62), dash = mat('fit_dash', 0x26282b, 0.78), rub = mat('fit_rubber', 0x0c0d0e, 0.85), steel = mat('fit_steel', 0x8c9196, 0.42, 0.7), dial = mat('fit_dial', 0xc9ccc8, 0.5), bed = mat('fit_bed', 0x1d1f21, 0.6, 0.1), red = mat('fit_red', 0xa01212, 0.35), amber = mat('fit_amber', 0xd9780e, 0.35);
    // in front: the bumper's black strip with its fog lamps
    P.box(black, 1.3, 0.07, 0.05, 0, 0.35, 1.84);
    if (!far) {
      for (const s of [1, -1]) { P.put(dial, new THREE.CylinderGeometry(0.045, 0.045, 0.02, 14).rotateX(Math.PI / 2), 0.58 * s, 0.47, 1.85); P.put(black, new THREE.TorusGeometry(0.05, 0.012, 6, 16), 0.58 * s, 0.47, 1.852); }
      // the wipers, lying to the left as they stop
      for (const x of [-0.24, 0.2]) { P.rod(rub, 0.006, 0.34, x, 1.305, 1.762, 0, 0, Math.PI / 2 - 0.1); P.box(rub, 0.36, 0.016, 0.006, x - 0.02, 1.318, 1.754, -0.95, 0, -0.1); }
      // inside: the dashboard, dials before the driver, the wheel on its column, the gear stick, the back wall's lining
      const Q = new Parts(); Q.box(dash, 1.24, 0.2, 0.26, 0, 1.1, 1.45).box(dash, 1.16, 0.05, 0.2, 0, 1.21, 1.46, 0.12).box(black, 0.34, 0.13, 0.05, -0.39, 1.25, 1.36, -0.5).box(black, 0.24, 0.1, 0.02, 0.04, 1.11, 1.315);
      for (const x of [-0.46, -0.32]) Q.put(dial, new THREE.CylinderGeometry(0.042, 0.042, 0.006, 16).rotateX(Math.PI / 2), x, 1.256, 1.336, -0.5);
      Q.rod(black, 0.012, 0.3, 0.02, 0.98, 1.12, 0.25).put(black, new THREE.SphereGeometry(0.028, 10, 8), 0.02, 1.13, 1.158).box(dash, 1.3, 0.5, 0.012, 0, 1.08, 0.335);
      inside = Q.meshes(); for (const m of inside) m.name = 'fitInside';   /* (your own one's cabin takes their place: VehicleRenderer.ensureCabin) */
      // door handles and the seams of the doors
      for (const s of [1, -1]) { P.box(black, 0.02, 0.035, 0.13, 0.8 * s, 1.13, 0.47); }
    }
    // behind the cab: the window's rubber and two guard bars, the headboard's frame
    for (const y of [1.45, 1.62, 1.79]) P.rod(steel, 0.011, 1.16, 0, y, 0.235, 0, 0, Math.PI / 2); for (const x of [-0.56, 0, 0.56]) P.box(steel, 0.022, 0.5, 0.016, x, 1.62, 0.232);
    for (const s of [1, -1]) P.rod(steel, 0.018, 0.86, 0.72 * s, 1.44, 0.215); P.rod(steel, 0.018, 1.46, 0, 1.87, 0.215, 0, 0, Math.PI / 2);
    // the bed: stakes down its sides, the tailboard's hinges and chains, planks on the floor, the lamps' board
    for (const s of [1, -1]) { for (const z of [-0.05, -0.5, -0.95, -1.4, -1.84]) P.box(bed, 0.035, 0.34, 0.06, 0.845 * s, 0.9, z); P.box(steel, 0.03, 0.03, 2.1, 0.835 * s, 1.065, -0.8); }
    if (!far) { for (const s of [1, -1]) { P.box(steel, 0.07, 0.1, 0.03, 0.6 * s, 0.78, -1.905); P.rod(steel, 0.006, 0.3, 0.8 * s, 0.94, -1.82, 0.5); P.box(amber, 0.1, 0.05, 0.02, 0.78 * s, 0.64, -1.87); } for (let x = -0.7; x <= 0.71; x += 0.2) P.box(bed, 0.012, 0.012, 2.05, x, 0.765, -0.8); P.box(red, 1.1, 0.035, 0.006, 0, 0.99, -1.907); }
    return [...P.meshes(), ...inside];
  },
};
// (from the middle outward, up, ahead: is this left as it is?)
const BARE = {
  bolero: (x, y, z) => (z > 1.5 && y > 0.73 && y < 0.885 && x < 0.71) || (z < -1.55 && y > 0.62 && y < 0.9 && x > 0.615 && x < 0.76) || (z < -1.76 && y > 0.66 && x < 0.62 && y < 1.42),
};
/** A model just loaded (its materials put right already): the parts it lacks, and what of it takes no paint. */
export function fitParts(id, root) {
  if (root.userData.partsFit) return; root.userData.partsFit = true;
  if (FIT[id]) for (const n of ['lod0', 'lod1']) { const at = root.getObjectByName(n); if (at) for (const m of FIT[id](n === 'lod1')) at.add(m); }
  const bare = BARE[id]; if (bare) { root.updateMatrixWorld(true); const L = []; root.traverse((o) => { if (o.isMesh && !Array.isArray(o.material) && o.material.userData.kind === 'skin' && o.geometry.index) L.push(o); }); const p = new THREE.Vector3(), c = new THREE.Vector3(); let rest = null;
    for (const o of L) { let w = false; for (let q = o; q; q = q.parent) if (/^wheel/.test(q.name)) w = true; if (w) continue; const P = o.geometry.attributes.position, I = o.geometry.index, A = [], B = []; for (let i = 0; i < I.count; i += 3) { c.set(0, 0, 0); for (let k = 0; k < 3; k++) c.add(p.fromBufferAttribute(P, I.getX(i + k)).applyMatrix4(o.matrixWorld)); c.divideScalar(3); (bare(Math.abs(c.x), c.y, c.z) ? B : A).push(I.getX(i), I.getX(i + 1), I.getX(i + 2)); }
      if (!B.length || !A.length) continue; if (!rest) { rest = o.material.clone(); rest.name = 'skin_bare'; rest.userData = { ...o.material.userData, kind: 'keep' }; rest.color.setRGB(1, 1, 1); }
      const two = (L2) => { const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(o.geometry.attributes)) g.setAttribute(k, a); g.setIndex(L2); return g; }, m = new THREE.Mesh(two(B), rest); m.name = o.name + '_bare'; m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); o.parent.add(m); o.geometry = two(A); } }
}
