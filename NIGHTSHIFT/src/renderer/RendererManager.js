// RendererManager: creates WebGPU (preferred where available) or WebGL2 renderer with automatic
// fallback, handles resolution scaling, tone mapping, shadows and the post-processing chain.
import './SendLess.js';
import { StillShadows, still } from './StillShadows.js';
import * as THREE from 'three';
import { roadLight } from './GroundBeam.js';
import * as VP from '../core/Viewport.js';
import { IS_MOBILE } from '../core/QualityManager.js';
import { bus } from '../core/EventBus.js';

// The everyday grade that goes with the film curve (AgX): the colour and contrast the curve takes out, put back.
export const FILM_GRADE = { sat: 1.22, contrast: 1.16 };
// The film look where there is no post chain to carry it (Low, Very Low): the same grade and curve as the renderer's
// "custom" tone mapping, worked out in each material's own shader - no extra pass, no extra target. (The sums are
// PostFX's: split tone, saturation, contrast round mid-grey, then AgX. No vignette or grain: those need the frame.)
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  `vec3 CustomToneMapping( vec3 color ) {
	float filmL = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
	color *= mix( vec3( 0.93, 0.98, 1.08 ), vec3( 1.04, 1.0, 0.95 ), smoothstep( 0.02, 0.5, filmL ) );
	float filmG = dot( color, vec3( 0.299, 0.587, 0.114 ) );
	color = max( mix( vec3( filmG ), color, ${FILM_GRADE.sat.toFixed(3)} ), 0.0 );
	color = pow( color / 0.18, vec3( ${FILM_GRADE.contrast.toFixed(3)} ) ) * 0.18;
	return AgXToneMapping( color );
}`);

// three's bump mapping takes the length out of how the surface runs from one pixel to the next: where that is nothing (a
// rare pixel at a triangle's edge) it divides by zero, and one pixel that isn't a number, spread by the bloom, is a
// black frame.
THREE.ShaderChunk.bumpmap_pars_fragment = THREE.ShaderChunk.bumpmap_pars_fragment
  .replace('normalize( dFdx( surf_pos.xyz ) )', 'dFdx( surf_pos.xyz ); vSigmaX /= max( length( vSigmaX ), 1e-9 )')
  .replace('normalize( dFdy( surf_pos.xyz ) )', 'dFdy( surf_pos.xyz ); vSigmaY /= max( length( vSigmaY ), 1e-9 )')
  .replace('normalize( abs( fDet ) * surf_norm - vGrad )', 'normalize( abs( fDet ) * surf_norm - vGrad + surf_norm * 1e-9 )');

// Headlights on a road: tarmac, earth and grass are rough enough to throw a skimming light back at whoever holds it
// (it is why a road shows in the lamps at all); a matt surface by the book, lit at a degree or two, gives back next to
// nothing. So a spotlight that skims a surface lights it as if a little less at a slant. Square on, nothing changes.
// Whether the light reaches it is for the surface itself to say, not its bumps, which only make it lighter or darker:
// at a degree or two half the bumps lean away, and those pixels were left black among lit ones (the ground far down the
// beam was peppered with them). The same rule for the WebGPU renderer: NodeLook.skimmingSpots.
{
  const c = THREE.ShaderChunk.lights_fragment_begin, i = c.indexOf('NUM_SPOT_LIGHTS; i ++'), j = c.indexOf('RE_Direct(', i);
  if (i > 0 && j > 0) THREE.ShaderChunk.lights_fragment_begin = c.slice(0, j) + `{
			vec3 skN = dot( nonPerturbedNormal, geometryNormal ) < 0.0 ? - nonPerturbedNormal : nonPerturbedNormal;
			float sk0 = dot( skN, directLight.direction ), skB = dot( geometryNormal, directLight.direction );
			directLight.direction = normalize( directLight.direction + skN * ( 0.25 - 0.25 * smoothstep( 0.0, 0.5, sk0 ) ) );
			directLight.color *= max( skB + 0.2, 0.0 ) / 1.2 * smoothstep( - 0.06, 0.03, sk0 ) / max( dot( geometryNormal, directLight.direction ), 0.02 );
		}
		` + c.slice(j);
}

export class RendererManager {
  constructor(container, settings) {
    this.container = container;
    this.settings = settings;
    this.renderer = null;
    this.backend = 'webgl2';
    this.post = null;
    this.preset = null;
    this.fx = { speed: 0, nitro: 0, shake: 0, damageFlash: 0, busted: 0 };
  }

  async init(preset) {
    this.preset = preset;
    const want = this.settings.graphics.backend;
    let forced = false;
    try { forced = sessionStorage.getItem('nightshift.forceWebGL') === '1'; } catch { /* ignore */ }
    const tryGPU = !forced && (want === 'webgpu' || (want === 'auto' && this._autoPrefersWebGPU()));
    if (tryGPU && navigator.gpu) {
      try {
        const WGPU = await import('three/webgpu');
        const r = new WGPU.WebGPURenderer({ antialias: preset.antialias === 'msaa', powerPreference: 'high-performance' });
        // (each thing's place as the camera sees it worked out here, in doubles, as WebGL has it: the map runs to 200 km, and
        // worked out on the card a car's parts came a centimetre or two apart - its inside showing through in stripes)
        r.highPrecision = true;
        await r.init();
        if (!r.backend?.isWebGPUBackend) throw new Error('WebGPU backend unavailable (fell back to WebGL inside WebGPURenderer)');
        // (its share of the look: what the WebGL materials are extended with in shader text, as node graphs)
        this.look = await import('./NodeLook.js');
        this.look.skimmingSpots(WGPU.SpotLightNode);
        // (three r186: freeing an interleaved attribute - every instanced mesh's matrices are, and they go with its
        // geometry - destroys the buffer but keeps its record, filed under the shared buffer: the mesh's next frame was
        // given the destroyed one, and was refused whole. The record goes too now; asked twice for one buffer, once)
        {
          const B = r.backend, free = B.destroyAttribute.bind(B);
          B.destroyAttribute = (a) => { const d = a.isInterleavedBufferAttribute ? a.data : a; if (!B.has(d) || !B.get(d).buffer) return; free(a); B.delete(d); };
          const up = B.updateAttribute.bind(B);   // (and another view of it still in use: made again, not written to nothing)
          B.updateAttribute = (a) => { if (a.isInterleavedBufferAttribute && !B.get(a.data).buffer) B.createAttribute(a); else up(a); };
        }
        this.renderer = r; this.backend = 'webgpu'; this.WGPU = WGPU;
        r.onDeviceLost = () => this.failWebGPU('device lost');
      } catch (e) {
        console.warn('[Renderer] WebGPU init failed, using WebGL2:', e?.message || e);
        bus.emit('renderer:fallback', { reason: String(e?.message || e) });
        this.renderer?.dispose?.(); this.renderer = null;
      }
    }
    if (!this.renderer) {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl2', { antialias: IS_MOBILE && preset.post === 'off', powerPreference: 'high-performance', stencil: false, depth: true, preserveDrawingBuffer: false });
      if (!gl) throw new Error(window.vettaDesktop ? 'The graphics card could not be used. Install its newest driver (from NVIDIA, AMD or Intel), then start VETTA again.' : 'WebGL2 is not available in this browser. Please enable hardware acceleration or use a newer Chrome/Edge/Firefox.');
      this.renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: IS_MOBILE && preset.post === 'off' }); this.renderer.debug.checkShaderErrors = !!navigator.webdriver;   /* (asked after each shader, the picture waits for the answer: only when it's being tested) */
      this.backend = 'webgl2';
    }
    const r = this.renderer;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping; // keeps neon/brake-light hues, softer highlight roll-off than ACES
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = preset.shadows !== 'off';
    r.shadowMap.type = THREE.PCFShadowMap;
    r.domElement.id = 'game-canvas';
    this.container.prepend(r.domElement);
    this.resize();
    addEventListener('app-resize', () => this.resize());
    console.info(`[Renderer] backend=${this.backend}`);
    return r;
  }

  // Runtime WebGPU failure (driver/browser incompatibility): switch to WebGL2 for this session.
  failWebGPU(reason) {
    if (this.backend !== 'webgpu' || this._failing) return;
    this._failing = true;
    console.warn('[Renderer] WebGPU failed at runtime, reloading with WebGL2:', reason);
    try { sessionStorage.setItem('nightshift.forceWebGL', '1'); } catch { /* ignore */ }
    location.reload();
  }

  _autoPrefersWebGPU() {
    // 'auto' uses the fully validated WebGL2 path, except when the browser's WebGL is stuck on the
    // integrated GPU but WebGPU can reach the dedicated card (dual-GPU laptops): then WebGPU renders on
    // the fast card, falling back to WebGL2 automatically if the device fails.
    return !!this.preferWebGPU;
  }

  setupPost(scene, camera) {
    this.scene = scene; this.camera = camera;
    const old = this.post; this.post = null; this._await = false;
    const gone = () => { old?.dispose?.(); roadLight.hdr = false; };
    const preset = this.preset;
    // A film-like response (AgX): highlights roll off and lose colour as they do through a lens - a white pole in the
    // headlamps is bright, not a glowing bar - with the contrast and colour it takes out put back by a grade.
    // Without the post chain, curve and grade are in the materials' own shaders (see CustomToneMapping above).
    this.film = this.backend === 'webgl2';
    this.renderer.toneMapping = this.film ? THREE.CustomToneMapping : THREE.NeutralToneMapping;
    // (ambient occlusion asked for where there is no chain: it gets a short one of its own)
    // (every computer's picture goes through a chain, the shortest at least: its edges are smoothed whatever level it began at, and the shaders are the same at every level -
    // drawn straight to the screen at LOW they were others, two hundred to be made anew in the middle of the road. A phone draws straight to its screen)
    if (preset.post === 'off' && !(this.film && preset.ao && preset.ao !== 'off') && !(this.film && this._chained())) { gone(); return; }
    if (this.backend === 'webgl2') {
      // (nothing's drawn till it's there: one picture without it, and every shader was made a second time for that alone)
      const make = (PostFX) => {
        old?.dispose?.(); this._await = false; this._PostFX = PostFX; this.post = new PostFX(this.renderer, scene, camera, preset); roadLight.hdr = true;
        // (the full chain grades in a pass of its own, where a photo filter can work on it: the plain curve after it)
        if (preset.post !== 'off') this.renderer.toneMapping = THREE.AgXToneMapping;
        this.resize();
      }, no = (e) => { console.warn('[Renderer] post-processing unavailable', e); this._await = false; this._can = false; this.post = null; roadLight.hdr = false; this.resize(); };
      if (this._PostFX) { try { make(this._PostFX); } catch (e) { no(e); } return; }
      this._await = true; return import('./PostFX.js').then((m) => make(m.PostFX)).catch(no);
    }
    gone();
    return import('./PostFXGPU.js').then(({ PostFXGPU }) => {
      this.post = new PostFXGPU(this.renderer, scene, camera, preset, this.WGPU); roadLight.hdr = true;
      this.renderer.toneMapping = THREE.AgXToneMapping;   // (the film curve; the chain's last nodes are its grade)
    }).catch((e) => { console.warn('[Renderer] WebGPU post-processing unavailable', e); this.post = null; });
  }

  applyPreset(preset) {
    const oldPost = this.preset?.post, oldAo = this.preset?.ao, oldAA = this.preset?.antialias;
    this.preset = preset;
    const r = this.renderer;
    r.shadowMap.enabled = preset.shadows !== 'off'; if (preset.shadows !== 'still') this._restoreCasters();
    this.resize();
    if (this.scene && (oldPost !== preset.post || oldAo !== preset.ao || oldAA !== preset.antialias)) this.setupPost(this.scene, this.camera);   // (the chain is built for these)
    else this.post?.applyPreset?.(preset);
  }

  // Low's shadows ('still'): asked for a new map of what stands still. Whatever moves is left out of it first, as it would leave its shadow lying where it was
  stillShadows(scene) {
    const L = this._cast ||= new Set(); for (const o of scene.children) { if (o.isLight || still(o)) continue; o.traverse((m) => { if (m.castShadow) { m.castShadow = false; L.add(m); } }); } if (this.sun) this.sun.shadow.needsUpdate = true;
  }
  _restoreCasters() { for (const m of this._cast || []) m.castShadow = true; this._cast?.clear(); }

  // the sun's shadow map drawn (or no shadows at all): a view that doesn't draw its own can go by it. (sun: the light,
  // given by the game)
  shadowsReady() { return !this.renderer.shadowMap.enabled || !this.sun?.castShadow || !!this.sun.shadow.map; }

  resize() {
    if (!this.renderer) return;
    const p = this.preset;
    // dynScale: runtime resolution drop from the auto-quality governor (1 = full preset resolution)
    const w = VP.width(), h = VP.height();   // (a phone held upright plays turned sideways: see Viewport)
    // By how many pixels each level draws (p.pixels, in millions), of those the screen really has. (It went by the page's pixels: on a laptop with Windows at 150 % the page has
    // 1280 by 720 for a screen of 1920 by 1080, LOW was seven tenths of that, the governor took another third: 650 by 360, blown up three times)
    const page = Math.max(1, w * h), dpr = Math.min(devicePixelRatio || 1, 3), most = Math.max(2.1, p.pixels * 3) * 1e6, full = Math.min(dpr, Math.sqrt(most / page));
    const pr = Math.min(full, Math.sqrt(p.pixels * 1e6 / page)) * p.resolutionScale * (this.dynScale || 1), chain = this.backend === 'webgl2' && (this._chained() || p.post !== 'off');
    this.pixelRatio = pr; this.fullRatio = full;
    this.renderer.setPixelRatio(chain ? full : pr);
    this.renderer.setSize(w, h);
    if (this.camera) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
    this.post?.setSize?.(w, h, pr, full); this.studio?.setSize(w, h, Math.min(full, Math.sqrt(2.1e6 / page)), full);
  }
  // (a buffer that holds light brighter than white: every computer has it, not every phone)
  _chained() { if (this._can === undefined) { const gl = this.backend === 'webgl2' && this.renderer?.getContext?.(); this._can = !!gl && !IS_MOBILE && !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); } return this._can; }

  /** Something by itself, close up - a car in the garage: at the screen's own sharpness, four samples a pixel, whatever the world outside is drawn at */
  renderStudio(scene, camera) {
    if (!this._chained()) { this.renderer.render(scene, camera); return; }
    if (this.studio === undefined) { this.studio = null; import('./PostFX.js').then(({ PostFX }) => { this.studio = new PostFX(this.renderer, scene, camera, { post: 'off', ao: 'off', antialias: 'msaa' }); this.resize(); }).catch(() => {}); }
    if (this.studio) { const P = this.studio.composer.passes[0]; P.scene = scene; P.camera = camera; this.studio.render(0, this.fx); } else this.renderer.render(scene, camera);
  }
  endStudio() { this.studio?.dispose(); this.studio = undefined; }

  render(scene, camera, dt) {
    if (this._await) return;
    // count every pass of the frame (post-processing renders several times per frame)
    const info = this.renderer.info;
    if (info) { info.autoReset = false; info.reset?.(); }
    // (WebGPU: what shiny and matt things alike are lit by from all round is a blurred copy three makes of the surroundings
    // the first time they're used. That was the shaders' warm-up as the game loads: made there it came out black, and was
    // kept - grass black, cars dull till the next game hour's. Made again by the first frame that is really drawn)
    const E = scene.environment; if (E && this.backend === 'webgpu' && !(this._envs ||= new WeakSet()).has(E)) { this._envs.add(E); E.needsPMREMUpdate = true; }
    if (this.post) this.post.render(dt, this.fx);
    else this.renderer.render(scene, camera);
    // (what the cars reflect, for the next frame; after the main view, which has just made the shadow maps it reads)
    this.probe?.tick(scene); this.mirror?.(dt);
  }

  info() {
    const i = this.renderer.info;
    return {
      calls: i.render?.calls ?? i.render?.drawCalls ?? 0,
      triangles: i.render?.triangles ?? 0,
      textures: i.memory?.textures ?? 0,
      geometries: i.memory?.geometries ?? 0,
    };
  }
}
