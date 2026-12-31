// QualityManager: hardware detection, short benchmark, and the scalable quality presets.

import { bus } from './EventBus.js';

// a phone or tablet (an iPad reports itself as a Mac with a touch screen)
export const IS_MOBILE = typeof navigator !== 'undefined' && (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform || '')));

export const QUALITY_LEVELS = ['veryLow', 'low', 'medium', 'high', 'ultra'];
export const QUALITY_LABELS = { veryLow: 'VERY LOW', low: 'LOW', medium: 'MEDIUM', high: 'HIGH', ultra: 'ULTRA' };

export const PRESETS = {
  // (mirror: the banks mirrored in the water, how wide a picture and every how many pictures: renderer/WaterMirror.js)
  // (shops: how many of a street's are open to be seen into at once, from how far, how many kept ready, ms of a picture for making them: world/StreetShops.js)
  veryLow: {
    resolutionScale: 1, pixels: 0.9, textureSize: 256, shadows: 'off', shadowMapSize: 0,
    grass: { r: 12, k: 3 }, ao: 'off', post: 'off', antialias: 'fxaa', viewDistance: 420, detailDistance: 170, traffic: 20, pedestrians: 8, people: 2,
    particles: 0.3, rainDrops: 1200, headlightSpots: 1, policeLights: 0, anisotropy: 1, roofDetail: false,
    wetReflections: false, lightPools: true, streetLights: 2, envMapSize: 64, trees: 0.4, lodBias: 0.6, props: 0.5, carLod1Distance: 18, carLod0Max: 2, carLod0Tris: 200000, shops: [5, 15, 10, 1.6],
  },
  low: {
    resolutionScale: 1, pixels: 1.35, textureSize: 512, shadows: 'still', shadowMapSize: 1024,
    grass: { r: 15, k: 5 }, ao: 'off', post: 'off', antialias: 'fxaa', samples: 2, viewDistance: 600, detailDistance: 220, traffic: 32, pedestrians: 20, people: 7,
    particles: 0.5, rainDrops: 2500, headlightSpots: 1, policeLights: 1, anisotropy: 2, roofDetail: false,
    wetReflections: true, lightPools: true, streetLights: 3, envMapSize: 128, trees: 0.7, lodBias: 0.8, props: 0.75, carLod1Distance: 28, carLod0Max: 3, carLod0Tris: 350000, mirror: { w: 400, every: 3 }, shops: [10, 25, 20, 2.2],
  },
  medium: {
    resolutionScale: 1, pixels: 2.1, textureSize: 1024, shadows: 'low', shadowMapSize: 1024,
    grass: { r: 21, k: 9 }, ao: 'low', post: 'low', antialias: 'fxaa', viewDistance: 850, detailDistance: 280, traffic: 34, pedestrians: 36, people: 11,
    particles: 0.75, rainDrops: 5000, headlightSpots: 2, policeLights: 2, anisotropy: 4, roofDetail: true,
    wetReflections: true, lightPools: true, streetLights: 4, reflect: { size: 128, faces: 0.5 }, envMapSize: 128, trees: 1, lodBias: 1, props: 1, carLod1Distance: 45, carLod0Max: 5, carLod0Tris: 600000, mirror: { w: 560, every: 2 }, shops: [11, 28, 24, 2.4],
  },
  high: {
    resolutionScale: 1, pixels: 3.7, textureSize: 2048, shadows: 'high', shadowMapSize: 2048,
    grass: { r: 30, k: 16 }, ao: 'high', post: 'high', antialias: 'msaa', viewDistance: 1200, detailDistance: 360, traffic: 48, pedestrians: 60, people: 16,
    particles: 1, rainDrops: 8000, headlightSpots: 2, policeLights: 3, anisotropy: 8, roofDetail: true,
    wetReflections: true, lightPools: true, streetLights: 8, reflect: { size: 256, faces: 1 }, envMapSize: 256, trees: 1, lodBias: 1.25, props: 1, carLod1Distance: 70, carLod0Max: 8, carLod0Tris: 1000000, mirror: { w: 960, every: 1 }, shops: [20, 42, 40, 3],
  },
  ultra: {
    resolutionScale: 1, pixels: 8.3, textureSize: 2048, shadows: 'high', shadowMapSize: 4096,
    grass: { r: 39, k: 20 }, ao: 'ultra', post: 'high', antialias: 'msaa', viewDistance: 1700, detailDistance: 460, traffic: 64, pedestrians: 90, people: 20,
    particles: 1.3, rainDrops: 12000, headlightSpots: 2, policeLights: 4, anisotropy: 16, roofDetail: true,
    wetReflections: true, lightPools: true, streetLights: 12, reflect: { size: 256, faces: 2 }, envMapSize: 256, trees: 1, lodBias: 1.6, props: 1, carLod1Distance: 110, carLod0Max: 12, carLod0Tris: 1600000, mirror: { w: 1280, every: 1 }, shops: [28, 55, 52, 3.5],
  },
};

// What the processor pays for, not the graphics card: how far and how much is set out, how many are about. Taken from a lower level when it's the processor that can't keep up,
// with the picture left as it is. (None of it changes a shader: nothing's made anew, no stop)
const LOAD = ['viewDistance', 'detailDistance', 'traffic', 'pedestrians', 'people', 'particles', 'lodBias', 'carLod1Distance', 'carLod0Max', 'carLod0Tris', 'rainDrops', 'shops', 'mirror'];
const clampI = (v, a, b) => Math.max(a, Math.min(b, v));
const VIEW_DIST = { low: 450, medium: 800, high: 1200, ultra: 1700 };
const TRAFFIC = { low: 10, medium: 22, high: 36 };
const PARTICLES = { low: 0.35, medium: 0.75, high: 1.2 };
const SHADOW = { off: 0, low: 1024, high: 2048 };

// "ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Laptop GPU (0x00002560) Direct3D11 vs_5_0 ps_5_0, D3D11)"
// -> "NVIDIA GeForce RTX 3060 Laptop GPU"
export function gpuName(renderer = '', vendor = '') {
  let r = String(renderer || '');
  const m = /^ANGLE \((.*)\)$/.exec(r);
  if (m) { const parts = m[1].split(', '); r = parts.length >= 2 ? parts[1] : parts[0]; }
  r = r.replace(/^ANGLE Metal Renderer:\s*/i, '').replace(/\/PCIe.*$|\/SSE2.*$/i, '');
  r = r.replace(/\(0x[0-9a-f]+\)/ig, '').replace(/Direct3D\S*|vs_\S+|ps_\S+|OpenGL.*$/g, '').replace(/\(R\)|\(TM\)|\(tm\)/g, '').replace(/\s+/g, ' ').trim();
  r = r.replace(/,? or similar$/i, '').trim();
  if (!r || r === 'unknown') return vendor && vendor !== 'unknown' ? String(vendor) : 'Unknown graphics card';
  return r;
}

export class QualityManager {
  constructor(settings) {
    this.settings = settings;
    this.gpu = { renderer: 'unknown', vendor: 'unknown', software: false };
    this.level = 'medium';
    this.preset = { ...PRESETS.medium };
  }

  detectHardware() {
    const info = { renderer: 'unknown', vendor: 'unknown', webgl2: false, maxTexture: 0, software: false };
    try {
      // ask for the fast GPU: on laptops with integrated + dedicated graphics the default context is the
      // integrated one, while the game itself renders on the dedicated one (high-performance)
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2', { powerPreference: 'high-performance' });
      if (gl) {
        info.webgl2 = true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        info.renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
        info.vendor = ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);
        info.maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    } catch (e) { console.warn('[Quality] WebGL probe failed', e); }
    info.software = /swiftshader|llvmpipe|software|basic render|microsoft basic/i.test(info.renderer);
    info.name = gpuName(info.renderer, info.vendor);
    info.memory = navigator.deviceMemory || 0;
    info.cores = navigator.hardwareConcurrency || 4;
    info.webgpu = !!navigator.gpu;
    info.screen = [screen.width * devicePixelRatio, screen.height * devicePixelRatio];
    this.gpu = info;
    return info;
  }

  // Browsers that hide the GPU name from WebGL (Safari, Firefox privacy modes, some Chrome builds) often
  // still name it through WebGPU's adapter info.
  async probeWebGPU() {
    try {
      if (!navigator.gpu) return;
      const a = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
      if (!a) return;
      const i = a.info || (a.requestAdapterInfo ? await a.requestAdapterInfo() : null);
      if (!i) return;
      const desc = [i.description, i.vendor, i.architecture, i.device].filter(Boolean).join(' ').trim();
      this.gpu.adapter = desc;
      // WebGPU can reach the dedicated card even when the browser's WebGL runs on the integrated one
      const t = this._tier(gpuName(i.description || '').toLowerCase());
      const v = String(i.vendor || '').toLowerCase();
      const fam = (x) => (/nvidia|geforce|rtx|gtx|quadro/i.test(x) ? 'nvidia' : /amd|ati|radeon/i.test(x) ? 'amd' : /intel/i.test(x) ? 'intel' : '');
      const webglFam = fam(`${this.gpu.vendor} ${this.gpu.renderer}`), wgFam = fam(`${v} ${i.description || ''}`);
      // a named gaming card, or a different GPU maker than the WebGL one (Intel iGPU + NVIDIA/AMD card)
      this.gpu.adapterDedicated = (t !== null && t >= 2 && !/apple/.test(v)) || (!!wgFam && wgFam !== 'intel' && !!webglFam && wgFam !== webglFam);
      if (desc && (!this.gpu.recognized || this.gpu.renderer === 'unknown')) {
        const r2 = i.description || `${i.vendor || ''} ${i.architecture || ''}`.trim();
        if (r2 && this._tier(gpuName(r2).toLowerCase()) !== null) { this.gpu.renderer = r2; this.gpu.name = gpuName(r2, i.vendor); }
        else if (this.gpu.renderer === 'unknown' && r2) { this.gpu.renderer = r2; this.gpu.name = gpuName(r2, i.vendor); }
      }
    } catch { /* not available */ }
  }

  // The GPU the game actually renders on (the renderer's own context, created with high-performance).
  fromRenderer(rm) {
    try {
      if (rm.backend === 'webgl2') {
        const gl = rm.renderer.getContext();
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const r = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
        const v = ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);
        if (r && (this._tier(gpuName(r).toLowerCase()) !== null || this.gpu.renderer === 'unknown')) { this.gpu.renderer = r; this.gpu.vendor = v; this.gpu.name = gpuName(r, v); }
      } else {
        const i = rm.renderer.backend?.adapter?.info;
        const r = i?.description || (i ? `${i.vendor || ''} ${i.architecture || ''}`.trim() : '');
        if (r && (this._tier(gpuName(r).toLowerCase()) !== null || this.gpu.renderer === 'unknown')) { this.gpu.renderer = r; this.gpu.name = gpuName(r, i.vendor); }
      }
    } catch { /* keep the probe's answer */ }
  }

  // what kind of graphics the browser is rendering with
  //   software   - no hardware acceleration (SwiftShader / Microsoft Basic Render Driver)
  //   integrated - Intel / AMD APU graphics (laptops with an NVIDIA/AMD card fall back to these)
  //   dedicated  - a real graphics card (or Apple silicon)
  //   unknown    - the browser hides the name (Firefox fingerprinting protection, some privacy modes)
  get kind() {
    const raw = String(this.gpu.renderer || '');
    if (this.gpu.software || /swiftshader|llvmpipe|basic render/i.test(raw)) return 'software';
    if (/or similar$/i.test(raw)) return 'unknown';
    const t = this._tier(gpuName(raw).toLowerCase());
    if (t === null) return 'unknown';
    return t <= 1 ? 'integrated' : 'dedicated';
  }

  // What to tell the player when the browser isn't rendering on a real graphics card (null when it is).
  // Browsers pick the GPU for the whole browser; a web page can only ask, so the fix is a setting.
  advice(backend = 'webgl2') {
    const k = this.kind, ua = navigator.userAgent, name = this.gpu.name || 'unknown';
    const app = !!window.vettaDesktop, browser = app ? 'VETTA' : /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : 'your browser';
    const win = /Windows/.test(ua), mac = /Mac OS X/.test(ua);
    const accel = app ? 'Install the newest driver for your graphics card (from NVIDIA, AMD or Intel), then start VETTA again.' : browser === 'Firefox'
      ? 'Firefox: Settings > General > Performance > untick "Use recommended performance settings" > tick "Use hardware acceleration when available", then restart Firefox.'
      : `${browser}: Settings > System > turn on "Use graphics acceleration when available", then Relaunch.`;
    if (k === 'software') return { level: 'bad', title: app ? 'Graphics card not in use' : 'Graphics card not in use: hardware acceleration is off', text: `${browser} is drawing the game on the CPU (${name}). ${accel}` };
    if (k === 'integrated' && backend !== 'webgpu') {
      const steps = win
        ? `Windows Settings > System > Display > Graphics > ${{ Chrome: 'Google Chrome', Edge: 'Microsoft Edge', Firefox: 'Firefox', VETTA: 'VETTA' }[browser] || 'your browser'} > Options > High performance > Save, then close every ${browser} window and open it again. (NVIDIA: NVIDIA Control Panel > Manage 3D settings > Program settings > ${browser} > "High-performance NVIDIA processor".)`
        : mac ? 'Plug in the power adapter and turn off "Automatic graphics switching" (System Settings > Battery > Options), then restart the browser.' : 'Start the browser on the dedicated GPU (e.g. "Launch using Discrete Graphics Card" or prime-run / DRI_PRIME=1), then reload.';
      return { level: 'warn', title: `Running on integrated graphics (${name})`, text: `If this computer has an NVIDIA or AMD graphics card, ${browser} is not using it. ${steps}` };
    }
    if (k === 'unknown') return { level: 'info', title: app ? 'Graphics card not recognised' : 'The browser hides the graphics card name', text: `Quality was set from a performance test instead. ${browser === 'Firefox' ? 'Chrome or Edge report the card and usually run faster.' : ''}`.trim() };
    return null;
  }

  // tier index from a GPU name, or null when the name is unknown / generic
  _tier(r) {
    if (/swiftshader|llvmpipe|software|basic render/.test(r)) return 0;
    if (/rtx ?[2-5]0[6-9]0|rtx ?[45]0[5-9]0|rtx a[4-6]000|rtx [0-9]000 ada|titan|radeon rx ?(6[7-9]|7[7-9]|9[0-9])\d0|radeon pro w7|apple m\d (max|ultra)|apple m[3-5] pro/.test(r)) return 4;
    if (/rtx|radeon rx ?(5[6-7]|6[0-6]|7[0-6])\d0|rx ?(5[67]|6[0-6]|7[0-6])\d0|arc (a[57]|b[5-7])|apple m[1-5] (pro|max)|gtx 1(07|08)0|gtx 1660/.test(r)) return 3;
    if (/gtx|geforce|radeon rx|radeon pro|apple m\d|apple gpu|arc|quadro|radeon (8[0-9]0|7[0-9]0|6[0-9]0)m|iris xe max/.test(r)) return 2;
    if (/intel.*(uhd|iris)|radeon\(tm\) graphics|radeon graphics|vega|adreno \(tm\) 7|mali-g7/.test(r)) return 1;
    if (/intel|hd graphics|mali|adreno|powervr|gma|videocore/.test(r)) return 0;
    return null;
  }

  // Heuristic initial guess from the GPU name; refined by benchmark().
  guessLevel() {
    const r = gpuName(this.gpu.renderer).toLowerCase();
    if (!this.gpu.webgl2) return 'veryLow';
    const t = /or similar$/i.test(this.gpu.renderer) ? null : this._tier(r);
    this.gpu.recognized = t !== null;
    this.gpu.tier = t;
    let lvl = QUALITY_LEVELS[t ?? 2];
    // deviceMemory is capped at 8 and only reported by some browsers; only trust very low values
    if (this.gpu.memory && this.gpu.memory <= 2 && (t ?? 2) < 3) lvl = 'veryLow';
    // a phone or tablet runs at LOW at most (small screen, a battery, it gets hot, and iOS closes a page that takes
    // too much memory)
    if (IS_MOBILE && QUALITY_LEVELS.indexOf(lvl) > QUALITY_LEVELS.indexOf('low')) lvl = 'low';
    return lvl;
  }

  // Benchmark: the caller renders real frames at `level` and passes the median GPU+CPU work time per
  // frame (ms, measured with a pipeline sync, so it is not capped by the display refresh). Budget is a
  // 60 fps frame with headroom for traffic, police and effects. One step up at most, and ULTRA only
  // for a GPU the heuristics already rate as high-end.
  // A fast card goes all the way up: two steps when there is lots of headroom. The cap only applies to
  // recognized low-end chips (an unrecognized name may be a top card behind a privacy mask).
  refineWithBenchmark(level, workMs) {
    const guess = QUALITY_LEVELS.indexOf(this.guessLevel());
    let i = QUALITY_LEVELS.indexOf(level);
    if (workMs > 34) i -= 2;
    else if (workMs > 18) i -= 1;
    else if (workMs < 4) i += 2;
    else if (workMs < 8) i += 1;
    const cap = IS_MOBILE ? QUALITY_LEVELS.indexOf('low') : !this.gpu.recognized || guess >= 3 ? 4 : Math.min(4, guess + 2);
    return QUALITY_LEVELS[clampI(i, this.floorIndex, cap)];
  }

  // A recognised gaming card never runs below the level it is rated for: a slow first benchmark (shader
  // compiles, a background tab, a laptop on battery) or a busy moment must not turn it down.
  get floorIndex() {
    this.guessLevel();
    const t = this.gpu.tier;
    return t != null && t >= 3 ? t : 0;
  }

  // identity of the GPU the detection was made on: a new GPU / browser re-runs the benchmark
  // (v4: the benchmark used to time the world being built and the shaders compiling, and the governor saved every
  // drop it made: a gaming laptop ended up on VERY LOW. Earlier detections are measured again.
  // v5: the picture does more at every level - ambient occlusion, the grass field, the cloud layer, relief on the
  // ground - so a level picked by timing the old one is timed again with what it draws now.
  // v6: a street is drawn with a third of the work. And a browser that makes up a new name for the card each time, so as not to be known by it, isn't a new computer each time)
  get gpuKey() { return this._tier(gpuName(this.gpu.renderer).toLowerCase()) === null ? 'v6|unnamed' : `v6|${this.gpu.vendor}|${this.gpu.renderer}`; }

  resolveLevel() {
    const g = this.settings.graphics;
    const q = g.quality;
    if (q && q !== 'auto' && PRESETS[q]) return q;
    if (g.detectedQuality && g.detectedGpu !== this.gpuKey) g.detectedQuality = null; // new hardware (or a pre-ULTRA detection): measure again
    // (a phone: never above LOW automatically, whatever an earlier version measured)
    if (IS_MOBILE && g.detectedQuality && QUALITY_LEVELS.indexOf(g.detectedQuality) > QUALITY_LEVELS.indexOf('low')) g.detectedQuality = 'low';
    const d = g.detectedQuality || this.guessLevel();
    // (what it turned out to manage in play, last time: Pace.js)
    if (g.paceLevel && g.paceGpu === this.gpuKey && PRESETS[g.paceLevel] && QUALITY_LEVELS.indexOf(g.paceLevel) < QUALITY_LEVELS.indexOf(d)) return g.paceLevel;
    return d;
  }

  // (how much the processor managed the last time, at this level)
  _loadFor(level) { const g = this.settings.graphics; return g.quality === 'auto' && g.paceLoad != null && g.paceGpu === this.gpuKey ? g.paceLoad : QUALITY_LEVELS.indexOf(level); }

  // Build the effective preset: level preset + individual overrides from settings.
  apply(level = this.resolveLevel(), load = this.load ?? this._loadFor(level)) {
    this.level = level; const at = QUALITY_LEVELS.indexOf(level); this.load = Math.min(at, load ?? at);
    const p = { ...PRESETS[level] }, light = PRESETS[QUALITY_LEVELS[this.load]]; if (this.load < at) { for (const k of LOAD) p[k] = light[k]; if (p.reflect) p.reflect = { ...p.reflect, faces: Math.min(p.reflect.faces, 0.25) }; }
    const g = this.settings.graphics;
    if (g.resolutionScale && g.resolutionScale !== 1) p.resolutionScale = g.resolutionScale;
    if (g.textures !== 'auto') p.textureSize = +g.textures;
    if (g.shadows !== 'auto') { p.shadows = g.shadows; p.shadowMapSize = SHADOW[g.shadows]; }
    if (g.reflections !== 'auto') p.wetReflections = g.reflections === 'on';
    // (what the cars mirror: the street round them, live, or a painted sky)
    if (g.carReflections === 'off') p.reflect = null;
    else if (g.carReflections === 'low') p.reflect = { size: 128, faces: 0.5 };
    else if (g.carReflections === 'high') p.reflect = { size: 256, faces: 2 };
    if (g.postProcessing !== 'auto') p.post = g.postProcessing;
    // (it is a pass of the post chain: where there is none, only when it was asked for by name - it then gets a short
    // chain of its own)
    const aoAsked = g.ambientOcclusion && g.ambientOcclusion !== 'auto';
    if (aoAsked) p.ao = g.ambientOcclusion;
    else if (p.post === 'off') p.ao = 'off';
    if (g.antialias !== 'auto') p.antialias = g.antialias;
    if (g.viewDistance !== 'auto') p.viewDistance = VIEW_DIST[g.viewDistance];
    if (g.trafficDensity !== 'auto') p.traffic = TRAFFIC[g.trafficDensity];
    if (g.particles !== 'auto') p.particles = PARTICLES[g.particles];
    p.motionBlur = g.motionBlur;
    this.preset = p;
    bus.emit('quality:changed', { level, preset: p });
    return p;
  }
}
