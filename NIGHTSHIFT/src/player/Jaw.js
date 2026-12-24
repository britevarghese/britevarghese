// A jaw for the people's models, which come with lips, teeth and the inside of a mouth but nothing to open it with: a bone at
// the hinge by the ears, and the lower half of the face - lip, chin, the lower teeth, a beard - hung on it. Which half of
// the face a point belongs to is told along the skin, not by height: is it nearer the chin or the tip of the nose, going
// round the corner of the mouth? Shut, nothing's changed; how far it's open follows the voice (audio/Voice.js, Human.mouth).
import * as THREE from 'three';
const clean = (n) => n.replace(/^mixamorig\d*[:_]?/i, '').replace(/_\d+$/, ''), sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const SKIN = /^(Wolf3D_Skin|AvatarHead|Head)$/, TEETH = /Teeth/i, BEARD = /Beard/i;

// points that are one point (the seams of the picture), and who's next to whom
function surface(P, index) {
  const n = P.length / 3, at = new Int32Array(n), seen = new Map(); let box = 0; for (let i = 0; i < P.length; i++) box = Math.max(box, Math.abs(P[i])); const q = 1e5 / (box || 1);
  for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * q)},${Math.round(P[i * 3 + 1] * q)},${Math.round(P[i * 3 + 2] * q)}`; let j = seen.get(k); if (j === undefined) seen.set(k, (j = i)); at[i] = j; }
  const by = Array.from({ length: n }, () => null), link = (a, b) => { if (a !== b) (by[a] ||= new Set()).add(b); }; for (let i = 0; i < index.length; i += 3) { const a = at[index[i]], b = at[index[i + 1]], c = at[index[i + 2]]; link(a, b); link(b, a); link(b, c); link(c, b); link(a, c); link(c, a); }
  return { at, by, n };
}
function along(S, P, from) {
  const D = new Float64Array(S.n).fill(Infinity), H = [[0, from]]; D[from] = 0;
  const up = (i) => { while (i) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } }, down = () => { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[i][0] <= H[c][0]) break; [H[c], H[i]] = [H[i], H[c]]; i = c; } };
  while (H.length) { const [d, i] = H[0], l = H.pop(); if (H.length) { H[0] = l; down(); } if (d > D[i] || !S.by[i]) continue; for (const j of S.by[i]) { const e = d + Math.hypot(P[i * 3] - P[j * 3], P[i * 3 + 1] - P[j * 3 + 1], P[i * 3 + 2] - P[j * 3 + 2]); if (e < D[j]) { D[j] = e; H.push([e, j]); up(H.length - 1); } } }
  return D;
}

export function giveJaw(scene) {
  scene.updateMatrixWorld(true); const M = []; scene.traverse((o) => { if (o.isSkinnedMesh && o.geometry.index) M.push(o); }); const skin = M.find((o) => SKIN.test(o.material?.name || '')); if (!skin) return false;
  const bone = (o, n) => o.skeleton.bones.findIndex((b) => clean(b.name) === n), hi = bone(skin, 'Head'), head = skin.skeleton.bones[hi], eye = (n) => { let e = null; scene.traverse((o) => { if (!e && o.isBone && clean(o.name) === n) e = o; }); return e; }; if (!head || head.children.some((b) => b.name === 'Jaw')) return false;
  // the face's own directions, in the head bone's space: left, up, out of the face; and f, half the way between the eyes
  const inv = head.matrixWorld.clone().invert(), L = eye('LeftEye'), R = eye('RightEye'); if (!L || !R) return false; const l = new THREE.Vector3().setFromMatrixPosition(L.matrixWorld).applyMatrix4(inv), r = new THREE.Vector3().setFromMatrixPosition(R.matrixWorld).applyMatrix4(inv);
  const X = l.clone().sub(r), f = X.length() / 2, up = new THREE.Vector3(0, 1, 0).transformDirection(inv); X.normalize(); const Z = X.clone().cross(up).normalize(), Y = Z.clone().cross(X).normalize(), E = l.clone().add(r).multiplyScalar(0.5);
  // a piece in those: across, below the eyes, out - in halves of the way between the eyes
  const face = (o) => { const h = bone(o, 'Head'), G = o.geometry.attributes.position, n = G.count, P = new Float32Array(n * 3), v = new THREE.Vector3(), T = new THREE.Matrix4().multiplyMatrices(o.skeleton.boneInverses[h], o.bindMatrix); for (let i = 0; i < n; i++) { v.fromBufferAttribute(G, i).applyMatrix4(T).sub(E); P[i * 3] = v.dot(X) / f; P[i * 3 + 1] = -v.dot(Y) / f; P[i * 3 + 2] = v.dot(Z) / f; } return P; };
  const P = face(skin), S = surface(P, skin.geometry.index.array), tip = (y0, y1) => { let b = -1, z = -Infinity; for (let i = 0; i < S.n; i++) if (S.at[i] === i && S.by[i] && Math.abs(P[i * 3]) < 0.35 && P[i * 3 + 1] > y0 && P[i * 3 + 1] < y1 && P[i * 3 + 2] > z) { z = P[i * 3 + 2]; b = i; } return b; };
  const nose = tip(0.5, 1.9); if (nose < 0) return false; const ny = P[nose * 3 + 1], chin = tip(ny + 1.75, ny + 2.9); if (chin < 0) return false;
  const dn = along(S, P, nose), dc = along(S, P, chin), cy = P[chin * 3 + 1], cz = P[chin * 3 + 2], hinge = [0, ny + 0.1, cz - 3.4], w = new Float32Array(S.n);
  for (let i = 0; i < S.n; i++) { const j = S.at[i], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (dc[j] === Infinity) continue; w[i] = sm(-0.15, 0.9, dn[j] - dc[j]) * (1 - sm(cy + 0.35, cy + 1.5, y)) * sm(hinge[2] + 0.5, hinge[2] + 2.1, z); }
  const jaw = new THREE.Bone(); jaw.name = 'Jaw'; jaw.position.copy(E).addScaledVector(Y, -hinge[1] * f).addScaledVector(Z, hinge[2] * f); { // (and for the lids: the ball each eye is, from the shape of it - some are only the front of one, and few sit on their bone)
    const B = [l, r].map(() => [Infinity, -Infinity, Infinity, -Infinity, -Infinity]), v = new THREE.Vector3(), q = new THREE.Vector3(); for (const o of M) { if (!/Eye|Cornea/i.test(o.material?.name || '') || /lash|AO|brow/i.test(o.material.name)) continue; o.skeleton.update(); for (let i = 0; i < o.geometry.attributes.position.count; i++) { o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld).applyMatrix4(inv); const k = v.distanceToSquared(l) < v.distanceToSquared(r) ? 0 : 1, b = B[k]; q.copy(v).sub(k ? r : l); const x = q.dot(X), y = q.dot(Y), z = q.dot(Z); if (Math.abs(x) > f || Math.abs(y) > f) continue; b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], y); b[3] = Math.max(b[3], y); b[4] = Math.max(b[4], z); } }
    const balls = B.map((b, k) => { const R = (b[1] - b[0] + b[3] - b[2]) / 4; return R > f * 0.2 && R < f * 0.85 ? { at: (k ? r : l).clone().addScaledVector(X, (b[0] + b[1]) / 2).addScaledVector(Y, (b[2] + b[3]) / 2).addScaledVector(Z, b[4] - R).toArray(), r: R } : null; });
    jaw.userData = { axis: X.toArray(), lids: balls[0] && balls[1] ? { l: balls[0], r: balls[1], x: X.toArray(), y: Y.toArray(), z: Z.toArray() } : null }; }
   head.add(jaw); const back = new THREE.Matrix4().makeTranslation(-jaw.position.x, -jaw.position.y, -jaw.position.z);
  // so much of each point's hold on the head, given over to the jaw
  const hang = (o, W) => {
    const h = bone(o, 'Head'), n = o.skeleton.bones.length, g = o.geometry, I = g.attributes.skinIndex, K = g.attributes.skinWeight, si = new Uint8Array(I.count * 4), sw = new Float32Array(I.count * 4);
    for (let i = 0; i < I.count; i++) { let free = -1, own = -1; for (let k = 0; k < 4; k++) { si[i * 4 + k] = I.getComponent(i, k); sw[i * 4 + k] = K.getComponent(i, k); if (sw[i * 4 + k] < 0.02) free = k; else if (si[i * 4 + k] === h) own = k; } if (W[i] > 0.004 && own >= 0 && free >= 0) { const a = sw[i * 4 + own]; si[i * 4 + free] = n; sw[i * 4 + free] = a * W[i]; sw[i * 4 + own] = a * (1 - W[i]); } }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); o.skeleton = new THREE.Skeleton([...o.skeleton.bones, jaw], [...o.skeleton.boneInverses, back.clone().multiply(o.skeleton.boneInverses[h])]);
  };
  // the teeth: the lower of the rows (one mesh or two), with whatever's in it; a beard, as the skin beneath it goes
  const T = M.filter((o) => TEETH.test(o.material?.name || '') && bone(o, 'Head') >= 0 && o.skeleton.bones[bone(o, 'Head')] === head).map((o) => { const Q = face(o), s = surface(Q, o.geometry.index.array), id = new Int32Array(s.n).fill(-1), mean = []; for (let i = 0; i < s.n; i++) { if (s.at[i] !== i || id[i] >= 0 || !s.by[i]) continue; const c = mean.length, st = [i]; let y = 0, k = 0; id[i] = c; while (st.length) { const a = st.pop(); y += Q[a * 3 + 1]; k++; for (const b of s.by[a]) if (id[b] < 0) { id[b] = c; st.push(b); } } mean.push(y / k); } return { o, s, id, mean }; }), all = T.flatMap((t) => t.mean), mid = (Math.min(...all) + Math.max(...all)) / 2;
  for (const { o, s, id, mean } of T) hang(o, Float32Array.from({ length: s.n }, (_, i) => (all.length > 1 && mean[id[s.at[i]]] > mid ? 1 : 0)));
  for (const o of M) if (BEARD.test(o.material?.name || '') && bone(o, 'Head') >= 0 && o.skeleton.bones[bone(o, 'Head')] === head) { const Q = face(o), B = new Float32Array(Q.length / 3); for (let i = 0; i < B.length; i++) { let d = Infinity; for (let j = 0; j < S.n; j++) { const e = (P[j * 3] - Q[i * 3]) ** 2 + (P[j * 3 + 1] - Q[i * 3 + 1]) ** 2 + (P[j * 3 + 2] - Q[i * 3 + 2]) ** 2; if (e < d && P[j * 3 + 2] > hinge[2]) { d = e; B[i] = w[j]; } } } hang(o, B); }
  hang(skin, w); return { nose: ny, chin: cy, moved: w.reduce((a, q) => a + (q > 0.5 ? 1 : 0), 0), of: S.n, teeth: all.length };
}
