// You, seen from near: what his pictures are too coarse to show. The threads of his shirt and of his jeans, the pores of his skin, laid over the relief of each piece in a small picture that repeats; and light goes a
// little way into skin and comes out red, as on the people in the street (Individual.js). WebGL only; on WebGPU he's as his pictures have him.
import * as THREE from 'three';

const N = 128, tile = (h) => {
  const d = new Uint8Array(N * N * 4), at = (x, y) => h(((x % N) + N) % N / N, ((y % N) + N) % N / N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = at(x + 1, y) - at(x - 1, y), dy = at(x, y + 1) - at(x, y - 1), l = Math.hypot(dx, dy, 0.5), o = (y * N + x) * 4; d[o] = 127.5 - 127.5 * dx / l; d[o + 1] = 127.5 - 127.5 * dy / l; d[o + 2] = 255 * Math.max(0, Math.min(1, at(x, y))); d[o + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
};
// (cotton: over and under, eight threads a side; denim: ribs that climb; skin: cells with a furrow between them)
const cotton = (u, v) => { const a = u * 8, b = v * 8, o = (Math.floor(a) + Math.floor(b)) % 2; return o ? Math.sin(Math.PI * (a % 1)) ** 0.7 * (0.75 + 0.25 * Math.sin(Math.PI * (b % 1))) : Math.sin(Math.PI * (b % 1)) ** 0.7 * (0.75 + 0.25 * Math.sin(Math.PI * (a % 1))); };
const denim = (u, v) => { const r = (u * 10 + v * 10) % 1, t = (v * 40 - u * 0) % 1; return Math.sin(Math.PI * r) ** 0.6 * (0.8 + 0.2 * Math.sin(Math.PI * t)); };
const CELL = Array.from({ length: 11 * 11 }, (_, i) => { const q = (k) => { const s = Math.sin((i + 1) * k) * 43758.5453; return s - Math.floor(s); }; return [((i % 11) + 0.15 + 0.7 * q(12.9898)) / 11, (Math.floor(i / 11) + 0.15 + 0.7 * q(78.233)) / 11]; });
const pores = (u, v) => { let a = 9, b = 9; for (const [x, y] of CELL) { let dx = Math.abs(u - x), dy = Math.abs(v - y); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); const e = Math.hypot(dx, dy); if (e < a) { b = a; a = e; } else if (e < b) b = e; } return Math.min(1, (b - a) * 11 * 1.6) ** 0.6; };

let T = null;
/** scene: the hero's model, as it was loaded: its materials take the detail. */
export function fineDetail(scene) {
  T ||= { cotton: tile(cotton), denim: tile(denim), pores: tile(pores) }; const done = new Set();
  scene.traverse((o) => { const m = o.material; if (!o.isMesh || !m || done.has(m)) return; done.add(m); const n = m.name || '';
    // (hair: every strand stands in the shade of the others: the sky on it is a fraction of what a smooth surface would give back. Without this black hair was grey at noon)
    const hair = /hair/i.test(n) && !/lash|brow/i.test(n); const grown = /grown/i.test(n); /* (the short tufts of the beard and the sides: as black as what's painted under them. Four times lighter, they lay on it as brown and grey blotches) */ if (hair) { m.customProgramCacheKey = () => (grown ? 'hero tufts' : 'hero hair'); m.onBeforeCompile = (s) => { if (grown) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= vec3( 0.27, 0.26, 0.25 );').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectSpecular *= 0.05; reflectedLight.directSpecular *= 0.03; reflectedLight.indirectDiffuse *= 0.8;'); else s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectSpecular *= 0.16; reflectedLight.directSpecular *= 0.1; reflectedLight.indirectDiffuse *= 0.7;'); }; return; }
    const cloth = /_look_/.test(n), skin = n === 'Head' || n === 'Body'; if (!cloth && !skin) return;
    const u = { uFineA: { value: cloth ? T.cotton : T.pores }, uFineB: { value: T.denim }, uFineK: { value: cloth ? new THREE.Vector4(92, 46, 0.32, 0.42) : new THREE.Vector4(n === 'Head' ? 26 : 34, n === 'Head' ? 26 : 34, 0.2, 0) } };
    m.customProgramCacheKey = () => `hero ${cloth ? 'cloth' : 'skin'}`;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u); const pars = 'uniform sampler2D uFineA; uniform sampler2D uFineB; uniform vec4 uFineK;\n vec3 fineP = vec3( 0.5, 0.5, 0.6 ); float fineS = 0.0;', nm = THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale; mapN.xy += ( fineP.xy * 2.0 - 1.0 ) * fineS;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${pars}\n${skin ? 'float heroSkin = 1.0;\n vec3 skinLight( float nl, vec3 irradiance, vec3 light ) { vec3 w = vec3( 0.26, 0.10, 0.05 ), k = clamp( ( nl + w ) / ( 1.0 + w ), 0.0, 1.0 ); return mix( irradiance, k * sqrt( k ) * light * vec3( 1.0, 0.98, 0.97 ), heroSkin ); }' : ''}`)
        .replace('#include <map_fragment>', cloth ? `#include <map_fragment>
  { bool shirt = vMapUv.x < 0.5; vec2 p = vMapUv * vec2( 2.0, 1.0 ); fineP = shirt ? texture2D( uFineA, p * uFineK.x ).xyz : texture2D( uFineB, p * uFineK.y ).xyz; fineS = shirt ? uFineK.z : uFineK.w; diffuseColor.rgb *= shirt ? 0.9 + 0.17 * fineP.z : 0.8 + 0.34 * fineP.z; }` : `#include <map_fragment>
  { fineP = texture2D( uFineA, vMapUv * uFineK.x ).xyz; fineS = uFineK.z; float l = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ); heroSkin = smoothstep( 0.03, 0.08, l ); diffuseColor.rgb *= 0.95 + 0.075 * fineP.z; }`)
        .replace('#include <normal_fragment_maps>', nm);
      if (skin) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n { float q = mix( 0.12, 1.0, heroSkin ); reflectedLight.indirectSpecular *= q; reflectedLight.directSpecular *= q; }');   /* (painted hair doesn't shine like a wet scalp) */
      if (skin) s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert(', 'reflectedLight.directDiffuse += skinLight( dot( geometryNormal, directLight.direction ), irradiance, directLight.color ) * BRDF_Lambert('));
    };
  });
}
