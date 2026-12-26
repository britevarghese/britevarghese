// Where a wheel is: on its spring, in its own arch. The body leans and noses about the ground under its middle and the wheels go with
// it - sideways too, and tilted as it is - and only move up and down the body's own upright, as far as the spring lets them.
// (Kept upright on a level frame while the body leaned, two wheels up on a kerb stood out of the bodywork as if they had come off.)
import * as THREE from 'three';
const _v = new THREE.Vector3(), _u = new THREE.Vector3();
// q: how the body is turned; rest: the hub in a car standing level; off: how high the ground under it is above the car's own
// height (null: no spring to go by, it stands as it was made); out: its place, in the frame q turns in
export function seatWheel(out, q, x, y, z, off, most = 0.14, least = -0.17) {
  _v.set(x, y, z).applyQuaternion(q); _u.set(0, 1, 0).applyQuaternion(q);
  const t = off == null ? 0 : Math.min(most, Math.max(least, (off + y + 0.07 * Math.hypot(_u.x, _u.z) - _v.y) / Math.max(0.5, _u.y)));   // (a tilted tyre stands on its shoulder)
  seatWheel.up = t; return out.copy(_v).addScaledVector(_u, t);   // (up: how far it's pushed up its spring)
}
