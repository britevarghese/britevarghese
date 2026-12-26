// What hangs from people and swings as they move: a mundu, a lungi, the skirt of a kurta or a saree, the saree's end behind the
// shoulder, a plait, loose hair. Each hangs on a few bones of its own (added to the skeleton in People.js), and each of those is a
// weight on a string: gravity, its own speed, the length of the cloth, the legs it's draped round, the back it lies on, the
// ground. Worked out in steps of its own, the body going smoothly from where it was in the last picture to where it is in this
// one: with pictures of uneven length (a real computer's) each was a kick, and it shook. Far away (or in something fast) they
// simply go with the body.
import * as THREE from 'three';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const COLS = 12, ROWS = [0.8, 0.58, 0.34, 0.09], RX = [0.172, 0.18, 0.186, 0.19], RZ = [0.132, 0.144, 0.153, 0.16], WAIST = 1, C2 = '0123456789ab';
const PALLU = [[0.12, 1.05, -0.12], [0.1, 0.78, -0.15], [0.09, 0.5, -0.165], [0.07, 0.2, -0.19]], PALLU_TOP = 1.3;
export const PLAIT = 14;   // (its length, in half eye-distances)

// the bones a skeleton gets, with where they are on the body as it was made (kind of rig: r = { id, u, f, eye, zc })
export function swayBones(r) {
  const N = [], at = (n, x, y, z, up, kind) => N.push({ n, p: new THREE.Vector3(x, y, z), up, kind }), u = r.u, [, ey, ez] = r.eye.toArray(), f = r.f;
  for (let c = 0; c < COLS; c++) for (let k = 0; k < ROWS.length; k++) { const a = c / COLS * Math.PI * 2; at(`Sk${C2[c]}${k}`, Math.sin(a) * RX[k] * u, ROWS[k] * u, r.zc + Math.cos(a) * RZ[k] * u, k ? `Sk${C2[c]}${k - 1}` : null, 'skirt'); }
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
  if (h >= ROWS[0]) { k = -1; g = Math.min(1, (WAIST - h) / (WAIST - ROWS[0])); if (g <= 0) return [['Hips', 1]]; g = g * g * (3 - 2 * g); return [['Hips', 1 - g], [`Sk${C2[c0]}0`, g * (1 - e)], [`Sk${C2[c1]}0`, g * e]]; }
  while (k < ROWS.length - 1 && h < ROWS[k + 1]) k++; if (k === ROWS.length - 1) return [[`Sk${C2[c0]}${k}`, 1 - e], [`Sk${C2[c1]}${k}`, e]];
  g = (ROWS[k] - h) / (ROWS[k] - ROWS[k + 1]); return [[`Sk${C2[c0]}${k}`, (1 - g) * (1 - e)], [`Sk${C2[c1]}${k}`, (1 - g) * e], [`Sk${C2[c0]}${k + 1}`, g * (1 - e)], [`Sk${C2[c1]}${k + 1}`, g * e]];
}
export function palluWeights(r, y) { const h = y / r.u; let y0 = PALLU_TOP, k = 0; while (k < 4 && h < PALLU[k][1]) y0 = PALLU[k++][1]; if (k === 4) return [['Pa3', 1]]; const g = Math.min(1, Math.max(0, (y0 - h) / (y0 - PALLU[k][1]))); return [[k ? `Pa${k - 1}` : null, 1 - g], [`Pa${k}`, g]]; }
export function plaitWeights(r, y) { const s = (r.eye.y - r.f - y) / (PLAIT * r.f) * 4; if (s <= 0) return [['Head', 1]]; const k = Math.min(3, Math.floor(s)), g = Math.min(1, s - k); return [[k ? `Pl${k}` : 'Head', 1 - g], [`Pl${k + 1}`, g]]; }
export function hairWeights(r, x, y, z) {
  const d = (r.eye.y - y) / r.f; if (d < 1.2) return [['Head', 1]]; const g0 = smooth(1.2, 3.8, d), g1 = Math.min(1, Math.max(0, (d - 3.4) / 3.2)), b = smooth(-2.2, -4.6, (z - r.eye.z) / r.f), l = smooth(-1.6, 1.6, x / r.f), w = [[0, (1 - b) * l], [1, (1 - b) * (1 - l)], [2, b]].sort((p, q) => q[1] - p[1]).slice(0, 2), t = w[0][1] + w[1][1];
  if (g1 <= 0) return [['Head', 1 - g0], ...w.map(([c, v]) => [`Hr${c}0`, g0 * v / t])]; return w.flatMap(([c, v]) => [[`Hr${c}0`, (1 - g1) * v / t], [`Hr${c}1`, g1 * v / t]]);
}

// how it hangs: how hard it's drawn back to how it would lie (1/s, each row), the air's hold on it (1/s)
const FEEL = { skirt: [[26, 13, 7, 4.5], 3.2], plait: [[8, 3.5, 2.4, 2], 2], hair: [[20, 12], 3], pallu: [[14, 7, 4, 3], 2.6] }, STEP = 1 / 90;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _f = new THREE.Vector3(), _o = new THREE.Vector3(), _x = new THREE.Vector3(), _w = new THREE.Vector3();
const V3 = () => new THREE.Vector3();

export class Sway {
  // human: whose; rig: { names, inv, sway: swayBones(), u, zc, joint(name) }
  constructor(human, rig, skeleton) {
    this.h = human; this.rig = rig; this.sk = skeleton; this.dt = 0; this.on = new Set(); this.act = []; const at = (n) => rig.names.indexOf(n), J = rig.J ||= {}, y = (n) => J[n] ??= new THREE.Vector3().setFromMatrixPosition(rig.inv[at(n)].clone().invert()).y / rig.u;
    this.drive = {}; for (const n of ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftUpLeg', 'LeftLeg', 'RightUpLeg', 'RightLeg', 'LeftFoot', 'RightFoot', 'LeftShoulder']) if (at(n) >= 0) this.drive[n] = { b: skeleton.bones[at(n)], inv: rig.inv[at(n)], m: new THREE.Matrix4() };
    const crotch = y('LeftUpLeg'), knee = y('LeftLeg'), by = {};
    this.nodes = rig.sway.map((s) => {
      const i = at(s.n), row = +s.n.slice(-1) - (s.kind === 'plait' ? 1 : 0), X = s.p.x / rig.u, H = s.p.y / rig.u; let w;
      // who it goes with when nothing swings
      if (s.kind === 'skirt') { const e = smooth(-0.11, 0.11, X), up = (1 - smooth(crotch - 0.16, crotch + 0.02, H)) * 0.92, dn = (1 - smooth(knee - 0.1, knee + 0.14, H)) * 0.8; w = [['Hips', 1 - up], ['LeftUpLeg', up * e * (1 - dn)], ['LeftLeg', up * e * dn], ['RightUpLeg', up * (1 - e) * (1 - dn)], ['RightLeg', up * (1 - e) * dn]]; }
      else if (s.kind === 'pallu') w = row ? [['Hips', 0.75], ['LeftUpLeg', 0.25]] : [['Spine2', 0.4], ['Spine', 0.6]]; else if (s.kind === 'plait') w = [[['Head', 0.55], ['Neck', 0.45]], [['Neck', 0.4], ['Spine2', 0.6]], [['Spine2', 0.6], ['Spine1', 0.4]], [['Spine1', 0.5], ['Spine', 0.5]]][row]; else w = row ? [['Head', 0.75], ['Neck', 0.25]] : [['Head', 1]];
      const o = { ...s, i, row, w: w.filter((q) => q[1] > 0.004 && this.drive[q[0]]), t: V3(), t0: V3(), t1: V3(), x: V3(), l: V3(), v: V3(), s: V3(), d: V3(), base: { skirt: 'Hips', pallu: 'Spine', plait: row ? 'Spine2' : 'Head', hair: 'Head' }[s.kind], pull: FEEL[s.kind][0][row], keep: FEEL[s.kind][1] }; const sum = o.w.reduce((a, q) => a + q[1], 0) || 1; o.w = o.w.map(([n, v]) => [n, v / sum]);   // (to one exactly: 230 km from the map's middle, three thousandths short is 700 m)
      by[s.n] = o; return o;
    });
    for (const o of this.nodes) { o.up = by[o.up] || null; if (o.up) o.up.next = o; const top = o.kind === 'skirt' ? new THREE.Vector3(o.p.x, WAIST * rig.u, o.p.z) : o.kind === 'pallu' ? new THREE.Vector3(0.13 * rig.u, PALLU_TOP * rig.u, rig.zc - 0.1 * rig.u) : o.kind === 'plait' ? new THREE.Vector3(0, rig.eye.y - rig.f, o.p.z) : new THREE.Vector3(o.p.x, rig.eye.y - 1.2 * rig.f, o.p.z); o.top = o.up ? null : top; o.anchor = V3(); o.a0 = V3(); o.a1 = V3(); o.len = o.p.distanceTo(o.up ? o.up.p : top); }
    this.ring = ROWS.map((_, k) => Array.from({ length: COLS }, (_, c) => by[`Sk${C2[c]}${k}`])); this.gap = this.ring.map((r) => r.map((o, c) => o.p.distanceTo(r[(c + 1) % COLS].p)));
    // (the renderer asks the skeleton for its bones once a frame, when they're all where they'll be: the cloth goes just before that)
    const update = skeleton.update; skeleton.update = () => { this.go(); update.call(skeleton); };
  }
  // what they've got on: which of it is there
  wear(P, meshes) { const on = this.on = new Set(), has = (n) => meshes.some((m) => m.name === n); if (P.low?.kind === 'mundu' || P.low?.kind === 'lungi' || has('Skirt') || has('Saree')) on.add('skirt'); if (has('Saree')) on.add('pallu'); if (P.do === 'plait' && has('Hair')) on.add('plait'); if (P.do === 'loose' && has('Hair')) on.add('hair'); this.live = false;
    // (where it ends: a kurta, a mundu folded up to the knee. What's below that isn't there, and doesn't draw in round the shins)
    let hem = 0; if (on.has('skirt')) { hem = 9; for (const m of meshes) { if (!(m.name === 'Skirt' || m.name === 'Saree' || (m.name === 'Bottom' && !has('Skirt') && !has('Saree')))) continue; const g = m.geometry, U = g.userData; if (U.hemY === undefined) { const p = g.attributes.position; let y = 1e9; for (let i = 0; i < p.count; i++) y = Math.min(y, p.getY(i)); U.hemY = y; } hem = Math.min(hem, U.hemY / this.rig.u); } }
    this.act = this.nodes.filter((o) => on.has(o.kind)); for (const o of this.nodes) o.free = o.kind === 'skirt' && o.row > 0 && ROWS[o.row] < hem - 0.03; }

  go() {
    if (!this.on.size) return; const h = this.h, D = this.drive, eye = h.lib?.eye, now = h.lib?.now;
    // (once for each moment, however often it's drawn - the picture, its shadows, a mirror. By the game's clock: someone falling isn't animated)
    let dt = this.dt; this.dt = 0; if (now !== undefined) { if (this.at !== undefined) dt = Math.max(dt, now - this.at); this.at = now; } if (!(dt > 0)) { if (this.live !== undefined) return; dt = 1 / 60; } dt = Math.min(0.12, dt);
    for (const n in D) { const d = D[n]; d.m.multiplyMatrices(d.b.matrixWorld, d.inv); }
    const S = this.act, size = this.size = D.Hips.m.getMaxScaleOnAxis(), skirt = this.on.has('skirt');
    // where each would lie with nothing swinging, where it hangs from, and the legs: as they are now
    for (const o of S) { o.t1.set(0, 0, 0); for (const [n, w] of o.w) o.t1.addScaledVector(_a.copy(o.p).applyMatrix4(D[n].m), w); if (o.top) o.a1.copy(o.top).applyMatrix4(D[o.kind === 'skirt' ? 'Hips' : o.kind === 'pallu' ? 'Spine2' : 'Head'].m); }
    const F1 = this.F1 ||= V3(), O1 = this.O1 ||= V3(); F1.setFromMatrixColumn(D.Spine2 ? D.Spine2.m : D.Hips.m, 2).normalize(); O1.setFromMatrixPosition(D.Hips.b.matrixWorld); if (skirt) this._limbs(D);
    // near enough to be seen, and not in something fast, nor just put somewhere else
    const far = eye ? Math.hypot(O1.x - eye.x, O1.z - eye.z) : 0, went = this.was ? O1.distanceTo(this.was) : 9; (this.was ||= V3()).copy(O1);
    const start = () => { for (const o of S) { o.x.copy(o.t1); o.t0.copy(o.t1); o.a0.copy(o.a1); o.anchor.copy(o.a1); o.v.set(0, 0, 0); o.d.set(0, 0, 0); o.s.copy(o.t1); } (this.F0 ||= V3()).copy(F1); (this.O0 ||= V3()).copy(O1); if (skirt) for (const l of this.limb) l.p0.copy(l.p1); };
    if (far > 32 || went > Math.max(0.3, dt * 10)) { this.live = false; this.owe = 0; start(); this._bones(D); return; }
    if (!this.live) { this.live = true; start(); for (const o of S) o.v.copy(O1).sub(this.O0).divideScalar(dt); }
    // (further off, every other picture; in between it goes with the body as it hangs)
    if (far > 14 && !this.owe) { this.owe = dt; for (const o of S) o.s.copy(o.t1).add(o.d); this._bones(D); return; }
    dt = Math.min(0.2, dt + (this.owe || 0)); this.owe = 0; const n = Math.max(1, Math.min(9, Math.ceil(dt / (far > 14 ? STEP * 3 : far > 9 ? STEP * 1.8 : STEP) - 0.05))), hh = dt / n; _w.subVectors(O1, this.O0).divideScalar(dt);   // (how fast they go)
    for (let i = 1; i <= n; i++) {
      const e = i / n; for (const o of S) { o.t.lerpVectors(o.t0, o.t1, e); if (o.top) o.anchor.lerpVectors(o.a0, o.a1, e); } _f.lerpVectors(this.F0, F1, e); _o.lerpVectors(this.O0, O1, e); if (skirt) for (const l of this.limb) l.p.lerpVectors(l.p0, l.p1, e);
      this._step(hh, size, _w);
    }
    // (what's drawn follows it a fiftieth of a second behind, from the body: what little shake is left is gone)
    const k = 1 - Math.exp(-dt * 42); for (const o of S) { _a.subVectors(o.x, o.t1); o.d.lerp(_a, k); o.s.copy(o.t1).add(o.d); o.t0.copy(o.t1); o.a0.copy(o.a1); }
    this.F0.copy(F1); this.O0.copy(O1); if (skirt) for (const l of this.limb) l.p0.copy(l.p1);
    this._bones(D);
  }

  _step(h, size, body) {
    const D = this.drive, S = this.act, on = this.on, ground = this.h.group.position.y + 0.012, skirt = on.has('skirt');
    for (const o of S) {
      const v = o.v; v.y -= 9.81 * h * 0.92; v.multiplyScalar(Math.exp(-o.keep * h)); _a.copy(body).sub(v).multiplyScalar(1 - Math.exp(-1.6 * h)); v.add(_a);   // (the air holds it back; what it hangs on takes it along)
      o.l.copy(o.x); o.x.addScaledVector(v, h).lerp(o.t, 1 - Math.exp(-o.pull * h));
    }
    if (skirt) this._drape();
    for (let it = 0; it < 3; it++) {
      for (const o of S) {
        const x = o.x, p = o.up ? o.up.x : o.anchor, L = o.len * size, give = o.kind === 'skirt' ? 1.05 : 1.015;
        // no longer than it is (cloth folds up: it may be shorter)
        _a.subVectors(x, p); const d = _a.length() || 1e-4; if (d > L * give) x.copy(p).addScaledVector(_a, L * give / d); else if (d < L * 0.6) x.copy(p).addScaledVector(_a, L * 0.6 / d);
        if (o.kind !== 'skirt') {
          // on the back, not through it; hair not into the neck
          _b.subVectors(x, o.t); if (o.kind !== 'hair') { const c = _b.dot(_f); if (c > 0) x.addScaledVector(_f, -c); } else { _c.set(o.p.x, 0, o.p.z - this.rig.eye.z + 2.6 * this.rig.f).transformDirection(D.Head.m); const c = _b.dot(_c); if (c < -0.012) x.addScaledVector(_c, -0.012 - c); }
        }
        if (x.y < ground) x.y = ground;
      }
      if (!skirt) continue;
      // one cloth: what a place does its neighbours do nearly as much of; and they're no further apart than there's cloth between them
      for (let k = 0; k < this.ring.length; k++) {
        const r = this.ring[k], ease = 0.16 + 0.05 * k; for (const o of r) o.dx = (o.dx ||= V3()).subVectors(o.x, o.t); for (let c = 0; c < COLS; c++) { const a = r[(c + COLS - 1) % COLS].dx, b = r[(c + 1) % COLS].dx, o = r[c]; o.x.x += ((a.x + b.x) / 2 - o.dx.x) * ease; o.x.y += ((a.y + b.y) / 2 - o.dx.y) * ease; o.x.z += ((a.z + b.z) / 2 - o.dx.z) * ease; }
        for (let c = 0; c < COLS; c++) { const a = r[c], b = r[(c + 1) % COLS], g = this.gap[k][c] * size * (1.2 + 0.2 * k); _a.subVectors(b.x, a.x); const d = _a.length(); if (d > g) { _a.multiplyScalar((d - g) / d * 0.35); a.x.add(_a); b.x.sub(_a); } }
      }
      // and round the legs: never nearer the middle, each way, than the leg that's furthest that way
      for (const r of this.ring) for (let c = 0; c < COLS; c++) { const o = r[c], d = this.out[c]; _x.subVectors(o.x, _o); const out = _x.dot(d) - this._reach(d, _x.dot(this.axis)); if (out < 0) o.x.addScaledVector(d, -out * 0.85); if (o.free) { const e = _x.subVectors(o.up.x, o.x).dot(d); if (e > 0) o.x.addScaledVector(d, e * 0.9); } }
    }
    // (last, within what cloth gives, from the waist down)
    if (skirt) for (const r of this.ring) for (const o of r) { const p = o.up ? o.up.x : o.anchor, L = o.len * size * 1.22; _a.subVectors(o.x, p); const d = _a.length(); if (d > L) o.x.copy(p).addScaledVector(_a, L / d); }
    for (const o of S) { o.v.subVectors(o.x, o.l).divideScalar(h); _a.subVectors(o.v, body); const sp = _a.length(); if (sp > 6) o.v.copy(body).addScaledVector(_a, 6 / sp); }
  }
  // the legs as five places down each, with how thick they are there
  _limbs(D) {
    const k = (this.h.person?.height || 1.7) / 1.7, L = this.limb ||= ['Left', 'Right'].flatMap((s) => [[0, 0.3, 0.098], [0, 0.65, 0.088], [1, 0, 0.08], [1, 0.5, 0.074], [1, 1, 0.062]].map(([a, e, r]) => ({ s, a, e, r, p: V3(), p0: V3(), p1: V3(), R: 0, w: 0 }))), N = ['UpLeg', 'Leg', 'Foot'];
    for (const l of L) { _a.setFromMatrixPosition(D[l.s + N[l.a]].b.matrixWorld); _b.setFromMatrixPosition(D[l.s + N[l.a + 1]].b.matrixWorld); l.p1.lerpVectors(_a, _b, l.e); l.R = l.r * k; }
  }
  // which way is down the skirt (from the hips to between the shins), and which way each of its sides faces
  _drape() {
    const L = this.limb, A = this.axis ||= V3(); A.copy(L[3].p).add(L[8].p).add(L[2].p).add(L[7].p).multiplyScalar(0.25).sub(_o).normalize(); const M = this.drive.Hips.m;
    const out = this.out ||= Array.from({ length: COLS }, () => { const v = V3(); v.legs = new Float64Array(10); return v; });
    for (let c = 0; c < COLS; c++) { const d = out[c], o = this.ring[1][c]; d.set(o.p.x, 0, o.p.z - this.rig.zc).transformDirection(M); d.addScaledVector(A, -d.dot(A)).normalize(); for (let i = 0; i < 10; i++) d.legs[i] = _c.subVectors(L[i].p, _o).dot(d) + L[i].R; }
    for (const l of L) l.w = _x.subVectors(l.p, _o).dot(A);
  }
  // how far out the legs are, that way, at so far down: each leg where it is at that height, not where its foot is (a smooth measure of
  // both: it changes hands from one leg to the other without a jump)
  _reach(d, at) {
    const L = this.limb, P = d.legs; let m = -9;
    for (let i = 0; i < 9; i++) {
      if (i === 4) continue; const a = L[i], b = L[i + 1], ao = P[i], bo = P[i + 1]; if (ao <= m && bo <= m) continue; const w = b.w - a.w, t = Math.abs(w) < 1e-4 ? 0.5 : Math.min(1, Math.max(0, (at - a.w) / w));
      // (at that height, and at both ends of the piece: a shin held level is all at one height)
      m = Math.max(m, ao + (bo - ao) * t - Math.max(0, Math.abs(at - a.w - w * t) - a.R * 0.6) * 1.6, ao - Math.max(0, Math.abs(at - a.w) - a.R * 0.6) * 1.6, bo - Math.max(0, Math.abs(at - b.w) - b.R * 0.6) * 1.6);
    }
    return m;
  }

  // the bones: each where its weight is, turned the way the cloth runs there
  _bones(D) {
    for (const o of this.act) {
      const M = D[o.base].m, b = this.sk.bones[o.i], a = o.next ? o : o.up || null, c = o.next || o;
      if (a) { _a.subVectors(c.p, a.p).transformDirection(M); _b.subVectors(c.s, a.s); if (_b.lengthSq() < 1e-8) _b.copy(_a); _b.normalize(); _q.setFromUnitVectors(_a, _b); } else _q.identity();
      _m.copy(M).setPosition(0, 0, 0); b.matrixWorld.makeRotationFromQuaternion(_q).multiply(_m).setPosition(o.s);
    }
  }
}
