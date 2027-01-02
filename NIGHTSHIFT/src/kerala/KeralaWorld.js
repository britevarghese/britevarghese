// KeralaWorld: the real Kerala, all 14 districts, streamed in 2 km tiles built from OpenStreetMap and SRTM
// elevation (tools/kerala/build_tiles.py -> public/assets/world/kerala). Implements the parts of the
// WorldManager interface the game relies on (layout.groundHeight, collision, districtAt, update, ...).
// Coordinates: x = -east, z = north (metres) from Marine Drive, Kochi.
import { worshipMaterials } from '../places/Worship.js';
import { yardMaterial } from '../places/BusStand.js';
import { PlaceFronts } from './Places.js';
import { opens, shopWall } from '../world/Doorway.js';
import { shopTextures, deepFronts, realFronts, bladeSigns } from './ShopSigns.js';
import { ofWares, cratesGeometry, chairsGeometry, stallThings } from './WareProps.js';
import { nearTo } from '../core/Near.js';
import * as THREE from 'three';
import { IS_MOBILE } from '../core/QualityManager.js';
import { mergeFast as mergeGeometries } from '../core/MergeFast.js';   // (three's, with a fast path: see there)
import { CollisionWorld } from '../physics/Collision.js';
import { KeralaTile, TILE, C, ROAD_HALF, decodeBinary, ledgeGeometry } from './KeralaTile.js';
import * as TX from '../renderer/Textures.js';
import { KERALA_FACADE, KERALA_SHOP, waterNormal, FACADE_DEF } from '../renderer/Textures.js';
import { skinMaterial } from '../places/Skin.js';
import { keralaRoadMaterial, addSurfaceGrain, lateriteMaterial, vergeMaterial, wornPaint } from '../renderer/Materials.js';
import { makesWay } from '../offroad/Hole.js';
import { KeralaLaneGraph } from './KeralaLanes.js';
import { loadBuses } from '../traffic/Buses.js';
import { loadFerries } from '../water/Stops.js';
import { loadPlaces } from './RealPlaces.js';
import { loadRails, railMaterials } from '../rail/Rails.js';
import { loadAirports, fieldY, inField } from '../air/Field.js';
import { loadGrounds, addGrounds, groundMaterials } from '../places/Grounds.js';
import { loadFalls } from '../places/Falls.js';
import { loadParks } from '../places/Parks.js';
import { loadGhats } from '../places/River.js';
import { KeralaRouter } from './KeralaRouter.js';
import { KeralaTrees } from './KeralaTrees.js';
import { KeralaTea } from './KeralaTea.js';
import { GrassField } from './GrassField.js';
import { porchGeometries, porchY, clearPorch, pushGates, pavedAt } from './Porches.js';
import { Villas } from './Villas.js';
import { NearProps } from './NearProps.js';
const smooth = (a, b, x) => { const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a); return t * t * (3 - 2 * t); };
const hyp = (a, b) => Math.sqrt(a * a + b * b);   // (Math.hypot returned a fresh boxed number each call: garbage every frame)

const BASE = '/assets/world/kerala/';
// tiles loaded around the player (5 x 5 = 10 x 10 km; on a phone 3 x 3, which keeps the browser's memory in
// bounds: iOS closes a page that takes too much), and unloaded beyond KEEP
const RADIUS = IS_MOBILE ? 1 : 2;
function dropArray() { this.array = null; }
const KEEP = IS_MOBILE ? 2 : 3;
const NONE = [];

// where the game starts: Kannur town (Caltex junction, by the old bus stand), the home of the story
// (the story begins in Peravoor, up in the hills of Kannur district, and comes down to the city; what's counted from the city - its races, shops, masks - from KANNUR)
export const START = { x: 59600, z: 212274, name: 'Peravoor' }, KANNUR = { x: 98566, z: 209513, name: 'Kannur' };

// Water: live, not a flat sheet. Waves drawn in the shader (several trains of different size and speed, the
// surface gently heaving with them), crests a lighter green, the sky's colour reflected at low angles; the same for
// the sea, the backwaters, the rivers and the canals. (The map's coordinates run to 200 km: the shader works about
// an origin by the camera, each wave's phase there worked out on the CPU in double precision, so the GPU's sines
// stay small and smooth.)
// What it mirrors is the sky itself (Environment.state.mirror): it had the painted surroundings the cars' paint shines
// with, a town's roofs and all, and the open sea was laid with their oblongs. (Its glint no sharper than the picture's
// numbers can hold: at 0.07 rough the sun in it went past them, and black dots stood in the glitter.)
const WAVES = [[0.8, 0.6, 0.35, 1.2, 0.08], [-0.5, 0.86, 0.62, 1.7, 0.04], [0.2, -0.98, 1.3, 2.6, 0.018], [-0.9, -0.3, 2.7, 3.9, 0.008]]; // dir x, z; k; speed; height
// the ripples on them: a picture of them laid twice, crossing (metres to its side, its drift m/s; the second a quarter turn
// round), and once very wide for where the wind has roughened the water, and to bend the waves' long crests
const RIP = [[6.1, 0.42, 0.2], [13.7, -0.3, 0.5], [97, 0.8, 0.3], [2.3, 0.5, -0.22], [0.83, -0.27, 0.3]];   // (the last two: the small ones, drawn near by only)
function waterMaterial() {
  const u = { uHorS: { value: new THREE.Color(0x9fb4c0) }, uHorA: { value: new THREE.Color(0x9fb4c0) }, uTop: { value: new THREE.Color(0x4f7fb0) }, uSun: { value: new THREE.Vector2(1, 0) }, uOrigin: { value: new THREE.Vector2() }, uPh: { value: WAVES.map(() => 0) }, uRip: { value: waterNormal() }, uR0: { value: new THREE.Vector2() }, uR1: { value: new THREE.Vector2() }, uR2: { value: new THREE.Vector2() }, uR3: { value: new THREE.Vector2() }, uR4: { value: new THREE.Vector2() }, uMir: { value: null }, uMirK: { value: 0 }, uMirY: { value: 0 }, uMirM: { value: new THREE.Matrix4() }, uMirO: { value: new THREE.Matrix4() } };   // (uMir: what's on the banks, renderer/WaterMirror.js; uMirO: its matrix, from uOrigin)
  const m = new THREE.MeshStandardMaterial({ name: 'klWater', color: 0x1b4a52, roughness: 0.14, metalness: 0, transparent: true, opacity: 0.93 });
  // (it says of itself that it mirrors, in the alpha it leaves: AirPass; the least of what's there and its own 0.92 to 0.985)
  Object.assign(m, { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquationAlpha: THREE.MinEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
  m.userData.u = u;
  const n = WAVES.length, f = (v) => v.toFixed(4);
  const GLSL = `
    uniform vec2 uOrigin; uniform float uPh[${n}];
    const vec3 WV[${n}] = vec3[${n}](${WAVES.map((w) => `vec3(${f(w[0])}, ${f(w[1])}, ${f(w[2])})`).join(', ')});
    const float WA[${n}] = float[${n}](${WAVES.map((w) => f(w[4])).join(', ')});
    float wH(vec2 p) { float h = 0.0; for (int i = 0; i < ${n}; i++) h += WA[i] * sin(dot(WV[i].xy, p) * WV[i].z + uPh[i]); return h; }
    // (fw: the metres of water in a pixel; a train finer than that is left out, or it drew bands across the far sea)
    vec2 wG(vec2 p, float fw) { vec2 g = vec2(0.0); for (int i = 0; i < ${n}; i++) g += (1.0 - smoothstep(0.5, 2.4, fw * WV[i].z)) * WA[i] * WV[i].z * cos(dot(WV[i].xy, p) * WV[i].z + uPh[i]) * WV[i].xy; return g; }`;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'attribute float aSea; varying vec2 vLP; varying float vUp, vWY;\n' + GLSL + '\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec2 lp = (modelMatrix * vec4(transformed, 1.0)).xz - uOrigin; vUp = max(smoothstep(4.0, 16.0, (modelMatrix * vec4(transformed, 1.0)).y), 0.86 * (1.0 - aSea)); vWY = (modelMatrix * vec4(transformed, 1.0)).y; transformed.y += wH(lp) * 0.6; vLP = lp; }`);   // (vUp: a river of the hills is green and brown, not the sea's colour, and so are the backwaters)
    sh.fragmentShader = 'uniform vec3 uHorS, uHorA, uTop;\nuniform vec2 uSun, uR0, uR1, uR2, uR3, uR4;\nuniform sampler2D uRip, uMir; uniform float uMirK, uMirY; uniform mat4 uMirO;\nvarying vec2 vLP; varying float vUp, vWY;\n' + GLSL + '\n' + sh.fragmentShader
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 wB = texture2D(uRip, vLP / 97.0 + uR2).xy - 0.5, wA = texture2D(uRip, vLP / 6.1 + uR0).xy - 0.5, wC = texture2D(uRip, vec2(vLP.y, -vLP.x) / 13.7 + uR1).xy - 0.5;
        float wf = length(fwidth(vLP)); vec2 wD = (texture2D(uRip, vLP / 2.3 + uR3).xy - 0.5) * (1.0 - smoothstep(0.012, 0.07, wf)) + (texture2D(uRip, vec2(vLP.y, -vLP.x) / 0.83 + uR4).yx - 0.5) * 0.8 * (1.0 - smoothstep(0.004, 0.026, wf));
        vec2 wS = wG(vLP + wB * 14.0, wf) * 1.5 + wD * (0.22 + 0.4 * smoothstep(-0.12, 0.2, wB.x)) + (wA + vec2(-wC.y, wC.x)) * (0.16 + 0.5 * smoothstep(-0.12, 0.2, wB.x)); vec3 wN = normalize(vec3(-wS.x, 1.0, -wS.y)); normal = normalize((viewMatrix * vec4(wN, 0.0)).xyz);`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(0.034, 0.05, 0.024), vUp), mix(vec3(0.16, 0.42, 0.40), vec3(0.058, 0.08, 0.042), vUp), clamp(wH(vLP) * 5.0 + 0.3, 0.0, 1.0) * 0.45);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 wV = normalize((vec4(normalize(vViewPosition), 0.0) * viewMatrix).xyz), wR = reflect(-wV, wN); float wF = 0.02 + 0.85 * pow(1.0 - clamp(dot(wN, wV), 0.09, 1.0), 5.0), wE = abs(wR.y) + 0.06;
          vec3 wK = mix(mix(uHorA, uHorS, smoothstep(-0.6, 0.55, dot(wR.xz / max(length(wR.xz), 1e-3), uSun))), uTop, pow(smoothstep(0.0, 0.5, wE), 0.8));
          float mK = uMirK * (1.0 - smoothstep(0.2, 0.6, abs(vWY - uMirY))); if (mK > 0.01) { vec4 q = uMirO * vec4(vLP.x, uMirY, vLP.y, 1.0); vec2 mu = q.xy / max(q.w, 1e-4), fd = normalize(vec2(viewMatrix[0][2], viewMatrix[2][2]) + 1e-5), sl = vec2(dot(wN.xz, vec2(-fd.y, fd.x)), dot(wN.xz, fd)); float dz = length(vViewPosition); mu += vec2(sl.x * 0.045, abs(sl.y) * 0.1 + sl.y * 0.05) * smoothstep(0.0, 14.0, dz); vec2 ed = smoothstep(vec2(0.0), vec2(0.03), mu) * smoothstep(vec2(0.0), vec2(0.03), 1.0 - mu); vec4 mr = textureLod(uMir, clamp(mu, 0.002, 0.998), 0.6 + 1.6 * smoothstep(2.0, 60.0, dz)); mK *= ed.x * ed.y * step(0.0, q.w); wK = wK * (1.0 - mr.a * mK) + mr.rgb * mK; }
          diffuseColor.rgb *= 1.0 - wF; diffuseColor.a = mix(diffuseColor.a, 1.0, wF); totalEmissiveRadiance += wK * wF; }`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  gl_FragColor.a = uMirK > 0.5 && abs(vWY - uMirY) < 0.4 ? 1.0 : clamp(gl_FragColor.a, 0.925, 0.985);   // (with the banks in it already, AirPass has nothing to look for)')
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        #ifdef RE_IndirectSpecular
          radiance = vec3(0.0);
        #endif`);
  };
  m.customProgramCacheKey = () => 'klWaterLive8';
  return m;
}
// the waves at time t about origin (x, z): each train's phase there (mod 2 pi, in doubles)
const _mo = new THREE.Matrix4();
function waterPhases(U, x, z, t) {
  U.uOrigin.value.set(x, z); if (U.uMirO) U.uMirO.value.copy(U.uMirM.value).multiply(_mo.makeTranslation(x, 0, z));
  RIP.forEach(([L, vx, vz], i) => { const a = (i === 1 ? z : x) + vx * t, b = (i === 1 ? -x : z) + vz * t; U[`uR${i}`].value.set((a / L) % 1, (b / L) % 1); });
  WAVES.forEach((w, i) => { U.uPh.value[i] = ((w[0] * x + w[1] * z) * w[2] + w[3] * t) % (Math.PI * 2); });
}

// Surf as seen from above (u: from the water's edge out to sea, one breaker to the length; v: along the shore, both
// repeating): a ragged white crest, and the torn lace it drags behind it
function surfTexture() {
  const n = 512, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n), D = im.data, T = Math.PI * 2;
  let s = 7; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296), P = Array.from({ length: 9 }, () => rnd() * T);
  // (bubbles: the ridges between scattered points, on a grid that wraps)
  const G = 34, px = [], py = []; for (let i = 0; i < G * G; i++) { px.push(rnd()); py.push(rnd()); }
  const wv = (a, b, k) => Math.sin(T * (3 * a + 5 * b) + P[k % 9]) * 0.008 + Math.sin(T * (11 * a - 7 * b) + P[(k + 3) % 9]) * 0.005 + Math.sin(T * (17 * a + 23 * b) + P[(k + 5) % 9]) * 0.003;   // (bent: straight, it was a honeycomb)
  const lace = (x0, y0) => { const x = x0 + wv(x0, y0, 0) + 1, y = y0 + wv(y0, x0, 4) + 1, gx = (x % 1) * G, gy = (y % 1) * G, ix = Math.floor(gx), iy = Math.floor(gy); let a = 9, b = 9; for (let q = -1; q < 2; q++) for (let r = -1; r < 2; r++) { const k = ((iy + q + G) % G) * G + (ix + r + G) % G, d = Math.hypot(ix + r + px[k] - gx, iy + q + py[k] - gy); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; };
  for (let y = 0; y < n; y++) {
    const v = y / n, w = 0.3 + 0.07 * Math.sin(T * v + P[0]) + 0.045 * Math.sin(T * 3 * v + P[1]) + 0.02 * Math.sin(T * 7 * v + P[2]) + 0.01 * Math.sin(T * 17 * v + P[3]), th = 0.75 + 0.45 * Math.sin(T * 2 * v + P[4]) * Math.sin(T * 5 * v + P[5]);
    for (let x = 0; x < n; x++) {
      let d = x / n - w; d -= Math.floor(d);   // (0 at the crest's front, growing out to sea behind it)
      const L = lace(x / n, v), crest = d < 0.07 * th ? 1 - 0.25 * Math.min(1, L * 3) : 0, body = Math.max(0, 1 - d / (0.5 * th)), tw = 0.08 + 0.42 * body * body, trail = body * (L < tw ? (1 - L / tw) * (0.65 + 0.35 * Math.sin(T * (9 * v + 4 * x / n) + P[6])) : 0), front = Math.min(1, d / 0.008), a = Math.min(1, Math.max(crest, trail * 0.85)) * front, k = (y * n + x) * 4;
      D[k] = D[k + 1] = D[k + 2] = 255; D[k + 3] = Math.round(a * 255);
    }
  }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

const ROADS = { paved: 0, track: 0, hw: 0 };
export class KeralaWorld {
  constructor() {
    this.kerala = true;
    this.yards = [];                 // yards laid out by hand: nothing wild there (yardGap)
    this.tiles = new Map();          // key -> KeralaTile (loaded data, maybe not built)
    this.edgeSink = new Map();       // what two tiles must agree on at their edge: a survey point there sunk or not (KeralaTile._sinkWater), a road ending there over water or not (w...: its edge cap)
    this.pending = new Map();        // key -> Promise
    this.collision = new CollisionWorld();
    this.lanes = new KeralaLaneGraph();
    // (signal poles go where no road is: a point on any road's carriageway, game coords)
    this.lanes.onAnyRoad = (x, z) => { const t = this.tileAt(x, z); return !!t?.ready && t.onRoad(-x - t.E0, z - t.N0, 0.4, -1, 9); };
    this.state = { time: 0, hour: 23, weather: 'clear' };
    this.focus = { x: START.x, z: START.z };
    const W = this;
    // the gameplay-facing "layout" (Port Halvern systems read these; Kerala has no grid city)
    const router = this.router = new KeralaRouter(this.lanes);
    this.layout = {
      get nodes() { return router.nodes; },
      refresh: () => router.refresh(),
      nearestNode: (x, z) => router.nearestNode(x, z),
      deadEnd: (id) => router.deadEnd(id),
      route: (a, b, after, opts) => router.route(a, b, after, opts),
      get lastLane() { return router.lastLane; },
      edgeBetween: () => null,
      edges: [], blocks: [], ringSamples: [], nodeMap: new Map(),
      groundHeight: (x, z, y) => W.groundHeight(x, z, y),
      tyreY: (x, z, y, out) => W.tyreY(x, z, y, out),
      inTunnel: () => false,
      roadAt: () => null,
      offRoad: (x, z) => W.offRoad(x, z), soilAt: (x, z) => W.soilAt(x, z),
      pedSegment: (focus, R) => W.pedSegment(focus, R), pedNear: (x, z, most, n) => W.pedNear(x, z, most, n),
      standSpots: (x, z, r) => W.standSpots(x, z, r), standBays: (x, z, r) => W.standBays(x, z, r),
      playGrounds: (x, z, r) => { const L = []; for (const t of W.tiles.values()) if (t.ready && t.gro) for (const g of t.gro.all) { const d = hyp(g.x - x, g.z - z); if (g.ready && d < r + Math.max(g.hl, g.hw)) L.push([d, g]); } return L.sort((a, b) => a[0] - b[0]).map((e) => e[1]); }, floodlights: (on, dark = 0) => { const m = W.M?.grounds; if (m) { m.lamp.emissiveIntensity = on ? 5 : 0; m.lit.color.setScalar(on ? 1 + dark * 5 : 1); } },
      leisure: (x, z, r) => { const L = []; for (const t of W.tiles.values()) if (t.ready && t.prk) for (const P of [t.prk.places, t.fal?.places]) if (P?.length) for (const o of P) { const d = hyp(o.x - x, o.z - z) - o.r; if (d < r) L.push([d, o]); } return L.sort((a, b) => a[0] - b[0]).map((e) => e[1]); },
      netMap: () => W.M?.grounds?.net.map, ghats: (x, z, r) => { const L = []; for (const t of W.tiles.values()) if (t.ready && t.riv) for (const o of t.riv.all) if (hyp(o.x - x, o.z - z) < r) L.push(o); return L.sort((a, b) => hyp(a.x - x, a.z - z) - hyp(b.x - x, b.z - z)); },
      prayPlaces: (x, z, r) => { const L = []; for (const t of W.tiles.values()) if (t.ready && t.wor) for (const o of t.wor.all) { const d = hyp(o.x - x, o.z - z); if (d < r + Math.max(o.W, o.D) / 2) L.push([d, o]); } return L.sort((a, b) => a[0] - b[0]).map((e) => e[1]); },
      onCarriageway: (x, z, m) => W.onCarriageway(x, z, m),
      offCarriageway: (x, z, m) => W.offCarriageway(x, z, m),
      groundKnown: (x, z, m) => W.groundKnown(x, z, m),
      pedWalkClear: (g) => W.pedWalkClear(g), footY: (x, z, y) => W.footY(x, z, y),
      pedAcross: (g, x, z) => W.pedAcross(g, x, z),
      pedOnward: (g, fwd, x, z) => W.pedOnward(g, fwd, x, z),
    };
    this.planner = { colliders: [], props: [], buildings: [], get parked() { const L = []; for (const t of W.tiles.values()) if (t.parkedCars && t.group) for (const c of t.parkedCars) { if (!c.gone && W.taken.size && W.taken.has(`${Math.round(c.x)},${Math.round(c.z)}`)) W.takeCar(c); if (!c.gone) L.push(c); } return L; } }; this.taken = new Set();   // (parked: the cars standing in their car porches)
    this.chunks = {
      nearKeys: [], nearPos: new THREE.Vector3(),
      preload: (pos, r, cb) => this.preload(pos, cb),
      stats: () => ({ loaded: this.tiles.size, detailed: [...this.tiles.values()].filter((t) => t.ready).length, buildMs: this.buildMs || 0, pending: this.queue?.length || 0 }),
      update: () => {}, setPreset: () => {},
    };
    this.props = { rebuild() {}, defs: {}, count: 0, hide() {}, updateSignals() {}, preset: null };
    this.lights = { rebuild() {}, update() {}, setDynamicCount() {}, addReflection() {}, flushReflections() {}, dyn: [] }; // (the real one once there is a scene)
  }

  async loadIndex() {
    if (this.index) return this.index;
    const [r] = await Promise.all([fetch(BASE + 'index.json'), loadBuses(BASE), loadRails(BASE), loadAirports(BASE), loadGrounds(BASE + 'grounds.json'), loadGhats(BASE + 'ghats.json'), loadFalls(BASE + 'falls.json').catch(() => {}), loadFerries(BASE), loadPlaces(BASE + 'places.json')]); await loadParks(BASE + 'parks.json', addGrounds); this.index = await r.json();   // (and the bus stops, before the first lanes are laid: they go on them)
    this.tileSet = new Map(this.index.tiles.map((t) => [`${t[0]},${t[1]}`, t]));
    return this.index;
  }

  // -------------------------------------------------------------------------------------- visuals
  initVisuals(scene, M, preset, opts = {}) {
    this.scene = scene; this.M = M; this.preset = preset; M.look = opts.look || null;   // (look: the WebGPU renderer's node materials)
    this.lights = new KeralaLights(scene, this);
    this.lights.setDynamicCount(preset?.streetLights || 0);
    this.root = new THREE.Group(); this.root.name = 'kerala';
    scene.add(this.root);
    this.places = new PlaceFronts(scene, !!(preset?.shadows && preset.shadows !== 'off'));
    // materials the tiles share
    const fine = (preset?.textureSize || 0) > 256; M.klRoad = keralaRoadMaterial(M.road, fine && !M.look);
    for (const f of M.facades || []) if (f.userData.gradeUv) f.userData.gradeUv.value = 1; // weathering from the base up
    M.terrainDetail = TX.groundDetail().map;
    if ((preset?.textureSize || 0) > 256) { const t = M.terrainDetail.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(TILE / 2.4, TILE / 2.4); M.terrainBump = t; }
    M.klRoofTile = new THREE.MeshStandardMaterial({ name: 'klRoofTile', color: 0xffffff, map: mangaloreTiles(), roughness: 0.85, vertexColors: true });
    // (Kerala's walls carry each building's own shade of its paint: KeralaTile._buildings)
    for (let i = KERALA_FACADE; i < (M.facades?.length || 0); i++) M.facades[i].vertexColors = true;
    { const t = shopTextures((preset?.textureSize || 0) <= 256); M.klBoards = new THREE.MeshStandardMaterial({ name: 'klBoards', map: t.map, emissiveMap: t.glow, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.55, envMapIntensity: 0.4 }); }
    { const S = bladeSigns((preset?.textureSize || 0) <= 256); M.klBlades = S.mat; this.signGeo = Object.fromEntries(S.geo.map((g, i) => ['sign' + i, g])); }
    M.klPole = new THREE.MeshLambertMaterial({ name: 'klPole', color: 0x9a968c });
    M.klWire = new THREE.LineBasicMaterial({ name: 'klWire', color: 0x1a1a1a, transparent: true, opacity: 0.75, depthWrite: false });   // (not in the depth the ambient occlusion reads: a hair-line has no surface)
    this.poleGeo = poleGeometry();
    Object.assign(this, lampGeometries());
    // sodium / LED streetlamps: the head glows and throws a pool of light on the road after dark
    M.klLamp = new THREE.MeshStandardMaterial({ name: 'klLamp', color: 0x9a9a90, emissive: 0xffd9a0, emissiveIntensity: 0, roughness: 0.4 });
    // festival bulbs on temples, churches and mosques: glowing points, faded in after dark (KeralaLights.update)
    { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), q = g.createRadialGradient(16, 16, 0, 16, 16, 16); q.addColorStop(0, '#fff'); q.addColorStop(0.35, 'rgba(255,255,255,0.85)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 32, 32); this._dot = new THREE.CanvasTexture(c); }   // (a flame's or a bulb's round glow)
    M.klFestive = new THREE.PointsMaterial({ map: this._dot, name: 'klFestive', size: 0.32, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    M.klLampPool = new THREE.MeshBasicMaterial({ name: 'klLampPool', color: 0xffc070, map: TX.lampPool(), vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
    this.stopGeo = busStopGeometry(); M.rail = railMaterials(); M.worship = worshipMaterials(); M.klYard = yardMaterial(); M.grounds = groundMaterials();
    [this.teaGeo, this.teaSignGeo] = teaStallGeometry();
    M.klTeaSign = new THREE.MeshLambertMaterial({ name: 'klTeaSign', map: teaSignTexture() });
    M.klStop = new THREE.MeshLambertMaterial({ name: 'klStop', vertexColors: true });
    M.klLedge = new THREE.MeshStandardMaterial({ name: 'klLedge', color: 0xd6d0c4, roughness: 0.95, side: THREE.DoubleSide });
    if (!M.look && M.klBoards) { deepFronts(M.klBoards); this._fronts = realFronts(M.klBoards); }
    if (!M.look) for (const m of [...(M.facades || []), M.klBoards, M.klStop, M.klLedge]) opens(m);   // (where one goes in: world/Doorway.js)
    if (!M.look && M.klBoards) for (const [i, d] of FACADE_DEF.entries()) if (d.shop) shopWall(M.facades?.[i]);
    M.klRoofFlat = new THREE.MeshStandardMaterial({ name: 'klRoofFlat', color: 0x8d8a82, roughness: 0.95 });
    M.klLineWhite = new THREE.MeshStandardMaterial({ name: 'klLineW', color: 0xc6c4ba, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    M.klLineYellow = new THREE.MeshStandardMaterial({ name: 'klLineY', color: 0xc89a1c, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    M.klKerb = new THREE.MeshStandardMaterial({ name: 'klKerb', vertexColors: true, roughness: 0.92, side: THREE.DoubleSide });
    if ((preset?.textureSize || 0) > 256) addSurfaceGrain(M.klKerb);   // (compound walls, kerbs: plaster blotches, monsoon streaks, a little relief)
    M.klManhole = new THREE.MeshStandardMaterial({ name: 'klManhole', color: 0x34302c, roughness: 0.5, metalness: 0.55, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    this.manholeGeo = manholeGeometry();
    Object.assign(this, detailGeometries());
    M.klAO = new THREE.MeshBasicMaterial({ name: 'klAO', vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
    M.klBridge = new THREE.MeshStandardMaterial({ name: 'klBridge', color: 0x8f8c84, roughness: 0.92, side: THREE.DoubleSide });
    M.klShoulder = new THREE.MeshStandardMaterial({ name: 'klShoulder', color: 0xffffff, vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    if ((preset?.textureSize || 0) > 256) vergeMaterial(M.klShoulder); else if (!M.look) makesWay(M.klShoulder);   // (trodden earth and gravel, not a painted strip)
    M.klSkin = skinMaterial((preset?.textureSize || 0) > 256);   // (cut banks, laterite blocks, old plaster: places/Skin.js)
    M.klDirtRoad = lateriteMaterial(fine); wornPaint(M.klLineWhite); wornPaint(M.klLineYellow, 0.4);
    M.klWater = waterMaterial(); opts.look?.waterLook(M.klWater, M.klWater.userData.u, WAVES);
    // the surf: breakers and lace running in on the beaches; the sand they leave dark (KeralaTile._beach)
    M.klSurf = new THREE.MeshStandardMaterial({ name: 'klSurf', map: surfTexture(), color: 0xf2f6f4, vertexColors: true, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide });
    M.klSand = new THREE.MeshStandardMaterial({ name: 'klSand', vertexColors: true, transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3, side: THREE.DoubleSide });
    this.palmGeo = palmGeometry();
    M.klTank = new THREE.MeshStandardMaterial({ name: 'klTank', color: 0x1a1c1e, roughness: 0.6 });
    this.tankGeo = (() => { const g = new THREE.CylinderGeometry(0.62, 0.62, 1.25, 8).translate(0, 0.62 + 0.25, 0); g.deleteAttribute('uv'); g.setIndex([...g.index.array].slice(0, 8 * 9)); return g.toNonIndexed(); })();   // (its side and its lid; nobody sees a tank from below: forty triangles each came to a quarter of a million)
    this.palmMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.trees = new KeralaTrees(scene, preset);
    this.trees.warm = (list) => this._warmList(list);
    this.teaBushes = new KeralaTea(scene);
    this.nearProps = new NearProps(scene);
    this.nearProps.setup({ ac: this.acGeo, pipe: this.pipeGeo, balc: this.balconyGeo, awning: this.awningGeo, crate: this.crateGeo, chair: this.chairGeo, stall: ofWares(stallThings()), scooter: this.scooterGeo, ...this.porchGeo }, M.klStop, !!(preset?.shadows && preset.shadows !== 'off'));
    this.nearProps.setup(this.signGeo, M.klBlades, !!(preset?.shadows && preset.shadows !== 'off'));
    this.grassField = new GrassField(this, scene, preset, opts.look || null);
    this.villas = new Villas(this, scene, preset, opts.look || null); M.klVilla = this.villas.mat; if (!M.look) opens(M.klVilla);
    this.queue = [];
  }

  setPreset(p) { this.preset = p; this.nearProps?.setShadows(!!(p.shadows && p.shadows !== 'off')); this.trees?.setPreset(p); this.grassField?.setPreset(p); this.villas?.setPreset(p); if (this.lights.dyn.length !== (p.streetLights || 0)) this.lights.setDynamicCount(p.streetLights || 0); }

  _opts() {
    const p = this.preset || {};
    return { trees: this.trees, shadows: p.shadows && p.shadows !== 'off', palms: p.trees ?? 1, palmGeo: this.palmGeo, palmMat: this.palmMat, tankGeo: this.tankGeo, poleGeo: this.poleGeo, lampGeo: this.lampGeo, lampHeadGeo: this.lampHeadGeo, trafoGeo: this.trafoGeo, manholeGeo: this.manholeGeo, porchGeo: this.porchGeo, acGeo: this.acGeo, pipeGeo: this.pipeGeo, balconyGeo: this.balconyGeo, awningGeo: this.awningGeo, signGeo: this.signGeo, crateGeo: this.crateGeo, chairGeo: this.chairGeo, scooterGeo: this.scooterGeo, realScooter: !!this.scooterParts, ledges: !IS_MOBILE && (p.trees ?? 1) >= 0.7, details: (p.trees ?? 1) >= 0.7 ? true : 'shops',   /* (on Very Low the shops only: a street without one had no life in it) */ keralaFacade: KERALA_FACADE, keralaShop: KERALA_SHOP, maxBuildings: IS_MOBILE ? 2500 : p.textureSize >= 1024 ? 9000 : 4500, edgeSink: this.edgeSink };   // (a phone: no window sunshades, fewer buildings: memory; walls, gates and props stay)
  }

  key(tx, tz) { return `${tx},${tz}`; }

  // fetch the data of one tile (no meshes yet)
  fetchTile(tx, tz) {
    const k = this.key(tx, tz);
    if (this.tiles.has(k)) return Promise.resolve(this.tiles.get(k));
    if (this.pending.has(k)) return this.pending.get(k);
    if (this.tileSet && !this.tileSet.has(k)) return Promise.resolve(null); // the sea / outside Kerala
    const bin = this.index?.format === 'bin';
    const p = fetch(`${BASE}t/${tx}_${tz}.${bin ? 'bin' : 'json'}`).then((r) => (r.ok ? (bin ? r.arrayBuffer() : r.json()) : null)).then((d) => {
      if (d && bin) d = decodeBinary(d);
      this.pending.delete(k);
      if (!d) return null;
      const t = new KeralaTile(tx, tz, d);
      this.tiles.set(k, t); this._tv = (this._tv | 0) + 1;
      return t;
    }).catch(() => { this.pending.delete(k); return null; });
    this.pending.set(k, p);
    return p;
  }

  // _setBack a few milliseconds at a time
  *_setBackSteps(t, spots, hx, hz) {
    if (!spots?.length) return spots;
    const out = [];
    for (const b of spots) {
      if (t._due()) { yield 'world:setback'; t._ys = performance.now(); }
      out.push(...this._setBack([b], hx, hz));
    }
    return out;
  }

  _setBack(spots, hx, hz) {
    if (!spots?.length) return spots;
    const onRd = (x, z) => { const o = this.tileAt(x, z); return !!o?.ready && o.onRoad(-x - o.E0, z - o.N0, 0.4, -1, 8); };   // (a service road too: a bus shelter stood across one's mouth)
    let lanes = [];
    const nearLane = (x, z) => {
      // (each piece of each lane first by its box, 2.2 m round it, and its points read by index: by its x alone, within
      // 60 m, and unpacked, one stall's 300 tries took 50 ms, a frame of its own)
      for (const l of lanes) for (let i = 1; i < l.pts.length; i++) {
        const P0 = l.pts[i - 1], P1 = l.pts[i], ax = P0[0], az = P0[1], bx = P1[0], bz = P1[1];
        if ((ax < bx ? ax : bx) - 2.2 > x || (ax > bx ? ax : bx) + 2.2 < x || (az < bz ? az : bz) - 2.2 > z || (az > bz ? az : bz) + 2.2 < z) continue;
        const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
        const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
        if (hyp(ax + dx * u - x, az + dz * u - z) < 2.2) return true;
      }
      return false;
    };
    const blocked = (b) => {
      const c = Math.cos(b.yaw), s = Math.sin(b.yaw);
      for (let a = -1; a <= 1; a += 0.5) for (let f = -1; f <= 1; f += 0.5) {
        const lx = hx * a, lz = hz * f, x = b.x + lx * c + lz * s, z = b.z - lx * s + lz * c;
        if (onRd(x, z) || nearLane(x, z)) return true;
      }
      return false;
    };
    return spots.filter((b) => {
      lanes = this.lanes.lanesNear(b.x, b.z, 0, 20).filter((l) => l.edge.cls <= 7);
      // the spot faces the road: step back, away from it
      const bx = -Math.sin(b.yaw) * 0.5, bz = -Math.cos(b.yaw) * 0.5;
      for (let k = 0; k <= 12; k++) { if (!blocked(b)) return true; b.x += bx; b.z += bz; }
      return false;
    });
  }

  // points every 1.5 m along this tile's traffic lanes (main to minor roads), in G-metre cells
  _laneGrid(t, G) { const it = this._laneGridSteps(t, G, () => false); let r; while (!(r = it.next()).done); return r.value; }
  // (in steps, a pause when due() says so: a tile's lanes and its neighbours', a point every 1.5 m, took up to 16 ms)
  *_laneGridSteps(t, G, due) {
    const grid = new Map(), x0 = -(t.E0 + TILE) - 60, x1 = -t.E0 + 60, z0 = t.N0 - 60, z1 = t.N0 + TILE + 60;
    // (a lane at a time in a plain function: see _buildings)
    // (sv 1: a service road's middle. A wall reaching over it is only drawn in, never taken away: see _clearLanes)
    const lay = (pts, sv = 0) => {
      for (let i = 1; i < pts.length; i++) {
        const ax = pts[i - 1][0], az = pts[i - 1][1], bx = pts[i][0], bz = pts[i][1], L = hyp(bx - ax, bz - az);
        // (the tiles round it have their lanes in too: only the ones by this tile's colliders)
        if (Math.max(ax, bx) < x0 || Math.min(ax, bx) > x1 || Math.max(az, bz) < z0 || Math.min(az, bz) > z1) continue;
        for (let d = 0; d <= L; d += 1.5) {
          const x = ax + (bx - ax) * Math.min(1, d / L), z = az + (bz - az) * Math.min(1, d / L), k = Math.floor(x / G) * 100003 + Math.floor(z / G), g = grid.get(k);
          if (g) g.push(x, z, sv); else grid.set(k, [x, z, sv]);
        }
      }
    };
    let n = 0;
    for (const l of this.lanes.lanesNear(-(t.E0 + TILE / 2), t.N0 + TILE / 2, 0, TILE)) {
      if ((++n & 15) === 0 && due()) yield 'world:clear+grid';
      if (l.edge.cls <= 7) lay(l.pts);
    }
    for (const r of t.roads) if (r.cls === 8 && !(r.flags & 6)) { if ((++n & 15) === 0 && due()) yield 'world:clear+grid'; lay(r.pts.map(([e, nn]) => [-(t.E0 + e), t.N0 + nn]), 1); }
    return grid;
  }

  // (grids: lane grids already made for these tiles during this build, reused batch to batch)
  _clearLanes(t, list, grids = null) {
    const onRd = (x, z) => { const o = this.tileAt(x, z); return !!o?.ready && o.onRoad(-x - o.E0, z - o.N0, -0.5, -1, 6); };
    for (const c of list) {
      let hit = false;
      for (let a = -1; a <= 1 && !hit; a += 0.5) for (let b = -1; b <= 1 && !hit; b += 0.5) {
        const lx = c.hx * a, lz = c.hz * b;
        hit = onRd(c.cx + lx * c.cos + lz * c.sin, c.cz - lx * c.sin + lz * c.cos);
      }
      if (hit) { this.collision.remove(c); const i = t.colliders.indexOf(c); if (i >= 0) t.colliders.splice(i, 1); }
    }
    // and nothing on a traffic lane's line (lanes joining dead ends can run just off the drawn road)
    const left = list.filter((c) => t.colliders.includes(c));
    if (!left.length) return;
    const G = 20;
    let grid = grids?.get(t);
    if (!grid) grid = this._laneGrid(t, G), grids?.set(t, grid);
    // (each looked at again once it has been drawn in: a service road that ran too deep for it may not now)
    for (let q = 0, again = 0; q < left.length; q++) {
      const c = left[q], r = hyp(c.hx, c.hz) + 1.3;
      // (a building's corner a little way into one: its solid box is drawn in on that side. Gone altogether, for a corner
      // 0.1 m in, a car drove in through the walls of the whole house)
      let hit = false, x0 = 0, x1 = 0, z0 = 0, z1 = 0, sv0 = true;   // (sv0: only service roads so far)
      const body = c.kind === 'building' && c.hx > 2 && c.hz > 2, m = body ? 1.3 : 0.85;   // (the lane's points are 1.5 m apart: a corner between two)
      for (let gx = Math.floor((c.cx - r) / G); gx <= Math.floor((c.cx + r) / G) && !hit; gx++) for (let gz = Math.floor((c.cz - r) / G); gz <= Math.floor((c.cz + r) / G) && !hit; gz++) {
        const P = grid.get(gx * 100003 + gz); if (!P) continue;
        for (let j = 0; j < P.length && !hit; j += 3) { const dx = P[j] - c.cx, dz = P[j + 1] - c.cz, lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos, ix = c.hx + m - Math.abs(lx), iz = c.hz + m - Math.abs(lz);
          if (ix <= 0 || iz <= 0) continue;
          if (!body || Math.min(ix, iz) > 1.6) { hit = !P[j + 2]; continue; }
          if (!P[j + 2]) sv0 = false;
          if (ix < iz) { if (lx > 0) x1 = Math.max(x1, ix); else x0 = Math.max(x0, ix); } else if (lz > 0) z1 = Math.max(z1, iz); else z0 = Math.max(z0, iz);
        }
      }
      if (!hit && (x0 || x1 || z0 || z1)) {
        if (x0 + x1 > c.hx || z0 + z1 > c.hz) hit = !sv0;
        else { this.collision.remove(c); const mx = (x0 - x1) / 2, mz = (z0 - z1) / 2; c.cx += mx * c.cos + mz * c.sin; c.cz += -mx * c.sin + mz * c.cos; c.hx -= (x0 + x1) / 2; c.hz -= (z0 + z1) / 2; this.collision.add(c); if (again < 2) { again++; q--; continue; } }
      }
      again = 0;
      if (hit) { this.collision.remove(c); t.colliders.splice(t.colliders.indexOf(c), 1); }
    }
  }

  // parked scooters outside the shops use the real two-wheeler model (its low-detail level, instanced per part)
  setPropModels(lib) {
    const own = lib?.cars?.scooty || lib?.cars?.scooter; if (this.scooterParts || !own) return;
    const root = own, lod = root.getObjectByName('lod1') || root.getObjectByName('lod0');
    if (!lod) return;
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), parts = new Map();
    lod.traverse((o) => {
      if (!o.isMesh) return;
      let g = o.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      // (to plain numbers first, moved into place after: a packed shape's numbers end at 1, and all that stood higher than a metre - handlebar, mirrors, lamp - was pressed down into a post through the footboard and the ground)
      for (const k of Object.keys(g.attributes)) { const a = g.attributes[k]; if (!(a.array instanceof Float32Array) || a.normalized) { const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = a.getComponent(i, j); g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)); } } g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      if (!g.attributes.normal) g.computeVertexNormals();
      if (g.index) g = g.toNonIndexed();
      const mat = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!parts.has(mat)) parts.set(mat, []);
      parts.get(mat).push(g);
    });
    // (left standing it leans on its side stand, to the left: it stood bolt upright on two wheels. The stand goes with whichever part is the dark one)
    const LEAN = 0.15, leg = (a, c, r) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...c).sub(A), l = d.length(); const g = new THREE.CylinderGeometry(r, r * 1.15, l, 6).toNonIndexed(); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return g.translate((A.x + c[0]) / 2, (A.y + c[1]) / 2, (A.z + c[2]) / 2); };
    for (const gs of parts.values()) for (const g of gs) { g.rotateZ(-LEAN); g.translate(0, 0.006, 0); }
    { const dark = [...parts].filter(([m]) => !m.map && !/paint|body/i.test(m.name || '') && m.color && Math.max(m.color.r, m.color.g, m.color.b) <= 0.25).sort((a, b) => b[1].length - a[1].length)[0]; if (dark) dark[1].push(leg([0.13, 0.235, -0.02], [0.262, 0.008, -0.1], 0.0095), new THREE.BoxGeometry(0.055, 0.008, 0.04).toNonIndexed().translate(0.268, 0.005, -0.1)); }
    this.scooterParts = [...parts].map(([mat, gs]) => {
      const m = mat.clone();
      // paint: tinted per instance (white-ish base so the instance colour shows)
      const paint = /paint|body/i.test(mat.name || '') || (!mat.map && mat.color && Math.max(mat.color.r, mat.color.g, mat.color.b) > 0.25);
      if (paint) m.color.set(0xffffff);
      return { geo: mergeGeometries(gs), mat: m, paint };
    });
    // (their shaders compiled first, on stand-ins: see Game.warm)
    const go = () => { for (const t of this.tiles.values()) if (t.ready) this._scooters(t); };
    this._warmList(this.scooterParts.map((p) => { const m = new THREE.InstancedMesh(p.geo, p.mat, 1); if (p.paint) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3); return m; })).then(go, go);
  }

  // several objects' shaders compiled in the background (see Game.warm); resolves at once if there is no renderer
  _warmList(list) {
    if (!this.warm || !list?.length) return Promise.resolve();
    return Promise.resolve(this.warm({ traverse: (cb) => { for (const o of list) o.traverse(cb); }, traverseVisible() {} })).catch(() => {});
  }

  _scooters(t) { const it = this._scooterSteps(t, () => false); while (!it.next().done); }
  // (a cell at a time, as the frame allows: all sixteen at once, an instanced mesh for each part of the model in each,
  // was a frame of 60 ms)
  *_scooterSteps(t, due) {
    const _m4 = new THREE.Matrix4(), _lift = new THREE.Matrix4().makeTranslation(0, -0.15, 0); // the model stands on its tyres
    if (!this.scooterParts || !t.scooterSpots?.length) return;
    for (const m of t.scooterMeshes || []) { m.removeFromParent(); m.dispose(); }
    // the box stand-ins built before the model arrived
    if (t.near?.scooter) { t.near.scooter = null; this.nearProps?.again(); }
    t.scooterMeshes = [];
    const PAL = SCOOTER_PAL;
    const col = new THREE.Color();
    for (let c = 0; c < 16; c++) {
      if (c && due()) { yield 'world:scooters+'; t._ys = performance.now(); }
      const L = t.scooterSpots.filter((q) => q[1] === c);
      if (!L.length) continue;
      for (const part of this.scooterParts) {
        const im = new THREE.InstancedMesh(part.geo, part.mat, L.length);
        L.forEach(([m4, , tint], i) => { im.setMatrixAt(i, _m4.copy(m4).premultiply(_lift)); if (part.paint) im.setColorAt(i, col.set(PAL[Math.floor((tint || 0) * PAL.length)])); });
        im.computeBoundingSphere(); im.name = 'detail_scooterReal'; im.castShadow = false;
        im.userData.spots = L; im.userData.paint = part.paint; im.frustumCulled = false;
        im.userData.cc = [(c % 4) * 500 + 250, Math.floor(c / 4) * 500 + 250]; im.userData.far = 300; im.userData.near = 130;
        im.matrixAutoUpdate = false; im.updateMatrix();
        t.group.add(im); t.scooterMeshes.push(im);
      }
    }
  }

  // build the tiles under these points next (a race about to start needs its roads)
  prioritize(points) { this.prio = new Set(points.map((p) => this.key(Math.floor(-p.x / TILE), Math.floor(p.z / TILE)))); }

  _buildTile(t) { const it = this._buildSteps(t, true); while (!it.next().done); }

  // a tile's build in stages: the tile's own (terrain, roads, streets, buildings, trees...), then its place in the
  // world (lanes, stalls and shelters, clearing the lanes of anything solid)
  *_buildSteps(t, sync = false) {
    if (t.ready || !this.root) return;
    const t0 = performance.now();
    const g = yield* t.buildSteps(this.M, this._opts());
    this._stitch(t);
    // a phone: once a tile's static meshes (ground, roads, buildings, walls) are on the GPU, the copies of their
    // vertices in the page's own memory are dropped (iOS closes a page that holds too much). Instanced meshes
    // (trees, props) keep theirs: they are rewritten as you move
    if (IS_MOBILE) g.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || !o.geometry || o.name === 'lampPools') return;   // (the lamps' pools are turned down and up)
      const G = o.geometry; G.computeBoundingSphere(); G.computeBoundingBox();
      for (const a of [...Object.values(G.attributes), G.index]) if (a) a.onUpload(dropArray);
    });
    // its shaders compiled in the background first (a tile's new materials were compiled the first frame it was
    // drawn: a stall of a tenth of a second and more each on a PC). The build waits for them, the game runs on
    // (but not where you already stand, put down in a town that wasn't there yet: it called itself ready, the houses' far shapes stood round you, and for as long as the shaders took there was no ground, haze and black where it should be)
    const under = () => { const f = this.focus, e = -f.x - t.E0, n = f.z - t.N0; return e > -160 && n > -160 && e < TILE + 160 && n < TILE + 160; };
    if (this.warm && !sync && !under()) {
      let done = false;
      this.warm(g).then(() => { done = true; }, () => { done = true; });
      for (const tw = performance.now(); !done && !under() && performance.now() - tw < 5000;) yield 'world:wait';
    }
    // its own pictures to the graphics card, one to a frame (a town's shop boards and its stands' boards both in the one it was first drawn in held that up by a sixth of a second and more here)
    if (this.send && !sync && !under()) { const T = new Set(); g.traverse((o) => { for (const m of o.material ? [o.material].flat() : []) for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap']) { const x = m[k]; if (x?.isCanvasTexture && !x._sent) T.add(x); } }); for (const x of T) { if (under()) break; x._sent = true; this.send(x); yield 'world:wait'; } }
    this.root.add(g);
    yield 'world:add';
    yield* this._scooterSteps(t, () => t._due());
    yield 'world:scooters';
    // (a few hundred at a time, as the frame allows: a town tile's thousands into the grid at once, with the scooters
    // before them, was a frame of a quarter of a second on the drive)
    for (let i = 0; i < t.colliders.length; i++) { this.collision.add(t.colliders[i]); if ((i & 255) === 255 && t._due()) yield 'world:colliders+'; }
    yield 'world:lanes0';
    yield* this.lanes.addTileSteps(t, () => t._due());
    yield 'world:lanes';
    const n0 = t.colliders.length;
    // tea stalls and bus shelters stand clear of every carriageway (a junction's other road, a wide highway): set back
    // from the road until the whole footprint, bench included, is off it, or dropped
    t.teaShops = yield* this._setBackSteps(t, t.teaShops, 1.4, 1.9);
    // (no room for a shelter: a post with the stop's name, as at many a real one)
    { const all = t.busStops || []; t.busStops = yield* this._setBackSteps(t, all.map((b) => ({ ...b })), 1.9, 0.9); const posts = yield* this._setBackSteps(t, all.filter((b) => !t.busStops.some((q) => q.lane === b.lane && q.s === b.s)), 0.3, 0.3); if (t.busStops) for (const b of posts || []) t.busStops.push({ ...b, post: true }); t.stopsSet = true; }
    // tea stalls
    if (t.teaShops?.length && this.teaGeo) {
      const im = new THREE.InstancedMesh(this.teaGeo, this.M.klStop, t.teaShops.length), sg = new THREE.InstancedMesh(this.teaSignGeo, this.M.klTeaSign, t.teaShops.length); for (const m of [im, sg]) nearTo(m, t.teaShops[0].x, t.teaShops[0].z);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
      t.teaShops.forEach((b, i) => { m4.compose(v.set(b.x, this.groundHeight(b.x, b.z), b.z), q.setFromAxisAngle(up, b.yaw), one); im.setMatrixAt(i, m4); sg.setMatrixAt(i, m4); });
      for (const b of t.teaShops) { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), y = this.groundHeight(b.x, b.z) + 0.485; for (const u of [-0.55, 0, 0.55]) (t.seatList ||= []).push({ x: b.x + c * u + s * 2.1, z: b.z - s * u + c * 2.1, y, yaw: b.yaw + (u ? 0 : Math.PI) }); }   // (its bench: player/Sit.js)
      // (what's on their counters and hangs from their roofs: from near by, NearProps.js)
      if (t.near) { const L = Array.from({ length: 16 }, () => []); for (const b of t.teaShops) { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), x = b.x + t.E0, z = b.z - t.N0; L[Math.min(3, Math.max(0, Math.floor(-x / 500))) + 4 * Math.min(3, Math.max(0, Math.floor(z / 500)))].push(c, 0, -s, 0, 1, 0, s, 0, c, x, this.groundHeight(b.x, b.z), z, 1, 1, 1); } t.near.stall = L.map((q) => (q.length ? new Float32Array(q) : null)); this.nearProps.again(); }
      for (const m of [im, sg]) { m.computeBoundingSphere(); m.castShadow = m === im; this.root.add(m); }
      im.name = 'teaShops'; t.teaMeshes = [im, sg];
      for (const b of t.teaShops) {
        // the kiosk is solid, back wall to counter (its box ended behind the counter, and one could stand in that); the
        // bench in front is not
        const c = { cx: b.x + Math.sin(b.yaw) * 0.075, cz: b.z + Math.cos(b.yaw) * 0.075, hx: 1.3, hz: 1.125, cos: Math.cos(b.yaw), sin: Math.sin(b.yaw), angle: b.yaw, h: 99, kind: 'building', minX: Infinity, maxX: 0, minZ: 0, maxZ: 0, _q: 0 };
        t.colliders.push(c); this.collision.add(c);
      }
    }
    // bus shelters at the stops the lane graph placed
    if (t.busStops?.length && this.stopGeo) {
      const SH = t.busStops.filter((b) => !b.post), PO = t.busStops.filter((b) => b.post), im = nearTo(new THREE.InstancedMesh(this.stopGeo, this.M.klStop, Math.max(1, SH.length)), t.busStops[0].x, t.busStops[0].z), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
      SH.forEach((b, i) => { im.setMatrixAt(i, m4.compose(v.set(b.x, this.groundHeight(b.x, b.z), b.z), q.setFromAxisAngle(up, b.yaw), one)); }); im.count = SH.length;
      if (PO.length) { const pm = nearTo(new THREE.InstancedMesh(this.postGeo ||= busPostGeometry(), this.M.klStop, PO.length), t.busStops[0].x, t.busStops[0].z); PO.forEach((b, i) => { pm.setMatrixAt(i, m4.compose(v.set(b.x, this.groundHeight(b.x, b.z), b.z), q.setFromAxisAngle(up, b.yaw), one)); }); pm.position.set(0, 0, 0); pm.computeBoundingSphere(); pm.name = 'busPosts'; pm.castShadow = true; pm.updateMatrix(); im.add(pm); }
      im.computeBoundingSphere(); im.name = 'busStops'; im.castShadow = true;
      this.root.add(im); t.stopMesh = im; const bd = stopBoards(t.busStops, (b) => this.groundHeight(b.x, b.z), im.position); bd.name = 'busBoards'; im.add(bd); t.stopBoards = bd;
      for (const b of t.busStops) { const c = { cx: b.x, cz: b.z, hx: b.post ? 0.07 : 1.8, hz: b.post ? 0.07 : 0.6, cos: Math.cos(b.yaw), sin: Math.sin(b.yaw), angle: b.yaw, h: 99, kind: 'building', minX: Infinity, maxX: 0, minZ: 0, maxZ: 0, _q: 0 }; t.colliders.push(c); this.collision.add(c); }
    }
    // nothing solid in a lane, across tile borders too (a road on the next tile can run past this tile's walls):
    // this tile's colliders against every loaded road, and the neighbours' border colliders against this tile's roads
    yield 'world:extras';
    const own = [...t.colliders];
    // (a few dozen at a time, as the build's few milliseconds allow: a hundred at once took up to 30 ms; each tile's
    // lanes gridded in a step of its own)
    const grids = new Map();
    const due = () => { if (!t._due()) return false; t._ys = performance.now(); return true; };
    const clear = function* (o, list) {
      if (!grids.has(o)) { if (due()) yield 'world:clear+'; const g = yield* this._laneGridSteps(o, 20, due); grids.set(o, g); yield 'world:clear+'; }
      for (let i = 0; i < list.length; i += 5) { this._clearLanes(o, list.slice(i, i + 5), grids); if (t._due()) yield 'world:clear+'; }
    }.bind(this);
    yield* clear(t, own);
    for (const o of this.tiles.values()) {
      if (o === t || !o.ready || Math.abs(o.tx - t.tx) > 1 || Math.abs(o.tz - t.tz) > 1) continue;
      const border = o.colliders.filter((c) => { const e = -c.cx - o.E0, n = c.cz - o.N0; return e < 40 || n < 40 || e > TILE - 40 || n > TILE - 40; });
      if (border.length) yield* clear(o, border);
    }
    void n0;
    this.buildMs = performance.now() - t0;
  }

  // the ground where a new tile meets the built ones, one height: each tile shapes its own edge rows from what both
  // share, but not all is shared - a road in one tile's map ending on the edge, its ground held under it there, the
  // other tile knowing nothing of it, 0.2-0.3 m apart. The lower of the two now, in both tiles' ground and meshes; a
  // neighbour's mesh already on the GPU only (a phone keeps no copy): the new tile takes its heights
  _stitch(t) {
    const N = t.gn, H = t.h;
    if (!N || !H) return;
    const set = (o, k, v) => {
      o.h[k] = v;
      const P = o.terrain?.geometry.attributes.position, U = o.terrain?.userData;
      if (!P?.array?.length) return;
      P.array[k * 3 + 1] = v;
      U.skirt.forEach((kk, q) => { if (kk === k) P.array[(U.nv + q) * 3 + 1] = v - 4; });
      P.needsUpdate = true;
    };
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const o = this.tiles.get(this.key(t.tx + a, t.tz + b));
      if (!o?.ready || o === t || o.gn !== N || !o.h) continue;
      const live = !!o.terrain?.geometry.attributes.position?.array?.length;
      // (the vertices the two share: a whole edge, or a corner. Tile tx + 1 starts where this one's e ends, tz + 1
      // where its n does)
      const mi = a > 0 ? N - 1 : 0, oi = a > 0 ? 0 : N - 1, mj = b > 0 ? N - 1 : 0, oj = b > 0 ? 0 : N - 1;
      for (let q = 0; q < N; q++) {
        if (a && b && q) break;
        const km = (b ? mj : q) * N + (a ? mi : q), ko = (b ? oj : q) * N + (a ? oi : q);
        if (Math.abs(H[km] - o.h[ko]) < 0.005) continue;
        if (!live) { set(t, km, o.h[ko]); continue; }
        const v = Math.min(H[km], o.h[ko]);
        set(t, km, v); set(o, ko, v);
      }
    }
  }

  _unloadTile(k, t) {
    this.lanes.removeTile(t);
    if (t.stopBoards) { t.stopBoards.geometry.dispose(); t.stopBoards.material.map?.dispose(); t.stopBoards.material.dispose(); t.stopBoards = null; }
    if (t.stopMesh) { for (const c of t.stopMesh.children) if (c.isInstancedMesh) c.dispose(); t.stopMesh.removeFromParent(); t.stopMesh.dispose(); t.stopMesh = null; }
    for (const m of t.teaMeshes || []) { m.removeFromParent(); m.dispose(); }
    t.teaMeshes = null;
    for (const c of t.colliders) this.collision.remove(c);
    t.colliders = [];
    t.dispose();
    this.tiles.delete(k); this._tv = (this._tv | 0) + 1;
  }

  // load and build the tiles around a point (before play starts)
  async preload(pos, cb) {
    await this.loadIndex(); await this._fronts;   // (the pictures of the shops: before the first is drawn)
    const tx = Math.floor(-pos.x / TILE), tz = Math.floor(pos.z / TILE);
    const want = [];
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) want.push([tx + dx, tz + dz]);
    let n = 0;
    await Promise.all(want.map(([a, b]) => this.fetchTile(a, b).then((t) => { if (t) this._buildTile(t); cb?.(++n / want.length); })));
    this.chunks.nearPos.copy(pos);
  }

  // -------------------------------------------------------------------------------------- queries
  // (the last one found kept, and looked up again only for another tile or once tiles have come or gone: asked for
  // every wheel of every car each frame, each call made a string key - garbage, ~1 MB a second of driving)
  tileAt(x, z) {
    const tx = Math.floor(-x / TILE) | 0, tz = Math.floor(z / TILE) | 0;
    if (tx === this._lTx && tz === this._lTz && this._lV === this._tv) return this._lT;
    this._lTx = tx; this._lTz = tz; this._lV = this._tv;
    return (this._lT = this.tiles.get(this.key(tx, tz)));
  }

  // How free (x, z) is of anything built or laid out, 0 to 1: for the relief open country gets close by (offroad/Patch.js), which nothing built may stand
  // in. near: the solid things about it (collision.query)
  // (roads: the earth tracks about it, see KeralaTile.roadsBy)
  // how far (x, z) is from the nearest yard laid out by hand (places/Workshop.js: { x, z, c, s, hx, hz }); less than nothing: on it
  yardGap(x, z) { let g = 99; for (const y of this.yards) { const dx = x - y.x, dz = z - y.z, u = Math.abs(dx * y.c - dz * y.s) - y.hx, v = Math.abs(dx * y.s + dz * y.c) - y.hz; g = Math.min(g, u > 0 && v > 0 ? hyp(u, v) : Math.max(u, v)); } return g; }
  wildAt(t, e, n, x, z, near, roads = ROADS) {
    roads.paved = 7; roads.track = 99; roads.hw = 1.6; t.roadsBy(e, n, 7, roads); for (const o of this._edgeTiles(t, x, z, 11)) o.roadsBy(-x - o.E0, z - o.N0, 7, roads);
    let k = smooth(1.3, 6.5, roads.paved); if (k <= 0) return 0; const on = Math.abs(roads.track) < roads.hw + 0.8;   // (an earth track: rough itself, wherever it runs)
    const c = t.classAt(e, n); if (on ? inField(x, z) : c === C.water || c === C.sea || c === C.commercial || c === C.industrial || c === C.building || inField(x, z) || t.isTea(e, n)) return 0;   // (a tea garden's rows are the ground's own)
    if ((t._porch && pavedAt(t, e, n)) || (t._pv && !(roads.paved > 4 && Math.abs(roads.track) < roads.hw + 3.6) && t.paveAt(e, n, 1e4) > -1e4) || (t.rails?.runs.length && t.rails.near(e, n, 6)) || t.canalBedAt(e, n) > -1e9) return 0;   // (an earth track's own verges go with it)
    // (up to a yard's or a lane's edge smoothly: cut off there, the humps left gaps one saw the sky through)
    if (t.sta?.all.length) { if (t.sta.at(x, z, 0.6)) return 0; for (const r of [1.2, 2.6, 4]) if (t.sta.at(x + r, z) || t.sta.at(x - r, z) || t.sta.at(x, z + r) || t.sta.at(x, z - r) || t.sta.at(x + r * 0.7, z + r * 0.7) || t.sta.at(x - r * 0.7, z + r * 0.7) || t.sta.at(x + r * 0.7, z - r * 0.7) || t.sta.at(x - r * 0.7, z - r * 0.7)) { k *= smooth(0.8, 5.2, r); break; } }
    if (this.yards.length) { const g = this.yardGap(x, z); if (g < 0.5) return 0; if (g < 5) k *= smooth(0.5, 5, g); }
    if (t.side) { const g = t.side.paveGap(e, n); if (g < 0.4) return 0; if (g < 4) k *= smooth(0.4, 4, g); }   // (the paved yards along the road to Kelakam: the humps came up through a church's paving as a patch of grass)
    if (t.prk?.near(e, n, 0.6) && t.classAt(e, n) !== C.sand) return 0;
    if (t.frt?.all.length && t.frt.near(e, n, 2) || t.sig?.all.length && t.sig.near(e, n) || t.fal?.all.length && t.fal.near(e, n, 1.5)) return 0;
    if (t.lan) { const g = t.lan.gap(e, n); if (g < 0.7) return 0; k *= smooth(0.7, 5, g); }
    if (t.wor?.fl.length && t.wor.floorAt(x, z, 1e4) > -1e8) return 0; if (t.riv?.fl.length && t.riv.floorAt(x, z, 1e4) > -1e8) return 0; if (t.gro?.all.length && t.gro.floorAt(x, z) > -1e8) return 0;
    // (down to the water smoothly)
    // (in one step, five metres off it, its humps stood a hand's breadth over the plain ground beside them, and one looked in under their edge: white slivers of sky along every stream)
    if (!on) { const wet = (r) => { for (let q = 0; q < 4; q++) { const a = e + (q === 0 ? r : q === 1 ? -r : 0), b = n + (q === 2 ? r : q === 3 ? -r : 0), w = t.classAt(a, b); if (w === C.water || w === C.sea || t.canalBedAt(a, b) > -1e9) return true; } return false; }; if (wet(10)) k *= wet(3.5) ? 0.12 : wet(5) ? 0.25 : wet(6.5) ? 0.4 : wet(8) ? 0.6 : 0.8; }
    for (const b of near) {
      if (b.kind === 'tree' || b.kind === 'pole' || b.kind === 'small' || b.broken) continue; const dx = x - b.cx, dz = z - b.cz, u = Math.abs(dx * b.cos - dz * b.sin) - b.hx, v = Math.abs(dx * b.sin + dz * b.cos) - b.hz, q = u > 0 && v > 0 ? hyp(u, v) : Math.max(u, v);
      const s = on ? smooth(-0.1, 0.5, q) : Math.min(b.hx, b.hz) > 1 ? smooth(1.4, 6, q) : smooth(0.1, 1.6, q); if (s < k) k = s; if (k <= 0) return 0;
    }
    return k;
  }

  // the ground as it is: the map's, the roads', and off the road close by the humps and hollows of open country, with the ruts pressed into it
  groundHeight(x, z, y) { const h = this.bareHeight(x, z, y); return this.wild ? this.wild.over(x, z, h) : h; }
  // y: the height of whatever asks (a car under a flyover drives on the road below, not on the deck above it)
  bareHeight(x, z, y) {
    const t = this.tileAt(x, z);
    if (!t) return this._lastH ?? 0;
    const e = -x - t.E0, n = z - t.N0;
    let h = t.heightAt(e, n);
    if (t.ready) {
      const cb = t.canalFloorAt(e, n); if (cb > -1e9) h = cb;   // (in a canal: down to its bed, or on a temple pond's steps)
      // (the tile's own strip where one holds the point; where none does by the edge, the next tile's. A road crossing
      // the edge at a slant ends square on each side, the corner past one's end the other's strip: the end's run-on
      // held there instead, at the end's level, a 0.26 m step where a road climbing at 15 % crossed the edge in
      // Mattannur. A run-on is only what's left when neither has a strip there - see KeralaTile.roadSurface)
      const rs = t.roadSurface(e, n, y), ed = t._rsStrip ? -Infinity : this._edgeRoadY(t, x, z, y, e, n);
      h = Math.max(h, ed > -Infinity ? ed : rs); if (t.rails?.runs.length) { const b = t.rails.bedAt(e, n, y); if (b > h) h = b; }
    }
    if (t?.gro?.all.length) { const f = t.gro.floorAt(x, z); if (f > h && f - h < 1.75 && !t.onRoad(e, n, 0.3, -1, 9)) h = f; }   // (a court or a pitch: level, whatever the land does)
    { const f = fieldY(x, z); if (f > h && f - h < 0.22) h = f; }   // (an airport's tarmac and grass)
    if (this.trains?.any) { const f = this.trains.floorAt(x, z, y); if (f > h) h = f; }   // (a station's platforms, its bridge)
    this._lastH = h;
    return t._bg ? h + t.bumpAt(x, z) : h;
  }

  // a house's sit-out or its steps under someone on foot at height y (-Infinity: none, or too high to step up)
  porchY(x, z, y) { const t = this.tileAt(x, z); return t?._porch ? porchY(t, -x - t.E0, z - t.N0, y) : -Infinity; }

  // where the feet of someone on foot at (x, z), at height y, come down: on a road its surface; beside it the pavement, ramp
  // or shoulder one sees there, or the bare ground; a house's steps. (The road's own level goes on a little past its edge,
  // for the wheels: people stood in the air beside it, and in a pavement to the ankles)
  footY(x, z, y) {
    const t = this.tileAt(x, z); let h = this.groundHeight(x, z, y); if (!t?.ready) return h;
    const e = -x - t.E0, n = z - t.N0;
    if (t.canalBedAt(e, n) <= -1e9 && !this.wild?.lies(x, z)) {
      const p = t.paveAt(e, n, Math.max(h, y ?? h) + 0.7);
      // (the smallest lanes too, a carriageway to nobody else: people sank a foot into them)
      if (p > h || this.onCarriageway(x, z, 0.05) || t.onRoad(e, n, 0.05, -1, 9)) h = Math.max(h, p); else { const g = Math.max(t.heightAt(e, n), p); if (h - g < 0.45) h = g; }   // (more than that: a bridge's edge, a bank)
    }
    if (t.riv?.fl.length) { const f = t.riv.floorAt(x, z, y); if (f > -1e8) h = t.riv.over ? f : Math.max(h, f); }
    if (t.sta?.fl.length) h = Math.max(h, t.sta.floorAt(x, z, y));
    if (t.lan?.fl.length) h = Math.max(h, t.lan.floorAt(x, z, y));
    if (t.frt?.all.length) h = Math.max(h, t.frt.floorAt(x, z, y));
    if (t.sig?.all.length) h = Math.max(h, t.sig.floorAt(x, z, y));
    if (t.fal?.all.length) h = Math.max(h, t.fal.floorAt(x, z, y));
    if (t.prk?.fl.length) h = Math.max(h, t.prk.floorAt(x, z, y));
    if (t.wor?.fl.length) h = Math.max(h, t.wor.floorAt(x, z, y));   // (a church's floor, a temple's court, their steps)
    if (this.jetties?.on.size) h = Math.max(h, this.jetties.floorAt(x, z, y)); if (this.ferries?.st.size) h = Math.max(h, this.ferries.floorAt(x, z, y));   // (a gangway lies close over the bank)
    return t._porch ? Math.max(h, porchY(t, e, n, y)) : h;
  }
  // how high the waves stand at (x, z) just now, over or under the water's level: as waterMaterial() draws them
  waveAt(x, z) { const t = this.state?.time || 0; let h = 0; for (const w of WAVES) h += w[4] * Math.sin((w[0] * x + w[1] * z) * w[2] + w[3] * t); return h * 0.6; }

  // where a tyre at (x, z) stands, a car at height y: the road, or the kerb, footpath, drain cover or median one sees on it (wheels
  // went into every one of them to the rim). out.paved: whether it's one of those
  tyreY(x, z, y, out) {
    const h = this.groundHeight(x, z, y); if (out) out.paved = false; const t = this.tileAt(x, z); if (!t?._pv || this.wild?.lies(x, z)) return h;
    const p = t.paveAt(-x - t.E0, z - t.N0, Math.max(h, y ?? h) + 0.4); if (!(p > h + 0.015)) return h; if (out) out.paved = true; return p;
  }

  // someone on foot at (x, z): the gate they're at opens for them
  pushGate(x, z, dt, car) { const m = pushGates(this.tileAt(x, z), x, z, dt, car); if (m) this.nearProps?.again(); return m === 'start'; }

  // a car taken out of its car porch: not there any more, nor when one comes back
  takeCar(c) { c.gone = true; this.taken.add(`${Math.round(c.x)},${Math.round(c.z)}`); if (c.col) { c.col.h = -1e9; c.col.hx = c.col.hz = 0; } }

  clearPorch(c) { this.villas?.away(c); if (clearPorch(c)) this.nearProps?.again(); }

  // distance to a speed breaker ahead of (x, z) along (fx, fz), or -1
  bumpAhead(x, z, fx, fz, range = 30) {
    const t = this.tileAt(x, z);
    return t?._bg ? t.bumpAhead(x, z, fx, fz, range) : -1;
  }

  // the built tiles next to (x, z)'s own across an edge or a corner within m of it. A road is one tile's: running
  // along the edge, its carriageway over the line was nothing to the tile there - grass to a car's wheels, no road
  // to traffic (a car keeping to that lane counted as off it) or to an AI working out its way round a corner
  _edgeTiles(t, x, z, m = 12) {
    const e = -x - t.E0, n = z - t.N0, de = e < m ? -1 : e > TILE - m ? 1 : 0, dn = n < m ? -1 : n > TILE - m ? 1 : 0;
    if (!de && !dn) return NONE;
    const out = [];
    for (const [a, b] of [[de, 0], [0, dn], [de, dn]]) {
      if (!a && !b) continue;
      const o = this.tiles.get(this.key(t.tx + a, t.tz + b));
      if (o?.ready && !out.includes(o)) out.push(o);
    }
    return out;
  }

  // the carriageway of a road of the next tile's over the edge at (x, z) (its strip runs on a little past the edge, and
  // a road along the edge has its lane over the line): -Infinity where there's none. A lane ending on a road that met
  // the edge at a slant ran 3.7 m on the next tile's ground, 0.13 m under the road
  // (only where no strip of this tile's own holds it - the caller's to know: on one, its surface rules as within the
  // tile - a side road of the next tile's stood 0.2 m up on a main road's lane by the edge. And only the next tile's
  // strip, not what it makes of a point past its strips)
  _edgeRoadY(t, x, z, y, e, n, m = 8) {
    const de = e < m ? -1 : e > TILE - m ? 1 : 0, dn = n < m ? -1 : n > TILE - m ? 1 : 0;
    if (!de && !dn) return -Infinity;
    let best = -Infinity;
    for (let q = 0; q < 3; q++) {
      const a = q === 1 ? 0 : de, b = q === 0 ? 0 : dn;
      if ((!a && !b) || (q === 2 && (!a || !b))) continue;
      const o = this.tiles.get(this.key(t.tx + a, t.tz + b));
      if (!o?.ready) continue;
      const eo = -x - o.E0, no = z - o.N0;
      if (o.onRoad(eo, no, 0)) { const v = o.roadSurface(eo, no, y); if (o._rsStrip) best = Math.max(best, v); }
    }
    return best;
  }

  // open country (paddy, groves, forest, sand) rather than a road or a town street, or somebody's paved yard and the way out of it
  offRoad(x, z) {
    const t = this.tileAt(x, z);
    if (!t?.cls || (t._porch && pavedAt(t, -x - t.E0, z - t.N0))) return false;
    const c = t.classAt(-x - t.E0, z - t.N0);
    if (c === C.road || c === C.town || c === C.commercial || c === C.industrial) return false;
    for (const o of this._edgeTiles(t, x, z)) if (o.onRoad(-x - o.E0, z - o.N0, 0.3)) return false;
    return true;
  }

  // how much of what's under a wheel comes up with it: 0 tar and paving, 0.75 an earth road, 1 open ground
  soilAt(x, z) {
    const t = this.tileAt(x, z); if (!t?.cls) return 0; if (t.ready) { const k = t.roadKind(-x - t.E0, z - t.N0); if (k >= 0) return k * 0.75; }
    for (const o of this._edgeTiles(t, x, z)) if (o.ready) { const k = o.roadKind(-x - o.E0, z - o.N0); if (k >= 0) return k * 0.75; }
    if (t._porch) { const k = pavedAt(t, -x - t.E0, z - t.N0); if (k) return k === 1 ? 0 : 0.6; }
    const c = t.classAt(-x - t.E0, z - t.N0); return c === C.building || c === C.commercial || c === C.industrial ? 0 : c === C.town ? 0.8 : 1;
  }

  // the level of a pond's, a river's or a canal's water at (x, z), -Infinity where there's none (its bed lies 0.9 m under it)
  waterAt(x, z) { const t = this.tileAt(x, z); if (!t?.ready) return -Infinity; const b = t.canalBedAt(-x - t.E0, z - t.N0); return b > -1e9 ? b + 0.9 : -Infinity; }

  inWater(x, z) {
    const t = this.tileAt(x, z);
    if (!t?.cls) return false;
    const c = t.classAt(-x - t.E0, z - t.N0);
    return c === C.water || c === C.sea;
  }

  // water one can float in, under a bridge or by a quay too (the map's picture has the road there, the quay): the bed lies under its level
  floats(x, z) { if (this.inWater(x, z)) return true; const t = this.tileAt(x, z); if (!t?.ready) return false; const e = -x - t.E0, n = z - t.N0; return t.canalBedAt(e, n) > -1e8 || t.heightAt(e, n) < t.waterTop(e, n) - 0.3; }

  // nearest road point (for spawning on a road): { x, z, yaw, name }
  roadSpot(x, z, maxCls = 6) {
    let best = null, bd = Infinity;
    for (const t of this.tiles.values()) {
      for (const r of t.roads) {
        if (r.cls > maxCls || r.pts.length < 2) continue;
        // (the middle of a piece of road at least 16 m long: not on a junction, its speed breakers or a bend)
        for (let i = 0; i < r.pts.length - 1; i++) {
          const [e, n] = r.pts[i], [e2, n2] = r.pts[i + 1];
          if (hyp(e2 - e, n2 - n) < 16 && r.pts.length > 2) continue;
          const gx = -(t.E0 + (e + e2) / 2), gz = t.N0 + (n + n2) / 2, d = hyp(gx - x, gz - z);
          if (d < bd) { bd = d; best = { x: gx, z: gz, yaw: Math.atan2(-(e2 - e), n2 - n), name: r.name || r.ref }; }
        }
      }
    }
    return best;
  }

  districtAt(x, z) {
    const t = this.tileAt(x, z);
    // (asked every frame, by the HUD and the sound: kept till 25 m on - every town and neighbourhood in the state looked
    // at took 0.4 ms a time)
    const c = this._dist;
    if (c && c.t === t && c.d === t?.district && Math.abs(c.x - x) < 25 && Math.abs(c.z - z) < 25) return c.r;
    const name = t && t.district >= 0 ? this.index?.districts[t.district] : 'Kerala';
    // the nearest town or neighbourhood gives the local name
    let place = null, bd = 2500;
    for (const p of this.index?.places || []) {
      const px = -p[3], pz = p[4], d = hyp(px - x, pz - z) / (p[0] === 'city' ? 3 : p[0] === 'town' ? 2 : 1);
      if (d < bd) { bd = d; place = p[1]; }
    }
    const r = { id: name || 'kerala', name: place && place !== name ? `${place}, ${name}` : name };   // (not 'Kannur, Kannur')
    this._dist = { x, z, t, d: t?.district, r };
    return r;
  }

  // a stretch of roadside for a pedestrian to walk: along a town road, just off the kerb-side lane
  pedSegment(focus, R) {
    // (the streets round about looked up again only every 15 m or as the lanes change: a standing group's few people
    // at once, each looking them all up, ~10 ms)
    const C = this._psC;
    const lanes = C && C.v === this.lanes.version && hyp(C.x - focus.x, C.z - focus.z) < 15 ? C.lanes
      : (this._psC = { x: focus.x, z: focus.z, v: this.lanes.version, lanes: this.lanes.lanesNear(focus.x, focus.z, 0, 150).filter((l) => l.edge.cls >= 3 && l.edge.cls <= 7 && l.laneIndex === 0 && l.pts.length >= 2) }).lanes;
    if (!lanes.length) return null;
    // (half of them along the streets close by: spread evenly over all the roads within 200 m, a street in the middle of
    // a town had one or two people in sight)
    const near = (this._psC.near ||= lanes.filter((l) => l.pts.some((p) => hyp(p[0] - focus.x, p[1] - focus.z) < 85)));
    for (let tries = 0; tries < 6; tries++) {
      const from = near.length && R() < 0.65 ? near : lanes, g = this._pedSeg(from[Math.floor(R() * from.length)], R, from === near ? 70 : 115, focus);
      // the walk must stay off every carriageway (near junctions the verge of one road runs across another), looked
      // at every 2 m (at five points along a long stretch, a side road's mouth between two of them was walked across)
      if (g && this.pedWalkClear(g)) { const h = this._pedTrim(g, R() < 0.5); if (h) return h; }
    }
    return null;
  }

  // the walks along the roads nearest to (x, z), the nearest first: [{ g, x, z, d }...] (for somebody coming out at their door)
  pedNear(x, z, most = 45, n = 4) {
    const L = []; for (const l of this.lanes.lanesNear(x, z, 0, most + 20)) { if (l.edge.cls < 3 || l.edge.cls > 7 || l.laneIndex !== 0 || l.pts.length < 2) continue; let bi = -1, bd = most + 6; for (let i = 0; i < l.pts.length - 1; i++) { const a = l.pts[i], b = l.pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), d = hyp(a[0] + dx * u - x, a[1] + dz * u - z); if (d < bd) { bd = d; bi = i; } } if (bi >= 0) L.push([bd, l, bi]); }
    L.sort((a, b) => a[0] - b[0]); const out = []; for (const [, l, i] of L.slice(0, 6)) { let g = this._pedSegAt(l, i); g = g && this._pedTrim(g, true); if (!g) continue; const dx = g.bx - g.ax, dz = g.bz - g.az, q = dx * dx + dz * dz; if (q < 9) continue; const u = Math.max(0.04, Math.min(0.96, ((x - g.ax) * dx + (z - g.az) * dz) / q)), X = g.ax + dx * u, Z = g.az + dz * u, d = hyp(X - x, Z - z); if (d < most) out.push({ g, x: X, z: Z, d }); }
    return out.sort((a, b) => a.d - b.d).slice(0, n);
  }

  // a walk along the road's edge (a pedSegment) that stays off every carriageway
  pedWalkClear(g) {
    const L = hyp(g.bx - g.ax, g.bz - g.az), n = Math.max(4, Math.ceil(L / 2));
    for (let k = 0; k <= n; k++) if (this.onCarriageway(g.ax + (g.bx - g.ax) * k / n, g.az + (g.bz - g.az) * k / n, -0.3)) return false;
    return true;
  }

  // the ground at (x, z) built, and within m of its tile's edge the tile across it too (or there's none: the sea):
  // what roads are there is known
  /** Is the map of that place here, and on its way into the picture? */
  coming(x, z) { const t = this.tileAt(x, z); return !!t && !(t.ready && t.group?.parent); }
  /** Is the ground there in the picture too, not only known? */
  groundShown(x, z) { const t = this.tileAt(x, z); return !!t?.ready && !!t.group?.parent; }
  groundKnown(x, z, m = 12) {
    const t = this.tileAt(x, z);
    if (!t?.ready) return false;
    const e = -x - t.E0, n = z - t.N0, de = e < m ? -1 : e > TILE - m ? 1 : 0, dn = n < m ? -1 : n > TILE - m ? 1 : 0;
    for (const [a, b] of [[de, 0], [0, dn], [de, dn]]) {
      if (!a && !b) continue;
      const k = this.key(t.tx + a, t.tz + b);
      if ((!this.tileSet || this.tileSet.has(k)) && !this.tiles.get(k)?.ready) return false;
    }
    return true;
  }

  // off every carriageway, as far as is known: not where the ground isn't built yet (its roads unknown, a spot there
  // passed for off the road - an accident's onlookers were sent to stand where the next tile then brought in a road)
  offCarriageway(x, z, margin = 0) { return this.groundKnown(x, z, 12 + margin) && !this.onCarriageway(x, z, margin); }

  onCarriageway(x, z, margin = 0) {
    const t = this.tileAt(x, z);
    if (!t?.ready) return false;
    if (t.onRoad(-x - t.E0, z - t.N0, margin, -1, 7)) return true;
    for (const o of this._edgeTiles(t, x, z, 12 + margin)) if (o.onRoad(-x - o.E0, z - o.N0, margin, -1, 7)) return true;
    return false;
  }

  _pedSeg(l, R, r = 0, focus = null) {
    // (that piece of a long road that's near: any piece of it, and most of the crowd walked where nobody could see them)
    let i = Math.floor(R() * (l.pts.length - 1));
    if (focus) { const ok = (this._psI ||= []); ok.length = 0; for (let k = 0; k < l.pts.length - 1; k++) { const p = l.pts[k], q = l.pts[k + 1], dx = q[0] - p[0], dz = q[1] - p[1], t = Math.max(0, Math.min(1, ((focus.x - p[0]) * dx + (focus.z - p[1]) * dz) / (dx * dx + dz * dz || 1))); if (hyp(p[0] + dx * t - focus.x, p[1] + dz * t - focus.z) < r) ok.push(k); } if (!ok.length) return null; i = ok[Math.floor(R() * ok.length)]; }
    return this._pedSegAt(l, i);
  }
  // how much nearer the road than usual one walks along the i-th piece of a lane, so as to be up beside it: on a hillside
  // the shoulder is narrow, and people went along the foot of the bank, their heads level with the road. brink: there's
  // such a drop beyond the line, not to be stepped off; wide: how far beyond it one can walk (two side by side, or not)
  _pedVerge(l, i, a, dx, dz, L, off0) {
    const C = (l._verge ||= []); if (C[i]) return C[i];
    const n = Math.max(1, Math.ceil(L / 2)), nx = dz / L, nz = -dx / L, Y = [];
    // (how many of the places along it, every 2 m, are more than 35 cm down)
    const low = (o, most = 1) => {
      let c = 0; for (let k = 0; k <= n && c < most; k++) { const x = a[0] + dx * k / n, z = a[1] + dz * k / n, y = (Y[k] ??= this.groundHeight(x, z)); if (this.footY(x + nx * o, z + nz * o, y) < y - 0.35 && !this.onCarriageway(x + nx * o, z + nz * o, -0.3)) c++; }
      return c;
    };
    const V = { in: 0, brink: low(off0 + 0.6) > 0 || low(off0 + 1.2) > 0, wide: undefined };
    if (V.brink || low(off0)) { V.brink = true; let m = n + 2; for (const d of [0, 0.2, 0.4, 0.6, 0.75, 0.9]) { const c = low(off0 - d, m); if (c < m) { m = c; V.in = d; } if (!c) break; }
      V.wide = 0; for (let w = 0.2; w < 1.3; w += 0.2) { if (low(off0 - V.in + w, m + 1) > m) break; V.wide = w; } }
    const ready = (p) => this.tileAt(p[0], p[1])?.ready; if (ready(a) && ready(l.pts[i + 1])) C[i] = V;   // (its ground known: that's how it is)
    return V;
  }
  // the walk along the i-th piece of a lane
  _pedSegAt(l, i) {
    const a = l.pts[i], b = l.pts[i + 1];
    // off the carriageway: 1.3 m beyond the road's edge (the kerb-side lane's centre is (lanes - 0.5) lanes in), or nearer
    // it where the land falls away beside the road
    const hw = ROAD_HALF[l.edge.cls] ?? 3, laneOff = ((l.lanes || 1) - 0.5) * 3.2, off0 = Math.max(2.6, hw + 1.3 - laneOff);
    const dx = b[0] - a[0], dz = b[1] - a[1], L = hyp(dx, dz) || 1, V = this._pedVerge(l, i, a, dx, dz, L, off0), off = off0 - V.in, ox = dz / L * off, oz = -dx / L * off;
    // the way across the road (to the same spot on the far side), for crossing
    const across = 2 * (off + laneOff);
    return { ax: a[0] + ox, az: a[1] + oz, bx: b[0] + ox, bz: b[1] + oz, kerala: true, lane: l, i, brink: V.brink, wide: V.wide, cross: { nx: -ox / off, nz: -oz / off, len: across } };
  }
  // the walk on the far side of the road, come over to at (x, z); null if that side hasn't one of its own (a one-way street)
  pedAcross(g, x, z) {
    const l = g.lane; if (!l) return null;
    let best = null, bd = 9;
    for (const o of this.lanes.lanesNear(x, z, 0, 20)) {
      if (o.edge !== l.edge || o.dir === l.dir || o.laneIndex !== 0) continue;
      for (let i = 0; i < o.pts.length - 1; i++) { const a = o.pts[i], b = o.pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), d = hyp(a[0] + dx * t - x, a[1] + dz * t - z); if (d < bd) { bd = d; best = [o, i]; } }
    }
    if (!best) return null;
    // (the clear stretch of it that they come over to)
    const s = this._pedSegAt(best[0], best[1]), dx = s.bx - s.ax, dz = s.bz - s.az, n = hyp(dx, dz) || 1, u = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (n * n)));
    const mx = s.ax + dx * u, mz = s.az + dz * u, A = this._pedTrim({ ...s, ax: mx, az: mz }, true), B = this._pedTrim({ ...s, bx: mx, bz: mz }, false);
    if (A && B && hyp(A.ax - mx, A.az - mz) < 0.9 && hyp(B.bx - mx, B.bz - mz) < 0.9) return { ...s, ax: B.ax, az: B.az, bx: A.bx, bz: A.bz };
    return A && hyp(A.ax - mx, A.az - mz) < 0.9 ? A : B && hyp(B.bx - mx, B.bz - mz) < 0.9 ? B : null;
  }
  // what of a walk one can really go along, from the end one comes onto it: up to the first road's mouth (a clear step
  // is found within 6 m of that end, or it's none at all)
  _pedTrim(g, fwd) {
    const L = hyp(g.bx - g.ax, g.bz - g.az), n = Math.max(2, Math.ceil(L / 0.8)), at = (k) => { const u = (fwd ? k : n - k) / n; return [g.ax + (g.bx - g.ax) * u, g.az + (g.bz - g.az) * u]; }, clear = (k) => { const p = at(k); return !this.onCarriageway(p[0], p[1], 0.16); };
    let a = 0; while (a <= n && a * L / n <= 6 && !clear(a)) a++;
    if (a > n || a * L / n > 6) return null;
    let b = a; while (b < n && clear(b + 1)) b++;
    if ((b - a) * L / n < 2.5) return null;
    if (a === 0 && b === n) return g;
    const p = at(a), q = at(b), s = fwd ? p : q, e = fwd ? q : p; return { ...g, ax: s[0], az: s[1], bx: e[0], bz: e[1] };
  }
  // where a walk goes on to from its end (fwd: the way the lane runs): the road's next piece, or at a junction round the
  // corner to the left, off every carriageway; null where there's no going on
  // (x, z: from there, before its end - a street corner, the road across already in front of them)
  pedOnward(g, fwd, x, z) {
    if (g.join) { const t = fwd ? g.to : g.from; return t; }
    const l = g.lane; if (!l) return null;
    const j = g.i + (fwd ? 1 : -1), ex = x ?? (fwd ? g.bx : g.ax), ez = z ?? (fwd ? g.bz : g.az);
    let n = null;
    if (j >= 0 && j < l.pts.length - 1) n = this._pedSegAt(l, j);
    else {
      // (at a junction: the street to the left, or with none on this side straight on; coming the other way along the
      // lane, the one whose traffic turns left into it)
      const E = fwd ? [ex, ez] : l.pts[0], C = fwd ? l.next || [] : this.lanes.lanesNear(E[0], E[1], 0, 30).flatMap((o) => (o.next || []).filter((q) => q.next?.[0] === l));
      const k = C.find((q) => q.turn === 'left') || C.find((q) => q.turn === 'straight'), c = k ? (fwd ? k.next?.[0] : k.from) : fwd ? C.find((q) => q.kind === 'lane') : null;
      if (c && c !== l && c.pts?.length > 1 && c.edge?.cls >= 3 && c.edge.cls <= 7 && !c.laneIndex) n = this._pedSegAt(c, fwd ? 0 : c.pts.length - 2);
    }
    n = n && this._pedTrim(n, fwd); if (!n) return null;
    const sx = fwd ? n.ax : n.bx, sz = fwd ? n.az : n.bz, d = hyp(sx - ex, sz - ez);
    if (d < 0.25) return n;
    if (d > 16) return null;
    // (left before its end, that's where it ends now: back along the corner they were put at the old end, metres off)
    if (x !== undefined) { const dx = g.bx - g.ax, dz = g.bz - g.az, u = Math.max(0, Math.min(1, ((x - g.ax) * dx + (z - g.az) * dz) / (dx * dx + dz * dz || 1))), cx = g.ax + dx * u, cz = g.az + dz * u; g = fwd ? { ...g, bx: cx, bz: cz } : { ...g, ax: cx, az: cz }; }
    const J = fwd ? { ax: ex, az: ez, bx: sx, bz: sz, from: g, to: n } : { ax: sx, az: sz, bx: ex, bz: ez, from: n, to: g };
    J.kerala = J.join = true; J.brink = g.brink || n.brink; if (J.brink) J.wide = Math.min(g.wide ?? 9, n.wide ?? 9); return this.pedWalkClear(J) ? J : null;
  }

  // where people stand about near (x, z): tea stalls (chatting) and bus stops (waiting)
  /** Where buses stand between their runs and cars at the pumps, within r of (x, z): { x, z, yaw, key, bus, r } */
  standBays(x, z, r) { const out = []; for (const t of this.tiles.values()) if (t.ready && t.sta) for (const S of t.sta.all) for (const b of S.bays || []) if (hyp(b.x - x, b.z - z) < r) out.push(b); for (const t of this.tiles.values()) if (t.ready && t.baz) for (const b of t.baz.bays) if (hyp(b.x - x, b.z - z) < r) out.push(b); return out; }
  standSpots(x, z, r) {
    const out = [];
    for (const t of this.tiles.values()) {
      if (Math.abs(-(t.E0 + TILE / 2) - x) > TILE / 2 + r || Math.abs(t.N0 + TILE / 2 - z) > TILE / 2 + r) continue;
      for (const b of t.teaShops || []) if (hyp(b.x - x, b.z - z) < r) out.push({ kind: 'tea', ...b, key: `t${Math.round(b.x)},${Math.round(b.z)}` });
      if (t.sta?.all.length) for (const s of t.sta.all) if (s.spots && hyp(s.x - x, s.z - z) < r + 30) for (const [a, b, f, way] of s.spots) { const [px, pz] = s.w(a, b); if (hyp(px - x, pz - z) < r) out.push({ kind: 'bus', x: px, z: pz, yaw: way ?? Math.atan2(s.fx * f, s.fz * f), name: s.name.length > 1 ? s.name.split('|').filter(Boolean).pop().replace(/^(?!.*(stand|station|depot|terminal)).*$/i, '$& Bus Stand') : 'Bus Stand', stand: true, key: `s${Math.round(px)},${Math.round(pz)}` }); }   // (the bus stand's walk)
      if (t.stopsSet) for (const b of t.busStops || []) if (hyp(b.x - x, b.z - z) < r) out.push({ kind: 'bus', x: b.x, z: b.z, yaw: b.yaw, name: b.name, id: b.id, key: `b${Math.round(b.x)},${Math.round(b.z)}` });
    }
    if (this.trains?.any) out.push(...this.trains.spots(x, z, r));
    return out;
  }

  // Tree trunks are solid near the player: a small set of colliders refreshed as the player moves (the whole
  // state's trees as colliders would be millions)
  _treeColliders(f) {
    if (!this.trees || !f) return;
    if (this._tcAt && hyp(f.x - this._tcAt.x, f.z - this._tcAt.z) < 20 && this._tcVer === this.tiles.size) return;
    this._tcAt = { x: f.x, z: f.z }; this._tcVer = this.tiles.size;
    for (const c of this._tc || []) this.collision.remove(c);
    this._tc = [];
    const R = 90, TRUNK = { 0: 0.24, 1: 0.32, 4: 0.13, 5: 0.2, 6: 0.45 }; // palm, broadleaf, areca, rubber, bamboo clump
    for (const t of this.tiles.values()) {
      const d = t.trees?.data;
      if (!d) continue;
      const e = -f.x - d.e0, nn = f.z - d.n0;
      if (e < -R || nn < -R || e > TILE + R || nn > TILE + R) continue;
      for (let r = Math.max(0, Math.floor((nn - R) / 100)); r <= Math.min(19, Math.floor((nn + R) / 100)); r++) {
        for (let c = Math.max(0, Math.floor((e - R) / 100)); c <= Math.min(19, Math.floor((e + R) / 100)); c++) {
          for (const i of d.cells.get(c + r * 64) || []) {
            const k = d.P[i * 7 + 3], rad = TRUNK[k];
            if (rad === undefined) continue;
            const x = -(d.e0 + d.P[i * 7]), z = d.n0 + d.P[i * 7 + 1];
            if ((x - f.x) ** 2 + (z - f.z) ** 2 > R * R) continue;
            // (the real model's trunks where it is drawn: a double palm has two)
            const spots = this.trees.trunksOf?.(d, i) || [[x, z, rad * Math.max(0.7, d.P[i * 7 + 4])]];
            for (const [tx, tz, hr0] of spots) {
              const hr = Math.max(0.12, hr0);
              const col = { cx: tx, cz: tz, hx: hr, hz: hr, cos: 1, sin: 0, angle: 0, h: d.P[i * 7 + 2] + 6, kind: 'tree', minX: Infinity, maxX: 0, minZ: 0, maxZ: 0, _q: 0 };
              this.collision.add(col); this._tc.push(col);
            }
          }
        }
      }
    }
  }

  // F8: what the environment is drawing round the camera
  envStats(env = {}) {
    const n = {}, add = (k, v) => { n[k] = (n[k] || 0) + v; };
    let tiles = 0, smooth = 0;
    for (const t of this.tiles.values()) {
      if (!t.group) continue;
      tiles++; smooth += t.smoothed || 0;
      add('bumps', t.bumps?.length || 0); add('zebras', t.crossings?.length || 0); add('colliders', t.colliders.length);
      for (const c of t.group.children) {
        if (!c.visible) continue;
        const k = c.name.startsWith('detail_') ? c.name.slice(7) : c.name;
        if (c.isInstancedMesh) add(k, c.count); else if (['kerbs', 'compound', 'ao'].includes(k)) add(k + ' tris', c.geometry.attributes.position.count / 3);
      }
    }
    for (const [k, K] of this.nearProps?.kinds || []) if (K.im?.visible) add(k, K.im.count);
    const tr = this.trees?.hi?.map((m) => m.count) || [];
    return [
      `env · tiles ${tiles}  detail ${this.detailOff ? 'OFF' : 'on'}  wet ${(this.wet || 0).toFixed(2)}  night ${(this.night || 0).toFixed(2)}  rain ${(env.rain || 0).toFixed(2)}`,
      `env · kerbs ${((n['kerbs tris'] || 0) / 1000).toFixed(0)}k tris  walls ${((n['compound tris'] || 0) / 1000).toFixed(0)}k  ao ${((n['ao tris'] || 0) / 1000).toFixed(0)}k  breakers ${n.bumps || 0}  zebras ${n.zebras || 0}  colliders ${n.colliders || 0}`,
      `env · ac ${n.ac || 0}  awnings ${n.awning || 0}  signs ${[0, 1, 2, 3, 4, 5, 6, 7].reduce((q, i) => q + (n['sign' + i] || 0), 0)}  scooters ${n.scooter || 0}  gates ${n.gate || 0}  lamps ${n.lampHeads || 0}  transformers ${n.transformers || 0}`,
      `env · near plants: palm ${tr[0] || 0} broad ${tr[1] || 0} banana ${tr[2] || 0} bush ${tr[3] || 0} areca ${tr[4] || 0} rubber ${tr[5] || 0} bamboo ${tr[6] || 0} grass ${tr[7] || 0}  smoothed pts ${smooth}`,
    ];
  }

  // the signal at a junction for the approaches on one axis: a 44 s cycle, green 18 s, amber 3 s, then red
  signalState(node, axis) {
    const S = this.lanes?.signals?.get(node);
    if (!S) return 'green';
    // (a traffic officer running the junction: his phases, see KeralaPolice)
    if (S.cop) return axis !== S.cop.go ? 'red' : S.cop.amber > 0 ? 'yellow' : 'green';
    const t = ((this.state.time || 0) + S.off) % 44, a = axis === 'x' ? t : (t + 22) % 44;
    return a < 18 ? 'green' : a < 21 ? 'yellow' : 'red';
  }

  // the signal poles and heads near the camera, lamps lit by their phase (instanced; refreshed a few times a second)
  _signals(dt, p) {
    if (!this.root || !this.lanes?.signals) return;
    if (!this.sigMeshes) {
      const mk = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.count = 0; m.frustumCulled = false; this.root.add(m); return m; };
      const N = 160;
      const dark = new THREE.MeshStandardMaterial({ color: 0x1a1b1c, roughness: 0.6, metalness: 0.3 });
      const lamp = new THREE.MeshBasicMaterial({ color: 0xffffff });
      this.sigMeshes = {
        pole: mk(new THREE.CylinderGeometry(0.07, 0.08, 3.6, 8).translate(0, 1.8, 0), new THREE.MeshStandardMaterial({ color: 0x9a9a92, roughness: 0.7 }), N),
        head: mk(new THREE.BoxGeometry(0.34, 1.0, 0.26).translate(0, 3.4, 0), dark, N),
        lamps: [0, 1, 2].map((k) => mk(new THREE.SphereGeometry(0.1, 10, 8).translate(0, 3.72 - k * 0.32, 0.14), lamp, N)),
        // (a white line across each lane coming in, where the traffic stops: a metre across, scaled to the lane)
        stop: mk(new THREE.BoxGeometry(1, 0.02, 0.4), this.M.klLineWhite, 4 * N),
      };
      for (const m of this.sigMeshes.lamps) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
      this._sigT = 0;
    }
    if ((this._sigT -= dt) > 0) return;
    this._sigT = 0.2;
    const M = this.sigMeshes, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(), c = new THREE.Color();
    const ON = [0xff2a1a, 0xffb020, 0x30ff70], OFF = [0x2a0806, 0x2a1c06, 0x062a10];
    let n = 0;
    for (const m of [M.pole, M.head, ...M.lamps, M.stop]) nearTo(m, p.x, p.z);
    for (const [node, S] of this.lanes.signals) {
      if (Math.abs(S.x - p.x) > 500 || Math.abs(S.z - p.z) > 500) continue;
      for (const H of S.heads) {
        if (n >= M.pole.instanceMatrix.count) break;
        m4.compose(v.set(H.x, this.groundHeight(H.x, H.z), H.z), q.setFromAxisAngle(up, H.yaw), one);
        M.pole.setMatrixAt(n, m4); M.head.setMatrixAt(n, m4);
        const st = this.signalState(node, H.axis), k = st === 'red' ? 0 : st === 'yellow' ? 1 : 2;
        M.lamps.forEach((L, i) => { L.setMatrixAt(n, m4); L.setColorAt(n, c.setHex(i === k ? ON[i] : OFF[i])); });
        n++;
      }
    }
    for (const m of [M.pole, M.head, ...M.lamps]) { m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    let k = 0;
    for (const L of this._stopLines()) {
      if (k >= M.stop.instanceMatrix.count) break;
      if (Math.abs(L.x - p.x) > 400 || Math.abs(L.z - p.z) > 400) continue;
      M.stop.setMatrixAt(k++, m4.compose(v.set(L.x, this.groundHeight(L.x, L.z) + 0.012, L.z), q.setFromAxisAngle(up, L.yaw), _sls.set(L.w, 1, 1)));
    }
    M.stop.count = k; M.stop.instanceMatrix.needsUpdate = true;
  }

  // the stop lines at the signals: across each lane coming in, where a car's nose stops at red - behind a zebra
  // crossing, if there's one just there (cars stood on the crossing at red, 2 m into it). Worked out again as lanes
  // and tiles come in, every 3 s at most
  _stopLines() {
    const Lg = this.lanes, now = this.state.time || 0;
    if (this._sl && this._slV === Lg.version && now - this._slT < 3) return this._sl;
    this._slV = Lg.version; this._slT = now;
    const out = this._sl = [], zebras = [];
    for (const t of this.tiles.values()) for (const z of t.crossings || []) zebras.push(z);
    const q = {};
    for (const [node, S] of Lg.signals) {
      for (const l of Lg.ins.get(node) || []) {
        if (!l.signal || l.length < 3) continue;
        if (l.stopBack0 === undefined) l.stopBack0 = l.stopBack ?? 1;
        let back = l.stopBack0;
        l.sample(l.length, q);
        const ex = q.x, ez = q.z, ux = q.dx, uz = q.dz;
        for (const Z of zebras) {
          if (Math.abs(Z.x - ex) > 16 || Math.abs(Z.z - ez) > 16 || Math.abs(Z.fx * ux + Z.fz * uz) < 0.9) continue;
          const along = (Z.x - ex) * ux + (Z.z - ez) * uz, side = Math.abs(-(Z.x - ex) * uz + (Z.z - ez) * ux);
          if (side > Z.hw + 1 || along > 4 || along < -14) continue;
          back = Math.max(back, -(along - 1.6) + 0.6);   // (its stripes reach 1.6 m either side of its middle)
        }
        l.stopBack = back;
        const w = Math.max(1, (l.edge?.lw ?? 3.2) - 0.15);
        // (a lane too short for it - the map's road cut 3 m short of the junction, where a lane joins - has its line,
        // and the traffic its stop, on the lane coming into it: on its own, both were inside the junction)
        l.stopUp = l.length - back < 0.5;
        if (!l.stopUp) { l.sample(l.length - back + 0.25, q); out.push({ x: q.x, z: q.z, yaw: Math.atan2(q.dx, q.dz), w }); continue; }
        for (const u of Lg.ins.get(l.from) || []) for (const con of u.next || []) {
          if (con.next?.[0] !== l) continue;
          // (not past its end, onto the turn into it: there the stop would be in the junction it turns at)
          const su = u.length - Math.max(0.5, back - l.length - con.length);
          if (su < 1) continue;
          u.sample(su + 0.25, q); out.push({ x: q.x, z: q.z, yaw: Math.atan2(q.dx, q.dz), w: Math.max(1, (u.edge?.lw ?? 3.2) - 0.15) });
        }
      }
    }
    return out;
  }
  breakCollider(c) { c.broken = true; }

  // -------------------------------------------------------------------------------------- streaming
  update(dt, camera, envState) {
    this.state.time += dt;
    { const U = this.M?.klWater?.userData?.u; if (U) { if (camera) waterPhases(U, camera.position.x, camera.position.z, this.state.time); const R = envState?.mirror; if (R) { U.uHorS.value.copy(R.sunward); U.uHorA.value.copy(R.away); U.uTop.value.copy(R.top); U.uSun.value.copy(R.dir); } } }
    { const F = this.M?.klSurf?.map; if (F) F.offset.set((this.state.time * 0.055) % 1, 0.35 * Math.sin(this.state.time * 0.05)); }   // (breakers coming in)
    if (!this.index || !camera) return;
    this.lights.update(camera, envState || { night: this.night || 0 }, dt);
    // (tiles stream round the player; the camera can be elsewhere for a moment: the origin, before the first shot)
    const p = camera.position, f = this.focus || p, tx = Math.floor(-f.x / TILE), tz = Math.floor(f.z / TILE);
    this._signals(dt, p);
    this.places.update(dt, camera, this.tiles.values(), envState?.night || 0);
    for (const t of this.tiles.values()) if (t.ready && t.lig?.all.length) t.lig.update(performance.now() / 1000, envState?.night ?? this.night ?? 0);
    if (tx !== this._ctx || tz !== this._ctz) {
      this._ctx = tx; this._ctz = tz;
      // queue what's missing, nearest first; drop what's far away
      const want = [];
      for (let dz = -RADIUS; dz <= RADIUS; dz++) for (let dx = -RADIUS; dx <= RADIUS; dx++) want.push([tx + dx, tz + dz, dx * dx + dz * dz]);
      want.sort((a, b) => a[2] - b[2]);
      for (const [a, b] of want) if (!this.tiles.get(this.key(a, b))?.ready) this.fetchTile(a, b);
      for (const [k, t] of this.tiles) if (Math.max(Math.abs(t.tx - tx), Math.abs(t.tz - tz)) > KEEP) this._unloadTile(k, t);
    }
    // build at most one loaded tile per frame (the nearest: by how far its edge is, not its place in the grid - a
    // neighbour 20 m off across a tile's edge waited behind one whose nearest edge was 300 m away, and the street
    // just over the edge had no traffic, its people standing in a road not there yet)
    let best = null, bd = Infinity;
    for (const t of this.tiles.values()) {
      if (t.ready || Math.max(Math.abs(t.tx - tx), Math.abs(t.tz - tz)) > RADIUS) continue;
      const ex = Math.max(0, Math.abs(-f.x - (t.E0 + TILE / 2)) - TILE / 2), ez = Math.max(0, Math.abs(f.z - (t.N0 + TILE / 2)) - TILE / 2);
      const d = this.prio?.has(this.key(t.tx, t.tz)) ? -1 : hyp(ex, ez);
      if (d < bd) { bd = d; best = t; }
    }
    // build in stages, a few milliseconds a frame (a whole tile at once stalled the game for a moment)
    if (this.job && !this.tiles.has(this.key(this.job.t.tx, this.job.t.tz))) this.job = null;
    if (!this.job && best) this.job = { t: best, it: this._buildSteps(best) };
    if (this.job) {
      // (one you'll be in soon in a hurry, one a kilometre off at leisure: it took as long out of every picture of a drive as all the traffic and the people together)
      const J = this.job.t, hx = Math.max(0, Math.abs(-f.x - (J.E0 + TILE / 2)) - TILE / 2), hz = Math.max(0, Math.abs(f.z - (J.N0 + TILE / 2)) - TILE / 2), near = hyp(hx, hz) < 260 || this.prio?.has(this.key(J.tx, J.tz));
      const t0 = performance.now(), most = this.hurry ? 30 : near ? 7 : 2.6;   /* (hurry: the screen is dark, on a trip: nobody sees a picture take longer) */
      while (performance.now() - t0 < most) {
        this.job.t._ys = performance.now();   // (the tile's own ~3 ms pauses count from here)
        const a = performance.now(), r = this.job.it.next(), d = performance.now() - a;
        if (this.stepLog) this.stepLog.push([this.job?.last || 'start', d]);
        if (r.done) { this.job = null; break; }
        this.job.last = r.value;
        if (r.value === 'world:wait') break;   // (waiting on the GPU: nothing more to do this frame)
      }
    }
    this.trees?.update(camera, this.tiles);
    this.teaBushes?.update(dt, camera, this);
    this.grassField?.update(dt, this.focus || p);
    this.nearProps?.update(p, this.tiles, this.detailOff);
    this.villas?.update(dt, p);
    this._treeColliders(this.focus || p);
    // the Kerala road follows the shared road's wet / dry look
    const R = this.M?.klRoad, B = this.M?.road;
    if (R) { const u = R.userData.u, w = this.wet || 0; u.uWet.value = w; u.uRainK.value = this.rainNow || 0; u.uTime.value = (u.uTime.value + dt) % 1000; for (const m of [this.M.klDirtRoad, this.M.klShoulder, this.M.klSkin]) if (m?.userData.u?.uWet) m.userData.u.uWet.value = w; }
    if (R && B && this.M.look) { R.roughness = B.roughness; R.color.copy(B.color); R.envMapIntensity = B.envMapIntensity; if (R.roughnessMap !== B.roughnessMap) { R.roughnessMap = B.roughnessMap; R.needsUpdate = true; } }
    // streetlights come on at dusk
    if (this.M?.klLamp) { const nt = this.night || 0, on = Math.max(0, Math.min(1, (nt - 0.3) / 0.4)); this.M.klLamp.emissiveIntensity = on * 3.2; this.M.klLampPool.opacity = on * 0.5; this.M.klLampPool.visible = on > 0.01; }
    if (this.M?.klKerb) this.M.klKerb.roughness = 0.92 - 0.55 * (this.wet || 0);
    // road markings only on the tiles near the camera (sub-pixel further out)
    if (!this._mkT || (this._mkT += dt) > 0.5) {
      this._mkT = 1e-6;
      const tL = performance.now();
      for (const t of this.tiles.values()) {
        if (!t.group) continue;
        const ex = Math.max(0, Math.abs(-p.x - (t.E0 + TILE / 2)) - TILE / 2), ez = Math.max(0, Math.abs(p.z - (t.N0 + TILE / 2)) - TILE / 2);
        const near = hyp(ex, ez) < 600;
        // the ground: full detail (graded roads) round the camera, coarser further out
        const T = t.terrain?.userData;
        if (T?.lods) { const dd = hyp(ex, ez), l = Math.min(T.lods.length - 1, dd < 900 ? 0 : dd < 2600 ? 1 : 2); if (l !== T.lod) { T.lod = l; t.terrain.geometry.setDrawRange(T.lods[l][0], T.lods[l][1]); } }
        // roadside kiosks and shelters are small: only on the tiles round the camera
        for (const m of t.teaMeshes || []) m.visible = hyp(ex, ez) < 350;
        if (t.stopMesh) t.stopMesh.visible = hyp(ex, ez) < 450;
        for (const c of t.group.children) {
          if (this.detailOff && DETAIL.test(c.name)) c.visible = false;
          else if (c.name === 'lines' || c.name === 'linesY') c.visible = near;
          else if (c.userData.ledge) {
            // window sunshades: every chunk within reach of the camera, by its nearest edge (by its middle, the 500 m
            // chunks they were in were drawn only round their centres: next to a chunk's edge, the buildings on both
            // sides had none, and they came and went as you drove). The mesh is made as it comes into reach (a few
            // milliseconds of them a pass, the rest the next frame) and let go well past it
            const U = c.userData, d2 = hyp(Math.max(0, Math.abs(-(t.E0 + U.cc[0]) - p.x) - 125), Math.max(0, Math.abs(t.N0 + U.cc[1] - p.z) - 125));
            if (d2 < LEDGE_NEAR) {
              if (!U.built) { if (performance.now() - tL < 3) { c.geometry.dispose(); c.geometry = ledgeGeometry(U.ledge); U.built = true; } else this._mkT = 0.5; }
              c.visible = !!U.built;
            } else {
              c.visible = false;
              if (U.built && d2 > LEDGE_NEAR + 150) { c.geometry.dispose(); c.geometry = new THREE.BufferGeometry(); U.built = false; }
            }
          }
          else if (c.userData.near) {
            const ex2 = Math.max(0, Math.abs(-(t.E0 + c.userData.cc[0]) - p.x) - 250), ez2 = Math.max(0, Math.abs(t.N0 + c.userData.cc[1] - p.z) - 250);
            c.visible = near && hyp(ex2, ez2) < c.userData.near;
            // only the parked scooters within 60 m are drawn: packed at the front of the instance list
            if (c.visible && c.userData.spots) {
              const L = c.userData.spots, gx = -t.E0 - p.x, gz = t.N0 - p.z; let k = 0;
              for (const [m4, , tint] of L) {
                const lx = m4.elements[12], lz = m4.elements[14];
                if (k >= 28 || (lx + gx) ** 2 + (lz + gz) ** 2 > 3600) continue;
                c.setMatrixAt(k, _sm.copy(m4).premultiply(_lift)); if (c.userData.paint) c.setColorAt(k, _sc.set(SCOOTER_PAL[Math.floor((tint || 0) * SCOOTER_PAL.length)])); k++;
              }
              c.count = k; c.instanceMatrix.needsUpdate = true; if (c.instanceColor) c.instanceColor.needsUpdate = true;
              if (!k) c.visible = false;
            }
          }
          else if (c.userData.cc) {
            // (by its square's nearest edge, not its middle: a garden wall by the square's corner was gone at 50 m)
            const U = c.userData, h = U.cc[0] % 250 ? 125 : 250;
            c.visible = near && hyp(Math.max(0, Math.abs(-(t.E0 + U.cc[0]) - p.x) - h), Math.max(0, Math.abs(t.N0 + U.cc[1] - p.z) - h)) < (U.far || 380);
          }
        }
      }
    }
    this.chunks.nearPos.copy(p);
  }
}

// wall details, vertex-coloured, local +z out of the wall, origin on the wall face (instanced per tile chunk)
function detailGeometries() {
  const kit = () => { const parts = []; return { parts, add(g, hex) { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g); }, done() { const g = mergeGeometries(parts); g.computeVertexNormals(); return g; } }; };
  // split AC outdoor unit on two brackets: white casing, the dark fan grille, a pipe running into the wall
  let k = kit();
  k.add(new THREE.BoxGeometry(0.8, 0.55, 0.28).translate(0, 0, 0.16), 0xe4e2dc);
  k.add(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 12).rotateX(Math.PI / 2).translate(-0.12, 0, 0.305), 0x2a2a2a);
  for (const x of [-0.3, 0.3]) k.add(new THREE.BoxGeometry(0.04, 0.04, 0.34).translate(x, -0.3, 0.15), 0x5a5a58);
  k.add(new THREE.BoxGeometry(0.05, 0.05, 0.12).translate(0.36, 0.1, 0.0), 0xd8d4c8);
  const acGeo = k.done();
  // PVC downpipe, 1 m tall (scaled to the wall), with a shoe at the foot
  k = kit();
  k.add(new THREE.CylinderGeometry(0.05, 0.05, 1, 6).translate(0, 0.5, 0.06), 0x707470);
  k.add(new THREE.BoxGeometry(0.12, 0.08, 0.2).translate(0, 0.04, 0.12), 0x606460);
  const pipeGeo = k.done();
  // balcony: a slab 1 m wide (scaled along the wall) jutting out 1.1 m, with a parapet and a steel rail
  k = kit();
  k.add(new THREE.BoxGeometry(1, 0.14, 1.1).translate(0, 0, 0.55), 0xc8c2b4);
  k.add(new THREE.BoxGeometry(1, 0.5, 0.1).translate(0, 0.32, 1.06), 0xd2ccbe);
  for (const x of [-0.5, 0.5]) k.add(new THREE.BoxGeometry(0.08, 0.5, 1.0).translate(x, 0.32, 0.55), 0xd2ccbe);
  k.add(new THREE.BoxGeometry(1, 0.04, 0.05).translate(0, 0.95, 1.06), 0x3a3a3a);
  for (let i = 0; i < 5; i++) k.add(new THREE.BoxGeometry(0.025, 0.4, 0.025).translate(-0.4 + i * 0.2, 0.76, 1.06), 0x3a3a3a);
  const balconyGeo = k.done();
  // shop awning: a sloping sheet 1 m wide (scaled to the bay), 1.3 m deep, on two thin poles at the front
  // (white so the instance colour paints it)
  k = kit();
  k.add(new THREE.BoxGeometry(1, 0.03, 1.35).rotateX(0.22).translate(0, 0, 0.66), 0xffffff);
  k.add(new THREE.BoxGeometry(1, 0.22, 0.02).translate(0, -0.25, 1.32), 0xdddddd);
  const awningGeo = k.done();
  // what's out before the shops: crates of vegetables, a pair of plastic chairs (WareProps.js)
  const crateGeo = cratesGeometry(), chairGeo = chairsGeometry();
  // a parked scooter on its stand, length along local z (painted panels are white, tinted per instance)
  k = kit();
  for (const z of [-0.62, 0.6]) k.add(new THREE.CylinderGeometry(0.25, 0.25, 0.1, 10).rotateZ(Math.PI / 2).translate(0, 0.1, z), 0x111111);
  k.add(new THREE.BoxGeometry(0.34, 0.32, 0.8).translate(0, 0.38, -0.25), 0xffffff);      // rear body
  k.add(new THREE.BoxGeometry(0.3, 0.1, 0.62).translate(0, 0.6, -0.28), 0x1a1a1a);       // seat
  k.add(new THREE.BoxGeometry(0.3, 0.1, 0.5).translate(0, 0.18, 0.18), 0x9a9a9a);        // floorboard
  k.add(new THREE.BoxGeometry(0.32, 0.62, 0.14).rotateX(-0.3).translate(0, 0.5, 0.5), 0xffffff); // front apron
  k.add(new THREE.BoxGeometry(0.62, 0.04, 0.04).translate(0, 0.92, 0.46), 0x2a2a2a);     // handlebar
  k.add(new THREE.BoxGeometry(0.18, 0.12, 0.08).translate(0, 0.86, 0.56), 0xe8e8e0);     // headlamp cowl
  const scooterGeo = k.done();
  return { porchGeo: porchGeometries(kit), acGeo, pipeGeo, balconyGeo, awningGeo, crateGeo, chairGeo, scooterGeo };
}

const SCOOTER_PAL = [0xe8e8e8, 0x1a1a1a, 0x8a1a1a, 0x2a3a6a, 0x9a9a9a, 0x5a6a5a, 0xc8a020];
const _sls = new THREE.Vector3();
const _sm = new THREE.Matrix4(), _lift = new THREE.Matrix4().makeTranslation(0, -0.15, 0), _sc = new THREE.Color();

// the optional environment detail layers (F9 turns them off for an A/B performance check)
const DETAIL = /^(detail_|kerbs$|compound$|ao$|lamp|transformers$|poles$|wires$|ledges$)/;
const LEDGE_NEAR = 160;   // (m from a chunk's nearest edge: window sunshades are a few pixels deep beyond)

// a cast-iron manhole cover: a flat disc with a raised rim and a cross pattern (lies on the road)
function manholeGeometry() {
  const parts = [new THREE.CylinderGeometry(0.33, 0.35, 0.025, 14).translate(0, 0.012, 0)];
  for (const a of [0, Math.PI / 2]) parts.push(new THREE.BoxGeometry(0.5, 0.012, 0.05).rotateY(a).translate(0, 0.03, 0));
  for (const g of parts) g.deleteAttribute('uv');
  return mergeGeometries(parts.map((g) => g.toNonIndexed()));
}

// a coconut palm: a tall, slightly curved trunk and a crown of drooping fronds (~90 triangles)
function palmGeometry() {
  const parts = [];
  const paint = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (g.attributes.uv) g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
  // trunk: three tapered segments bending a little
  let x = 0, y = 0;
  for (let i = 0; i < 3; i++) {
    const h = 3.6, r0 = 0.24 - i * 0.04, r1 = r0 - 0.04;
    const g = new THREE.CylinderGeometry(r1, r0, h, 6).translate(0, h / 2, 0).rotateZ(-0.05 * (i + 1)).translate(x, y, 0);
    parts.push(paint(g, i ? 0x8a7458 : 0x7a6448));
    x += Math.sin(0.05 * (i + 1)) * h; y += Math.cos(0.05 * (i + 1)) * h;
  }
  const top = new THREE.Vector3(x, y, 0);
  // fronds: two-segment drooping leaves
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + (k % 2) * 0.2, len = 3.6 + (k % 3) * 0.5;
    const g = new THREE.BufferGeometry();
    const w = 0.55, p = [];
    const pts = [[0, 0], [len * 0.5, 0.45], [len, -0.9]];
    for (let s = 0; s < 2; s++) {
      const [d0, y0] = pts[s], [d1, y1] = pts[s + 1], w0 = s ? w : w * 0.6, w1 = s ? 0.05 : w;
      p.push(d0, y0, -w0, d1, y1, -w1, d1, y1, w1, d0, y0, -w0, d1, y1, w1, d0, y0, w0);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.rotateY(a).translate(top.x, top.y, top.z);
    g.computeVertexNormals();
    parts.push(paint(g, k % 2 ? 0x4f7a2a : 0x5d8a30));
  }
  // coconuts
  parts.push(paint(new THREE.IcosahedronGeometry(0.42, 0).translate(top.x, top.y - 0.35, top.z), 0x6a5a2a));
  return mergeGeometries(parts.map((g) => { g.computeVertexNormals(); return g; }));
}

// Mangalore tiles: courses of curved terracotta tiles, each a little different, darkened by monsoon and moss
function mangaloreTiles() {
  const W = 256, cv = document.createElement('canvas'); cv.width = cv.height = W;
  const g = cv.getContext('2d');
  let s = 777;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.fillStyle = '#5a2a1c'; g.fillRect(0, 0, W, W);
  const rows = 8, cols = 8, rh = W / rows, cw = W / cols;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = c * cw, y = r * rh;
    const age = rnd(), base = [152 + rnd() * 30 - age * 50, 70 + rnd() * 18 - age * 25, 44 + rnd() * 12 - age * 12];
    // the tile's curve: light down the middle, dark at the sides
    const gr = g.createLinearGradient(x, 0, x + cw, 0);
    gr.addColorStop(0, `rgb(${base[0] * 0.55},${base[1] * 0.55},${base[2] * 0.55})`);
    gr.addColorStop(0.45, `rgb(${base[0] * 1.08},${base[1] * 1.08},${base[2] * 1.08})`);
    gr.addColorStop(1, `rgb(${base[0] * 0.6},${base[1] * 0.6},${base[2] * 0.6})`);
    g.fillStyle = gr; g.fillRect(x + 1, y + 1, cw - 2, rh - 3);
    // the overlapping lower lip casts a shadow on the course below
    g.fillStyle = 'rgba(30,12,8,0.55)'; g.fillRect(x, y + rh - 4, cw, 4);
    if (age > 0.75) { g.fillStyle = `rgba(30,36,24,${0.25 + rnd() * 0.3})`; g.fillRect(x + 1, y + rh * 0.4, cw - 2, rh * 0.6 - 3); }
  }
  // black monsoon streaks down the slope
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(20,18,14,${0.08 + rnd() * 0.12})`; g.fillRect(rnd() * W, 0, 3 + rnd() * 10, W); }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// a KSEB concrete pole: tapered square shaft, a crossarm with insulators, a small transformer-less top (~40 tris)
// a streetlight arm bolted to a KSEB pole (pole frame: local -x points over the road) and its lamp head (the pool of
// light it throws is laid on the road: KeralaTile._lampPools); plus a pole-mounted transformer on a two-pole platform (second pole +z)
function lampGeometries() {
  const nx = (g) => { g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
  const arm = mergeGeometries([
    new THREE.CylinderGeometry(0.04, 0.04, 2.2, 5).rotateZ(Math.PI / 2 - 0.18).translate(-1.05, 7.05, 0),
    new THREE.CylinderGeometry(0.03, 0.03, 0.9, 4).rotateZ(-0.7).translate(-0.3, 6.75, 0),
  ].map(nx)); arm.computeVertexNormals();
  const head = nx(new THREE.BoxGeometry(0.62, 0.12, 0.26).translate(-2.15, 7.2, 0)); head.computeVertexNormals();
  const parts = [];
  const add = (g, hex) => { g = nx(g); const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g); };
  add(new THREE.CylinderGeometry(0.09, 0.16, 9, 4, 1, true).rotateY(Math.PI / 4).translate(0, 4.5, 2.2), 0x9a968c);
  for (const z of [0, 2.2]) add(new THREE.BoxGeometry(0.9, 0.1, 0.1).translate(0, 4.0, z), 0x6a6a64);
  add(new THREE.BoxGeometry(1.2, 0.08, 2.6).translate(0, 4.05, 1.1), 0x5a5a56);              // platform
  add(new THREE.BoxGeometry(0.9, 1.1, 0.8).translate(0, 4.65, 1.1), 0x6a7468);               // tank
  for (const x of [-0.5, 0.5]) add(new THREE.BoxGeometry(0.1, 0.9, 0.7).translate(x, 4.6, 1.1), 0x5a6458); // cooling fins
  for (const z of [0.85, 1.1, 1.35]) add(new THREE.CylinderGeometry(0.05, 0.07, 0.4, 5).translate(0, 5.4, z), 0x8a5a3a); // bushings
  add(new THREE.BoxGeometry(0.5, 0.6, 0.25).translate(0, 1.6, 1.1), 0x8a8a84);                // fuse box low down
  const trafo = mergeGeometries(parts); trafo.computeVertexNormals();
  return { lampGeo: arm, lampHeadGeo: head, trafoGeo: trafo };
}

function poleGeometry() {
  // ~16 triangles: a tapered square shaft and a crossarm (insulators are too small to matter)
  const shaft = new THREE.CylinderGeometry(0.09, 0.16, 9, 4, 1, true).rotateY(Math.PI / 4).translate(0, 4.5, 0);
  const arm = new THREE.BoxGeometry(1.7, 0.1, 0.1).translate(0, 7.95, 0);
  const parts = [shaft, arm].map((g) => { g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; });
  const g = mergeGeometries(parts); g.computeVertexNormals();
  return g;
}

// a roadside bus shelter: concrete posts, a sloping sheet roof, a back wall and a bench (local +z faces the road)
// the names over a tile's bus shelters, in Malayalam and English as KSRTC and the panchayats paint them: one picture, one draw
const BOARD = [['#f3c81c', '#1a1a1a'], ['#0d4f9e', '#ffffff'], ['#f4f2ea', '#b01018'], ['#0e6b3a', '#ffffff']];
function stopBoards(L, ground, at) {
  const n = L.length, W = 1024, h = 64, rows = Math.max(1, Math.ceil(n / 2)), H = Math.max(64, THREE.MathUtils.ceilPowerOfTwo(rows * h)), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), pos = [], nor = [], uv = [], idx = []; g.textBaseline = 'middle'; g.textAlign = 'center';
  L.forEach((b, i) => {
    const x = (i & 1) * 512, y = (i >> 1) * h, [bg, fg] = BOARD[((b.id ?? i) * 7 + 3) % BOARD.length], ml = b.ml || '', en = (b.name || 'BUS STOP').toUpperCase(); g.fillStyle = bg; g.fillRect(x, y, 512, h); g.strokeStyle = fg; g.lineWidth = 3; g.strokeRect(x + 4, y + 4, 504, h - 8); g.fillStyle = fg;
    if (ml) { g.font = 'bold 27px "Anek Malayalam", "Noto Sans Malayalam", "Nirmala UI", Kartika, sans-serif'; g.fillText(ml, x + 256, y + 21, 480); g.font = 'bold 22px Arial, sans-serif'; g.fillText(en, x + 256, y + 47, 480); } else if (b.name) { g.font = 'bold 34px Arial, sans-serif'; g.fillText(en, x + 256, y + h / 2 + 2, 480); } else { g.font = 'bold 27px "Anek Malayalam", "Noto Sans Malayalam", "Nirmala UI", Kartika, sans-serif'; g.fillText('ബസ് സ്റ്റോപ്പ്', x + 256, y + 21, 480); g.font = 'bold 22px Arial, sans-serif'; g.fillText('BUS STOP', x + 256, y + 47, 480); }
    const s = Math.sin(b.yaw), c = Math.cos(b.yaw), Y = ground(b), o = pos.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const lx = u * (b.post ? 0.6 : 1.62), lz = b.post ? 0.05 : 0.562; pos.push(b.x - at.x + c * lx + s * lz, Y + (b.post ? 2.3 : 2.24) + v * (b.post ? 0.17 : 0.2), b.z - at.z - s * lx + c * lz); nor.push(s, 0, c); uv.push((x + (u + 1) * 256) / W, 1 - (y + (1 - v) * h / 2) / H); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(idx); const T = new THREE.CanvasTexture(cv); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 8; return new THREE.Mesh(G, new THREE.MeshStandardMaterial({ map: T, roughness: 0.6 }));
}
function busPostGeometry() {
  const parts = [], add = (g, hex) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g); };
  for (const x of [-0.5, 0.5]) add(new THREE.CylinderGeometry(0.03, 0.03, 2.5, 8).translate(x, 1.25, 0), 0xb8b4a8); add(new THREE.BoxGeometry(1.26, 0.4, 0.04).translate(0, 2.3, 0.02), 0xe8e4d8); add(new THREE.CylinderGeometry(0.1, 0.12, 0.14, 8).translate(-0.5, 0.05, 0), 0x9a968c); add(new THREE.CylinderGeometry(0.1, 0.12, 0.14, 8).translate(0.5, 0.05, 0), 0x9a968c);
  const g = mergeGeometries(parts); g.computeVertexNormals(); return g;
}
function busStopGeometry() {
  const parts = [];
  const add = (g, hex) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g); };
  for (const x of [-1.6, 1.6]) for (const z of [-0.45, 0.45]) add(new THREE.BoxGeometry(0.12, 2.5, 0.12).translate(x, 1.25, z), 0xc8c0b0);
  add(new THREE.BoxGeometry(3.6, 0.08, 1.5).rotateX(-0.12).translate(0, 2.55, 0.05), 0x2a6a8a);       // roof sheet
  add(new THREE.BoxGeometry(3.3, 1.6, 0.08).translate(0, 1.2, -0.5), 0xd8d0c0);                       // back wall
  add(new THREE.BoxGeometry(2.6, 0.08, 0.38).translate(0, 0.46, -0.28), 0x8a6a4a);                     // bench
  add(new THREE.BoxGeometry(2.6, 0.42, 0.08).translate(0, 0.23, -0.1), 0xa09888);
  add(new THREE.BoxGeometry(3.3, 0.42, 0.05).translate(0, 2.24, 0.53), 0xe8e4d8);                      // sign board, its name on it (stopBoards)
  const g = mergeGeometries(parts); g.computeVertexNormals();
  return g;
}

// a tea stall (chaya kada): a painted kiosk open at the front, a tin roof jutting out over the counter, glass jars
// of snacks on the counter, a bench outside. Local +z faces the road. Returns [kiosk, signboard].
function teaStallGeometry() {
  const parts = [];
  const add = (g, hex) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g); };
  const wall = 0x3a8a8a;
  add(new THREE.BoxGeometry(2.6, 2.3, 0.1).translate(0, 1.15, -1.0), wall);                 // back
  for (const x of [-1.25, 1.25]) add(new THREE.BoxGeometry(0.1, 2.3, 2.0).translate(x, 1.15, 0), wall); // sides
  add(new THREE.BoxGeometry(2.6, 1.0, 0.12).translate(0, 0.5, 0.95), 0x2a6a6a);              // counter front
  add(new THREE.BoxGeometry(2.7, 0.06, 0.5).translate(0, 1.03, 0.95), 0x8a6a4a);             // counter top
  add(new THREE.BoxGeometry(3.2, 0.05, 3.0).rotateX(0.12).translate(0, 2.42, 0.3), 0x8a8e94); // tin roof
  add(new THREE.BoxGeometry(1.2, 0.5, 0.6).translate(0, 1.6, -0.7), 0xb8b0a0);               // shelf with the urn
  add(new THREE.BoxGeometry(2.0, 0.07, 0.38).translate(0, 0.45, 2.1), 0x6a4a30);             // bench outside
  for (const x of [-0.85, 0.85]) add(new THREE.BoxGeometry(0.08, 0.45, 0.32).translate(x, 0.22, 2.1), 0x5a3a24);
  for (const g of parts) g.computeVertexNormals(); const g = mergeGeometries(parts);
  const sign = new THREE.PlaneGeometry(2.4, 0.5).translate(0, 2.75, 1.78);
  return [g, sign];
}

// the stall's board: ചായക്കട (tea shop) over 'TEA STALL', hand-painted
function teaSignTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 112;
  const g = c.getContext('2d');
  g.fillStyle = '#f2d23a'; g.fillRect(0, 0, 512, 112);
  g.strokeStyle = '#b01818'; g.lineWidth = 6; g.strokeRect(4, 4, 504, 104);
  g.fillStyle = '#b01818'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 50px "Nirmala UI","Noto Sans Malayalam",Kartika,sans-serif'; g.fillText('ചായക്കട', 256, 44);
  g.font = 'bold 26px Arial,sans-serif'; g.fillStyle = '#1a1a1a'; g.fillText('TEA STALL', 256, 90);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Kerala's street lighting at night: the lamp heads near the camera glow (additive halos), and a few real
// spotlights (by quality) move to the lamps nearest the camera so the road under them is actually lit
class KeralaLights {
  constructor(scene, world) {
    this.scene = scene; this.world = world; this.dyn = []; this.heads = []; this._t = 0;
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    // (glare: a bright point, dying away fast and then slowly to nothing. In a straight line it had an edge, and each
    // lamp hung there like a paper lantern)
    for (const [r, a] of [[0, 1], [0.04, 0.85], [0.09, 0.42], [0.15, 0.2], [0.25, 0.085], [0.4, 0.03], [0.6, 0.009], [0.8, 0.002], [1, 0]]) g.addColorStop(r, `rgba(255,${Math.round(240 - 60 * Math.min(1, r * 3))},${Math.round(210 - 110 * Math.min(1, r * 3))},${a})`);
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    this.haloMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: true, color: 0xffd9a8 });
    this.halos = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), this.haloMat, 700);
    this.halos.frustumCulled = false; this.halos.count = 0; this.halos.renderOrder = 4;
    scene.add(this.halos);
  }
  rebuild() {}
  addReflection() {}
  flushReflections() {}
  setDynamicCount(n) {
    for (const d of this.dyn) { if (d.lamp) this._poolTo(d.lamp, 1); this.scene.remove(d.light, d.light.target); d.light.dispose(); }
    this.dyn = [];
    for (let i = 0; i < n; i++) {
      // sodium-warm, a wide cone straight down: a pool on the road under each lamp, dark gaps between
      const light = new THREE.SpotLight(0xffc98a, 0, 36, 1.1, 0.6, 1.2);   // (a gentle falloff: a wall by the pole isn't blown out)
      light.castShadow = false;
      this.scene.add(light, light.target);
      this.dyn.push({ light, lamp: null, k: 0 });
    }
  }
  // a lamp's pool of light turned down to k: where a real light does the lighting, the layer on top only paled the road
  // under it, till asphalt looked like sand
  _poolTo(h, k) {
    if (!h.pool || Math.abs((h.k ?? 1) - k) < (k === 1 || k === 1 - POOL_LIT ? 1e-6 : 0.04)) return;
    const [mesh, first, n] = h.pool, C = mesh.geometry.attributes.color; h.k = k;
    C.array.fill(k, first * 3, (first + n) * 3); C.needsUpdate = true;
  }
  update(camera, env, dt) {
    const night = env.night || 0, on = night > 0.32, p = camera.position;
    // lamp heads near the camera (gathered a few times a second)
    if ((this._t -= dt) <= 0) {
      this._t = 0.4; this.heads.length = 0;
      if (on) for (const t of this.world.tiles.values()) {
        if (!t.ready || !t.lampHeads) continue;
        // (a lamp's entry is made once and kept: made anew at every gathering, the real lights below didn't know their
        // own lamps again, and each went out and came back on, all night long)
        if (!t.lampList) { const L = t.lampHeads; t.lampList = []; for (let i = 0; i < L.length; i += 3) { const h = [L[i], L[i + 1], L[i + 2]]; h.pool = t.lampPoolOf?.[i / 3]; t.lampList.push(h); } }
        for (const h of t.lampList) { const dx = h[0] - p.x, dz = h[2] - p.z; if (dx * dx + dz * dz < 300 * 300) this.heads.push(h); }
      }
    }
    // halos, facing the camera
    const H = this.halos, q = camera.quaternion, m = _hm, s = _hs;   // (in the eye, not on the lamp: it grows a little with distance)
    let n = 0;
    if (on) for (const h of this.heads) { if (n >= H.instanceMatrix.count) break; s.setScalar(3 + hyp(h[0] - p.x, h[2] - p.z) * 0.03); H.setMatrixAt(n++, m.compose(_hp.set(h[0], h[1], h[2]), q, s)); }
    H.count = n; H.instanceMatrix.needsUpdate = true;
    this.haloMat.opacity = Math.min(1, Math.max(0, night - 0.3) * 2.2);
    const F = this.world.M?.klFestive;
    if (F) { F.opacity = this.haloMat.opacity; F.visible = F.opacity > 0.01; }
    // real lights on the lamps nearest the camera (a little ahead of it preferred)
    if (!this.dyn.length) return;
    const fwd = _hp.set(0, 0, -1).applyQuaternion(q), fx = fwd.x, fz = fwd.z;
    const cand = on ? this.heads.map((h) => { const dx = h[0] - p.x, dz = h[2] - p.z, d = hyp(dx, dz); return { h, s: d - 15 * ((dx * fx + dz * fz) / (d || 1)) }; }).filter((c) => c.s < 110).sort((a, b) => a.s - b.s) : [];
    const want = new Set(cand.slice(0, this.dyn.length).map((c) => c.h)), free = [];
    for (const d of this.dyn) { if (d.lamp && want.has(d.lamp)) want.delete(d.lamp); else free.push(d); }
    const rest = [...want];
    for (const d of this.dyn) {
      if (free.includes(d)) {
        d.k = Math.max(0, d.k - dt * 3);
        if (d.k === 0) { if (d.lamp) this._poolTo(d.lamp, 1); d.lamp = rest.shift() || null; if (d.lamp) { d.light.position.set(d.lamp[0], d.lamp[1] - 0.15, d.lamp[2]); d.light.target.position.set(d.lamp[0], d.lamp[1] - 8, d.lamp[2]); } }
      } else d.k = Math.min(1, d.k + dt * 2.5);
      // (always in the scene: changing the light count would recompile every shader)
      d.light.intensity = d.lamp && on ? d.k * 48 * Math.min(1, (night - 0.3) * 2) : 0;
      if (d.lamp) this._poolTo(d.lamp, on ? 1 - d.k * POOL_LIT : 1);
    }
  }
}
const POOL_LIT = 0.7;   // how much of a lamp's pool goes where a real light is on it
const _hm = new THREE.Matrix4(), _hp = new THREE.Vector3(), _hs = new THREE.Vector3();
