// WebGL renderer, scene, camera, sun and sky light, fog and shadows that follow the player; on 'high' and 'medium'
// graphics the frame goes through post-processing (render/Post.js: motion blur, bloom, a filmic grade).
import * as THREE from 'three';
import { Sky, LIGHT_DIR, MOON_DIR } from './Sky.js';
import { WEATHER_UNIFORMS } from './Weather.js';
import { CAR } from './CarMirror.js';
import { StillShade } from './StillShade.js';
import { LAND, Skyline } from './Unseen.js';
import { Asked } from './Asked.js';
import { Post, SATURATION } from './Post.js';
import { Probe } from './Probe.js';
import { dropPicture } from './Reflect.js';
import { deepRenderer } from './Depth.js';
import { drawnWith, atLeast, finer } from '../game/Quality.js';
import { compilePart, built, drawKinds, settled } from './Warm.js';

// The haze (every material's fog, replacing three.js's): the air between the camera and what it sees scatters light
// toward the eye (Beer-Lambert: a share 1 - exp(-optical depth) of the colour becomes the haze's), and the air thins
// with height (an exponential atmosphere, 300 m scale height above the sea): valleys are hazier than the hilltops,
// and looking down into one from a pass shows it so. Looking toward the sun the haze glows with it. The scene's
// FogExp2 density is the haze at sea level per metre; a plain Fog (the garage) keeps its near-far ramp.
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n\tvarying vec3 vFogView;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n\tvFogView = mvPosition.xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor;
  varying vec3 vFogView;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
  float fogAmount() {
    #ifdef FOG_EXP2
      vec3 w = (vec4(vFogView, 0.0) * viewMatrix).xyz;          // camera to point, in the world
      float k = w.y / 300.0;
      float along = abs(k) > 1e-3 ? (1.0 - exp(-k)) / k : 1.0;   // (the air thinning along the ray)
      return 1.0 - exp(-fogDensity * exp(-max(cameraPosition.y, -50.0) / 300.0) * length(w) * along);
    #else
      return smoothstep(fogNear, fogFar, -vFogView.z);
    #endif
  }
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  vec3 fogC = fogColor;
  #ifdef FOG_SUN
    float fogMu = max(dot(normalize(vFogView), directionalLights[0].direction), 0.0);
    fogC += directionalLights[0].color * (pow(fogMu, 10.0) * 0.07 + pow(fogMu, 3.0) * 0.012);
  #endif
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogC, fogAmount());
#endif`;
// (what is drawn solid into the post-processing's picture leaves in its alpha how much of its light comes straight from the lamps and the sun: the
// smallest shadows are of that alone, and what things shut out or send back is of the rest: render/Bounce.js. As 2 to 3: a leaf's or a blade's alpha, 0 to 1,
// is its own shape. The world's scene only, by its two suns: what is drawn elsewhere for its own shape needs its alpha as it is)
THREE.ShaderChunk.opaque_fragment += `
#if defined( OPAQUE ) && ! defined( TONE_MAPPING ) && ( defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG ) )
#if NUM_DIR_LIGHTS > 1
  gl_FragColor.a = 2.0 + clamp( dot( reflectedLight.directDiffuse + reflectedLight.directSpecular, vec3( 0.2126, 0.7152, 0.0722 ) ) / max( dot( outgoingLight, vec3( 0.2126, 0.7152, 0.0722 ) ), 1e-4 ), 0.0, 1.0 );
#endif
#endif`;
// The cars' lamps (the only spot lights): a headlamp isn't a bulb, it sends most of its light far down the road and little of it at what is close by; as light
// from a point, a bank or a tree ten metres ahead glared plain white and the road beyond was black. As if from a little behind the car: half as much
// at 5 m, two thirds at 10, nine tenths at 50
const SPOT_FALL = 'getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay )';
if (THREE.ShaderChunk.lights_pars_begin.includes(SPOT_FALL)) THREE.ShaderChunk.lights_pars_begin = THREE.ShaderChunk.lights_pars_begin.replace(SPOT_FALL, 'getDistanceAttenuation( lightDistance + 0.07 * spotLight.distance, spotLight.distance, spotLight.decay )');
else console.warn('lamps: three.js\'s light chunk has changed; their near light is as it was');
// (lit materials know the sun: the first directional light)
THREE.ShaderChunk.lights_pars_begin = THREE.ShaderChunk.lights_pars_begin + '\n#if NUM_DIR_LIGHTS > 0\n#define FOG_SUN\n#endif\n';

// The sun's shadow in two cascades: the wide map (the sun's own, 140 m across) and a near one (40 m across round what
// the camera follows, its texels under a third the size: the truck's shadow and the leaves' under it sharp), cast by a
// second sun that gives no light of its own. Where the near map covers, its shadow; faded into the wide one's at its
// edge. (Only where two directional lights cast shadows: the game's world; the garage's one sun is as it was.)
// On 'low' graphics the near map isn't drawn, and its sun says so with a shadow of no strength: the wide map alone,
// by the same shader (were the second sun to stop casting, every material's shader would be another one, compiled
// again as the level changed: see warm).
// (what lies past the far end of the sun's shadow camera is in no shade of its: three.js tells it by a depth over 1, which
// with the depth reversed, render/Depth.js, is one under 0. Missed, a wall 300 m off down the sun had a square of shade on it)
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replaceAll('frustumTest = inFrustum && shadowCoord.z <= 1.0;', 'frustumTest = inFrustum && shadowCoord.z <= 1.0 && shadowCoord.z >= 0.0;');
THREE.ShaderChunk.shadowmap_pars_fragment += `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
  // the sun is a disc, not a point: a shadow is sharp where the thing that casts it stands on the ground, and the softer the higher above it that is,
  // the crowns of a wood a blur on the road ('high' and up: the wide map's shadowRadius says how many points, 0 to 4 none). How high: whether the light
  // is still shut out so many metres up toward the sun, a few heights asked at once; then the shadow map looked at over as wide a disc as the sun's
  // light spreads from there
  float sunSoft( sampler2DShadow map, float bias, vec4 co, float perM, float texel, float count ) {
    #if defined( SHADOWMAP_TYPE_PCF )
    #ifdef USE_REVERSED_DEPTH_BUFFER
      const float UP = 1.0;
    #else
      const float UP = - 1.0;
    #endif
    vec3 p = co.xyz / co.w; p.z -= UP * bias;
    float phi = interleavedGradientNoise( gl_FragCoord.xy ) * 6.2832; const float M = 1.0 / 590.0;
    vec2 a = vec2( cos( phi ), sin( phi ) ), b = vec2( - a.y, a.x );
    float h = 0.15, o;
    o = 1.0 - 0.5 * ( textureLod( map, vec3( p.xy + a * 0.035 * perM, p.z + UP * 1.0 * M ), 0.0 ) + textureLod( map, vec3( p.xy - a * 0.035 * perM, p.z + UP * 1.0 * M ), 0.0 ) ); h += 1.6 * o;
    o = 1.0 - 0.5 * ( textureLod( map, vec3( p.xy + b * 0.12 * perM, p.z + UP * 3.5 * M ), 0.0 ) + textureLod( map, vec3( p.xy - b * 0.12 * perM, p.z + UP * 3.5 * M ), 0.0 ) ); h += 4.5 * o;
    o = 1.0 - 0.5 * ( textureLod( map, vec3( p.xy + ( a + b ) * 0.18 * perM, p.z + UP * 9.0 * M ), 0.0 ) + textureLod( map, vec3( p.xy - ( a + b ) * 0.18 * perM, p.z + UP * 9.0 * M ), 0.0 ) ); h += 9.0 * o;
    o = 1.0 - 0.5 * ( textureLod( map, vec3( p.xy + ( a - b ) * 0.3 * perM, p.z + UP * 20.0 * M ), 0.0 ) + textureLod( map, vec3( p.xy - ( a - b ) * 0.3 * perM, p.z + UP * 20.0 * M ), 0.0 ) ); h += 14.0 * o;
    float r = clamp( h * 0.02, 1.2 * texel / perM, 0.55 ), lit = 0.0;
    p.z += UP * r * 0.55 * M;                     // (over so wide a disc a slope would shade itself)
    int n = int( count );
    for ( int i = 0; i < 16; i ++ ) { if ( i >= n ) break; lit += textureLod( map, vec3( p.xy + vogelDiskSample( i, n, phi ) * r * perM, p.z ), 0.0 ); }
    return lit / count;
    #else
    return 1.0;
    #endif
  }
  float sunShadow() {
    vec3 p = vDirectionalShadowCoord[ 1 ].xyz / vDirectionalShadowCoord[ 1 ].w;
    float edge = max( abs( p.x - 0.5 ), abs( p.y - 0.5 ) ) * 2.0;
    bool inNear = directionalLightShadows[ 1 ].shadowIntensity > 0.0 && edge < 1.0 && p.z <= 1.0 && p.z >= 0.0;
    float wide = 1.0;
    #ifndef HARD_SHADE
    if ( directionalLightShadows[ 0 ].shadowRadius > 4.0 ) {
      float n = directionalLightShadows[ 0 ].shadowRadius;
      if ( !inNear || edge > 0.8 ) {
        vec3 q = vDirectionalShadowCoord[ 0 ].xyz / vDirectionalShadowCoord[ 0 ].w;
        if ( q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0 && q.z <= 1.0 && q.z >= 0.0 ) wide = mix( 1.0, sunSoft( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowBias, vDirectionalShadowCoord[ 0 ], 1.0 / 140.0, 1.0 / directionalLightShadows[ 0 ].shadowMapSize.x, n ), directionalLightShadows[ 0 ].shadowIntensity );
      }
      if ( !inNear ) return wide;
      return mix( sunSoft( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowBias, vDirectionalShadowCoord[ 1 ], 1.0 / 40.0, 1.0 / directionalLightShadows[ 1 ].shadowMapSize.x, n ), wide, smoothstep( 0.8, 1.0, edge ) );
    }
    #endif
    if ( !inNear || edge > 0.8 ) wide = getShadow( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, directionalLightShadows[ 0 ].shadowIntensity, directionalLightShadows[ 0 ].shadowBias, directionalLightShadows[ 0 ].shadowRadius, vDirectionalShadowCoord[ 0 ] );
    if ( !inNear ) return wide;
    float near = getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowIntensity, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] );
    return mix( near, wide, smoothstep( 0.8, 1.0, edge ) );
  }
#endif`;
const DIR_SHADOW = 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;';
const SUN_WAY = new THREE.Vector3();
const CASCADES = THREE.ShaderChunk.lights_fragment_begin.includes(DIR_SHADOW);
if (CASCADES) {
  THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(DIR_SHADOW, `
    #if ( UNROLLED_LOOP_INDEX == 0 ) && NUM_DIR_LIGHT_SHADOWS > 1
      directLight.color *= ( directLight.visible && receiveShadow ) ? sunShadow() : 1.0;
    #elif ( UNROLLED_LOOP_INDEX != 1 ) || NUM_DIR_LIGHT_SHADOWS < 2
      ${DIR_SHADOW}
    #endif`);
} else console.warn('shadows: three.js\'s light chunk has changed; one shadow cascade only');

/**
 * The graphics card reset under the game (a driver update or crash, a timeout): what the game freed once it was on the
 * card (textures', buffers' data) can't be put back, so once the context is back (or a few seconds on) the page loads
 * again, saying so; what's saved is kept (the career saves as it goes). Reset again within a minute, it doesn't go round
 * reloading: it says what to try.
 */
function watchContext(canvas) {
  const KEY = 'trailbreak.glReset', note = (text) => {
    let el = document.getElementById('gl-reset');
    if (!el) {
      el = document.createElement('div'); el.id = 'gl-reset';
      el.style.cssText = 'position:fixed;inset:auto 0 12%;margin:auto;width:max-content;max-width:80vw;padding:12px 18px;border-radius:10px;background:rgba(11,15,20,.92);color:#fff;font:600 15px system-ui;z-index:99999;text-align:center';
      document.body.appendChild(el);
    }
    el.textContent = text;
  };
  let reloading = false;
  const reload = () => { if (reloading) return; reloading = true; location.reload(); };
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    let last = 0;
    try { last = +sessionStorage.getItem(KEY) || 0; sessionStorage.setItem(KEY, String(Date.now())); } catch { /* no storage */ }
    if (Date.now() - last < 60000) { note('The graphics card keeps resetting: update its driver, or set Graphics lower in the settings, then reload'); return; }
    note('Windows reset the graphics card: TRAILBREAK is loading again, more gently');
    setTimeout(reload, 4000);
  });
  canvas.addEventListener('webglcontextrestored', () => { if (!document.getElementById('gl-reset')?.textContent.startsWith('The graphics card keeps')) reload(); });
}

/** What 'low' draws of the screen's pixels a side, step by step (setCoarse): the last is under a third of them all. */
export const COARSE = [0.85, 0.72, 0.62, 0.54];

/** The pixels a side of each face of the picture the player's truck reflects (render/Probe.js). */
const PROBE = { high: 128, ultra: 128, max: 256 };

/** How much wider the picture is exposed by day than at night. */
const EXPOSURE = 1.6;

export class Renderer {
  constructor(container) {
    this.renderer = deepRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.tabIndex = 0;
    watchContext(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.2, 9000);
    this.camera.position.set(0, 120, 0);

    this.sky = new Sky(this.scene);
    this.envOn = true;
    this.envAt = -1e9;
    this.scene.environmentIntensity = 0.75;
    this.fog = new THREE.FogExp2(0xc9d6e2, 0.00038 * 0.45);
    this.scene.fog = this.fog;

    this.hemi = new THREE.HemisphereLight(0xc5d6ee, 0x52503a, 0.8);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 10; sc.far = 600;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.05;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);
    // the near cascade's sun (no light: its colour stays black; added after the sun, so the sun stays the first)
    this.sunNear = new THREE.DirectionalLight(0x000000, 0);
    this.sunNear.castShadow = CASCADES;
    this.sunNear.shadow.mapSize.set(2048, 2048);
    const nc = this.sunNear.shadow.camera;
    nc.left = -20; nc.right = 20; nc.top = 20; nc.bottom = -20; nc.near = 10; nc.far = 600;
    this.sunNear.shadow.bias = -0.0003;
    this.sunNear.shadow.normalBias = 0.02;
    this.scene.add(this.sunNear);
    this.scene.add(this.sunNear.target);
    // (what stands still, its shadows kept: render/StillShade.js. In an open world, whose maps say what does: keepStill)
    this.still = new StillShade(this.renderer, this.scene); this.keeps = false;
    // (and our car's parts that its own body hides: render/Asked.js)
    this.asked = new Asked(this.renderer);
    this.focus = new THREE.Vector3();
    this.hour = 16.5;
    this.setTime(this.hour);
    // post-processing, where the browser can draw into floating-point targets; subject: the player's truck model (it
    // moves with the camera: the motion blur leaves it sharp; on 'high' it reflects the world round it, render/Probe.js)
    this.post = Post.supported(this.renderer) ? new Post(this.renderer) : null;
    this.postOn = !!this.post;
    this.probe = null;
    this.probeOn = !!this.post;
    this.subject = null;

    this.resize();
    addEventListener('resize', () => this.resize());
  }

  /**
   * A map's air: how thick the haze is (fog density) and how much of the sky is cloud (0.47 fair; lower, more cloud):
   * Kerala's humid hills are hazier and cloudier than Ashwood's.
   */
  setAtmosphere({ fog = 0.00038, cover = 0.47 } = {}) {
    // (the maps' haze was set for a squared-exponential fog; the haze above is plain exponential, which this makes
    // about as thick two kilometres out and clearer near to)
    this.fog.density = fog * 0.45;
    this.sky.uniforms.uCover.value = cover;
    this.sky.envDirty = true;
  }

  /**
   * The air where the camera is, every frame (world/OpenWorld.js airAt): the haze, the cloud, the share of the sun
   * that gets through it (the rest a flat light from the whole sky) and how much colour there is. The sky's light is
   * rendered again only when the cloud has changed enough to see.
   */
  setAir(a) {
    this.air = a;
    this.fog.density = a.fog * 0.45;
    if (Math.abs(this.sky.uniforms.uCover.value - a.cover) > 0.015) { this.sky.uniforms.uCover.value = a.cover; this.sky.envDirty = true; }
    this.applyAir();
    if (this.post) this.post.grade.material.uniforms.uSat.value = SATURATION * a.sat;
  }

  /** The air's share of the light, over what the time of day gives (setTime keeps it as the base). */
  applyAir() {
    const a = this.air, L = this.lightBase;
    if (!a || !L) return;
    this.sun.intensity = L.sun * a.sun;
    this.hemi.intensity = L.hemi * (1 + 0.6 * (1 - a.sun));
    // (the fog greyer under the cloud)
    const g = 1 - a.sun, c = this.fog.color.copy(L.fog), l = 0.3 * c.r + 0.55 * c.g + 0.15 * c.b;
    c.r += (l * 0.97 - c.r) * g * 0.8; c.g += (l - c.g) * g * 0.8; c.b += (l * 1.02 - c.b) * g * 0.8;
    this.renderer.setClearColor(c);
  }

  setTime(hour) {
    this.hour = hour;
    const s = this.sky.setTime(hour);
    this.sun.color.copy(s.sun);
    this.sun.intensity = s.sunI;
    this.moon = s.el < 1;
    if (this.moon) {
      // after dusk a cool moonlight from high in the south-west keeps the hills readable
      this.sun.color.set(0x9db4ff);
      this.sun.intensity = 1.9 * Math.min(1, (1 - s.el) / 6);
    }
    this.hemi.color.copy(s.hemiSky);
    this.hemi.groundColor.copy(s.hemiGround);
    // the sky's environment map gives most of the sky light; the hemisphere light keeps the shadows from going black
    this.hemi.intensity = s.hemiI * (this.envOn ? 0.45 : 1) * (this.moon ? 1 + 0.9 * Math.min(1, (1 - s.el) / 6) : 1);      // (and the moon's from the whole sky)
    // by day the picture is exposed for the land in the sun, which is far brighter than the sky behind it: a white wall
    // some three times the haze at the horizon. (It was half as bright again at most, the sky too bright for it, and in
    // broad daylight the ground, the woods and the hills were murky under a bright sky.) From sunset on it goes over to
    // the night's, which is as it was
    const day = Math.min(1, Math.max(0, (s.el + 8) / 16)), skyGain = 1 / (1 + (EXPOSURE - 1) * day);
    this.exposure = 1 / skyGain; this.el = s.el;
    this.renderer.toneMappingExposure = this.exposure * this.wide();   // ('low': no post-processing)
    if (this.post) { const g = this.post.grade.material.uniforms; g.uExposure.value = this.exposure; g.uAdapt.value = 0.45 * Math.max(day, 0.3); }        // (and at night a little, as eyes grow used to the dark)
    this.sky.uniforms.uGain.value = skyGain;
    this.fog.color.copy(s.fog).multiplyScalar(this.sky.uniforms.uGain.value);
    this.renderer.setClearColor(this.fog.color);
    this.night = s.el < 2;
    this.dark = Math.min(1, Math.max(0, (3 - s.el) / 6));      // (0 by day, 1 when the sun is 3 degrees down)
    this.lightBase = { sun: this.sun.intensity, hemi: this.hemi.intensity, fog: this.fog.color.clone() };
    this.applyAir();
    return s;
  }

  /** 'ultra' drawn n steps finer (Quality.js finer). Returns whether that is any finer or coarser than it was. */
  setExtra(n) {
    const dpr = window.devicePixelRatio || 1, was = this.renderer.getPixelRatio(), to = finer(dpr, n, innerWidth, innerHeight);
    if (!atLeast(this.quality, 'ultra')) { this.extra = n; return false; }
    if (Math.abs(to - was) < 0.02) return false;
    this.extra = n; this.renderer.setPixelRatio(to); this.resize(); return true;
  }

  /** 'low' drawn n steps coarser, for a card that cannot keep up even with it (COARSE). Returns whether that is any other than it was. */
  setCoarse(n) {
    const to = Math.max(0, Math.min(COARSE.length - 1, n)); if (to === (this.coarse || 0)) return false;
    this.coarse = to;
    if (this.quality === 'low') { this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1) * COARSE[to]); this.resize(); }
    return true;
  }

  /** Graphics level: 'ultra' | 'high' | 'medium' | 'low' (resolution and shadow detail). */
  setQuality(q) {
    this.quality = q;
    const dpr = window.devicePixelRatio || 1;
    // ('ultra' draws a quarter finer than the screen and shows it scaled down, where the screen isn't that fine itself;
    // finer still where the card has the room: Game.perf, extra)
    this.renderer.setPixelRatio(atLeast(q, 'ultra') ? finer(dpr, this.extra || 0, innerWidth, innerHeight) : q === 'high' ? Math.min(dpr, 1.75) : q === 'medium' ? Math.min(dpr, 1.25) : Math.min(dpr, 1) * COARSE[this.coarse || 0]);
    // (three.js makes a shadow map over at its new size itself; let go here, it was missing for whatever drew before
    // the next frame's shadows: a mirror's picture, a frame with no land in it)
    const size = q === 'low' ? 1024 : atLeast(q, 'ultra') ? 4096 : 2048;
    this.sun.shadow.mapSize.set(size, size);
    // the near cascade on 'high' and 'medium': on 'low', the one wide map. Its sun casts at every level (the shaders
    // are the same ones: above); on 'low' its shadow has no strength and its map isn't drawn. A map it must have all
    // the same (a shader's shadow sampler with none to read fails the draw, and the land with it): a token one of a
    // few texels, drawn once
    this.cascades = CASCADES && q !== 'low';
    // (soft shadows: in so many points, by the shaders all the levels share; the leaves, blades and small plants keep the plain ones: HARD_SHADE)
    this.sun.shadow.radius = !this.cascades ? 1 : atLeast(q, 'ultra') ? 16 : q === 'high' ? 9 : 1;
    this.sunNear.castShadow = CASCADES && this.renderer.shadowMap.enabled;
    const near = this.sunNear.shadow;
    near.intensity = this.cascades ? 1 : 0;
    near.autoUpdate = this.cascades;
    near.mapSize.setScalar(this.cascades ? size : 16);
    if (!this.cascades) near.needsUpdate = true;
    this.keepStill();
    this.postOn = drawnWith(q, { post: !!this.post }).post;
    if (this.sky.uniforms.uFine.value !== +(q !== 'low')) { this.sky.uniforms.uFine.value = +(q !== 'low'); this.sky.envDirty = true; }
    if (this.postOn) this.post.setQuality(q); else this.post?.rest();
    this.probeOn = !!this.post && atLeast(q, 'high'); CAR.uRays.value = this.probeOn && atLeast(q, 'ultra') ? 1 : 0;
    WEATHER_UNIFORMS.uFine.value = q === 'max' ? 1 : 0;
    if (!this.probeOn) this.probe?.detach();
    this.resize();
  }

  /**
   * The shaders something is drawn with (the whole scene, or a thing about to join it), compiled before they are needed:
   * all handed to the graphics card at once, which compiles them on its own threads where the browser lets it
   * (KHR_parallel_shader_compile), the game drawing on meanwhile. Resolves once they are ready to draw with. Drawn
   * without this, each is compiled the first time a frame needs it and the frame waits: a fraction of a second apiece
   * on Windows, where every one is translated for Direct3D, and a hundred of them at once is the game stood still.
   *
   * q: the graphics level they are for (the one drawn; or one about to be stepped to: Game.changeQuality). three.js
   * keeps a program for each state a material is drawn in, and one thing a level changes is part of that state:
   * whether the frame is drawn into post-processing's target ('medium' and 'high': the tone curve is the last pass's,
   * not each material's own) or onto the screen ('low'). So they are compiled as that level will draw them. (three.js's
   * own compileAsync compiles for the screen: on 'medium' and 'high' that made a set of programs no frame ever used,
   * and left the ones the frames did use to be compiled one at a time, as each thing first came into view.)
   *
   * tick: for the whole scene while the game is playing, a pause between its parts (their shaders' text is put
   * together here, a millisecond or so each).
   *
   * as: for a scene about to change its lights or its shadows (each of which makes every lit material's shader another
   * one): puts the scene as it will be and gives back what puts it back as it is. Called about each part's compiling,
   * so the frames drawn between are drawn as before, with the shaders they have.
   *
   * onReady(n, of): how many of the new ones are ready so far (the loading screen's, which waits for them all: a first start
   * on a slow machine takes a minute or more to build them, and drawn before that the page and the graphics process stand
   * still for the rest; Windows' and Chromium's watchdogs then take the card away, and the game started over).
   */
  async warm(obj = this.scene, q = this.warming || this.quality, tick = null, as = null, onReady = null) {
    // (the sky's light first: every lit material's shader is another one with it. Made only by the first picture, as it
    // was, all that had been compiled for the loading screen was thrown away and compiled over again in that picture, one
    // at a time, the game standing still for it)
    this.skyLight();
    // (and our car's paint and glass with what they mirror by, for the same reason)
    if (obj === this.scene && this.probeOn && q === this.quality && this.subject?.root) this.readyProbe();
    if (onReady) await this.settled();                    // (the card done with that before it is handed the rest)
    const gl = this.renderer, before = new Set(gl.info.programs);
    const { post } = drawnWith(q, { post: !!this.post });
    const parts = tick && obj === this.scene ? [...obj.children] : [obj];
    for (const part of parts) {
      if (part !== obj && part.parent !== obj) continue;              // (gone while this waited its turn)
      const target = gl.getRenderTarget(), undo = as?.();
      try {
        gl.setRenderTarget(post ? this.post.sceneRT : null);
        compilePart(gl, part, this.camera, this.scene);          // (its lights counted once: render/Warm.js)
      } catch (e) { console.warn('shaders', e); }
      gl.setRenderTarget(target);
      undo?.();
      if (tick) await tick();
    }
    if (post && obj === this.scene) {
      const undo = as?.();
      try { this.post.warm(this.scene, this.camera, this.subject?.root, q); } catch (e) { console.warn('shaders', e); }
      undo?.();
    }
    const fresh = gl.info.programs.filter((p) => !before.has(p));
    // (ready: the card says so without being waited on; a browser that can't ask says yes at once, and waits at the
    // first draw as before. Not for ever: a program let go meanwhile, or a card that never answers)
    await built(gl, fresh, { onReady, most: onReady ? 240000 : 30000 });
    return fresh.length;
  }

  /**
   * Behind the loading screen, once the shaders are built (warm): each kind of thing there is drawn once, a few at a time
   * (render/Warm.js drawKinds), so the first picture finds the card ready for it. onStep(n, of).
   */
  async firstDraws(onStep = null) {
    const gl = this.renderer.getContext();
    this.sky.follow(this.camera);
    const n = await drawKinds(this.scene, this.camera.layers.mask, () => {
      if (this.postOn) this.post.render(this.scene, this.camera, 1 / 60, this.subject?.root);
      else this.renderer.render(this.scene, this.camera);
    }, () => settled(gl), { onStep });
    this.camera.userData.cut = true;                     // (what was drawn so is no picture to blend the next one with)
    return n;
  }

  /** Waits for the card to finish what it has been sent, without holding the page. */
  settled() { return settled(this.renderer.getContext()); }

  /** The sky's light on everything (its environment), made again, at most a few times a second, when the time of day changes. */
  skyLight(now = performance.now()) {
    if (!this.envOn || !this.sky.envDirty || now - this.envAt <= 300) return;
    this.scene.environment = this.sky.environment(this.renderer);
    this.envAt = now;
  }

  setShadows(on) {
    this.shadowsWanted = on;
    if (this.renderer.shadowMap.enabled === on && this.sun.castShadow === on) return;
    this.castShadows(on);
    this.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
  }

  castShadows(on) {
    this.renderer.shadowMap.enabled = on;
    this.sun.castShadow = on;
    this.sunNear.castShadow = on && CASCADES;
  }

  /**
   * The shadows switched on or off while the game plays: every lit material's shader is another one with them and
   * without, so the new ones are compiled first, a part of the scene at a time (tick: warm), the picture as it was
   * meanwhile. Resolves true once switched; false if they were switched back before that.
   */
  async switchShadows(on, tick) {
    this.shadowsWanted = on;
    const was = this.renderer.shadowMap.enabled;
    if (was === on) return true;
    await this.warm(this.scene, undefined, tick, () => { this.castShadows(on); return () => this.castShadows(was); });
    if (this.shadowsWanted !== on) return false;
    this.setShadows(on);
    return true;
  }

  resize() {
    // (its own box, not the window: the Windows app's bar takes the top of it, ui/WindowBar.js)
    const box = this.renderer.domElement.parentElement, w = box?.clientWidth || innerWidth, h = box?.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.sized = (this.sized || 0) + 1;                  // (the canvas is blank until it is drawn again: Game holds)
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Keep the sun's shadow box centred on what we look at (snapped to texels so shadows don't shimmer). */
  updateSun(focus) {
    const d = this.moon ? MOON_DIR : this.sky.sunDir;
    LIGHT_DIR.value.set(d.x, d.y, d.z);
    const place = (light, wide, texel) => {
      const kept = this.still.has(light), T = light.target.position, [x, y, z] = kept ? StillShade.at(focus, wide) : [focus.x, focus.y, focus.z].map((c) => Math.round(c / texel) * texel);
      if (kept && (T.x !== x || T.y !== y || T.z !== z)) this.still.moved(light); T.set(x, y, z); return [x, y, z];
    };
    const [fx, fy, fz] = place(this.sun, 140, 140 / this.sun.shadow.mapSize.x);
    this.sun.position.set(fx + d.x * 300, fy + Math.max(0.15, d.y) * 300, fz + d.z * 300);
    this.sun.target.updateMatrixWorld();
    // the near cascade: the same sun, its box snapped to its own (smaller) texels
    const tn = 40 / Math.max(1024, this.sunNear.shadow.mapSize.x);
    const [nx, ny, nz] = place(this.sunNear, 40, tn);
    this.sunNear.position.set(nx + d.x * 300, ny + Math.max(0.15, d.y) * 300, nz + d.z * 300);
    this.sunNear.target.updateMatrixWorld();
    // (and the land's own shade: render/LandShade.js)
    this.onSun?.(focus, SUN_WAY.set(d.x, Math.max(0.15, d.y), d.z));
  }

  /**
   * The shadows of what stands still kept from frame to frame (on: there is a world that says what does, render/WorldView.js): the wide map's on every level, the near one's on 'medium' alone, the levels
   * above having the leaves' shadows stir round the car.
   */
  keepStill(on = this.keeps) {
    this.keeps = on; this.still.keep(this.sun, on); this.still.keep(this.sunNear, on && this.cascades && this.quality === 'medium'); this.still.stale(2);
  }

  /** The ground of the world being played, height(x, z): what lies behind a rise in it is left out of the picture (render/Unseen.js). null: nothing is. */
  setLand(height) { this.land = height ? new Skyline(height) : null; }

  /** The picture our car mirrors, made for this level, and given to this car. */
  readyProbe() {
    const sharp = PROBE[this.quality] || 128; if (this.probe && this.probe.size !== sharp) { this.probe.dispose(); this.probe = null; }
    this.probe ||= new Probe(sharp); if (this.probe.model !== this.subject) this.probe.attach(this.subject, this.scene.environmentIntensity);
  }

  /** How wide the eye is open without post-processing, 'low' (render/Eye.js; with it, it measures its own picture). */
  wide() { return this.postOn ? 1 : this.eye || 1; }

  /** The eye going over to `to`, over a second and a half. */
  adapt(to, dt) { this.eye = (this.eye ?? to) + (to - (this.eye ?? to)) * (1 - Math.exp(-Math.min(dt || 0, 0.2) * 1.4)); this.renderer.toneMappingExposure = (this.exposure || 1) * this.wide(); }

  /** What there is to come back off things, for 'ultra' and 'max' (render/Bounce.js; the smallest shadows for 'max' alone): the sun's way, and the light the sky gives a surface that is all white. */
  tellLight() {
    const B = (this.post.bounce ||= { sun: new THREE.Vector3(), sky: [1, 1, 1], small: 1, back: 1 }), H = this.hemi, F = this.fog.color, e = this.scene.environmentIntensity * 0.85, k = H.intensity / Math.PI;
    B.sun.copy(LIGHT_DIR.value); for (const [i, c] of ['r', 'g', 'b'].entries()) B.sky[i] = (H.color[c] * 0.7 + H.groundColor[c] * 0.3) * k + F[c] * e; B.small = this.quality === 'max' ? Math.max(0, 1 - 1.4 * (this.dark || 0)) : 0;
  }

  render() {
    const now = performance.now();
    const gap = (now - (this.lastRender ?? now)) / 1000;
    this.frameDt = Math.min(0.1, gap);
    if (gap > 0.25) this.camera.userData.cut = true;     // (after a long stall, such as a hidden tab: no motion to blur)
    this.sky.update(this.frozen ? 0 : this.frameDt);      // (ui/PhotoMode.js: the clouds stand still as well)
    this.lastRender = now;
    this.skyLight(now);
    this.sky.follow(this.camera);
    if (this.postOn && atLeast(this.quality, 'ultra')) this.tellLight();
    this.still.tick(this.frameDt, LIGHT_DIR.value);
    LAND.out = LAND.asked = 0; LAND.now = null;
    if (this.land && !this.seeAll) try { if (this.land.update(this.camera.position, this.frameDt)) LAND.now = this.land; } catch (e) { console.warn('skyline', e); this.land = null; }     // (without it all is drawn, as before)
    if (!this.seeAll) this.asked.before(this.subject?.root, this.camera);
    if (this.postOn) this.post.render(this.scene, this.camera, this.frameDt ?? 1 / 60, this.subject?.root, this.subject, !!this.frozen);
    else { dropPicture(); this.renderer.render(this.scene, this.camera); }
    LAND.now = null; this.asked.after();
    // mud on the camera's glass, over it all (render/Lens.js: the game says when there is any to see)
    if (this.lensOn && this.lens && !this.frozen) this.lens.draw(this.renderer, this.dayOn ||= new THREE.Color());
    // a face of the world round the player's truck, for its reflections (after the frame: its shadows are drawn)
    if (this.probeOn && this.subject) {
      this.readyProbe();
      // (probeAround(on): the game's leaving out of its picture what is too small to tell in it, Game)
      this.probeAround?.(true);
      this.probe.update(this.renderer, this.scene);
      this.probeAround?.(false);
    }
  }
}
