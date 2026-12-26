// What hangs from people and swings as they move: a mundu, a lungi, the skirt of a kurta or a saree, the saree's end behind the
// shoulder, a plait, loose hair. Each hangs on a few bones of its own (added to the skeleton in People.js), and each of those is a
// weight on a string: gravity, its own momentum, the length of the cloth, the legs that push it out, the back it lies on, the
// ground. Far away (or in something fast) they simply go with the body.
import * as THREE from 'three';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const COLS = 8, ROWS = [0.76, 0.44, 0.1], RX = [0.175, 0.185, 0.19], RZ = [0.135, 0.15, 0.16], WAIST = 1;
const PALLU = [[0.12, 1.05, -0.12], [0.1, 0.78, -0.15], [0.09, 0.5, -0.165], [0.07, 0.2, -0.19]], PALLU_TOP = 1.3;
export const PLAIT = 14;   // (its length, in half eye-distances)

// the bones a skeleton gets, with where they are on the body as it was made (kind of rig: r = { id, u, f, eye, zc })
export function swayBones(r) {
  const N = [], at = (n, x, y, z, up, kind) => N.push({ n, p: new THREE.Vector3(x, y, z), up, kind }), u = r.u, [, ey, ez] = r.eye.toArray(), f = r.f;
  for (let c = 0; c < COLS; c++) for (let k = 0; k < ROWS.length; k++) { const a = c / COLS * Math.PI * 2; at(`Sk${c}${k}`, Math.sin(a) * RX[k] * u, ROWS[k] * u, r.zc + Math.cos(a) * RZ[k] * u, k ? `Sk${c}${k - 1}` : null, 'skirt'); }
  if (/^(girl|woman)$/.test(r.id)) {
    for (let k = 1; k <= 4; k++) at(`Pl${k}`, 0, ey - f - PLAIT * f * k / 4, ez - 6.3 * f, k > 1 ? `Pl${k - 1}` : null, 'plait');
    for (const [c, x, z] of [['0', 3, -2.6], ['1', -3, -2.6], ['2', 0, -4.9]]) for (let k = 0; k < 2; k++) at(`Hr${c}${k}`, x * f, ey - (3.4 + 3.2 * k) * f, ez + z * f, k ? `Hr${c}0` : null, 'hair');
  }
  if (r.id === 'woman') PALLU.forEach(([x, y, z], k) => at(`Pa${k}`, x * u, y * u, r.zc + z * u, k ? `Pa${k - 1}` : null, 'pallu'));
  return N;
}
// whose weight a point of hanging cloth is: [[bone, how much], ...] (in the units of the body as it was made)
export function skirtWeights(r, x, y, z) {
  const h = y / r.u, a = (Math.atan2(x, z - r.zc) / (Math.PI * 2) + 1) % 1 * COLS, c0 = Math.floor(a) % COLS, c1 = (c0 + 1) % COLS, e = a - Math.floor(a); let k = 0, g = 1;
  if (h >= ROWS[0]) { k = -1; g = Math.min(1, (WAIST - h) / (WAIST - ROWS[0])); if (g <= 0) return [['Hips', 1]]; g = g * g * (3 - 2 * g); return [['Hips', 1 - g], [`Sk${c0}0`, g * (1 - e)], [`Sk${c1}0`, g * e]]; }
  while (k < ROWS.length - 1 && h < ROWS[k + 1]) k++; if (k === ROWS.length - 1) return [[`Sk${c0}${k}`, 1 - e], [`Sk${c1}${k}`, e]];
  g = (ROWS[k] - h) / (ROWS[k] - ROWS[k + 1]); return [[`Sk${c0}${k}`, (1 - g) * (1 - e)], [`Sk${c1}${k}`, (1 - g) * e], [`Sk${c0}${k + 1}`, g * (1 - e)], [`Sk${c1}${k + 1}`, g * e]];
}
export function palluWeights(r, y) { const h = y / r.u; let y0 = PALLU_TOP, k = 0; while (k < 4 && h < PALLU[k][1]) y0 = PALLU[k++][1]; if (k === 4) return [['Pa3', 1]]; const g = Math.min(1, Math.max(0, (y0 - h) / (y0 - PALLU[k][1]))); return [[k ? `Pa${k - 1}` : null, 1 - g], [`Pa${k}`, g]]; }
export function plaitWeights(r, y) { const s = (r.eye.y - r.f - y) / (PLAIT * r.f) * 4; if (s <= 0) return [['Head', 1]]; const k = Math.min(3, Math.floor(s)), g = Math.min(1, s - k); return [[k ? `Pl${k}` : 'Head', 1 - g], [`Pl${k + 1}`, g]]; }
export function hairWeights(r, x, y, z) {
  const d = (r.eye.y - y) / r.f; if (d < 1.2) return [['Head', 1]]; const g0 = smooth(1.2, 3.8, d), g1 = Math.min(1, Math.max(0, (d - 3.4) / 3.2)), b = smooth(-2.2, -4.6, (z - r.eye.z) / r.f), l = smooth(-1.6, 1.6, x / r.f), w = [[0, (1 - b) * l], [1, (1 - b) * (1 - l)], [2, b]].sort((p, q) => q[1] - p[1]).slice(0, 2), t = w[0][1] + w[1][1];
  if (g1 <= 0) return [['Head', 1 - g0], ...w.map(([c, v]) => [`Hr${c}0`, g0 * v / t])]; return w.flatMap(([c, v]) => [[`Hr${c}0`, (1 - g1) * v / t], [`Hr${c}1`, g1 * v / t]]);
}

// how it hangs: [pull back to how it would lie (1/s, each row), how much of its speed is left after a second]
const FEEL = { skirt: [[30, 9, 5], 0.05], plait: [[7, 3, 2, 1.6], 0.2], hair: [[20, 11], 0.06], pallu: [[13, 6, 3.5, 2.5], 0.08] };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _f = new THREE.Vector3(), _o = new THREE.Vector3();

export class Sway {
  // human: whose; rig: { names, inv, sway: swayBones(), u, zc, joint(name) }
  constructor(human, rig, skeleton) {
    this.h = human; this.rig = rig; this.sk = skeleton; this.dt = 0; this.on = new Set(); const at = (n) => rig.names.indexOf(n), J = rig.J ||= {}, y = (n) => J[n] ??= new THREE.Vector3().setFromMatrixPosition(rig.inv[at(n)].clone().invert()).y / rig.u;
    this.drive = {}; for (const n of ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftUpLeg', 'LeftLeg', 'RightUpLeg', 'RightLeg', 'LeftFoot', 'RightFoot', 'LeftShoulder']) if (at(n) >= 0) this.drive[n] = { b: skeleton.bones[at(n)], inv: rig.inv[at(n)], m: new THREE.Matrix4() };
    const crotch = y('LeftUpLeg'), knee = y('LeftLeg'), by = {};
    this.nodes = rig.sway.map((s) => {
      const i = at(s.n), row = +s.n.slice(-1) - (s.kind === 'plait' ? 1 : 0), X = s.p.x / rig.u, H = s.p.y / rig.u; let w;
      // who it goes with when nothing swings
      if (s.kind === 'skirt') { const e = smooth(-0.11, 0.11, X), up = (1 - smooth(crotch - 0.16, crotch + 0.02, H)) * 0.92, dn = (1 - smooth(knee - 0.1, knee + 0.14, H)) * 0.8; w = [['Hips', 1 - up], ['LeftUpLeg', up * e * (1 - dn)], ['LeftLeg', up * e * dn], ['RightUpLeg', up * (1 - e) * (1 - dn)], ['RightLeg', up * (1 - e) * dn]]; }
      else if (s.kind === 'pallu') w = row ? [['Hips', 0.75], ['LeftUpLeg', 0.25]] : [['Spine2', 0.4], ['Spine', 0.6]]; else if (s.kind === 'plait') w = [[['Head', 0.55], ['Neck', 0.45]], [['Neck', 0.4], ['Spine2', 0.6]], [['Spine2', 0.6], ['Spine1', 0.4]], [['Spine1', 0.5], ['Spine', 0.5]]][row]; else w = row ? [['Head', 0.75], ['Neck', 0.25]] : [['Head', 1]];
      const o = { ...s, i, row, w: w.filter((q) => q[1] > 0.004 && this.drive[q[0]]), t: new THREE.Vector3(), x: new THREE.Vector3(), l: new THREE.Vector3(), base: { skirt: 'Hips', pallu: 'Spine', plait: row ? 'Spine2' : 'Head', hair: 'Head' }[s.kind], pull: FEEL[s.kind][0][row], keep: FEEL[s.kind][1] }; by[s.n] = o; return o;
    });
    for (const o of this.nodes) { o.up = by[o.up] || null; if (o.up) o.up.next = o; const top = o.kind === 'skirt' ? new THREE.Vector3(o.p.x, WAIST * rig.u, o.p.z) : o.kind === 'pallu' ? new THREE.Vector3(0.13 * rig.u, PALLU_TOP * rig.u, rig.zc - 0.1 * rig.u) : o.kind === 'plait' ? new THREE.Vector3(0, rig.eye.y - rig.f, o.p.z) : new THREE.Vector3(o.p.x, rig.eye.y - 1.2 * rig.f, o.p.z); o.top = o.up ? null : top; o.anchor = new THREE.Vector3(); o.len = o.p.distanceTo(o.up ? o.up.p : top); }
    this.ring = ROWS.map((_, k) => Array.from({ length: COLS }, (_, c) => by[`Sk${c}${k}`])); this.gap = this.ring.map((r) => r.map((o, c) => o.p.distanceTo(r[(c + 1) % COLS].p)));
    // (the renderer asks the skeleton for its bones once a frame, when they're all where they'll be: the cloth goes just before that)
    const update = skeleton.update; skeleton.update = () => { this.go(); update.call(skeleton); };
  }
  // what they've got on: which of it is there
  wear(P, meshes) { const on = this.on = new Set(), has = (n) => meshes.some((m) => m.name === n); if (P.low?.kind === 'mundu' || P.low?.kind === 'lungi' || has('Skirt') || has('Saree')) on.add('skirt'); if (has('Saree')) on.add('pallu'); if (P.do === 'plait' && has('Hair')) on.add('plait'); if (P.do === 'loose' && has('Hair')) on.add('hair'); this.live = false; }

  go() {
    if (!this.on.size) return; const h = this.h, D = this.drive, eye = h.lib?.eye, dt = Math.min(0.1, this.dt || 1 / 60); this.dt = 0;
    for (const n in D) { const d = D[n]; d.m.multiplyMatrices(d.b.matrixWorld, d.inv); }
    const S = this.nodes, size = D.Hips.m.getMaxScaleOnAxis(); this.size = size;
    for (const o of S) { if (!this.on.has(o.kind)) continue; o.t.set(0, 0, 0); for (const [n, w] of o.w) o.t.addScaledVector(_a.copy(o.p).applyMatrix4(D[n].m), w); if (o.top) o.anchor.copy(o.top).applyMatrix4(D[o.kind === 'skirt' ? 'Hips' : o.kind === 'pallu' ? 'Spine2' : 'Head'].m); }
    // near enough to be seen, and not in something fast, nor just put somewhere else
    _a.setFromMatrixPosition(D.Hips.b.matrixWorld); const far = eye ? Math.hypot(_a.x - eye.x, _a.z - eye.z) : 0, went = this.was ? _a.distanceTo(this.was) : 9; (this.was ||= new THREE.Vector3()).copy(_a);
    if (far > 32 || went > Math.max(0.25, dt * 9)) { this.live = false; for (const o of S) { o.x.copy(o.t); o.l.copy(o.t); } } else {
      if (!this.live) { this.live = true; for (const o of S) { o.x.copy(o.t); o.l.copy(o.t); } }
      const n = Math.max(1, Math.min(4, Math.round(dt * 75))); for (let i = 1; i <= n; i++) this._step(dt / n, size);
    }
    this._bones(D);
  }

  _step(h, size) {
    const D = this.drive, S = this.nodes, on = this.on, ground = this.h.group.position.y + 0.012; _f.setFromMatrixColumn(D.Spine2 ? D.Spine2.m : D.Hips.m, 2).normalize();
    for (const o of S) {
      if (!on.has(o.kind)) continue; const k = o.keep ** h, x = o.x; _a.subVectors(x, o.l).multiplyScalar(k); const sp = _a.length(), most = 7 * h; if (sp > most) _a.multiplyScalar(most / sp); o.l.copy(x); x.add(_a); x.y -= 9.81 * h * h * 0.9; x.lerp(o.t, 1 - Math.exp(-o.pull * h));
    }
    const legs = on.has('skirt') ? this._legs(size) : null;
    for (let it = 0; it < 2; it++) {
      for (const o of S) {
        if (!on.has(o.kind)) continue; const x = o.x, p = o.up ? o.up.x : o.anchor, L = o.len * size;
        // no longer than it is (cloth folds up: it may be shorter)
        _a.subVectors(x, p); const d = _a.length() || 1e-4; if (d > L * 1.015) x.copy(p).addScaledVector(_a, L * 1.015 / d); else if (d < L * 0.72) x.copy(p).addScaledVector(_a, L * 0.72 / d);
        if (o.kind === 'skirt') continue;
        // on the back, not through it; hair not into the neck
        _b.subVectors(x, o.t); if (o.kind !== 'hair') { const c = _b.dot(_f); if (c > 0) x.addScaledVector(_f, -c); } else { _c.set(o.p.x, 0, o.p.z - this.rig.eye.z + 2.6 * this.rig.f).transformDirection(D.Head.m); const c = _b.dot(_c); if (c < -0.012) x.addScaledVector(_c, -0.012 - c); }
        if (x.y < ground) x.y = ground;
      }
      if (!legs) continue;
      // a skirt goes round: its neighbours no further apart than the cloth between them allows
      for (let k = 0; k < this.ring.length; k++) for (let c = 0; c < COLS; c++) { const a = this.ring[k][c], b = this.ring[k][(c + 1) % COLS], g = this.gap[k][c] * size * (1.18 + 0.2 * k); _a.subVectors(b.x, a.x); const d = _a.length(); if (d > g) { _a.multiplyScalar((d - g) / d * 0.5); a.x.add(_a); b.x.sub(_a); } }
      // and the legs are inside it
      _o.setFromMatrixPosition(D.Hips.b.matrixWorld);
      for (const r of this.ring) for (const o of r) { const x = o.x; _d.subVectors(o.t, _o); _d.y = 0; _d.normalize(); for (const [p, q, R] of legs) { _a.subVectors(q, p); const t = Math.min(1, Math.max(0, _b.subVectors(x, p).dot(_a) / (_a.lengthSq() || 1))); _c.copy(p).addScaledVector(_a, t); _b.subVectors(x, _c); const d = _b.length(); if (d >= R) continue; if (_b.dot(_d) < 0) { _b.addScaledVector(_d, -2 * _b.dot(_d)); } _b.addScaledVector(_d, 0.3 * R).normalize(); x.copy(_c).addScaledVector(_b, R); } if (x.y < ground) x.y = ground; }
    }
    if (legs) this._hold(size);
  }
  // (what the legs did to it last, within what cloth gives)
  _hold(size) { for (const r of this.ring) for (const o of r) { const p = o.up ? o.up.x : o.anchor, L = o.len * size * 1.25; _a.subVectors(o.x, p); const d = _a.length(); if (d > L) o.x.copy(p).addScaledVector(_a, L / d); } }
  _legs() {
    const L = this.L ||= [[0, 1, 0.092], [1, 2, 0.072]].flatMap(([a, b, r]) => ['Left', 'Right'].map((s) => ({ s, a, b, r, v: [new THREE.Vector3(), new THREE.Vector3(), 0] }))), D = this.drive, N = ['UpLeg', 'Leg', 'Foot'], k = (this.h.person?.height || 1.7) / 1.7;
    return L.map((o) => { o.v[0].setFromMatrixPosition(D[o.s + N[o.a]].b.matrixWorld); o.v[1].setFromMatrixPosition(D[o.s + N[o.b]].b.matrixWorld); o.v[2] = o.r * k; return o.v; });
  }

  // the bones: each where its weight is, turned the way the cloth runs there
  _bones(D) {
    for (const o of this.nodes) {
      if (!this.on.has(o.kind)) continue; const M = D[o.base].m, b = this.sk.bones[o.i], a = o.next ? o : o.up || null, c = o.next || o;
      if (a) { _a.subVectors(c.p, a.p).transformDirection(M); _b.subVectors(c.x, a.x); if (_b.lengthSq() < 1e-8) _b.copy(_a); _b.normalize(); _q.setFromUnitVectors(_a, _b); } else _q.identity();
      _m.copy(M).setPosition(0, 0, 0); b.matrixWorld.makeRotationFromQuaternion(_q).multiply(_m).setPosition(o.x);
    }
  }
}
