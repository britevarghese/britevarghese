// Where the land's own mesh makes way for the ground close by (WildView.js), which stands in its place: the same picture of what's open country tells both,
// so that every spot is drawn by one of them.
import * as THREE from 'three';
export const BAND = 14;   // m: how wide the far edge is over which the one gives way to the other
const none = new THREE.DataTexture(new Uint8Array(4), 1, 1); none.needsUpdate = true;
export const WILD = { uWildX: { value: none }, uWild: { value: new THREE.Vector4(0, 0, 0, 0) } };   // (x, z, how far round there)
/** A plain material (no shader of its own) that makes way too: the verge of an earth track on Low. */
export function makesWay(m) {
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, WILD); sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;'); sh.fragmentShader = 'varying vec3 vWp;\n' + WILD_HEAD + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + WILD_CUT); };
  m.customProgramCacheKey = () => 'klWay'; return m;
}
export const WILD_HEAD = 'uniform sampler2D uWildX; uniform vec4 uWild;\n', WILD_CUT = ` if (uWild.z > ${BAND + 2}.0 && distance(vWp.xz, uWild.xy) < uWild.z - ${BAND}.0 && texture2D(uWildX, (vWp.xz + 0.5) / 256.0).g > 0.36) discard;\n`;
