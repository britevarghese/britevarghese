// Things the crew carry: Kathakali masks (the painted papier-mache kind every souvenir shop on a Kerala beach
// sells), a pistol, a bag for the cash. And the poses people take when a gun comes out: hands up, hands on the head.
import * as THREE from 'three';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _q = new THREE.Quaternion(), _d = new THREE.Vector3();

// ------------------------------------------------------------------------------------------------ masks
// Kathakali faces: pacha (green: the hero), kathi (green with red: the proud villain), minukku (warm yellow: the gentle
// characters). A white chutti (the paper frame round the jaw), red-rimmed eyes drawn out to the temples, red lips
const FACES = {
  pacha: { face: '#2f8a3c', lip: '#d8202a', brow: '#141414', mark: '#e8b830' },
  kathi: { face: '#2a7a34', lip: '#c81c24', brow: '#121212', mark: '#d02820', cheek: '#c83020' },
  minukku: { face: '#e8a85c', lip: '#c8302c', brow: '#1a1010', mark: '#c82a5a' },
};
const texCache = {};
function maskTexture(style) {
  if (texCache[style]) return texCache[style];
  const F = FACES[style] || FACES.pacha;
  const W = 256, H = 320, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  // the face
  x.fillStyle = F.face; x.fillRect(0, 0, W, H);
  // papier-mache: a little uneven
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},0.05)`; x.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 6, 1 + Math.random() * 3); }
  // the forehead band and the crown's gold edge
  x.fillStyle = '#1a1410'; x.fillRect(0, 0, W, 34);
  x.fillStyle = '#d8a83a'; x.fillRect(0, 30, W, 10);
  for (let k = 0; k < 16; k++) { x.fillStyle = k % 2 ? '#b02020' : '#f0e0a0'; x.beginPath(); x.arc(8 + k * 16, 35, 4, 0, Math.PI * 2); x.fill(); }
  // the mark on the forehead
  x.fillStyle = F.mark; x.beginPath(); x.ellipse(W / 2, 74, 7, 18, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#f4f0e0'; x.beginPath(); x.ellipse(W / 2, 74, 3, 9, 0, 0, Math.PI * 2); x.fill();
  // eyebrows: thick black arcs
  x.strokeStyle = F.brow; x.lineWidth = 9; x.lineCap = 'round';
  for (const s of [-1, 1]) { x.beginPath(); x.moveTo(W / 2 + s * 18, 104); x.quadraticCurveTo(W / 2 + s * 52, 82, W / 2 + s * 92, 102); x.stroke(); }
  // the eyes: white, red rims, black lines drawn out to the temples, dark pupils looking sideways
  for (const s of [-1, 1]) {
    const cx = W / 2 + s * 50, cy = 126;
    x.fillStyle = '#f6f2e8'; x.beginPath(); x.ellipse(cx, cy, 26, 11, 0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#c42028'; x.lineWidth = 3; x.stroke();
    x.strokeStyle = '#101010'; x.lineWidth = 5; x.beginPath(); x.moveTo(cx - s * 26, cy); x.quadraticCurveTo(cx, cy - 16, cx + s * 44, cy - 10); x.stroke();
    x.beginPath(); x.moveTo(cx - s * 24, cy + 4); x.quadraticCurveTo(cx, cy + 14, cx + s * 40, cy - 4); x.stroke();
    x.fillStyle = '#1a0a08'; x.beginPath(); x.arc(cx + s * 9, cy, 6, 0, Math.PI * 2); x.fill();
  }
  // nose: a pale line and the nostrils
  x.strokeStyle = 'rgba(250,240,200,0.8)'; x.lineWidth = 5; x.beginPath(); x.moveTo(W / 2, 140); x.lineTo(W / 2, 182); x.stroke();
  x.fillStyle = '#1a1010'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(W / 2 + s * 9, 188, 5, 3, 0, 0, Math.PI * 2); x.fill(); }
  // the villain's red on the cheeks (kathi), a curled moustache
  if (F.cheek) {
    x.fillStyle = F.cheek; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(W / 2 + s * 66, 172, 24, 14, s * 0.3, 0, Math.PI * 2); x.fill(); }
    x.strokeStyle = '#141010'; x.lineWidth = 6; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(W / 2, 200); x.quadraticCurveTo(W / 2 + s * 40, 206, W / 2 + s * 48, 188); x.stroke(); }
  }
  // lips: bright red, a slight smile
  x.fillStyle = F.lip; x.beginPath(); x.moveTo(W / 2 - 30, 214); x.quadraticCurveTo(W / 2, 200, W / 2 + 30, 214); x.quadraticCurveTo(W / 2, 236, W / 2 - 30, 214); x.fill();
  x.strokeStyle = '#5a0808'; x.lineWidth = 2; x.beginPath(); x.moveTo(W / 2 - 28, 214); x.quadraticCurveTo(W / 2, 220, W / 2 + 28, 214); x.stroke();
  // the chutti: a thick white frame round the jaw from temple to temple, ridged
  x.fillStyle = '#f6f2e6';
  x.beginPath(); x.moveTo(0, 150); x.quadraticCurveTo(10, 300, W / 2, H + 10); x.quadraticCurveTo(W - 10, 300, W, 150); x.lineTo(W, H); x.lineTo(0, H); x.closePath(); x.fill();
  x.strokeStyle = 'rgba(160,150,130,0.7)'; x.lineWidth = 2;
  for (let k = 0; k < 4; k++) { x.beginPath(); x.moveTo(0, 168 + k * 12); x.quadraticCurveTo(14, 304 + k * 6, W / 2, H - 6 + k * 4); x.quadraticCurveTo(W - 14, 304 + k * 6, W, 168 + k * 12); x.stroke(); }
  // a red edge between the face and the chutti
  x.strokeStyle = '#c42028'; x.lineWidth = 4; x.beginPath(); x.moveTo(0, 150); x.quadraticCurveTo(10, 300, W / 2, H + 10); x.quadraticCurveTo(W - 10, 300, W, 150); x.stroke();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (texCache[style] = t);
}

// a mask: papier-mache over THIS face: a grid of rays out of the middle of the head, each as long as the head is there and a little more (R(dir): that length, in metres). Of one egg shape for everybody it stood off one
// face, and another's nose and chin came out under it
export function kathakaliMask(style = 'pacha', R = null) {
  const g = new THREE.SphereGeometry(1, 30, 24, Math.PI / 2 - 1.15, 2.3, 0.62, 1.98), P = g.attributes.position, W = 31, L = [];
  for (let i = 0; i < P.count; i++) { _d.set(P.getX(i), P.getY(i), P.getZ(i)).normalize(); L.push(R ? R(_d) : 0.125 + 0.02 * Math.abs(_d.y)); }
  // (smooth, as such a thing is: never less than what's under it)
  for (let n = 0; n < 3; n++) { const S = L.slice(); for (let i = 0; i < L.length; i++) { const c = i % W, r0 = i - W, r1 = i + W; let a = S[i], k = 1; for (const q of [c ? i - 1 : -1, c < W - 1 ? i + 1 : -1, r0, r1 < L.length ? r1 : -1]) if (q >= 0) { a += S[q]; k++; } L[i] = Math.max(S[i] - 0.001, a / k); } }
  for (let i = 0; i < P.count; i++) { _d.set(P.getX(i), P.getY(i), P.getZ(i)).normalize().multiplyScalar(L[i] + 0.009); P.setXYZ(i, _d.x, _d.y, _d.z); }
  g.computeVertexNormals();
  // (the texture runs across the slice: flip it so the forehead is up and the face reads left to right)
  const U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, 1 - U.getX(i), U.getY(i));
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: maskTexture(style), roughness: 0.55, metalness: 0.0 }));
  m.castShadow = true;
  // (the inside: bare papier-mache; and the elastic round the back of the head)
  const back = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.95, side: THREE.BackSide }));
  const grp = new THREE.Group(); grp.add(m, back); grp.name = 'mask';
  // (the elastic: over the ears and tight round the back of the head, the hair pressed flat under it, straight across any hollow. It followed the furthest hair there was, and hung round the neck like a loose string)
  if (R) { const q = [], ix = [], N = 40, E = []; for (let i = 0; i <= N; i++) { const a = 1.08 + (Math.PI * 2 - 2.16) * i / N, k = Math.sin(Math.PI * i / N); _d.set(Math.sin(a), 0.24 + 0.1 * k, Math.cos(a)).normalize(); const d = R(_d, true) + 0.003; E.push([_d.x * d, _d.y * d, _d.z * d]); }
    for (let n = 0; n < 80; n++) for (let i = 1; i < N; i++) { const A = E[i - 1], B = E[i], C = E[i + 1], mx = (A[0] + C[0]) / 2, my = (A[1] + C[1]) / 2, mz = (A[2] + C[2]) / 2; if (Math.hypot(mx, mz) > Math.hypot(B[0], B[2])) { B[0] = mx; B[2] = mz; } B[1] += (my - B[1]) * 0.5; }
    for (let i = 0; i <= N; i++) { const [px, py, pz] = E[i]; for (const y of [-0.0045, 0.0045]) q.push(px, py + y, pz); if (i) { const b = i * 2; ix.push(b - 2, b - 1, b, b, b - 1, b + 1); } }
    const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); e.setIndex(ix); e.computeVertexNormals(); grp.add(new THREE.Mesh(e, new THREE.MeshStandardMaterial({ color: 0x14100e, roughness: 0.9, side: THREE.DoubleSide }))); }
  return grp;
}

// how far this person's head goes from the middle of the face, in any direction (in the head bone's frame, metres): the skin; with the hair for the back
function headShape(human, ax, scale) {
  const head = human.B.Head, right = new THREE.Vector3().crossVectors(ax.up, ax.face).normalize(), skin = [], hair = [], m = new THREE.Matrix4(), v = new THREE.Vector3(), under = new Set(); head.traverse((o) => under.add(o));
  human.root.traverse((o) => {
    if (!o.isSkinnedMesh || o.name === 'worn' || /glass|lash|eye|teeth|maw|outfit|top|bottom|shoe|body|skirt|saree/i.test(`${o.name} ${o.material?.name || ''}`) && !/hair/i.test(o.name)) return; const S = o.skeleton, h = S.bones.indexOf(head); if (h < 0) return; m.multiplyMatrices(S.boneInverses[h], o.bindMatrix);
    const P = o.geometry.attributes.position, I = o.geometry.attributes.skinIndex, W = o.geometry.attributes.skinWeight, on = S.bones.map((b) => under.has(b)), to = /hair|scarf|beard/i.test(`${o.name} ${o.material?.name || ''}`) ? hair : skin; if (!I || !W) return;
    for (let i = 0; i < P.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (on[I.getComponent(i, k)]) w += W.getComponent(i, k); if (w < 0.5) continue; v.fromBufferAttribute(P, i).applyMatrix4(m).multiplyScalar(scale); to.push(v.dot(right), v.dot(ax.up), v.dot(ax.face)); }
  });
  if (skin.length < 300) return null;
  let nz = -1, ny = 0; for (let i = 0; i < skin.length; i += 3) if (Math.abs(skin[i]) < 0.03 && skin[i + 2] > nz) { nz = skin[i + 2]; ny = skin[i + 1]; }   // (the tip of the nose)
  const C = [0, ny + 0.022, nz - 0.108], polar = (A) => { const Q = new Float32Array(A.length / 3 * 4); for (let i = 0, o = 0; i < A.length; i += 3, o += 4) { const x = A[i] - C[0], y = A[i + 1] - C[1], z = A[i + 2] - C[2], l = Math.hypot(x, y, z) || 1; Q[o] = x / l; Q[o + 1] = y / l; Q[o + 2] = z / l; Q[o + 3] = l; } return Q; }, S = polar(skin), H = polar(hair);
  const far = (Q, d, c) => { let l = 0; for (let i = 0; i < Q.length; i += 4) if (Q[i + 3] > l && Q[i] * d.x + Q[i + 1] * d.y + Q[i + 2] * d.z > c) l = Q[i + 3]; return l; };
  const most = (Q, d, c, at) => { const L = []; for (let i = 0; i < Q.length; i += 4) if (Q[i] * d.x + Q[i + 1] * d.y + Q[i + 2] * d.z > c) L.push(Q[i + 3]); if (!L.length) return 0; L.sort((a, b) => a - b); return L[Math.min(L.length - 1, Math.floor(L.length * at))]; };
  return { C, right, R: (d, all) => { if (all) { const s = most(S, d, 0.985, 0.6) || most(S, d, 0.95, 0.6) || 0.095, h = most(H, d, 0.985, 0.5); return Math.min(0.14, Math.max(s, Math.min(h, s + 0.014))); } const s = far(S, d, 0.988) || far(S, d, 0.95) || 0.1, h = far(H, d, 0.988); return Math.min(0.2, Math.max(s, Math.min(h, s + 0.012))); } };
}

// the face's forward and up axes in a head bone's own frame, from the rest pose (the character faces +Z)
export function headAxes(human) {
  const B = human.B, head = B.Head;
  if (!head) return null;
  const q = new THREE.Quaternion();
  for (let o = head; o && o !== human.group; o = o.parent) q.premultiply(o.isBone && o.userData.rest ? o.userData.rest : o.quaternion);
  q.invert();
  return { face: new THREE.Vector3(0, 0, 1).applyQuaternion(q).normalize(), up: new THREE.Vector3(0, 1, 0).applyQuaternion(q).normalize() };
}

// put a mask on: parented to the head bone, its centre ~9 cm up the skull, facing forward (sizes kept in metres
// whatever the model's own scale)
// a hat or a helmet (made on the top of a head at its middle, facing +Z) put on somebody's own
export function wearHat(human, hat, up = 0.135) {
  const B = human.B, head = B?.Head; if (!head) return null; const ax = headAxes(human); human.group.updateMatrixWorld(true);
  const sc = head.getWorldScale(_a), s = 1 / Math.max(1e-4, (sc.x + sc.y + sc.z) / 3); hat.position.copy(ax.up).multiplyScalar(up * s).addScaledVector(ax.face, 0.018 * s);
  hat.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(ax.up, ax.face).normalize(), ax.up, ax.face)); hat.scale.setScalar(s); head.add(hat); return hat;
}
export function wearMask(human, style) {
  const B = human.B, head = B.Head;
  if (!head) return null;
  const ax = headAxes(human); human.group.updateMatrixWorld(true);
  const sc = head.getWorldScale(_a), k = Math.max(1e-4, (sc.x + sc.y + sc.z) / 3), s = 1 / k, F = headShape(human, ax, k), m = kathakaliMask(style, F?.R);
  if (F) m.position.copy(ax.up).multiplyScalar(F.C[1] * s).addScaledVector(ax.face, F.C[2] * s); else m.position.copy(ax.up).multiplyScalar(0.095 * s).addScaledVector(ax.face, 0.012 * s);
  // its +Z onto the face axis, its +Y onto the head's up
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(ax.up, ax.face).normalize(), ax.up, ax.face)); m.scale.setScalar(s); head.add(m);
  // (spectacles come off for it, and go on again after)
  const off = []; human.root.traverse((o) => { if (o.isMesh && /glasses/i.test(`${o.name} ${o.material?.name || ''}`)) { off.push(o); o._off = true; o.visible = false; } }); m.removeFromParent = function () { for (const o of off) { o._off = false; o.visible = true; } return THREE.Object3D.prototype.removeFromParent.call(this); };
  return m;
}

// ------------------------------------------------------------------------------------------------ the gun, the bag
export function makeGun() {
  const steel = new THREE.MeshStandardMaterial({ color: 0x25272b, roughness: 0.38, metalness: 0.8 }), poly = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.78, metalness: 0.1 }), gun = new THREE.Group(); gun.name = 'pistol';
  // (seen from the side: z forward, y up; pressed out to its thickness, the edges broken)
  const side = (pts, thick, mat, hole) => { const S = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y))); if (hole) S.holes.push(new THREE.Path(hole.map(([z, y]) => new THREE.Vector2(z, y)))); const g = new THREE.ExtrudeGeometry(S, { depth: thick - 0.004, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.0016, bevelSegments: 1, curveSegments: 4 }); g.translate(0, 0, -(thick - 0.004) / 2); g.rotateY(-Math.PI / 2); const m = new THREE.Mesh(g, mat); gun.add(m); return m; };
  side([[-0.058, 0.009], [-0.058, 0.031], [-0.052, 0.036], [0.128, 0.036], [0.134, 0.03], [0.134, 0.009]], 0.026, steel);                                        // the slide
  side([[-0.052, 0.008], [0.122, 0.008], [0.122, -0.007], [0.056, -0.01], [-0.004, -0.012], [-0.022, -0.012], [-0.047, -0.1], [-0.083, -0.094], [-0.06, -0.012], [-0.066, 0.002]], 0.024, poly);   // the frame and the grip
  side([[-0.008, -0.009], [0.052, -0.009], [0.05, -0.032], [0.04, -0.04], [0.004, -0.04], [-0.012, -0.03]], 0.011, poly, [[-0.002, -0.013], [0.002, -0.033], [0.036, -0.034], [0.045, -0.029], [0.046, -0.013]]);   // the trigger guard
  side([[0.018, -0.01], [0.024, -0.01], [0.019, -0.022], [0.022, -0.029], [0.016, -0.027], [0.013, -0.02]], 0.007, steel);                                       // the trigger
  const box = (x, y, z, w, h, d, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); gun.add(m); }; box(0, 0.0395, 0.124, 0.004, 0.006, 0.006, poly); box(-0.0055, 0.039, -0.048, 0.005, 0.006, 0.007, poly); box(0.0055, 0.039, -0.048, 0.005, 0.006, 0.007, poly); box(0.0133, 0.026, 0.028, 0.001, 0.012, 0.045, poly);
  for (let i = 0; i < 6; i++) for (const x of [-0.0134, 0.0134]) box(x, 0.022, -0.05 + i * 0.0058, 0.0012, 0.022, 0.0022, poly);
  const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.0062, 0.0062, 0.004, 12).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x020202 })); bore.position.set(0, 0.022, 0.1356); gun.add(bore);
  gun.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return gun;
}
const GRIP = new THREE.Vector3(0, -0.047, -0.048), _hf = {};   // (the middle of its grip)
// the pistol in the right hand, held: the fingers round it, the barrel the way the hand points. aim: the way it's pointed (the wrist turned to it, k of the way), or as the arm hangs
export function holdGun(human, gun, aim = null, k = 1) {
  if (aim && k > 0) human.handTo('Right', aim, _a.set(0, 1, 0).cross(aim), k);   // (thumb up, the palm to the left)
  human.grip('Right', 1, 'gun'); const F = human.handFrame('Right', _hf); if (!F) return false;
  gun.quaternion.setFromRotationMatrix(_gm.makeBasis(F.palm, F.up, F.fwd)); gun.position.copy(GRIP).negate().applyQuaternion(gun.quaternion).add(F.at).addScaledVector(F.fwd, F.len * 0.78).addScaledVector(F.palm, 0.026).addScaledVector(F.up, -0.008); gun.updateMatrixWorld(true); return true;
}
// the left hand round the right one, from below and in front: where its wrist goes (arm(at): moves the arm there), then the hand turned and closed. After holdGun
export function cupGun(human, dir, arm, k = 1) {
  const F = human.handFrame('Right', _hf); if (!F || k <= 0.02) return; const right = new THREE.Vector3(-dir.z, 0, dir.x).normalize(), along = dir.clone().multiplyScalar(0.86).addScaledVector(right, 0.42).add(new THREE.Vector3(0, 0.12, 0)).normalize();
  const mid = F.at.clone().addScaledVector(F.fwd, F.len * 0.85).addScaledVector(F.palm, 0.03).addScaledVector(F.up, -0.045), at = mid.addScaledVector(along, -F.len * 0.95).addScaledVector(right, -0.04); arm(at); human.handTo('Left', along, right.clone().add(new THREE.Vector3(0, 0.35, 0)), k); human.grip('Left', k);
}
const _gm = new THREE.Matrix4();


// a canvas holdall: rings of a rounded oblong from its bottom up, [height, how much of the full size]
const sack = (rows, l = 0.31, w = 0.15) => { const N = 32, P = [], I = []; for (const [y, k, kw = k] of rows) for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), p = 0.42; P.push(Math.sign(c) * Math.abs(c) ** p * l * k, y, Math.sign(s) * Math.abs(s) ** p * w * kw); } for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i < N; i++) { const a = r * N + i, b = r * N + (i + 1) % N; I.push(a, a + N, b, b, a + N, b + N); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
const canvas = (color, side = THREE.FrontSide) => new THREE.MeshStandardMaterial({ color, roughness: 0.94, side }), webbing = () => new THREE.MeshStandardMaterial({ color: 0x14130f, roughness: 0.85 });
const handle = (mat, z, tip, h = 0.15) => { const c = new THREE.CatmullRomCurve3([[-0.1, -0.06, z], [-0.095, 0.02, z], [-0.05, h * 0.86, z + tip * 0.8], [0, h, z + tip], [0.05, h * 0.86, z + tip * 0.8], [0.095, 0.02, z], [0.1, -0.06, z]].map((p) => new THREE.Vector3(...p))); return new THREE.Mesh(new THREE.TubeGeometry(c, 22, 0.0075, 6), mat); };
// shut, carried by its handles (they're at the origin). userData.fill(f): how full it is, 0 to 1: it hangs flat when there's nothing in it
export function makeBag(color = 0x1c2230) {
  const g = new THREE.Group(), body = new THREE.Group(), cl = canvas(color, THREE.DoubleSide), web = webbing(); g.add(body);
  body.add(new THREE.Mesh(sack([[0, 0.02], [0, 0.86], [0.02, 0.95], [0.08, 1.01], [0.15, 1.02], [0.21, 0.97, 0.9], [0.25, 0.92, 0.62], [0.268, 0.88, 0.26], [0.272, 0.86, 0.06]]), cl));
  const zip = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.006, 0.014), new THREE.MeshStandardMaterial({ color: 0x8f8f8c, metalness: 0.7, roughness: 0.35 })); zip.position.y = 0.274; body.add(zip);
  for (const x of [-0.1, 0.1]) { const b = new THREE.Mesh(sack([[0.004, 1.012], [0.08, 1.022], [0.15, 1.03], [0.205, 0.985, 0.915]], 0.31, 0.1512), web); b.scale.x = 0.055; b.position.x = x; body.add(b); }
  const H = [handle(web, 0.055, -0.05), handle(web, -0.055, 0.05)]; for (const h of H) { h.position.y = 0.245; body.add(h); }
  g.userData.fill = (f) => { const k = Math.max(0, Math.min(1, f)); body.scale.set(0.96 + 0.04 * k, 0.74 + 0.26 * k, 0.5 + 0.5 * k); body.position.y = -0.39 * body.scale.y; }; g.userData.fill(0);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
// the same one stood open on the floor, its mouth pulled wide: what's in it can be seen
export function makeOpenBag(color = 0x1c2230) {
  const g = new THREE.Group(), cl = canvas(color, THREE.DoubleSide), inside = canvas(new THREE.Color(color).multiplyScalar(0.45), THREE.DoubleSide), web = webbing();
  g.add(new THREE.Mesh(sack([[0.002, 0.02], [0.002, 0.88], [0.02, 0.96], [0.1, 1.03], [0.19, 1.02], [0.238, 1.0, 1.03], [0.247, 1.03, 1.12], [0.238, 1.06, 1.24], [0.215, 1.07, 1.3]]), cl), new THREE.Mesh(sack([[0.24, 0.985, 1.0], [0.18, 0.99, 0.97], [0.05, 0.95, 0.92], [0.03, 0.02]]), inside));
  for (const s of [-1, 1]) { const h = handle(web, 0, 0, 0.13); h.rotation.x = s * 2.35; h.position.set(0, 0.225, s * 0.185); g.add(h); }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return g;
}

// ------------------------------------------------------------------------------------------------ poses
// on top of the animated pose (after animate), blended in by w: hands raised either side of the head, palms out
export function handsUp(human, ik, w) {
  const B = human.B;
  if (!B.LeftArm || !B.RightArm || w <= 0.01) return;
  const g = human.group, up = _a.set(0, 1, 0), fwd = g.getWorldDirection(_b);
  for (const side of [1, -1]) {
    const sh = (side > 0 ? B.LeftArm : B.RightArm).getWorldPosition(new THREE.Vector3());
    const out = _c.copy(fwd).cross(up).multiplyScalar(-side);   // (+side = the character's left)
    const hand = sh.clone().addScaledVector(up, 0.42).addScaledVector(fwd, 0.08).addScaledVector(out, 0.14);
    ik.arm(side, hand, out.clone().add(new THREE.Vector3(0, -0.6, 0)).normalize(), w); human.handTo?.(side > 0 ? 'Left' : 'Right', new THREE.Vector3(0, 1, 0).addScaledVector(out, 0.12), fwd.clone(), w);   // (fingers up, the palms shown)
  }
}
// hands clasped on the back of the head (down on the floor, as told)
export function handsOnHead(human, ik, w) {
  const B = human.B;
  if (!B.LeftArm || !B.RightArm || !B.Head || w <= 0.01) return;
  const g = human.group, up = _a.set(0, 1, 0), fwd = g.getWorldDirection(_b);
  const head = B.Head.getWorldPosition(new THREE.Vector3());
  for (const side of [1, -1]) {
    const out = _c.copy(fwd).cross(up).multiplyScalar(-side);
    // (elbows forward beside the face: straight out to the sides they were a metre across, through whatever was next to them)
    const hand = head.clone().addScaledVector(up, 0.13).addScaledVector(fwd, -0.075).addScaledVector(out, 0.075);
    ik.arm(side, hand, out.clone().multiplyScalar(0.55).addScaledVector(fwd, 0.9).add(new THREE.Vector3(0, -0.25, 0)).normalize(), w); human.handTo?.(side > 0 ? 'Left' : 'Right', out.clone().multiplyScalar(-0.9).add(new THREE.Vector3(0, 0.45, 0)), fwd.clone().add(new THREE.Vector3(0, -0.35, 0)), w);
  }
}
void _q;
