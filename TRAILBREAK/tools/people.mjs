// Makes the drivers to choose from and the people about the place (public/assets/driver/<id>.glb) out of the Microsoft
// Rocketbox avatar library (https://github.com/microsoft/Microsoft-Rocketbox, MIT): one skeleton with the names
// render/Person.js knows, every bone squared to the world as the person stands, the face's own bones given to the head but
// for the eyes, nine shapes of the face out of the library's 175 (SHAPES), the shine as roughness, what is skin, hair and
// which clothes marked for render/Looks.js to make each of them somebody of their own, all of it compressed.
//
//   npm i three@0.186 @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
//   node people.mjs <folder of the avatars' folders, each its .fbx files and textures together> <out folder> [id ...]
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { weld, prune, dedup, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

globalThis.window ??= globalThis; globalThis.self ??= globalThis;
globalThis.document ??= { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, set src(v) {} }) };
const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');
console.warn = () => {};

// the drivers to pick (game/Drivers.js), and the people about the place (game/Looks.js): the name of each one's avatar, and what
// of it is left out, or is one garment from neck to foot (robe)
export const PEOPLE = {
  tomas: 'Delivery_Male_01', walter: 'Male_Adult_05', marcus: 'Male_Adult_12', ravi: 'Wood_Male_01',
  kenji: 'Male_Adult_10', freya: 'Female_Adult_04', nina: 'Female_Adult_08', zoe: 'Female_Adult_12', amara: 'Business_Female_01',
  sawyer: 'Construction_Male_01', foreman: 'Construction_Male_02', fitter: 'Construction_Male_03', dungarees: 'Construction_Male_04', hivis: 'Construction_Male_08', engineer: 'Construction_Female_01',
  guard: 'Police_Male_01', warden: 'Security_Male_01', patrol: 'Security_Female_01', rescuer: 'Medical_Female_03', medic: 'Medical_Male_02',
  clerk: 'Business_Male_06', teacher: 'Business_Female_02', elder: 'Male_Adult_03', curls: 'Male_Adult_04', trader: 'Male_Adult_07', ponytail: 'Male_Adult_09', knit: 'Male_Adult_13', uncle: 'Male_Adult_14',
  kurta: 'Male_Adult_15', anorak: 'Male_Adult_17', hood: 'Male_Adult_18', sheikh: 'Male_Adult_19', hoodie: 'Male_Adult_20', keffiyeh: 'Male_Adult_21',
  aunt: 'Female_Adult_02', hijab: 'Female_Adult_06', cardigan: 'Female_Adult_09', abaya: 'Female_Adult_10', bun: 'Female_Adult_11', shawl: 'Female_Adult_14', longhair: 'Female_Adult_15',
};
const LEAVE = /^pistol$/, ROBE = new Set(['kurta', 'sheikh', 'keffiyeh', 'hijab', 'abaya']);
// (a cap that is part of the head, not a thing of its own; a veil round all but the face)
const BEARD = new Set(['tomas', 'walter', 'ravi', 'sawyer', 'guard', 'kurta', 'anorak', 'sheikh', 'keffiyeh', 'curls']);   // (who came with a beard)
const BARE = new Set(['bun', 'longhair']);                 // (whose legs are bare under a skirt, above their boots)
const HEM = { cardigan: 0.24 };                           // (m below the hips: a coat worn open, too like what is under it to be told from it)
const CAP = new Set(['tomas', 'ravi', 'guard', 'warden', 'kurta', 'anorak']), VEIL = new Set(['hijab']);
// the shapes of a face that are kept, each made of the library's own (how much of each): the lids shut; the mouth as it is for
// "ah", "ee", "oo" and with the lips together; glad, downcast, the brows up, and screwed up against the sun or an effort
const SHAPES = {
  blink: { AK_09_EyeBlinkLeft: 1, AK_10_EyeBlinkRight: 1 }, aa: { AA_VI_10_aa: 1 }, ee: { AA_VI_12_I: 1 }, oo: { AA_VI_14_U: 1 }, pp: { AA_VI_01_PP: 1 },
  smile: { AK_44_MouthSmileLeft: 0.9, AK_45_MouthSmileRight: 0.9, AK_07_CheekSquintLeft: 0.7, AK_08_CheekSquintRight: 0.7 },
  sad: { AK_30_MouthFrownLeft: 0.9, AK_31_MouthFrownRight: 0.9, AK_03_BrowInnerUp: 0.7 },
  up: { AK_03_BrowInnerUp: 0.8, AK_04_BrowOuterUpLeft: 0.9, AK_05_BrowOuterUpRight: 0.9, AK_21_EyeWideLeft: 0.5, AK_22_EyeWideRight: 0.5 },
  squint: { AK_01_BrowDownLeft: 0.9, AK_02_BrowDownRight: 0.9, AK_19_EyeSquintLeft: 0.9, AK_20_EyeSquintRight: 0.9, AK_50_NoseSneerLeft: 0.25, AK_51_NoseSneerRight: 0.25 },
};
const SKIN = 1024;                                      // px: the colour and normal maps

// their bones by the names the game has; whatever isn't here goes to the nearest one above it that is
const NAMES = { Pelvis: 'Hips', Spine: 'Spine', Spine1: 'Spine1', Spine2: 'Spine2', Neck: 'Neck', Head: 'Head', LEye: 'LeftEye', REye: 'RightEye' };
for (const [s, S] of [['L', 'Left'], ['R', 'Right']]) {
  Object.assign(NAMES, { [`${s}_Clavicle`]: `${S}Shoulder`, [`${s}_UpperArm`]: `${S}Arm`, [`${s}_Forearm`]: `${S}ForeArm`, [`${s}_Hand`]: `${S}Hand`, [`${s}_Thigh`]: `${S}UpLeg`, [`${s}_Calf`]: `${S}Leg`, [`${s}_Foot`]: `${S}Foot`, [`${s}_Toe0`]: `${S}ToeBase` });
  ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'].forEach((f, i) => ['', '1', '2'].forEach((j, k) => { NAMES[`${s}_Finger${i}${j}`] = `${S}Hand${f}${k + 1}`; }));
}
const ABOVE = (n) => {
  const S = /^(Left|Right)/.exec(n)?.[0], k = n.slice(S?.length || 0), f = /^Hand(\w+?)([123])$/.exec(k);
  if (f) return f[2] === '1' ? S + 'Hand' : `${S}Hand${f[1]}${f[2] - 1}`;
  return { Hips: null, Spine: 'Hips', Spine1: 'Spine', Spine2: 'Spine1', Neck: 'Spine2', Head: 'Neck', LeftEye: 'Head', RightEye: 'Head' }[n] !== undefined
    ? { Hips: null, Spine: 'Hips', Spine1: 'Spine', Spine2: 'Spine1', Neck: 'Spine2', Head: 'Neck', LeftEye: 'Head', RightEye: 'Head' }[n]
    : S + { Shoulder: '', Arm: 'Shoulder', ForeArm: 'Arm', Hand: 'ForeArm', UpLeg: '', Leg: 'UpLeg', Foot: 'Leg', ToeBase: 'Foot' }[k];
};
const parentOf = (n) => { const p = ABOVE(n); return p === 'Left' || p === 'Right' ? (n.endsWith('Shoulder') ? 'Spine2' : 'Hips') : p; };
const ORDER = []; { const add = (n) => { if (!n || ORDER.includes(n)) return; add(parentOf(n)); ORDER.push(n); }; Object.values(NAMES).forEach(add); }

/** A Targa picture (as these are: 24 or 32 bits, plain or run-length) as { w, h, px: RGBA }. */
function tga(file) {
  const b = fs.readFileSync(file), w = b.readUInt16LE(12), h = b.readUInt16LE(14), n = b[16] >> 3, up = !(b[17] & 0x20), px = Buffer.alloc(w * h * 4);
  let p = 18 + b[0], i = 0;
  const put = (q) => { const x = i % w, y = (i / w) | 0, o = ((up ? h - 1 - y : y) * w + x) * 4; px[o] = b[q + 2]; px[o + 1] = b[q + 1]; px[o + 2] = b[q]; px[o + 3] = n === 4 ? b[q + 3] : 255; i++; };
  if (b[2] === 2) for (; i < w * h; p += n) put(p);
  else if (b[2] === 10) while (i < w * h) { const c = b[p++], k = (c & 127) + 1; if (c & 128) { for (let j = 0; j < k; j++) put(p); p += n; } else for (let j = 0; j < k; j++, p += n) put(p); }
  else throw new Error(`${file}: Targa type ${b[2]}`);
  return { w, h, px };
}
const picture = (t) => sharp(t.px, { raw: { width: t.w, height: t.h, channels: 4 } });

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const LIN = Float32Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
const median = (L) => { if (!L.length) return [0, 0, 0]; return [0, 1, 2].map((k) => { const v = L.map((c) => c[k]).sort((a, b) => a - b); return v[v.length >> 1]; }); };
const luma = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;

/** Every texel of an n x n picture laid on by these corners (three a triangle): fn(index, a, b, c, wa, wb, wc). */
function lay(list, n, fn) {
  for (let t = 0; t < list.length; t += 3) {
    const [a, b, c] = [list[t], list[t + 1], list[t + 2]], X = [a, b, c].map((q) => q.uv[0] * n - 0.5), Y = [a, b, c].map((q) => q.uv[1] * n - 0.5), d = (Y[1] - Y[2]) * (X[0] - X[2]) + (X[2] - X[1]) * (Y[0] - Y[2]);
    if (Math.abs(d) < 1e-9) continue;
    for (let y = Math.floor(Math.min(...Y)) - 1; y <= Math.ceil(Math.max(...Y)) + 1; y++) for (let x = Math.floor(Math.min(...X)) - 1; x <= Math.ceil(Math.max(...X)) + 1; x++) {
      const u = ((Y[1] - Y[2]) * (x - X[2]) + (X[2] - X[1]) * (y - Y[2])) / d, v = ((Y[2] - Y[0]) * (x - X[2]) + (X[0] - X[2]) * (y - Y[2])) / d, w = 1 - u - v;
      // (a texel past its edge too, or the seams show)
      if (u < -0.35 || v < -0.35 || w < -0.35 || (Math.min(u, v, w) < 0 && Math.max(Math.abs(x - clamp(x, Math.min(...X), Math.max(...X))), Math.abs(y - clamp(y, Math.min(...Y), Math.max(...Y)))) > 1.5)) continue;
      fn(((y % n) + n) % n * n + ((x % n) + n) % n, a, b, c, u, v, w, Math.min(u, v, w) >= 0);
    }
  }
}

async function make(id, dir, out) {
  const name = PEOPLE[id], b = fs.readFileSync(path.join(dir, name, `${name}_facial.fbx`));
  const g = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '');
  g.updateMatrixWorld(true);
  let mesh = null; g.traverse((o) => { if (o.isSkinnedMesh && (!mesh || o.geometry.attributes.position.count > mesh.geometry.attributes.position.count)) mesh = o; });
  const G = mesh.geometry, P = G.attributes.position, N = G.attributes.normal, UV = G.attributes.uv, SI = G.attributes.skinIndex, SW = G.attributes.skinWeight, bones = mesh.skeleton.bones;

  // where the joints are, m, and which of ours each of theirs belongs to; and the marks of the face (theirs, by their own names)
  const short = (o) => o.name.replace(/^Bip01_?/, ''), at = {}, mark = {};
  g.traverse((o) => { if (!o.isBone) return; const p = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).multiplyScalar(0.01), n = NAMES[short(o)]; if (n) at[n] ??= p; else mark[short(o)] ??= p; });
  const missing = ORDER.filter((n) => !at[n]); if (missing.length) throw new Error(`${id}: no ${missing}`);
  const to = bones.map((o) => { for (let q = o; q; q = q.parent) if (q.isBone && NAMES[short(q)]) return ORDER.indexOf(NAMES[short(q)]); return ORDER.indexOf('Hips'); });

  // every corner as the person stands, m, and how far each shape of the face takes it
  const kinds = Object.keys(SHAPES), shapes = kinds.map((k) => Object.entries(SHAPES[k]).map(([n, w]) => { const e = Object.entries(mesh.morphTargetDictionary).find(([q]) => q.endsWith(n)); if (!e) throw new Error(`${id}: no shape ${n}`); return [G.morphAttributes.position[e[1]], w]; }));
  const v = new THREE.Vector3(), w = new THREE.Vector3(), u = new THREE.Vector3(), world = (q) => mesh.applyBoneTransform(world.i, q).applyMatrix4(mesh.matrixWorld);
  const C = [], Z = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    world.i = i; v.fromBufferAttribute(P, i); const p = world(w.copy(v)).clone(), n = world(u.fromBufferAttribute(N, i).add(v)).sub(p).normalize().clone();
    const D = shapes.map((S) => { let any = false; const d = v.clone(); for (const [m, k] of S) { u.fromBufferAttribute(m, i); if (u.lengthSq() > 1e-10) { any = true; d.addScaledVector(u, k); } } return any ? world(d).sub(p).multiplyScalar(0.01) : Z; });
    const sum = new Map(); for (let k = 0; k < 4; k++) { const x = SW.getComponent(i, k); if (x > 0) { const j = to[SI.getComponent(i, k)]; sum.set(j, (sum.get(j) || 0) + x); } }
    const top = [...sum].sort((a, c) => c[1] - a[1]), all = top.reduce((a, c) => a + c[1], 0) || 1;
    C.push({ p: p.multiplyScalar(0.01), n, D, uv: [UV.getX(i), 1 - UV.getY(i)], j: [0, 1, 2, 3].map((k) => top[k]?.[0] ?? 0), w: [0, 1, 2, 3].map((k) => (top[k] ? top[k][1] / all : 0)) });
  }
  const parts = {};
  for (const gr of G.groups) { const m = [].concat(mesh.material)[gr.materialIndex].name.replace(/^[^_]+_/, ''); if (LEAVE.test(m)) continue; for (let i = gr.start; i < gr.start + gr.count; i++) (parts[m] ||= []).push(C[i]); }
  const kept = Object.values(parts).flat(), low = Math.min(...kept.map((c) => c.p.y)); { const done = new Set(); for (const c of C) if (!done.has(c)) { c.p.y -= low; done.add(c); } } for (const L of [at, mark]) for (const p of Object.values(L)) p.y -= low;

  // --- as glTF
  const doc = new Document(), buf = doc.createBuffer(), webp = doc.createExtension(EXTTextureWebP).setRequired(true), scene = doc.createScene(id), root = doc.createNode(id); scene.addChild(root); void webp;
  const acc = (type, a, norm = false) => doc.createAccessor().setBuffer(buf).setType(type).setArray(a).setNormalized(norm);
  const node = {}; for (const n of ORDER) { const q = parentOf(n); node[n] = doc.createNode(n).setTranslation(at[n].clone().sub(q ? at[q] : new THREE.Vector3()).toArray()); (q ? node[q] : root).addChild(node[n]); }
  const skin = doc.createSkin(id).setSkeleton(node.Hips).setInverseBindMatrices(acc('MAT4', new Float32Array(ORDER.flatMap((n) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -at[n].x, -at[n].y, -at[n].z, 1])))); for (const n of ORDER) skin.addJoint(node[n]);
  const files = fs.readdirSync(path.join(dir, name)), tex = (part, k) => { const f = files.find((x) => new RegExp(`^[a-z0-9]+_${part}_${k}(_blue)?\\.tga$`).test(x)); return f && path.join(dir, name, f); };
  const image = (n, data) => doc.createTexture(n).setMimeType('image/webp').setImage(new Uint8Array(data));

  // what is what on the pictures of the head and the body: skin, hair, the clothes above and below
  const J = (n) => ORDER.indexOf(n), eye = at.LeftEye.clone().add(at.RightEye).multiplyScalar(0.5), M = 512, about = {}, mask = {};
  const heavy = (q) => ORDER[q.j[0]], headPic = tga(tex('head', 'color')), pick = (T, i, n) => { const x = Math.floor(((i % n) + 0.5) / n * T.w), y = Math.floor((((i / n) | 0) + 0.5) / n * T.h), o = (y * T.w + x) * 4; return [LIN[T.px[o]], LIN[T.px[o + 1]], LIN[T.px[o + 2]]]; };
  const near = (p, m, r, sx = 1, sy = 1, sz = 1) => (m ? Math.hypot((p.x - m.x) / sx, (p.y - m.y) / sy, (p.z - m.z) / sz) / r : 9), mouthL = mark.LMouthCorner, mouthR = mark.RMouthCorner, lip = mark.MUpperLip, under = mark.MBottomLip, nose = mark.MNose, jaw = mark.LMasseter;
  { // (his skin: the cheeks and the forehead's middle)
    const S = []; lay(parts.head, M, (i, a, b, c, wa, wb, wc, inside) => { if (!inside) return; const p = _pt(a, b, c, wa, wb, wc); if (near(p, mark.LCheek, 0.018) < 1 || near(p, mark.RCheek, 0.018) < 1 || near(p, nose, 0.016) < 1) S.push(pick(headPic, i, M)); });
    about.skin = median(S);
  }
  const off = (c, s) => Math.hypot(...[0, 1, 2].map((k) => Math.log((c[k] + 0.012) / (s[k] + 0.012)))) , hue = (c, s) => { const a = c[0] + c[1] + c[2] + 1e-4, b2 = s[0] + s[1] + s[2] + 1e-4; return Math.hypot(...[0, 1, 2].map((k) => c[k] / a - s[k] / b2)); };
  const hatted = parts.helmet || parts.hat || parts.keffiyeh;
  {
    const H = (mask.head = new Float32Array(M * M)), K = (mask.cap = new Float32Array(M * M)), hairs = [], caps = [], woman = /Female/.test(name);
    lay(parts.head, M, (i, a, b, c, wa, wb, wc) => {
      const p = _pt(a, b, c, wa, wb, wc), pic = pick(headPic, i, M);
      if (heavy(a).endsWith('Eye')) return;
      // (within the mouth: teeth, tongue, gums)
      const mid = mouthL.clone().lerp(mouthR, 0.5); if (p.z < lip.z - 0.016 && p.z > jaw.z - 0.055 && Math.abs(p.x) < 0.034 && Math.abs(p.y - mid.y) < 0.03) return;
      if (VEIL.has(id)) { const face = Math.hypot(p.x / 0.062, (p.y - (eye.y - 0.03)) / 0.085) < 1 && p.z > jaw.z - 0.05; const k = face && off(pic, about.skin) < 1.1 && hue(pic, about.skin) < 0.12 ? 0 : 1; if (!face || p.y < at.Neck.y + 0.02) { K[i] = Math.max(K[i], hue(pic, about.skin) > 0.1 ? k : 0); if (K[i]) caps.push(pic); return; } }
      if (p.y < at.Neck.y + 0.02) { if (p.z < at.Neck.z - 0.02) H[i] = Math.max(H[i], smooth(0.3, 0.62, off(pic, about.skin)) * smooth(0.03, 0.06, hue(pic, about.skin))); return; }          // (long hair, down the back)
      const skull = Math.max(smooth(eye.y + 0.028, eye.y + 0.05, p.y), smooth(jaw.z - 0.045, jaw.z - 0.065, p.z) * smooth(eye.y - 0.075, eye.y - 0.05, p.y));
      // (the forehead is skin till it is plainly not: only its shading, and all of it was combed over)
      const front = p.z > jaw.z - 0.012 && p.y > eye.y + 0.022 && p.y < eye.y + 0.078 && Math.abs(p.x) < 0.062;
      const brow = Math.min(near(p, mark.LOuterEyebrow.clone().lerp(mark.LInnerEyebrow, 0.45), 0.017, 1.5, 0.62, 2), near(p, mark.ROuterEyebrow.clone().lerp(mark.RInnerEyebrow, 0.45), 0.017, 1.5, 0.62, 2));
      const cap = CAP.has(id) && (p.y > eye.y + (id === 'kurta' ? 0.068 : 0.046) || (p.z < jaw.z - 0.045 && p.y > eye.y + (id === 'warden' || id === 'patrol' ? 0.032 : 0.008)) || (['warden', 'patrol', 'guard', 'ravi'].includes(id) && p.z > eye.z + 0.029 && p.y > eye.y + 0.016) || (['warden', 'patrol', 'guard'].includes(id) && p.z > jaw.z && p.y > eye.y + 0.031));
      if (cap) { const pale = { kurta: 0.1, guard: 0.04, ravi: 0.1 }[id] || 0; if (luma(pic) >= pale || pic[2] > pic[0] * 1.25) { const k = smooth(0.25, 0.5, off(pic, about.skin)); K[i] = Math.max(K[i], k); if (k > 0.6) caps.push(pic); return; } }
      const dark = Math.max(smooth(0.035, 0.07, hue(pic, about.skin)), smooth(0.34, 0.2, luma(pic) / luma(about.skin))), chin = !BEARD.has(id) ? 0 : dark * (near(p, mouthL.clone().lerp(mouthR, 0.5), 0.075, 1, 1, 1.2) < 1 && near(p, lip.clone().lerp(under, 0.5), 0.0125, 1.9, 1, 1.4) > 1 && p.y < nose.y - 0.003 ? 1 : 0), side = !BEARD.has(id) ? 0 : dark * (p.y < eye.y && p.z > jaw.z - 0.07 && p.z < jaw.z + 0.035 && Math.abs(p.x) > 0.045 ? 1 : 0);
      const soft = smooth(0.3, 0.62, off(pic, about.skin)), firm = soft + ((front ? smooth(0.62, 1.0, off(pic, about.skin)) * dark : soft) - soft) * smooth(eye.y + 0.072, eye.y + 0.06, p.y);
      // (a woman's hair, beside her face and behind it as far down as it goes; and all of it on top, whatever its colour there)
      const long = woman ? dark * Math.max(smooth(0.054, 0.062, Math.abs(p.x)) * smooth(0.85, 1.25, off(pic, about.skin)), smooth(jaw.z - 0.045, jaw.z - 0.06, p.z) * soft) : 0, crown = woman ? smooth(eye.y + 0.078, eye.y + 0.092, p.y) : 0;
      const k = Math.max(brow < 1 ? soft : 0, skull * firm, long, crown, Math.max(chin, side) * soft) * (luma(pic) < luma(about.skin) * 1.6 ? 1 : 0.8);
      H[i] = Math.max(H[i], k); if (k > 0.7 && skull > 0.7) hairs.push(pic);
    });
    about.scalp = median(hairs); if (caps.length > 200) about.cap = mean(caps);
  }
  {
    // (the skin of the body: what is his skin's hue, on the hands, the arms, the neck, the shins; the rest is worn)
    const B = (mask.skin = new Float32Array(M * M)), W = (mask.worn = new Float32Array(M * M)), pic = tga(tex('body', 'color')), hand = [], up = [], down = [], where = new Uint8Array(M * M), doubt = [], arm = [], foot = [];
    lay(parts.body, M, (i, a, b, c, wa, wb, wc, inside) => { if (inside && /Hand/.test(heavy(a)) && /Hand/.test(heavy(b))) hand.push(pick(pic, i, M)); });
    const palm = median(hand), bare = hand.length > 60 && hue(palm, about.skin) < 0.085 && off(palm, about.skin) < 1.35;
    // (whether their shins are bare: a skirt, or shorts)
    const shin = []; lay(parts.body, M, (i, a, b, c, wa, wb, wc, inside) => { if (!inside || !/^(Left|Right)Leg$/.test(heavy(a))) return; const p = _pt(a, b, c, wa, wb, wc); if (Math.abs(p.y - (at.LeftLeg.y + at.LeftFoot.y) / 2 - (BARE.has(id) ? 0.12 : 0)) < 0.06) shin.push(pick(pic, i, M)); });
    const legs = shin.length && ((hue(median(shin), about.skin) < 0.1 && off(median(shin), about.skin) < 1.3) || BARE.has(id)) ? 1 : 0; if (process.env.SAY) console.log(id, 'shins', shin.length && hue(median(shin), about.skin).toFixed(3), shin.length && off(median(shin), about.skin).toFixed(2)); about.legs = legs;
    lay(parts.body, M, (i, a, b, c, wa, wb, wc, inside) => {
      const n = heavy(wa > wb && wa > wc ? a : wb > wc ? b : c), p = _pt(a, b, c, wa, wb, wc), q = pick(pic, i, M);
      const may = /Hand/.test(n) ? 3 : /ForeArm|^(Left|Right)Arm|Neck|Head/.test(n) ? 1 : /Spine2|Shoulder/.test(n) && p.y > at.Neck.y - 0.13 ? 1 : /Leg$|Foot/.test(n) ? 1 : 0;
      const k = !may ? 0 : may === 3 && bare ? smooth(1.7, 1.2, off(q, palm)) : /Leg$/.test(n) ? BARE.has(id) ? smooth(0.16, 0.12, hue(q, about.skin)) * smooth(0.035, 0.07, luma(q)) : legs * smooth(0.12, 0.085, hue(q, about.skin)) * smooth(1.5, 1.15, off(q, about.skin)) : smooth(0.05 + 0.02 * may, 0.028 + 0.012 * may, hue(q, bare ? palm : about.skin)) * smooth(0.95, 0.65, off(q, bare ? palm : about.skin));
      const shoe = /Foot|Toe/.test(n) || p.y < 0.075, low2 = /UpLeg|Leg$/.test(n) || (n === 'Hips' && p.y < at.Hips.y + 0.03);
      if (bare && /Arm$|Hand/.test(n)) arm.push([i, q, p, n, inside]);
      B[i] = Math.max(B[i], k); where[i] = shoe ? 0 : low2 ? 1 : 2;
      // (about the hips it may be a jacket's hem or the top of the trousers, at the ankle the trousers' hem or a boot: by its colour, below)
      const maybe = k < 0.3 && (/Hips|UpLeg|^Spine$/.test(n) && p.y > at.Hips.y - 0.34 && p.y < at.Hips.y + 0.12 ? 1 : shoe && !/Toe/.test(n) && p.y > 0.035 && p.y < 0.24 ? 2 : 0); if (inside && /Toe/.test(n)) foot.push(q); if (maybe) doubt.push([i, q, maybe, p, inside]);
      else if (inside && k < 0.3 && !shoe) (low2 ? down : up).push(q);
    });
    if (bare) sleeves(arm, median(up), palm, about.skin, at, B, off);
    // (a tool belt hides where a joiner's shirt ends: at the waist, then)
    hems(doubt, median(up), median(down), foot.length ? median(foot) : null, at, where, off, !!parts.tools, HEM[id]);
    for (let i = 0; i < M * M; i++) W[i] = where[i] === 2 ? 1 : where[i] === 1 ? 0.5 : 0;
    // (a veil comes down over the shoulders: the same cloth as about the head)
    const veil = VEIL.has(id) ? (i) => { const c = pick(pic, i, M); return luma(c) > 0.3 && Math.max(...c) - Math.min(...c) < 0.16; } : () => false;
    about.bare = bare; about.hand = palm; about.up = mean(up); about.down = mean(down);
    if (ROBE.has(id)) { about.robe = true; for (let i = 0; i < M * M; i++) if (W[i]) W[i] = veil(i) ? 0.75 : 1; about.up = about.down = mean([...up, ...down]); }
  }
  if (parts.opacity) { const T = tga(tex('opacity', 'color')), L = []; lay(parts.opacity, 256, (i) => { const y = Math.floor((((i / 256) | 0) + 0.5) / 256 * T.h), x = Math.floor(((i % 256) + 0.5) / 256 * T.w); if (T.px[(y * T.w + x) * 4 + 3] > 128) L.push(pick(T, i, 256)); }); about.hair = mean(L); }

  // (their names say what they are: render/Belt.js lies on the `look`, the clothes and hands; `Head`; `hair`, lashes too)
  for (const [part, list] of Object.entries(parts)) {
    const title = { body: 'look', head: 'Head', opacity: 'hair', helmet: 'hat', hat: 'hat', keffiyeh: 'hat', tools: 'gear', equipment: 'gear', glasses: 'glasses' }[part], colour = tex(part === 'glasses' ? 'glasses_opacity' : part, 'color'), mat = doc.createMaterial(title).setMetallicFactor(0).setRoughnessFactor(1);
    if (!title || !colour) throw new Error(`${id}: ${part}?`);
    const c = tga(colour), size = title === 'hat' || title === 'gear' ? 512 : SKIN;
    if (title === 'hair' || title === 'glasses') {
      // (each strand's colour spread past its edge, or its outline is the picture's ground)
      if (title === 'hair') mat.setAlphaMode('MASK').setAlphaCutoff(0.42).setDoubleSided(true).setRoughnessFactor(0.62); else mat.setAlphaMode('BLEND').setDoubleSided(true).setRoughnessFactor(0.15);
      mat.setBaseColorTexture(image(title, await picture(c).resize(title === 'hair' ? SKIN : 256, title === 'hair' ? SKIN : 256).webp({ quality: 88, alphaQuality: 92 }).toBuffer()));
    } else {
      mat.setBaseColorTexture(image(`${part}`, await picture(c).removeAlpha().resize(size, size, { kernel: 'lanczos3' }).webp({ quality: part === 'head' ? 90 : 84 }).toBuffer()));
      const nm = tex(part, 'normal'), sp = tex(part, 'specular');
      if (nm) mat.setNormalTexture(image(`${part}_n`, await picture(tga(nm)).removeAlpha().resize(size, size).webp({ quality: 84 }).toBuffer()));
      // what they had shining, as how smooth it is (skin 0.5 to 0.75; cloth 0.75 to 1); beside it (its red and blue, which a
      // roughness map has no use for) what is what: on the head the hair and a cap; on the body the skin, and what is worn above and below
      if (sp) {
        const s = await picture(tga(sp)).resize(M, M).raw().toBuffer(), rough = Buffer.alloc(M * M * 3), [a0, a1] = part === 'head' ? [0.78, 0.42] : [0.96, 0.45];
        for (let i = 0; i < M * M; i++) { const x = (s[i * 4] * 0.3 + s[i * 4 + 1] * 0.59 + s[i * 4 + 2] * 0.11) / 255; rough[i * 3] = part === 'head' ? 255 * mask.head[i] : part === 'body' ? 255 * mask.skin[i] : 0; rough[i * 3 + 1] = Math.round(255 * (a0 + (a1 - a0) * Math.min(1, x * 1.4))); rough[i * 3 + 2] = part === 'body' ? Math.round(255 * mask.worn[i]) : part === 'head' ? 255 * mask.cap[i] : 0; }
        mat.setMetallicRoughnessTexture(image(`${part}_r`, await sharp(rough, { raw: { width: M, height: M, channels: 3 } }).webp({ quality: 88, smartSubsample: true }).toBuffer()));
      }
    }
    const prim = doc.createPrimitive().setMaterial(mat)
      .setAttribute('POSITION', acc('VEC3', new Float32Array(list.flatMap((q) => q.p.toArray())))).setAttribute('NORMAL', acc('VEC3', new Float32Array(list.flatMap((q) => q.n.toArray())))).setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(list.flatMap((q) => q.uv))))
      .setAttribute('JOINTS_0', acc('VEC4', new Uint8Array(list.flatMap((q) => q.j)))).setAttribute('WEIGHTS_0', acc('VEC4', new Float32Array(list.flatMap((q) => q.w))));
    // on the head's corners: where a moustache grows, where a beard, how thin it is (the ears), and the eyes
    if (part === 'head') prim.setAttribute('_FACE', acc('VEC4', new Uint8Array(list.flatMap((q) => {
      const p = q.p, y = heavy(q).endsWith('Eye') ? 1 : 0, mid = mouthL.clone().lerp(mouthR, 0.5), wide = mouthL.x - mouthR.x;
      const tash = smooth(1.15, 0.75, near(p, new THREE.Vector3(0, (lip.y * 0.62 + nose.y * 0.38), lip.z), 0.0125, 0.62 * wide / 0.0125 * 1.05, 0.95, 3.2)) * smooth(nose.y - 0.004, nose.y - 0.012, p.y);
      // (its upper edge: from the corner of the mouth, along under the cheek, up to the ear)
      const line = mid.y + 0.004 + 0.052 * smooth(wide * 0.45, 0.066, Math.abs(p.x)), beard = smooth(line + 0.009, line - 0.007, p.y) * smooth(jaw.z - 0.078, jaw.z - 0.05, p.z) * smooth(at.Neck.y + 0.03, at.Neck.y + 0.058, p.y) * smooth(0.9, 1.3, near(p, lip.clone().lerp(under, 0.62), 0.0115, 1.0 * wide / 0.023, 1, 3)) * (Math.abs(p.x) < 0.028 && p.y > lip.y ? 0 : 1);
      const ear = smooth(0.066, 0.078, Math.abs(p.x)) * smooth(eye.y - 0.06, eye.y - 0.04, p.y) * smooth(eye.y + 0.05, eye.y + 0.03, p.y);
      return [y ? 0 : tash, y ? 0 : beard, y ? 0 : ear, y].map((x) => Math.round(255 * clamp(x)));
    })), true));
    const m = doc.createMesh(title).addPrimitive(prim);
    if (list.some((q) => q.D.some((d) => d.lengthSq() > 1e-9))) {
      kinds.forEach((k, i) => prim.addTarget(doc.createPrimitiveTarget(k).setAttribute('POSITION', acc('VEC3', new Float32Array(list.flatMap((q) => q.D[i].toArray()))))));
      m.setWeights(kinds.map(() => 0)).setExtras({ targetNames: kinds });
    }
    root.addChild(doc.createNode(title).setMesh(m).setSkin(skin));
  }
  // (where the mouth is on the picture of the face, to lay a moustache out by: the middle of the upper lip, half the mouth's
  // width, how far up the nose begins)
  // (on the face's own part of the picture: not the teeth's, nor the eyes')
  const uvAt = (m) => { let best = null, d = 1e9; for (const q of parts.head) { const e = q.p.distanceToSquared(m); if (e < d && q.n.z > 0.1 && !heavy(q).endsWith('Eye') && Math.abs(q.uv[0] - 0.5) < 0.25 && q.uv[1] < 0.6) { d = e; best = q; } } return best.uv; };
  { const a = uvAt(lip), l = uvAt(mouthL), r = uvAt(mouthR), n = uvAt(new THREE.Vector3(0, nose.y - 0.012, nose.z - 0.012)); about.mouth = [a[0], a[1], Math.abs(l[0] - r[0]) / 2, a[1] - n[1]];
    // (and the eyebrows: how far out their ends are, how high, and how far from there to the eyes)
    const o = uvAt(mark.LOuterEyebrow), m = uvAt(mark.LInnerEyebrow), e = uvAt(new THREE.Vector3(at.LeftEye.x, at.LeftEye.y - 0.012, at.LeftEye.z + 0.012)); about.brows = [Math.abs(o[0] - a[0]), (o[1] + m[1]) / 2, Math.abs(e[1] - (o[1] + m[1]) / 2), o[1] - m[1]]; }
  // what the game wants to know of them (render/Looks.js): their colours (linear), and where their face is, m
  const r3 = (x) => +x.toFixed(4), P3 = (p) => p && p.toArray().map(r3);
  root.setExtras({ about: { ...Object.fromEntries(Object.entries(about).map(([k, x]) => [k, Array.isArray(x) ? x.map(r3) : x])), woman: /Female/.test(name), hatted: !!hatted, face: { eye: P3(eye), brow: P3(mark.LOuterEyebrow), nose: P3(nose), lip: P3(lip), under: P3(under), corner: P3(mouthL), cheek: P3(mark.LCheek), jaw: P3(jaw) } } });
  await MeshoptEncoder.ready;
  await doc.transform(weld(), dedup(), prune({ keepLeaves: true, keepAttributes: true, keepExtras: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 10 }));
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder }), glb = await io.writeBinary(doc), top = Math.max(...kept.map((c) => c.p.y));
  fs.writeFileSync(path.join(out, `${id}.glb`), glb);
  if (process.env.MASKS) for (const [k, a] of Object.entries(mask)) await sharp(Buffer.from(a.map((x) => x * 255)), { raw: { width: M, height: M, channels: 1 } }).png().toFile(path.join(process.env.MASKS, `${id}-${k}.png`));
  console.log(`${id.padEnd(10)}${name.padEnd(22)} ${(glb.length / 1024).toFixed(0)} kB, ${kept.length / 3} triangles, ${top.toFixed(2)} m tall, ${Object.entries(parts).map(([k, l]) => `${k} ${l.length / 3}`).join(', ')}; skin ${about.skin.map((x) => x.toFixed(2))} hand ${about.bare ? 'bare' : 'gloved'} ${about.hand.map((x) => x.toFixed(2))} up ${about.up.map((x) => x.toFixed(2))} down ${about.down.map((x) => x.toFixed(2))}`);
}
/** Where the sleeves end, a line across each arm: cloth down to it, skin all the way from there (a watch and all). */
function sleeves(arm, U, palm, skin, at, B, off) {
  for (const S of ['Left', 'Right']) {
    const a = at[`${S}Arm`], d = at[`${S}Hand`].clone().sub(a), long = d.length(), t = (p) => p.clone().sub(a).dot(d) / long / long, mine = arm.filter(([, , , n]) => n.startsWith(S));
    const L = mine.filter(([, , , n, inside]) => inside && !/Hand/.test(n)).map(([, q, p]) => [t(p), clamp((Math.min(off(q, palm), off(q, skin)) - off(q, U)) * 1.4, -1, 1)]); let cut = 1.02, top = -1e9;
    for (let c = 0.1; c <= 1.03; c += 0.01) { let s = -0.05 * L.length * Math.abs(c - 1.02); for (const [x, v] of L) s += x < c ? v : -v; if (s > top) { top = s; cut = c; } }
    for (const [i, , p, n] of mine) if (!/Hand/.test(n)) B[i] = smooth(cut - 0.026, cut - 0.012, t(p)); else if (t(p) > cut) B[i] = Math.max(B[i], 0.999 * smooth(0.98, 1.03, t(p)));
  }
}

/**
 * Where the clothes above end over those below, and those below over the shoes: a line all the way round, at the height, direction by
 * direction, that has most of what is like the one above it and most of what is like the other below it. (Each point by its own colour
 * alone left a jacket's hem and the pockets of the trousers speckled with one another's.)
 */
function hems(doubt, U, D, F, at, where, off, belted, hem) {
  const best = (L, lo, hi, home, hold) => { let h = home, top = -1e9; for (let y = lo; y <= hi; y += 0.006) { let s = -hold * Math.abs(y - home) * (L.length + 40); for (const [q, v] of L) s += q > y ? v : -v; if (s > top) { top = s; h = y; } } return h; };
  const N = 20, side = (p) => ((Math.atan2(p.x - at.Hips.x, p.z - at.Hips.z) / (Math.PI * 2) + 1) % 1) * N, waist = at.Hips.y + (hem ? -hem : 0.03), unlike = !hem && !belted && off(U, D) > 0.3, all = [], by = Array.from({ length: N }, () => []);
  for (const [, q, m, p, inside] of doubt) if (m === 1 && inside) { const e = [p.y, clamp(off(q, D) - off(q, U), -1, 1)]; all.push(e); by[Math.floor(side(p)) % N].push(e); }
  const about = unlike ? best(all, at.Hips.y - 0.32, at.Hips.y + 0.1, waist, 0.4) : waist, cut = by.map((L) => (unlike ? best(L, about - 0.09, about + 0.09, about, 2.2) : waist));
  const mid = cut.map((h, i) => [cut[(i + N - 1) % N], h, cut[(i + 1) % N]].sort((a, b) => a - b)[1]), line = mid.map((h, i) => (mid[(i + N - 1) % N] + 2 * h + mid[(i + 1) % N]) / 4);
  const shoe = [-1, 1].map((s) => best(doubt.filter(([, , m, p, inside]) => m === 2 && inside && Math.sign(p.x) === s).map(([, q, , p]) => [p.y, off(q, D) < 0.6 ? 1 : -1]), 0.05, 0.24, 0.12, 0.6));
  // (trousers fall over a shoe any way they like: by their colours, if those are nothing like each other)
  const plain = F && off(F, D) > 0.8;
  for (const [i, q, m, p] of doubt) { if (m === 2) { if (plain ? off(q, D) < off(q, F) * 0.85 : p.y > shoe[p.x < 0 ? 0 : 1]) where[i] = 1; continue; } const a = side(p) + N - 0.5, k = Math.floor(a), f = a - k; where[i] = p.y > line[k % N] * (1 - f) + line[(k + 1) % N] * f ? 2 : 1; }
}

const mean = (L) => (L.length ? [0, 1, 2].map((k) => L.reduce((a, c) => a + c[k], 0) / L.length) : [0, 0, 0]);
const _pt = (a, b, c, u, v, w) => a.p.clone().multiplyScalar(u).addScaledVector(b.p, v).addScaledVector(c.p, w);

const [, , dir, out, ...ids] = process.argv;
if (!dir || !out) { console.error('people.mjs <avatars folder> <out folder> [id ...]'); process.exit(1); }
fs.mkdirSync(out, { recursive: true });
for (const id of ids.length ? ids : Object.keys(PEOPLE)) await make(id, dir, out);
