// The drivers' models (game/Drivers.js; public/assets/driver/, their makers in its CREDITS.md): people to sit at the
// wheel, each on a skeleton with the same names, compressed with meshoptimizer (its decoder is in vendor/three/addons/libs),
// WebP textures. Loaded one by one as they are wanted (render/Person.js poses a copy in each truck), given eyelids where
// they came without (render/Face.js), a seat belt (render/Belt.js) and their own measurements; until one is here, or if
// he can't be had, a truck keeps the drawn driver (render/Driver.js).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { DRIVERS, driverId } from '../game/Drivers.js';
import { MODELS, isLook, modelOf, genes } from '../game/Looks.js';
import { prepare, individual, personal, colours } from './Individual.js';
import { addBlink, skinTones, tuckIn } from './Face.js';
import { beltGeometry } from './Belt.js';
import { fitModel } from './Pictures.js';

const loading = new Map(), loaded = new Map(), bases = new Map();
const KEEP = 8; let spare = [];                       // (models nobody about is made from just now, the longest so first: some kept, for those met next)

/** Whose assets a word asks for: a driver's (game/Drivers.js), or somebody's look (game/Looks.js). */
const named = (id) => (isLook(id) ? id : driverId(id));

/** A driver's loaded model { man (a scene to clone), build (his measurements), belt(side) (his seat belt's geometry, by the side the door is on: made when he first sits by one) }, or null. */
export const driverAssets = (id) => loaded.get(named(id)) || null;

/** Load a driver's model (resolves null when it can't be had). */
export function loadDriverAssets(id, base = '/assets/driver/') {
  const who = named(id);
  if (isLook(who)) return loadLook(who, base);
  if (!loading.has(who)) {
    loading.set(who, new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(base + DRIVERS[who].file).then(async ({ scene: man }) => {
      await fitModel(man, () => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(base + DRIVERS[who].file).then((g) => g.scene));
      // (every truck he drives shares these: TruckModel.dispose leaves them)
      man.traverse((o) => { if (o.geometry) o.geometry.userData.cached = true; });
      let shapes = false; man.traverse((o) => { shapes ||= !!o.geometry?.morphAttributes.position; });
      if (!shapes) { addBlink(man); skinTones(man); tuckIn(man); } else dressed(man);
      const belts = {}, got = { man, build: buildOf(man, shapes), belt: (side) => (belts[side] ||= beltGeometry(man, side)) };
      loaded.set(who, got);
      return got;
    }).catch((e) => { console.warn(`driver ${who}:`, e); loading.delete(who); return null; }));
  }
  return loading.get(who);
}

/** A driver as they came, in the materials everybody has: their own colours, but light on their skin and their eyes as on anyone's. */
function dressed(man) {
  const P = prepare(man); if (!P) return;
  const u = colours(P.about);
  man.traverse((o) => { if (o.isSkinnedMesh && /^(look|Head|hair)$/.test(o.material.name)) o.material = personal(o.material, o.material.name, u); });
}

/** One of the people about the place, made from their model (loaded once for all who are) as their look has them; let go of with dropLook. */
function loadLook(look, base) {
  if (loading.has(look)) { const L = loading.get(look); L.held++; return L.is; }
  const k = modelOf(look); spare = spare.filter((q) => q !== k);
  if (!bases.has(k)) bases.set(k, new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(base + MODELS[k].file).then(async ({ scene: man }) => { await fitModel(man, () => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(base + MODELS[k].file).then((g) => g.scene)); man.traverse((o) => { if (o.geometry) o.geometry.userData.cached = true; }); return { man, ...prepare(man) }; }).catch((e) => { console.warn(`person ${k}:`, e); bases.delete(k); return null; }));
  const L = { held: 1 };
  loading.set(look, L);
  L.is = bases.get(k).then((B) => {
    if (!B) { if (loading.get(look) === L) loading.delete(look); return null; }
    const g = genes(look), I = individual(B, g), b = buildOf(I.man, true), T = g.tall, belts = {}, build = { ...b, unit: T };
    for (const q of ['tall', 'eye', 'on', 'crown', 'back', 'skull', 'under', 'ankle', 'hand']) build[q] = b[q] * T;
    // (their hat is as high as their hair is, under a truck's roof)
    if (I.hatTop) build.crown = Math.max(build.crown, (I.hatTop - B.about.face.eye[1]) * T); build.lids = 0.17 - 0.09 * Math.max(-1, Math.min(1, g.face.lids));
    const got = { man: I.man, build, genes: g, model: B, belt: (side) => (belts[side] ||= beltGeometry(I.man, side)), dispose: I.dispose };
    // (let go of while they were being made)
    if (loading.get(look) !== L) { got.dispose(); return null; }
    loaded.set(look, got);
    return got;
  }).catch((e) => { console.warn(`person ${look}:`, e); if (loading.get(look) === L) loading.delete(look); return null; });
  return L.is;
}

/** Someone's model let go of (as often as it was asked for): theirs with the last of them, its pictures with the last of those made from it. */
export function dropLook(look) {
  const L = loading.get(look); if (!L || !L.is || --L.held > 0) return;
  loading.delete(look); const A = loaded.get(look), k = modelOf(look); loaded.delete(look); A?.dispose();
  if ([...loading.keys()].some((q) => isLook(q) && modelOf(q) === k)) return;
  if (A) pictures(A.model.man, (t) => t.dispose());
  // (and their files with the longest unused: the pictures of all of them at once would be half a gigabyte)
  spare.push(k); while (spare.length > KEEP) { const old = spare.shift(), B = bases.get(old); bases.delete(old); B?.then((b) => b && pictures(b.man, (t) => { t.dispose(); t.image?.close?.(); })); }
}

/** Each picture on a model, once. */
function pictures(man, each) { const all = new Set(); man.traverse((o) => { for (const t of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) if (o.material?.[t]) all.add(o.material[t]); }); for (const t of all) each(t); }

/**
 * A person's measurements, m, as they stand in their model: how tall; `eye` over the head's joint, `on` ahead of it; `crown`
 * the top of the hair or the hat over the eyes; `back` the seat's backrest behind the hip joints and `under` its cushion
 * below them (clothes and all, less what they give); the `skull` behind the head's joint; the `ankle` over the sole; the
 * `hand` from the wrist to the knuckles; `lids` how far shut they came (0 as wide as they go); `square`: every bone squared to the world.
 */
function buildOf(man, shapes) {
  man.updateMatrixWorld(true);
  const B = {}, V = [], v = new THREE.Vector3();
  man.traverse((o) => {
    if (o.isBone) B[o.name.replace(/_\d+$/, '')] ||= new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
    if (!o.isSkinnedMesh) return;
    for (let i = 0, P = o.geometry.attributes.position; i < P.count; i++) { o.applyBoneTransform(i, v.fromBufferAttribute(P, i)).applyMatrix4(o.matrixWorld); V.push(v.x, v.y, v.z); }
  });
  let y0 = Infinity, y1 = -Infinity;
  for (let i = 1; i < V.length; i += 3) { y0 = Math.min(y0, V[i]); y1 = Math.max(y1, V[i]); }
  // (the people came in metres; the first man, from elsewhere, not: he is 1.76 m)
  const tall = shapes ? y1 - y0 : 1.76, k = tall / (y1 - y0), hip = B.Hips;
  // (how far behind the line from the hips to the head, which lies along the backrest, his back or his skull is at a height)
  const line = (y) => hip.z + (B.Head.z - hip.z) * (y - hip.y) / (B.Head.y - hip.y);
  const behind = (y, half = 0.16, from = hip.z) => { let z = Infinity; for (let i = 0; i < V.length; i += 3) if (Math.abs(V[i + 1] - y) < 0.03 / k && Math.abs(V[i]) < half / k) z = Math.min(z, V[i + 2]); return (from - z) * k; };
  // (a skirt has few corners: none just there, as for most)
  const seat = behind(hip.y - 0.1 / k); let back = behind(hip.y); if (!Number.isFinite(back)) back = 0.12;
  for (let f = 0.1; f < 0.75; f += 0.05) { const y = hip.y + f * (B.Head.y - hip.y); back = Math.max(back, behind(y, 0.13, line(y))); }
  return {
    tall, eye: (B.LeftEye.y - B.Head.y) * k - 0.011, on: (B.LeftEye.z - B.Head.z) * k, crown: (y1 - B.LeftEye.y) * k + 0.011,
    back: back - 0.025, skull: behind(B.LeftEye.y, 0.1, B.Head.z), under: Number.isFinite(seat) ? Math.min(0.118, seat - 0.01) : 0.105, ankle: (B.LeftFoot.y - y0) * k,
    hand: B.LeftHand.distanceTo(B.LeftHandMiddle1) * k, lids: shapes ? 0.17 : 0, square: shapes,
  };
}
