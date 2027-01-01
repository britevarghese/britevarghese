// Realistic people: rigged, textured characters (public/assets/models/humans, imported by
// tools/import-humans.mjs) that all share one humanoid skeleton, animated with motion-captured clips
// (public/assets/anims/people.json, retargeted by tools/import-anims.mjs): idle, walk, jog and sprint
// blended by speed with the playback rate matched to the ground speed, plus one-shot actions (getting
// in and out of cars, jumping, stumbling). If the clips are missing, a procedural IK walk takes over.
// Used for the player on foot, other players on foot, mission contacts and the nearby pedestrians.
import { Sway } from './Sway.js';
import * as THREE from 'three';
import { AssetManager, modelUrl } from '../assets/AssetManager.js';
import { clamp, lerp } from '../core/util.js';
import { Wardrobe, Census, person, castPerson } from './People.js';
import { giveJaw, giveMaw } from './Jaw.js';
import { Folk, FOLKS, CORE, unFolk } from './Folk.js';
import { fineDetail } from './Hero.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _p = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _k = new THREE.Vector3();
const _q = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _qd = new THREE.Quaternion();
const _t = new THREE.Vector3(), _h = new THREE.Vector3(), _e = new THREE.Vector3();
const wpos = (o, out) => out.setFromMatrixPosition(o.matrixWorld);
const _v0 = new THREE.Vector3(), _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3();
const _qa0 = new THREE.Quaternion(), _qa1 = new THREE.Quaternion(), _qa2 = new THREE.Quaternion();
const LOOK = [['Neck', 0.4], ['Head', 0.6]];   // (how much of a look each takes)
// things in people's hands: shapes and materials shared by everyone
let _pg = null;
const pgeo = () => (_pg ||= {
  stick: new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0], [0.4, 0], [0.8, 0], [0.87, 0.012], [0.9, 0.05], [0.885, 0.09], [0.85, 0.1]].map(([y, z]) => new THREE.Vector3(0, y, z))), 26, 0.0095, 7), cane: new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.55 }),
  phone: new THREE.BoxGeometry(0.074, 0.152, 0.009), screen: new THREE.PlaneGeometry(0.068, 0.142).translate(0, 0, 0.0052).rotateY(Math.PI),
  glass: new THREE.CylinderGeometry(0.034, 0.026, 0.095, 12, 1, true), tea: new THREE.CylinderGeometry(0.032, 0.026, 0.074, 12).translate(0, -0.009, 0),
  black: new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.35 }), lit: new THREE.MeshBasicMaterial({ color: 0x8fa6c0 }),
  clear: new THREE.MeshStandardMaterial({ color: 0xe8f0f0, roughness: 0.08, transparent: true, opacity: 0.35 }), brew: new THREE.MeshStandardMaterial({ color: 0x9a5f34, roughness: 0.35 }),
});
const PROPS = {
  phone() { const g = pgeo(), m = new THREE.Mesh(g.phone, g.black); m.add(new THREE.Mesh(g.screen, g.lit)); m.castShadow = true; return m; },
  stick() { const g = pgeo(), m = new THREE.Mesh(g.stick, g.cane); m.castShadow = true; return m; },
  tea() { const g = pgeo(), m = new THREE.Mesh(g.tea, g.brew); m.add(new THREE.Mesh(g.glass, g.clear)); return m; },
  // (a policeman's notebook, open, and the pen)
  write() { const g = pgeo(); g.pad ||= new THREE.BoxGeometry(0.11, 0.012, 0.16); g.leaf ||= new THREE.PlaneGeometry(0.1, 0.15).rotateX(-Math.PI / 2).translate(0, 0.0065, 0); g.pen ||= new THREE.CylinderGeometry(0.0045, 0.0045, 0.14, 6).translate(0, 0.07, 0); g.cover ||= new THREE.MeshStandardMaterial({ color: 0x3a1f16, roughness: 0.7 }); g.page ||= new THREE.MeshStandardMaterial({ color: 0xf3efe2, roughness: 0.9 }); g.ink ||= new THREE.MeshStandardMaterial({ color: 0x16244a, roughness: 0.35 }); const m = new THREE.Group(), pad = new THREE.Group(); pad.add(new THREE.Mesh(g.pad, g.cover), new THREE.Mesh(g.leaf, g.page)); m.add(pad, new THREE.Mesh(g.pen, g.ink)); return m; },
};

// joint position for a two-bone chain root a -> target t, lengths l1 / l2, bending toward `hint`
function ik(a, t, l1, l2, hint, out) {
  _d.subVectors(t, a);
  const d = clamp(_d.length(), 0.05, l1 + l2 - 1e-3);
  _d.normalize();
  const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  _k.copy(hint).addScaledVector(_d, -hint.dot(_d)).normalize();
  return out.copy(a).addScaledVector(_d, l1 * cosA).addScaledVector(_k, l1 * Math.sqrt(1 - cosA * cosA));
}

const _ax = new THREE.Vector3(), _lx = new THREE.Vector3(1, 0, 0), _dE = new THREE.Euler(), _lq = new THREE.Quaternion(), _lidCv = {};
// (the upper front quarter of a ball, and a little more: its edge comes down over the eye)
const _lid = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI, 0, Math.PI * 0.5);
// the colour of a mesh at some of its points: its picture there, by its own tint (linear); null if it can't be read
function colourAt(o, at) {
  const tex = o.material?.map, im = tex?.image, U = o.geometry.attributes.uv, w = im?.width, H = im?.height; if (!w || !H || !U) return null; tex.updateMatrix?.(); const q = new THREE.Vector2(), sum = new THREE.Color(0, 0, 0), k = new THREE.Color(); let n = 0;
  try { const c = _lidCv.c ||= Object.assign(document.createElement('canvas'), { width: 4, height: 4 }), x = c.getContext('2d', { willReadFrequently: true }), g = Math.max(1, w / 256); for (const i of at) { q.fromBufferAttribute(U, i).applyMatrix3(tex.matrix); const u = ((q.x % 1) + 1) % 1, t = ((q.y % 1) + 1) % 1; x.clearRect(0, 0, 4, 4); x.drawImage(im, Math.max(0, u * w - g), Math.max(0, (tex.flipY ? 1 - t : t) * H - g), g * 2, g * 2, 0, 0, 4, 4); const a = x.getImageData(0, 0, 4, 4).data; for (let j = 0; j < 64; j += 4) if (a[j + 3] > 100) { sum.add(k.setRGB(a[j] / 255, a[j + 1] / 255, a[j + 2] / 255, THREE.SRGBColorSpace)); n++; } } } catch { return null; }
  return n ? sum.multiplyScalar(1 / n).multiply(o.material.color) : null;
}

// Loads the people models listed in the manifest (low priority, after the city is up).
// Everybody met in the street, in a car, behind a counter is put together there and then, and no two are the same
// (People.js); the whole models are the player and the story's own characters
// a school bag: a soft box with a pocket and two straps
let _bag = null; const BAG = () => (_bag ||= (() => { const b = (x, y, z, X, Y, Z) => { const g = new THREE.BoxGeometry(x, y, z, 3, 4, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / x * 2, v = p.getY(i) / y * 2, w = p.getZ(i) / z * 2, k = 1 - 0.1 * (u * u * v * v + v * v * w * w + u * u * w * w); p.setXYZ(i, p.getX(i) * k + X, p.getY(i) * k + Y, p.getZ(i) * k + Z); } g.computeVertexNormals(); return g; }; return mergeGeometries([b(0.25, 0.32, 0.12, 0, 0, 0), b(0.19, 0.13, 0.045, 0, -0.07, -0.075), b(0.03, 0.27, 0.012, 0.07, 0.02, 0.192), b(0.03, 0.27, 0.012, -0.07, 0.02, 0.192), b(0.03, 0.014, 0.16, 0.07, 0.155, 0.115), b(0.03, 0.014, 0.16, -0.07, 0.155, 0.115)]); })());
// (from what it was, a, to what it is now, u of the way: three's own slerpQuaternions writes over its target first when that's the one it's called on, and gives back a, till u is 1 - every gesture then came in one jump)
const _mq = new THREE.Quaternion(), mixQ = (q, a, u) => { _mq.copy(q); q.copy(a).slerp(_mq, u); };
// whole models asked for by name, as one of the off-road game's people
const AS_FOLK = { kl_office: { seed: 881, sex: 'f', age: 34, look: { folk: 'cardigan', glasses: true, grey: 0, tone: [172, 122, 86], height: 1.6, top: { kind: 'kurta', c: 0x2f4f6a, pat: 'plain' }, low: { kind: 'leggings', c: 0x1e2430, pat: 'plain' } } } };
export class HumanLibrary {
  // Kerala: the player's own look first, then the Kerala crowd instead of the city set
  constructor(assets, manifest, { kerala = false, folk = true } = {}) {
    this.assets = assets; this.manifest = manifest; this.kerala = kerala; FOLKS.on = kerala && folk;   // (the off-road game's people: Folk.js. Their colours are mixed in the WebGL shader: WebGPU keeps the others)
    this.folk = FOLKS.on ? new Folk(assets, manifest) : null; this.gl = folk;
    const base = manifest?.humans || [];
    const avatars = base.filter((h) => ['pmariano', 'alex', 'arnold', 'jake', 'kenzie', 'emilius', 'songbird', 'lucy'].includes(h.id));
    this.list = kerala && manifest?.humansKL?.length ? [base[0], ...(manifest.humansNX || []), ...manifest.humansKL.filter((h) => !/_(yellow|rose)$|^kl_elder/.test(h.id))].filter(Boolean) : [...base, ...(manifest?.humansKL || []).filter((h) => h.id === 'kl_elder')];   // (his arms are what comes out of every short sleeve)
    // (with the off-road game's people about, of the others only what the boys and the women are made of, and the shirts you can try on)
    if (FOLKS.on) { const all = this.list; this.list = all.filter((h) => !/^nx_(?!green|suit|stout|party|shades)|^kl_kurta/.test(h.id)); this.rest = all.filter((h) => !this.list.includes(h)); }
    this.models = []; this.ready = false;
    this.census = new Census();
    // (what the people of this place are like: in Port Halvern there are no sarees, whose models aren't loaded there)
    this.place = this.kerala ? {} : { rigs: { woman: 'girl' }, west: true }; this.fine = true;
  }
  load(priority = 5) {
    if (this._job) return this._job;
    const anims = fetch('/assets/anims/people.json').then((r) => (r.ok ? r.json() : null)).catch(() => null).then((a) => { if (a) trimClips(a); this.anims = a; });
    const folk = this.folk ? Promise.all(CORE.map((k) => this.folk.load(k))) : null;
    this._job = Promise.all([anims, ...this.list.map((h) => this.assets.loadGLTF(modelUrl(this.manifest, h.file), priority, h.id === 'hero').then((g) => ({ ...h, scene: g.scene })).catch(() => null))])
      .then(async ([, ...ms]) => {
        this.models = ms.filter(Boolean); { const you = this.models.find((m) => m.id === 'hero'); if (you && this.gl) fineDetail(you.scene); }
        for (const m of this.models) { try { m.jaw = giveJaw(m.scene); } catch (e) { console.warn(`[people] no jaw for ${m.id}:`, e.message); } }
        this.wardrobe = new Wardrobe(this.models); this.wardrobe.fine = !this.assets.lite; await this.wardrobe.load(); const W0 = this.wardrobe;
        if (folk) { await folk; this.folk.anims = this.anims; this.wardrobe.folk = this.folk; if (!this.folk.rig('fm') || !this.folk.rig('fw')) { FOLKS.on = false; for (const P of this.census.about.values()) if (P.folk) unFolk(P); for (const h of this.rest || []) try { const m = { ...h, scene: (await this.assets.loadGLTF(modelUrl(this.manifest, h.file), priority)).scene }; this.models.push(m); W0.M.set(m.id, m); m.jaw = giveJaw(m.scene); } catch { /* without it */ } await W0.load(); } }
        const W = this.wardrobe, z = this.kerala ? '' : '0';
        // (a file that didn't come: the women in sarees turn into women in churidars; without the main two, the simple figures)
        if (this.kerala && !W.rig('woman')) { this.place.rigs = { woman: 'girl' }; for (const P of this.census.about.values()) if (P.rig === 'woman') Object.assign(P, person(P.seed, { ...this.place, sex: 'f', age: P.age })); }
        this.ready = !!(W.rig('man' + z) && W.rig('girl' + z));
        return this;
      });
    return this._job;
  }
  // AnimationClips for one model: the baked hips track is re-based on this model's own hip height, in character
  // space (y up), then taken into the hips' parent space (a Mixamo armature is often rotated and scaled)
  clipsFor(model, hips) {
    if (!this.anims) return null;
    model.clips ||= {};
    hips.parent.updateWorldMatrix(true, false);
    const toLocal = new THREE.Matrix4().copy(hips.parent.matrixWorld).invert();
    const rest = new THREE.Vector3().setFromMatrixPosition(hips.matrixWorld);
    // (the people put together from parts share one set a skeleton, whatever their height)
    const key = /^rig_/.test(model.id) ? 'rig' : [...rest.toArray(), ...toLocal.elements].map((v) => v.toFixed(3)).join(',');
    if (model.clips[key]) return model.clips[key];
    const fix = this._carry(hips), A = this.anims, ref = A.hipsRest, k = rest.y / ref[1], P = new THREE.Vector3();
    const out = {};
    for (const [name, c] of Object.entries(A.clips)) {
      const easy = EASY[name] || 0, turns = {};
      for (const [b, q] of Object.entries(c.bones)) turns[b] = easy && FINGER.test(b) ? openHand(b, q, easy, fix) : fix?.[b] ? carry(q, fix[b]) : q;
      const up = AT_EASE[name] ? atEase(hips, turns, c.times.length, AT_EASE[name]) : 0;
      const tracks = Object.entries(turns).map(([b, q]) => new THREE.QuaternionKeyframeTrack(`${b}.quaternion`, c.times, q));
      const hp = new Float32Array(c.hips.length);
      for (let i = 0; i < c.hips.length; i += 3) {
        P.set(rest.x + (c.hips[i] - ref[0]) * k, rest.y + (c.hips[i + 1] - ref[1]) * k + up, rest.z + (c.hips[i + 2] - ref[2]) * k).applyMatrix4(toLocal);
        hp[i] = P.x; hp[i + 1] = P.y; hp[i + 2] = P.z;
      }
      tracks.push(new THREE.VectorKeyframeTrack('Hips.position', c.times, hp));
      const clip = new THREE.AnimationClip(name, c.duration, tracks);
      clip.userData = { loop: c.loop, speed: c.speed, up: up / rest.y };
      out[name] = clip;
    }
    return (model.clips[key] = out);
  }
  // For a skeleton built unlike the one the movements were made on - its shoulders and arms set at other angles - what each
  // bone's turn has to be multiplied by, before and after, so that its limbs point where that one's do and the rest turns
  // as much as that one's does. (Put on as they were, the realistic people stood with their shoulders up, their arms held
  // out from their sides and the women's heads hanging.) Null for one like it
  _carry(hips) {
    const A = this.anims, R = A?.rest; if (!R || hips.userData.same) return null; const B = {}, W = {}, P = {}; hips.updateWorldMatrix(true, true);
    hips.traverse((o) => { if (o.isBone) { const n = o.name.replace(/^mixamorig\d*[:_]?/i, '').replace(/_\d+$/, ''); B[n] ||= o; } });
    // (told by where the arm sits on the shoulder bone: at its very end on that one. By the elbow, which is nearly so on the women's
    // too, they were taken for the same, and every woman stood with her shoulders pulled back and her head hanging forward)
    const f = B.LeftArm?.position; if (!f || Math.abs(f.y) / (f.length() || 1) > 0.9985) return null;
    for (const [n, o] of Object.entries(B)) { W[n] = o.getWorldQuaternion(new THREE.Quaternion()); P[n] = wpos(o, new THREE.Vector3()); }
    // (where that skeleton's shoulders are as it stands at ease: that is this one's own shoulders let down a little)
    const at = (n) => { const o = []; for (const b of ['Hips', 'Spine', 'Spine1', 'Spine2', ...(n ? [n] : [])]) o.push(new THREE.Quaternion().fromArray(A.clips.idle.bones[b], 0)); return o.reduce((a, q) => a.multiply(q), new THREE.Quaternion()); };
    const child = { Shoulder: 'Arm', Arm: 'ForeArm', ForeArm: 'Hand', Hand: 'HandMiddle1', UpLeg: 'Leg', Leg: 'Foot' }, C = {}, d = new THREE.Vector3(), to = new THREE.Vector3(), ax = new THREE.Vector3(0, 0, 1), own = hips.parent.getWorldQuaternion(new THREE.Quaternion());
    for (const [n, v] of Object.entries(R)) {
      if (!W[n]) continue; const side = /^Left/.test(n) ? 'Left' : /^Right/.test(n) ? 'Right' : '', part = n.slice(side.length), turn = new THREE.Quaternion(), ref = new THREE.Quaternion().fromArray(v);
      if (part === 'Shoulder') { ref.copy(at(n)); turn.setFromAxisAngle(ax, side === 'Left' ? -0.1 : 0.1); }
      else if (child[part] && v.length > 6 && W[side + child[part]]) turn.setFromUnitVectors(d.subVectors(P[side + child[part]], P[n]).normalize(), to.set(v[4], v[5], v[6]));
      C[n] = ref.clone().invert().multiply(turn).multiply(W[n]);
    }
    const out = {}, par = (n) => { for (let q = B[n].parent; q; q = q.parent) { const k = q.name.replace(/^mixamorig\d*[:_]?/i, '').replace(/_\d+$/, ''); if (C[k] && B[k] === q) return k; } return null; };
    for (const n of Object.keys(C)) { const k = n === 'Hips' ? null : par(n); out[n] = { pre: k ? C[k].clone().invert() : own.clone().invert(), post: C[n] }; }
    out.rest = {}; for (const n of Object.keys(B)) out.rest[n] = B[n].quaternion.toArray(); return out;
  }
  // someone new, unlike anyone about (sex: 'm' | 'f'; outfit { top, bottom }: a uniform in those colours): who they are,
  // told to the census till census.gone(who)
  someone(opts = {}) { return this.census.someone({ ...this.place, ...opts }); }
  // a new character: `which` = a model's id (the player, the story's cast), someone (above), or a number: anybody at all
  // (same: always the same person for that number, as another player online is)
  create(which = 0, opts = {}) {
    if (!this.ready) return null; if (FOLKS.on && AS_FOLK[which]) which = AS_FOLK[which];
    if (typeof which === 'string') return new Human(this.models.find((x) => x.id === which) || this.models[0], { ...opts, lib: this });
    if (which?.look) { const cast = this._cast?.get(which); this._cast?.delete(which); const { sex: a, age: b, outfit: c, same: d, skin: e, hair: f, ...how } = opts; void a; void b; void c; void d; void e; void f; const h = new Human(null, { ...how, person: this.census.add(cast || castPerson(which, this.place)), lib: this }); h.own = true; return h; }
    const { sex, age, outfit, same, ...how } = opts, like = { sex, age, outfit: outfit || null };
    const who = typeof which === 'object' ? which : same ? this.census.add(person(which, { ...this.place, ...like })) : this.someone(like);
    const h = new Human(null, { ...how, person: who, lib: this });
    h.own = typeof which !== 'object';   // (leaves the census with its character; someone made elsewhere, when they do)
    return h;
  }
  // Nobody's face and clothes are painted inside a picture if it can be helped (a tenth of a second and more, and mostly in the very moment of a crash): whoever will be needed is asked for a little ahead, and the
  // painting is done on the side. asked: is this one ready? ahead: somebody for this (key), or null while they're being painted. soon: the same for one of the story's own
  asked(who) { if (!who || who.made) return true; if (!who.making) this.wardrobe.ready(who); return !!who.made; }
  ahead(key, like = {}) { if (!this.ready) return null; const A = (this._ahead ||= new Map()); let w = A.get(key); if (!w) A.set(key, (w = this.someone(like))); if (!this.asked(w)) return null; A.delete(key); return w; }
  want(key, like = {}) { if (!this.ready) return; const A = (this._ahead ||= new Map()); if (!A.has(key)) A.set(key, this.someone(like)); this.asked(A.get(key)); }   // (they'll be needed soon: painted meanwhile)
  manAhead(key, { outfit = null, ...how } = {}) { const w = this.ahead(key, { sex: 'm', outfit }), h = w && this.create(w, how); if (h) h.own = true; return h; }
  soon(which) { if (FOLKS.on && AS_FOLK[which]) which = AS_FOLK[which]; if (!which?.look || typeof which !== 'object') return true; const M = (this._cast ||= new Map()); let P = M.get(which); if (!P) M.set(which, (P = castPerson(which, this.place))); return this.asked(P); }
  // is what somebody of the story's is made from in? (asked for, if not)
  prepared(which) { const k = FOLKS.on && (AS_FOLK[which] || which)?.look?.folk; if (!k || !this.folk || this.folk.has(k)) return true; this.folk.load(k); return false; }
  // a man (drivers, riders, officers)
  createMan(n = 0, opts = {}) { return this.create(n, { ...opts, sex: 'm' }); }
}

const _ca = new THREE.Quaternion();
const carry = (q, { pre, post }) => { const o = new Float32Array(q.length); for (let i = 0; i < q.length; i += 4) _ca.fromArray(q, i).premultiply(pre).multiply(post).normalize().toArray(o, i); return o; };
// Hands at ease: the movements were all made with fists. Standing, talking, walking, sitting the fingers hang a little curled,
// each more than the one before it (how much of the fist is taken out of a clip: EASY)
const EASY = { idle: 1, jumpLoop: 0.8, talk: 1, walk: 1, sitIdle: 1, crouchIdle: 0.6, crouchWalk: 0.6, jog: 0.55, sprint: 0.3 }, FINGER = /Hand(Thumb|Index|Middle|Ring|Pinky)([123])$/;
const CURL = { Index: [0.2, 0.3, 0.18], Middle: [0.28, 0.38, 0.24], Ring: [0.36, 0.46, 0.3], Pinky: [0.42, 0.5, 0.34], Thumb: [0.06, 0.14, 0.16] };
// what a hand does round a thing: each finger's three joints, and the thumb's
const _hm0 = new THREE.Matrix4(), _hv0 = new THREE.Vector3(), _hv1 = new THREE.Vector3(), _hv2 = new THREE.Vector3(), _hq0 = new THREE.Quaternion(), _hq1 = new THREE.Quaternion(), _hq2 = new THREE.Quaternion();
// (rim: round a steering wheel or a handlebar, 3 cm thick: a fist's fingers went through it, and their tips stood out of it like beads)
const _pf0 = new THREE.Vector3(), _pf1 = new THREE.Vector3(), _pf2 = new THREE.Vector3(), _pm = new THREE.Matrix4(), _pq1 = new THREE.Quaternion();
const GRIPS = { rim: [[0.67, 1.22, 0.61], [0.12, 0.22, 0.2]], fist: [[1.15, 1.45, 0.9], [0.3, 0.5, 0.6]], glass: [[0.62, 0.85, 0.5], [0.25, 0.35, 0.3]], phone: [[0.38, 0.7, 0.5], [0.1, 0.25, 0.3]], gun: [[1.1, 1.45, 0.8], [0.25, 0.3, 0.35], [0.5, 0.75, 0.45]] };   // (four fingers, the thumb; the forefinger if it does something else: along a trigger guard)
function openHand(b, q, k, fix) {
  const [, f, i] = FINGER.exec(b), rest = fix?.rest?.[b], open = rest ? new THREE.Quaternion().fromArray(rest) : new THREE.Quaternion(), bent = new THREE.Quaternion(), a = CURL[f][i - 1];
  if (f === 'Thumb' && !rest) open.fromArray(q, 0).slerp(new THREE.Quaternion(), 0.45); else if (f !== 'Thumb') open.multiply(bent.setFromAxisAngle(_lx, a));
  const src = fix?.[b] ? carry(q, fix[b]) : q, o = new Float32Array(q.length); for (let j = 0; j < q.length; j += 4) _ca.fromArray(src, j).slerp(open, k).toArray(o, j); return o;
}

// People at ease. The recorded standing is a fighter's: elbows 21 degrees out and well behind the back, one foot 38 cm in front
// of the other, chest turned, chin down. Here the arms hang by the sides with a soft elbow, the feet stand next to each other,
// chest and face to the front; the breathing and swaying stay. Degrees from hanging straight down: out to the side, forward
// ([left, right]: nobody stands perfectly even); `step`: how much of the step is left; `back`: how far the hips, the back, the neck
// and the shoulders are straightened to how the body was made (upright, ears over the shoulders)
const AT_EASE = {
  idle: { Arm: { out: [9, 10], fwd: [-3, -6] }, ForeArm: { out: [3, 3], fwd: [9, 13] }, Hand: { out: [0, 1], fwd: [13, 17] }, back: 0.85, step: 0.2, toes: 11 },
  talk: { Arm: { out: [13, 14] }, ForeArm: {}, Hand: {}, back: 0.75, step: 0.2, toes: 11 },
  walk: { Arm: { out: [9, 9] }, ForeArm: { out: [3, 3] }, back: 0.6, chin: -0.09 },
  jumpLoop: { Arm: { out: [22, 24], fwd: [6, 2] }, ForeArm: { out: [12, 12], fwd: [38, 34] }, Hand: { out: [8, 8], fwd: [44, 40] }, back: 0.8, chin: -0.06 }, jog: { chin: -0.1, run: { arm: [11, 0.22], fore: [-7, 0.45] } }, sprint: { chin: -0.12, run: { arm: [13, 0.25], fore: [-5, 0.45] } },
};
// (each bone gets one turn in the world for the whole clip, or its parent's; returns how much higher the hips must be for the feet
// to stay on the ground)
function atEase(hips, turns, n, E) {
  const L = [], at = {}, base = hips.parent.getWorldQuaternion(new THREE.Quaternion()), size = hips.parent.getWorldScale(new THREE.Vector3()).x, clean = (o) => o.name.replace(/^mixamorig\d*[:_]?/i, '').replace(/_\d+$/, '');
  (function walk(o, up) { if (!o.isBone) return; const b = { n: clean(o), up, o, q: new THREE.Quaternion(), p: new THREE.Vector3() }; if (at[b.n]) return; L.push(at[b.n] = b); for (const c of o.children) walk(c, b); })(hips, null);
  // the skeleton in the world at one frame, with (or without) the turns
  const pose = (i, T) => { for (const b of L) { const Q = turns[b.n]; if (Q) b.q.fromArray(Q, i * 4); else b.q.copy(b.o.quaternion); b.q.premultiply(b.up ? b.up.raw : base); (b.raw ||= new THREE.Quaternion()).copy(b.q); if (T) b.q.premultiply(T[b.n]);
    if (b.up) b.p.copy(b.o.position).multiplyScalar(size).applyQuaternion(b.up.q).add(b.up.p); else b.p.set(0, 0, 0); } };
  const NEXT = { Arm: 'ForeArm', ForeArm: 'Hand', Hand: 'HandMiddle1', UpLeg: 'Leg', Leg: 'Foot', Foot: 'ToeBase' }, mean = {}, off = {}, front = new THREE.Vector3(), rest = {}, BACK = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'LeftShoulder', 'RightShoulder'];
  for (const b of L) { b.q.copy(b.o.quaternion).premultiply(b.up ? b.up.q : base); rest[b.n] = b.q.clone().invert(); }   // (as it was made: facing the front)
  const low = (T) => { let y = 0; for (let i = 0; i < n; i += 5) { pose(i, T); y += Math.min(at.LeftFoot.p.y, at.RightFoot.p.y) / Math.ceil(n / 5); } return y; };
  for (let i = 0; i < n; i++) { pose(i, null);
    for (const S of ['Left', 'Right']) for (const k in NEXT) { const a = at[S + k], b = at[S + NEXT[k]]; if (a && b) (mean[S + k] ||= new THREE.Vector3()).add(front.subVectors(b.p, a.p).normalize()); }
    if (at.Head) (mean.Head ||= new THREE.Vector3()).add(front.set(0, 0, 1).applyQuaternion(_ca.copy(at.Head.q).multiply(rest.Head)));
    // (how each is turned from how it was made, on the whole)
    for (const k of BACK) if (at[k]) { _ca.copy(at[k].q).multiply(rest[k]); const m = (off[k] ||= new THREE.Quaternion(0, 0, 0, 0)), g = m.dot(_ca) < 0 ? -1 : 1; m.set(m.x + _ca.x * g, m.y + _ca.y * g, m.z + _ca.z * g, m.w + _ca.w * g); } }
  const T = {}, D = Math.PI / 180, Y = new THREE.Vector3(0, 1, 0), dir = (sg, out, fwd) => new THREE.Vector3(sg * Math.tan(out), -1, Math.tan(fwd)).normalize(), turn = (a) => new THREE.Quaternion().setFromAxisAngle(Y, a);
  if (E.back) for (const k of BACK) if (off[k]) {
    const sh = /Shoulder/.test(k), q = off[k].normalize().invert(); if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
    T[k] = new THREE.Quaternion().slerp(q, sh ? Math.min(1, E.back + 0.2) : E.back); if (sh) T[k].premultiply(new THREE.Quaternion().setFromAxisAngle(front.set(0, 0, 1), k === 'LeftShoulder' ? -0.09 : 0.09));
  }
  if (mean.Head && (E.step !== undefined || E.chin)) T.Head = new THREE.Quaternion().setFromUnitVectors(mean.Head.normalize(), front.set(0, E.chin ?? -0.04, 1).normalize());
  const fw = (v) => Math.atan2(v.z, -v.y), mid = {}; for (const k of ['UpLeg', 'Leg']) mid[k] = (fw(mean['Left' + k]) + fw(mean['Right' + k])) / 2;
  for (const [j, S, sg] of [[0, 'Left', 1], [1, 'Right', -1]]) {
    for (const k of ['Arm', 'ForeArm', 'Hand']) { const e = E[k], m = mean[S + k]; if (!e || !m) continue; m.normalize();
      T[S + k] = new THREE.Quaternion().setFromUnitVectors(m, e.out ? dir(sg, e.out[j] * D, e.fwd ? e.fwd[j] * D : fw(m)) : m); }
    if (E.step === undefined && E.back) for (const k of ['UpLeg', 'Leg', 'Foot']) T[S + k] = new THREE.Quaternion();   // (the legs go on as they were)
    if (E.step === undefined || !mean[S + 'Foot']) continue;
    const f = mean[S + 'Foot'], yaw = sg * E.toes * D - Math.atan2(f.x, f.z); T[S + 'Foot'] = turn(yaw);
    for (const [k, w] of [['UpLeg', 0.6], ['Leg', 0.9]]) { const m = mean[S + k].normalize(), a = mid[k] + (fw(m) - mid[k]) * E.step, want = dir(1, Math.atan2(m.x, -m.y), a), q = turn(yaw * w); T[S + k] = new THREE.Quaternion().setFromUnitVectors(m.applyQuaternion(q), want).multiply(q); }
  }
  for (const b of L) T[b.n] ||= b.up ? T[b.up.n] : new THREE.Quaternion();
  const was = E.step === undefined ? 0 : low(null), now = E.step === undefined ? 0 : low(T), out = {};
  for (const k in turns) if (at[k]) out[k] = new Float32Array(n * 4);
  // (running, the elbows stood out from the body like wings, up to 46 degrees, and swung in and out: like a frog. They go fore and aft by the ribs now, the hands a little in towards the middle;
  // run: [how far out on the whole, in degrees, how much of the swinging in and out is left], picture by picture, as a turn of its own on top of the clip's)
  const lat = (S, k, sg) => { let m = 0; for (let i = 0; i < n; i++) { pose(i, null); m += Math.asin(Math.max(-1, Math.min(1, sg * _hv0.subVectors(at[S + NEXT[k]].p, at[S + k].p).normalize().x))) / n; } return m; }, LAT = E.run ? { Left: [lat('Left', 'Arm', 1), lat('Left', 'ForeArm', 1)], Right: [lat('Right', 'Arm', -1), lat('Right', 'ForeArm', -1)] } : null;
  const close = () => { for (const [S, sg] of [['Left', 1], ['Right', -1]]) for (const [j, k] of ['Arm', 'ForeArm'].entries()) {
    const a = at[S + k], b = at[S + NEXT[k]], R = j ? E.run.fore : E.run.arm; if (!a || !b) continue; const d = _hv0.subVectors(b.p, a.p).normalize(), now = Math.asin(Math.max(-1, Math.min(1, sg * d.x))), want = R[0] * D + (now - LAT[S][j]) * R[1], h = Math.hypot(d.y, d.z) || 1, c = Math.cos(want) / h;
    const q = new THREE.Quaternion().setFromUnitVectors(d, _hv1.set(sg * Math.sin(want), d.y * c, d.z * c).normalize()); (function on(o) { o.q.premultiply(q); if (o !== a) o.p.sub(a.p).applyQuaternion(q).add(a.p); for (const e of L) if (e.up === o) on(e); })(a); } };
  for (let i = 0; i < n; i++) { pose(i, T); if (LAT) close(); for (const k in out) { const b = at[k]; _ca.copy(b.up ? b.up.q : base).invert().multiply(b.q).normalize().toArray(out[k], i * 4); } }
  Object.assign(turns, out); return was - now;
}

// The importer closed some one-shot clips with their own first frame: sitting down ended standing up again, getting
// up ended sat down, a landing ended in the air. A held clip showed it (the driver popped up out of the seat at the
// end of getting in). Such a last frame (the body jumping from the frame before) is dropped
function trimClips(A) {
  const ang = (q, i, j) => { let d = 0; for (let k = 0; k < 4; k++) d += q[i * 4 + k] * q[j * 4 + k]; return 2 * Math.acos(Math.min(1, Math.abs(d))); };
  for (const c of Object.values(A.clips)) {
    const n = c.times.length;
    if (c.loop || n < 4) continue;
    let jump = Math.abs(c.hips[(n - 1) * 3 + 1] - c.hips[(n - 2) * 3 + 1]) > 0.12;
    for (const [b, q] of Object.entries(c.bones)) if (!/Thumb|Index|Middle|Ring|Pinky/.test(b) && ang(q, n - 2, n - 1) > 0.8) jump = true;
    if (!jump) continue;
    c.times = c.times.slice(0, n - 1); c.hips = c.hips.slice(0, (n - 1) * 3);
    for (const b of Object.keys(c.bones)) c.bones[b] = c.bones[b].slice(0, (n - 1) * 4);
    c.duration = c.times[n - 2];
  }
}

const seg = (x, a, b) => clamp((x - a) / (b - a), 0, 1);
function setW(a, w, rate) { if (!a) return; a.setEffectiveWeight(w); if (rate) a.setEffectiveTimeScale(rate); }

const _pax = new THREE.Vector3(), _pw = new THREE.Vector3(), _pk = new THREE.Vector3(), _pf = new THREE.Vector3(), _pq = new THREE.Quaternion(), _pr = new THREE.Quaternion();
const FINE = /^(Lashes|Eye2?|Glasses)$|Eyelash|Eyeball|Wolf3D_Eyes?|Teeth/i;
export class Human {
  static eye = { x: 0, y: 0, z: 0, zoom: 1, near: false, me: null };   // (the camera's place, and how much its lens brings near: Game)
  // (person: someone put together from parts, see People.js; else a whole model as it is)
  constructor(model, { shadow = true, height, lib, idle = 'idle', outfit = null, person = null, skin = null, hair } = {}) {
    const fr = person && lib.wardrobe.frame(person);
    if (fr) { model = fr.rig.model; height ??= person.height; this.person = person; }
    this.id = model.id; this.shadow = shadow; this.lib = lib;
    if (/^kl_/.test(model.id)) outfit = null;   // (the Kerala models wear their own mundu, saree or churidar)
    this.group = new THREE.Group();
    this.group.name = 'human_' + model.id;
    this.root = fr ? fr.root : AssetManager.clone(model.scene);
    if (fr) { this.wardrobe = lib.wardrobe; this.skeleton = fr.skeleton; this.worn = this.wardrobe.dress(person, fr.skeleton, shadow); this.root.add(...this.worn.meshes); this.sway = new Sway(this, fr.rig, fr.skeleton); this.sway.wear(person, this.worn.meshes); }
    this.group.add(this.root);
    this.B = {};
    // a rig with no head-top bone gets one, a neck-length and a bit above the head (posing and sizing aim at it)
    let head = null, hasTop = false;
    this.root.traverse((o) => { if (!o.isBone) return; const n = o.name.replace(/^mixamorig\d*[:_]?/i, '').replace(/_\d+$/, ''); if (n === 'Head') head ||= o; if (n === 'HeadTop_End') hasTop = true; });
    if (head && !hasTop) { const b = new THREE.Bone(); b.name = 'HeadTop_End'; b.position.copy(head.position).multiplyScalar(1.8); head.add(b); }
    // (a model can carry more than one armature: the bones that skin its biggest mesh come first)
    let skinned = null; this.root.traverse((o) => { if (o.isSkinnedMesh && (!skinned || o.geometry.attributes.position.count > skinned.geometry.attributes.position.count)) skinned = o; });
    for (const o of skinned?.skeleton?.bones || []) { if (o.sway) continue; const n = o.name.replace(/^mixamorig\d*[:_]?/i, '').replace(/_\d+$/, ''); this.B[n] ||= o; }
    this.root.traverse((o) => {
      // (Ready Player Me and Mixamo rigs share bone names; Mixamo exports prefix them, e.g. mixamorig:Hips)
      if (o.isBone) { const n = o.name.replace(/^mixamorig\d*[:_]?/i, '').replace(/_\d+$/, ''); this.B[n] ||= o; o.userData.rest = o.quaternion.clone(); o.userData.at = o.position.clone(); }
      if (o.isMesh) { o.castShadow = shadow; o.frustumCulled = false; }
      // dressed: a plain cotton shirt and trousers or mundu over the avatar's own outfit (its print and logos go)
      if (o.isMesh && outfit && o.material?.name) {
        const top = /Outfit_Top/i.test(o.material.name), bot = /Outfit_Bottom/i.test(o.material.name);
        if (top || bot) { const m = o.material.clone(); m.map = null; m.color.setHex(top ? outfit.top : outfit.bottom); m.roughness = 0.9; m.metalness = 0; m.userData.own = true; o.material = m; }
        // (a shirt a little looser: the neck and chest beneath came through it)
        if (top) { const D = this.B.Jaw?.userData.lids, k = 0.011 * (D ? D.l.r / 0.0195 : 1), g = o.geometry.clone(), P = g.attributes.position, N = g.attributes.normal; if (N) { const Q = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { Q[i * 3] = P.getX(i) + N.getX(i) * k; Q[i * 3 + 1] = P.getY(i) + N.getY(i) * k; Q[i * 3 + 2] = P.getZ(i) + N.getZ(i) * k; } g.setAttribute('position', new THREE.BufferAttribute(Q, 3)); o.geometry = g; } }
        // (and black hair: no dyed blue or orange)
        if (/Hair|Beard/i.test(o.material.name) && !/^kl_/.test(model.id)) { const m = o.material.clone(); m.color.setHex(0x2a2622); m.userData.own = true; o.material = m; }
      }
    });
    if (skin && !fr) this._tone(skin, hair);
    // (a head-top bone that isn't on this head: another armature's. One above the head instead)
    { const H = this.B.Head; let t = this.B.HeadTop_End, ok = false; for (let q = t; q && !ok; q = q.parent) ok = q === H;
      if (H && !ok) { const nb = new THREE.Bone(); nb.name = 'HeadTop_End'; nb.position.copy(H.position).multiplyScalar(1.8); H.add(nb); this.B.HeadTop_End = nb; } }
    // normalise the height (the models are 1.74-1.87 m tall): men ~1.78 m, women ~1.66 m
    this.group.updateMatrixWorld(true);
    // (measured in the world: a rotated armature's head-top bone can sit anywhere; never below the head plus a bit)
    const hy = this.B.Head ? wpos(this.B.Head, new THREE.Vector3()).y : 0, ny = this.B.Neck ? wpos(this.B.Neck, new THREE.Vector3()).y : hy - 0.1;
    const top = Math.max(wpos(this.B.HeadTop_End, new THREE.Vector3()).y, hy + Math.max(0.08, (hy - ny) * 1.5));
    const want = height ?? (model.sex === 'f' ? 1.66 : 1.78);
    const ank0 = Math.min(wpos(this.B.LeftFoot, new THREE.Vector3()).y, wpos(this.B.RightFoot, new THREE.Vector3()).y);
    this.root.scale.multiplyScalar(want / Math.max(0.5, top - ank0 + 0.09));   // (from the soles: some models' origin is at the waist)
    this.group.updateMatrixWorld(true);
    // stand on the ground: models whose origin isn't at the soles (some sank to the knees, some floated) are moved
    // so the ankles sit at a normal ~9 cm
    const ank = Math.min(wpos(this.B.LeftFoot, new THREE.Vector3()).y, wpos(this.B.RightFoot, new THREE.Vector3()).y);
    if (Math.abs(ank - 0.09) > 0.035) { this.root.position.y += 0.09 - ank; this.group.updateMatrixWorld(true); }
    // and centred over the origin (one model was authored 2.3 m off it, so it walked and fell beside where it was)
    const hc = wpos(this.B.Hips, new THREE.Vector3());
    if (Math.hypot(hc.x, hc.z) > 0.15) { this.root.position.x -= hc.x; this.root.position.z -= hc.z; this.group.updateMatrixWorld(true); }
    this._bounds();
    // rest measurements in character space
    const B = this.B, L = (a, b) => wpos(a, _p).distanceTo(wpos(b, _c));
    this.hipH = wpos(B.Hips, new THREE.Vector3()).y;
    // (standing in the clips the knees are soft: the hips a little below the rest pose's straight legs)
    const A = lib?.anims;
    this.standH = A?.clips?.idle && A.hipsRest ? this.hipH * A.clips.idle.hips[1] / A.hipsRest[1] : this.hipH * 0.96;
    this.thigh = L(B.LeftUpLeg, B.LeftLeg); this.shin = L(B.LeftLeg, B.LeftFoot);
    this.upper = L(B.LeftArm, B.LeftForeArm); this.fore = L(B.LeftForeArm, B.LeftHand);
    this.ankleH = wpos(B.LeftFoot, new THREE.Vector3()).y;
    this.hipW = Math.abs(wpos(B.LeftUpLeg, new THREE.Vector3()).x);
    this.phase = Math.random() * 6.28;
    this.speedS = 0;
    this.lean = 0;
    this.t = Math.random() * 10;
    // motion-captured clips (bones get clean names so the tracks bind)
    for (const [n, b] of Object.entries(B)) b.name = n;
    const clips = lib?.clipsFor(model, B.Hips);
    if (clips) {
      this.standH += (clips.idle?.userData.up || 0) * this.hipH;
      this.mixer = new THREE.AnimationMixer(this.root);
      this.acts = {};
      for (const [n, c] of Object.entries(clips)) {
        const a = this.mixer.clipAction(c);
        a.setLoop(c.userData.loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
        a.clampWhenFinished = true;
        a.userData = c.userData;
        this.acts[n] = a;
      }
      this.idleName = this.acts[idle] ? idle : 'idle';
      for (const n of [this.idleName, 'walk', 'jog', 'sprint']) { const a = this.acts[n]; a.play(); a.setEffectiveWeight(n === this.idleName ? 1 : 0); a.time = Math.random() * a.getClip().duration; }
      this.shot = null; this.fades = [];   // the actions coming in and going out: [{ a, w, to, v }]
    }
  }

  // somebody else in the same place: the clothes, face and height changed, the skeleton and its clips kept (making those
  // anew is most of what a character costs)
  wear(who) {
    if (this.wardrobe) this.wardrobe.settle(who); if (!this.wardrobe || this.person.rig !== who.rig) return false;
    const k = who.height / this.person.height;
    this.strip();
    this.root.scale.multiplyScalar(k); this.root.position.multiplyScalar(k);
    for (const m of ['hipH', 'standH', 'thigh', 'shin', 'upper', 'fore', 'ankleH', 'hipW']) this[m] *= k;
    this.person = who; this.worn = this.wardrobe.dress(who, this.skeleton, this.shadow); this.root.add(...this.worn.meshes); this.sway?.wear(who, this.worn.meshes); this._bounds();
    this.speedS = 0; this.lean = 0;
    this.eyes = this.gest = null; this.lookA = this.lookP = 0; if (this.prop) this.prop.visible = false; this._small();
    return true;
  }
  // where they are, for the renderer: a ball round them (nobody was left out of a picture, those behind one's back neither: twelve draws and seventy bones each, and again for the shadows)
  _bounds() {
    this.group.updateMatrixWorld(true); const at = new THREE.Vector3(), m = new THREE.Matrix4(); this._parts = [];
    this.root.traverse((o) => { if (!o.isSkinnedMesh) return; m.copy(o.matrixWorld).invert().multiply(this.group.matrixWorld); const e = m.elements; o.boundingSphere = new THREE.Sphere(at.set(0, 0.9, 0).applyMatrix4(m).clone(), 2.3 * Math.hypot(e[0], e[1], e[2])); o.frustumCulled = true; this._parts.push(o); o._fine = FINE.test(o.name) || FINE.test(o.material?.name || ''); }); this._far = -1;
  }
  // somebody right before the camera isn't drawn for as long as they are there: their hair or a raised hand filled the picture
  _clear() {
    const E = Human.eye, e = this.group.matrixWorld.elements; let off = false; if (E.near && this !== E.me && Math.abs(e[12] - E.x) < 1.6 && Math.abs(e[14] - E.z) < 1.6) { const at = (b, r) => { if (!b) return false; const m = b.matrixWorld.elements; return Math.hypot(m[12] - E.x, m[13] - E.y, m[14] - E.z) < r; }, B = this.B, r = this._away ? 0.12 : 0; off = at(B.Head, 0.72 + r) || at(B.Spine2 || B.Spine1, 0.6 + r) || at(B.Hips, 0.45 + r) || at(B.LeftHand, 0.46 + r) || at(B.RightHand, 0.46 + r) || (!!E.me && !!B.Head && this._before(E, B.Head, E.me.B?.Head, 0.3 + r)); }
    if (off !== !!this._away) { this._away = off; this.root.visible = !off; }
  }
  // (right before the camera, and between it and you: after a cut it was Leena's hair one saw, not oneself)
  _before(E, head, my, r) { if (!my) return false; const h = head.matrixWorld.elements, m = my.matrixWorld.elements, ax = m[12] - E.x, ay = m[13] - E.y, az = m[14] - E.z, L = ax * ax + ay * ay + az * az || 1, bx = h[12] - E.x, by = h[13] - E.y, bz = h[14] - E.z, t = (bx * ax + by * ay + bz * az) / L; return t > 0 && t < 0.9 && Math.hypot(bx - ax * t, by - ay * t, bz - az * t) < r; }
  /** Seen from its own eyes: without its head (drawn in, with the hair and whatever's worn on it) */
  firstPerson(on) { if (!!on === !!this._fp) return; this._fp = !!on; const H = this.B.Head, N = this.B.Neck; if (!H) return; if (on) { this._fpK = H.scale.x; H.scale.setScalar(1e-3); N?.scale.setScalar(1e-2); } else { H.scale.setScalar(this._fpK || 1); N?.scale.setScalar(1); } }
  // eyes, lashes and teeth are a pixel at ten metres: not drawn there; never in the shadows
  _detail() {
    const e = this.group.matrixWorld.elements, E = Human.eye, d = Math.hypot(e[12] - E.x, e[13] - E.y, e[14] - E.z), k = d < 9 * E.zoom ? 0 : d < 34 ? 1 : 2; if (k === this._far) return; this._far = k;
    for (const o of this._parts || []) { if (o._fine) { o.visible = k === 0 && !o._off; o.castShadow = false; } else o.castShadow = !!this.shadow && k < 2; }
  }
  // a child's head is a quarter bigger for its body than a grown-up's, less as they grow; and the bag they carry to school
  _small() {
    const w = this.person, H = this.B.Head, S = this.B.Spine2; if (!H || !w) return; const k = w.child ? 1.3 - Math.min(16, w.child) * 0.014 : 1; if (this._headK !== k) { H.scale.setScalar(k); this._headK = k; }
    if (this.bag) { this.bag.removeFromParent(); this.bag = null; } if (!w.bag || !S) return;
    const m = new THREE.Mesh(BAG(), new THREE.MeshStandardMaterial({ color: w.bag, roughness: 0.85 })); this.root.updateWorldMatrix(true, true); const s = 1 / S.getWorldScale(_p).x, q = w.height / 1.2; m.scale.setScalar(s * q); m.castShadow = this.shadow; const up = this.root.getWorldQuaternion(new THREE.Quaternion()), at = S.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(up); m.quaternion.copy(at); m.position.set(0, -0.02, -0.135).multiplyScalar(s * q).applyQuaternion(at); S.add(m); this.bag = m;
  }
  // (what they wore, and its pictures on the graphics card, let go)
  strip() { if (this.worn) { this.wardrobe.undress(this.worn); this.worn = null; } }

  _reset() { for (const b of Object.values(this.B)) b.quaternion.copy(b.userData.rest); }
  /** Something of the body is no number: as made, and dressed anew. Returns whether anything was. */
  mend() {
    const F = Number.isFinite, g = this.group, q = (o) => F(o.position.x + o.position.y + o.position.z + o.quaternion.x + o.quaternion.w); let bad = !q(g) || !q(this.root); if (!bad) for (const b of Object.values(this.B)) if (!q(b)) { bad = true; break; }
    if (!bad) return false; if (!q(g)) { g.position.set(0, 0, 0); g.quaternion.identity(); } if (!q(this.root)) { this.root.position.set(0, 0, 0); this.root.quaternion.identity(); }
    for (const b of Object.values(this.B)) { if (!F(b.position.x + b.position.y + b.position.z)) b.position.copy(b.userData.at); } this._reset(); this.clearAction?.(0); for (const k of ['speedS', 'lean']) if (!F(this[k])) this[k] = 0; if (this.sway && this.worn) this.sway.wear(this.person, this.worn.meshes); return true;
  }

  // rotate `bone` so the joint `tip` moves onto the world point `target` (children follow)
  _aim(bone, tip, target) {
    bone.updateWorldMatrix(true, false);
    wpos(bone, _p); wpos(tip, _c);
    _d.subVectors(_c, _p).normalize(); _k.subVectors(target, _p).normalize();
    _qd.setFromUnitVectors(_d, _k);
    bone.getWorldQuaternion(_q).premultiply(_qd);
    bone.parent.getWorldQuaternion(_qp).invert();
    bone.quaternion.copy(_qp.multiply(_q));
    bone.updateWorldMatrix(false, true);
  }
  // character-space point -> world
  _w(x, y, z, out) { return this.group.localToWorld(out.set(x, y, z)); }

  // one-shot action (sitEnter, sitExit, interact, jumpStart, jumpLand, hit, roll...); returns its length
  // in seconds. hold: keep the last frame until another action or clearAction(). rate: playback speed.
  // (The fades are kept here, not left to three: it fades each clip by itself, and whatever the clips on a body don't add
  // up to is made up with the model's own bind pose, arms held out. Walking and standing gave way sooner than the action
  // came in, and somebody saying a second line started 'talk' again from nothing: at every start and end, the arms flew
  // out to the sides. What the actions leave is the walking's or the standing's now, to the full: _animateClips)
  play(name, { fade = 0.18, hold = false, rate = 1, most = 1, from = 0 } = {}) {
    const a = this.acts?.[name];
    if (!a) return 0;
    const F = this.fades, again = this.shot === a && a.isRunning();
    for (const f of F) if (f.a !== a && f.to) { f.to = 0; f.v = 1 / Math.max(fade, 1e-3); }
    let f = F.find((q) => q.a === a); if (!f) F.push(f = { a, w: 0, to: 1, v: 0 });
    f.to = 1; f.most = most; f.v = 1 / Math.max(fade, 1e-3); if (fade <= 0) f.w = 1;
    if (!(again && hold && a.loop === THREE.LoopRepeat)) { a.reset(); a.time = from * a.getClip().duration; }   // (the same again, going round and round: it goes on)
    a.setEffectiveTimeScale(rate); a.setEffectiveWeight(f.w); a.play();
    this.shot = a; this.shotHold = hold; this.shotEnd = a.getClip().duration * (1 - from) / rate;
    this.shotT = 0;
    return this.shotEnd;
  }
  clearAction(fade = 0.25) { if (this.shot) { const f = this.fades.find((q) => q.a === this.shot); if (f) { f.to = 0; f.v = 1 / Math.max(fade, 1e-3); } this.shot = null; } }
  get busy() { return !!this.shot; }

  // speed m/s (ground speed); the caller has placed the group and updated its parents' matrices
  // (The mixer writes only the bones whose clip value changed since its last update; the others keep whatever they
  // hold, and after posing that was last frame's IK. A pose that adds to the bone (the spine ducking under a car's
  // roof) then added up frame on frame while the clip held still, and the body folded double getting into a car.
  // The bones go back to the mixer's own pose before it runs)
  animate(speed, dt, airborne = false) {
    const L = (this._bl ||= Object.values(this.B)), Q = this._bq; if (this.sway) this.sway.dt += dt;
    if (this._hpOn) { this.B.Hips.position.copy(this._hp); this._hpOn = false; }   // (as the clips had it, before the feet were put on the ground)
    if (Q) for (let i = 0; i < L.length; i++) L[i].quaternion.copy(Q[i]); if (((this._dn = (this._dn | 0) + 1) & 7) === 1) this._detail(); this._clear();
    const r = this.mixer ? this._animateClips(speed, dt, airborne) : this._animateIK(speed, dt);
    const S = (this._bq ||= L.map(() => new THREE.Quaternion()));
    for (let i = 0; i < L.length; i++) S[i].copy(L[i].quaternion);
    if (this.person?.age > 58 && !this.shot) this._years(speed, dt); else if (this.cane?.visible) this.cane.visible = false;
    if (this.eyes || this.gest || this.hd || this.lookA || this.lookP) this._manner(dt);
    if (this.carry) this._carry();
    if (this.worn?.folk) this._face(dt); else { if (this.mouth || this.jawA) this._mouth(dt); this._lids(dt); }
    return r;
  }

  // Where they look: a point in the world, or nothing (null). The neck and head turn to it, as far as a neck goes
  lookAt(x, y, z) { if (x === null) { this.eyes = null; return; } const e = (this.eyes ||= [0, 0, 0]); e[0] = x; e[1] = y; e[2] = z; }
  // A movement of the hands over whatever the body is doing, for `t` seconds (Infinity: until gesture(null)):
  //   wave, namaste, handsup, shock (hands to the head), annoyed (an arm thrown out), point (at `at`: a world point),
  //   phone (reading it), call (at the ear), tea (a glass in the hand, a sip now and then)
  gesture(name, t = 1.6, at = null) {
    if (name === 'wave' || name === 'namaste' || name === 'laugh') this.joy = Math.max(this.joy || 0, 0.95);
    if (!name) { if (this.gest) { this.gest.t = Math.min(this.gest.t, this.gest.a + 0.3); this.gest.keep = false; } return; }
    if (this.gest?.name === name) { this.gest.t = Math.max(this.gest.t, this.gest.a + t); return; }
    // (a glass of tea in one hand: they wave with the other, and drink on)
    const keep = (name === 'wave' || name === 'namaste') && !!this.gest && (this.gest.name === 'tea' || !!this.gest.keep) && this.gest.t > this.gest.a + 0.4;
    if (this.prop && !keep && this.prop.userData.kind !== (name === 'call' ? 'phone' : name)) this.prop.visible = false;
    this.gest = { name: keep ? 'wave' : name, t, a: 0, at, sip: 2 + Math.random() * 6, keep };
  }
  // what the years do: the back bends, the head comes forward, some lean on a stick (in the left hand, put down in step)
  _years(speed, dt) {
    const w = this.person, B = this.B, E = this.group.matrixWorld.elements, u = clamp((w.age - 58) / 27, 0, 1);
    const own = (((w.seed ?? 0) * 0.7548776662) % 1 + 1) % 1, bend = u * (0.1 + own * 0.24) * (speed > 2.2 ? 0.5 : 1);
    const back = B.Spine1 || B.Spine; _d.set(E[0], 0, E[2]).normalize();
    for (const [o, a] of [[back, bend], [B.Neck, -bend * 0.72]]) {
      if (!o) continue;
      o.getWorldQuaternion(_q).premultiply(_qd.setFromAxisAngle(_d, a)); o.parent.getWorldQuaternion(_qp).invert(); o.quaternion.copy(_qp.multiply(_q)); o.updateWorldMatrix(false, true);
    }
    const stick = w.age > 69 && own < 0.22 + u * 0.4 && !w.uniform;
    if (!stick || speed > 1.9) { if (this.cane) this.cane.visible = false; return; }
    if (!this.cane) { this.cane = PROPS.stick(); this.group.add(this.cane); }
    this.cane.layers.mask = this.group.children[0].layers.mask; this.cane.visible = true;
    const S = (w.height || 1.65) / 1.75, G = this.gest?.name, two = G === 'namaste' || G === 'handsup' || G === 'shock';
    this.caneP = (this.caneP || 0) + (speed / 1.15) * Math.PI * 2 * dt; const m = Math.min(1, speed / 0.5), c = Math.cos(this.caneP), z = 0.2 + m * 0.11 * Math.sin(this.caneP), lift = m * 0.05 * Math.max(0, c);
    if (!two) { this._hand('Left', 0.27, 0.86, z - 0.02, S, 1, 0); this.grip('Left'); }
    this.cane.position.set(0.27 * S, lift, (z + m * 0.05 * c) * S); this.cane.rotation.set(-m * 0.12 * c, 0, 0); this.cane.scale.setScalar(S);
  }
  // the off-road game's people have faces that move by themselves: lids, and a mouth that opens, spreads and rounds (Folk.js). Seen from near only
  _face(dt) {
    const eye = this.lib?.eye, E = this.group.matrixWorld.elements, d = eye ? Math.hypot(E[12] - eye.x, E[14] - eye.z) : 0, L = this.lid ||= { t: 1 + Math.random() * 4, a: -1 }, to = this.mouth || 0, F = this.worn.face ||= this.worn.meshes.filter((m) => m.morphTargetInfluences?.length); if (d > 34 && !this._moved) return;
    const a = this.jawA = Math.abs(to - (this.jawA || 0)) < 0.004 ? to : (this.jawA || 0) + (to - (this.jawA || 0)) * (1 - Math.exp(-dt * (to > (this.jawA || 0) ? 34 : 22))), w = this.lipW = (this.lipW || 0) + ((a > 0.01 ? this.wide || 0 : 0) - (this.lipW || 0)) * (1 - Math.exp(-dt * 16)); let k = 0;
    if (L.a < 0) { if ((L.t -= dt * (to > 0.05 ? 1.6 : 1)) <= 0) { L.t = Math.random() < 0.14 ? 0.18 : 2 + Math.random() * 4.5; L.a = 0; } } else { L.a += dt; k = L.a < 0.06 ? L.a / 0.06 : L.a < 0.1 ? 1 : 1 - (L.a - 0.1) / 0.11; if (k <= 0) { k = 0; L.a = -1; } } if (this.shut) k = 1;
    const o = Math.min(1, a * 1.05), far = d > 34; const J = 1 - Math.exp(-dt * 6); this.joy = Math.max(0, (this.joy || 0) - dt * 0.32); this.glad = (this.glad || 0) + (Math.min(1, this.joy * 1.3) * 0.8 - (this.glad || 0)) * J; this.browA = (this.browA || 0) + ((this.brow || 0) + this.joy * 0.2 - (this.browA || 0)) * (1 - Math.exp(-dt * 11)); const pp = this.press || 0; if (d < 9) this._darts(dt); this._moved = !far; const rest = this.lidRest ??= 0.15 + Math.random() * 0.13; k = Math.max(k, rest * (1 - 0.7 * Math.max(0, Math.min(1, this.browA))) + this.glad * 0.12);   /* (at ease the lids lie on the iris: with the whole of it to be seen everybody stared) */ for (const m of F) { const D = m.morphTargetDictionary, I = m.morphTargetInfluences, set = (n, v) => { if (D[n] !== undefined) I[D[n]] = far ? 0 : v; }; set('blink', k); set('aa', o * (1 - 0.55 * Math.abs(w))); set('ee', w > 0 ? o * w * 0.8 : 0); set('oo', w < 0 ? -o * w * 0.8 : 0); set('pp', pp * 0.9); set('smile', this.glad * (1 - 0.45 * o)); set('brow', this.browA); }
  }
  // their eyes are never still: a dart to somewhere else every second or so, held there; at whoever they look at, from one eye to the other and the mouth
  _darts(dt) {
    const L = this.B.LeftEye, R = this.B.RightEye; if (!L || !R) return; const D = this.dart ||= { t: 0, x: 0, y: 0, q: [L.quaternion.clone(), R.quaternion.clone()] }; if ((D.t -= dt) <= 0) { const w = this.eyes ? 0.035 : 0.13; D.t = 0.25 + Math.random() * Math.random() * 2.6; D.x = (Math.random() - 0.5) * 2 * w; D.y = (Math.random() - 0.55) * w; } _lq.setFromEuler(_dE.set(-D.y, D.x, 0)); L.quaternion.copy(D.q[0]).multiply(_lq); R.quaternion.copy(D.q[1]).multiply(_lq);
  }
  // they blink, where it can be seen: every few seconds, oftener while they talk. The lids are a doll's: a skin-coloured
  // half-shell over each eyeball, down for a tenth of a second and otherwise not there
  _lids(dt) {
    if (this.wardrobe) return; /* (the story's people and you; the crowd's faces are put together from parts, their eyes not where a lid would fit) */ const D = this.B.Jaw?.userData.lids, eye = this.lib?.eye; if (!D || !eye) return; const L = this.lid ||= { t: 1 + Math.random() * 4, a: -1, m: null };
    if (L.a < 0) { if ((L.t -= dt * (this.mouth > 0.05 ? 1.6 : 1)) > 0) return; L.t = Math.random() < 0.14 ? 0.18 : 2 + Math.random() * 4.5; const E = this.group.matrixWorld.elements; if (Math.hypot(E[12] - eye.x, E[14] - eye.z) > 6) return; L.a = 0; }
    L.a += dt; const k = L.a < 0.06 ? L.a / 0.06 : L.a < 0.1 ? 1 : 1 - (L.a - 0.1) / 0.11; if (k <= 0 && L.a > 0.1) { L.a = -1; for (const m of L.m || []) m.visible = false; return; }
    if (!L.m) { const c = this._lidColour(); if (!c) { L.t = 1e9; L.a = -1; return; } const mat = new THREE.MeshStandardMaterial({ color: c, roughness: 0.62, metalness: 0, side: THREE.DoubleSide }), X = new THREE.Vector3().fromArray(D.x), M4 = new THREE.Matrix4().makeBasis(X, new THREE.Vector3().fromArray(D.y), new THREE.Vector3().fromArray(D.z)); L.m = [D.l, D.r].map((p) => { const m = new THREE.Mesh(_lid, mat); m.name = 'lid'; m.position.fromArray(p.at); m.quaternion.setFromRotationMatrix(M4); m.scale.setScalar(p.r * 1.012); m.castShadow = false; m.userData.q = m.quaternion.clone(); this.B.Head.add(m); return m; }); }
    // (from up under the brow to just past the middle, where the lower lid is)
    for (const m of L.m) { m.visible = true; m.quaternion.copy(m.userData.q).multiply(_lq.setFromAxisAngle(_lx, -0.55 + 1.2 * k)); }
  }
  // the colour of the skin by their eyes: a little of the picture on their face
  _lidColour() {
    const D = this.B.Jaw.userData.lids; let skin = null; this.root.traverse((o) => { if (!skin && o.isSkinnedMesh && (/^(Wolf3D_Skin|AvatarHead|Head)$/.test(o.material?.name || '') || /^Skin|Head/.test(o.name)) && o.material?.map?.image && o.geometry.attributes.uv) skin = o; }); if (!skin) return null;
    const S = skin.skeleton, h = S.bones.findIndex((b) => b === this.B.Head); if (h < 0) return null; const T = new THREE.Matrix4().multiplyMatrices(S.boneInverses[h], skin.bindMatrix), P = skin.geometry.attributes.position, v = new THREE.Vector3(), up = new THREE.Vector3().fromArray(D.l.at).addScaledVector(new THREE.Vector3().fromArray(D.y), -D.l.r * 1.7).addScaledVector(new THREE.Vector3().fromArray(D.z), D.l.r * 0.8);   // (the cheek beneath: over the eye there's paint, and lashes)
    let b = -1, d = Infinity; for (let i = 0; i < P.count; i++) { const e = v.fromBufferAttribute(P, i).applyMatrix4(T).distanceToSquared(up); if (e < d) { d = e; b = i; } } return colourAt(skin, [b])?.multiplyScalar(0.6) || null;
  }
  // skin of this colour (the cast's: StoryData, tone), whatever colour the model came in: its face by the cheek, its arms by
  // the hands, each tinted by as much as it's off; the shading in the pictures stays. hair: the same for it
  _tone(skin, hair) {
    const want = new THREE.Color(skin), D = this.B.Jaw?.userData.lids; this.root.traverse((o) => {
      if (!o.isSkinnedMesh || !o.material?.color) return; const n = (o.material.name || '').replace(/\.\d+$/, ''), face = /^(Wolf3D_Skin|AvatarHead|Head)$/.test(n), body = /^(Wolf3D_Body|AvatarBody|Body)$/.test(n), hr = hair !== undefined && /hair/i.test(n) && !/lash/i.test(n); if (n === 'Wolf3D_Eye' && this.lib.wardrobe && this.id === 'jake') { o.material = this.lib.wardrobe._eyes('jake'); return; } /* (brown, not grey) */ if (!face && !body && !hr) return; let at = [];
      const S = o.skeleton, P = o.geometry.attributes.position; if (face && D) { const h = S.bones.findIndex((b) => b === this.B.Head); if (h < 0) return; const T = new THREE.Matrix4().multiplyMatrices(S.boneInverses[h], o.bindMatrix), v = new THREE.Vector3(), Q = [D.l, D.r].map((e) => new THREE.Vector3().fromArray(e.at).addScaledVector(new THREE.Vector3().fromArray(D.y), -e.r * 2).addScaledVector(new THREE.Vector3().fromArray(D.z), e.r * 0.8)), N = []; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(T); N.push([Math.min(v.distanceToSquared(Q[0]), v.distanceToSquared(Q[1])), i]); } at = N.sort((a, b) => a[0] - b[0]).slice(0, 8).map((q) => q[1]); }
      else { const arm = new Set(S.bones.map((b, i) => (/(Left|Right)(Hand|ForeArm)$/.test(b.name.replace(/_\d+$/, '')) ? i : -1)).filter((i) => i >= 0)), I = o.geometry.attributes.skinIndex, all = []; for (let i = 0; i < P.count; i++) if (hr || arm.has(I.getX(i))) all.push(i); for (let k = 0; k < 14 && all.length; k++) at.push(all[Math.floor((k + 0.5) / 14 * all.length)]); }
      const has = o.material.map?.image && o.geometry.attributes.uv ? at.length && colourAt(o, at) : o.material.color.clone(); if (!has) return; const to = hr ? new THREE.Color(hair) : want, f = (a, b) => Math.min(1.6, Math.max(0.08, a / Math.max(0.004, b))), m = o.material.clone(); m.userData = { ...m.userData, own: true }; m.color.setRGB(m.color.r * f(to.r, has.r), m.color.g * f(to.g, has.g), m.color.b * f(to.b, has.b)); o.material = m;
    });
  }
  // the mouth, as far open as what they're saying is loud (mouth: 0..1, wide: -1 lips round .. 1 drawn wide, set each frame by audio/Voice.js; quick to
  // open, a little slower to shut)
  _mouth(dt) {
    const J = this.B.Jaw, D = J?.userData, ax = D?.axis; if (!ax) { this.mouth = 0; return; } const to = this.mouth || 0, a = this.jawA || 0, on = to > 0.01 || a > 0.01;
    this.jawA = on ? a + (to - a) * (1 - Math.exp(-dt * (to > a ? 34 : 22))) : 0; this.lipW = on ? (this.lipW || 0) + ((this.wide || 0) - (this.lipW || 0)) * (1 - Math.exp(-dt * 16)) : 0; J.quaternion.setFromAxisAngle(_ax.fromArray(ax), this.jawA * 0.155);
    // the corners of the lips: half the way down with the jaw, out or in; and what's inside, while there's something to see
    const M = D.maw; if (!M) return; for (const [n, s] of [['LipL', 1], ['LipR', -1]]) { const L = this.B[n]; if (!L) continue; const p0 = (L.userData.p0 ||= L.position.toArray()), w = this.lipW * M.f, o = (w > 0 ? 0.17 : 0.3) * w * s, d = -(this.jawA * 0.24) * M.f, z = (w < 0 ? -0.34 : -0.06) * w; L.position.set(p0[0] + M.x[0] * o + M.y[0] * d + M.z[0] * z, p0[1] + M.x[1] * o + M.y[1] * d + M.z[1] * z, p0[2] + M.x[2] * o + M.y[2] * d + M.z[2] * z); }
    if (!this.maw && on) { this.maw = giveMaw(J, this.B.Head, this.root?.children?.find?.((o) => o.isMesh) || this.group); this.root.traverse((o) => { if (o.isSkinnedMesh && /Teeth/i.test(o.material?.name || '')) o.visible = false; }); }
    if (this.maw && this.mawOn !== on) { this.mawOn = on; for (const o of this.maw) o.visible = on; }
  }
  // with the head: a nod, a shake of it, a laugh
  nod(name, t = 1.3) { this.hd = { name, t, a: 0 }; }
  _manner(dt) {
    const E = this.group.matrixWorld.elements, fx = E[8], fz = E[10], e = this.eyes, G = this.gest, B = this.B;
    if (!B.Head || !B.Neck) return;
    const H = this.person?.height || 1.72;
    let a = 0, p = 0;
    if (e) {
      const dx = e[0] - E[12], dz = e[2] - E[14], f = dx * fx + dz * fz, l = dx * fz - dz * fx, d = Math.hypot(dx, dz);
      a = Math.atan2(l, f);
      // (behind them: they don't twist right round, they leave it)
      if (Math.abs(a) > 2.2 || d < 0.15) a = 0; else { a = clamp(a, -1.2, 1.2); p = clamp(Math.atan2(e[1] - (E[13] + H * 0.93), d), -0.6, 0.45); }
    }
    let k = 0;
    if (G) {
      G.a += dt; k = Math.min(1, G.a / 0.35, (G.t - G.a) / 0.3);
      if (G.a >= G.t) { this.gest = G.keep ? { name: 'tea', t: Infinity, a: 0.35, sip: 4 + Math.random() * 5 } : null; if (this.prop && !G.keep) this.prop.visible = false; k = 0; } else k = k * k * (3 - 2 * k);
      if (G.name === 'phone') { p = -0.5 * k + p * (1 - k); a *= 1 - k; } else if (G.name === 'namaste') p -= 0.22 * k;
    }
    const D = this.hd; let na = 0, np = 0;
    if (D) {
      D.a += dt; const u = Math.min(1, D.a / 0.2, (D.t - D.a) / 0.3);
      if (D.a >= D.t) this.hd = null; else if (D.name === 'nod') np = -0.16 * u * (0.5 - 0.5 * Math.cos(D.a * 11)); else if (D.name === 'shake') na = 0.24 * u * Math.sin(D.a * 10.5); else { np = u * (0.14 + 0.035 * Math.sin(D.a * 22)); na = 0.05 * u * Math.sin(D.a * 7); }
    }
    const q = 1 - Math.exp(-dt * 7);
    this.lookA = (this.lookA || 0) + (a - (this.lookA || 0)) * q; this.lookP = (this.lookP || 0) + (p - (this.lookP || 0)) * q;
    if (!e && !G && !D && Math.abs(this.lookA) + Math.abs(this.lookP) < 0.01) { this.lookA = this.lookP = 0; return; }
    for (const [b, w] of LOOK) {
      const o = B[b]; if (!o) continue;
      // (up and down about the axis through the ears as the head is turned)
      const y = (this.lookA + na) * w, th = Math.atan2(fx, fz) + this.lookA + na;
      _qd.setFromAxisAngle(_d.set(-Math.cos(th), 0, Math.sin(th)), (this.lookP + np) * w).multiply(_q.setFromAxisAngle(_k.set(0, 1, 0), y));
      o.getWorldQuaternion(_q).premultiply(_qd);
      o.parent.getWorldQuaternion(_qp).invert();
      o.quaternion.copy(_qp.multiply(_q)); o.updateWorldMatrix(false, true);
    }
    if (k > 0 || G?.keep) this._hands(G, k, dt, H / 1.75);
  }
  // both hands or one put where the gesture has them (character space: x left, y up, z ahead, for someone 1.75 m tall)
  _hands(G, k, dt, S) {
    const t = G.a;
    switch (G.name) {
      case 'wave': if (G.keep) { this._hand('Right', -0.17, 1.12, 0.27, S, 1, 0.4); this._prop('tea', 1); this._hand('Left', 0.34 + Math.sin(t * 13) * 0.09, 1.72, 0.2, S, k, 1); break; } this._hand('Right', -0.34 - Math.sin(t * 13) * 0.09, 1.72, 0.2, S, k, 1); break;
      case 'namaste': this._hand('Right', -0.035, 1.27, 0.27, S, k, 1); this._hand('Left', 0.035, 1.27, 0.27, S, k, 1); break;
      case 'handsup': this._hand('Right', -0.34, 1.74, 0.14, S, k, 1); this._hand('Left', 0.34, 1.74, 0.14, S, k, 1); break;
      case 'shock': this._hand('Right', -0.13, 1.66, 0.09, S, k, 1); this._hand('Left', 0.13, 1.66, 0.09, S, k, 1); break;
      case 'annoyed': this._hand('Right', -0.42, 1.24 + Math.abs(Math.sin(t * 5)) * 0.2, 0.38, S, k, 0); break;
      case 'call': this._hand('Right', -0.135, 1.475, 0.085, S, k, 1); this._prop('phone', k, true); break;
      case 'phone': this._hand('Right', -0.05, 1.22, 0.3, S, k, 0.5); this._prop('phone', k); break;
      // (the book in the left hand before the chest, the pen going along its lines)
      case 'write': { const u = (G.a * 0.55) % 1, n = Math.floor(G.a * 0.55) % 5, wx = 0.035 - u * 0.07 + Math.sin(G.a * 17) * 0.004, wz = 0.03 - n * 0.015; this._hand('Left', 0.05, 1.13, 0.3, S, k, 1); this._hand('Right', wx - 0.045, 1.19 + Math.abs(Math.sin(G.a * 17)) * 0.004, 0.3 + wz, S, k, 0.4); this._book(k, wx, wz, S); break; }
      case 'tea': {
        // the glass at the chest, up to the mouth for a second and a half now and then
        if (t > G.sip + 1.8) G.sip = t + 5 + Math.random() * 8;
        const u = clamp(Math.min((t - G.sip) / 0.5, (G.sip + 1.8 - t) / 0.5), 0, 1), v = u * u * (3 - 2 * u);
        this._hand('Right', -0.17 + v * 0.11, 1.12 + v * 0.36, 0.27 - v * 0.05, S, k, 0.4); this._prop('tea', k); break;
      }
      case 'point': if (G.at) {
        this.B.RightArm.updateWorldMatrix(true, false); wpos(this.B.RightArm, _t);
        _h.set(G.at[0] - _t.x, G.at[1] - _t.y, G.at[2] - _t.z).normalize().multiplyScalar(0.62 * S).add(_t);
        const g = this.group.worldToLocal(_h); this._hand('Right', g.x / S, g.y / S, g.z / S, S, k, 0);
      } break;
      default:
    }
  }
  // what's in the hands (player/Wear.js): something small in one, anything bigger between both, a stick of a thing down at the side
  _carry() {
    const C = this.carry, m = C.mesh, S = (this.person?.height || 1.72) / 1.75; m.visible = !C.off; if (C.off) return;
    if (C.how === 'two') { const z = 0.17 + C.d / 2 + (C.d < 0.12 ? 0.05 : 0), y = 1.1, w = Math.min(0.3, C.w / 2 + 0.012), up = Math.min(0.06, C.h * 0.2); this._hand('Right', -w, y - up, z, S, 1, 0.1); this._hand('Left', w, y - up, z, S, 1, 0.1); this.grip('Right', 0.35, 'phone'); this.grip('Left', 0.35, 'phone'); m.position.set(-C.cx, (y - C.cy) * S, z * S - C.cz); m.rotation.set(0, 0, 0); return; }
    if (C.how === 'one') this._hand('Right', -0.12, 1.2, 0.33, S, 1, 0.45); else this._hand('Right', -0.3, 0.96, 0.12, S, 1, 0); this.grip('Right', 1, C.how === 'one' ? 'phone' : 'fist');
    const W = this.B.RightHand, M = this.B.RightHandMiddle1; wpos(W, _v0); if (M) _v0.lerp(wpos(M, _v1), 0.8); this.group.worldToLocal(_v0); if (C.how === 'one') { m.position.set(_v0.x - C.cx + 0.02, _v0.y - C.cy + C.h * 0.28, _v0.z - C.cz + 0.03); m.rotation.set(0, 0, 0); } else if (C.how === 'cane') { m.position.set(_v0.x, _v0.y + 0.05, _v0.z); m.rotation.set(0, 0, Math.PI); } else { m.position.set(_v0.x, _v0.y - 0.72, _v0.z); m.rotation.set(0, 0, 0); }
  }
  // one hand to a place in character space; `up`: how far the fingers turn upwards; blended k over what the arm was doing
  _hand(side, x, y, z, S, k, up) {
    const B = this.B, A = B[side + 'Arm'], F = B[side + 'ForeArm'], W = B[side + 'Hand']; if (!A || !F || !W) return;
    const s = side === 'Left' ? 1 : -1;
    _qa0.copy(A.quaternion); _qa1.copy(F.quaternion); _qa2.copy(W.quaternion);
    A.updateWorldMatrix(true, true);
    const a = wpos(A, _v0), f = wpos(F, _v1), w = wpos(W, _v2), l1 = a.distanceTo(f), l2 = f.distanceTo(w);
    const T = this.group.localToWorld(_v3.set(x * S, y * S, z * S));
    const E = this.group.matrixWorld.elements;
    // (the elbow out to the side and down)
    _h.set(E[0] * s * 0.6 - E[8] * 0.25, -0.9, E[2] * s * 0.6 - E[10] * 0.25);
    this._aim(A, F, ik(a, T, l1, l2, _h, _v1)); this._aim(F, W, T);
    const M = B[side + 'HandMiddle1'];
    if (M && up) { wpos(M, _v0); wpos(W, _v1); const L = _v0.distanceTo(_v1); _v2.subVectors(_v0, _v1).normalize().multiplyScalar(1 - up); _v2.y += up; this._aim(W, M, _v2.normalize().multiplyScalar(L).add(_v1)); }
    if (k < 1) { mixQ(A.quaternion, _qa0, k); mixQ(F.quaternion, _qa1, k); mixQ(W.quaternion, _qa2, k); A.updateWorldMatrix(false, true); }
  }
  // the fingers round what a hand holds (a glass, a phone, a stick, a gun, a bag), k of the way: they hang open otherwise.
  // After animate(), every frame it's held
  grip(side, k = 1, how = 'fist') {
    const C = GRIPS[how]; for (const [b, ax, f, i] of this._flex(side)) b.quaternion.slerp(_ca.copy(b.userData.rest).multiply(_lq.setFromAxisAngle(ax, (f === 0 ? C[1] : f === 1 && C[2] || C[0])[i])), k);
  }
  // the axis each joint of a hand bends about, in its own frame: from the hand itself, once (every kind of skeleton has its own: taken for the same, the fingers of most stayed straight out round a pistol)
  _flex(side) {
    const K = (this._flexed ||= {}); if (K[side]) return K[side]; const B = this.B, L = [], H = B[side + 'Hand']; if (!H) return (K[side] = L); const all = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'].map((f) => [1, 2, 3].map((i) => B[side + 'Hand' + f + i]).filter((b) => b?.userData.rest)), was = all.flat().map((b) => b.quaternion.clone());
    for (const b of all.flat()) b.quaternion.copy(b.userData.rest); H.updateWorldMatrix(true, true); const F = this.handFrame(side), v = new THREE.Vector3(), g = new THREE.Vector3(), q = new THREE.Quaternion();
    if (F) all.forEach((J, f) => J.forEach((b, i) => { const tip = J[i + 1] || b.children.find((c) => c.isBone); if (tip) g.subVectors(wpos(tip, v), wpos(b, _v0)).normalize(); if (g.lengthSq() < 0.5) return; const to = f ? v.copy(F.palm) : v.copy(F.palm).multiplyScalar(0.75).addScaledVector(F.up, -0.6); const ax = new THREE.Vector3().crossVectors(g, to); if (ax.lengthSq() < 1e-4) return; ax.normalize().applyQuaternion(b.getWorldQuaternion(q).invert()); L.push([b, ax, f, i]); }));
    all.flat().forEach((b, i) => b.quaternion.copy(was[i])); H.updateWorldMatrix(false, true); return (K[side] = L);
  }
  // a hand in the world: where it is, which way it points (wrist to knuckles), which way its palm looks, and up: towards the thumb's side
  handFrame(side, F = {}) {
    const B = this.B, W = B[side + 'Hand'], M = B[side + 'HandMiddle1'], I = B[side + 'HandIndex1'], P = B[side + 'HandPinky1'] || B[side + 'HandRing1']; if (!W || !M || !I || !P) return null; W.updateWorldMatrix(true, true);
    F.at = wpos(W, F.at || new THREE.Vector3()); F.fwd = wpos(M, F.fwd || new THREE.Vector3()).sub(F.at); F.len = F.fwd.length(); F.fwd.normalize(); F.up = wpos(I, F.up || new THREE.Vector3()).sub(wpos(P, _v0)); F.up.addScaledVector(F.fwd, -F.up.dot(F.fwd)).normalize(); F.palm = (F.palm || new THREE.Vector3()).crossVectors(F.up, F.fwd); if (side === 'Left') F.palm.negate(); return F;
  }
  // a hand turned at the wrist: pointing along fwd, its palm looking to palm, k of the way
  handTo(side, fwd, palm, k = 1) {
    const F = this.handFrame(side, (this._hf ||= {})); if (!F || k <= 0) return; const W = this.B[side + 'Hand'], m = _hm0, f = _hv0.copy(fwd).normalize(), p = _hv1.copy(palm); p.addScaledVector(f, -p.dot(f)).normalize();
    const q0 = _hq0.setFromRotationMatrix(m.makeBasis(F.fwd, F.palm, _hv2.crossVectors(F.fwd, F.palm))), q1 = _hq1.setFromRotationMatrix(m.makeBasis(f, p, _hv2.crossVectors(f, p))); q1.multiply(q0.invert()); if (k < 1) q1.slerp(_hq2.identity(), 1 - k);
    W.getWorldQuaternion(_hq2).premultiply(q1); W.quaternion.copy(W.parent.getWorldQuaternion(q0).invert().multiply(_hq2)); W.updateWorldMatrix(false, true);
  }
  // a posture over what the clips do (places/Prayer.js): C: hips' height and place, how far the trunk is bent forward, knees, feet, hands (the left one's, the right mirrored), the head; for someone 1.75 m
  // tall; on: how far it's taken up. After animate()
  posture(C, on = 1) {
    const B = this.B, H = B.Hips; if (!H || !B.LeftUpLeg || !B.LeftLeg || !B.LeftFoot) return; const S = (this.person?.height || 1.72) / 1.75, E = this.group.matrixWorld.elements, ax = _pax.set(E[0], E[1], E[2]).normalize();
    if (!this._hpOn) (this._hp ||= new THREE.Vector3()).copy(H.position); this._hpOn = true; const at = this.group.localToWorld(_pw.set(0, C.hy * S, C.hz * S)); H.parent.worldToLocal(at); H.position.lerp(at, on);
    const tilt = (b, a) => { if (!b || Math.abs(a) < 0.002) return; b.updateWorldMatrix(true, false); b.getWorldQuaternion(_pq).premultiply(_pr.setFromAxisAngle(ax, a)); b.parent.getWorldQuaternion(_qp).invert(); b.quaternion.copy(_qp.multiply(_pq)); b.updateWorldMatrix(false, true); };
    tilt(H, C.bend * 0.62 * on); const sp = [B.Spine, B.Spine1, B.Spine2].filter(Boolean); for (const b of sp) tilt(b, C.bend * 0.38 * on / sp.length); tilt(B.Neck, C.head * 0.4 * on); tilt(B.Head, C.head * 0.6 * on);
    for (const side of ['Left', 'Right']) {
      const s = side === 'Left' ? 1 : -1, U = B[side + 'UpLeg'], L = B[side + 'Leg'], F = B[side + 'Foot'], T = B[side + 'ToeBase'], knee = this.group.localToWorld(_pk.set(s * C.k[0] * S, C.k[1] * S, C.k[2] * S)), foot = this.group.localToWorld(_pf.set(s * C.f[0] * S, C.f[1] * S, C.f[2] * S));
      _qa0.copy(U.quaternion); _qa1.copy(L.quaternion); this._aim(U, L, knee); this._aim(L, F, foot); if (T) { wpos(F, _pw); const q = 1 - C.toe; this._aim(F, T, _pk.set(_pw.x + E[8] * (0.12 * q - 0.03 * C.toe), _pw.y - 0.05 * q - 0.12 * C.toe, _pw.z + E[10] * (0.12 * q - 0.03 * C.toe))); } if (on < 1) { mixQ(U.quaternion, _qa0, on); mixQ(L.quaternion, _qa1, on); U.updateWorldMatrix(false, true); }
      this._hand(side, s * C.h[0], C.h[1], C.h[2], S, on, C.join ? 1 : C.toe && C.bend > 1 ? 0.02 : 0);
    }
  }
  // a hand to a place in the world, k of the way
  reach(side, x, y, z, k) { if (k < 0.01) return; const p = this.group.worldToLocal(_v4.set(x, y, z)); this._hand(side, p.x, p.y, p.z, 1, k, 0.15); }
  // a foot moved by so much (m: up, forward), the knee bending for it, the foot as level as it was
  tuck(side, up, fwd) { if (up < 0.004 && Math.abs(fwd) < 0.004) return; const E = this.group.matrixWorld.elements; this._foot(side, E[8] * fwd, up, E[10] * fwd); }
  _foot(side, dx, dy, dz) {
    const B = this.B, U = B[side + 'UpLeg'], L = B[side + 'Leg'], F = B[side + 'Foot']; if (!U || !L || !F) return;
    U.updateWorldMatrix(true, true); const a = wpos(U, _v0), kn = wpos(L, _v1), f = wpos(F, _v2), l1 = a.distanceTo(kn), l2 = kn.distanceTo(f), E = this.group.matrixWorld.elements; F.getWorldQuaternion(_qa0);
    _h.copy(kn).addScaledVector(a, -0.5).addScaledVector(f, -0.5); _h.x += E[8] * 0.12; _h.z += E[10] * 0.12; const t = _v3.copy(f); t.x += dx; t.y += dy; t.z += dz;
    this._aim(U, L, ik(a, t, l1, l2, _h, _v1)); this._aim(L, F, t); F.parent.getWorldQuaternion(_qp).invert(); F.quaternion.copy(_qp.multiply(_qa0)); F.updateWorldMatrix(false, true);
  }
  // each foot on what's under it (ground(x, z): its height), the hips down to the lower of the two. After animate()
  feet(ground, y, dt) {
    const B = this.B, H = B.Hips, D = (this.fd ||= [0, 0]); if (!B.LeftFoot || !B.RightFoot || !H) return; const e = Math.exp(-dt * 16); let any = false;
    for (let i = 0; i < 2; i++) { const p = wpos(B[i ? 'RightToeBase' : 'LeftToeBase'] || B[i ? 'RightFoot' : 'LeftFoot'], _v0).lerp(wpos(B[i ? 'RightFoot' : 'LeftFoot'], _v1), 0.5); let d = ground(p.x, p.z) - y; if (!(Math.abs(d) < 0.25)) { this.edge = { x: p.x, z: p.z, d }; d = 0; }   /* (up to a kerb's height: at a wall's foot or a bank's edge one stood on one leg, the other foot up on it, or in the air) */ D[i] = d + (D[i] - d) * e; if (Math.abs(D[i]) > 0.012) any = true; }
    if (!any) return; const low = Math.min(0, D[0], D[1]) * 0.92;
    if (low < -0.004) { (this._hp ||= new THREE.Vector3()).copy(H.position); this._hpOn = true; H.parent.getWorldQuaternion(_qp).invert(); H.position.add(_v0.set(0, low / H.parent.getWorldScale(_v1).y, 0).applyQuaternion(_qp)); H.updateWorldMatrix(false, true); }
    for (let i = 0; i < 2; i++) if (Math.abs(D[i] - low) > 0.006) this._foot(i ? 'Right' : 'Left', 0, D[i] - low, 0);
  }
  // what's in the right hand: a phone, a glass of tea (its own mesh, made the first time)
  _book(k, x, z, S) {
    if (this.prop?.userData.kind !== 'write') { if (this.prop) this.group.remove(this.prop); this.prop = PROPS.write(); this.prop.userData.kind = 'write'; this.group.add(this.prop); this.prop.traverse((o) => o.layers.mask = this.group.children[0].layers.mask); }
    const P = this.prop, M = this.B.LeftHandMiddle1 || this.B.LeftHand; this.grip('Left', k, 'glass'); this.grip('Right', k, 'phone'); P.visible = k > 0.5; if (!P.visible) return; wpos(M, _v0); this.group.worldToLocal(_v0);
    const [pad, pen] = P.children; P.position.set(0, 0, 0); pad.position.set(_v0.x - 0.035, _v0.y + 0.035, _v0.z + 0.015); pad.rotation.set(0.35, 0, 0); pen.position.set(pad.position.x + x, pad.position.y + 0.012 - z * 0.34, pad.position.z + z); pen.rotation.set(0.25, 0, 0.75);
  }
  _prop(kind, k, ear = false) {
    if (this.prop?.userData.kind !== kind) { if (this.prop) this.group.remove(this.prop); this.prop = PROPS[kind](); this.prop.userData.kind = kind; this.group.add(this.prop); this.prop.traverse((o) => o.layers.mask = this.group.children[0].layers.mask); }
    const P = this.prop, W = this.B.RightHand, M = this.B.RightHandMiddle1; this.grip('Right', k, kind === 'tea' ? 'glass' : 'phone'); P.visible = k > 0.4; if (!P.visible) return;
    // (a phone lies in the hand: the palm to the face, the fingers up behind it and round its edge, the thumb along the other. It hung in the air before the knuckles, whichever way the hand was turned)
    if (kind === 'phone' && M && this.handFrame) {
      const E = this.group.matrixWorld.elements, dir = (o, x, y, z) => o.set(E[0] * x + E[4] * y + E[8] * z, E[1] * x + E[5] * y + E[9] * z, E[2] * x + E[6] * y + E[10] * z).normalize(), n = ear ? dir(_pf0, 0.97, -0.05, 0.22) : dir(_pf0, 0.06, 0.74, -0.67), f = ear ? dir(_pf1, 0.05, 0.93, -0.36) : dir(_pf1, 0.42, 0.55, 0.72);
      this.handTo('Right', f, n, k); this.grip('Right', k, 'phone'); const F = this.handFrame('Right', (this._pfr ||= {}));
      if (F) { const y = ear ? dir(_pf1, 0, 0.86, -0.5) : dir(_pf1, 0.1, 0.67, 0.74); y.addScaledVector(F.palm, -y.dot(F.palm)).normalize(); const z = _pf0.copy(F.palm).negate(), x = _pf2.crossVectors(y, z); P.quaternion.setFromRotationMatrix(_pm.makeBasis(x, y, z)).premultiply(this.group.getWorldQuaternion(_pq1).invert()); P.position.copy(F.at).addScaledVector(F.fwd, F.len * 1.12).addScaledVector(F.palm, 0.026).addScaledVector(y, 0.012); this.group.worldToLocal(P.position); P.updateMatrixWorld(true); return; }
    }
    wpos(W, _v0); if (M) _v0.lerp(wpos(M, _v1), 0.8);
    this.group.worldToLocal(_v0);
    P.position.copy(_v0); P.rotation.set(0, 0, 0);
    if (kind === 'tea') { P.position.z += 0.03; P.position.y += 0.01; } else if (ear) { P.position.x += 0.03; P.rotation.set(0.25, 1.3, 0); } else { P.position.z += 0.025; P.position.y += 0.045; P.rotation.set(-0.75, 0, 0); }
    P.updateMatrixWorld(true);
  }

  // locomotion blend: idle -> walk -> jog -> sprint by speed, playback rate matched to the ground speed
  _animateClips(speed, dt, airborne) {
    const A = this.acts;
    this.speedS = lerp(this.speedS, speed, 1 - Math.exp(-dt * 10));
    const v = this.speedS;
    const wWalk = seg(v, 0.12, 0.9) * (1 - seg(v, 1.9, 2.7));
    const wJog = seg(v, 1.9, 2.7) * (1 - seg(v, 4.3, 5.7));
    const wSprint = seg(v, 4.3, 5.7);
    const wIdle = 1 - Math.max(wWalk, wJog, wSprint, seg(v, 0.12, 0.9));
    // a one-shot action takes over the whole body while it plays
    if (this.shot) {
      this.shotT += dt;
      if (!this.shotHold && this.shotT >= this.shotEnd - 0.15) this.clearAction(0.2);
    }
    // the actions' shares, eased; what they leave is the walking's or the standing's
    const F = this.fades; let took = 0;
    for (let i = F.length - 1; i >= 0; i--) {
      const f = F[i]; f.w = f.to ? Math.min(1, f.w + dt * f.v) : Math.max(0, f.w - dt * f.v);
      if (!f.to && f.w <= 0) { f.a.setEffectiveWeight(0); f.a.stop(); F.splice(i, 1); continue; }
      const w = f.w * f.w * (3 - 2 * f.w) * (f.most ?? 1); f.a.setEffectiveWeight(w); took += w;
    }
    const k = Math.max(0, 1 - took);
    // (in the air on the run, the stride waits with the legs apart, as it is between two steps; from standing, they hang)
    const leap = airborne && v > 2.2 && !this.shot, jl = airborne && A.jumpLoop && !this.shot && !leap, m = k * (jl ? 0 : 1);
    // (plain functions, not two closures made for every person every frame)
    // (whoever stands talking and says something, too: the same movement twice, and its share set to nothing here: they stood there with their arms straight out, as the model is made)
    { const I = A[this.idleName], f = F.length ? F.find((q) => q.a === I) : null; setW(I, wIdle * m + (f ? f.w * f.w * (3 - 2 * f.w) * (f.most ?? 1) : 0), 0); }
    // (one clock for all three, the left foot coming down at its start: each on its own, they met out of step, and a run got up to
    // speed through a shuffle. Its pace is the ground's: how far one stride of what's being done goes)
    const wm = wWalk + wJog + wSprint; let far = 0; for (const [a, w] of [[A.walk, wWalk], [A.jog, wJog], [A.sprint, wSprint]]) if (a) far += w * a.userData.speed * a.getClip().duration;
    if (wm > 0.001 && far > 0) { const stride = far / wm * ((this.thigh + this.shin) / 0.765);   // (as long as their legs, beside those it was made for)
      if (leap) { const g = this.gait ?? 0, to = g > 0.17 && g <= 0.67 ? 0.42 : 0.92, d = ((to - g + 1.5) % 1) - 0.5; this.gait = (g + d * (1 - Math.exp(-dt * 9)) + 1) % 1; } else this.gait = ((this.gait ?? Math.random()) + clamp(v / stride, 0.45, 2.1) * dt) % 1; }
    for (const [a, w] of [[A.walk, wWalk], [A.jog, wJog], [A.sprint, wSprint]]) if (a) { a.setEffectiveTimeScale(0); a.time = (this.gait || 0) * a.getClip().duration; setW(a, w * m, 0); }
    // (played as an action of its own - climbing - it's the actions' to weigh: set to nothing here, nobody had them, and the arms shot out)
    if (A.jumpLoop && !F.some((f) => f.a === A.jumpLoop)) { if (jl && !A.jumpLoop.isRunning()) { A.jumpLoop.reset().play(); } A.jumpLoop.setEffectiveWeight(jl ? 1 : 0); }
    this.mixer.update(dt);
  }

  _animateIK(speed, dt) {
    const B = this.B, g = this.group;
    this.t += dt;
    this.speedS = lerp(this.speedS, speed, 1 - Math.exp(-dt * 8));
    const v = this.speedS;
    const run = clamp((v - 2.2) / 2, 0, 1);           // 0 walk .. 1 run
    const move = clamp(v / 0.5, 0, 1);                // 0 idle .. 1 moving
    const cycle = lerp(1.35, 2.3, run);               // metres per full gait cycle (two steps)
    this.phase += (v / cycle) * Math.PI * 2 * dt;
    const ph = this.phase;
    this._reset();
    g.updateMatrixWorld(true);
    // hips: bob twice per cycle, sway toward the stance leg, lean forward when running
    const bob = move * (lerp(0.028, 0.06, run) * Math.cos(2 * ph) - lerp(0.02, 0.07, run));
    const breathe = (1 - move) * Math.sin(this.t * 1.7) * 0.006;
    this.root.position.set(move * Math.sin(ph) * 0.02, bob + breathe, 0);
    this.root.updateMatrixWorld(true);
    // torso: lean forward with speed, counter-rotate a little against the hips
    this.lean = lerp(this.lean, lerp(0.04, 0.2, run) * move, 1 - Math.exp(-dt * 6));
    const hips = wpos(B.Hips, new THREE.Vector3()), neck = wpos(B.Neck, new THREE.Vector3());
    const tl = neck.distanceTo(hips);
    g.worldToLocal(hips);
    this._aim(B.Spine, B.Neck, this._w(hips.x, hips.y + Math.cos(this.lean) * tl, hips.z + Math.sin(this.lean) * tl, _t));
    // head up, looking where we go
    const nk = g.worldToLocal(wpos(B.Neck, new THREE.Vector3()));
    this._aim(B.Neck, B.HeadTop_End, this._w(nk.x, nk.y + 1, nk.z + 0.08 - this.lean * 0.5, _t));
    const stride = cycle / 4;                           // foot travel either side of the hips
    const lift = lerp(0.11, 0.26, run);
    for (const side of [1, -1]) {
      const S = side > 0 ? 'Left' : 'Right';
      const p = ph + (side > 0 ? 0 : Math.PI);
      // legs: the stance foot slides back under the body, the swing foot lifts and reaches forward
      const fz = move * stride * Math.sin(p) + run * 0.08;
      const fy = this.ankleH + move * lift * Math.max(0, Math.cos(p)) ** 1.5;
      const ankle = this._w(side * (this.hipW + 0.01), fy, fz, new THREE.Vector3());
      const hipW = wpos(B[S + 'UpLeg'], new THREE.Vector3());
      const knee = ik(hipW, ankle, this.thigh, this.shin, g.localToWorld(_h.set(side * 0.05, 0, 1)).sub(g.getWorldPosition(_e)), new THREE.Vector3());
      this._aim(B[S + 'UpLeg'], B[S + 'Leg'], knee);
      this._aim(B[S + 'Leg'], B[S + 'Foot'], ankle);
      // foot: flat, toes forward (pointing down a little at toe-off)
      const toe = g.worldToLocal(ankle.clone()).add(new THREE.Vector3(0, -this.ankleH + 0.03 - move * 0.04 * Math.max(0, -Math.sin(p)), 0.14));
      if (B[S + 'ToeBase']) this._aim(B[S + 'Foot'], B[S + 'ToeBase'], this._w(toe.x, toe.y, toe.z, _t));
      // arms: swing opposite to the leg on this side; elbows bend more when running
      const sh = g.worldToLocal(wpos(B[S + 'Arm'], new THREE.Vector3()));
      const swing = -move * lerp(0.32, 0.75, run) * Math.sin(p);
      const reach = (this.upper + this.fore) * lerp(0.97, 0.72, run * move);
      const hand = this._w(sh.x + side * lerp(0.08, 0.04, run), sh.y - Math.cos(swing) * reach, sh.z + Math.sin(swing) * reach + run * 0.12, new THREE.Vector3());
      const shW = wpos(B[S + 'Arm'], new THREE.Vector3());
      const elbow = ik(shW, hand, this.upper, this.fore, g.localToWorld(_h.set(side * 0.35, 0, -1)).sub(g.getWorldPosition(_e)), new THREE.Vector3());
      this._aim(B[S + 'Arm'], B[S + 'ForeArm'], elbow);
      this._aim(B[S + 'ForeArm'], B[S + 'Hand'], hand);
    }
  }

  // (geometry and most materials are shared with the template; the copy's own are its skeletons - each with a bone
  // texture on the GPU, left there for every character let go: taxi fares, passers-by, a policeman done with - and
  // the outfit's recoloured materials)
  dispose() {
    this.group.removeFromParent();
    if (this.wardrobe) { this.strip(); this.skeleton.dispose(); if (this.own) this.lib.census.gone(this.person); return; }
    this.root?.traverse((o) => { if (o.isSkinnedMesh) o.skeleton?.dispose(); for (const m of [].concat(o.material || [])) if (m.userData?.own) m.dispose(); });
  }
}
