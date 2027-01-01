// What a car is made of. The real car models come from many authors through one importer, and their materials with
// them: the body colour is called 'paint' on some and 'EXT_Carpaint.004', 'primary' or 'Metallic_3' on others (where
// 'paint' is a panel inside), one name is shared by six different parts of a head lamp, windscreens are named
// 'headlight', two cars have a sheet of smoked glass over all their paintwork. Here every model is put right once,
// as it loads, before either renderer (VehicleRenderer, TrafficRenderer) sees it: each material given the name of
// what it is, and the look of what it is - lacquer over metallic paint, glass, rubber, plastic, chrome, cast alloy.
// (tools/dev/carmats.mjs lists what each model's materials are and how much of the car each one is.)
//
// carEnv: the surroundings the cars reflect (ReflectionProbe): one texture for every car material alive.
import * as THREE from 'three';

// model -> material name (or name#colour, where several share a name) -> what it is. 'drop': not drawn.
const FIX = {
  subaru_wrx_sti_gc8: { glass_10: 'drop', RimRef1Mtl: 'drop', Tire1Mtl: 'rubber', Rim1Mtl: 'rim', BasePlateNumberLight1Mtl: 'trim' },
  mazda_rx7_fd: { 'Material.003': 'glassdark', 'Material.006': 'trim', 'Material.014': 'rim', 'Material.011': 'rubber' },
  porsche_930_turbo: { glass_2: 'drop', '930_tire': 'rubber', '930_rim': 'rim', '930_plastics': 'keep' },
  nissan_skyline_r34: { 'Material.002': 'trim', 'Material.010': 'rubber', 'Material.012': 'rim' },
  honda_nsx_na1: { 'Material.003': 'paint', paint: 'interior', 'Material.023': 'rim', 'Material.011': 'rubber', 'Material.006': 'trim' },
  bmw_m4_f82: { 'chassis.009': 'paint', paint: 'interior', 'chassis.011': 'gloss', 'wheel.009': 'rubber', 'wheel.008': 'rim' },
  nissan_gtr_r35: { r35_wheel_05a: 'rim', r35_misc: 'trim', Meo_turbo_Gray: 'gloss' },
  chevrolet_corvette_c8: { Black: 'trim', material: 'rim', Tire_Sidewall: 'rubber', Tire_Treads: 'rubber' },
  porsche_911_gt3: { 'EXT_Carpaint.004': 'paint', paint: 'interior', 'EXT_grid.001': 'trim', 'EXT_Rim.004': 'rim', 'EXT_Tyre.004': 'rubber', 'headlight#4f4f4f': 'lens' },
  audi_r8_v10: { Metallic_3: 'paint', paint: 'interior', Metallic: 'gloss', Metallic_2: 'rim', black_gloss: 'gloss' },
  ferrari_f40: { material: 'paint', paint: 'trim', F40_Rrims: 'rim', 'Scene_-_Root.002': 'rubber', F40_Chrome: 'trim' },
  mclaren_senna: { sennapaintmain: 'paint', paint: 'trim', 'headlight#5d5d5d': 'gloss', 'headlight#9b9b9b': 'glass', a_carbon: 'carbon', 'Scene_-_Root.002': 'rubber' },
  lamborghini_centenario: { Carbon_R: 'paint', paint: 'trim', Carbon_M: 'carbon', CRBN_JANTE: 'rim', material: 'rim', Material: 'keep' },
  lamborghini_huracan_tt: { blue: 'paint', 'blue.001': 'paint', paint: 'interior', forged: 'carbon', mat_black_interior: 'trim', tire_mat5: 'rubber', wheel_lip: 'rim' },
  // Kerala's traffic, and Port Halvern's
  kl_scorpio: { primary: 'paint', paint: 'interior', glass: 'taillight', 'taillight#bbbbbb': 'glass', 'taillight#ff0000': 'taillight', 'taillight#000000': 'plastic', taillight: 'trim', 'headlight#73838b': 'rim', 'wheel_rf.0': 'rubber' },
  kl_dzire: { primary: 'paint', paint: 'interior', 'wheel_rf.2': 'plastic', 'wheel_rf.1': 'trim', 'wheel_rf.0': 'rim', 'wheel_rf.3': 'rubber', glass_2: 'taillens' },
  kl_brezza: { primary: 'paint', 'int_dark.0': 'plastic', 'taillight#e7e7e7': 'glass', secondary: 'gloss', 'rim.5': 'rim', 'rim.6': 'rubber' },
  kl_ertiga: { primary: 'paint', 'wheel_rf.2': 'plastic', 'wheel_rf.1': 'trim', 'wheel_rf.4': 'rim', 'wheel_rf.6': 'rubber', 'wheel_rf.0': 'chrome' },
  kl_m800: { 'primary.001': 'paint', 'chass_partss.001': 'plastic', 'rim_rf.003': 'keep', 'petrol_cap_lock.001': 'keep' },
  kl_minitruck: { 'baixo_do_banco.002': 'vinyl', material_0: 'vinyl', 'carroceria.004': 'paint', paint: 'bed', 'pneu.013': 'rubber', 'roda.001': 'rim' },
  kl_auto: { paint: 'paint', material: 'canvas', Llanta: 'rubber', Metal_Rin: 'rim' },
  traffic_sedan: { Index_0_2: 'glassdark', Index_0_1: 'keep' },
  traffic_hatch: { primary: 'paint', 'chassis.1': 'plastic', 'wheel.4': 'rubber', 'wheel.3': 'rim' },
  traffic_suv: { 'Material.002': 'chrome', 'Material.006': 'rim', 'Material.007': 'rubber', 'Material.003': 'trim' },
  traffic_van: { Carrosserie: 'paint', paint: 'interior', material: 'keep', Autre: 'keep' },
  traffic_truck: { Croco_Black_Ski: 'paint', paint: 'bed', '8-shield': 'trim', '8-tire': 'rubber', '8-tire_bacl': 'rubber', '8-alu': 'rim' },
  traffic_bus: { standard: 'paint', rezina: 'rubber', paint: 'interior' },
  // ('skin': the whole vehicle in one picture - paint, windows and tyres alike: its colour can be tinted, but it has no
  // lacquer over it, and keeps the gloss map its author drew)
  kl_bolero: { paint: 'skin' }, kl_commuter: { paint: 'skin' }, kl_streetbike: { paint: 'skin' }, suzuki_hayabusa: { paint: 'skin' }, yamaha_r1: { paint: 'skin' },
};

// factory paint, as [metalness, roughness of the colour coat, flake]: a solid colour under lacquer, a metallic, a pearl.
// `col`: the colour itself, where the model's is far from the real one
const SOLID = [0.0, 0.5, 0], METAL = [0.72, 0.42, 0.55], PEARL = [0.35, 0.45, 0.3];
const FACTORY = {
  bmw_m3_e30: { f: SOLID, col: 0xa80f10 }, subaru_wrx_sti_gc8: { f: METAL, col: 0xa9adb2 }, mazda_rx7_fd: { f: SOLID, col: 0xe8a800 }, porsche_930_turbo: { f: METAL, col: 0x2c2d30 },
  nissan_skyline_r34: { f: METAL, col: 0x0c3f9c }, toyota_supra_mk4: { f: SOLID, col: 0xa80c10 }, honda_nsx_na1: { f: PEARL, col: 0xe6e6e2 }, nissan_gtr_r35: { f: METAL, col: 0x9a7a1a },
  chevrolet_corvette_c8: { f: SOLID, col: 0xb01410 }, porsche_911_gt3: { f: SOLID, col: 0xcf3a04 }, audi_r8_v10: { f: SOLID, col: 0xb81016 }, ferrari_f40: { f: SOLID, col: 0x9c0b0c },
  mclaren_senna: { f: METAL, col: 0x1a2fb8 }, bmw_m4_f82: { f: PEARL }, lamborghini_centenario: { f: [0.25, 0.4, 0] }, lamborghini_huracan_tt: { f: PEARL, col: 0xc4c6c8 },
};
const TRAFFIC_PAINT = [0.3, 0.42, 0.35];

// what a material most likely is, by its name and its values, where the table says nothing
const INTERIOR = /(^|[^a-z])int([^a-z]|$)|interior|seat|dash|leather|carpet|skin|alcantara|cloth|cockpit|stitch|steer|gauge|headsup|roof_(main|pads)|console|cons_|door_.*(int|speaker)|cuir|belts?|pillars|speedo/i;
function guess(m) {
  const n = m.name || '', clear = m.transparent && m.opacity < 0.9;
  if (n === 'paint' || n === 'caliper') return n;
  if (clear && m.opacity <= 0.001 && !m.map) return 'drop';
  if (/headlight/i.test(n)) return clear ? 'lens' : 'headlight';
  if (/taillight/i.test(n)) return clear ? 'taillens' : 'taillight';
  if (/^glass/i.test(n) || clear) return 'glass';
  if (INTERIOR.test(n)) return 'interior';
  if (/tire|tyre|llanta|rezina|caucho|pneu|rubber/i.test(n)) return 'rubber';
  if (/(^|_)rims?(_|$|\.|\d)|jante|alloy/i.test(n)) return 'rim';
  if (/chrome|^mirror/i.test(n)) return 'chrome';
  if (/disc|brake_rot/i.test(n)) return 'disc';
  if (/carbon|crbn|_cf$/i.test(n)) return 'carbon';
  return 'keep';
}

const hex = (m) => m.color?.getHexString?.() || '';
const sign = (m) => [m.name, hex(m), m.metalness, m.roughness, m.opacity, m.map?.uuid, m.transparent].join('|');
// (a dark colour the importer left at pure black reads as a hole: nothing real is under 2-3% grey)
const floor = (m, v) => { const c = m.color; if (c && !m.map) { const k = Math.max(c.r, c.g, c.b); if (k < v) c.setRGB(v, v, v * 1.02); } };

// each kind's look (the model's own maps are kept)
const LOOK = {
  glass: (m) => { m.transparent = true; m.depthWrite = false; m.metalness = 0; m.roughness = 0.03; m.opacity = Math.max(0.3, Math.min(0.5, m.opacity)); m.color.setRGB(0.012, 0.016, 0.016); m.map = null; m.normalMap = null; },
  glassdark: (m) => { m.metalness = 0; m.roughness = 0.03; m.color.setRGB(0.01, 0.012, 0.013); m.map = m.normalMap = m.roughnessMap = m.metalnessMap = null; },
  lens: (m) => { m.transparent = true; m.depthWrite = false; m.metalness = 0; m.roughness = 0.02; m.opacity = 0.07; m.color.setRGB(0.85, 0.88, 0.9); m.map = null; },
  taillens: (m) => { m.transparent = true; m.depthWrite = false; m.metalness = 0; m.roughness = 0.04; m.opacity = 0.55; if (m.color.r < 0.1 || m.color.g > m.color.r * 0.6) m.color.setRGB(0.36, 0.008, 0.006); m.map = null; },
  headlight: (m) => { if (!m.metalnessMap) { m.metalness = m.map ? 0.35 : 0.85; m.roughness = Math.min(0.3, Math.max(0.12, m.roughness)); } if (!m.map && Math.max(m.color.r, m.color.g, m.color.b) > 0.1) m.color.setRGB(0.72, 0.73, 0.75); },
  taillight: (m) => { m.metalness = 0; m.roughness = Math.min(0.2, m.roughness); },
  gloss: (m) => { m.metalness = 0; m.roughness = 0.14; if (!m.map) m.color.multiplyScalar(0.25); floor(m, 0.012); },
  trim: (m) => { if (!m.metalnessMap) m.metalness = Math.min(m.metalness, 0.1); if (!m.roughnessMap) m.roughness = Math.min(0.75, Math.max(0.42, m.roughness)); floor(m, 0.016); },
  plastic: (m) => { m.metalness = 0; m.roughness = 0.68; floor(m, 0.02); },
  vinyl: (m) => { m.metalness = 0; m.roughness = 0.58; m.color.setRGB(0.03, 0.03, 0.032); },
  bed: (m) => { m.metalness = 0.1; m.roughness = 0.55; if (!m.map) m.color.multiplyScalar(0.8); },
  canvas: (m) => { m.metalness = 0; m.roughness = 0.8; },
  rubber: (m) => { m.metalness = 0; m.metalnessMap = null; m.roughness = m.roughnessMap ? 1 : 0.9; if (!m.map) m.color.setRGB(0.022, 0.022, 0.023); },
  rim: (m) => { if (!m.metalnessMap) m.metalness = m.map ? 0.55 : 0.92; if (!m.roughnessMap) m.roughness = m.map ? 0.42 : 0.3; floor(m, 0.04); },
  chrome: (m) => { m.metalness = 1; m.roughness = Math.min(0.12, m.roughness || 0.08); if (!m.map) { const k = Math.max(m.color.r, m.color.g, m.color.b); if (k < 0.55) m.color.setRGB(0.6, 0.61, 0.62); } },
  disc: (m) => { if (!m.metalnessMap) m.metalness = 0.9; if (!m.roughnessMap) m.roughness = 0.38; if (!m.map) m.color.setRGB(0.42, 0.42, 0.43); },
  carbon: (m) => { m.metalness = 0.15; m.roughness = 0.24; if (!m.map) m.color.setRGB(0.028, 0.029, 0.031); },
  interior: (m) => { if (!m.metalnessMap) m.metalness = Math.min(0.1, m.metalness); if (!m.roughnessMap) m.roughness = Math.max(0.6, m.roughness); floor(m, 0.018); },
  caliper: (m) => { if (!m.metalnessMap) m.metalness = Math.min(0.4, m.metalness); if (!m.roughnessMap) m.roughness = Math.max(0.3, m.roughness); },
  skin: (m) => { if (!m.roughnessMap) { m.metalness = 0; m.roughness = 0.42; } },
  keep: (m) => { if (!m.metalnessMap && !m.roughnessMap) { if (m.metalness > 0.9 && m.roughness > 0.9) { m.metalness = 0; m.roughness = 0.7; } m.roughness = Math.max(0.1, m.roughness); } floor(m, 0.012); },
};
// the names the renderers look for; a kind not here keeps its material's own name (made one of a kind)
const NAMED = { paint: 'paint', skin: 'paint', glass: 'glass', glassdark: 'glassdark', lens: 'glass_lens', taillens: 'glass_tail', headlight: 'headlight', taillight: 'taillight', caliper: 'caliper' };

// Triangles laid the wrong way round for their own normals (parts mirrored by the model's maker: the left wheels, a
// door, half a bonnet). Drawn from both sides, a triangle seen from behind has its normal turned about, so those parts
// were lit from the wrong side: pale tyres in the shade, a panel dark in the sun. Turned round here. (A few triangles of
// each part are tried first; only a part with some of them wrong is gone through)
function wound(g) {
  const P = g.attributes.position, N = g.attributes.normal, ix = g.index;
  if (!P || !N || !ix) return;
  const p = P.array ?? P.data.array, n = N.array ?? N.data.array, ps = P.isInterleavedBufferAttribute ? P.data.stride : P.itemSize, po = P.offset || 0, ns = N.isInterleavedBufferAttribute ? N.data.stride : N.itemSize, no = N.offset || 0;
  const wrong = (I, i) => {
    const A = I[i], B = I[i + 1], C = I[i + 2], a = A * ps + po, b = B * ps + po, c = C * ps + po, e = A * ns + no, f = B * ns + no, h = C * ns + no;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    return (uy * vz - uz * vy) * (n[e] + n[f] + n[h]) + (uz * vx - ux * vz) * (n[e + 1] + n[f + 1] + n[h + 1]) + (ux * vy - uy * vx) * (n[e + 2] + n[f + 2] + n[h + 2]) < 0;
  };
  const T = Math.floor(ix.count / 3), st = Math.max(1, Math.floor(T / 60));
  let k = 0, bad = 0;
  for (let t = 0; t < T; t += st) { k++; if (wrong(ix.array, t * 3)) bad++; }
  if (bad / k < 0.08) return;
  const I = ix.array.slice();   // (its own: another part may share the list)
  for (let i = 0; i + 2 < I.length; i += 3) if (wrong(I, i)) { const q = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = q; }
  g.setIndex(new THREE.BufferAttribute(I, 1));
}

// A model's materials put right (once: its clones share them). key: the model's id; lite: a plain paint, without the
// lacquer's second reflection (the low presets, a phone).
// parts set lower, in metres: the Ertiga's roof lining stood 1-4 cm out through its roof, a black patch on a white one
const LOWER = { kl_ertiga: { body_9: 0.05 } };

export function prepareCar(key, scene, lite = false) {
  if (scene.userData.carMats) return;
  scene.userData.carMats = true;
  for (const [name, by] of Object.entries(LOWER[key] || {})) { const o = scene.getObjectByName('lod0')?.getObjectByName(name); if (o) o.position.y -= by; }
  const F = FIX[key] || {}, done = new Map(), bySign = new Map(), used = new Set();
  const make = (m) => {
    // (a loader makes copies of one material for meshes with and without vertex colours: one again)
    const s = sign(m), same = bySign.get(s);
    if (same && !!same.vertexColors === !!m.vertexColors) return same;
    const kind = F[`${m.name}#${hex(m)}`] ?? F[m.name] ?? guess(m);
    let out = m;
    if (kind === 'paint') out = paintOf(key, m, lite);
    else if (kind === 'drop' || (m.transparent && m.opacity < 0.004)) m.visible = false;   // (wholly clear: the M3's badges have such planes, drawn sixteen times a picture to show nothing)
    else if (m.isMeshStandardMaterial) (LOOK[kind] || LOOK.keep)(m);
    // one of a kind: materials of one name were taken for one material, and drawn as whichever came first
    const base = NAMED[kind] || m.name || kind;
    let n = base, i = 2;
    if (kind !== 'paint') while (used.has(n)) n = `${base}_${i++}`;
    used.add(n);
    out.name = n; out.userData.kind = kind;
    bySign.set(s, out);
    return out;
  };
  const conv = (m) => { if (!done.has(m)) done.set(m, make(m)); return done.get(m); };
  const seen = new Set();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
    if (!seen.has(o.geometry)) { seen.add(o.geometry); if ([].concat(o.material).every((m) => m.side === THREE.DoubleSide)) wound(o.geometry); }
  });
}

function paintOf(key, m, lite) {
  const fac = FACTORY[key], [metal, rough, flake] = fac?.f || TRAFFIC_PAINT;
  let pm = m;
  if (!lite && !m.isMeshPhysicalMaterial) { pm = new THREE.MeshPhysicalMaterial(); THREE.MeshStandardMaterial.prototype.copy.call(pm, m); }
  if (!lite) { pm.clearcoat = 1; pm.clearcoatRoughness = 0.035; pm.clearcoatMap = pm.clearcoatRoughnessMap = null; }
  // (a painted-on texture - a livery, a carbon weave - is kept; what was measured into metal and gloss maps isn't: they
  // were made for another renderer and mostly say 'rough metal')
  pm.metalnessMap = pm.roughnessMap = null;
  pm.metalness = pm.map ? Math.min(metal, 0.3) : metal; pm.roughness = lite ? 0.3 : rough;
  if (fac?.col != null && !pm.map) pm.color.setHex(fac.col);
  pm.userData.flake = pm.map ? 0 : flake;
  return pm;
}

// ---------------------------------------------------------------------------------------------- in the shader
// Flakes: under the lacquer, metal chips a millimetre or two across each lie their own way and catch the light one by
// one. The colour coat's normal is turned a little by a hash of where it is on the car (the lacquer's isn't: it stays a
// mirror); gone where a chip is smaller than a pixel. Glass: how much is seen through it is one thing and how much it
// reflects another - a blended pixel's reflection was thinned with its tint, and a windscreen looked like grey film.
const FLAKE_V = ['#include <begin_vertex>', '#include <begin_vertex>\n  vFlakeP = position;'];
const FLAKE_F = ['#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  if (uFlake > 0.001) {
    vec3 fp = vFlakeP * 420.0; float fw = max(length(dFdx(fp)), length(dFdy(fp))), fk = uFlake * (1.0 - smoothstep(0.35, 1.3, fw));
    if (fk > 0.002) { vec3 fc = floor(fp); vec3 fh = fract(sin(vec3(dot(fc, vec3(127.1, 311.7, 74.7)), dot(fc, vec3(269.5, 183.3, 246.1)), dot(fc, vec3(113.5, 271.9, 124.6)))) * 43758.5453) - 0.5; normal = normalize(normal + fh * fk); }
  }`];
const GLASS_F = ['#include <opaque_fragment>', `{
    vec3 gSpec = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
    float gF = 0.04 + 0.96 * pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 5.0);
    float gA = 1.0 - (1.0 - diffuseColor.a) * (1.0 - gF);
    outgoingLight = ((outgoingLight - gSpec) * diffuseColor.a + gSpec) / max(gA, 0.02);
    diffuseColor.a = gA;
  }
  #include <opaque_fragment>`];
export function dressCarMaterial(m) {
  if (!m?.isMeshStandardMaterial || m.userData.dressed) return m;
  const kind = m.userData.kind;
  if (kind === 'paint') {
    const u = m.userData.flakeU = { value: m.userData.flake || 0 };
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uFlake = u;
      sh.vertexShader = 'varying vec3 vFlakeP;\n' + sh.vertexShader.replace(...FLAKE_V);
      sh.fragmentShader = 'uniform float uFlake;\nvarying vec3 vFlakeP;\n' + sh.fragmentShader.replace(...FLAKE_F);
    };
    m.customProgramCacheKey = () => 'carPaint';
  } else if (kind === 'glass' || kind === 'lens' || kind === 'taillens') {
    m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace(...GLASS_F); };
    m.customProgramCacheKey = () => 'carGlass';
  }
  m.userData = { ...m.userData, dressed: true };
  return carEnv.use(m);
}
// a copy of one, to be dressed again (a clone takes the values, not the shader's additions)
export function cloneCarMaterial(m) { const c = m.clone(); c.userData = { ...m.userData, dressed: false, flakeU: undefined }; return dressCarMaterial(c); }

// ---------------------------------------------------------------------------------------------- the surroundings
export const carEnv = {
  tex: null, intensity: 1, all: new Set(),
  look: null,   // (the WebGPU renderer's node materials, when the game runs on it)
  use(m) { this.all.add(m); m.envMap = this.tex; m.envMapIntensity = this.intensity; return m; },
  release(m) { this.all.delete(m); },
  // (null: back to the scene's own painted one)
  set(tex, intensity = 1) {
    if (tex === this.tex && intensity === this.intensity) return;
    const flip = !tex !== !this.tex; this.tex = tex; this.intensity = intensity;
    for (const m of this.all) { m.envMap = tex; m.envMapIntensity = intensity; if (flip) m.needsUpdate = true; }
  },
};
