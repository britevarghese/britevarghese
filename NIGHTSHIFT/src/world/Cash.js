// Money one can see and take: bundles of a hundred notes with the bank's paper band round them, five hundreds, two hundreds and hundreds, each a thing of its own on the shelf - and gone from it once it's in the bag.
// (They were painted blocks, part of the furniture: the bag filled and the racks stayed as they were.) The notes are nobody's real ones.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const KINDS = [{ v: 500, lakh: 0.5, base: '#a9a898', dark: '#4c5148', ink: '#6b6f60', two: '#8f8b7a' }, { v: 200, lakh: 0.2, base: '#e2a53c', dark: '#7a4a10', ink: '#b06a1a', two: '#f0c878' }, { v: 100, lakh: 0.1, base: '#a79bc6', dark: '#443a68', ink: '#6c5f98', two: '#c9c0de' }];
export const LAKH = KINDS.map((k) => k.lakh);
const S = 512, W = 0.15, H = 0.0125, D = 0.067, rect = (x, y, w, h) => [x / S, 1 - (y + h) / S, w / S, h / S];
const FACE = (i) => rect(2, 2 + i * 134, 290, 128), LONG = (i) => rect(296, 2 + i * 134, 212, 26), SHORT = (i) => rect(296, 32 + i * 134, 100, 26), BAND = (i) => rect(296, 62 + i * 134, 60, 66);

// the picture of all three: a note's face, the edges of a hundred of them, the band
export function cashTexture() {
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647; g.fillStyle = '#d8d4c6'; g.fillRect(0, 0, S, S);
  KINDS.forEach((K, i) => {
    const y = 2 + i * 134, w = 290, h = 128; g.save(); g.beginPath(); g.rect(2, y, w, h); g.clip(); const G = g.createLinearGradient(2, y, 2 + w, y + h); G.addColorStop(0, K.two); G.addColorStop(0.5, K.base); G.addColorStop(1, K.two); g.fillStyle = G; g.fillRect(2, y, w, h);
    // (fine wavy lines, rosettes, a coconut palm over water, the value)
    g.lineWidth = 0.6; for (let k = 0; k < 26; k++) { g.strokeStyle = k % 2 ? K.ink + '55' : K.dark + '33'; g.beginPath(); for (let x = 0; x <= w; x += 4) g.lineTo(2 + x, y + 5 + k * 4.8 + Math.sin(x * 0.045 + k * 0.5) * 5); g.stroke(); }
    for (const [rx, rr] of [[70, 34], [232, 26]]) for (let a = 0; a < 18; a++) { g.strokeStyle = K.ink + '88'; g.beginPath(); g.ellipse(2 + rx, y + 66, rr, rr * 0.42, a * Math.PI / 18, 0, 7); g.stroke(); }
    g.fillStyle = K.dark + 'cc'; g.beginPath(); g.moveTo(84, y + 104); g.quadraticCurveTo(76, y + 70, 88, y + 40); g.lineTo(92, y + 40); g.quadraticCurveTo(82, y + 70, 92, y + 104); g.fill(); for (let a = 0; a < 7; a++) { g.save(); g.translate(90, y + 40); g.rotate(-2.9 + a * 0.45); g.beginPath(); g.ellipse(15, 0, 16, 3.2, 0, 0, 7); g.fill(); g.restore(); } g.fillRect(58, y + 104, 72, 2.5);
    g.fillStyle = K.dark; g.font = '800 30px Arial, sans-serif'; g.textAlign = 'left'; g.fillText('₹' + K.v, 10, y + 32); g.textAlign = 'right'; g.font = '800 34px Arial, sans-serif'; g.fillText('₹' + K.v, 284, y + 118); g.font = '700 9px Arial, sans-serif'; g.fillText('KAYAL NOTE', 284, y + 16); g.textAlign = 'left'; g.font = '600 9px Arial, sans-serif'; g.fillText(`${(3 + i)}KB ${482913 + i * 7717}`, 10, y + 118);
    g.fillStyle = K.dark + '99'; for (let k = 0; k < 6; k++) g.fillRect(205, y + 4 + k * 21, 2.2, 12); g.strokeStyle = K.dark + '88'; g.lineWidth = 2; g.strokeRect(5, y + 3, w - 6, h - 6);
    // the band across it, stamped and signed
    g.fillStyle = '#efe6cf'; g.fillRect(112, y, 68, h); g.fillStyle = 'rgba(60,40,20,0.35)'; g.fillRect(111, y, 1.5, h); g.fillRect(179, y, 1.5, h); g.fillStyle = '#8a2020'; g.font = '700 10px Arial, sans-serif'; g.textAlign = 'center'; g.fillText('KAYAL BANK', 146, y + 20); g.fillStyle = '#3a3026'; g.font = '700 12px Arial, sans-serif'; g.fillText(`100 × ${K.v}`, 146, y + 40); g.font = '600 9px Arial, sans-serif'; g.fillText(`₹ ${(K.v * 100).toLocaleString('en-IN')}`, 146, y + 54);
    g.strokeStyle = 'rgba(70,40,130,0.75)'; g.lineWidth = 1.6; g.beginPath(); g.arc(146, y + 84, 17, 0, 7); g.stroke(); g.beginPath(); g.arc(146, y + 84, 12, 0, 7); g.stroke(); g.strokeStyle = '#1c2a6a'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(124, y + 114); for (let k = 0; k < 9; k++) g.lineTo(124 + k * 5, y + 113 + (R() - 0.5) * 11); g.stroke(); g.restore();
    // a hundred edges, and the band over them
    for (const [ex, ey, ew] of [[296, y, 212], [296, y + 30, 100]]) { g.fillStyle = '#e6e2d4'; g.fillRect(ex, ey, ew, 26); for (let k = 0; k < 13; k++) { g.fillStyle = k % 3 ? 'rgba(80,78,66,0.36)' : K.ink + '88'; g.fillRect(ex, ey + k * 2, ew, 0.9); } for (let k = 0; k < 60; k++) { g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.4)' : 'rgba(60,58,48,0.22)'; g.fillRect(ex + R() * ew, ey + Math.floor(R() * 26), 5 + R() * 22, 0.8); } }
    g.fillStyle = '#e9dfc6'; g.fillRect(296, y + 60, 60, 66); g.fillStyle = 'rgba(138,32,32,0.75)'; g.fillRect(298, y + 74, 56, 2); g.fillRect(298, y + 110, 56, 2);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

const lay = (g, F) => { const U = g.attributes.uv; for (let f = 0; f < 6; f++) { const [u, v, w, h] = F[f]; for (let i = 0; i < 4; i++) { const k = f * 4 + i; U.setXY(k, u + U.getX(k) * w, v + U.getY(k) * h); } } return g; };
const _geo = [];
// one bundle, lying flat, its middle at the origin (light: what the room's baked light is there, Interiors' litMaterial)
function bundle(i) {
  if (_geo[i]) return _geo[i]; const f = FACE(i), l = LONG(i), s = SHORT(i), b = BAND(i), g = mergeGeometries([lay(new THREE.BoxGeometry(W, H, D), [s, s, f, f, l, l]), lay(new THREE.BoxGeometry(0.0345, H * 1.12, D * 1.022), [b, b, [f[0] + 112 / S, f[1], 66 / S, f[3]], [f[0] + 112 / S, f[1], 66 / S, f[3]], b, b])]);
  const n = g.attributes.position.count, N = g.attributes.normal, C = new Float32Array(n * 3), Lt = new Float32Array(n * 2); for (let k = 0; k < n; k++) { const y = N.getY(k), q = y > 0.5 ? 1 : y < -0.5 ? 0.5 : Math.abs(N.getX(k)) > 0.5 ? 0.74 : 0.84; C[k * 3] = C[k * 3 + 1] = C[k * 3 + 2] = q; Lt[k * 2] = 0.2; Lt[k * 2 + 1] = 0.95; } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('light', new THREE.BufferAttribute(Lt, 2)); return (_geo[i] = g);
}

// so many bundles, each at its own place: slots [{ i: which kind, m: Matrix4 }], in the order they're taken (or put in). keep(from, to): those of them that are there
export class Notes {
  constructor(parent, mat, slots) {
    this.slots = slots; this.n = -1; this.meshes = KINDS.map((K, i) => { const c = slots.filter((q) => q.i === i).length; if (!c) return null; const m = new THREE.InstancedMesh(bundle(i), mat, c); m.name = 'cash'; m.frustumCulled = false; m.castShadow = m.receiveShadow = false; parent.add(m); return m; }); this.keep(0, slots.length);
  }
  keep(from, to) { const c = [0, 0, 0]; for (let k = from; k < to; k++) { const q = this.slots[k]; this.meshes[q.i].setMatrixAt(c[q.i]++, q.m); } this.meshes.forEach((m, i) => { if (!m) return; m.count = c[i]; m.visible = c[i] > 0; m.instanceMatrix.needsUpdate = true; }); }
  worth(n) { let s = 0; for (let k = 0; k < n; k++) s += KINDS[this.slots[k].i].lakh; return s; }
  dispose() { for (const m of this.meshes) { m?.removeFromParent(); m?.dispose(); } }
}

// a rack's money: 20 bundles of five hundreds, 20 of two hundreds, 22 of hundreds: 16.2 lakhs, in stacks of four. at(along, y, out): a place on it, along the shelf, up, out from its middle; turn: its heading
export const STACKS = [...Array(5).fill([0, 4]), ...Array(5).fill([1, 4]), ...Array(4).fill([2, 4]), [2, 3], [2, 3]];
export function rackSlots(at, turn, wide) {
  const slots = [], cuts = [], q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1); let seed = 41; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5, put = [0, 0], gap = Math.min(0.098, (wide - 0.12) / 11);
  STACKS.forEach(([i, n]) => { const upper = i !== 1, k = upper ? put[0]++ : put[1]++, x = -wide / 2 + 0.1 + gap * k + (i === 2 ? 0.02 : 0), y = upper ? 1.14 : 0.66; for (let j = n - 1; j >= 0; j--) slots.push({ i, m: new THREE.Matrix4().compose(at(x + R() * 0.006, y + 0.004 + H * 0.5 + j * H * 1.13, 0.05 + R() * 0.014), q.setFromAxisAngle(up, turn + Math.PI / 2 + R() * 0.09), one.clone()) }); cuts.push(slots.length); });
  return { slots, cuts };
}
// the same money in an open bag, in the order it went in: layer on layer, as it falls. l, w: the inside, m
export function heapSlots(order, l = 0.5, w = 0.23, y0 = 0.05) {
  const q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1); let seed = 97; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  return order.map((i, k) => { const layer = Math.floor(k / 9), p = k % 9, s = (layer % 2 ? 8 - p : p); return { i, m: new THREE.Matrix4().compose(new THREE.Vector3(((s % 3) - 1) * (l - W) / 2 * 0.98 + R() * 0.012, y0 + layer * H * 1.16 + R() * 0.003, (Math.floor(s / 3) - 1) * (w - D) / 2 + R() * 0.01), q.setFromEuler(e.set(R() * 0.16, R() * 0.42, R() * 0.12)), one) }; });
}
