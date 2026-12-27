// The names Kerala's working vehicles go by: painted across the top of an autorickshaw's windscreen and on the back of
// its hood, over a lorry's cab, on a bus, with the board that says where it is going. Drawn as the number plates are
// (Plates.js): one picture, one draw for all of the traffic's. No two near each other have the same one.
import * as THREE from 'three';
import { plateMaterial } from './Plates.js';

const W = 1024, H = 2048, SW = 512, SH = 64;   // 2 x 32 strips
const AUTO = ['Amma', 'അമ്മ', 'Ponnu', 'Devika', 'Safa', 'Chithira', 'ചിത്തിര', 'Aiswarya', 'Marwa', 'Thushara', 'Nandanam', 'നന്ദനം', 'Kunjumol', 'Pournami', 'പൗർണമി', 'Al Ameen', 'Little Star', 'Mizhi', 'Vismaya', 'Kannan', 'Rose Mary', 'Theertha', 'Malabar', 'മലബാർ', 'Unni', 'Hridyam', 'Jumana', 'Achu & Appu', 'Nila', 'Punchiri'];
const BUS = ['Sagara', 'Kadathanadan', 'Malabar Queen', 'Sree Lakshmi', 'Asian', 'Thejas', 'Royal Star', 'Parvathy', 'Kingfisher', 'Al Noor', 'St. Thomas', 'Monsoon'];
const LORRY = ['Sree Bhadra', 'Good Luck', 'King of Road', 'Annapoorna', 'Al Madeena', 'Holy Family', 'Bharath', 'Kaveri', 'Sea Queen', 'Three Brothers'];
const BACK = ['Sound Horn', 'Horn Please', 'Keep Distance', 'Stop · Go Slow'];
const TO = Array(10).fill('');   // (boards written as they're needed: where that bus is going, boardFor)
const ALL = [...AUTO, ...BUS, ...LORRY, ...BACK, ...TO], at = { auto: 0, bus: AUTO.length, lorry: AUTO.length + BUS.length, back: AUTO.length + BUS.length + LORRY.length, to: AUTO.length + BUS.length + LORRY.length + BACK.length };

// where they go: [what, width, height, x, y, z, lean] in the vehicle's own space, in front (f) and behind (r)
const FITS = {
  auto: { f: [['name', 0.72, 0.1, 0, 1.555, 0.677, -0.576]], r: [['name', 0.66, 0.11, 0, 1.475, -1.175, -0.32]] },
  minitruck: { f: [['name', 0.9, 0.11, 0, 1.69, 1.222, -0.97]], r: [] },
  pvtbus: { f: [['name', 1.6, 0.2, 0, 2.12, 4.485, -0.35], ['to', 0.72, 0.17, -0.5, 1.47, 4.645, -0.17]], r: [['name', 1.5, 0.22, 0, 1.2, -4.63, 0]] },
  ksrtc: { f: [['to', 1.35, 0.2, 0, 2.62, 4.995, -0.39]], r: [] },
  lorry: { f: [['name', 1.7, 0.19, 0, 2.86, 3.745, -0.4]], r: [['name', 1.5, 0.2, 0, 2.02, -4.15, 0], ['back', 1.3, 0.17, 0, 1.36, -4.14, 0]] },
};
const LIST = { auto: ['auto', AUTO.length], minitruck: ['auto', AUTO.length], pvtbus: ['bus', BUS.length], lorry: ['lorry', LORRY.length], ksrtc: ['to', TO.length] };
// the names one of this type can have: [the first, how many], or null
export const nameRange = (type) => { const L = LIST[type]; return L ? [at[L[0]], L[1]] : null; };
export const nameFor = (type, seed) => { const R = nameRange(type); return R ? R[0] + (((Math.imul((seed | 0) + 3, 2246822519) >>> 9) & 0xffff) % R[1]) : -1; };
// the strip of a part: its name, or by the name what the other boards say
const strip = (what, i, c) => (what === 'name' ? i : what === 'back' ? at.back + (i % BACK.length) : c?.board ?? (i >= at.to ? i : at.to));
// the board for a place: written on one of the strips kept for it, the one longest not asked for (or already there)
const said = new Map(); let turn = 0;
export function boardFor(text) {
  const t = text.toUpperCase().slice(0, 18); let q = said.get(t); if (q) { q.t = ++turn; return q.i; } let i = at.to + said.size; if (said.size >= TO.length) { let old = null, k = null; for (const [n, w] of said) if (!old || w.t < old.t) { old = w; k = n; } i = old.i; said.delete(k); }
  said.set(t, { i, t: ++turn }); const tx = texture(), g = tx.image.getContext('2d'), x = (i & 1) * SW, y = (i >> 1) * SH, [bg, fg] = [['#f3c81c', '#121212'], ['#f4f2ea', '#b01018']][i & 1]; g.save(); g.fillStyle = bg; g.fillRect(x, y, SW, SH); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 50px Arial, sans-serif'; g.fillText(t, x + SW / 2, y + SH / 2 + 2, SW - 30); g.restore(); tx.needsUpdate = true; return i;
}

let _tex = null;
function texture() {
  if (_tex) return _tex;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  const BAND = [['#b3161c', '#ffe45c'], ['#0f3f8c', '#ffffff'], ['#0d0d10', '#f4c430'], ['#0e6b3a', '#fff3c4'], ['#f0c020', '#a01010'], ['#5a1466', '#ffd9f2'], ['#f2f0e6', '#b01018'], ['#0b6d78', '#ffffff'], ['#d8541a', '#fff6d8']];
  const FACE = ['bold italic 46px Georgia, serif', 'bold 44px Arial, sans-serif', 'italic bold 47px "Brush Script MT", "Comic Sans MS", cursive', 'bold 42px "Trebuchet MS", Verdana, sans-serif', 'bold 45px "Times New Roman", serif'];
  g.textAlign = 'center'; g.textBaseline = 'middle';
  ALL.forEach((t, i) => {
    const x = (i & 1) * SW, y = (i >> 1) * SH, to = i >= at.to, back = i >= at.back && !to, [bg, fg] = to ? [['#f3c81c', '#121212'], ['#f4f2ea', '#b01018']][i & 1] : back ? ['#f0c020', '#101010'] : BAND[(i * 4 + (i >> 3)) % BAND.length];
    g.save(); g.beginPath(); g.rect(x, y, SW, SH); g.clip(); g.fillStyle = bg; g.fillRect(x, y, SW, SH);
    if (!to) {   // (a line round it, a flower or a star at either end)
      g.strokeStyle = fg; g.lineWidth = 3; g.strokeRect(x + 5, y + 5, SW - 10, SH - 10);
      for (const e of [36, SW - 36]) { g.fillStyle = fg; g.beginPath(); const n = i % 2 ? 5 : 8, r1 = i % 2 ? 7 : 11; for (let k = 0; k < n * 2; k++) { const a = (k * Math.PI) / n - Math.PI / 2, r = k % 2 ? r1 : 17; g.lineTo(x + e + Math.cos(a) * r, y + SH / 2 + Math.sin(a) * r); } g.fill(); if (n === 8) { g.fillStyle = bg; g.beginPath(); g.arc(x + e, y + SH / 2, 5, 0, 7); g.fill(); } }
    }
    const ml = /[\u0d00-\u0d7f]/.test(t); g.font = to ? 'bold 50px Arial, sans-serif' : ml ? 'bold 38px "Noto Sans Malayalam", "Nirmala UI", Kartika, sans-serif' : FACE[(i * 3) % FACE.length];
    if (!to && !back) { g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillText(t, x + SW / 2 + 2.5, y + SH / 2 + 4.5, SW - 130); }
    g.fillStyle = fg; g.fillText(t, x + SW / 2, y + SH / 2 + 2, SW - (to ? 30 : 130));
    const d = g.createLinearGradient(0, y, 0, y + SH); d.addColorStop(0, 'rgba(90,70,45,0)'); d.addColorStop(1, `rgba(90,70,45,${0.08 + (i % 4) * 0.06})`); g.fillStyle = d; g.fillRect(x, y, SW, SH);
    g.restore();
  });
  _tex = new THREE.CanvasTexture(cv); _tex.userData.shared = true; _tex.colorSpace = THREE.SRGBColorSpace; _tex.anisotropy = 8;
  return _tex;
}
function rect(i, w, h, out) {
  // (a wide board shows the whole strip, a short one its middle: the letters keep their shape as far as they can)
  out[0] = ((i & 1) * SW + 1.5) / W; out[1] = 1 - ((i >> 1) * SH + SH - 1.5) / H; out[2] = (SW - 3) / W; out[3] = (SH - 3) / H; return out;
}
function place([, w, h, x, y, z, a], e, M) {
  const c = Math.cos(a), s = Math.sin(a);
  return M.set(e * w, 0, 0, x, 0, c * h, -s, y, 0, e * s * h, e * c, z, 0, 0, 0, 1);
}

const _w = new THREE.Matrix4();
export class TrafficNames {
  constructor(scene, cap, near) {
    const g = new THREE.PlaneGeometry(1, 1);
    this.rects = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.rects.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aPlate', this.rects);
    this.mesh = near.add(new THREE.InstancedMesh(g, plateMaterial(true, texture()), cap)) || null;
    this.mesh.name = 'names'; this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.receiveShadow = false; scene.add(this.mesh);
    this.cap = cap; this.n = 0; this.fits = {}; this._r = [];
    for (const [t, F] of Object.entries(FITS)) this.fits[t] = [F.f.map((q) => [q, place(q, 1, new THREE.Matrix4())]), F.r.map((q) => [q, place(q, -1, new THREE.Matrix4())])];
  }
  begin() { this.n = 0; }
  // c: the vehicle; M: its matrix; along: how far ahead of its middle the camera is
  add(c, M, along) {
    const F = this.fits[c.type]; if (!F || c.type === 'ksrtc' && (c.parked || c.board == null)) return;
    const i = (c.name ??= nameFor(c.type, c.id)); if (i < 0) return;
    for (const [q, P] of F[along > 0 ? 0 : 1]) {
      if (this.n >= this.cap) return;
      if (q[0] === 'to' && c.board == null) continue; const r = rect(strip(q[0], i, c), q[1], q[2], this._r), A = this.rects.array, o = this.n * 4; A[o] = r[0]; A[o + 1] = r[1]; A[o + 2] = r[2]; A[o + 3] = r[3];
      this.mesh.setMatrixAt(this.n++, _w.multiplyMatrices(M, P));
    }
  }
  end(night) {
    const m = this.mesh; m.count = this.n; m.visible = this.n > 0; if (!this.n) return;
    m.instanceMatrix.needsUpdate = true; this.rects.needsUpdate = true; m.material.emissiveIntensity = night > 0.35 ? 0.12 : 0;
  }
}
// one vehicle's own (taken by the player): a mesh for its body
export function nameMesh(type, i) {
  const F = FITS[type]; if (!F || !(i >= 0)) return null;
  const pos = [], nor = [], uv = [], idx = [], M = new THREE.Matrix4(), v = new THREE.Vector3(), r = [];
  for (const [L, e] of [[F.f, 1], [F.r, -1]]) for (const q of L) {
    place(q, e, M); rect(strip(q[0], i), q[1], q[2], r); const o = pos.length / 3, el = M.elements;
    for (const [x, y] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) { v.set(x, y, 0).applyMatrix4(M); pos.push(v.x, v.y, v.z); nor.push(0, el[9], el[10]); uv.push(r[0] + (x + 0.5) * r[2], r[1] + (y + 0.5) * r[3]); }
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, (nameMesh.mat ||= plateMaterial(false, texture()))); m.name = 'names'; return m;
}
