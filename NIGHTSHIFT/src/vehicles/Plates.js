// Number plates. Kerala's: black on white for a private car, black on yellow for a taxi, an auto, a bus or a lorry,
// each with the blue IND mark of the high-security plate; registered at the RTOs round the map (KL 13 Kannur, KL 58
// Thalassery, KL 59 Taliparamba, KL 78 Iritty, KL 86 Payyanur...; KL 15 is the state's own buses). Port Halvern has its
// own. All of them are one texture: sixty-four numbers, each as a long plate and as a two-line one, so all the
// traffic's plates are a single draw. Where they sit on each model: PlateFits.js.
import * as THREE from 'three';
import { carEnv } from './CarMaterials.js';
import { PLATE_FITS } from './PlateFits.js';

const HALVERN = typeof location !== 'undefined' && new URLSearchParams(location.search).get('world') === 'halvern';
const N = 96, W = 1024, H = 2496, LOW = 1536;          // long ones: 4 x 24 of 256 x 64; two-line: 8 x 12 of 128 x 80, below
const SIZE = { L: [0.46, 0.115], S: [0.28, 0.175], B: [0.2, 0.125] };
const PRIVATE = 58, STATE = 90;                         // numbers 0-57 private, 58-89 commercial, 90-95 the state's buses
const COMMERCIAL = new Set(['auto', 'pvtbus', 'pvtbus2', 'lorry', 'minitruck', 'truck', 'bus', 'van']);

let _tex = null, _mat = null;
function texture() {
  if (_tex) return _tex;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  let s = 20011; const rnd = (n) => Math.floor(((s = (s * 48271) % 2147483647) / 2147483647) * n);
  const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ', letter = (n = L.length) => L[rnd(n)];
  const RTO = ['13', '13', '13', '13', '58', '58', '59', '59', '78', '86', '14', '11', '18', '10', '07'];
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < N; i++) {
    const com = i >= PRIVATE, num = String(1 + rnd(9998)).padStart(HALVERN ? 3 : 4, '0');
    const a = HALVERN ? `${letter()}${letter()}${letter()}` : `KL ${i >= STATE ? '15' : RTO[rnd(RTO.length)]}`, b = HALVERN ? num.slice(-3) : `${i >= STATE ? 'A' : letter(8)}${rnd(5) ? letter() : ''} ${num}`;
    const back = com ? '#e9b914' : HALVERN ? '#e8ecef' : '#eceae2';
    // (a plate: pressed edge, a shade of road dust toward the bottom, the letters with a faint raised edge)
    const plate = (x, y, w, h, lines, size) => {
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      g.fillStyle = back; g.fillRect(x, y, w, h);
      const d = g.createLinearGradient(0, y, 0, y + h); d.addColorStop(0, 'rgba(90,70,45,0.02)'); d.addColorStop(1, `rgba(90,70,45,${0.1 + (i % 5) * 0.05})`); g.fillStyle = d; g.fillRect(x, y, w, h);
      g.strokeStyle = '#1c1c1c'; g.lineWidth = 3; g.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7);
      if (HALVERN) { g.fillStyle = '#1f4e8c'; g.fillRect(x + 5, y + 5, w - 10, h * 0.16); } else {
        g.fillStyle = '#1b4fa0'; g.font = `bold ${Math.round(h * 0.17)}px Arial, sans-serif`; g.fillText('IND', x + (lines.length > 1 ? 17 : 19), y + h * (lines.length > 1 ? 0.2 : 0.72));
        g.fillStyle = 'rgba(120,150,190,0.8)'; g.fillRect(x + 11, y + h * (lines.length > 1 ? 0.3 : 0.24), 13, h * 0.2);
      }
      g.font = `bold ${size}px "Arial Narrow", Arial, "Liberation Sans Narrow", sans-serif`;
      lines.forEach((t, k) => {
        const cx = x + w / 2 + (lines.length > 1 ? (k ? 0 : 8) : HALVERN ? 0 : 14), cy = y + h * (lines.length > 1 ? 0.3 + k * 0.41 : 0.54), mw = w - (lines.length > 1 ? (k ? 16 : 44) : HALVERN ? 24 : 50);
        g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillText(t, cx - 1, cy - 1, mw);
        g.fillStyle = '#121212'; g.fillText(t, cx, cy, mw);
      });
      g.restore();
    };
    plate((i & 3) * 256, (i >> 2) * 64, 256, 64, [`${a} ${b}`], 47);
    plate((i & 7) * 128, LOW + (i >> 3) * 80, 128, 80, [a, b], 34);
  }
  _tex = new THREE.CanvasTexture(cv);
  _tex.userData.shared = true;   // (never freed with a car)
  _tex.colorSpace = THREE.SRGBColorSpace; _tex.anisotropy = 8; _tex.generateMipmaps = true; _tex.minFilter = THREE.LinearMipmapLinearFilter;
  return _tex;
}

// the part of the texture number i has, in this form: [u, v, width, height] (a hair inside its own cell)
function rect(i, form, out = []) {
  const long = form === 'L', w = long ? 256 : 128, h = long ? 64 : 80, x = long ? (i & 3) * 256 : (i & 7) * 128, y = long ? (i >> 2) * 64 : LOW + (i >> 3) * 80;
  out[0] = (x + 1) / W; out[1] = 1 - (y + h - 1) / H; out[2] = (w - 2) / W; out[3] = (h - 2) / H;
  return out;
}

// which number a vehicle carries: always the same for the same id; seed: any whole number
export function plateFor(type, seed) {
  const [a, n] = plateRange(type, seed); return a + (hash(seed) % n);
}
const hash = (seed) => (Math.imul((seed | 0) + 7, 2654435761) >>> 8) & 0xffff;
// the numbers of its sort: [the first, how many]
export function plateRange(type, seed) {
  if (type === 'ksrtc') return [STATE, N - STATE];
  // (one compact saloon or people carrier in four is a taxi)
  if (COMMERCIAL.has(type) || ((type === 'dzire' || type === 'ertiga') && hash(seed) % 4 === 0)) return [PRIVATE, STATE - PRIVATE];
  return [0, PRIVATE];
}

export const plateMaterial = (instanced, tex) => material(instanced, tex);
const material = (instanced, tex = texture()) => {
  const m = carEnv.use(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0, envMapIntensity: 0.6, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0 }));
  m.userData.kind = 'plate'; m.userData.shared = true;
  if (instanced) {
    m.onBeforeCompile = (sh) => { sh.vertexShader = 'attribute vec4 aPlate;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n  vMapUv = uv * aPlate.zw + aPlate.xy; vEmissiveMapUv = vMapUv;'); };
    m.customProgramCacheKey = () => 'plates';
    carEnv.look?.plateLook?.(m);
  }
  return m;
};

// the plane of one plate in the car's own space: e 1 in front, -1 behind
function place(fit, e, M) {
  const [form, y, z, a] = fit, [w, h] = SIZE[form], c = Math.cos(a), s = Math.sin(a);
  return M.set(e * w, 0, 0, 0, 0, c * h, -s, y, 0, e * s * h, e * c, z, 0, 0, 0, 1);
}

// one vehicle's plates (the player's car, a rival's, the garage's): a mesh for its body, or null where none fits.
// lamp: how much of the rear plate's lamp there is at night comes with the shared material (see plateLamp)
export function plateMesh(modelKey, number) {
  const F = PLATE_FITS[modelKey]; if (!F || (!F.f && !F.r)) return null;
  const pos = [], nor = [], uv = [], idx = [], M = new THREE.Matrix4(), v = new THREE.Vector3(), r = [];
  for (const [fit, e] of [[F.f, 1], [F.r, -1]]) {
    if (!fit) continue;
    place(fit, e, M); rect(number, fit[0], r);
    const o = pos.length / 3, el = M.elements, nl = Math.hypot(el[9], el[10]);
    for (const [x, y] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) {
      v.set(x, y, 0).applyMatrix4(M); pos.push(v.x, v.y, v.z); nor.push(0, el[9] / nl, el[10] / nl); uv.push(r[0] + (x + 0.5) * r[2], r[1] + (y + 0.5) * r[3]);
    }
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, (_mat ||= material(false))); m.name = 'plates';
  return m;
}
// the lamp over the plate (0 by day)
export function plateLamp(k) { if (_mat) _mat.emissiveIntensity = k * 0.22; }

const _w = new THREE.Matrix4();
// the traffic's: every plate near enough to be read or noticed, whichever end of the car is toward the camera
export class TrafficPlates {
  constructor(scene, cap, near) {
    const g = new THREE.PlaneGeometry(1, 1);
    this.rects = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.rects.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aPlate', this.rects);
    this.mesh = new THREE.InstancedMesh(g, material(true), cap);
    this.mesh.name = 'plates'; this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.receiveShadow = false;
    near.add(this.mesh); scene.add(this.mesh);
    this.cap = cap; this.n = 0; this.fits = new Map(); this._r = [];
  }
  begin() { this.n = 0; }
  // c: the vehicle; key: its model; M: its matrix; along: how far ahead of its middle the camera is, along the car
  add(c, key, M, along) {
    let F = this.fits.get(key);
    if (F === undefined) { const q = PLATE_FITS[key]; F = q ? { f: q.f && place(q.f, 1, new THREE.Matrix4()), r: q.r && place(q.r, -1, new THREE.Matrix4()), q } : null; this.fits.set(key, F); }
    if (!F || this.n >= this.cap) return;
    const front = along > 0, P = front ? F.f : F.r; if (!P) return;
    const fit = front ? F.q.f : F.q.r, i = (c.plate ??= plateFor(c.type, c.id)), r = rect(i, fit[0], this._r), A = this.rects.array, o = this.n * 4;
    A[o] = r[0]; A[o + 1] = r[1]; A[o + 2] = r[2]; A[o + 3] = r[3];
    this.mesh.setMatrixAt(this.n++, _w.multiplyMatrices(M, P));
  }
  end(night) {
    const m = this.mesh; m.count = this.n; m.visible = this.n > 0; if (!this.n) return;
    m.instanceMatrix.needsUpdate = true; this.rects.needsUpdate = true;
    m.material.emissiveIntensity = night > 0.35 ? 0.15 : 0;
  }
}
