// Who's in the shops one sees into from the street (StreetShops.js): the keeper behind the counter, and customers by the hour. Real characters (player/Folk.js), a few of them posed once and drawn many at a
// time, each in their own colours; at the shop one comes up to the same persons stand there as themselves (Interiors._folk).
import * as THREE from 'three';
import { person } from '../player/People.js';
import { riderMaterial, riderSkin } from '../player/Folk.js';

const MOST = 40, _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _e = new THREE.Euler();
// a body and how it stands: whose model, which movement and how far into it
const BODIES = [['m', 'clerk', 44, 'trousers'], ['m', 'uncle', 58, 'mundu'], ['f', 'hijab', 33, null], ['f', 'cardigan', 30, null]], POSES = [['idle', 0.4], ['talk', 0.9], ['talk', 2.1]];
/** how busy the shops are, 0 to 1, by the hour */
export const busyAt = (h, front) => { const b = (m, w) => Math.exp(-(((h - m) / w) ** 2)); return Math.min(1, front === 'hotel' || front === 'tea' ? 0.9 * b(8.5, 1.4) + b(13.2, 1.3) + 0.9 * b(19.5, 1.8) + 0.3 * b(16.5, 1.5) : 0.6 * b(11, 2.2) + b(18, 2.4) + 0.12); };

export class ShopFolk {
  constructor(game) { this.game = game; this.v = []; this.k = 0; this.t = 0; }
  /** one more of the bodies made, when there's time (a tenth of a second here in all, a body at a time) */
  make() {
    const H = this.game.humans; if (!H?.ready || this.k >= BODIES.length * POSES.length || !H.folk) return false; const b = Math.floor(this.k / POSES.length), [sex, folk, age, low] = BODIES[b], [clip, at] = POSES[this.k % POSES.length]; if (!H.folk.has(folk)) { H.folk.load?.(folk); return false; }
    let h = this.body; if (this.bodyOf !== b) { this.body?.dispose?.(); const P = person(9000 + b * 77, { ...H.place, sex, age, folk }); P.glasses = false; P.wears = { head: null, scarf: null, glasses: null }; P.uniform = true; if (low) P.low = low === 'mundu' ? { kind: 'mundu', c: 0xf4f1e8, c2: 0xb08a30, pat: 'mundu', k: 0.5, fold: false } : { kind: 'trousers', c: 0xffffff, pat: 'plain' }; h = H.create(P, { shadow: false }); if (!h) return false; this.body = h; this.bodyOf = b; }
    h.group.position.set(0, 0, 0); h.group.rotation.set(0, 0, 0); if (clip !== 'idle') h.play(clip in h.acts ? clip : 'idle', { hold: true, fade: 0 }); for (let i = 0; i < 8; i++) h.animate(0, at / 8); h.group.updateMatrixWorld(true); this.v.push(this._bake(h, h.worn?.folk ? H.folk.base.get(folk) : null, sex, folk)); if (++this.k === BODIES.length * POSES.length) { this.body.dispose?.(); this.body = null; } return true;
  }
  _bake(h, base, sex, folk) {
    const parts = [], v = new THREE.Vector3(); h.group.traverse((o) => {
      if (!o.isMesh || !o.visible) return; if (o.isSkinnedMesh) o.skeleton.update(); const src = o.geometry, n = src.attributes.position.count, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { if (o.isSkinnedMesh) o.getVertexPosition(i, v); else v.fromBufferAttribute(src.attributes.position, i); v.applyMatrix4(o.matrixWorld).toArray(pos, i * 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); for (const a of ['uv', 'uv1', 'color']) if (src.attributes[a]) g.setAttribute(a, src.attributes[a].clone()); if (src.index) g.setIndex(src.index.clone()); g.computeVertexNormals(); const kind = base && (o.name === 'Folk' ? 'look' : o.name === 'Head' ? 'Head' : null), m0 = Array.isArray(o.material) ? o.material[0] : o.material;
      const mesh = new THREE.InstancedMesh(g, kind ? riderMaterial(base.parts[kind].mat, kind, { ...base.about, k: base.k }) : m0.clone(), MOST); mesh.count = 0; mesh.frustumCulled = false; mesh.name = 'shopFolk'; if (kind) for (const a of ['iUp', 'iDown', 'iSkin']) { const q = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(a, q); (mesh.userData.c ||= {})[a] = q; }
      this.game.scene.add(mesh); parts.push(mesh);
    }); return { parts, sex, folk, base };
  }
  /** who's in shop S: made up once, its keeper always the same. spots: { keeper: [x, z, yaw], buyers: [[x, z, yaw]...] } in its room's frame */
  of(S, room, hour) {
    const H = this.game.humans; if (!H?.ready || !this.v.length) return []; const front = room.trade?.front, L = []; if (room.keeper) L.push((S.keeper ||= this._one(front === 'fancy' || front === 'cloth' || front === 'tailor' || front === 'medical' ? 0.45 : 0.08, 25 + Math.random() * 40)));
    const n = room.buyers?.length || 0, busy = busyAt(hour, front); for (let i = 0; i < n; i++) if (Math.random() < busy * (i ? 0.45 : 0.75)) L.push({ ...this._one(front === 'cloth' || front === 'fancy' || front === 'gold' || front === 'veg' ? 0.6 : 0.35), at: room.buyers[i] }); if (room.keeper && L[0]) L[0].at = room.keeper; return L;
  }
  _one(women, age) { const sex = Math.random() < women ? 'f' : 'm', who = this.game.humans.someone({ sex, ...(age ? { age } : {}) }), V = this.v.map((q, i) => i).filter((i) => this.v[i].sex === sex), W = V.filter((i) => (sex === 'f' ? (this.v[i].folk === 'hijab') === (who.scarf !== undefined) : (this.v[i].folk === 'uncle') === (who.low.kind === 'mundu'))), U = W.length ? W : V.length ? V : [0]; const v = U[Math.floor(Math.random() * U.length)], c = (h) => new THREE.Color(h); return { who, v, up: c(who.top.c), down: c(who.low.kind === 'saree' ? 0x2a2e38 : who.low.c), skin: this.v[v].base ? riderSkin(this.v[v].base, who) : [1, 1, 1], ph: Math.random() * 6.3, tall: 0.96 + Math.random() * 0.07 }; }
  /** each picture: all of them, where they stand; they shift their weight and look about a little */
  draw(shops, dt) {
    this.t += dt; const N = this.v.map(() => 0); for (const S of shops) { if (!S.folk?.length || S.k < 0.5 || !S.room?.group.visible) continue; const M = S.room.group.matrixWorld; for (const q of S.folk) { const V = this.v[q.v], k = N[q.v]; if (!V || k >= MOST || !q.at) continue; N[q.v]++; const w = Math.sin(this.t * 0.7 + q.ph), u = Math.sin(this.t * 0.31 + q.ph * 2); _q.setFromEuler(_e.set(0.012 * w, q.at[2] + 0.16 * u * Math.abs(u), 0.014 * u, 'YXZ')); _m.compose(_p.set(q.at[0], 0, q.at[1]), _q, _s.setScalar(q.tall)).premultiply(M); for (const m of V.parts) { m.setMatrixAt(k, _m); const c = m.userData.c; if (c) { q.up.toArray(c.iUp.array, k * 3); q.down.toArray(c.iDown.array, k * 3); c.iSkin.array.set(q.skin, k * 3); } } } }
    this.v.forEach((V, i) => { for (const m of V.parts) { const was = m.count; m.count = N[i]; m.visible = N[i] > 0; if (N[i] || was) { m.instanceMatrix.needsUpdate = true; const c = m.userData.c; if (c) for (const a in c) c[a].needsUpdate = true; } } });
  }
}
