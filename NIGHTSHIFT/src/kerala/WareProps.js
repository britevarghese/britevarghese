// Things that stand about outside, made of the goods the shops sell (world/Wares.js, in few corners): the crates of vegetables and the plastic chairs before a shop, what's on a tea stall's counter and hangs from its
// roof. One geometry each: position, normal, colour, for a material with vertex colours.
import * as THREE from 'three';
import { liteWare } from '../world/Wares.js';
import '../world/WaresShop.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
/** L: [ware, which, x, y, z, turned, size]...; more: geometries to go with them (position, normal, colour) */
export function ofWares(L, more = []) {
  const G = more.map((g) => (g.index ? g.toNonIndexed() : g)); for (const [name, v, x, y, z, rot = 0, s = 1] of L) { const w = liteWare(name, v); _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, rot, 0)), _s.setScalar(s)); for (const g of [w.matte, w.shine]) if (g) { const c = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) c.setAttribute(k, g.attributes[k].clone()); G.push(c.applyMatrix4(_m)); } }
  let n = 0; for (const g of G) n += g.attributes.position.count; const out = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const to = new Float32Array(n * 3); let o = 0; for (const g of G) { to.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(to, 3)); } return out;
}
/** three crates of what grows here, one on two */
export const cratesGeometry = () => ofWares([['cratefull', 0, -0.29, 0, 0, 0.05], ['cratefull', 1, 0.29, 0, 0.02, -0.06], ['cratefull', 2, 0.03, 0.385, -0.01, 0.12, 0.96]]);
/** two chairs, for who has time */
export const chairsGeometry = () => ofWares([['chair', 0, -0.36, 0, 0, 0.12], ['chair', 2, 0.36, 0, 0, -0.16]]);
export const CHAIRS = [[-0.36, 0.12], [0.36, -0.16]];   // (along the wall, and turned: to sit on, player/Sit.js)
/** what a tea stall has out: the samovar, glasses, jars, packets on strings, bananas */
export const stallThings = () => [['samovar', 0, 0.72, 1.06, 0.9, 0.2, 0.9], ['tumblers', 0, 0.36, 1.06, 0.95, 0, 1], ...[0, 1, 2, 3, 4].map((i) => ['jar', (i * 3) % 8, -1.08 + i * 0.27, 1.06, 0.96, i]), ...[0, 1, 2, 3, 4, 5].map((i) => ['packets', (i * 2 + 1) % 7, -1.1 + i * 0.17 + (i > 2 ? 1.2 : 0), 1.42, 1.16, 0.2 * i]), ['bunch', 0, -0.1, 1.38, 1.22, 0.4, 0.9], ['bunch', 1, 0.16, 1.38, 1.28, 1.4, 0.85], ...[-0.45, -0.15, 0.15, 0.45].map((x, i) => ['jar', (i * 5 + 2) % 8, x, 1.86, -0.66, i])];
