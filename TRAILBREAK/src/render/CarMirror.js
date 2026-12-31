// What our own car mirrors ('high' graphics and up; the rays from 'ultra'), ray by ray off its real shape. Its paint, glass and chrome had a small picture of the world round it for a mirror (render/Probe.js),
// as if all it shows were endlessly far off: a door's foot showed the same road as its top, and nothing of the car itself. Now each point's ray
//
//   meets the road where the road is, so that it runs in under the sills and bends with every panel;
//   and first is followed through the last picture drawn (render/Reflect.js, as the lakes do), which has all that stands about it sharp and in its place, the car itself
//   too: its spoiler in its back window, its mirrors in its doors. Where the ray leaves that picture, the small one has it.
import * as THREE from 'three';
import { MIRROR, MIRROR_GLSL } from './Reflect.js';

/** The road under the car (its height at x, z: x * a + z * b + c; w: whether it is known), where the small picture was drawn from, and whether rays are followed through the last picture ('ultra' and up). */
export const CAR = { uRoad: { value: new THREE.Vector4(0, 0, 0, 0) }, uProbeAt: { value: new THREE.Vector3() }, uRays: { value: 0 } };

const LOOKED = 'vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );', AT = 'vec3 getIBLRadiance(';
const chunk = THREE.ShaderChunk.envmap_physical_pars_fragment;
if (chunk.includes(LOOKED) && chunk.includes(AT)) {
  THREE.ShaderChunk.envmap_physical_pars_fragment = chunk.replace(AT, `#if defined( CAR_MIRROR ) && defined( ENVMAP_TYPE_CUBE_UV )
  uniform vec4 uRoad;
  uniform vec3 uProbeAt;
  uniform float uRays;
  ${MIRROR_GLSL}
  vec3 carMirror( vec3 r, vec3 n, float rough ) {
    vec3 p = cameraPosition - vViewPosition * mat3( viewMatrix ), d = r;
    float high = p.y - uRoad.x * p.x - uRoad.y * p.z - uRoad.z, fall = uRoad.x * r.x + uRoad.y * r.z - r.y;
    if ( uRoad.w > 0.5 && fall > 0.015 ) d = normalize( p + r * min( max( high, 0.02 ) / fall, 60.0 ) - uProbeAt );
    vec3 got = textureCubeUV( envMap, envMapRotation * d, rough ).rgb * envMapIntensity;
    // (a rough surface smears what it mirrors: the small picture does that)
    if ( uRays > 0.5 && uMirror > 0.5 && rough < 0.3 ) { vec4 m = mirrored( p + n * 0.03, r, - 9.0 ); got = mix( got, m.rgb, m.a * ( 1.0 - smoothstep( 0.12, 0.3, rough ) ) ); }
    return got;
  }
  #endif
  ${AT}`).replace(LOOKED, `#ifdef CAR_MIRROR
        return carMirror( reflectVec, transformDirectionByInverseViewMatrix( normal, viewMatrix ), roughness );
      #endif
      ${LOOKED}`);
} else console.warn('car mirrors: three.js\'s environment chunk has changed; the small picture alone');

/** Whether a material is one that mirrors: paint, glass, chrome. (Seats, carpet, rubber and plastic as well had a shader each made for it, and the game took the longer to start.) */
export const shines = (m) => (m.clearcoat || 0) > 0.05 || ((m.roughness ?? 1) < 0.35 && !m.roughnessMap) || m.transparent && m.roughness < 0.35;

/** Material m mirrors so from now on (once; its shader is made anew). */
export function mirrorsWell(m) {
  if (m.defines?.CAR_MIRROR || !m.isMeshStandardMaterial) return; const was = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.defines = { ...m.defines, CAR_MIRROR: 1 }; const k = `${key.call(m)} mirrors the car`; m.onBeforeCompile = (sh, r) => { was.call(m, sh, r); Object.assign(sh.uniforms, MIRROR, CAR); }; m.customProgramCacheKey = () => k; m.needsUpdate = true;
}
