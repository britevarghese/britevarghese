// What the shops sell, made as the things themselves: gold on velvet, phones with their screens on, shoes one could put on. Each ware is put together
// once out of small shapes, in its own colours, standing on y = 0 with its front to +z, and copied from then on. ware(name, v) gives
// { matte, shine }: what takes the room's light as everything else in there does, and what shines (metal, stones, glass, screens).
import * as THREE from 'three';

const C = (h) => new THREE.Color(h), GOLD = '#ffb528', GOLD2 = '#f0a01c', SILVER = '#dfe4ea', STEELD = '#9aa2aa';
const rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
class Make {
  constructor() { this.m = []; this.s = []; }
  // a shape in a colour; shine: metal or glass
  add(g, col, shine = false) { const n = g.index ? g.toNonIndexed() : g; if (!n.attributes.normal) n.computeVertexNormals(); const c = C(col); if (shine) c.multiplyScalar(1.3); const k = n.attributes.position.count, t = new Float32Array(k * 3); for (let i = 0; i < k; i++) { t[i * 3] = c.r; t[i * 3 + 1] = c.g; t[i * 3 + 2] = c.b; } n.setAttribute('color', new THREE.BufferAttribute(t, 3)); (shine ? this.s : this.m).push(n); return this; }
  box(w, h, d, x, y, z, col, shine) { return this.add(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), col, shine); }
  cyl(r0, r1, h, x, y, z, col, shine, seg = 14) { return this.add(new THREE.CylinderGeometry(r1, r0, h, seg).translate(x, y + h / 2, z), col, shine); }
  ball(r, x, y, z, col, shine, sx = 1, sy = 1, sz = 1, seg = 8) { if (r < 0.004) seg = 6; return this.add(new THREE.SphereGeometry(r, seg, Math.max(r < 0.004 ? 4 : 5, seg - 2)).scale(sx, sy, sz).translate(x, y, z), col, shine); }
  gem(r, x, y, z, col, sx = 1, sy = 1, sz = 0.6) { return this.add(new THREE.OctahedronGeometry(r, 0).scale(sx, sy, sz).translate(x, y, z), col, true); }
  ring(R, r, x, y, z, col, rx = 0, ry = 0, rz = 0, seg = 28, s2 = 6, arc = Math.PI * 2) { return this.add(new THREE.TorusGeometry(R, r, s2, seg, arc).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z), col, true); }
  turn(pts, seg, col, shine, f = (g) => g) { return this.add(f(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg)), col, shine); }
  tube(pts, r, col, shine, n = 24, seg = 6, closed = false) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), n, r, seg, closed), col, shine); }
  done() {
    const one = (L) => { if (!L.length) return null; let n = 0; for (const g of L) n += g.attributes.position.count; const out = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['normal', 3], ['color', 3]]) { const to = new Float32Array(n * s); let o = 0; for (const g of L) { const a = g.attributes[k].array; to.set(a, o); o += a.length; } out.setAttribute(k, new THREE.BufferAttribute(to, s)); } out.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); return out; };
    return { matte: one(this.m), shine: one(this.s) };
  }
}

// ---- the jeweller's. A bust: half a neck and shoulders in velvet, leaning back a little; front(x, y) how far forward its surface is there
const BUST = [[0.078, 0], [0.09, 0.02], [0.094, 0.07], [0.086, 0.115], [0.06, 0.15], [0.037, 0.178], [0.033, 0.215], [0.036, 0.23], [0, 0.232]];
const bustR = (y) => { for (let i = 1; i < BUST.length; i++) if (y <= BUST[i][1]) { const [r0, y0] = BUST[i - 1], [r1, y1] = BUST[i]; return r0 + (r1 - r0) * (y - y0) / (y1 - y0 || 1); } return 0.03; }, FLAT = 0.55;
const front = (x, y) => { const r = bustR(y); return FLAT * Math.sqrt(Math.max(0, r * r - x * x)) + 0.0025; };
const VELVET = ['#4a0c18', '#141418', '#e9dcc4', '#1c2a4a'];
// a string of things round the neck, `drop` down in front: at(t, x, y, z, slope) puts one there
const strung = (n, drop, at) => { for (let i = 0; i < n; i++) { const t = -1 + 2 * (i + 0.5) / n, x = 0.056 * Math.sin(t * 1.5) / Math.sin(1.5) * (1 + (1 - Math.abs(t)) * 0.12), y = 0.176 - drop * (1 - Math.abs(t) ** 2.1); at(t, x, y, front(x, y), Math.atan2(drop * 2.1 * Math.sign(t) * Math.abs(t) ** 1.1, 0.075)); } };
let BARE = false;   // (without the stand it's shown on: to be worn, player/Wear.js)
const neck = (v, more) => { const m = new Make(), b = VELVET[v % VELVET.length]; if (!BARE) m.turn(BUST, 26, b, false, (g) => g.scale(1, 1, FLAT)); more(m, rng(77 + v * 31)); return m.done(); };
const WARES = {
  // coins with a goddess on them, one over the other all the way round
  kasumala: (v) => neck(v, (m) => { strung(27, 0.1, (t, x, y, z, a) => { m.add(new THREE.CylinderGeometry(0.0078, 0.0078, 0.0014, 12).rotateX(Math.PI / 2).translate(0, -0.004, 0).rotateZ(a * 0.6).translate(x, y, z + 0.002 + (Math.round((t + 1) * 13) % 2) * 0.0012), GOLD, true); m.ball(0.0019, x, y + 0.0036, z + 0.003, GOLD2, true); }); m.cyl(0.0001, 0.0001, 0.0001, 0, 0, 0, GOLD, true); m.add(new THREE.CylinderGeometry(0.0145, 0.0145, 0.002, 22).rotateX(Math.PI / 2).translate(0, 0.062, front(0, 0.062) + 0.002), GOLD, true); m.ring(0.0145, 0.0014, 0, 0.062, front(0, 0.062) + 0.003, GOLD2); m.gem(0.0062, 0, 0.062, front(0, 0.062) + 0.0045, '#d0142c'); for (const s of [-1, 0, 1]) m.ball(0.0024, s * 0.008, 0.044 - (s ? 0 : 0.003), front(0, 0.05) + 0.002, GOLD, true, 1, 1.5, 1); }),
  // green stones shaped as mango leaves, each in its gold frame
  palakka: (v) => neck(v, (m) => { strung(19, 0.088, (t, x, y, z, a) => { const g = (r, sx, sy, dz, c) => m.add(new THREE.SphereGeometry(r, 10, 7).scale(sx, sy, 0.32).rotateZ(a * 0.75).translate(x, y - 0.004, z + dz), c, true); g(0.0086, 0.62, 1.12, 0.001, GOLD); g(0.0066, 0.6, 1.14, 0.0026, '#0e8a44'); }); m.add(new THREE.SphereGeometry(0.016, 14, 9).scale(0.72, 1.05, 0.3).translate(0, 0.07, front(0, 0.07) + 0.002), GOLD, true); m.add(new THREE.SphereGeometry(0.0125, 14, 9).scale(0.7, 1.05, 0.32).translate(0, 0.07, front(0, 0.07) + 0.0045), '#0e8a44', true); m.ball(0.003, 0, 0.0505, front(0, 0.05) + 0.003, GOLD, true, 1, 1.4, 1); }),
  // jasmine buds in gold, hanging side by side
  mullamottu: (v) => neck(v, (m) => { strung(33, 0.08, (t, x, y, z, a) => { m.add(new THREE.SphereGeometry(0.0028, 6, 4).scale(1, 2.5, 1).translate(0, -0.0068, 0).rotateZ(a * 0.55).translate(x, y, z + 0.002), GOLD, true); m.ball(0.0017, x, y, z + 0.002, GOLD2, true); }); strung(38, 0.074, (t, x, y, z) => m.ball(0.0015, x, y + 0.004, z + 0.002, GOLD, true, 1, 1, 1, 6)); }),
  // a fine chain with a locket
  chain: (v) => neck(v, (m, R) => { strung(74, 0.096, (t, x, y, z, a) => m.add(new THREE.TorusGeometry(0.0017, 0.0006, 3, 6).rotateY(Math.round((t + 1) * 37) % 2 ? 1.2 : 0).rotateZ(a).translate(x, y, z + 0.0012), GOLD, true)); const z = front(0, 0.075) + 0.0025; if (v % 3 === 0) { m.ring(0.0072, 0.0012, 0, 0.0715, z, GOLD); m.gem(0.005, 0, 0.0715, z + 0.001, ['#d0142c', '#1a4ad0', '#f4f8ff'][Math.floor(R() * 3)]); } else if (v % 3 === 1) { for (const s of [-1, 1]) m.ball(0.0042, s * 0.0032, 0.0735, z, GOLD, true, 1, 1, 0.5); m.add(new THREE.ConeGeometry(0.0066, 0.009, 14).rotateX(Math.PI).scale(1, 1, 0.42).translate(0, 0.067, z), GOLD, true); } else { m.box(0.0022, 0.017, 0.002, 0, 0.061, z, GOLD, true); m.box(0.0105, 0.0022, 0.002, 0, 0.0712, z, GOLD, true); } }),
  // two pearls' strings and a ruby
  pearls: (v) => neck(v, (m) => { for (const d of [0.058, 0.078]) strung(d > 0.06 ? 42 : 36, d, (t, x, y, z) => m.ball(0.0026, x, y, z + 0.002, '#fbf4ea', true)); const z = front(0, 0.09) + 0.003; m.ring(0.0085, 0.0016, 0, 0.0885, z, GOLD); m.gem(0.0066, 0, 0.0885, z + 0.0015, '#c0122a'); }),
  // bangles on their roller
  bangles: (v) => { const m = new Make(), R = rng(9 + v), n = BARE ? 4 : 7; if (!BARE) m.turn([[0, 0], [0.02, 0], [0.026, 0.012], [0.026, 0.15], [0.02, 0.162], [0, 0.162]], 20, VELVET[v % 4], false, (g) => g.rotateZ(Math.PI / 2).translate(0.081, 0.036, 0)); if (!BARE) for (const s of [-1, 1]) m.box(0.012, 0.03, 0.05, s * 0.086, 0, 0, '#2a1a12'); for (let k = 0; k < n; k++) { const x = -0.06 + k * 0.02, w = 0.0022 + R() * 0.0016; m.add(new THREE.TorusGeometry(0.0305, w, 7, 34).rotateY(Math.PI / 2).translate(x, 0.0315, 0), k % 3 === 1 ? GOLD2 : GOLD, true); if ((k + v) % 3 === 0) for (let q = 0; q < 16; q++) { const a = q / 16 * 6.283; m.gem(0.0024, x, 0.0315 + Math.cos(a) * 0.0332, Math.sin(a) * 0.0332, q % 2 ? '#c8142c' : '#0e8a44', 1, 1, 1); } } return m.done(); },
  // rings in their slotted tray, three rows
  rings: (v) => { const m = new Make(), R = rng(41 + v * 7), c = VELVET[v % 4]; if (BARE) { m.add(new THREE.TorusGeometry(0.0092, 0.0014, 6, 22).translate(0, 0.0095, 0), GOLD, true); m.gem(0.005, 0, 0.0205, 0, v % 2 ? '#d0142c' : '#f6faff', 1, 0.8, 1); m.ring(0.0042, 0.0009, 0, 0.0186, 0, GOLD2, Math.PI / 2, 0, 0, 12, 5); return m.done(); } m.box(0.2, 0.016, 0.13, 0, 0, 0, '#2a1a12'); m.box(0.19, 0.012, 0.12, 0, 0.012, 0, c); for (let r = 0; r < 3; r++) { m.add(new THREE.CylinderGeometry(0.011, 0.011, 0.184, 8).rotateZ(Math.PI / 2).translate(0, 0.022, -0.038 + r * 0.038), c); for (let k = 0; k < 7; k++) { if (R() < 0.1) continue; const x = -0.078 + k * 0.026, z = -0.038 + r * 0.038; m.add(new THREE.TorusGeometry(0.0092, 0.0013, 5, 13).rotateY(0.25).translate(x, 0.0345, z), GOLD, true); const s = R(); if (s < 0.6) { m.gem(0.0044, x, 0.0452, z, ['#f6faff', '#d0142c', '#0e8a44', '#1a4ad0'][Math.floor(R() * 4)], 1, 0.8, 1); m.ring(0.0036, 0.0008, x, 0.0437, z, GOLD2, Math.PI / 2, 0, 0, 8, 4); } else m.ball(0.0036, x, 0.0436, z, GOLD, true, 1.2, 0.5, 1); } } return m.done(); },
  // jhumkas: a pair on a card
  jhumka: (v) => { const m = new Make(); if (!BARE) m.add(new THREE.BoxGeometry(0.075, 0.095, 0.004).rotateX(-0.16).translate(0, 0.0475, 0), VELVET[(v + 2) % 4]); if (!BARE) m.box(0.07, 0.006, 0.05, 0, 0, -0.012, '#2a1a12'); for (const s of [-1, 1]) { const x = s * 0.0165, z = 0.012; m.gem(0.0046, x, 0.077, z - 0.004, v % 2 ? '#d0142c' : '#0e8a44'); m.ring(0.0056, 0.001, x, 0.077, z - 0.005, GOLD); m.ball(0.0018, x, 0.0665, z, GOLD, true); m.turn([[0.0008, 0.024], [0.004, 0.0215], [0.0085, 0.0145], [0.0118, 0.0062], [0.0125, 0.0025], [0.0112, 0.001]], 18, GOLD, true, (g) => g.translate(x, 0.039, z)); for (let q = 0; q < 11; q++) { const a = q / 11 * 6.283; m.ball(0.0017, x + Math.cos(a) * 0.0112, 0.0372, z + Math.sin(a) * 0.0112, q % 2 ? GOLD : '#fbf4ea', true, 1, 1.3, 1, 6); } } return m.done(); },
  // a broad bridal belt laid on a slope
  belt: (v) => { const m = new Make(); if (!BARE) m.add(new THREE.BoxGeometry(0.34, 0.004, 0.1).rotateX(0.5).translate(0, 0.03, 0), VELVET[v % 4]); for (let k = 0; k < 15; k++) { const x = -0.147 + k * 0.021, f = (g) => (BARE ? g.translate(x, 0, 0) : g.rotateX(-Math.PI / 2 + 0.5).translate(x, 0.034, 0.002)); m.add(f(new THREE.BoxGeometry(0.019, 0.026, 0.0026)), GOLD, true); m.add(f(new THREE.OctahedronGeometry(0.005, 0).scale(1, 1.2, 0.5).translate(0, 0, 0.0025)), k % 2 ? '#c8142c' : '#0e8a44', true); m.add(f(new THREE.TorusGeometry(0.0078, 0.0009, 5, 14).translate(0, 0, 0.002)), GOLD2, true); } return m.done(); },
  // a watch on its cushion
  watch: (v) => { const m = new Make(), st = v % 2 ? '#3a2418' : null, c = v % 3 ? SILVER : GOLD; if (!BARE) m.add(new THREE.CylinderGeometry(0.021, 0.021, 0.05, 16).rotateZ(Math.PI / 2).translate(0, 0.021, 0), '#ece4d4'); m.add(new THREE.TorusGeometry(0.0235, 0.0024, 5, 30).scale(1, 1, 3.2).rotateY(Math.PI / 2).translate(0, 0.022, 0), st || c, !st); const f = (g) => (BARE ? g.translate(0, 0.0455, 0) : g.rotateX(Math.PI / 2 - 0.75).translate(0, 0.0395, 0.0185)); m.add(f(new THREE.CylinderGeometry(0.0145, 0.0155, 0.006, 26)), c, true); m.add(f(new THREE.CylinderGeometry(0.0125, 0.0125, 0.0004, 26).translate(0, 0.0032, 0)), ['#101418', '#f6f6f0', '#12305a'][v % 3], true); for (let q = 0; q < 12; q++) { const a = q / 12 * 6.283; m.add(f(new THREE.BoxGeometry(0.0009, 0.0004, 0.0024).translate(0, 0.0036, 0.0105).rotateY(a)), v % 3 === 1 ? '#222' : '#fff', true); } m.add(f(new THREE.BoxGeometry(0.001, 0.0004, 0.0075).translate(0, 0.0038, 0.0032).rotateY(2.1)), v % 3 === 1 ? '#222' : '#fff', true); m.add(f(new THREE.BoxGeometry(0.0009, 0.0004, 0.0098).translate(0, 0.0039, 0.0044).rotateY(-0.9)), v % 3 === 1 ? '#222' : '#fff', true); return m.done(); },
  // ---- phones: on a stand, leaning back, the screen on
  phone: (v) => { const m = new Make(), R = rng(13 + v * 17), body = ['#16181c', '#e8eaec', '#2a3a5a', '#5a2a3a', '#2a4a3a'][v % 5], f = (g) => g.rotateX(-0.3).translate(0, 0.079, 0); const S = (w, h, r) => { const s = new THREE.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); return s; };
    m.add(f(new THREE.ExtrudeGeometry(S(0.075, 0.156, 0.009), { depth: 0.006, bevelEnabled: true, bevelSize: 0.001, bevelThickness: 0.001, bevelSegments: 2, curveSegments: 5 }).translate(0, 0, -0.004)), body, true); m.add(f(new THREE.ShapeGeometry(S(0.07, 0.15, 0.007), 5).translate(0, 0, 0.0034)), '#050608', true);
    const sky = [['#2a6ad8', '#8ac8f4'], ['#8a2a9a', '#f48ab0'], ['#e07a2a', '#f8d88a'], ['#0e5a4a', '#8ae0b0'], ['#1a1a40', '#5a6ae0']][v % 5]; for (let k = 0; k < 6; k++) { const c = C(sky[0]).lerp(C(sky[1]), k / 5); m.add(f(new THREE.PlaneGeometry(0.066, 0.0235).translate(0, 0.0605 - k * 0.0235, 0.0037)), '#' + c.getHexString()); } for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++) m.add(f(new THREE.PlaneGeometry(0.0098, 0.0098).translate(-0.0232 + a * 0.0155, -0.018 - b * 0.0165, 0.0041)), ['#f4f4f4', '#34c060', '#e84a3a', '#3a8af0', '#f0b020', '#8a4ae0'][Math.floor(R() * 6)]); m.add(f(new THREE.PlaneGeometry(0.03, 0.009).translate(0, 0.036, 0.0041)), '#ffffff');
    m.add(new THREE.BoxGeometry(0.05, 0.005, 0.07).translate(0, 0.0025, -0.012), '#c8ccd0', true); m.add(new THREE.BoxGeometry(0.03, 0.1, 0.004).rotateX(-0.3).translate(0, 0.05, -0.022), '#c8ccd0', true); m.box(0.036, 0.0005, 0.02, 0, 0.0052, 0.012, '#fff8d0'); return m.done(); },
  // ---- spectacles, folded out on their stand
  specs: (v) => { const m = new Make(), c = ['#17181a', '#6a3416', '#c8a04a', '#8a1c2a', '#2a3a6a', '#cfd4da'][v % 6], r = v % 2 ? 0.0225 : 0.021, sq = v % 2 ? 0.8 : 1; for (const s of [-1, 1]) { m.add(new THREE.TorusGeometry(r, 0.0019, 6, 26).scale(1.12, sq, 1).translate(s * 0.032, 0.028, 0.055), c, true); if (!BARE || v % 4 === 3) m.add(new THREE.CircleGeometry(r, 22).scale(1.1, sq, 1).translate(s * 0.032, 0.028, 0.055), v % 4 === 3 ? '#20242a' : '#cfe0ea', true); m.tube([[s * 0.057, 0.032, 0.054], [s * 0.066, 0.033, 0.045], [s * 0.066, 0.033, -0.04], [s * 0.064, 0.02, -0.062]], 0.0016, c, true, 14, 5); } m.tube([[-0.0085, 0.033, 0.056], [0, 0.0365, 0.058], [0.0085, 0.033, 0.056]], 0.0016, c, true, 8, 5); if (!BARE) m.box(0.03, 0.03, 0.012, 0, 0, 0.04, '#e8e8e4'); return m.done(); },
};
const _cache = new Map();
/** { matte, shine } of a ware (shared: clone before moving). */
export function ware(name, v = 0) { const k = `${name}|${v}`; let w = _cache.get(k); if (!w) _cache.set(k, w = WARES[name](v)); return w; }
/** the same without its stand, to put on */
export function bare(name, v = 0) { const k = `bare ${name}|${v}`; let w = _cache.get(k); if (!w) { BARE = true; try { _cache.set(k, w = WARES[name](v)); } finally { BARE = false; } } return w; }
export const isBare = () => BARE;
export const hasWare = (name) => !!WARES[name], wareNames = () => Object.keys(WARES);
export const addWares = (more) => Object.assign(WARES, more);
export { Make, C, GOLD, GOLD2, SILVER, STEELD, rng, VELVET };

// What metal, stones and glass look like from any side: a studio's lamps and dark corners, caught in one picture
let _cap = null;
export function shineMaterial() {
  if (_cap) return _cap; const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.fillStyle = '#1a1a1a'; g.fillRect(0, 0, N, N);
  const disc = (x, y, r, stops) => { const G = g.createRadialGradient(x * N, y * N, 0, x * N, y * N, r * N); for (const [o, q] of stops) G.addColorStop(o, q); g.fillStyle = G; g.fillRect(0, 0, N, N); };
  disc(0.5, 0.5, 0.52, [[0, '#d2d2d2'], [0.5, '#b0b0b0'], [0.8, '#787878'], [0.93, '#565656'], [1, '#6a6a6a']]);
  g.globalCompositeOperation = 'lighter'; g.save(); g.beginPath(); g.arc(N / 2, N / 2, N / 2, 0, 7); g.clip();
  disc(0.36, 0.26, 0.2, [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,0.75)'], [1, 'rgba(255,255,255,0)']]); disc(0.7, 0.36, 0.12, [[0, 'rgba(255,255,255,0.85)'], [1, 'rgba(255,255,255,0)']]); disc(0.3, 0.76, 0.16, [[0, 'rgba(190,190,190,0.6)'], [1, 'rgba(190,190,190,0)']]); disc(0.76, 0.76, 0.12, [[0, 'rgba(160,160,160,0.5)'], [1, 'rgba(160,160,160,0)']]);
  g.globalAlpha = 0.35; g.fillStyle = '#fff'; g.save(); g.translate(N * 0.5, N * 0.5); g.rotate(-0.5); g.fillRect(-N, -N * 0.2, N * 2, N * 0.035); g.restore(); g.restore(); g.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (_cap = new THREE.MeshMatcapMaterial({ name: 'shine', matcap: t, vertexColors: true, side: THREE.DoubleSide, fog: false }));
}
// ... and what cloth, wood, food look like: light from above and in front, soft into the shade
let _soft = null;
export function matteMaterial() {
  if (_soft) return _soft; const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), I = g.createImageData(N, N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + 0.5) / N * 2 - 1, y = 1 - (j + 0.5) / N * 2, r = Math.min(1, Math.hypot(x, y)), k = r > 0 ? Math.min(1, 1 / Math.max(r, 1)) : 1, z = Math.sqrt(Math.max(0, 1 - r * r)); const l = Math.max(0, x * k * -0.28 + y * k * 0.66 + z * 0.7), v = Math.min(1, 0.3 + 0.24 * (y * k * 0.5 + 0.5) + 0.52 * l), o = (j * N + i) * 4, q = Math.round(255 * v ** (1 / 2.2)); I.data[o] = I.data[o + 1] = I.data[o + 2] = q; I.data[o + 3] = 255; }
  g.putImageData(I, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (_soft = new THREE.MeshMatcapMaterial({ name: 'matte', matcap: t, vertexColors: true, side: THREE.DoubleSide, fog: false }));
}
// (a dark, thin film: from Medium up the light is added up before the picture's developed, and a pale one hid the gold behind it in milk)
let _pane = null;
export const paneMaterial = () => (_pane ||= new THREE.MeshBasicMaterial({ name: 'pane', color: 0x59666b, transparent: true, opacity: 0.085, depthWrite: false, side: THREE.DoubleSide, fog: false }));
