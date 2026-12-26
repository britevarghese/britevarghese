// Makes the game's jogging and running (public/assets/anims/people.json: jog, sprint). The recorded ones are a cartoon's: hips up and
// down 26 cm a stride, both feet 30 cm off the ground at once, the body 20 to 38 degrees forward - a row of jumps. The legs and
// the hips are made here from how people run (stance time, stride, heel lift, knee drive, 5 to 7 cm of bounce); the arms, the chest's
// twist and the hands are the recording's, stood up to a runner's lean. The recordings are kept in tools/data/run-raw.json.
//   node tools/anim-run.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import * as THREE from 'three';
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready; const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const F = path.join(ROOT, 'public/assets/anims/people.json'), RAW = path.join(ROOT, 'tools/data/run-raw.json'), A = JSON.parse(fs.readFileSync(F, 'utf8'));
if (!fs.existsSync(RAW)) fs.writeFileSync(RAW, JSON.stringify({ jog: A.clips.jog, sprint: A.clips.sprint })); const raw = JSON.parse(fs.readFileSync(RAW, 'utf8'));
const V = (...a) => new THREE.Vector3(...a), Q = () => new THREE.Quaternion(), clean = (n) => n.replace(/^mixamorig\d*[:_]?/i, '').replace(/_\d+$/, ''), D = Math.PI / 180;
// the skeleton the movements are for, as it was made
const doc = await io.read(path.join(ROOT, 'public/assets/models/humans/pmariano.glb')), W = {}, par = {};
for (const sk of doc.getRoot().listSkins()) { const ib = sk.getInverseBindMatrices(), el = []; sk.listJoints().forEach((j, i) => { const n = clean(j.getName()); if (!W[n]) { W[n] = new THREE.Matrix4().fromArray(ib.getElement(i, el)).invert(); par[n] = j.getParentNode() ? clean(j.getParentNode().getName()) : null; } }); }
const loc = {}, rq = {}; for (const n in W) { const m = W[par[n]] ? W[par[n]].clone().invert().multiply(W[n]) : W[n], p = V(), s = V(); loc[n] = V().setFromMatrixPosition(m); rq[n] = Q(); W[n].decompose(p, rq[n], s); }
const size = 1, len = (n) => loc[n].length() * size, thigh = len('LeftLeg'), shin = len('LeftFoot'), hr = A.hipsRest;
// each gait: how fast (m/s), one cycle of both legs (s), what part of it a foot is on the ground, the hips' height and bounce (m), the lean of
// the chest and the hips (degrees), how far ahead of the hips the foot comes down; how high the heel comes up behind, how high the knee's foot
// is carried forward; the hips' turn and tilt (degrees)
const GAITS = {
  jog: { v: 3.5, T: 0.72, duty: 0.35, hip: 0.9, bounce: 0.055, lean: 11, pelvis: 6, ahead: 0.27, heel: [-0.46, 0.40], pass: [-0.02, 0.36], drive: [0.30, 0.27], reach: [0.36, 0.185], yaw: 6, tilt: 3.5, off: -46, arms: 0.9 },
  sprint: { v: 6.4, T: 0.58, duty: 0.25, hip: 0.89, bounce: 0.05, lean: 20, pelvis: 9, ahead: 0.30, heel: [-0.50, 0.58], pass: [-0.02, 0.50], drive: [0.40, 0.40], reach: [0.47, 0.225], yaw: 9, tilt: 4.5, off: -58, arms: 1 },
};
const N = 32, ankle = 0.128, ball = V().copy(loc.LeftToeBase).applyQuaternion(rq.LeftFoot);   // (from the ankle to the ball of the foot, standing flat)
const order = []; const add = (n) => { if (!order.includes(n)) { if (W[par[n]]) add(par[n]); order.push(n); } }; Object.keys(W).forEach(add);
// a smooth curve through [t, ...values], round and round
function ring(K) { const n = K.length, at = (i) => { const k = ((i % n) + n) % n, w = Math.floor(i / n); return [K[k][0] + w, ...K[k].slice(1)]; }; return (t) => { t = ((t % 1) + 1) % 1; let i = 0; while (at(i + 1)[0] <= t) i++; if (t < at(i)[0]) i--; const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), h = c[0] - b[0], u = (t - b[0]) / h; return b.slice(1).map((_, j) => { const y0 = b[j + 1], y1 = c[j + 1], m0 = (c[j + 1] - a[j + 1]) / (c[0] - a[0]) * h, m1 = (d[j + 1] - b[j + 1]) / (d[0] - b[0]) * h; return y0 + u * (m0 + u * (3 * (y1 - y0) - 2 * m0 - m1 + u * (2 * (y0 - y1) + m0 + m1))); }); }; }
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
for (const [name, G] of Object.entries(GAITS)) {
  const R = raw[name], rn = R.times.length, C = { duration: G.T, loop: true, speed: G.v, times: [], hips: [], bones: {} }, r5 = (v) => +v.toFixed(5), travel = G.v * G.T * G.duty;
  // one foot over its cycle: t 0 it comes down, duty it leaves. On the ground the ball of the foot goes back at the ground's own speed;
  // the heel comes up as it's left behind. [ankle z, ankle y, pitch: heel up is negative], the toes' bend
  const stance = (t) => { const e = t / G.duty, ph = (6 * (1 - smooth(0, 0.22, e)) + G.off * smooth(0.42, 1.02, e) ** 1.25) * D, b = V(0, ball.y, Math.abs(ball.z)), z = G.ahead + ball.z - travel * e, back = b.clone().applyAxisAngle(V(1, 0, 0), -ph), roll = smooth(0.68, 1.02, e); return { z: z - back.z + 0.05 * roll, y: ankle + (b.y - back.y) + 0.055 * roll, ph, toe: -Math.min(0, ph) }; };   // (last, over the toes: the ball of the foot comes up)
  const s1 = stance(G.duty * 0.999), s0 = stance(0), sw = (f) => G.duty + (1 - G.duty) * f;
  const air = ring([[0, s0.z, s0.y, s0.ph], [G.duty * 0.5, 0, 0, 0], [sw(0), s1.z, s1.y, s1.ph], [sw(0.24), G.heel[0], G.heel[1], (G.off - 30) * D], [sw(0.52), G.pass[0], G.pass[1], (G.off - 4) * D], [sw(0.78), G.drive[0], G.drive[1], -14 * D], [sw(0.93), G.reach[0], G.reach[1], 6 * D]]);
  const foot = (t) => { t = ((t % 1) + 1) % 1; if (t < G.duty) return stance(t); const [z, y, ph] = air(t), k = (t - G.duty) / (1 - G.duty); return { z, y, ph, toe: s1.toe * (1 - smooth(0, 0.2, k)) }; };
  const mean = Q(); { let x = 0, y = 0, z = 0, w = 0; for (let i = 0; i < rn; i++) { const q = Q(); for (const b of ['Hips', 'Spine', 'Spine1', 'Spine2']) q.multiply(Q().fromArray(R.bones[b], i * 4)); q.multiply(rq.Spine2.clone().invert()); const g = q.w < 0 ? -1 : 1; x += q.x * g; y += q.y * g; z += q.z * g; w += q.w * g; } mean.set(x, y, z, w).normalize(); }
  const up = V(0, 1, 0).applyQuaternion(mean), was = Math.atan2(up.z, up.y), stand = Q().setFromAxisAngle(V(1, 0, 0), G.lean * D - was); let worst = 0;
  for (let i = 0; i <= N; i++) {
    const t = i / N, q = {}, p = {}; C.times.push(r5(t * G.T));
    // the recording at the same place in the stride (its left foot comes down at its start)
    const rec = (b) => { const f = (t % 1) * (rn - 1), a = Math.floor(f), e = f - a; return Q().fromArray(R.bones[b], a * 4).slerp(Q().fromArray(R.bones[b], Math.min(rn - 1, a + 1) * 4), e); };
    // the hips: lowest as a foot has the weight, highest in the air; turned with the leg that goes forward, dropped on the side in the air
    const mid = G.duty / 2, y = G.hip - G.bounce / 2 * Math.cos((t - mid) * Math.PI * 4), a = Math.cos((t - 0.0) * Math.PI * 2);
    p.Hips = V(0.012 * Math.sin((t - mid + 0.25) * Math.PI * 2), y, 0);
    const turn = Q().setFromEuler(new THREE.Euler(G.pelvis * D, -G.yaw * D * a, G.tilt * D * Math.sin((t - mid + 0.25) * Math.PI * 2), 'YXZ'));
    q.Hips = turn.clone().multiply(rq.Hips);
    // the back and what's above it: the recording's, stood up
    const src = {}; for (const b of order) { const l = R.bones[b] ? rec(b) : (W[par[b]] ? rq[par[b]].clone().invert().multiply(rq[b]) : rq[b].clone()); src[b] = src[par[b]] ? src[par[b]].clone().multiply(l) : l; }
    for (const b of order) { if (b === 'Hips' || !W[par[b]] || /UpLeg|Leg$|Foot|Toe/.test(b)) continue; q[b] = stand.clone().multiply(src[b]); if (b === 'Spine') q[b].slerp(q.Hips.clone().multiply(rq.Hips.clone().invert()).multiply(rq.Spine), 0.5); if (/^(Neck|Head)/.test(b)) { const flat = Q().setFromAxisAngle(V(1, 0, 0), (b === 'Neck' ? 6 : -2) * D).multiply(rq[b]); q[b].slerp(flat, b === 'Neck' ? 0.6 : 0.85); } }
    for (const [S, sg, o] of [['Left', 1, 0], ['Right', -1, 0.5]]) {
      const f = foot(t + o), hip = p.Hips.clone().add(loc[S + 'UpLeg'].clone().applyQuaternion(q.Hips)), an = V(sg * 0.062, f.y, f.z), d = V().subVectors(an, hip); let L = d.length(); worst = Math.max(worst, L / (thigh + shin)); L = Math.min(L, (thigh + shin) * 0.997); d.normalize();
      // the knee: in front of the line from the hip to the ankle, a little outwards
      const fwd = V(sg * 0.1, 0, 1); fwd.addScaledVector(d, -fwd.dot(d)).normalize(); const c = (thigh * thigh + L * L - shin * shin) / (2 * thigh * L), kn = hip.clone().addScaledVector(d, thigh * c).addScaledVector(fwd, thigh * Math.sqrt(Math.max(0, 1 - c * c))), end = hip.clone().addScaledVector(d, L), hinge = V().crossVectors(d, fwd).normalize();
      const frame = (dir, x) => { const Y = dir.clone().normalize(), X = x.clone().addScaledVector(Y, -x.dot(Y)).normalize(), Z = V().crossVectors(X, Y); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); };
      const X0 = V(1, 0, 0), HX = hinge.clone().multiplyScalar(Math.sign(hinge.x) || 1), bone = (b, n, dir) => { const rd = loc[n].clone().applyQuaternion(rq[b]); q[b] = frame(dir, HX).multiply(frame(rd, X0).invert()).multiply(rq[b]); };
      bone(S + 'UpLeg', S + 'Leg', V().subVectors(kn, hip)); bone(S + 'Leg', S + 'Foot', V().subVectors(end, kn));
      const out = Q().setFromAxisAngle(V(0, 1, 0), sg * 5 * D), pitch = Q().setFromAxisAngle(V(1, 0, 0), -f.ph); q[S + 'Foot'] = out.clone().multiply(pitch).multiply(rq[S + 'Foot']);
      q[S + 'ToeBase'] = out.clone().multiply(Q().setFromAxisAngle(V(1, 0, 0), -f.ph - Math.min(f.toe, 52 * D))).multiply(rq[S + 'ToeBase']);
    }
    C.hips.push(...p.Hips.toArray().map(r5));
    for (const b of [...Object.keys(R.bones), 'LeftToeBase', 'RightToeBase']) { const l = q[par[b]] ? q[par[b]].clone().invert().multiply(q[b]) : q[b]; l.normalize(); const K = C.bones[b] ||= [], k = K.length; if (k && K[k - 4] * l.x + K[k - 3] * l.y + K[k - 2] * l.z + K[k - 1] * l.w < 0) l.set(-l.x, -l.y, -l.z, -l.w); K.push(...l.toArray().map(r5)); }
  }
  A.clips[name] = C; console.log(name, `${G.v} m/s, ${(120 / G.T).toFixed(0)} steps a minute, stride ${(G.v * G.T).toFixed(2)} m, in the air ${((1 - 2 * G.duty) * 100).toFixed(0)} %, leg stretched to ${(worst * 100).toFixed(0)} %`);
}
for (const b of ['LeftToeBase', 'RightToeBase']) A.rest[b] = rq[b].toArray().map((v) => +v.toFixed(5));
fs.writeFileSync(F, JSON.stringify(A)); console.log((fs.statSync(F).size / 1048576).toFixed(2), 'MB; thigh', thigh.toFixed(3), 'shin', shin.toFixed(3), 'ball', ball.toArray().map((v) => v.toFixed(3)).join());
