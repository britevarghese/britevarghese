// The opening in a wall that one walks in by. The walls of a town are merged by the thousand, with their doors and shop fronts painted on or standing before them; where the
// player comes up to one, whatever is drawn in the doorway - wall, painted front, door, the slope of the ground behind it - is left out, and the room that has been made ready
// inside shows through. It opens over a third of a second, speckled, not in one frame.
// And seen from inside: the street is drawn first, then its depth is wiped and the room drawn over it, so that nothing of the street shows but through the doorway.
import * as THREE from 'three';

export const HOLE = { uHoleO: { value: new THREE.Vector3() }, uHoleA: { value: new THREE.Vector4(1, 0, 0, 0) }, uHoleB: { value: new THREE.Vector4(0, 0, 0, 0) }, uHoleF: { value: new THREE.Vector4(0, 0, 0, 0) }, uHoleK: { value: 0 } };
const V = 'uniform vec3 uHoleO; varying vec3 vHoleP;\n', F = `uniform vec4 uHoleA; uniform vec4 uHoleB; uniform vec4 uHoleF; uniform float uHoleK; varying vec3 vHoleP;
bool holeAt() { if (uHoleK <= 0.0) return false; vec2 q = vec2(vHoleP.x * uHoleA.x - vHoleP.z * uHoleA.y, vHoleP.x * uHoleA.y + vHoleP.z * uHoleA.x);
  bool d = abs(q.x) < uHoleB.x && abs(q.y) < uHoleB.w && vHoleP.y > uHoleB.y && vHoleP.y < uHoleB.z;
#ifdef HOLE_GROUND
  d = abs(q.x - uHoleF.x) < uHoleF.z && abs(q.y - uHoleF.y) < uHoleF.w && vHoleP.y > -0.4;
#endif
  return d && uHoleK > fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }
`;
/** This material leaves the doorway open (ground: all of the floor inside, where the hill comes up through it). WebGL only. */
export function opens(m, ground = false) {
  if (!m || m.userData.opens) return m; m.userData.opens = true; const was = m.onBeforeCompile, key = m.customProgramCacheKey; m.onBeforeCompile = function (sh, r) {
    was?.call(this, sh, r); Object.assign(sh.uniforms, HOLE);
    sh.vertexShader = V + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 hp = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n hp = instanceMatrix * hp;\n#endif\n vHoleP = mat3(modelMatrix) * hp.xyz + (modelMatrix[3].xyz - uHoleO); }');
    sh.fragmentShader = (ground ? '#define HOLE_GROUND\n' : '') + F + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (holeAt()) discard;');
  }; m.customProgramCacheKey = function () { return `${key ? key.call(this) : ''}|hole${ground ? 'G' : ''}`; }; m.needsUpdate = true; return m;
}
/** A shop street's walls (the two facades whose ground floor is shops): behind the painted fronts, near by, there's no wall: a shop's own room shows where its front opens. uv.y: eight storeys to the picture, the floor at 0 */
export function shopWall(m) {
  if (!m || m.userData.shopWall) return m; m.userData.shopWall = true; const was = m.onBeforeCompile, key = m.customProgramCacheKey; m.onBeforeCompile = function (sh, r) {
    was?.call(this, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (vMapUv.y > 0.0058 && vMapUv.y < 0.0951 && dot(vViewPosition, vViewPosition) < 4600.0) discard;');
  }; m.customProgramCacheKey = function () { return `${key ? key.call(this) : ''}|shops`; }; m.needsUpdate = true; return m;
}
/** Where it is. x, z, y: the foot of the doorway; angle: the building's, so that its x runs along the wall (turned a quarter where the wall runs along z); w, h: how wide and high;
 *  foot: the building's own floor in that frame: [middle along, middle in, half along, half in]. */
export function cut({ x, y, z, cos, sin, w, h, deep = 0.75, foot }) { HOLE.uHoleO.value.set(x, y, z); HOLE.uHoleA.value.set(cos, sin, 0, 0); HOLE.uHoleB.value.set(w / 2, -0.02, h, deep); HOLE.uHoleF.value.set(...foot); }
export const openTo = (k) => { HOLE.uHoleK.value = k; };

/** What wipes the depth between the street and the room: a sheet over the whole picture that leaves "nothing here yet" behind - but for the doorway itself, through which the
 *  street is seen with all that's before and behind there (the overhead wires, drawn last of all, were in front of the houses). */
export function wiper() {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uInv: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() }, uHoleO: HOLE.uHoleO, uHoleA: HOLE.uHoleA, uHoleB: HOLE.uHoleB },
    vertexShader: 'varying vec2 vQ; void main() { vQ = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }', fragmentShader: `uniform mat4 uInv; uniform vec3 uEye; uniform vec3 uHoleO; uniform vec4 uHoleA; uniform vec4 uHoleB; varying vec2 vQ;
void main() { vec4 f = uInv * vec4(vQ, 0.5, 1.0); vec3 d = f.xyz / f.w, o = uEye - uHoleO; float a = o.x * uHoleA.y + o.z * uHoleA.x, b = d.x * uHoleA.y + d.z * uHoleA.x, t = -a / b;
  if (t > 0.0) { vec3 h = o + d * t; if (abs(h.x * uHoleA.x - h.z * uHoleA.y) < uHoleB.x && h.y > 0.0 && h.y < uHoleB.z) discard; } gl_FragColor = vec4(0.0); }`, depthFunc: THREE.AlwaysDepth, depthWrite: true, colorWrite: false })); m.frustumCulled = false; m.renderOrder = 900; m.name = 'doorway wiper'; m.visible = false; return m;
}
