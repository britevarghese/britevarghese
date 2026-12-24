// A living face for the driver (render/Person.js): the model came with its eyes fixed wide open, a stare. Its lids are
// in its mesh, so a blink is made of them as the models load (one shape, laid over the head, the lashes and the shade
// round the eyes: `blink` 0 as modelled to 1 shut), and its eyes turn on their bones. When and where: render/Posture.js.
import * as THREE from 'three';
import { personal } from './Individual.js';

// deg about the eye's middle, up +: where the lids' edges are as modelled and where they meet, how far up and down the
// skin they gather goes, and how far round to the sides the opening reaches
const UPPER = 20, LOWER = -30, MEET = -17, FOLD = 62, CHEEK = -58, CORNER = 70;
const DEG = Math.PI / 180, smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** How far (rad, down +) the skin at `el`, `az` (deg, seen from the eye's middle) turns about it as the eye shuts. */
export function lidTurn(el, az) {
  const side = Math.max(0, 1 - (az / CORNER) ** 2), mid = (UPPER + LOWER) / 2;
  if (el > mid) return DEG * (UPPER - MEET) * side * (1 - smooth(UPPER + 5, FOLD, el)) * smooth(mid, UPPER - 6, el);
  return -DEG * (MEET - LOWER) * side * (1 - smooth(-LOWER + 4, -CHEEK, -el)) * smooth(-mid, -LOWER - 6, -el);
}

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();

/** Give a loaded man (the scene DriverAssets has, standing as modelled) his blink: morph target 0 of the meshes it moves. */
export function addBlink(man) {
  man.updateMatrixWorld(true);
  const B = {}, size = _a.setFromMatrixScale(man.matrixWorld).x || 1;
  man.traverse((o) => { if (o.isBone) B[o.name.replace(/_\d+$/, '')] ||= o; });
  if (!B.LeftEye || !B.RightEye) return;
  const eyes = [B.LeftEye, B.RightEye].map((b) => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld)), apart = eyes[0].distanceTo(eyes[1]), R = apart * 0.232;
  void size;
  man.traverse((o) => {
    if (!o.isSkinnedMesh || !/^(Head|Eyelash|EyeAO)$/.test(o.material?.name || '')) return;
    const g = o.geometry, P = g.attributes.position, d = new Float32Array(P.count * 3), M = new THREE.Matrix3(), at = (i, v) => o.applyBoneTransform(i, v).applyMatrix4(o.matrixWorld);
    let moved = 0;
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i); at(i, _w.copy(_v));
      const e = _w.distanceTo(eyes[0]) < _w.distanceTo(eyes[1]) ? eyes[0] : eyes[1], x = _w.x - e.x, y = _w.y - e.y, z = _w.z - e.z - R * 0.15, r = Math.hypot(x, y, z);
      if (r > 1.75 * R || z <= 0) continue;
      const turn = lidTurn(Math.atan2(y, z) / DEG, Math.atan2(x, z) / DEG) * (1 - smooth(1.45 * R, 1.75 * R, r));
      if (Math.abs(turn) < 1e-4) continue;
      // turned about the eye, across the face; the skin that slides over the ball kept clear of it
      const c = Math.cos(turn), s = Math.sin(turn), out = r > 0.97 * R && r < 1.09 * R ? 1.09 * R / r : 1;
      _a.set(x * (out - 1), (y * c - z * s) * out - y, (y * s + z * c) * out - z);
      // into the mesh's own space: what moving a corner of it by one does out here
      const m = [];
      for (let k = 0; k < 3; k++) { _b.copy(_v).setComponent(k, _v.getComponent(k) + 1); at(i, _b).sub(_w); m.push(_b.x, _b.y, _b.z); }
      _a.applyMatrix3(M.fromArray(m).invert());
      d.set([_a.x, _a.y, _a.z], i * 3); moved++;
    }
    if (!moved) return;
    g.morphAttributes.position = [new THREE.BufferAttribute(d, 3)];
    g.morphTargetsRelative = true;
    o.updateMorphTargets();
    o.userData.blinks = true;
  });
}

/**
 * His skin and clothes in the shade of a closed cabin: under a roof little of the sky comes to him, and what does has
 * come off the seats, the doors and the ground, warmer and dimmer than the sky itself (lit by the whole sky, he was blue).
 * The material's twin for that, kept with it.
 */
export function shaded(m) {
  if (m.userData.shaded) return m.userData.shaded;
  const dim = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      reflectedLight.indirectDiffuse *= vec3(1.38, 0.98, 0.62);
      reflectedLight.indirectSpecular *= 0.4;`);
  };
  let c;
  if (m.userData.u) c = personal(m, m.userData.kind, m.userData.u, dim, 'cab');
  else { c = m.clone(); c.userData = {}; c.onBeforeCompile = dim; c.customProgramCacheKey = () => 'driver-shaded'; }
  m.userData.shaded = c;
  return c;
}

/** The man's materials as they should look: hands and neck the colour of his face, wet eyes that aren't lamps. */
export function skinTones(man) {
  man.traverse((o) => {
    const m = o.material;
    if (!m || m.userData.toned) return;
    m.userData.toned = true;
    if (m.name === 'Body') m.color.setRGB(1.1, 0.96, 0.72);
    if (m.name === 'Eyes') { m.color.setRGB(0.6, 0.58, 0.56); m.roughness = 0.16; }
    if (m.name === 'Head') m.roughness = Math.max(m.roughness, 1);
  });
}

/** His neck and chest under the hoodie's collar drawn in a little: bent in a seat, they came through the cloth. */
export function tuckIn(man) {
  const box = new THREE.Box3().setFromObject(man), tall = box.max.y - box.min.y;
  man.traverse((o) => {
    if (!o.isSkinnedMesh || o.material?.name !== 'Body' || o.geometry.userData.tucked) return;
    const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, out = new Float32Array(P.count * 3);
    g.userData.tucked = true;
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i); o.applyBoneTransform(i, _w.copy(_v)).applyMatrix4(o.matrixWorld);
      // (what one step along the normal is out here, to take a centimetre of it)
      _b.fromBufferAttribute(N, i); o.applyBoneTransform(i, _a.copy(_v).add(_b)).applyMatrix4(o.matrixWorld);
      const y = (_w.y - box.min.y) / tall, in1 = Math.abs(_w.x) < 0.2 * tall ? 0.016 * smooth(0.864, 0.835, y) * tall / 1.76 : 0;
      _v.addScaledVector(_b, -in1 / Math.max(1e-6, _a.distanceTo(_w))).toArray(out, i * 3);
    }
    g.setAttribute('position', new THREE.BufferAttribute(out, 3));
  });
}
