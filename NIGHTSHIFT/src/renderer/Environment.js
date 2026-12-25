// Environment: time-of-day controller, sky dome (gradient + stars + moon + clouds), fog,
// sun/moon light with player-following shadows, procedural reflection cubemap, and weather
// (clear / cloudy / rain with GPU-friendly rain streaks and wet roads).
import * as THREE from 'three';
import { clamp, lerp, smoothstep, damp, rng } from '../core/util.js';
import { moonTex, cloudTex, cloudNoise, radialGlow } from './Textures.js';

// keyframes by hour
// (colours as the screen shows them: a sun of '#ff8a50' is, in light, four parts red to one green - deeper than a setting
// sun ever is on the ground; the roads went purple under it, and the roofs blood red)
const KEYS = [
  { h: 0, skyTop: '#02040b', skyHor: '#1e1c28', glow: '#4a2c1a', sun: '#8fa8e0', sunI: 0.42, hemiS: '#26334d', hemiG: '#3a2a1a', hemiI: 1.25, fog: '#0a0e16', exp: 1.31, night: 1 },
  { h: 5.2, skyTop: '#060a18', skyHor: '#2a2436', glow: '#5a3020', sun: '#8fa8e0', sunI: 0.25, hemiS: '#23304a', hemiG: '#0a0a0e', hemiI: 0.9, fog: '#141824', exp: 1.25, night: 0.9 },
  { h: 6.5, skyTop: '#3a5a8a', skyHor: '#e8a070', glow: '#ff9a50', sun: '#ffbf8c', sunI: 2.6, hemiS: '#8aa0c0', hemiG: '#3a3028', hemiI: 0.74, fog: '#9a8a88', exp: 1.18, night: 0.35 },
  { h: 9, skyTop: '#3a6ab0', skyHor: '#b8cce0', glow: '#fff0d0', sun: '#ffedcf', sunI: 5.2, hemiS: '#bccbe0', hemiG: '#7a6a56', hemiI: 0.88, fog: '#a8b8c8', exp: 1.3, night: 0 },
  { h: 13, skyTop: '#2e62b0', skyHor: '#c0d4e8', glow: '#ffffff', sun: '#fff3e0', sunI: 6.3, hemiS: '#c2d0e2', hemiG: '#806e58', hemiI: 0.84, fog: '#b0c0d0', exp: 1.33, night: 0 },
  { h: 17, skyTop: '#3a5c98', skyHor: '#e0c0a0', glow: '#ffc080', sun: '#ffd0a0', sunI: 4.4, hemiS: '#b0b8d0', hemiG: '#6a5440', hemiI: 0.84, fog: '#b0a8a0', exp: 1.22, night: 0.05 },
  { h: 18.6, skyTop: '#2a2c58', skyHor: '#ee8458', glow: '#ff7a3c', sun: '#ffb680', sunI: 1.6, hemiS: '#7583a8', hemiG: '#352d28', hemiI: 0.78, fog: '#6a5c62', exp: 1.19, night: 0.5 },
  { h: 19.8, skyTop: '#0a0e24', skyHor: '#3a2a40', glow: '#a04830', sun: '#9ab0e0', sunI: 0.35, hemiS: '#2a3450', hemiG: '#0a0a10', hemiI: 0.9, fog: '#161826', exp: 1.25, night: 0.9 },
  { h: 24, skyTop: '#02040b', skyHor: '#1e1c28', glow: '#4a2c1a', sun: '#8fa8e0', sunI: 0.42, hemiS: '#26334d', hemiG: '#3a2a1a', hemiI: 1.25, fog: '#0a0e16', exp: 1.31, night: 1 },
];
export const TIME_PRESETS = { morning: 7.2, day: 13, evening: 18.7, night: 23.3 };

const _anti = new THREE.Color(), c1 = new THREE.Color(), c2 = new THREE.Color(), _envTop = new THREE.Color();
function lerpColor(a, b, t, out) { c1.set(a); c2.set(b); return out.copy(c1).lerp(c2, t); }

// weather states (rain 0..1, cloud cover 0..1, fog multiplier); storms add lightning and thunder
const _grey = new THREE.Color();
export const WEATHER = {
  clear: { rain: 0, cloud: 0.15 }, cloudy: { rain: 0, cloud: 0.75 }, fog: { rain: 0, cloud: 0.6, fog: 3.2 },
  drizzle: { rain: 0.3, cloud: 0.85, fog: 1.2 }, rain: { rain: 0.7, cloud: 0.95 }, heavy: { rain: 1, cloud: 1, fog: 1.5 },
  storm: { rain: 1, cloud: 1, fog: 1.6, storm: true },
};

const _bounce = new THREE.Color('#e8d2b0');
export class Environment {
  // look: the WebGPU renderer's node materials (NodeLook.js), when the game runs on it
  constructor(scene, renderer, preset, look = null) {
    this.scene = scene;
    this.renderer = renderer;
    this.look = look;
    this.preset = preset;
    this.hour = TIME_PRESETS.night;
    this.mode = 'night';
    this.weather = 'clear';
    this.targetWeather = 'clear';
    this.rain = 0; this.cloud = 0.15; this.wetness = 0;
    this.listeners = [];
    this.state = { night: 1 };
    this._colors = { skyTop: new THREE.Color(), skyHor: new THREE.Color(), glow: new THREE.Color(), sun: new THREE.Color(), hemiS: new THREE.Color(), hemiG: new THREE.Color(), fog: new THREE.Color() };

    // lights
    this.hemi = new THREE.HemisphereLight(0x1c2940, 0x07080c, 0.55);
    scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0x8fa8e0, 0.3);
    this.sun.castShadow = preset.shadows !== 'off';
    this._configureShadow();
    scene.add(this.sun, this.sun.target);
    // fog
    scene.fog = new THREE.FogExp2(0x0a0e16, 0.002);
    this._buildSky();
    this._buildRain();
    this.envCanvasKey = '';
    this.update(0, new THREE.Vector3(), true);
  }

  onChange(fn) { this.listeners.push(fn); }

  _configureShadow() {
    const s = this.sun.shadow;
    const size = this.preset.shadowMapSize || 1024;
    s.mapSize.set(size, size);
    // the shadowed ground round the player: wider with the map's size (ultra 110 m at 5 cm a texel), and the edge
    // softened over a few texels (a penumbra of 10-15 cm: the sun isn't a point)
    const r = this.preset.shadows !== 'high' ? 45 : size >= 4096 ? 110 : 70;
    s.radius = this.preset.shadows !== 'high' ? 1.3 : size >= 4096 ? 2.4 : 1.8;
    s.camera.left = -r; s.camera.right = r; s.camera.top = r; s.camera.bottom = -r;
    s.camera.near = 1; s.camera.far = 400;
    s.bias = -0.0004; s.normalBias = 0.04;
    s.camera.updateProjectionMatrix();
    // (made again at its new size. On WebGPU the renderer's shadow node keeps hold of it and sizes it by mapSize itself:
    // let go here, the next frame was drawn with a destroyed texture, and was black)
    if (this.renderer.isWebGLRenderer) { s.map?.dispose(); s.map = null; }
  }

  applyPreset(p) {
    this.preset = p;
    this.sun.castShadow = p.shadows !== 'off';
    this._configureShadow();
    this._rebuildRainCount();
    this.envCanvasKey = '';
  }

  setTimeMode(mode) {
    this.mode = mode;
    if (TIME_PRESETS[mode] !== undefined) this.hour = TIME_PRESETS[mode];
    this.envCanvasKey = '';
  }
  setWeather(w) { this.targetWeather = w; }

  // which way is east (1: +x, -1: -x), and how far to the north (+) or south (-) of overhead the sun passes
  setSunPath(east, across) { this._east = east; this._across = across; this.envCanvasKey = ''; this.update(0, this.sun.target.position.clone(), true); }

  // the horizon's colour some way round from the sun (az: 1 toward it, -1 opposite). With the sun low the glow is on
  // its own side: opposite, the horizon is the earth's shadow coming up, a dull blue-mauve
  _horAt(C, az, low, out) {
    out.copy(C.skyHor);
    const k = low * 0.82 * smoothstep(0.55, -0.6, az);
    if (k > 0) { const l = out.r * 0.3 + out.g * 0.59 + out.b * 0.11; out.lerp(_anti.setRGB(l * 0.74, l * 0.72, l * 0.98), k); }
    return out;
  }

  // ------------------------------------------------------------------ sky
  _buildSky() {
    const geo = new THREE.SphereGeometry(4000, 48, 24);
    const col = new Float32Array(geo.attributes.position.count * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.skyMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false });
    this.sky = new THREE.Mesh(geo, this.skyMat);
    this.sky.renderOrder = -10;
    this.sky.frustumCulled = false;
    this.scene.add(this.sky);
    // stars
    const R = rng(3);
    // (as they are: a few bright ones, many faint, most of them only just there. All of one brightness and two pixels
    // square, they were confetti)
    const N = 2600;
    const sp = new Float32Array(N * 3), sc = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const a = R() * Math.PI * 2, e = Math.asin(0.08 + R() * 0.92);
      const r = 15500; // beyond the farthest mountains, so peaks hide the stars behind them
      sp[i * 3] = Math.cos(a) * Math.cos(e) * r; sp[i * 3 + 1] = Math.sin(e) * r; sp[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
      const b = Math.min(1, 0.09 / (R() ** 0.62 + 0.03)) * Math.min(1, 0.35 + Math.sin(e) * 1.6), t = R();   // (dimmer low down, through the haze)
      sc[i * 3] = b * (t < 0.2 ? 1 : 0.85); sc[i * 3 + 1] = b * 0.9; sc[i * 3 + 2] = b * (t > 0.8 ? 1 : 0.95);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    sg.setAttribute('color', new THREE.BufferAttribute(sc, 3));
    this.starMat = new THREE.PointsMaterial({ size: 1.5, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 1, fog: false, depthWrite: false });
    this.stars = new THREE.Points(sg, this.starMat);
    this.stars.frustumCulled = false; this.stars.renderOrder = -9;
    this.scene.add(this.stars);
    // moon & sun sprites
    this.moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex(), fog: false, depthWrite: false, transparent: true, color: 0xffffff }));
    this.moon.scale.setScalar(1700); this.moon.renderOrder = -8;
    this.sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialGlow('rgba(255,250,235,1)', 'rgba(255,200,140,0.35)'), fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }));
    this.sunSprite.scale.setScalar(2800); this.sunSprite.renderOrder = -8;
    this.scene.add(this.moon, this.sunSprite);
    if (this.renderer.isWebGLRenderer || this.look) { this._cloudDome(); return; }
    // cloud layer (big textured plane high above, follows camera): whatever renderer the dome isn't written for
    const ct = cloudTex();
    ct.repeat.set(9, 9);
    this.cloudMat = new THREE.MeshBasicMaterial({ map: ct, transparent: true, opacity: 0.4, fog: false, depthWrite: false, color: 0x303848 });
    this.clouds = new THREE.Mesh(new THREE.PlaneGeometry(30000, 30000), this.cloudMat);
    this.clouds.rotation.x = Math.PI / 2;
    this.clouds.position.y = 1500; this.clouds.renderOrder = -7; this.clouds.frustumCulled = false;
    this.scene.add(this.clouds);
  }

  // The clouds: a layer 1.4 km up, drawn on a dome round the camera at the far plane (so hills stand in front of it).
  // Each pixel's ray is taken to the layer - a shell round an earth small enough that the layer comes down to the
  // horizon instead of crowding into a line above it - and the cloud there read from tiling noise: shapes, broken
  // edges, and a slow change from clear stretches to banks. How much there is follows the weather (scattered
  // cumulus on a clear day, a grey lid in the rain). Lit by the sun or the moon: thin edges and the side toward the
  // light bright, the thick middles grey beneath, a glow through them round the sun; far ones fade into the haze.
  _cloudDome() {
    // (WebGPU: the same dome as a node material)
    if (this.look) {
      const { mat, U } = this.look.cloudDome(cloudNoise());
      this.cloudMat = mat; this.cloudU = U;
      this.clouds = new THREE.Mesh(new THREE.SphereGeometry(3800, 32, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), mat);
      this.clouds.renderOrder = -7; this.clouds.frustumCulled = false;
      this.cloudDrift = [0, 0];
      this.scene.add(this.clouds);
      return;
    }
    const U = this.cloudU = {
      uNoise: { value: cloudNoise() }, uOff: { value: new THREE.Vector2() }, uCover: { value: 0.15 },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uLit: { value: new THREE.Color() }, uShade: { value: new THREE.Color() },
      uHor: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
    };
    const mat = this.cloudMat = new THREE.MeshBasicMaterial({ transparent: true, fog: false, depthWrite: false, side: THREE.BackSide });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = 'varying vec3 vCloudDir;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        vCloudDir = (modelMatrix * vec4(transformed, 1.0)).xyz - cameraPosition;
        gl_Position.z = gl_Position.w;`);
      sh.fragmentShader = `uniform sampler2D uNoise; uniform vec2 uOff; uniform float uCover;
        uniform vec3 uSunDir, uLit, uShade, uHor, uGlow;
        varying vec3 vCloudDir;
        float cloudN(vec2 uv) { return texture2D(uNoise, uv).r * 0.6 + texture2D(uNoise, uv * 3.7 + 0.37).g * 0.28 + texture2D(uNoise, uv * 13.1 + 0.71).r * 0.12; }
        ` + sh.fragmentShader.replace('#include <map_fragment>', `{
          vec3 d = normalize(vCloudDir);
          if (d.y < 0.003) discard;
          const float RE = 60000.0, CH = 1400.0;
          float t = sqrt(RE * RE * d.y * d.y + 2.0 * RE * CH + CH * CH) - RE * d.y;   // metres along the ray to the layer
          vec2 uv = d.xz * t / 16000.0 + uOff;
          float bank = texture2D(uNoise, uv * 0.23 + 0.11).b;
          float thr = mix(0.68, 0.24, clamp(uCover + (bank - 0.5) * 0.7 * (1.0 - uCover), 0.0, 1.0));
          float n = cloudN(uv);
          float dens = smoothstep(thr, thr + 0.12, n);
          if (dens < 0.004) discard;
          // toward the sun, a step across the layer: thinner there, and this is the cloud's bright side
          vec2 sd = uSunDir.xz / max(length(uSunDir.xz), 0.001);
          float sunward = clamp((n - cloudN(uv + sd * 0.012)) * 6.0, -1.0, 1.0);
          float core = smoothstep(thr + 0.05, thr + 0.36, n);
          vec3 col = mix(uShade, uLit, clamp(1.0 - (0.6 + 0.3 * uCover) * core + 0.32 * sunward, 0.0, 1.1));
          col += uGlow * pow(max(dot(d, uSunDir), 0.0), 10.0) * (1.0 - 0.85 * core);
          col = mix(col, uHor, (1.0 - exp(-t / 15000.0)) * 0.85);
          diffuseColor.rgb = col;
          diffuseColor.a *= dens * smoothstep(0.003, 0.05, d.y);
        }`);
    };
    mat.customProgramCacheKey = () => 'cloudDome';
    this.clouds = new THREE.Mesh(new THREE.SphereGeometry(3800, 32, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), mat);
    this.clouds.renderOrder = -7; this.clouds.frustumCulled = false;
    this.cloudDrift = [0, 0];
    this.scene.add(this.clouds);
  }

  _paintSky(C, sunDir) {
    const geo = this.sky.geometry;
    const pos = geo.attributes.position, col = geo.attributes.color;
    const v = new THREE.Vector3(), c = new THREE.Color();
    const cloudDim = 1 - this.cloud * 0.45, low = 1 - smoothstep(0.1, 0.45, Math.abs(sunDir.y)), sl = Math.hypot(sunDir.x, sunDir.z) || 1;
    // (the same sky for the water to mirror: its colour low down toward the sun and away from it, and overhead)
    {
      const R = (this.state.mirror ||= { sunward: new THREE.Color(), away: new THREE.Color(), top: new THREE.Color(), dir: new THREE.Vector2() }), oc = smoothstep(0.45, 1, this.cloud) * 0.85;
      this._horAt(C, 1, low, R.sunward).lerp(C.glow, 0.25 * (1 - this.state.night)); this._horAt(C, -1, low, R.away); R.top.copy(C.skyTop); R.dir.set(sunDir.x / sl, sunDir.z / sl);
      for (const c of [R.sunward, R.away, R.top]) { const l = (c.r * 0.3 + c.g * 0.59 + c.b * 0.11) * 1.05; c.lerp(_grey.setRGB(l, l * 1.01, l * 1.04), oc).multiplyScalar(cloudDim + (1 - cloudDim) * 0.3); }
    }
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).normalize();
      const e = Math.max(0, v.y);
      this._horAt(C, (v.x * sunDir.x + v.z * sunDir.z) / (sl * (Math.hypot(v.x, v.z) || 1)), low, c).lerp(C.skyTop, Math.pow(smoothstep(0, 0.55 - 0.13 * low, e), 0.8));
      // horizon glow towards the sun + city light pollution (warm) all around at night
      const toward = Math.max(0, v.dot(sunDir));
      const g = Math.pow(toward, 6) * smoothstep(0.5, 0, e) * (1 - this.state.night * 0.6);
      c.lerp(C.glow, clamp(g, 0, 1));
      const pollution = this.state.night * smoothstep(0.25, 0, e) * 0.5;
      c.r += 0.09 * pollution; c.g += 0.055 * pollution; c.b += 0.035 * pollution;
      if (v.y < 0) c.copy(C.fog);
      // overcast: the blue goes out of the sky, a flat grey takes over
      const oc = smoothstep(0.45, 1, this.cloud) * 0.85;
      if (oc > 0) { const l = (c.r * 0.3 + c.g * 0.59 + c.b * 0.11) * 1.05; c.lerp(_grey.setRGB(l, l * 1.01, l * 1.04), oc); }
      c.multiplyScalar(cloudDim + (1 - cloudDim) * 0.3);
      col.setXYZ(i, c.r, c.g, c.b);
    }
    col.needsUpdate = true;
  }

  // the cloud dome's place, drift and light for this frame (sunI: the sun's strength before the clouds dim it)
  _updateClouds(dt, C, focus, view, lightDir, sunDir, sunI, night) {
    const U = this.cloudU, D = this.cloudDrift, cover = this.cloud;
    this.clouds.position.copy(focus);
    // (the layer's own coordinates, kept small: the noise is read at this and at multiples of it, which 100 keeps whole)
    D[0] = (D[0] + dt * 0.0006) % 100; D[1] = (D[1] + dt * 0.00022) % 100;
    U.uOff.value.set((((view.x / 16000 + D[0]) % 100) + 100) % 100, (((view.z / 16000 + D[1]) % 100) + 100) % 100);
    U.uCover.value = cover;
    U.uSunDir.value.copy(lightDir);
    const day = smoothstep(0.3, 2.8, sunI), oc = smoothstep(0.5, 1, cover);
    // the horizon the far ones fade into: the painted sky's (see _paintSky)
    const hor = this._horAt(C, 0, 1 - smoothstep(0.1, 0.45, Math.abs(sunDir.y)), U.uHor.value), dim = 1 - cover * 0.45;
    if (oc > 0) { const l = (hor.r * 0.3 + hor.g * 0.59 + hor.b * 0.11) * 1.05; hor.lerp(_grey.setRGB(l, l * 1.01, l * 1.04), oc * 0.85); }
    hor.multiplyScalar(dim + (1 - dim) * 0.3);
    // sunlit: the sun's own colour (white at noon, orange at dusk, the moon's blue-grey at night); under a full lid
    // the bright tops aren't seen from below, and it is the sky's pale grey
    U.uLit.value.copy(C.sun).multiplyScalar(0.045 + day).lerp(_grey.copy(hor).multiplyScalar(1.12), oc * 0.75);
    // shaded: the light of the sky overhead on the cloud's body, greyed (blue-grey by day, a purple-grey against the
    // orange of dusk), darker the more cloud there is and with rain in it; a town's lamps on it at night
    const sh = U.uShade.value.copy(C.hemiS).lerp(C.skyTop, 0.25), sl = sh.r * 0.3 + sh.g * 0.59 + sh.b * 0.11;
    sh.lerp(_grey.setRGB(sl, sl, sl), 0.5).multiplyScalar((0.66 - 0.2 * this.rain) * (1 - 0.3 * cover));
    sh.r += 0.03 * night; sh.g += 0.019 * night; sh.b += 0.014 * night;
    U.uGlow.value.copy(C.glow).multiplyScalar(0.42 * day * (1 - 0.7 * oc) * smoothstep(-0.22, -0.02, sunDir.y));
  }

  // ------------------------------------------------------------------ reflection cubemap
  _paintEnvMap(C, sunDir) {
    const n = this.preset.envMapSize;
    const night = this.state.night;
    const key = `${n}:${Math.round(night * 10)}:${Math.round(this.hour)}:${Math.round(this.cloud * 4)}`;
    if (key === this.envCanvasKey) return;
    this.envCanvasKey = key;
    const R = rng(42);
    const faces = [];
    // the cubemap also drives diffuse ambient: a pure zenith blue turns every road navy, so the
    // upper sky here is the average radiance of the dome (zenith blended toward the horizon)
    const low = 1 - smoothstep(0.1, 0.45, Math.abs(sunDir.y)), hor = new THREE.Color();
    const top = '#' + _envTop.copy(C.skyTop).lerp(this._horAt(C, 0, low, hor), night > 0.5 ? 0.15 : 0.55 - 0.2 * low).getHexString();
    for (let f = 0; f < 6; f++) {
      const cv = document.createElement('canvas'); cv.width = cv.height = n;
      const ctx = cv.getContext('2d');
      if (f === 2) { // +Y sky
        ctx.fillStyle = top; ctx.fillRect(0, 0, n, n);
        if (night < 0.5) {
          const gg = ctx.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n * 0.7);
          gg.addColorStop(0, 'rgba(255,250,240,0.3)'); gg.addColorStop(1, 'rgba(255,250,240,0)');
          ctx.fillStyle = gg; ctx.fillRect(0, 0, n, n);
        }
      } else if (f === 3) { // -Y ground
        ctx.fillStyle = night > 0.5 ? '#0b0b0d' : '#3a3a3c'; ctx.fillRect(0, 0, n, n);
      } else {
        const g = ctx.createLinearGradient(0, 0, 0, n);
        g.addColorStop(0, top);
        g.addColorStop(0.46, '#' + this._horAt(C, [sunDir.x, -sunDir.x, 0, 0, sunDir.z, -sunDir.z][f] / (Math.hypot(sunDir.x, sunDir.z) || 1), low, hor).getHexString());
        g.addColorStop(0.5, night > 0.5 ? '#1a1410' : '#6a6a68');
        g.addColorStop(1, night > 0.5 ? '#050506' : '#303032');
        ctx.fillStyle = g; ctx.fillRect(0, 0, n, n);
        // city silhouette with lit windows along the horizon
        const base = n * 0.5;
        for (let x = 0; x < n; x += n / 24) {
          const h = n * (0.04 + R() * 0.18);
          ctx.fillStyle = night > 0.5 ? '#07080a' : '#58606a';
          ctx.fillRect(x, base - h, n / 24 + 1, h);
          if (night > 0.3) {
            for (let k = 0; k < 8; k++) {
              ctx.fillStyle = R() < 0.5 ? `rgba(255,${190 + R() * 50 | 0},${120 + R() * 80 | 0},${0.6 * night})` : `rgba(180,210,255,${0.4 * night})`;
              ctx.fillRect(x + R() * n / 24, base - R() * h, Math.max(1, n / 128), Math.max(1, n / 128));
            }
          }
        }
        // street light glows (these make car paint sparkle at night)
        if (night > 0.3) {
          for (let k = 0; k < 14; k++) {
            const x = R() * n, y = base - n * (0.02 + R() * 0.08), r = n * (0.03 + R() * 0.05);
            const gg = ctx.createRadialGradient(x, y, 0, x, y, r);
            const warm = R() < 0.7;
            gg.addColorStop(0, warm ? `rgba(255,200,140,${night})` : `rgba(160,200,255,${night})`); gg.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = gg; ctx.fillRect(x - r, y - r, r * 2, r * 2);
          }
          // a couple of overhead light bars (tunnel/lamp reflections on roofs)
          ctx.fillStyle = `rgba(255,220,170,${0.35 * night})`;
          ctx.fillRect(n * 0.3, n * 0.08, n * 0.4, n * 0.02);
        } else {
          // soft sun bounce
          const gg = ctx.createRadialGradient(n / 2, n * 0.2, 0, n / 2, n * 0.2, n * 0.6);
          gg.addColorStop(0, 'rgba(255,255,255,0.45)'); gg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = gg; ctx.fillRect(0, 0, n, n);
        }
      }
      faces.push(cv);
    }
    if (this.envMap) this.envMap.dispose();
    const cube = new THREE.CubeTexture(faces);
    cube.colorSpace = THREE.SRGBColorSpace;
    cube.needsUpdate = true;
    this.envMap = cube;
    this.scene.environment = cube;
    this.scene.environmentIntensity = night > 0.5 ? 1.6 : 0.62;   // (by day the sun does the work: a strong one over a thin sky, or everything looks overcast)
  }

  // ------------------------------------------------------------------ rain
  // Rain: every drop is simulated (falls at ~9 m/s, drifts with the wind) and drawn as a short streak
  // along its velocity relative to the viewer over a camera exposure, so it slants toward you when you
  // drive and stretches with speed. Streaks taper (bright head, faint tail) and vary in length and
  // brightness. One LineSegments draw call; positions are rewritten each frame (a few thousand drops).
  _buildRain() {
    this.rainMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.4, fog: true, depthWrite: false });
    this.rainGroup = new THREE.Group();
    this.scene.add(this.rainGroup);
    this.wind = { x: 0, z: 0, t: 0 };
    this._rebuildRainCount();
  }
  _rebuildRainCount() {
    for (const c of [...this.rainGroup.children]) { c.geometry.dispose(); this.rainGroup.remove(c); }
    const N = this.preset.rainDrops;
    const R = rng(7);
    this.rainBox = { w: 34, h: 16 };
    const d = (this.drops = { n: N, x: new Float32Array(N), y: new Float32Array(N), z: new Float32Array(N), v: new Float32Array(N), len: new Float32Array(N), });
    const col = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) {
      d.x[i] = (R() - 0.5) * this.rainBox.w; d.z[i] = (R() - 0.5) * this.rainBox.w; d.y[i] = R() * this.rainBox.h;
      d.v[i] = 7.5 + R() * 2.5;          // terminal velocity of 1-3 mm drops
      d.len[i] = 0.6 + R() * 0.8;        // streak length spread
      const b = 0.45 + R() * 0.55;       // brightness spread; tail fades to a quarter
      col.set([0.74 * b, 0.8 * b, 0.9 * b, 0.19 * b, 0.21 * b, 0.25 * b], i * 6);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.LineSegments(g, this.rainMat);
    m.frustumCulled = false;
    this.rainGroup.add(m);
    this.rainLines = m;
  }

  _updateRain(dt, cam, vel) {
    const d = this.drops, B = this.rainBox, W = B.w, half = W / 2;
    const w = this.wind;
    // gusting wind
    w.t += dt;
    w.x = Math.sin(w.t * 0.13) * 1.6 + Math.sin(w.t * 0.71) * 0.5;
    w.z = Math.cos(w.t * 0.09) * 1.2 + Math.sin(w.t * 0.53) * 0.4;
    const vx = vel?.vx || 0, vz = vel?.vz || 0;
    const pos = this.rainLines.geometry.attributes.position.array;
    const count = Math.min(d.n, Math.ceil(d.n * Math.min(1, this.rain * 1.1)));
    const bottom = cam.y - 5, top = bottom + B.h;
    const EXPO = 0.055; // s: how far a drop travels while the "shutter" is open (motion-blur length)
    for (let i = 0; i < count; i++) {
      let y = d.y[i] - d.v[i] * dt;
      let x = d.x[i] + w.x * dt, z = d.z[i] + w.z * dt;
      // keep the drop field centred on the camera (wraps any distance, e.g. after a teleport)
      if (y < bottom || y > top) y = bottom + (((y - bottom) % B.h) + B.h) % B.h;
      if (x - cam.x > half || x - cam.x < -half) x = cam.x - half + (((x - cam.x + half) % W) + W) % W;
      if (z - cam.z > half || z - cam.z < -half) z = cam.z - half + (((z - cam.z + half) % W) + W) % W;
      d.x[i] = x; d.y[i] = y; d.z[i] = z;
      // relative velocity to the viewer -> streak direction and length
      const k = EXPO * d.len[i];
      let tx = (w.x - vx) * k, ty = -d.v[i] * k, tz = (w.z - vz) * k;
      // drops right at the lens would read as giant slashes: shrink them
      const near = Math.hypot(x - cam.x, z - cam.z, y - cam.y);
      if (near < 2.5) { const f = near / 2.5; tx *= f; ty *= f; tz *= f; }
      const o = i * 6;
      pos[o] = x; pos[o + 1] = y; pos[o + 2] = z;
      pos[o + 3] = x - tx; pos[o + 4] = y - ty; pos[o + 5] = z - tz;
    }
    this.rainLines.geometry.setDrawRange(0, count * 2);
    this.rainLines.geometry.attributes.position.needsUpdate = true;
  }

  // ------------------------------------------------------------------ update
  update(dt, focus, force = false, viewPos = null) {
    if (this.mode === 'cycle') this.hour = (this.hour + dt * (24 / (48 * 60))) % 24; // 48 real minutes per game day (GTA pace)
    else if (this.mode === 'real') { const d = new Date(); this.hour = d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; }
    // weather transitions
    // weather states: rain intensity, cloud cover, extra fog (monsoon showers grade from drizzle to storm)
    const W = WEATHER[this.targetWeather] || WEATHER.clear;
    const targetRain = W.rain, targetCloud = W.cloud;
    this.fogK = damp(this.fogK ?? 1, W.fog ?? 1, 0.25, dt);
    this.storm = W.storm ? 1 : 0;
    // lightning: a flash now and then in a storm, thunder a moment later
    if (this.storm && dt > 0 && Math.random() < dt * 0.06) { this.flash = 1; this.onThunder?.(0.4 + Math.random() * 1.6); }
    this.flash = Math.max(0, (this.flash || 0) - dt * 5);
    const prevRain = this.rain, prevCloud = this.cloud;
    this.rain = damp(this.rain, targetRain, 0.35, dt);
    this.cloud = damp(this.cloud, targetCloud, 0.3, dt);
    this.wetness = damp(this.wetness, Math.max(targetRain, this.rain > 0.2 ? 1 : 0), this.rain > 0.1 ? 0.3 : 0.05, dt);
    if (force) { this.rain = targetRain; this.cloud = targetCloud; this.wetness = targetRain; }
    this.weather = this.rain > 0.5 ? 'rain' : this.rain > 0.15 ? 'drizzle' : this.cloud > 0.5 ? 'cloudy' : 'clear';

    // time of day interpolation
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1].h <= this.hour) i++;
    const a = KEYS[i], b = KEYS[i + 1];
    const t = clamp((this.hour - a.h) / (b.h - a.h), 0, 1);
    const C = this._colors;
    for (const k of ['skyTop', 'skyHor', 'glow', 'sun', 'hemiS', 'hemiG', 'fog']) lerpColor(a[k], b[k], t, C[k]);
    const night = lerp(a.night, b.night, t);
    const changed = force || (this.flash || 0) > 0 || Math.abs(night - (this.state.night ?? -1)) > 0.002 || Math.abs(prevCloud - this.cloud) > 0.002 || Math.abs(prevRain - this.rain) > 0.002 || this.mode === 'cycle' || (this.mode === 'real' && Math.abs(this.hour - (this._lastRealHour ?? -9)) > 0.01);
    if (this.mode === 'real' && changed) this._lastRealHour = this.hour;
    this.state.night = night;
    this.state.hour = this.hour;

    // sun direction: rises east (+x; -x in Kerala: see setSunPath), sets west
    const sunAng = ((this.hour - 6) / 12) * Math.PI;
    // mid-latitude path: the sun peaks ~57° up (not overhead), so buildings throw shadows across streets
    const sunDir = new THREE.Vector3(Math.cos(sunAng) * (this._east ?? 1), Math.sin(sunAng) * 0.78, this._across ?? 0.5).normalize();
    const moonDir = new THREE.Vector3(-0.4, 0.55, -0.7).normalize();
    const lightDir = night > 0.6 ? moonDir : sunDir.y > 0.05 ? sunDir : moonDir;
    const cloudDim = 1 - this.cloud * 0.55;
    this.sun.color.copy(C.sun);
    this.sun.intensity = lerp(a.sunI, b.sunI, t) * cloudDim;
    this.sun.position.copy(focus).addScaledVector(lightDir, 200);
    this.sun.target.position.copy(focus);
    this.hemi.color.copy(C.hemiS); this.hemi.groundColor.copy(C.hemiG);
    this.hemi.intensity = lerp(a.hemiI, b.hemiI, t) * (0.75 + 0.25 * cloudDim) + (this.flash || 0) * 2.5;
    // (between tall buildings most of the light in the shade has come off the sunlit walls across the street, not
    // straight from the sky: lit by the sky alone, Port Halvern's streets were navy blue at noon)
    if (this.haze === undefined || this.haze <= 1) { const k = (1 - night) * (1 - this.rain * 0.7); this.hemi.color.lerp(_bounce, 0.6 * k); this.hemi.intensity *= 1 + 0.75 * k; }
    const fogC = C.fog.clone().lerp(new THREE.Color(0x3a4048), this.rain * (1 - night) * 0.5);
    // tropical humidity (Kerala): a pale haze by day
    if (this.haze > 1) fogC.lerp(new THREE.Color(0xc2ccd0), Math.min(0.45, (this.haze - 1) * 0.3) * (1 - night));
    this.scene.fog.color.copy(fogC);
    const vd = this.preset.viewDistance;
    // long-range atmosphere: the far city (CityImpostor) and the landscape fill in past the streamed chunks,
    // so fog no longer has to hide the view distance; rain and night still close it in
    this.scene.fog.density = 0.00024 * (1 + this.rain * 2.6 + this.cloud * 0.3) * (night > 0.5 ? 1.3 : 1) * (vd < 500 ? 2.2 : 1) * (this.haze || 1) * (this.fogK ?? 1);
    // (the film curve holds the dark end down more than the neutral one: a little more exposure after dark with it)
    this.renderer.toneMappingExposure = lerp(a.exp, b.exp, t) * (this.renderer.toneMapping === THREE.AgXToneMapping || this.renderer.toneMapping === THREE.CustomToneMapping ? 1 + 0.3 * night : 1);
    this.sky.position.copy(focus); this.stars.position.copy(focus);
    // (the stars come out as the dusk goes, not with the sun still colouring the horizon)
    this.starMat.opacity = clamp(night * 2.2 - 1.1, 0, 1) * (1 - this.cloud * 0.9);
    this.moon.position.copy(focus).addScaledVector(moonDir, 15000);
    this.moon.material.opacity = clamp(night, 0, 1) * (1 - this.cloud * 0.7);
    this.sunSprite.position.copy(focus).addScaledVector(sunDir, 15000);
    this.sunSprite.material.opacity = clamp(1 - night * 1.5, 0, 1) * (sunDir.y > -0.05 ? 1 : 0) * cloudDim;
    // (the clouds' light is the sun's until night has fallen - from under the horizon at dusk - then the moon's)
    if (this.cloudU) this._updateClouds(dt, C, focus, viewPos || focus, night > 0.6 ? moonDir : sunDir, sunDir, lerp(a.sunI, b.sunI, t), night);
    else {
      this.clouds.position.set(focus.x, 1500, focus.z);
      this.cloudMat.map.offset.x += dt * 0.0008; this.cloudMat.map.offset.y += dt * 0.0003;
      this.cloudMat.opacity = 0.18 + this.cloud * 0.6;
      this.cloudMat.color.copy(C.skyHor).lerp(new THREE.Color(night > 0.5 ? 0x1a1c24 : 0xcfd6e0), 0.5).multiplyScalar(night > 0.5 ? 0.9 : 1);
    }

    if (changed) {
      this._paintSky(C, sunDir);
      this._paintEnvMap(C, sunDir);
      for (const fn of this.listeners) fn(this.state, this);
    }

    // rain animation
    const vis = this.rain > 0.02 && !this.indoors;   // no rain falling in a room
    this.rainGroup.visible = vis;
    if (vis) {
      this.rainMat.opacity = Math.min(0.85, 0.3 + this.rain * 0.5) * (night > 0.5 ? 0.9 : 1);
      this._updateRain(dt, viewPos || focus, this.viewVel);
    }
    this.state.rain = this.rain; this.state.wetness = this.wetness; this.state.cloud = this.cloud;
    // indoors with the tube lights on: the sky light stands in for them (lights the player; nothing recompiles).
    // Put back by the forced update on the way out.
    if (this.indoorLamp > 0.5) { this.hemi.color.setHex(0xfff6e8); this.hemi.groundColor.setHex(0x9a9080); this.hemi.intensity = Math.max(this.hemi.intensity, 1.8 * this.indoorLamp); }
  }
}
