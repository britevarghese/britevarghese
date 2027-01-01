// Every vehicle's lamps, where its model has them (LampFits.js, measured on each: tools/dev/lampfit.mjs). They used to be guessed from the vehicle's size: a scooter's light came out of its leg shield, a lorry's from
// under the bumper, a Scorpio's from between its seats, and the glass one looked at stayed dark. From here: the marks the glow, the beam and the light on the road start from; the lit glass itself, a patch lying on the
// bodywork over each lamp; and the lamps of the autorickshaw, whose model has none.
import * as THREE from 'three';
import { LAMPS } from './LampFits.js';
const NX = 6, NY = 4, V = NX * NY;
export const LAMP_POINTS = V, LAMP_INDEX = (() => { const I = []; for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i; I.push(a, a + 1, a + NX, a + 1, a + NX + 1, a + NX); } return I; })();
export const LAMP_UV = (() => { const U = []; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) U.push(i / (NX - 1), j / (NY - 1)); return U; })();
const cache = {};
/** The lamps of a vehicle: { head: [Float32Array of 24 points, ...], tail: [...], mid: { head, tail } }, both sides of it, in its own frame; null for one that isn't measured. */
export function lampsOf(id) {
  if (cache[id] !== undefined) return cache[id]; const F = LAMPS[id]; if (!F) return (cache[id] = null); const o = { head: [], tail: [], mid: {} };
  for (const [k, L, s] of [['head', F[0], 1], ['tail', F[1], -1]]) for (const [x, y, w, h, how, Z] of L) {
    const round = how & 1; for (const m of x === 0 || how & 2 ? [1] : [1, -1]) { const P = new Float32Array(V * 3); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { let u = i / (NX - 1) * 2 - 1, v = j / (NY - 1) * 2 - 1; if (round) { const q = Math.max(Math.abs(u), Math.abs(v)), l = Math.hypot(u, v) || 1; u *= q / l; v *= q / l; } const n = j * NX + i; P[n * 3] = (x + u * w / 2) * m; P[n * 3 + 1] = y + v * h / 2; P[n * 3 + 2] = Z[n] / 1000 + s * 0.008; } P.right = m < 0; o[k].push(P); }
    if (!o.mid[k]) { const S = Z.slice().sort((a, b) => a - b); o.mid[k] = new THREE.Vector3(x, y, (s > 0 ? S[S.length - 4] : S[3]) / 1000); }
  }
  return (cache[id] = o);
}
// lit glass: brightest where the bulb is, the rest of the lens alight, soft at its edge
let lens; export function lensTexture() {
  if (lens) return lens; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), I = g.createImageData(64, 64);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const u = (x + 0.5) / 32 - 1, v = (y + 0.5) / 32 - 1, e = Math.min(1, (1 - Math.max(Math.abs(u), Math.abs(v))) * 7), r = Math.hypot(u, v), a = e * (0.42 + 0.08 * Math.sin(u * 26) + 0.6 * Math.exp(-r * r * 5)), q = Math.round(255 * Math.min(1, a)), i = (y * 64 + x) * 4; I.data[i] = I.data[i + 1] = I.data[i + 2] = q; I.data[i + 3] = 255; }
  g.putImageData(I, 0, 0); lens = new THREE.CanvasTexture(c); lens.colorSpace = THREE.SRGBColorSpace; lens.userData.shared = true; return lens;
}
export const lampMaterial = (vertexColors = false) => new THREE.MeshBasicMaterial({ map: lensTexture(), vertexColors, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, forceSinglePass: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
const geos = {};
/** Lit glass for one vehicle drawn by itself: [{ mesh, right }] for the head or the tail lamps; its own materials, shapes shared. */
export function lampGlass(id, k) {
  const L = lampsOf(id); if (!L) return []; const mat = lampMaterial(); return L[k].map((P, n) => { const key = `${id}|${k}|${n}`, g = (geos[key] ||= (() => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(P, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(LAMP_UV, 2)); q.setIndex(LAMP_INDEX); q.userData.shared = true; return q; })()), mesh = new THREE.Mesh(g, mat); mesh.name = 'lampGlass'; mesh.visible = false; mesh.renderOrder = 4; mesh.castShadow = false; return { mesh, right: P.right }; });
}
/** A model just loaded: its lamps' marks put where the lamps are, and lamps on the auto. */
export function fitLamps(id, root) {
  const L = lampsOf(id); if (!L || root.userData.lampsFit) return; root.userData.lampsFit = true;
  for (const [k, w] of [['light_head', L.mid.head], ['light_tail', L.mid.tail]]) for (const [S, m] of [['L', 1], ['R', -1]]) { const o = root.getObjectByName(`${k}_${S}`); if (o && w) o.position.set(w.x * m, w.y, w.z); }
  if (id === 'auto') for (const n of ['lod0', 'lod1']) { const at = root.getObjectByName(n); if (at) for (const m of autoLamps(L)) at.add(m); }
}
// two round headlamps in their rims and the lamps at its back corners, as on every auto
function autoLamps(L) {
  const chrome = new THREE.MeshStandardMaterial({ name: 'auto_lamp_rim', color: 0xb9bdc2, metalness: 0.85, roughness: 0.28 }), glass = new THREE.MeshStandardMaterial({ name: 'auto_lamp_glass', color: 0xdfe4e6, metalness: 0.35, roughness: 0.16 }), red = new THREE.MeshStandardMaterial({ name: 'auto_lamp_red', color: 0x9c1414, metalness: 0.05, roughness: 0.3 }), amber = new THREE.MeshStandardMaterial({ name: 'auto_lamp_amber', color: 0xd8780c, metalness: 0.05, roughness: 0.3 }), dark = new THREE.MeshStandardMaterial({ name: 'auto_lamp_back', color: 0x18191b, metalness: 0.1, roughness: 0.7 }), out = [], put = (g, m) => { const o = new THREE.Mesh(g, m); o.name = 'lamp'; out.push(o); };
  const { x, y, z } = L.mid.head, T = L.mid.tail; for (const s of [1, -1]) {
    put(new THREE.LatheGeometry([[0.056, 0.02], [0.071, 0.018], [0.076, 0], [0.074, -0.03], [0.06, -0.045]].map(([r, h]) => new THREE.Vector2(r, h)), 22).rotateX(Math.PI / 2).translate(x * s, y, z - 0.012), chrome); put(new THREE.SphereGeometry(0.12, 18, 6, 0, Math.PI * 2, 0, 0.5).rotateX(Math.PI / 2).translate(x * s, y, z - 0.109), glass);
    put(new THREE.BoxGeometry(0.094, 0.15, 0.02).translate(T.x * s, T.y, T.z - 0.004), dark); put(new THREE.BoxGeometry(0.08, 0.088, 0.02).translate(T.x * s, T.y - 0.022, T.z - 0.012), red); put(new THREE.BoxGeometry(0.08, 0.04, 0.02).translate(T.x * s, T.y + 0.047, T.z - 0.012), amber);
  } return out;
}
