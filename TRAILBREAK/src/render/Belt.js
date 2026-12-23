// The driver's seat belt (render/Person.js). Laid on him once, as he stands in his model: over the shoulder by the door,
// down across his chest to the buckle by his other hip, and back across his lap; its webbing cast onto his clothes and
// hung on the bones under them, so it lies on him however he sits, leans and breathes. From behind his shoulder a last
// piece runs to the slot by the door pillar, drawn between the two each time he is posed.
import * as THREE from 'three';

const WIDE = 0.047, OFF = 0.006, ACROSS = 4;           // m: the webbing's width, how far it lies off the cloth; strips across
/** Its way over him (he faces +z, the door on his left, +x; standing, 1.76 m): from a point in him, and which way out. */
const CHEST = [
  [[-0.05, 0.955, 0.0], [-1, 0, 0.05]], [[-0.06, 0.985, 0.0], [-0.75, 0, 0.7]], [[-0.03, 1.08, 0], [-0.12, 0, 1]], [[0.02, 1.2, 0], [0, 0, 1]],
  [[0.07, 1.33, 0], [0.02, 0.1, 1]], [[0.1, 1.41, -0.02], [0.04, 0.62, 0.78]], [[0.115, 1.41, -0.035], [0.05, 1, 0.08]], [[0.125, 1.4, -0.05], [0.05, 0.82, -0.57]],
];
const LAP = [[[-0.05, 0.945, 0.0], [-1, 0, 0.1]], [[-0.05, 0.94, 0.0], [-0.6, 0, 0.8]], [[0, 0.935, 0], [0, 0, 1]], [[0.05, 0.94, 0], [0.6, 0, 0.8]], [[0.05, 0.945, 0], [1, 0, 0.0]]];

/** The belt's geometry for a man (render/DriverAssets.js, standing as loaded) with the door on `side` (1 his left). */
export function beltGeometry(man, side) {
  man.updateMatrixWorld(true);
  const cloth = clothes(man);
  if (!cloth) return null;
  // his clothes' triangles standing, in his own metres
  const box = new THREE.Box3().setFromObject(man), k = 1.76 / (box.max.y - box.min.y), base = box.min.y, P = cloth.geometry.attributes.position, I = cloth.geometry.index.array, V = [], v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); cloth.applyBoneTransform(i, v).applyMatrix4(cloth.matrixWorld); V.push(v.x * k, (v.y - base) * k, v.z * k); }
  const o = new THREE.Vector3(), d = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), h = new THREE.Vector3(), ray = new THREE.Ray();
  // (only those a belt could lie on, by his hips, chest and shoulders: the rest is most of him)
  const near = [];
  for (let t = 0; t < I.length; t += 3) for (let j = 0; j < 3; j++) { const q = I[t + j] * 3; if (Math.abs(V[q]) < 0.5 && V[q + 1] > 0.8 && V[q + 1] < 1.65) { near.push(t); break; } }
  // the outermost of them that way: the place on it, and which triangle
  const cast = (p, dir) => {
    ray.set(p, dir); let far = -1, hit = null;
    for (const t of near) {
      const i0 = I[t] * 3;
      // (well off the way it looks: not worth trying)
      const x = V[i0] - p.x, y = V[i0 + 1] - p.y, z = V[i0 + 2] - p.z, k0 = x * dir.x + y * dir.y + z * dir.z;
      if (x * x + y * y + z * z - k0 * k0 > 0.04) continue;
      a.fromArray(V, i0); b.fromArray(V, I[t + 1] * 3); c.fromArray(V, I[t + 2] * 3);
      if (!ray.intersectTriangle(a, b, c, false, h)) continue;
      const l = h.distanceTo(p);
      if (l > far && l < 0.4) { far = l; hit = { p: h.clone(), t, w: THREE.Triangle.getBarycoord(h, a, b, c, new THREE.Vector3()) }; }
    }
    return hit;
  };
  const pos = [], nor = [], uv = [], idx = [], si = [], sw = [], SI = cloth.geometry.attributes.skinIndex, SW = cloth.geometry.attributes.skinWeight, inv = new THREE.Matrix3(), ends = {};
  const strip = (way, n, name) => {
    const at = (u, j) => { const f = u * (way.length - 1), i = Math.min(way.length - 2, Math.floor(f)), t = f - i, s = t * t * (3 - 2 * t) * 0.35 + t * 0.65; return way[i][j].map((x, q) => x + (way[i + 1][j][q] - x) * s); };
    const mid = Array.from({ length: n + 1 }, (_, i) => { const u = i / n; o.fromArray(at(u, 0)); d.fromArray(at(u, 1)).normalize(); o.x *= side; d.x *= side; return { o: o.clone(), d: d.clone(), hit: cast(o, d) }; });
    for (let i = 0; i <= n; i++) if (!mid[i].hit) mid[i].hit = mid[i - 1]?.hit || { p: mid[i].o.clone().addScaledVector(mid[i].d, 0.13), t: 0, w: new THREE.Vector3(1, 0, 0) };
    // (webbing doesn't follow every fold: drawn straight over them)
    let line = mid.map((m) => m.hit.p.clone());
    for (let r = 0; r < 3; r++) line = line.map((p, i) => (i && i < n ? p.clone().multiplyScalar(2).add(line[i - 1]).add(line[i + 1]).multiplyScalar(0.25) : p));
    const first = pos.length / 3;
    for (let i = 0; i <= n; i++) {
      const m = mid[i], tan = line[Math.min(n, i + 1)].clone().sub(line[Math.max(0, i - 1)]).normalize(), wide = tan.clone().cross(m.d).normalize(), out = wide.clone().cross(tan).normalize();
      for (let j = 0; j <= ACROSS; j++) {
        const s = (j / ACROSS - 0.5) * WIDE, from = m.o.clone().addScaledVector(wide, s), q = cast(from, m.d) || m.hit, flat = line[i].clone().addScaledVector(wide, s);
        // (as high as the cloth there or the line it is drawn along, whichever is further out)
        const lift = Math.max(q.p.clone().sub(flat).dot(out), 0), p = flat.addScaledVector(out, Math.min(lift, 0.012) + OFF);
        const at0 = [I[q.t], I[q.t + 1], I[q.t + 2]], ws = [q.w.x, q.w.y, q.w.z], sum = new Map();
        at0.forEach((vi, e) => { for (let z = 0; z < 4; z++) { const w = SW.getComponent(vi, z) * ws[e]; if (w > 0) sum.set(SI.getComponent(vi, z), (sum.get(SI.getComponent(vi, z)) || 0) + w); } });
        const top = [...sum].sort((x, y) => y[1] - x[1]).slice(0, 4), all = top.reduce((x, y) => x + y[1], 0) || 1;
        for (let z = 0; z < 4; z++) { si.push(top[z]?.[0] ?? 0); sw.push(top[z] ? top[z][1] / all : z ? 0 : 1); }
        // into the cloth's own space (the same corner's move, turned round)
        const near = at0[ws.indexOf(Math.max(...ws))], L0 = new THREE.Vector3().fromBufferAttribute(P, near), W0 = cloth.applyBoneTransform(near, L0.clone()).applyMatrix4(cloth.matrixWorld), J = [];
        for (let z = 0; z < 3; z++) { const e = L0.clone(); e.setComponent(z, e.getComponent(z) + 1); cloth.applyBoneTransform(near, e).applyMatrix4(cloth.matrixWorld).sub(W0); J.push(e.x, e.y, e.z); }
        inv.fromArray(J).invert();
        const world = new THREE.Vector3(p.x / k, p.y / k + base, p.z / k);
        pos.push(...world.sub(W0).applyMatrix3(inv).add(L0).toArray()); nor.push(...out.clone().applyMatrix3(inv).normalize().toArray()); uv.push(j / ACROSS, i / n * 12);
      }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < ACROSS; j++) { const q = first + i * (ACROSS + 1) + j, r = q + ACROSS + 1; idx.push(q, r, q + 1, q + 1, r, r + 1); }
    ends[name] = [first + n * (ACROSS + 1), first + n * (ACROSS + 1) + ACROSS];
  };
  strip(CHEST, 44, 'shoulder'); strip(LAP, 24, 'lap');
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(idx);
  g.userData = { cached: true, end: ends.shoulder };
  return g;
}

/** The mesh of his clothes, or null. */
export function clothes(man) { let c = null; man.traverse((o) => { if (o.isSkinnedMesh && /look/.test(o.material?.name || '')) c = o; }); return c; }

let web = null;
/** Black webbing, ribbed along its length. */
function webbing() {
  if (web) return web;
  const S = 32, px = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const e = x < 2 || x > S - 3 ? 0.75 : 1, v = (34 + 9 * Math.cos(x / S * Math.PI * 2 * 8) + 5 * ((x + y) % 4 < 2 ? 1 : -1)) * e, i = (y * S + x) * 4; px[i] = v; px[i + 1] = v; px[i + 2] = v * 1.05; px[i + 3] = 255; }
  const t = new THREE.DataTexture(px, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  web = new THREE.MeshStandardMaterial({ map: t, roughness: 0.75, metalness: 0, side: THREE.DoubleSide });
  web.name = 'belt';
  return web;
}

/** A belt on a posed copy of the man: group.add its parts; hang(anchor) after each pose (the anchor in the group's frame). */
export class Belt {
  constructor(model, geometry) {
    const cloth = clothes(model);
    this.worn = new THREE.SkinnedMesh(geometry, webbing());
    this.worn.position.copy(cloth.position); this.worn.quaternion.copy(cloth.quaternion); this.worn.scale.copy(cloth.scale);
    this.worn.bind(cloth.skeleton, cloth.bindMatrix.clone());
    cloth.parent.add(this.worn);
    const g = new THREE.BufferGeometry(), n = 6;
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((n + 1) * 6), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array((n + 1) * 6), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: n + 1 }, (_, i) => [0, i, 1, i]).flat(), 2));
    g.setIndex(Array.from({ length: n }, (_, i) => [2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3]).flat());
    this.free = new THREE.Mesh(g, webbing());
    for (const m of [this.worn, this.free]) { m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; }
    // (its end behind his shoulder, kept to work out where that is: the geometry's own arrays may be let go of)
    const P = geometry.attributes.position, S = geometry.attributes.skinIndex, W = geometry.attributes.skinWeight;
    this.end = (geometry.userData.ends ||= geometry.userData.end.map((i) => ({ p: new THREE.Vector3().fromBufferAttribute(P, i), s: [0, 1, 2, 3].map((k) => [S.getComponent(i, k), W.getComponent(i, k)]).filter(([, w]) => w > 0) })));
  }

  /** anchor: [x, y, z] of the slot by the pillar. */
  hang(anchor) {
    const sk = this.worn.skeleton, m = new THREE.Matrix4(), v = new THREE.Vector3(), root = new THREE.Matrix4();
    this.worn.updateWorldMatrix(true, false);
    if (this.free.parent) root.copy(this.free.parent.matrixWorld).invert();
    const E = this.end.map((e) => { const out = new THREE.Vector3(), b = e.p.clone().applyMatrix4(this.worn.bindMatrix); for (const [i, w] of e.s) out.addScaledVector(v.copy(b).applyMatrix4(m.multiplyMatrices(sk.bones[i].matrixWorld, sk.boneInverses[i])), w); return out.applyMatrix4(root); });
    const A = new THREE.Vector3(...anchor), mid = E[0].clone().add(E[1]).multiplyScalar(0.5), dir = A.clone().sub(mid).normalize(), w0 = E[1].clone().sub(E[0]), w1 = new THREE.Vector3(0, 0, Math.sign(w0.z) || 1).multiplyScalar(WIDE * 0.9);
    if (w1.dot(w0) < 0) w1.negate();
    const P = this.free.geometry.attributes.position, N = this.free.geometry.attributes.normal, n = P.count / 2 - 1;
    for (let i = 0; i <= n; i++) {
      const t = i / n, c = mid.clone().lerp(A, t), w = w0.clone().lerp(w1, t).multiplyScalar(0.5), nn = w.clone().cross(dir).normalize();
      c.y -= 0.004 * Math.sin(Math.PI * t);
      P.setXYZ(2 * i, c.x - w.x, c.y - w.y, c.z - w.z); P.setXYZ(2 * i + 1, c.x + w.x, c.y + w.y, c.z + w.z); N.setXYZ(2 * i, nn.x, nn.y, nn.z); N.setXYZ(2 * i + 1, nn.x, nn.y, nn.z);
    }
    P.needsUpdate = N.needsUpdate = true;
  }
}
