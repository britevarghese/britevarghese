// Makes the drivers to choose from (public/assets/driver/<id>.glb) out of the Microsoft Rocketbox avatar library
// (https://github.com/microsoft/Microsoft-Rocketbox, MIT): one skeleton with the names render/Person.js knows, every bone
// squared to the world as the person stands, the face's own bones given to the head but for the eyes, one shape for the
// blink (theirs), the shine as roughness, all of it compressed.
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

export const PEOPLE = {
  tomas: 'Delivery_Male_01', walter: 'Male_Adult_05', marcus: 'Male_Adult_12', ravi: 'Wood_Male_01',
  kenji: 'Male_Adult_10', freya: 'Female_Adult_04', nina: 'Female_Adult_08', zoe: 'Female_Adult_12', amara: 'Business_Female_01',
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

async function make(id, dir, out) {
  const name = PEOPLE[id], b = fs.readFileSync(path.join(dir, name, `${name}_facial.fbx`));
  const g = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '');
  g.updateMatrixWorld(true);
  let mesh = null; g.traverse((o) => { if (o.isSkinnedMesh && (!mesh || o.geometry.attributes.position.count > mesh.geometry.attributes.position.count)) mesh = o; });
  const G = mesh.geometry, P = G.attributes.position, N = G.attributes.normal, UV = G.attributes.uv, SI = G.attributes.skinIndex, SW = G.attributes.skinWeight, bones = mesh.skeleton.bones;

  // where the joints are, m, and which of ours each of theirs belongs to
  const short = (o) => o.name.replace(/^Bip01_?/, ''), at = {};
  g.traverse((o) => { if (o.isBone && NAMES[short(o)]) at[NAMES[short(o)]] ??= new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).multiplyScalar(0.01); });
  const missing = ORDER.filter((n) => !at[n]); if (missing.length) throw new Error(`${id}: no ${missing}`);
  const to = bones.map((o) => { for (let q = o; q; q = q.parent) if (q.isBone && NAMES[short(q)]) return ORDER.indexOf(NAMES[short(q)]); return ORDER.indexOf('Hips'); });

  // every corner as the person stands, m
  const blink = ['EyeBlinkLeft', 'EyeBlinkRight'].map((k) => G.morphAttributes.position[Object.entries(mesh.morphTargetDictionary).find(([n]) => n.endsWith(k))[1]]);
  const v = new THREE.Vector3(), w = new THREE.Vector3(), u = new THREE.Vector3(), world = (q) => mesh.applyBoneTransform(world.i, q).applyMatrix4(mesh.matrixWorld);
  const C = [];
  for (let i = 0; i < P.count; i++) {
    world.i = i; v.fromBufferAttribute(P, i); const p = world(w.copy(v)).clone(), n = world(u.fromBufferAttribute(N, i).add(v)).sub(p).normalize().clone();
    const d = v.clone(); for (const m of blink) d.add(u.fromBufferAttribute(m, i)); world(d).sub(p).multiplyScalar(0.01);
    const sum = new Map(); for (let k = 0; k < 4; k++) { const x = SW.getComponent(i, k); if (x > 0) { const j = to[SI.getComponent(i, k)]; sum.set(j, (sum.get(j) || 0) + x); } }
    const top = [...sum].sort((a, c) => c[1] - a[1]), all = top.reduce((a, c) => a + c[1], 0) || 1;
    C.push({ p: p.multiplyScalar(0.01), n, d, uv: [UV.getX(i), 1 - UV.getY(i)], j: [0, 1, 2, 3].map((k) => top[k]?.[0] ?? 0), w: [0, 1, 2, 3].map((k) => (top[k] ? top[k][1] / all : 0)) });
  }
  const low = Math.min(...C.map((c) => c.p.y)); for (const c of C) c.p.y -= low; for (const n of ORDER) at[n].y -= low;

  // --- as glTF
  const doc = new Document(), buf = doc.createBuffer(), webp = doc.createExtension(EXTTextureWebP).setRequired(true), scene = doc.createScene(id), root = doc.createNode(id); scene.addChild(root); void webp;
  const acc = (type, a) => doc.createAccessor().setBuffer(buf).setType(type).setArray(a);
  const node = {}; for (const n of ORDER) { const q = parentOf(n); node[n] = doc.createNode(n).setTranslation(at[n].clone().sub(q ? at[q] : new THREE.Vector3()).toArray()); (q ? node[q] : root).addChild(node[n]); }
  const skin = doc.createSkin(id).setSkeleton(node.Hips).setInverseBindMatrices(acc('MAT4', new Float32Array(ORDER.flatMap((n) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -at[n].x, -at[n].y, -at[n].z, 1])))); for (const n of ORDER) skin.addJoint(node[n]);
  const files = fs.readdirSync(path.join(dir, name)), tex = (k) => { const f = files.find((x) => x.endsWith(`_${k}.tga`)); return f && path.join(dir, name, f); };
  const image = (n, data) => doc.createTexture(n).setMimeType('image/webp').setImage(new Uint8Array(data));
  const parts = {};
  for (const gr of G.groups) { const m = [].concat(mesh.material)[gr.materialIndex].name.replace(/^[^_]+_/, ''); for (let i = gr.start; i < gr.start + gr.count; i++) (parts[m] ||= []).push(C[i]); }
  // (their names say what they are: render/Belt.js lies on the `look`, the clothes and hands; `Head`; `hair`, lashes too)
  for (const [part, list] of Object.entries(parts)) {
    const title = { body: 'look', head: 'Head', opacity: 'hair' }[part], colour = tex(`${part}_color`), mat = doc.createMaterial(title).setMetallicFactor(0).setRoughnessFactor(1);
    if (!title || !colour) throw new Error(`${id}: ${part}?`);
    const c = tga(colour);
    if (part === 'opacity') {
      // (each strand's colour spread past its edge, or its outline is the picture's ground)
      mat.setAlphaMode('MASK').setAlphaCutoff(0.42).setDoubleSided(true).setRoughnessFactor(0.62);
      mat.setBaseColorTexture(image('hair', await picture(c).resize(SKIN, SKIN).webp({ quality: 88, alphaQuality: 92 }).toBuffer()));
    } else {
      mat.setBaseColorTexture(image(`${part}`, await picture(c).removeAlpha().resize(SKIN, SKIN, { kernel: 'lanczos3' }).webp({ quality: part === 'head' ? 90 : 86 }).toBuffer()));
      mat.setNormalTexture(image(`${part}_n`, await picture(tga(tex(`${part}_normal`))).removeAlpha().resize(SKIN, SKIN).webp({ quality: 86 }).toBuffer()));
      // what they had shining, as how smooth it is (skin 0.5 to 0.75; cloth 0.75 to 1)
      const s = tga(tex(`${part}_specular`)), rough = Buffer.alloc(s.w * s.h * 3), [a0, a1] = part === 'head' ? [0.78, 0.42] : [0.96, 0.45];
      for (let i = 0; i < s.w * s.h; i++) { const x = (s.px[i * 4] * 0.3 + s.px[i * 4 + 1] * 0.59 + s.px[i * 4 + 2] * 0.11) / 255; rough[i * 3] = 255; rough[i * 3 + 1] = Math.round(255 * (a0 + (a1 - a0) * Math.min(1, x * 1.4))); rough[i * 3 + 2] = 0; }
      mat.setMetallicRoughnessTexture(image(`${part}_r`, await sharp(rough, { raw: { width: s.w, height: s.h, channels: 3 } }).resize(512, 512).webp({ quality: 80 }).toBuffer()));
    }
    const prim = doc.createPrimitive().setMaterial(mat)
      .setAttribute('POSITION', acc('VEC3', new Float32Array(list.flatMap((q) => q.p.toArray())))).setAttribute('NORMAL', acc('VEC3', new Float32Array(list.flatMap((q) => q.n.toArray())))).setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(list.flatMap((q) => q.uv))))
      .setAttribute('JOINTS_0', acc('VEC4', new Uint8Array(list.flatMap((q) => q.j)))).setAttribute('WEIGHTS_0', acc('VEC4', new Float32Array(list.flatMap((q) => q.w))));
    const m = doc.createMesh(title).addPrimitive(prim);
    if (list.some((q) => q.d.lengthSq() > 1e-9)) { prim.addTarget(doc.createPrimitiveTarget('blink').setAttribute('POSITION', acc('VEC3', new Float32Array(list.flatMap((q) => q.d.toArray()))))); m.setWeights([0]).setExtras({ targetNames: ['blink'] }); }
    root.addChild(doc.createNode(title).setMesh(m).setSkin(skin));
  }
  await MeshoptEncoder.ready;
  await doc.transform(weld(), dedup(), prune({ keepLeaves: true, keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 10 }));
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder }), glb = await io.writeBinary(doc), top = Math.max(...C.map((c) => c.p.y));
  fs.writeFileSync(path.join(out, `${id}.glb`), glb);
  console.log(`${id.padEnd(8)}${name.padEnd(20)} ${(glb.length / 1024).toFixed(0)} kB, ${P.count / 3} triangles, ${top.toFixed(2)} m tall, parts ${Object.entries(parts).map(([k, l]) => `${k} ${l.length / 3}`).join(', ')}; blink moves ${C.filter((c) => c.d.length() > 1e-4).length} corners, most ${(1000 * Math.max(...C.map((c) => c.d.length()))).toFixed(1)} mm`);
}

const [, , dir, out, ...ids] = process.argv;
if (!dir || !out) { console.error('people.mjs <avatars folder> <out folder> [id ...]'); process.exit(1); }
fs.mkdirSync(out, { recursive: true });
for (const id of ids.length ? ids : Object.keys(PEOPLE)) await make(id, dir, out);
