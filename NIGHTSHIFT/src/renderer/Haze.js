// The air between you and what you see. three's fog is one colour whichever way one looks and as thick in the sky as on the ground; the air over Kerala is bright toward a low sun and blue away from it, thick
// near the ground, and lies as mist over the paddy and between the hills at daybreak and after rain. three's own pieces of shader for it are put right here, before any material is made, for every material at once
// (WebGL; on WebGPU: NodeLook.hazeNode). AIR: read by all of them as it is - three hands plain lists of numbers on as they are, where it would copy a colour.
import * as THREE from 'three';
export const AIR = {
  sun: new Float32Array([0, 0, 0, 0]),       // what the haze adds toward the sun; w: how much of all this there is (0: three's plain fog)
  dir: new Float32Array([0, 1, 0, 900]),     // toward it; w: metres up for the haze to thin to a third
  mist: new Float32Array([0, 12, 0, 0]),     // the mist's floor (m over the sea), how deep it is, how thick, -
};
// the sky as wet ground mirrors it (Environment keeps it; the road's and the tracks' shaders read it): low down toward the sun, away from it, overhead; which way the sun is
export const SKYM = { uHorS: { value: new THREE.Color(0.5, 0.5, 0.5) }, uHorA: { value: new THREE.Color(0.5, 0.5, 0.5) }, uTop: { value: new THREE.Color(0.2, 0.3, 0.5) }, uSun2: { value: new THREE.Vector2(1, 0) } };
const PARS = '\n\tuniform vec4 airSun, airDir, airMist;\n\tvarying vec3 vAirW;';
export function installHaze() {
  const S = THREE.ShaderChunk; if (S.fog_pars_vertex.includes('vAirW')) return;
  S.fog_pars_vertex = S.fog_pars_vertex.replace('varying float vFogDepth;', 'varying float vFogDepth;\n\tvarying vec3 vAirW;');
  S.fog_vertex = S.fog_vertex.replace('vFogDepth = - mvPosition.z;', 'vFogDepth = - mvPosition.z;\n\tvAirW = mvPosition.xyz * mat3( viewMatrix );');
  S.fog_pars_fragment = S.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth;' + PARS);
  S.fog_fragment = `#ifdef USE_FOG
	vec3 airC = fogColor;
	#ifdef FOG_EXP2
	float fogFactor;
	if ( airSun.w > 0.0 ) {
		// (nothing to speak of within twenty metres, unless there's mist)
		float aS = dot( vAirW, vAirW ); fogFactor = 0.0;
		if ( aS > 484.0 || airMist.z > 0.0 ) {
			float aD = sqrt( aS ), aF = fogDensity * aD, aH = vAirW.y / airDir.w; if ( abs( aH ) > 0.02 ) { aH = clamp( aH, -1.0, 6.0 ); aF *= ( 1.0 - exp( - aH ) ) / aH; }
			float aO = aF * 0.35 + aF * aF * 0.6;
			if ( airMist.z > 0.0 ) { float mH = clamp( vAirW.y / airMist.y, -8.0, 30.0 ), mI = abs( mH ) < 0.01 ? 1.0 : ( 1.0 - exp( - mH ) ) / mH; aO += airMist.z * exp( - clamp( ( cameraPosition.y - airMist.x ) / airMist.y, -1.5, 20.0 ) ) * mI * max( 0.0, aD - 14.0 ); }
			fogFactor = 1.0 - exp( - aO );
			float aC = dot( vAirW, airDir.xyz ) / aD, aQ = max( 1.5776 - 1.52 * aC, 0.02 );
			airC += airSun.rgb * min( 1.1, 0.01956 * ( 1.0 + aC * aC ) / ( aQ * sqrt( aQ ) ) );
		}
	} else fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, airC, fogFactor );
#endif`;
  const U = { airSun: { value: AIR.sun }, airDir: { value: AIR.dir }, airMist: { value: AIR.mist } };
  Object.assign(THREE.UniformsLib.fog, U); for (const L of Object.values(THREE.ShaderLib)) if (L.uniforms?.fogColor) Object.assign(L.uniforms, { airSun: { value: AIR.sun }, airDir: { value: AIR.dir }, airMist: { value: AIR.mist } });
  // The light from all round: what has the surroundings' picture to go by (scene.environment) takes most of it from there - bright toward the sun's side, green from below - and only the rest from the plain
  // half-and-half light the leaves and the grass live on; with both in full every shade was lit twice
  S.lights_fragment_begin = S.lights_fragment_begin.replace('irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );', `#if defined( USE_ENVMAP ) && defined( STANDARD )
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal ) * ${HEMI_REST.toFixed(2)};
		#else
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		#endif`);
}
export const HEMI_REST = 0.3;

// The sun isn't a point: half a degree across, more with the haze round it, so a shadow is sharp at the foot of what throws it and softer the further off that is - a palm's crown lies on the road as blots with
// soft edges, its trunk's foot as a line. The shadow map can only be asked 'is anything before this?', so it's asked twice: whether something is right there, a narrow look, and whether something stands well
// off toward the sun (three metres and more), a wide one. Where the preset gives the shadows a softness of more than 1.5 (High and up); else as three has it.
export function installSoftSun() {
  const S = THREE.ShaderChunk, a = 'float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;\n\t\t\t\tshadow = ('; if (S.shadowmap_pars_fragment.includes('softSun') || !S.shadowmap_pars_fragment.includes(a)) return false;
  S.shadowmap_pars_fragment = S.shadowmap_pars_fragment.replace(a, `float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				if ( shadowRadius < 0.5 ) shadow = texture( shadowMap, vec3( shadowCoord.xy, shadowCoord.z ) ); /* (Low: one look) */
				else if ( shadowRadius > 1.5 ) { /* softSun */
					float near5 = 0.0, off5 = 0.0, wide = 0.0, zo = shadowCoord.z - 0.0076;
					for ( int k = 0; k < 4; k ++ ) { vec2 o = vogelDiskSample( k, 4, phi ) * texelSize.x * 1.15; near5 += texture( shadowMap, vec3( shadowCoord.xy + o, shadowCoord.z ) ); off5 += texture( shadowMap, vec3( shadowCoord.xy + o, zo ) ); }
					for ( int k = 0; k < 9; k ++ ) wide += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( k, 9, phi + 1.7 ) * texelSize.x * shadowRadius * 2.3, zo ) );
					float close = clamp( ( off5 - near5 ) * 0.25, 0.0, 1.0 ); shadow = min( 1.0 - close, wide / 9.0 );
				} else shadow = (`); return true;
}

