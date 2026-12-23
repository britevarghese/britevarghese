// The drivers' models (game/Drivers.js; public/assets/driver/, their makers in its CREDITS.md): people to sit at the
// wheel, each on a skeleton with the same names, compressed with meshoptimizer (its decoder is in vendor/three/addons/libs),
// WebP textures. Loaded one by one as they are wanted (render/Person.js poses a copy in each truck), given eyelids where
// they came without (render/Face.js), a seat belt (render/Belt.js) and their own measurements; until one is here, or if
// he can't be had, a truck keeps the drawn driver (render/Driver.js).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { DRIVERS, driverId } from '../game/Drivers.js';
import { addBlink, skinTones, tuckIn } from './Face.js';
import { beltGeometry } from './Belt.js';

const loading = new Map(), loaded = new Map();

/** A driver's loaded model { man (a scene to clone), build (his measurements), belt(side) (his seat belt's geometry, by the side the door is on: made when he first sits by one) }, or null. */
export const driverAssets = (id) => loaded.get(driverId(id)) || null;

/** Load a driver's model (resolves null when it can't be had). */
export function loadDriverAssets(id, base = '/assets/driver/') {
  const who = driverId(id);
  if (!loading.has(who)) {
    loading.set(who, new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(base + DRIVERS[who].file).then(({ scene: man }) => {
      // (every truck he drives shares these: TruckModel.dispose leaves them)
      man.traverse((o) => { if (o.geometry) o.geometry.userData.cached = true; });
      let shapes = false; man.traverse((o) => { shapes ||= !!o.geometry?.morphAttributes.position; });
      if (!shapes) { addBlink(man); skinTones(man); tuckIn(man); }
      const belts = {}, got = { man, build: buildOf(man, shapes), belt: (side) => (belts[side] ||= beltGeometry(man, side)) };
      loaded.set(who, got);
      return got;
    }).catch((e) => { console.warn(`driver ${who}:`, e); loading.delete(who); return null; }));
  }
  return loading.get(who);
}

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
  let back = behind(hip.y);
  for (let f = 0.1; f < 0.75; f += 0.05) { const y = hip.y + f * (B.Head.y - hip.y); back = Math.max(back, behind(y, 0.13, line(y))); }
  return {
    tall, eye: (B.LeftEye.y - B.Head.y) * k - 0.011, on: (B.LeftEye.z - B.Head.z) * k, crown: (y1 - B.LeftEye.y) * k + 0.011,
    back: back - 0.025, skull: behind(B.LeftEye.y, 0.1, B.Head.z), under: Math.min(0.118, behind(hip.y - 0.1 / k) - 0.01), ankle: (B.LeftFoot.y - y0) * k,
    hand: B.LeftHand.distanceTo(B.LeftHandMiddle1) * k, lids: shapes ? 0.17 : 0, square: shapes,
  };
}
