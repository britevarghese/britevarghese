// The people of TRAILBREAK, the off-road game, as the people of Kerala: Microsoft's Rocketbox avatars (MIT; public/assets/models/humans/CREDITS.md) as that game made them ready, one skeleton for all the men and one for
// all the women. Who somebody is stays with People.js: their age, height, build, skin, beard, glasses, the colours of their clothes. Which of these people they're made from is settled here, from who they are, and
// from that a face, a figure and clothes of their own (Individual.js). A mundu or a lungi is wound round them as round the others.
import * as THREE from 'three';
import { modelUrl } from '../assets/AssetManager.js';
import { V3, dye, tone, toneOf, colours, personal, moulder, fatten, outfit } from './Individual.js';
import { swayBones } from './Sway.js';
import { person } from './People.js';

const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, hex = (n) => (n & 0xffffff).toString(16).padStart(6, '0'), lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
// how often: by age [from, to]; mundu: a shirt a mundu goes with; hat: what they came with; beard: painted on; robe: one piece down to the shins
const MEN = {
  clerk: { w: 5, age: [18, 75], mundu: 1, shirt: 1 }, uncle: { w: 4.6, age: [30, 90], mundu: 1, shirt: 1 }, ravi: { w: 1.5, age: [18, 60], mundu: 1, hat: 'cap', shirt: 1 }, tomas: { w: 0.7, age: [18, 48], beard: 1, hat: 'cap' }, trader: { w: 0.7, age: [24, 65] },
  ponytail: { w: 0.45, age: [18, 34] }, hoodie: { w: 0.8, age: [16, 30] }, anorak: { w: 0.7, age: [16, 36], hat: 'cap', beard: 1 }, kurta: { w: 0.35, age: [22, 90], hat: 'cap', beard: 1, robe: 1 },
  foreman: { w: 0.5, age: [40, 70], hat: 'helmet' }, fitter: { w: 0.55, age: [20, 50], hat: 'helmet' }, hivis: { w: 0.3, age: [20, 50], hat: 'helmet' }, guard: { w: 0, hat: 'cap', beard: 1 }, medic: { w: 0 },
}, WOMEN = { hijab: { hat: 'cloth', robe: 1, print: 1 }, abaya: { hat: 'cloth', robe: 1 }, shawl: { w: 1.2, age: [18, 50] }, cardigan: { w: 1.4, age: [22, 60] }, nina: { w: 0.8, age: [18, 32] }, freya: { w: 0 }, amara: { w: 0 }, patrol: { w: 0, hat: 'cap' } };
export const FOLK = { ...MEN, ...Object.fromEntries(Object.entries(WOMEN).map(([k, v]) => [k, { ...v, woman: 1 }])) };
export const CORE = ['clerk', 'uncle', 'ravi', 'guard', 'hijab', 'cardigan', 'freya', 'hoodie'];   // (there from the beginning: who's wanted at once is one of these if their own model isn't in yet)
const dice = (seed) => { let h = Math.imul((seed | 0) ^ 0x9e3779b9, 0x85ebca6b) >>> 0; return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const wound = (P) => P.low?.kind === 'mundu' || P.low?.kind === 'lungi';

export const FOLKS = { on: false };   // (Kerala, and a renderer that can dye them: HumanLibrary)
/** Which of them somebody is made from (People.js person: P), or nobody: a child, a woman in a saree or a churidar stays as she is. as: settled already (the story's own). */
export function giveFolk(P, { faith = null, role = null, as = null } = {}) {
  if (!FOLKS.on || P.child || P.folk) return P; const r = dice(P.seed), a = r(), b = r(); let k = as;
  if (!k && P.sex === 'm') {
    if (P.uniform) k = role === 'police' ? 'guard' : role === 'fire' ? 'medic' : P.age > 46 ? 'uncle' : a < 0.6 ? 'clerk' : 'ravi';
    else { const L = Object.entries(MEN).filter(([, m]) => m.w && P.age >= m.age[0] && P.age <= m.age[1] && (!wound(P) || m.mundu)).map(([n, m]) => [n, n === 'kurta' && faith ? (faith === 'm' ? 3.2 : 0) : m.w]); let q = a * L.reduce((s, x) => s + x[1], 0); for (const [n, w] of L) if ((q -= w) <= 0) { k = n; break; } }
  } else if (!k) {
    if (P.uniform) k = role === 'police' ? 'patrol' : null; else if (P.scarf !== undefined) k = a < 0.72 ? 'hijab' : 'abaya';
    else if (P.rig === 'girl' && a < 0.3) { const L = Object.entries(WOMEN).filter(([, m]) => m.w && P.age >= m.age[0] && P.age <= m.age[1]); let q = b * L.reduce((s, x) => s + x[1].w, 0); for (const [n, m] of L) if ((q -= m.w) <= 0) { k = n; break; } }
  }
  if (!k || !FOLK[k]) return P; const M = FOLK[k], was = {}; for (const n of ['rig', 'photo', 'head', 'hair', 'beard', 'untucked', 'foot', 'low']) was[n] = P[n]; P.was = was;
  P.folk = k; P.rig = M.woman ? 'fw' : 'fm'; P.photo = false; P.head = `folk_${k}`; P.hair = P.head; P.untucked = false;
  P.foot = wound(P) ? 'sandals' : 'shoes'; P.low = M.robe ? { kind: 'robe', c: P.top.c, pat: 'plain' } : { ...P.low, fold: !!P.low.fold && a < 0.8 }; return P;
}
/** Back to one put together from parts, when none of these can be had. */
export function unFolk(P) { if (P.was) { Object.assign(P, P.was); delete P.was; } delete P.folk; return P; }

const PATTERN = { stripe: [1, 88, 0.3, 0.75], check: [2, 74, 0.34, 0.7], bigcheck: [2, 30, 0.4, 0.75], print: [4, 60, 0.24, 0.7], fine: [1, 170, 0.4, 0.5], dots: [3, 52, 0.2, 0.75], flowers: [4, 34, 0.3, 0.75], buta: [4, 24, 0.24, 0.8] };
const BEARDS = { none: [0, 0, 0], stubble: [0.42, 0.42, 0.05], thin: [0, 0.72, 0.3], thick: [0.08, 1, 0.8], chevron: [0.12, 1, 0.6], goatee: [0.25, 0.85, 0.35, 1], full: [1, 1, 0.5], short: [0.7, 0.85, 0.2] };
/** Who they are, as Individual.js has to be told. */
export function genesOf(P) {
  const M = FOLK[P.folk], r = dice(P.seed ^ 0x51ed270b), d = Array.from({ length: 10 }, r), f = P.face, woman = !!M.woman, B = woman ? BEARDS.none : BEARDS[M.beard ? P.beard : { full: 'thick', short: 'chevron', goatee: 'chevron', stubble: 'thin' }[P.beard] || P.beard] || BEARDS.none, cloth = ['e8dcc2', 'f0ece2', 'd7c39a', 'c8d0c4'][Math.floor(d[0] * 4)];
  const g = {
    model: P.folk, country: 'i', woman, age: clamp((P.age - 16) / 58), tall: 1, girth: clamp(0.015 + (P.girth || 0) * 0.09 + (P.belly || 0) * (woman ? 0.2 : 0.27), -0.07, 0.38),
    face: { nose: f.noseW, bridge: f.bridge, tip: f.noseP, jaw: f.jaw, chin: f.chinY, cheeks: f.cheek, brow: f.brow, lips: f.lips, mouth: f.mouthW, width: f.headW, length: f.headH, ears: d[1] * 2 - 1, lids: f.eyeY },
    skin: clamp(toneOf(P.tone.map(lin)) - 0.03, 0.36, 0.86), hair: hex(P.hairCol ?? 0x14100d), eyes: ['2b1608', '341c0a', '241307'][Math.floor(d[2] * 3)], grey: P.grey || 0,
    beard: { full: B[0], tash: B[1], len: B[2], chin: B[3] || 0 }, up: hex(P.top.c), down: M.robe ? hex(P.top.c) : hex(wound(P) ? (P.tone[0] << 16) | (P.tone[1] << 8) | P.tone[2] : P.low.c), cap: null, wears: { head: null, scarf: null, gloves: null, glasses: P.glasses ? 1 : d[3] > 0.955 && !P.uniform ? 2 : 0, pack: null }, bareHead: P.bareHead ?? (M.hat === 'helmet' && d[4] < 0.86),
    // (short sleeves as most here have them; a pattern: kind, how many to a picture's width, how wide, how strong; bare shins and sandals under a mundu)
    short: !!M.shirt && !P.uniform && (P.top.kind === 'half' || P.top.kind === 'tee' || P.top.kind === 'vee' || (P.top.kind === 'shirt' && d[9] < 0.4)), legs: wound(P), pat: (M.shirt || M.print) && !P.uniform ? PATTERN[P.top.pat] || null : null, up2: hex(P.top.c2 ?? P.top.c), sandal: ['1c1410', '2a1a10', '4a2c18'][Math.floor(d[1] * 3)],
  }; for (const k in g.face) g.face[k] = clamp((g.face[k] || 0) * 1.25, -1.5, 1.5);
  if (M.hat === 'cloth') g.cap = hex(P.scarf ?? 0x1c1c22); else if (P.uniform) g.cap = hex(new THREE.Color(P.low.c).multiplyScalar(0.6).getHex()); else if (P.folk === 'kurta') g.cap = ['f0ece2', 'e8dcc2', '23262c'][Math.floor(d[5] * 3)]; else if (M.hat === 'cap') g.cap = ['2b3a4a', '3a3128', 'e2ddd2', '7a3b28', '3f4a35'][Math.floor(d[5] * 5)];
  if (P.folk === 'hivis' || P.folk === 'medic') g.up = null;
  // (a thorthu, the thin cotton towel: wound round the head at work or by the older men, or about the neck; a cap for some of the young)
  if (!woman && !P.uniform && !P.cast && (!M.hat || g.bareHead)) { if (d[6] < (wound(P) ? 0.16 : P.age > 40 ? 0.05 : 0)) { g.wears.head = 'turban'; g.wears.headColour = cloth; } else if (P.age < 34 && d[6] > 0.93) { g.wears.head = 'cap'; g.wears.headColour = ['2b3a4a', '26282c', '7a3b28', 'e2ddd2'][Math.floor(d[7] * 4)]; } }
  if (!woman && !P.uniform && !P.cast && wound(P) && d[8] < 0.14) g.wears.scarf = cloth; if (P.wears) Object.assign(g.wears, P.wears); return g;
}
/** The cloth wound round them goes out with the belly and the seat, as Individual.js fattens what's under it. at: where the joints are */
export function stout(pos, at, g) {
  const a = pos.slice(), k = g.girth, waist = (at.Hips.y + at.Spine2.y) / 2 + 0.02, z0 = at.Spine.z + 0.015; if (Math.abs(k) < 0.004) return a;
  for (let i = 0; i < a.length; i += 3) { const y = a[i + 1], b = Math.exp(-(((y - waist) / 0.15) ** 2)), s = Math.exp(-(((y - at.Hips.y + 0.02) / 0.13) ** 2)), thigh = 0.42 * smooth(0.2, at.Hips.y - 0.1, y), q = k * Math.max(0.95 * b + (g.woman ? 0.95 : 0.6) * s, thigh), z = a[i + 2] - z0; a[i] *= 1 + q * 0.87; a[i + 2] = z0 + z * (1 + q * (z > 0 ? 1.25 * b + 0.52 : 0.35 * (1.25 * b + 0.5) + 0.5 * s)); }
  return a;
}

const legsOf = (p, names) => { const on = names.map((n) => /UpLeg|Leg$|Hips|^Spine$/.test(n)), J = p.geo.attributes.skinIndex, W = p.geo.attributes.skinWeight, o = new Uint8Array(p.n); for (let i = 0; i < p.n; i++) { let q = 0; for (let j = 0; j < 4; j++) if (on[J.getComponent(i, j)]) q += W.getComponent(i, j); o[i] = q > 0.6 ? 1 : 0; } return o; };
const SLEEVE = 0.68;
/** What a rider's drawn with, many at once (traffic/TrafficRenderer.js): one of them baked as they sit, everybody's own colours beside each (iUp, iDown, iSkin: attributes of each one drawn). about: whose model it is */
export function riderMaterial(m, kind, about) {
  const c = m.clone(), L = (q) => Math.max(0.012, q[0] * 0.2126 + q[1] * 0.7152 + q[2] * 0.0722), mean = { value: new THREE.Vector2(L(about.up), L(about.down || about.up)) }; c.normalMap = null; c.customProgramCacheKey = () => `rider ${kind}`;
  c.onBeforeCompile = (s) => {
    s.uniforms.uMean = mean; s.vertexShader = `attribute vec3 iUp; attribute vec3 iDown; attribute vec3 iSkin; varying vec3 vUp; varying vec3 vDown; varying vec3 vSk;\n${s.vertexShader}`.replace('#include <uv_vertex>', '#include <uv_vertex>\n vUp = iUp; vDown = iDown; vSk = iSkin;');
    s.fragmentShader = `uniform vec2 uMean; varying vec3 vUp; varying vec3 vDown; varying vec3 vSk;\n${s.fragmentShader}`.replace('#include <map_fragment>', `#include <map_fragment>
  { vec4 k = texture2D( roughnessMap, vRoughnessMapUv ); vec3 c = diffuseColor.rgb; float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
    ${kind === 'look' ? `float up = smoothstep( 0.6, 0.93, k.b ) * ( 1.0 - k.r ), down = smoothstep( 0.22, 0.45, k.b ) * ( 1.0 - up ) * ( 1.0 - k.r );
    c = mix( mix( mix( c, vDown * clamp( l / uMean.y, 0.3, 2.2 ), down ), vUp * clamp( l / uMean.x, 0.3, 1.7 ), up ), c * vSk, k.r );` : 'float cap = k.b; c = mix( c * mix( vSk, vec3( 1.0 ), k.r ), vUp * 0.5 * clamp( l * 3.0, 0.4, 1.4 ), cap );'}
    diffuseColor.rgb = c; }`);
  }; return c;
}
/** And whose colours those are, for P on somebody made from model b. */
export function riderSkin(b, P) { const to = tone(clamp(toneOf(P.tone.map(lin)) - 0.03, 0.36, 0.86)), was = tone(toneOf(b.about.skin)); return to.map((x, i) => clamp(x / was[i], 0.12, 1.7)); }
const FACE = ['blink', 'aa', 'ee', 'oo', 'pp', 'smile'], _I = new THREE.Matrix4(), HIPS = { m: 0.896, f: 0.924 }, NAME = { look: 'Folk', Head: 'Head', hair: 'Locks', hat: 'Hat', gear: 'Gear', glasses: 'Glasses' };
export class Folk {
  constructor(assets, manifest) { this.assets = assets; this.manifest = manifest; this.base = new Map(); this.want = new Map(); }
  has(k) { return this.base.has(k); }
  /** One of each kind there is to draw, for the shaders to be made of beforehand. */
  kinds(place) { const P = [person(11, { ...place, sex: 'm', age: 40, folk: 'clerk' }), person(12, { ...place, sex: 'm', age: 60, folk: 'uncle' }), person(13, { ...place, sex: 'm', age: 38, folk: 'guard', outfit: { top: 0xa08a5a, bottom: 0x8c7a52, role: 'police' } }), person(14, { ...place, sex: 'f', age: 30, folk: 'cardigan' }), person(15, { ...place, sex: 'f', age: 30, folk: 'hijab' })]; P[1].wears = { head: 'turban', headColour: 'f0ece2', glasses: 1 }; P[1].low = { kind: 'mundu', c: 0xf4f1e8, c2: 0xb08a30, pat: 'mundu', k: 0.5, fold: false }; return P; }
  /** Another one that's in, for who can't wait. */
  any(P) { const w = P.sex === 'f', veil = P.scarf !== undefined; if (P.uniform && !w && this.has('clerk')) return 'clerk'; const L = [...this.base.keys()].filter((k) => { const M = FOLK[k]; return !!M.woman === w && k !== 'guard' && k !== 'medic' && k !== 'patrol' && (!w || (M.hat === 'cloth') === veil) && (!wound(P) || M.mundu); }); return L.length ? L[Math.abs(P.seed | 0) % L.length] : null; }
  load(k) {
    if (!this.want.has(k)) this.want.set(k, this.assets.loadGLTF(modelUrl(this.manifest, `humans/folk/${k}.glb`), 4).then(async (g) => { const b = this._base(k, g.scene), T = new Set(); for (const p of Object.values(b.parts)) for (const t of Object.values(p.mat)) if (t?.isTexture) T.add(t); await this.upload?.(T); this.base.set(k, b); return b; }).catch((e) => { console.warn(`[people] ${k}:`, e.message); this.want.delete(k); return null; }));
    const b = this.base.get(k); if (b) b.used = performance.now(); return this.want.get(k);
  }
  // one of the models taken apart: its pieces as they stand, in metres, their bones by the skeleton all of its sex have
  _base(k, man) {
    if (this.assets.lite) man.traverse((o) => { const m = o.material; if (m?.normalMap) { m.normalMap.dispose(); m.normalMap = null; } });   // (on Low no relief: it's a third of their pictures)
    man.updateMatrixWorld(true); const S = {}, at = {}; let about = null; man.traverse((o) => { if (o.userData?.about) about = o.userData.about; if (o.isBone) at[o.name] = new V3().setFromMatrixPosition(o.matrixWorld); if (o.isSkinnedMesh) S[(o.material.name || '').replace(/\.\d+$/, '')] = o; });
    const f = !!FOLK[k].woman, dy = HIPS[f ? 'f' : 'm'] - at.Hips.y, names = S.look.skeleton.bones.map((b) => b.name), ref = this.names?.[f ? 'f' : 'm'] || ((this.names ||= {})[f ? 'f' : 'm'] = names), parts = {}; for (const n in at) at[n].y += dy;
    about = { ...about, face: Object.fromEntries(Object.entries(about.face).map(([n, p]) => [n, [p[0], p[1] + dy, p[2]]])) };
    for (const [kind, o] of Object.entries(S)) {
      const G = o.geometry, P = G.attributes.position, n = P.count, v = new V3(), to = (x, y, z) => o.applyBoneTransform(0, v.set(x, y, z)).applyMatrix4(o.matrixWorld).clone(), O = to(0, 0, 0), X = to(1, 0, 0).sub(O), Y = to(0, 1, 0).sub(O), Z = to(0, 0, 1).sub(O), M = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(O.x, O.y + dy, O.z), L = new THREE.Matrix3().setFromMatrix4(M);
      const pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) v.fromBufferAttribute(P, i).applyMatrix4(M).toArray(pos, i * 3);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); for (const a of ['normal', 'uv', 'uv1', 'color', 'tangent', 'skinWeight', '_face']) if (G.attributes[a]) g.setAttribute(a, G.attributes[a]); g.setIndex(G.index);
      { const N = o.skeleton.bones.map((b) => Math.max(0, ref.indexOf(b.name))), J = G.attributes.skinIndex, a = new Uint8Array(n * 4); for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) a[i * 4 + j] = N[J.getComponent(i, j)]; g.setAttribute('skinIndex', new THREE.BufferAttribute(a, 4)); }
      if (kind === 'look') { const on = ref.map((b) => /Hand/.test(b)), J = g.attributes.skinIndex, W = G.attributes.skinWeight, h = new Uint8Array(n); for (let i = 0; i < n; i++) { let q = 0; for (let j = 0; j < 4; j++) if (on[J.getComponent(i, j)]) q += W.getComponent(i, j); h[i] = Math.round(255 * smooth(0.35, 0.75, q)); } g.setAttribute('hand', new THREE.BufferAttribute(h, 1, true)); }
      const D = o.morphTargetDictionary, A = G.morphAttributes.position; if (A && D) { g.morphAttributes.position = FACE.filter((q) => D[q] !== undefined).map((q) => { const s = A[D[q]], a = new Float32Array(n * 3); for (let i = 0; i < n; i++) v.fromBufferAttribute(s, i).applyMatrix3(L).toArray(a, i * 3); const b = new THREE.BufferAttribute(a, 3); b.name = q; return b; });
        // (the brows: up, or with less than nothing drawn down and together, by where the model says they are)
        if (kind === 'Head' && about?.face?.brow) { const [bx, by, bz] = about.face.brow, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; if (z < bz - 0.05) continue; const e = (Math.abs(x) - bx * 0.72) / (bx * 0.62), h = y - by, w = Math.exp(-e * e) * (h > 0 ? Math.exp(-((h / 0.021) ** 2)) : Math.exp(-((h / 0.0085) ** 2))); if (w < 0.02) continue; a[i * 3] = Math.sign(x) * 0.0012 * w; a[i * 3 + 1] = 0.0062 * w * (1 - 0.25 * Math.max(-1, Math.min(1, e))); a[i * 3 + 2] = 0.0004 * w; } const q = new THREE.BufferAttribute(a, 3); q.name = 'brow'; g.morphAttributes.position.push(q); }
        g.morphTargetsRelative = true; }
      parts[kind] = { geo: g, pos, n, mat: o.material }; if (kind === 'look') { parts.look.limb = this._limbs(parts.look, ref, at); g.setAttribute('limb', new THREE.BufferAttribute(parts.look.limb, 3)); }
    }
    const up = {}; for (const o of S.look.skeleton.bones) up[o.name] = o.parent?.isBone ? o.parent.name : null; return { k, at, about, parts, names: ref, up, dy, held: 0, used: performance.now() };
  }
  // how far along the arm (shoulder 0, elbow 1, wrist 2; over 2.5) and the leg (hip 0, knee 1, ankle 2, toes 3; over 3) each point is, and how high above the ground
  _limbs(p, names, at) {
    const J = p.geo.attributes.skinIndex, W = p.geo.attributes.skinWeight, L = new Float32Array(p.n * 3), seg = {}, v = new V3(), d = new V3(), c = new V3(); for (const S of ['Left', 'Right']) { seg[S + 'Arm'] = [0, S + 'Arm', S + 'ForeArm', 0]; seg[S + 'ForeArm'] = [0, S + 'ForeArm', S + 'Hand', 1]; seg[S + 'UpLeg'] = [1, S + 'UpLeg', S + 'Leg', 0]; seg[S + 'Leg'] = [1, S + 'Leg', S + 'Foot', 1]; seg[S + 'Foot'] = [1, S + 'Foot', S + 'ToeBase', 2]; seg[S + 'ToeBase'] = [1, S + 'Foot', S + 'ToeBase', 2]; }
    for (let i = 0; i < p.n; i++) { const w = {}; for (let j = 0; j < 4; j++) { const q = W.getComponent(i, j); if (q > 0) { const n = names[J.getComponent(i, j)], k = /Hand/.test(n) ? n.replace(/Hand.*/, 'Hand') : n; w[k] = (w[k] || 0) + q; } } const [n] = Object.entries(w).sort((a, b) => b[1] - a[1])[0]; v.fromArray(p.pos, i * 3); L[i * 3 + 2] = v.y; if (/Hand$/.test(n)) { const S = v.x > 0 ? 'Left' : 'Right', q = at[S + 'ForeArm'], h = at[S + 'Hand']; d.subVectors(h, q); const t = c.copy(v).sub(q).dot(d) / d.lengthSq(); L[i * 3] = t < 1.05 && c.addScaledVector(d, -t).length() > 0.029 ? 0.798 : 0.82; continue; } /* (the end of a cuff goes with the hand: it's the sleeve's) */ const s = seg[n]; if (!s) continue;
      const a = at[s[1]], len = d.subVectors(at[s[2]], a).lengthSq(); let t = v.sub(a).dot(d) / len; if (s[3] === 2 && p.pos[i * 3 + 1] > a.y * 0.92) t = -1; else if (s[3] === 2) { const z = (p.pos[i * 3 + 2] - a.z) / ((at[s[2]].z - a.z) * 1.6); t = clamp(z, 0.02, 1); } else t = s[3] === 0 ? clamp(t, 0, 1) : clamp(t, 0, 0.99); L[i * 3 + s[0]] = t === -1 ? 1.99 / 3 : (s[3] + t) / (s[0] ? 3 : 2.5); }
    return L;
  }
  // a bare forearm, a bare shin: as thin as they are, not as the sleeve or the trouser leg round them
  _slim(a, p, at, g) {
    const L = p.limb, v = new V3(), d = new V3(), c = new V3(), k = 1 + g.girth * 0.5, w = g.woman ? 0.86 : 1, ARM = [[0, 0.056], [0.75, 0.049], [1, 0.042], [1.25, 0.044], [1.6, 0.036], [2, 0.0275]], LEG = [[0, 0.09], [0.8, 0.066], [1, 0.058], [1.3, 0.057], [1.7, 0.041], [2, 0.036]], r = (P, t) => { let i = 0; while (i < P.length - 2 && t > P[i + 1][0]) i++; const [x, y] = P[i], [X, Y] = P[i + 1]; return y + (Y - y) * smooth(x, X, t); };
    for (let i = 0; i < p.n; i++) for (const [o, on, from, P, A, B, C] of [[0, g.short, SLEEVE, ARM, 'Arm', 'ForeArm', 'Hand'], [1, g.legs, 0.5, LEG, 'UpLeg', 'Leg', 'Foot']]) {
      if (!on) continue; const t = L[i * 3 + o] * (o ? 3 : 2.5); if (t < from || t >= 2) continue; v.fromArray(a, i * 3); const S = v.x > 0 ? 'Left' : 'Right', j = t < 1 ? 0 : 1, s = at[S + (j ? B : A)]; d.copy(at[S + (j ? C : B)]).sub(s).normalize(); c.copy(s).addScaledVector(d, v.clone().sub(s).dot(d)); const q = v.sub(c), l = q.length(), m = r(P, t) * k * w, on2 = o ? 1 : smooth(from, from + 0.05, t); if (l > m) { q.multiplyScalar(1 + (m / l - 1) * on2); a[i * 3] = c.x + q.x; a[i * 3 + 1] = c.y + q.y; a[i * 3 + 2] = c.z + q.z; } }
  }
  // the skeleton all of one sex have, each bone turned as the one the movements were made on has it (people.json: rest), so those fit it as they are: the arms, the legs and the fingers along their own limbs, the palm
  // where the palm is, the shoulders where that one's are as it stands at ease
  rig(id, anims = this.anims) {
    if (this.rigs?.[id]) return this.rigs[id]; const f = id === 'fw', b = [...this.base.values()].find((q) => !!FOLK[q.k].woman === f); if (!b || !anims?.rest) return null;
    const R = anims.rest, at = b.at, Q = {}, Qt = THREE.Quaternion, q0 = (n) => new Qt().fromArray(R[n] || [0, 0, 0, 1]), dir = (a, c) => at[c].clone().sub(at[a]).normalize(), turn = (n, to) => { const v = R[n]; return new Qt().setFromUnitVectors(new V3(v[4], v[5], v[6]).normalize(), dir(n, to)); };
    const idle = (n) => ['Hips', 'Spine', 'Spine1', 'Spine2', n].reduce((a, k) => a.multiply(new Qt().fromArray(anims.clips.idle.bones[k], 0)), new Qt());
    for (const n of b.names) Q[n] = q0(n);
    for (const [S, sg] of [['Left', 1], ['Right', -1]]) {
      Q[S + 'Shoulder'] = new Qt().setFromAxisAngle(new V3(0, 0, 1), 0.1 * sg).multiply(idle(S + 'Shoulder'));
      for (const [k, c] of [['Arm', 'ForeArm'], ['ForeArm', 'Hand'], ['UpLeg', 'Leg'], ['Leg', 'Foot']]) Q[S + k] = turn(S + k, S + c).multiply(q0(S + k));
      const H = S + 'Hand', y = dir(H, H + 'Middle1'), up = dir(H + 'Pinky1', H + 'Index1'); up.addScaledVector(y, -up.dot(y)).normalize(); const palm = new V3().crossVectors(up, y).multiplyScalar(-sg); Q[H] = new Qt().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V3().crossVectors(y, palm), y, palm));
      const hand = Q[H].clone().multiply(q0(H).invert()); for (const F of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) for (let i = 1; i <= 3; i++) { const n = H + F + i, q = hand.clone().multiply(q0(n)), d = i < 3 ? dir(n, H + F + (i + 1)) : dir(H + F + 2, n); Q[n] = new Qt().setFromUnitVectors(new V3(0, 1, 0).applyQuaternion(q), d).multiply(q); }
    }
    const M = {}, W = {}; for (const n of b.names) { W[n] = new THREE.Matrix4().compose(at[n], Q[n], new V3(1, 1, 1)); M[n] = new THREE.Bone(); M[n].name = n; }
    const scene = new THREE.Group(); scene.name = id; let crown = 0; { const a = b.parts.Head.pos; for (let i = 1; i < a.length; i += 3) crown = Math.max(crown, a[i]); }
    for (const n of b.names) { const up = b.up[n], m = up ? W[up].clone().invert().multiply(W[n]) : W[n]; m.decompose(M[n].position, M[n].quaternion, M[n].scale); (up ? M[up] : scene).add(M[n]); }
    const top = new THREE.Bone(); top.name = 'HeadTop_End'; top.position.set(0, crown, at.Head.z).applyMatrix4(W.Head.clone().invert()); M.Head.add(top); M.Hips.userData.same = true;
    const names = [...b.names], inv = names.map((n) => W[n].clone().invert()), eye = at.LeftEye.clone().add(at.RightEye).multiplyScalar(0.5), r = { id, sex: f ? 'f' : 'm', model: { id: 'rig_' + id, sex: f ? 'f' : 'm', scene, clips: {} }, names, inv, eye, f: Math.abs(at.LeftEye.x), u: eye.y / 1.6, zc: at.Hips.z, turned: Q, at };
    r.sway = swayBones(r); for (const s of r.sway) { names.push(s.n); inv.push(new THREE.Matrix4().makeTranslation(-s.p.x, -s.p.y, -s.p.z)); } return ((this.rigs ||= {})[id] = r);
  }
  // their shape: the body, the head, the hair, what's cut to fit those. In steps, each a few thousandths of a second: one after another in pictures of their own when there's time (shape), all at once when there's none
  *shaping(k, g, under = null) {
    const b = this.base.get(k), { at, about } = b, F = about.face, A = {};
    const mould = moulder(F, g.face, at.Neck.y, g.girth), bones = { bones: b.names.map((name) => ({ name })) };
    for (const [kind, p] of Object.entries(b.parts)) {
      if (kind === 'hat' && g.bareHead) continue; yield; const a = A[kind] = p.pos.slice(), ear = p.geo.attributes._face, N = p.geo.attributes.normal;
      if (kind === 'look') { fatten({ geometry: p.geo, skeleton: bones }, { a, n: p.n }, at, g.girth, g.woman); if (g.short || g.legs) this._slim(a, p, at, g); if (under) { const L = b.legs ||= legsOf(p, b.names); for (let i = 0; i < p.n; i++) if (L[i] && p.pos[i * 3 + 1] > under[0] && p.pos[i * 3 + 1] < under[1]) { a[i * 3] *= 0.94; a[i * 3 + 2] = at.Hips.z + (a[i * 3 + 2] - at.Hips.z) * 0.94; } } } else for (let i = 0; i < p.n; i++) mould(a, i * 3, ear ? ear.getZ(i) : 0);
      if (kind === 'Head' && g.beard.len > 0.25) for (let i = 0; i < p.n; i++) { const B = g.beard, m = Math.max(B.full * ear.getY(i) * (B.chin ? smooth(0.35, 0.8, ear.getY(i)) : 1), B.tash * ear.getX(i) * 0.75); if (m > 0.05) { const d = 0.0075 * B.len * smooth(0.1, 0.8, m); a[i * 3] += N.getX(i) * d; a[i * 3 + 1] += N.getY(i) * d - 0.004 * B.len * m * (a[i * 3 + 1] < F.under[1] - 0.01 ? 1 : 0); a[i * 3 + 2] += N.getZ(i) * d; } }
    }
    yield; const worn = outfit(g, F, { body: A.look, head: A.Head, hair: A.hair }, at); if (worn.press) { yield; for (let i = 0; i < A.Head.length; i += 3) worn.press(A.Head, i); }
    return { A, worn };
  }
  _all(it) { for (;;) { const r = it.next(); if (r.done) return r.value; } }
  shape(k, g, under) { const it = this.shaping(k, g, under), step = () => { const r = it.next(); return r.done ? r.value : new Promise((ok) => setTimeout(ok, 6)).then(step); }; return (this._turn = (this._turn || Promise.resolve()).catch(() => null).then(step)); }
  /** Somebody made: { meshes on the skeleton, rigid (things on a bone), drop() }. names: the skeleton's bones, in order. */
  // (under: what's wound round them covers them from here up to there, m)
  make(k, g, skeleton, { names, turned }, shadow, under = null, shape = null) {
    const b = this.base.get(k), { at, about } = b, F = about.face, u = colours(about, g), veil = FOLK[k].hat === 'cloth' && g.cap, own = [], meshes = [], rigid = [], geos = {}; b.held++; b.used = performance.now();
    { const h = tone(g.skin); u.uFlesh.value.set(...h).multiplyScalar(0.86); if (g.short) u.uBareAt.value.x = SLEEVE / 2.5; if (g.legs) { u.uBareAt.value.y = 0.12; u.uBareAt.value.z = 1; } if (g.sandal) { const c = new THREE.Color(`#${g.sandal}`); u.uSandal.value.set(c.r, c.g, c.b); } if (g.pat) { u.uPat.value.set(...g.pat); const c = new THREE.Color(`#${g.up2}`); u.uUp2.value = dye(about.up, [c.r, c.g, c.b], 0.2, 14); } }
    if (veil && about.hair) { const c = new THREE.Color(`#${g.cap}`); u.uCards.value = dye(about.hair, [c.r * 0.8, c.g * 0.8, c.b * 0.8], 0.2, 14); u.uLight.value.y = Math.max(0.05, 2.4 * (c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722)); }   // (what's hair on the others is a scarf's fringe)
    const { A, worn } = shape || this._all(this.shaping(k, g, under));
    for (const [kind, p] of Object.entries(b.parts)) {
      const a = A[kind]; if (!a) continue; const geo = geos[kind] = new THREE.BufferGeometry(); for (const n in p.geo.attributes) if (n !== 'position') geo.setAttribute(n, p.geo.attributes[n]); geo.setAttribute('position', new THREE.BufferAttribute(a, 3)); geo.morphAttributes = p.geo.morphAttributes; geo.morphTargetsRelative = p.geo.morphTargetsRelative; let ix = p.geo.index;
      // (hair that would come through the hat: gone)
      if (kind === 'hair' && worn.rim) { const I = ix.array, keep = []; let zb = 0, zf = 0; for (let i = 2; i < A.Head.length; i += 3) { zb = Math.min(zb, A.Head[i]); zf = Math.max(zf, A.Head[i]); } for (let t = 0; t < I.length; t += 3) { const [p0, q, r] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], x = (a[p0] + a[q] + a[r]) / 3, y = (a[p0 + 1] + a[q + 1] + a[r + 1]) / 3, z = (a[p0 + 2] + a[q + 2] + a[r + 2]) / 3 - (zb + zf) / 2; if (y < worn.rim(Math.atan2(x, z)) - 0.004) keep.push(I[t], I[t + 1], I[t + 2]); } ix = new THREE.BufferAttribute(a.length / 3 > 65535 ? new Uint32Array(keep) : new Uint16Array(keep), 1); }
      if (kind === 'look' && under) { const I = ix.array, L = b.legs ||= legsOf(p, b.names), keep = []; for (let t = 0; t < I.length; t += 3) { const y = Math.max(p.pos[I[t] * 3 + 1], p.pos[I[t + 1] * 3 + 1], p.pos[I[t + 2] * 3 + 1]), y0 = Math.min(p.pos[I[t] * 3 + 1], p.pos[I[t + 1] * 3 + 1], p.pos[I[t + 2] * 3 + 1]); if (!(y0 > under[0] && y < under[1] && L[I[t]] && L[I[t + 1]] && L[I[t + 2]])) keep.push(I[t], I[t + 1], I[t + 2]); } ix = new THREE.BufferAttribute(new Uint16Array(keep), 1); }
      geo.setIndex(ix); let m = p.mat; if (kind === 'look' || kind === 'Head' || kind === 'hair') { m = personal(p.mat, kind, u); if (m.normalScale) m.normalScale.multiplyScalar(kind === 'Head' ? 0.8 + 1.1 * smooth(0.4, 1, g.age) : kind === 'look' ? 1.1 : 1); own.push(m); }
      const o = new THREE.SkinnedMesh(geo, m); o.name = NAME[kind] || kind; o.castShadow = !!shadow; o.receiveShadow = false; o.frustumCulled = false; o.bind(skeleton, _I); meshes.push(o);
    }
    for (const [m, bone, n] of [[worn.head, 'Head', 'Cap'], [worn.neck, 'Spine2', 'Towel'], [worn.back, 'Spine2', 'Pack']]) if (m) { m.name = n; m.castShadow = !!shadow; const q = turned?.[bone]; if (q) m.quaternion.copy(q).invert(); skeleton.bones[names.indexOf(bone)].add(m); rigid.push(m); }
    return { meshes, rigid, drop: () => {
      for (const m of rigid) { m.removeFromParent(); m.geometry.dispose(); } for (const m of own) m.dispose();
      for (const g2 of Object.values(geos)) { for (const n in g2.attributes) if (n !== 'position') delete g2.attributes[n]; g2.index = null; g2.dispose(); } b.held--; b.used = performance.now(); this._letGo();
    } };
  }
  // no more of them kept than so many: the ones nobody has been for a while go, their pictures with them
  _letGo() { const max = this.assets.lite ? 11 : 14; if (this.base.size <= max) return; const now = performance.now(), L = [...this.base.values()].filter((b) => !b.held && !CORE.includes(b.k) && now - b.used > 40000).sort((a, b) => a.used - b.used); while (L.length && this.base.size > max) { const b = L.shift(); this.base.delete(b.k); this.want.delete(b.k); for (const p of Object.values(b.parts)) { for (const t of Object.values(p.mat)) if (t?.isTexture) t.dispose(); p.mat.dispose(); p.geo.dispose(); } } }
}
