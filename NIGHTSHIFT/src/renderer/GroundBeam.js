// The light a car throws on the road, where it has no real lamps of its own (traffic, rivals, other players): a layer
// lying on it, glowing. A flat one lay over a sloping road and sank under it where the road rose, its light ending
// there in a straight, hard edge right across the street. It lies on the road's own heights, a few rows of them.

// Where the picture is kept in full range before it's shown (there is a post chain), it lights what it lies on: so many times
// brighter than the night has it, dark tarmac still dark, the lines on it shining. Laid over it as a colour of its own,
// tarmac, paint and grass alike went one flat beige, and with a car or two close behind one's own stood in a fog of it.
// Without the chain there is no range for that: the plain layer, thinner.
import * as THREE from 'three';
export const roadLight = { hdr: false, gain: 11 };
export function lightRoad(m) {
  if (m.userData.hdr === roadLight.hdr) return; const hdr = m.userData.hdr = roadLight.hdr, C = (m.userData.lamp ||= m.color.clone());
  m.blending = hdr ? THREE.CustomBlending : THREE.AdditiveBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = THREE.DstColorFactor; m.blendDst = THREE.OneFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor;
  m.premultipliedAlpha = hdr; m.color.copy(C).multiplyScalar(hdr ? roadLight.gain : 0.6); m.needsUpdate = true;
}

// Heights of a beam's n rows, from z0 ahead of a car at (x, y, z) facing (sn, cs) and dz apart, above y. One row looked
// up a call, in turn (all of them for a car not seen before, or put somewhere else): a lookup costs, and above the
// car's own height a row hardly changes from one frame to the next
export function beamRows(r, n, z0, dz, x, y, z, sn, cs, ground) {
  const fresh = !r.h || Math.abs(r.x - x) + Math.abs(r.z - z) > 8;
  r.h ||= new Float32Array(n);
  r.x = x; r.z = z;
  if (!ground) return r.h;
  r.i = fresh ? 0 : ((r.i | 0) + 1) % n;
  for (let k = r.i, e = fresh ? n : k + 1; k < e; k++) {
    // (asked from the row before it, so on a flyover it's the deck and under one the street; past a wall's edge, a bank's
    // or a drain's the light goes on level)
    const d = z0 + k * dz, was = k ? r.h[k - 1] : 0, g = ground(x + sn * d, z + cs * d, y + was + 0.5) - y;
    r.h[k] = Math.abs(g - was) < dz * 0.3 + 0.1 ? g : was;
  }
  return r.h;
}
