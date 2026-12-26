// Adds to public/assets/anims/people.json how the skeleton its movements were made on stands with nothing playing: each bone's
// turn in the world and which way the limb it moves points (the Ready Player Me skeleton: tools/import-anims.mjs). People on
// another skeleton have the movements carried over from it (player/Human.js, clipsFor).   node tools/anim-rest.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import * as THREE from 'three';
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready; const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(path.join(ROOT, 'public/assets/models/humans/pmariano.glb')), clean = (n) => n.replace(/^mixamorig\d*[:_]?/i, '').replace(/_\d+$/, '');
// (its bind pose: the one its body was made in, arms straight out)
const W = {}; for (const sk of doc.getRoot().listSkins()) { const ib = sk.getInverseBindMatrices(), el = []; sk.listJoints().forEach((j, i) => { const n = clean(j.getName()); if (!W[n]) W[n] = new THREE.Matrix4().fromArray(ib.getElement(i, el)).invert(); }); }
const child = {}; for (const S of ['Left', 'Right']) Object.assign(child, { [S + 'Shoulder']: S + 'Arm', [S + 'Arm']: S + 'ForeArm', [S + 'ForeArm']: S + 'Hand', [S + 'Hand']: S + 'HandMiddle1', [S + 'UpLeg']: S + 'Leg', [S + 'Leg']: S + 'Foot' });
const f = path.join(ROOT, 'public/assets/anims/people.json'), A = JSON.parse(fs.readFileSync(f, 'utf8')), rest = {}, q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Vector3(), r = (v) => +v.toFixed(5);
for (const b of Object.keys(A.clips.idle.bones)) { if (!W[b]) { console.log('no', b); continue; } W[b].decompose(p, q, s); rest[b] = q.toArray().map(r); if (child[b] && W[child[b]]) { c.setFromMatrixPosition(W[child[b]]).sub(p).normalize(); rest[b].push(...c.toArray().map(r)); } }
A.rest = rest; fs.writeFileSync(f, JSON.stringify(A)); for (const b of ['Hips', 'Spine', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'LeftUpLeg', 'LeftFoot', 'LeftHandIndex1']) console.log(b.padEnd(15), rest[b].join(' '));
