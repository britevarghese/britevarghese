// Grass and undergrowth beneath a car (render/Grass.js, render/Undergrowth.js).

/** What grows under a car goes no higher than its underside: the wheels press down only what they roll over, and through a low car's floor it stood
 * about its driver's feet. bellyAt(p, r): how high that is over what grows at p, r to each side, on the map; far up where no car stands. (All of a tuft
 * goes down that is any of it under the car: with only the half that was, it slanted up out of the floor.) */
export const BELLY_GLSL = `uniform vec4 uBody;   // where it stands (x, z) and which way it faces
uniform vec4 uBelly;  // half its width and length, its underside's height, how much that climbs to its nose
uniform float uLean;  // and to its left side
float bellyAt(vec2 p, float r) {
  vec2 d = p - uBody.xy; float f = dot(d, uBody.zw), l = d.x * uBody.w - d.y * uBody.z;
  return abs(f) < uBelly.y + r && abs(l) < uBelly.x + r ? uBelly.z - 0.07 + f * uBelly.w + l * uLean : 1e6;   // (and a little clear of it)
}`;

/** The same of a car (physics/Vehicle.js), for update(): out is written over and given back. */
export function bellyOf(car, out = {}) {
  const body = car.boxes[0], low = Math.min(...car.boxes.map((b) => b.c.y - b.h.y)), F = car.fwd, L = car.left, U = car.up, flat = Math.hypot(F.x, F.z);
  // (on its side or its roof nothing is under it but its body)
  if (U.y < 0.5 || flat < 0.3) return null;
  out.x = car.pos.x + F.x * body.c.z + U.x * low; out.z = car.pos.z + F.z * body.c.z + U.z * low; out.y = car.pos.y + F.y * body.c.z + U.y * low;
  out.fx = F.x / flat; out.fz = F.z / flat; out.hw = body.h.x; out.hl = body.h.z; out.pitch = F.y / flat; out.lean = L.y / Math.max(0.3, Math.hypot(L.x, L.z));
  return out;
}
