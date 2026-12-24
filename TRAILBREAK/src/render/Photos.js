// What the buildings are made of, photographed: weathered logs and planks, corrugated iron, cedar shingles, clay tiles,
// slate, laterite, brick, plaster and concrete, scanned from the real thing (public/assets/build: CC0, CREDITS.md there;
// packed by tools/surfaces/make.py: the colour, and beside it which way the surface faces and how rough it is). Each is
// laid at its true size, wood with its grain along the piece (lay), and worn by the weather where it stands: rain marks
// down it, damp and moss, the ground's earth splashed up its foot.
//
// And the windows: glass with a room behind it (pane), its walls, floor, curtains and lamp found by looking through the
// glass into a box, so it shifts as you pass; a warm light on in it at night.
import * as THREE from 'three';
import { HASH21 } from './ShaderHash.js';

/** Each surface: how many metres its picture is across, and which way its boards or ribs run in it (u across, v up). */
export const PHOTOS = {
  log: { size: 1.25, run: 'v' }, planks: { size: 2, run: 'v' }, boards: { size: 1.8, run: 'u' }, lumber: { size: 1.87, run: 'u' }, bark: { size: 1.3, run: 'v' },
  shingle: { size: 3, run: 'v' }, tiles: { size: 2.6, run: 'v' }, stone: { size: 2.5, run: 'v' }, laterite: { size: 1.9, run: 'v' }, brick: { size: 1, run: 'v' },
  fort: { size: 2.6, run: 'v' }, sheet: { size: 2, run: 'v' }, rust: { size: 1.8, run: 'v' }, plaster: { size: 2.4, run: 'v' }, concrete: { size: 2.4, run: 'v' },
};
/** The earth splashed up the walls (linear RGB). */
const EARTH = [0.19, 0.095, 0.05], SPLASH = { value: new THREE.Color(...EARTH) };
// and how much snow lies on what faces up (0-1), where the map is under it
const CAP = { value: 0 };
/** What the weather here leaves on buildings: snowed, a map under snow (its roofs capped, drifts at the foot of its walls). */
export function setGround({ snowed = false } = {}) { CAP.value = snowed ? 1 : 0; if (snowed) SPLASH.value.setRGB(0.7, 0.73, 0.78); else SPLASH.value.setRGB(...EARTH); }
// (made even about this grey, linear, by make.py: painted the material's own colour)
const PAINTED = new Set(['sheet', 'plaster', 'concrete', 'laterite', 'fort']), GREY = 0.36;

const textures = new Map(), waiting = new Set();
let small = false;
/** Low graphics: the pictures at half their size. */
export function smallPhotos(on) { small = on; }

function picture(file, srgb) {
  if (textures.has(file)) return textures.get(file);
  const t = new THREE.Texture();
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.flipY = false;
  textures.set(file, t);
  return t;
}
function fetchInto(file) {
  const t = textures.get(file);
  if (t.userData.asked || typeof createImageBitmap === 'undefined') return;
  t.userData.asked = true;
  const opts = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }, n = small ? 512 : 0;
  const p = fetch(new URL(`assets/build/${file}.webp`, document.baseURI)).then((r) => { if (!r.ok) throw new Error(`${file}: ${r.status}`); return r.blob(); })
    .then((b) => createImageBitmap(b, n ? { ...opts, resizeWidth: n, resizeHeight: n, resizeQuality: 'high' } : opts))
    .then((image) => { t.image = image; t.needsUpdate = true; })
    .catch((e) => { t.userData.asked = false; console.warn('building surface', e.message); })
    .finally(() => waiting.delete(p));
  waiting.add(p);
}
/** When every picture asked for so far is here. */
export const photosReady = () => Promise.all([...waiting]);
/** A material about to be used: its pictures are fetched (only those a map's buildings use are). */
export function wake(m) { const p = m.userData.photo; if (p && !p.awake) { p.awake = true; fetchInto(p.name + '_c'); fetchInto(p.name + '_n'); } }

const VERT_PARS = `#include <common>
attribute float aH;
attribute float aT;
varying vec3 vWeP;
varying vec3 vWeN;
varying vec2 vWeH;`;
const VERT = `#include <worldpos_vertex>
vWeP = (modelMatrix * vec4(transformed, 1.0)).xyz;
vWeN = mat3(modelMatrix) * objectNormal;
vWeH = vec2(aH < 50.0 ? 50.0 : aH - 100.0, 1.0 + aT);`;
const FRAG_PARS = `#include <common>
uniform vec4 uWea;         // how worn (0-1); how much of the ground's earth on its foot; moss and damp (0-1); lying (a roof)
uniform vec3 uSplash;
uniform float uCap;
float gCap = 0.0;          // how much of it is under snow here
varying vec3 vWeP;
varying vec3 vWeN;
varying vec2 vWeH;         // the height over the building's ground; this piece's own shade
${HASH21}
float weNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y); }`;
const FRAG = `#include <color_fragment>
{
  vec3 N = normalize(vWeN), c = diffuseColor.rgb * vWeH.y;
  bool flatTop = abs(N.y) > 0.97;
  vec2 t = flatTop ? vec2(1.0, 0.0) : normalize(vec2(-N.z, N.x));
  vec2 q = vec2(dot(vWeP.xz, t), flatTop ? vWeP.z : vWeP.y);
  float px = max(length(fwidth(q)), 1e-4), broad = weNoise(q * 0.55 + 3.7), mid = weNoise(q * 2.3 + 11.0), fine = mix(weNoise(q * 14.0), 0.5, smoothstep(0.02, 0.09, px));
  c *= 0.84 + 0.2 * broad + 0.12 * mid;
  // rain down the walls, a run here and there; damp and moss where it stays wet: the shaded side's foot, the roof's laps
  if (abs(N.y) < 0.5) {
    float where = smoothstep(0.45, 0.8, weNoise(vec2(q.x * 0.45 + 9.0, q.y * 0.2)));
    float run = smoothstep(0.55, 1.0, weNoise(vec2(q.x * 7.0 + 0.6 * mid, q.y * 0.22 + 5.0)) * 0.6 + weNoise(vec2(q.x * 23.0, q.y * 0.6)) * 0.4);
    c *= mix(vec3(1.0), vec3(0.5, 0.5, 0.44), run * where * uWea.x * 0.7);
  }
  float moss = uWea.z * smoothstep(0.52, 0.8, broad * 0.55 + mid * 0.35 + fine * 0.2 + (N.y > 0.3 ? 0.06 : 0.22 - 0.25 * vWeH.x));
  c = mix(c, vec3(0.045, 0.062, 0.022) * (0.7 + 0.7 * fine), moss * 0.75);
  float foot = uWea.y * (1.0 - smoothstep(0.0, 0.3 + 0.75 * mid * weNoise(vec2(q.x * 1.3, 2.0)) + 0.12 * fine, vWeH.x));
  c = mix(c, uSplash * (0.75 + 0.5 * fine), foot * 0.7);
  // snow: whole on a roof, blown patchy on what stands low, a ragged edge where it has slid
  if (uCap > 0.0) {
    gCap = uCap * smoothstep(0.3, 0.62, N.y + 0.3 * (mid - 0.5)) * smoothstep(0.1, 0.5, 0.1 + 0.55 * broad + 0.2 * fine + 0.5 * smoothstep(1.2, 2.4, vWeH.x));
    c = mix(c, vec3(0.76, 0.79, 0.84) * (0.9 + 0.1 * mid), gCap);
  }
  diffuseColor.rgb = c;
}`;

/**
 * A material of a photographed surface. color: painted (for the even ones: PAINTED), or a tint over the photograph.
 * lay: 'grain' (each piece's own length: logs, beams, single boards) or 'hang' (up the wall or the roof's slope: siding,
 * sheet, shingles, masonry) or 'top' (as seen from above: a heap); scale: larger or smaller than life; worn, foot, moss: 0-1; gain: how
 * much lighter than the photograph.
 */
export function photo(name, { color = 0xffffff, lay = 'hang', scale = 1, worn = 0.6, foot = 0.5, moss = 0, rough = 1, metal = 0, relief = 1, gain = 1, side = THREE.FrontSide } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, side, map: picture(name + '_c', true), normalMap: picture(name + '_n', false) });
  if (PAINTED.has(name)) m.color.multiplyScalar(1 / GREY);
  m.color.multiplyScalar(gain);
  m.normalScale.set(relief, relief);
  m.userData.photo = { name, lay, size: PHOTOS[name].size * scale, run: PHOTOS[name].run };
  const uWea = { value: new THREE.Vector4(worn, foot, moss, 0) };
  m.customProgramCacheKey = () => 'photographed';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWea = uWea; sh.uniforms.uSplash = SPLASH; sh.uniforms.uCap = CAP;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', VERT_PARS).replace('#include <worldpos_vertex>', VERT);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', FRAG_PARS)
      .replace('#include <color_fragment>', FRAG)
      .replace('#include <roughnessmap_fragment>', 'vec3 phN = texture2D(normalMap, vNormalMapUv).xyz;\nfloat roughnessFactor = mix(clamp(roughness * phN.z, 0.04, 1.0), 0.8, gCap);')
      .replace('#include <normal_fragment_maps>', 'vec3 mapN = vec3(phN.xy * 2.0 - 1.0, 0.0); mapN.z = sqrt(max(0.0, 1.0 - dot(mapN.xy, mapN.xy))); mapN.xy *= normalScale * (1.0 - 0.8 * gCap); normal = normalize(tbn * mapN);');
  };
  return m;
}

/**
 * Lay a surface on a piece (Builder.put): its picture's place on every corner, from the piece's own shape before it is
 * turned into place (grain), or from where it stands (hang, called after). n: the piece's number, so no two are cut from
 * the same place. Returns the geometry.
 */
export function layGrain(g, { size, run }, n) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2), at = [(n * 0.377) % 1, (n * 0.617) % 1], own = g.attributes.uv, P = g.parameters;
  const put = (i, along, across) => { const a = along / size + at[0], b = across / size + at[1]; uv[i * 2] = run === 'v' ? b : a; uv[i * 2 + 1] = run === 'v' ? a : b; };
  if (P && P.radiusTop !== undefined) {
    // a log: round it and along it; its sawn ends flat
    const r = Math.max(P.radiusTop, P.radiusBottom), N = g.attributes.normal;
    for (let i = 0; i < p.count; i++) if (Math.abs(N.getY(i)) > 0.9) put(i, p.getX(i), p.getZ(i)); else put(i, own.getY(i) * P.height, own.getX(i) * Math.max(size * Math.max(1, Math.round(Math.PI * 2 * r / size * 2) / 2), 0.2));
  } else {
    g.computeBoundingBox();
    const b = g.boundingBox, s = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z], N = g.attributes.normal;
    const k = s[0] >= s[1] && s[0] >= s[2] ? 0 : s[1] >= s[2] ? 1 : 2, get = (i, j) => (j === 0 ? p.getX(i) : j === 1 ? p.getY(i) : p.getZ(i));
    for (let i = 0; i < p.count; i++) {
      const n3 = [Math.abs(N.getX(i)), Math.abs(N.getY(i)), Math.abs(N.getZ(i))], f = n3[0] > n3[1] && n3[0] > n3[2] ? 0 : n3[1] > n3[2] ? 1 : 2;
      if (f === k) put(i, get(i, (k + 1) % 3), get(i, (k + 2) % 3)); else put(i, get(i, k), get(i, 3 - k - f) + f * 0.31);
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
export function layHung(g, { size, lay }) {
  const p = g.attributes.position, N = g.attributes.normal, own = g.attributes.uv, P = g.parameters, uv = new Float32Array(p.count * 2);
  const round = P && P.radiusTop !== undefined && P.radialSegments > 7;
  for (let i = 0; i < p.count; i++) {
    const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let u, v;
    if (lay === 'top' || Math.abs(ny) > 0.97) { u = x; v = z; }
    else if (round) { u = own.getX(i) * Math.max(1, Math.round(Math.PI * 2 * P.radiusBottom / size)) * size; v = y; }
    else { const l = Math.hypot(nx, nz), tx = nz / l, tz = -nx / l; u = x * tx + z * tz; v = y / l; }
    uv[i * 2] = u / size; uv[i * 2 + 1] = v / size;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/** The height above the building's own ground, for its foot (Builder.put): a geometry's y, + 100 (none: 0, and no foot). */
export function footed(g) {
  const p = g.attributes.position, h = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) h[i] = p.getY(i) + 100;
  g.setAttribute('aH', new THREE.BufferAttribute(h, 1));
  return g;
}

// ---------------------------------------------------------------- windows
const GLOW = { value: 0 };
/** How far into the night it is (0 by day, 1 at night): the lit rooms glow that much. */
export function roomGlow(dark) { GLOW.value = dark; }

/**
 * A window's glass, a room behind it. Its uv: metres across and up from the pane's middle (paneAt). lit: whether anyone's
 * in tonight. The look through it: the ray from the eye carried on into a box 3.4 m wide, 2.6 high and 3.2 deep, to the
 * wall, floor or ceiling it meets; curtains hang just inside the glass, a shelf and a picture on the far wall.
 */
export function pane({ lit = true, curtains = 1 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.06, metalness: 0, envMapIntensity: 1.2 });
  m.userData.pane = true;
  const uRoom = { value: new THREE.Vector2(lit ? 1 : 0, curtains) };
  m.customProgramCacheKey = () => 'pane';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uGlow = GLOW; sh.uniforms.uRoom = uRoom;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRmP;\nvarying vec3 vRmN;\nvarying vec2 vRmQ;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvRmP = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvRmN = mat3(modelMatrix) * objectNormal;\nvRmQ = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uGlow; uniform vec2 uRoom;
varying vec3 vRmP; varying vec3 vRmN; varying vec2 vRmQ;
vec3 rmLight = vec3(0.0);
${HASH21}`).replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 N = normalize(vRmN), T = normalize(vec3(N.z, 0.0, -N.x)), V = normalize(vRmP - cameraPosition);
  vec3 mid = vRmP - T * vRmQ.x - vec3(0.0, vRmQ.y, 0.0);
  float id = hash21(floor(mid.xz * 2.0 + 0.5) + floor(mid.y + 0.5) * 7.0);
  vec3 d = vec3(dot(V, T), V.y, max(-dot(V, N), 0.02)), o = vec3(vRmQ, 0.0);
  o.x += (id - 0.5) * 1.2; o.y += 0.15;
  vec3 hw = vec3(1.7, 1.3, 3.2);
  float tx = ((d.x > 0.0 ? hw.x : -hw.x) - o.x) / (abs(d.x) < 1e-4 ? 1e-4 : d.x), ty = ((d.y > 0.0 ? hw.y : -hw.y) - o.y) / (abs(d.y) < 1e-4 ? 1e-4 : d.y), tz = hw.z / d.z;
  float t = min(tx, min(ty, tz));
  vec3 p = o + d * t, wall = mix(vec3(0.46, 0.38, 0.28), mix(vec3(0.5, 0.48, 0.42), vec3(0.3, 0.36, 0.33), step(0.6, id)), step(0.3, id)), c = wall;
  if (t == ty) c = d.y > 0.0 ? wall * 1.15 : vec3(0.2, 0.12, 0.07) * (0.8 + 0.3 * step(0.5, fract(p.x * 4.0)));
  else if (t == tz) {
    // the far wall: a door ajar or a picture, and a shelf of things
    vec2 q = p.xy;
    vec2 f = abs(q - vec2(0.75 - 1.5 * step(0.5, id), 0.25)) - vec2(0.28, 0.2);
    if (max(f.x, f.y) < 0.0) c = max(f.x, f.y) > -0.03 ? vec3(0.12, 0.07, 0.04) : mix(vec3(0.16, 0.24, 0.2), vec3(0.5, 0.44, 0.3), smoothstep(-0.15, 0.2, q.y - 0.2 + 0.1 * sin(q.x * 9.0)));
    vec2 g = vec2(q.x + 0.75 - 1.5 * step(0.5, id), q.y + 0.55);
    if (abs(g.x) < 0.6 && g.y < 0.0) c = vec3(0.17, 0.1, 0.06) * (0.7 + 0.5 * step(0.04, abs(fract(g.x * 1.6) - 0.5)));
    float thing = floor(g.x * 9.0);
    if (abs(g.x) < 0.55 && g.y > 0.0 && g.y < 0.1 + 0.2 * hash21(vec2(thing, id))) c = vec3(0.5, 0.24, 0.14) * (0.4 + hash21(vec2(thing, 3.0))) + vec3(0.0, 0.1, 0.12) * hash21(vec2(thing, 9.0));
  }
  float depth = p.z / hw.z;
  c *= mix(1.0, 0.45, depth) * (0.75 + 0.25 * smoothstep(-1.3, 0.6, p.y));
  // the lamp hung in the middle of the room
  float lamp = exp(-2.2 * length(p - vec3(0.2, 0.9, 1.7)));
  vec3 lightOn = c * vec3(1.0, 0.72, 0.42) * (0.55 + 2.6 * lamp);
  // curtains just inside: drawn back to the sides, or a net half across
  float inside = o.x - (id - 0.5) * 1.2 + d.x / d.z * 0.09, up = vRmQ.y + d.y / d.z * 0.09, edge = 0.2 + 0.16 * fract(id * 7.0) + 0.04 * sin(up * 3.0 + id * 9.0);
  float half_ = 0.62, cur = uRoom.y * step(0.25, fract(id * 3.0)) * smoothstep(half_ - edge - 0.01, half_ - edge + 0.01, abs(inside));
  vec3 cloth = mix(vec3(0.62, 0.55, 0.44), mix(vec3(0.42, 0.16, 0.12), vec3(0.2, 0.3, 0.34), step(0.7, id)), step(0.45, id)) * (0.72 + 0.28 * sin(inside * 55.0 + 2.0 * sin(up * 2.0)));
  c = mix(c * 0.3, cloth * 0.55, cur);
  lightOn = mix(lightOn, cloth * vec3(0.9, 0.55, 0.28) * 0.55, cur);
  diffuseColor.rgb = c;
  rmLight = lightOn * uRoom.x * step(0.18, fract(id * 13.0)) * uGlow * 1.7;
}`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += rmLight;');
  };
  return m;
}
