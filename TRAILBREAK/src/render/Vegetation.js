// Trees: each map's own species (game models, CC BY 4.0: see public/assets/trees/CREDITS.md). Near the camera each
// tree is the full model, instanced, swaying in the wind and casting leaf-shaped shadows. Beyond that it is an
// impostor: a picture of the same tree, rendered from the model when the game starts (colour and normals), on a card
// that turns to face the camera and is lit by the sun like the real thing.

import * as THREE from 'three';
import { pictureOf } from './Pictures.js';
import { shadeOf, SHADE_GLSL, NO_SHADE } from './LandShade.js';
import { settled } from './Warm.js';
import { warmTextures } from './Textures.js';
import { idle } from '../core/Idle.js';
import { WEATHER_UNIFORMS } from './Weather.js';

/**
 * The species of each map's trees: kinds (one model each), how the world's tree
 * types map onto them (with the tree's height and a random number), how wide each grows for its height, where its
 * crown is (for the leaves' rounded lighting), and how close (as a fraction of the full-model range) the heavy models
 * are drawn in full.
 */
// (how wide the hot country's trees grow for their height, how much sky their pictures let through past what the models
// themselves do, and how near the heavy ones are drawn whole)
const WIDE = { jungle: 1.2, jungle2: 1.2, mango: 1.15, peepal: 1.2, rubber: 0.85, bamboo: 0.85, coconut: 0.95 }, FULL = { jungle: 0.05, jungle2: 0.05, mango: 0.045, peepal: 0.05, rubber: 0.05 }, HEAVY = { jungle: 0.6, jungle2: 0.6, mango: 0.75, peepal: 0.7 };
export const TREE_SETS = {
  // Ashwood: pines (two kinds), fir and spruce (the tall firs), birch by the water and oaks among them, and dead trees
  ashwood: {
    kinds: ['pine', 'fir', 'spruce', 'birch', 'snag', 'pine2', 'oak'],
    // how much of the sky shows through each one's leaves a way off (its picture's: makeCards), of 0.5 at most
    open: { pine: 0.16, pine2: 0.16, birch: 0.12, oak: 0.06, fir: 0.1, spruce: 0.1 }, near: { oak: 0.8 },
    kindOf: (t, h, r) => (t === 0 ? (r < 0.5 ? 5 : 0) : t === 1 ? (h > 17 || r < 0.45 ? 2 : 1) : t === 2 ? (r < 0.2 ? 6 : 3) : 4),
  },
  // the frozen north (world/maps/snowland.js; made by tools/snowtrees.py): tall narrow spruce and broader fir under
  // months of snow, bare birch white with rime, dead stems; planted by Ashwood's types
  frost: {
    // (snowed: their snow is painted on them, and none is laid over it)
    kinds: ['snowspruce', 'snowfir', 'snowbirch', 'snag'], snowed: true,
    open: { snowspruce: 0.12, snowfir: 0.12, snowbirch: 0.5 },
    crown: { snowspruce: 0.45, snowfir: 0.42 },
    kindOf: (t, h, r) => (t === 1 || (t === 0 && r < 0.3) ? 1 : t < 3 ? 0 : t === 3 ? 2 : 3),
  },
  // Kerala: coconut palms, the rainforest's giants (two kinds), mango and jack trees, peepals with their roots hung to the
  // ground, rubber (and the estates' shade trees), banana and bamboo; the tree types are the first six kinds
  kerala: {
    kinds: ['coconut', 'jungle', 'mango', 'rubber', 'banana', 'bamboo', 'jungle2', 'peepal'],
    kindOf: (t, h, r) => (t === 1 && r < 0.45 ? 6 : t === 2 && r < 0.28 ? 7 : t),
    width: WIDE, crown: { coconut: 0.86, banana: 0.62, bamboo: 0.6 }, near: HEAVY, open: FULL,
  },
  // the monsoon forest (world/maps/monsoon.js): Kerala's trees, and dead trunks standing in its swamps and slides
  monsoon: {
    kinds: ['coconut', 'jungle', 'mango', 'rubber', 'banana', 'bamboo', 'snag', 'jungle2', 'peepal'],
    kindOf: (t, h, r) => (t === 1 && r < 0.45 ? 7 : t === 2 && r < 0.28 ? 8 : t),
    width: WIDE, crown: { coconut: 0.86, banana: 0.62, bamboo: 0.6 }, near: HEAVY, open: FULL,
  },
  // Lalghati Canyon: acacias (babul) spreading their flat crowns, thor (the candelabra spurge, the Deccan's cactus) in
  // the rocks, and dead trees; the tree types are the kinds. (The spurge's flowers left off: cards drawn blended, that
  // here would be opaque squares.)
  // the desert (world/maps/sandland.js): the canyon's, and date palms at its water
  dunes: {
    kinds: ['acacia', 'thor', 'deadtree', 'coconut'],
    kindOf: (t) => t,
    open: { acacia: 0.06 }, crown: { acacia: 0.72, thor: 0.35, coconut: 0.86 }, width: { coconut: 0.95 },
    skip: { thor: [4] },
  },
  // the tide's country (world/maps/slackwater.js): mangroves on their legs, and a taller kind; coconuts and broad trees on
  // what stays dry
  tidal: {
    kinds: ['mangrove', 'mangrove2', 'coconut', 'mango'],
    kindOf: (t) => t,
    width: WIDE, crown: { coconut: 0.86 }, near: HEAVY, open: FULL,
  },
  // the plains (world/maps/ngurumo.js): flat thorns, fever trees by the water, baobabs, dead ones, and broad trees in the
  // dry river's bends
  savanna: {
    kinds: ['acacia', 'fever', 'baobab', 'deadtree', 'mango'],
    kindOf: (t) => t,
    open: { acacia: 0.06, fever: 0.1, baobab: 0.2 }, crown: { acacia: 0.72, fever: 0.6, baobab: 0.5 }, near: { mango: 0.8 },
  },
  // the granite valley (world/maps/inchworm.js): pines out of the cracks, oaks by the creek, old dead junipers
  granite: {
    kinds: ['pine', 'fir', 'pine2', 'birch', 'snag', 'oak'],
    open: { pine: 0.16, pine2: 0.16, birch: 0.12, oak: 0.06, fir: 0.1 }, near: { oak: 0.8 },
    kindOf: (t, h, r) => (t === 0 ? (r < 0.5 ? 2 : 0) : t === 1 ? 1 : t === 2 ? 5 : t === 3 ? 3 : 4),
  },
  // the highway country (world/maps/meridian.js): pine and fir, oak and birch, palms by the sea, thorn and cactus in the desert
  meridian: {
    kinds: ['pine', 'fir', 'oak', 'birch', 'snag', 'coconut', 'acacia', 'thor', 'pine2'],
    open: { pine: 0.16, pine2: 0.16, birch: 0.12, oak: 0.06, fir: 0.1, acacia: 0.06 }, near: { oak: 0.8 }, crown: { coconut: 0.86, acacia: 0.72, thor: 0.35 }, width: { coconut: 0.95 }, skip: { thor: [4] },
    kindOf: (t, h, r) => (t === 0 && r < 0.5 ? 8 : t),
  },
  canyon: {
    kinds: ['acacia', 'thor', 'deadtree'],
    kindOf: (t) => t,
    open: { acacia: 0.06 }, crown: { acacia: 0.72, thor: 0.35 },
    skip: { thor: [4] },
  },
};
/**
 * A tree's colour (its model's, its card's and its falling self's alike, from its two random numbers): lighter or
 * darker, and a little warmer (yellow-green) or cooler (blue-green), as a stand's trees are. With the lightness alone
 * a hillside of one species read as one green quilt.
 */
export function treeColor(r1, r2) {
  const t = 0.84 + r2 * 0.3, w = (r1 * 7.13 + r2 * 3.71) % 1;
  return [t * (0.93 + 0.14 * w), t, t * (1.04 - 0.16 * w)];
}
const TREE_COLOR_GLSL = `vec3 treeColor(float r1, float r2) {
  float t = 0.84 + r2 * 0.3, w = fract(r1 * 7.13 + r2 * 3.71);
  return t * vec3(0.93 + 0.14 * w, 1.0, 1.04 - 0.16 * w);
}`;
const FAR = 2400, CARDS = 5e7;
const NO_SNOW = { value: 1e6 }, NO_ORIGIN = { value: new THREE.Vector3() };
/** A rainforest's leaves (a map's `damp`): broad and thin, a yellower green against the sun than they are in front of it. */
const NO_WARM = { value: 0 };
// each species is pictured from VIEWS bearings round it, and a far tree's card shows the picture from the bearing the
// camera has on it, turned as its model is (so the card is the model as it stands, not one side of it for every tree)
const VIEWS = 8;
// the pictures taken (as they are being taken: promises), for each renderer and set of trees (Vegetation.bake); and the
// models, for each set
const BAKED = new WeakMap(), LOADED = new Map();
// a tree changes from its model to its picture across a band short of its near range (its share of each pixel
// dithered between the two, so neither pops: a narrow band, a few metres, so a tree is seen dotted only as it crosses
// it, not the whole ring of trees from 45 m out); the lists it is in are kept wide of the band by the refill step
const BAND = 0.07, MARGIN = 14;
// the near range is measured from a point ahead of the camera, this share of the range out along the way it looks: the
// trees you drive toward have their models that much sooner (and the ones behind give them up as much sooner); the
// point swings round with the view over half a second, so looking about doesn't flick trees between the two
const AHEAD = 0.35;
const CELL = 32;               // the grid the trees are found in round the camera (m)
// a stable per-pixel threshold for the dither (interleaved gradient noise)
const IGN = 'float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }';

// the view from a chase camera to the truck: leaves and branches in the way dither away (as in Forza), so a crown over
// the track or a bush beside it doesn't fill the picture. Set each frame (seeThrough); a radius of 0 is off.
const SEE = { uSeeA: { value: new THREE.Vector3() }, uSeeB: { value: new THREE.Vector3() }, uSeeR: { value: 0 } };
const _see = new THREE.Vector3();
/** cam: the camera's position; target: the point on the truck it looks at; r: how wide the clear way is (m), 0 for none. */
export function seeThrough(cam, target, r) {
  SEE.uSeeR.value = r;
  if (!r) return;
  SEE.uSeeA.value.copy(cam);
  // (stopping short of the truck: the bushes it is pushing through stay)
  const d = _see.subVectors(target, cam), len = d.length();
  SEE.uSeeB.value.copy(cam).addScaledVector(d, Math.max(0, len - 2) / Math.max(len, 1e-3));
}

let NEAR = 80;
// m from the camera within which the models cast shadows: as far as all the models stood before they went out to 160 m
// (each is drawn twice more for its shadow, once into each shadow map; out past this, in the wide map's corners, a
// tree's shadow is small and far off)
const SHADOW_R = 85;
// m from the camera within which a model is drawn whole; past it without its twigs (lessGeometry: thinner than a pixel
// from there), which are most of a tree
let WHOLE = 45;
// the models are drawn only where the camera looks, and into each of the two shadow maps only where that map looks
// (render/Renderer.js: SHADOW_HALF m either side of what the camera follows, in the sun's view): the lists are gathered
// again once the view has moved or turned by LOOK_M, LOOK_TURN, and are wider than it by as much
const LOOK_M = 1, LOOK_TURN = 0.02, SHADOW_HALF = [23, 73];             // (3 m over: the sun follows a frame behind)
// a tree shorter than NEAR_H (m) has its model drawn only out to that share of the range (no less than NEAR_MIN)
const NEAR_H = 8, NEAR_MIN = 0.35;
const nearShare = (h) => Math.min(1, Math.max(NEAR_MIN, h / NEAR_H));

// ---------------------------------------------------------------- loading
/** Geometry and textures of a set's species (from tools/trees.py's files). */
export async function loadTrees(set = TREE_SETS.ashwood, base = 'assets/trees/') {
  // (render/Pictures.js: each file once, however many kinds have that bark; its coordinates glTF's)
  const tex = (file, color) => pictureOf(base + file, color, (t) => { t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; });
  const out = {};
  await Promise.all(set.kinds.map(async (name) => {
    const [info, bin] = await Promise.all([
      fetch(base + name + '.json').then((r) => r.json()),
      fetch(base + name + '.bin').then((r) => r.arrayBuffer()),
    ]);
    const skip = set.skip?.[name] || [], cut = set.cut?.[name] || {};
    const groups = await Promise.all(info.groups.map((gr, i) => [gr, i]).filter(([, i]) => !skip.includes(i)).map(async ([gr, i]) => {
      const g = new THREE.BufferGeometry();
      const uv = new Float32Array(bin, gr.uv, gr.vertices * 2);
      let index = new Uint16Array(bin, gr.index, gr.indices);
      if (cut[i] !== undefined) {
        const keep = [];
        for (let t = 0; t < index.length; t += 3) {
          if (Math.max(uv[index[t] * 2 + 1], uv[index[t + 1] * 2 + 1], uv[index[t + 2] * 2 + 1]) > cut[i]) keep.push(index[t], index[t + 1], index[t + 2]);
        }
        index = new Uint16Array(keep);
      }
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bin, gr.position, gr.vertices * 3), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bin, gr.normal, gr.vertices * 3), 3, true));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      // how much light gets in to each corner: worked out as the tree was grown (tools/growtrees.py), or, for those that came
      // without, the inner crown and the low branches darker, and the trunk's foot
      const ao = gr.ao !== undefined ? new Uint8Array(bin, gr.ao, gr.vertices) : new Uint8Array(gr.vertices), P = g.attributes.position, c1 = (x, a = 0) => Math.min(1, Math.max(a, x));
      if (gr.ao === undefined) for (let v = 0; v < ao.length; v++) ao[v] = 255 * (gr.kind === 'leaf' ? c1(0.5 + 0.75 * Math.hypot(P.getX(v), P.getZ(v)) / info.radius, 0.5) * (0.78 + 0.22 * c1(P.getY(v) * 1.4 - 0.2)) : 0.7 + 0.3 * c1(P.getY(v) * 3));
      g.setAttribute('ao', new THREE.BufferAttribute(ao, 1, true));
      g.setIndex(new THREE.BufferAttribute(index, 1));
      g.computeBoundingSphere();
      return {
        // (round: how far its leaves are lit as one round crown, not as each hangs)
        // (snowed: snow painted on it, 1 lying on its boughs, 2 rime all round its twigs)
        kind: gr.kind, geometry: g, snowed: gr.kind !== 'leaf' ? 0 : /snowbough/.test(gr.map || '') ? 1 : /snowbirch/.test(gr.map || '') ? 2 : 0, alphaCutoff: gr.alphaCutoff || 0, round: info.round ?? 0.62, grown: gr.ao !== undefined,
        map: gr.map ? await tex(gr.map, true) : null, normalMap: gr.normalMap ? await tex(gr.normalMap, false) : null,
      };
    }));
    out[name] = { name, radius: info.radius, groups };
  }));
  return out;
}

// ---------------------------------------------------------------- shaders
/**
 * A bough with snow painted on it, seen from below: dark needles, a little rime at most. (The snow lies on top: drawn on both faces of the card, a
 * spruce by the road was a cloth of white and green stripes from its foot to its tip.) p: where in the world; gives how white the point is.
 */
const UNDER_GLSL = /* glsl */`float snowUnder(inout vec3 c, vec3 p) {
  float white = smoothstep(0.08, 0.34, min(c.r, c.b)); vec3 n = cross(dFdx(p), dFdy(p)); float l = length(n);
  float under = l > 0.0 ? smoothstep(0.28, -0.22, n.y / l) : 0.0;
  c = mix(c, vec3(0.017, 0.034, 0.024) * (0.55 + 0.9 * white), white * under * 0.93); white *= 1.0 - under; c *= 1.0 + 0.4 * white; return white;
}`;
/** Wind, a soft rounded crown and light through the leaves, added to a standard material. */
export function treeMaterial(group, uniforms, radius, impostorBake = false, crownY = 0.62, fade = null) {
  const leaf = group.kind === 'leaf';
  const mat = new THREE.MeshStandardMaterial({
    map: group.map, normalMap: group.normalMap, roughness: leaf ? 0.8 : 0.93, metalness: 0,
    alphaTest: leaf ? Math.max(0.3, group.alphaCutoff) : 0, side: leaf ? THREE.DoubleSide : THREE.FrontSide,
    normalScale: new THREE.Vector2(0.8, 0.8),
  });
  if (leaf) mat.alphaToCoverage = true;
  // (leaves or bark, baked or fading, are written into its shader; each species' crown is a uniform, so every species
  // on every map shares the few programs these make)
  mat.customProgramCacheKey = () => `tree ${leaf ? 1 : 0}${impostorBake ? 1 : 0}${fade ? 1 : 0}`;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uniforms.uTime;
    sh.uniforms.uSunDirW = uniforms.uSunDirW;
    sh.uniforms.uSunColor = uniforms.uSunColor; sh.uniforms.uWarm = uniforms.uWarm || NO_WARM; sh.uniforms.uWet = WEATHER_UNIFORMS.uWet; sh.uniforms.uGust = WEATHER_UNIFORMS.uGust;
    sh.uniforms.uCrownY = { value: crownY };
    sh.uniforms.uRound = { value: group.round ?? 0.62 };
    sh.uniforms.uLod = uniforms.uLod;
    sh.uniforms.uSnowY = uniforms.uSnowY || NO_SNOW; sh.uniforms.uSnowed = { value: group.snowed || 0 };
    if (fade) sh.uniforms.uFade = fade;
    Object.assign(sh.uniforms, uniforms.shade || NO_SHADE); sh.uniforms.uOrigin = uniforms.origin || NO_ORIGIN;
    if (!impostorBake) Object.assign(sh.uniforms, SEE);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
varying vec3 vSeeW;
uniform float uTime;
uniform float uGust;
uniform float uCrownY;
uniform float uRound;
attribute float ao;
uniform vec2 uFade;
uniform vec2 uLod;
varying float vAO;
varying float vSunlit;
uniform vec3 uOrigin;
${SHADE_GLSL}
varying float vFade;`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
${leaf ? `{
  // leaves lit as a rounded crown, not as the flat cards they are
  vec3 radial = normalize(vec3(position.x, (position.y - uCrownY) * 0.55, position.z) + vec3(0.0, 0.06, 0.0));
  objectNormal = normalize(mix(objectNormal, radial, uRound));
}` : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  float k = position.y * position.y;
  vec3 ip = vec3(0.0);
#ifdef USE_INSTANCING
  ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
#endif
  float sway = sin(uTime * 1.1 + ip.x * 0.11 + ip.z * 0.07) * 0.6 + sin(uTime * 2.3 + ip.z * 0.3 + ip.x * 0.05) * 0.25;
  // (a storm's gusts go through the wood one after another: each tree over with it, and back, its crown shaken)
  float gust = smoothstep(-0.2, 1.0, sin(uTime * 0.55 + ip.x * 0.021 + ip.z * 0.017) + 0.5 * sin(uTime * 0.83 + ip.z * 0.03)); sway = sway * (1.0 + 1.5 * uGust * gust) + uGust * gust * 1.9 + uGust * 0.35 * sin(uTime * 3.1 + ip.x);
  // (out toward its near range the model gives way to the tree's picture)
  // (a small tree, young or a banana, gives way sooner: its range shrinks with its height, as its card's does)
  float nearK = 1.0;
#ifdef USE_INSTANCING
  nearK = clamp(length(instanceMatrix[1].xyz) / ${NEAR_H.toFixed(1)}, ${NEAR_MIN.toFixed(2)}, 1.0);
#endif
  vFade = ${fade ? '1.0 - smoothstep(uFade.x * nearK, uFade.y * nearK, length(ip.xz - uLod))' : '1.0'};
  transformed.x += sway * ${impostorBake ? '0.0' : '0.011'} * k;
  transformed.z += sway * ${impostorBake ? '0.0' : '0.007'} * k;
${leaf && !impostorBake ? '  transformed += normal * sin(uTime * 6.0 + dot(position, vec3(41.0, 23.0, 37.0)) * 4.0) * 0.003 * k * (1.0 + 2.5 * uGust * gust);' : ''}
  vec4 sw = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  sw = instanceMatrix * sw;
#endif
  vSeeW = (modelMatrix * sw).xyz;
  vSunlit = sunReach(vSeeW.y, vSeeW.xz - uOrigin.xz);
  vAO = ao;
}`);
    sh.fragmentShader = (`#define HARD_SHADE\n` + sh.fragmentShader)
      .replace('#include <common>', `#include <common>
uniform vec3 uSunDirW;
uniform vec3 uSunColor;
uniform float uWarm;
uniform float uWet;
varying float vAO;
varying float vSunlit;
float gAO, gSunlit;
varying float vFade;
varying vec3 vSeeW;
uniform float uSnowY;
${leaf ? `uniform float uSnowed;\nfloat gWhite = 0.0;\n${UNDER_GLSL}` : ''}
${impostorBake ? '' : 'uniform vec3 uSeeA;\nuniform vec3 uSeeB;\nuniform float uSeeR;'}
${IGN}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
// (held to what they can be: at the edge of a leaf smaller than a pixel they are read a way outside it, and a shade of less than none made the
// pixel blacker than black, a dot no light laid on it could lift)
gAO = clamp(vAO, 0.0, 1.0); gSunlit = clamp(vSunlit, 0.0, 1.0);
float keep = vFade;
${impostorBake ? '' : `if (uSeeR > 0.0) {
  // in the way from the camera to the truck: wider by the camera, where a twig fills the view
  vec3 ab = uSeeB - uSeeA;
  float t = clamp(dot(vSeeW - uSeeA, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0);
  float r = uSeeR * mix(1.8, 1.1, t);
  keep *= smoothstep(0.7 * r, r, length(vSeeW - uSeeA - ab * t));
}`}
if (ign(gl_FragCoord.xy) >= keep) discard;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
${leaf ? 'if (uSnowed > 1.5) gWhite = smoothstep(0.05, 0.2, min(diffuseColor.r, diffuseColor.b)); else if (uSnowed > 0.5) gWhite = snowUnder(diffuseColor.rgb, vSeeW);' : ''}
diffuseColor.rgb *= gAO;
${leaf ? `{
  // (shrunk, a leaf's picture is half gaps, and thinned away to specks a little way off: filled out by as much as it is shrunk)
  vec2 d = fwidth(vMapUv * vec2(textureSize(map, 0)));
  diffuseColor.a *= 1.0 + 0.28 * clamp(log2(max(d.x, d.y)), 0.0, 4.0);
}` : ''}`)
      // both sides of a leaf card face out of the crown (don't flip the normal on back faces)
      .replace('#include <roughnessmap_fragment>', leaf ? '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.46, uWet); diffuseColor.rgb *= 1.0 - 0.12 * uWet;' : '#include <roughnessmap_fragment>')
      .replace('#include <normal_fragment_begin>', leaf ? `#include <normal_fragment_begin>
normal = normalize(vNormal);` : '#include <normal_fragment_begin>')
      .replace('#include <lights_physical_fragment>', `{
  // above the snow line, snow lies on what looks up
  float hi = smoothstep(uSnowY - 12.0, uSnowY + 22.0, vSeeW.y);
  if (hi > 0.0) { vec3 wn = inverseTransformDirection(normal, viewMatrix); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.78, 0.84), hi * smoothstep(0.35, 0.8, wn.y)); }
}
#include <lights_physical_fragment>`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
// (in the shade of the hills: render/LandShade.js)
reflectedLight.directDiffuse *= gSunlit; reflectedLight.directSpecular *= gSunlit;
${leaf ? `{
  // sunlight through the leaves when looking toward the sun
  vec3 sunV = normalize((viewMatrix * vec4(uSunDirW, 0.0)).xyz);
  float back = pow(max(0.0, dot(normalize(vViewPosition), sunV)), 3.0);
  reflectedLight.indirectDiffuse += diffuseColor.rgb * uSunColor * (back * 0.55 * mix(vec3(1.0), vec3(2.3, 1.95, 0.7), uWarm)) * (1.0 - 0.6 * gWhite) * gAO * gSunlit;
  // (and some of it comes through whichever way they're seen, passed on from leaf to leaf: without it the shaded side
  // of a crown was black against the sky)
  // (not the snow on them: a leaf lets green light through, snow hardly any, and blue. It was tinted tan)
  reflectedLight.indirectDiffuse += diffuseColor.rgb * uSunColor * mix(vec3(0.145, 0.165, 0.075) * mix(vec3(1.0), vec3(1.9, 1.45, 0.6), uWarm), vec3(0.035, 0.04, 0.05), gWhite) * sqrt(gAO) * gSunlit;
  // (a leaf mirrors the sky no more than its waxy face does, and most are turned other ways: with a smooth card's sheen
  // the crowns came out silvery)
  // (but for the rain on it: a wet wood shines)
  reflectedLight.indirectSpecular *= mix(0.3, 0.95, uWet * (1.0 - gWhite)) * gAO; reflectedLight.directSpecular *= mix(0.5, 1.3, uWet);
}` : ''}`);
  };
  return mat;
}

/**
 * Colours for the impostor pictures: the model's own shade baked in, as the card can't cast it on itself: its inner crown
 * and low branches (vAO, as treeMaterial), and a little of the crown's shade on the trunk under it (the most of that is
 * kept off the sun alone, where the card is lit: all of it here took the sky's light too, and the trunks came out black).
 */
function bakeColorMaterial(group, asset) {
  const leaf = group.kind === 'leaf';
  const mat = new THREE.MeshBasicMaterial({ map: group.map, alphaTest: leaf ? Math.max(0.3, group.alphaCutoff) : 0, side: leaf ? THREE.DoubleSide : THREE.FrontSide });
  mat.customProgramCacheKey = () => `treebake ${leaf ? 1 : 0}`;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uCrownB = { value: crownBottom(asset) }; sh.uniforms.uSnowed = { value: group.snowed || 0 };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute float ao;
uniform float uCrownB;
varying float vAO;
varying vec3 vBakeW;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vBakeW = (modelMatrix * vec4(position, 1.0)).xyz;
vAO = ${leaf ? 'ao'
    : 'mix(0.85, 1.0, clamp(position.y * 3.0, 0.0, 1.0)) * mix(0.82, 1.0, smoothstep(uCrownB - 0.12, uCrownB + 0.06, position.y))'};`);
    sh.fragmentShader = (`#define HARD_SHADE\n` + sh.fragmentShader)
      .replace('#include <common>', `#include <common>\nvarying float vAO;\nvarying vec3 vBakeW;\n${leaf ? `uniform float uSnowed;\n${UNDER_GLSL}` : ''}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${leaf ? 'if (uSnowed > 0.5 && uSnowed < 1.5) snowUnder(diffuseColor.rgb, vBakeW);' : ''}\ndiffuseColor.rgb *= vAO;`);
  };
  return mat;
}

/** Where a species' crown begins (its height's share: the lowest tenth of its leaves stand below it). */
function crownBottom(asset) {
  if (asset.crownB !== undefined) return asset.crownB;
  const ys = [];
  for (const gr of asset.groups) {
    if (gr.kind !== 'leaf') continue;
    const p = gr.geometry.attributes.position;
    for (let i = 0; i < p.count; i += 7) ys.push(p.getY(i));
  }
  ys.sort((a, b) => a - b);
  return (asset.crownB = ys.length ? ys[Math.floor(ys.length * 0.1)] : 0.5);
}

/**
 * A model's part with less to it: 'thin' as it is drawn past WHOLE, its bark without the twigs (the smallest of its
 * triangles, a tenth of its area all told and as much as half their number, under a pixel out there), its leaves all
 * kept, for the crown's outline; 'cast' as it is drawn into the wide shadow map, whose pixels are 7 cm across: its bark
 * down to three quarters of its area, its leaves to nine tenths. Made once a part (the maps that grow the same set
 * share it).
 */
const LESS = { thin: { bark: 0.9 }, cast: { bark: 0.75, leaf: 0.9 } }, LESS_GEOM = { thin: new WeakMap(), cast: new WeakMap() };
function lessGeometry(group, how) {
  const share = LESS[how][group.kind], kept = LESS_GEOM[how];
  if (!share) return group.geometry;
  if (kept.has(group)) return kept.get(group);
  const g = group.geometry, p = g.attributes.position, idx = g.index.array, n = idx.length / 3;
  const area = new Float32Array(n), order = new Uint32Array(n);
  let total = 0;
  for (let t = 0; t < n; t++) {
    const i0 = idx[t * 3], i1 = idx[t * 3 + 1], i2 = idx[t * 3 + 2];
    const ax = p.getX(i1) - p.getX(i0), ay = p.getY(i1) - p.getY(i0), az = p.getZ(i1) - p.getZ(i0);
    const bx = p.getX(i2) - p.getX(i0), by = p.getY(i2) - p.getY(i0), bz = p.getZ(i2) - p.getZ(i0);
    area[t] = 0.5 * Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx);
    total += area[t]; order[t] = t;
  }
  order.sort((a, b) => area[b] - area[a]);
  const keep = new Uint8Array(n);
  for (let k = 0, sum = 0; k < n && sum < share * total; k++) { keep[order[k]] = 1; sum += area[order[k]]; }
  const out = [];
  for (let t = 0; t < n; t++) if (keep[t]) out.push(idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]);
  const f = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(g.attributes)) f.setAttribute(name, attr);
  f.setIndex(new THREE.BufferAttribute(new (idx.constructor)(out), 1));
  f.boundingSphere = g.boundingSphere;
  kept.set(group, f);
  return f;
}

/**
 * Normals for the impostor pictures: the same soft crown normals, in the bake camera's view space; and in the alpha,
 * what is leaf (1 - how open the species' leaves are: TREE_SETS open) and what is bark (1).
 */
function bakeNormalMaterial(group, open = 0.15) {
  const leaf = group.kind === 'leaf';
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: group.map }, cutoff: { value: leaf ? Math.max(0.3, group.alphaCutoff) : 0 }, uRound: { value: group.round ?? 0.62 } },
    side: leaf ? THREE.DoubleSide : THREE.FrontSide,
    vertexShader: /* glsl */`
      varying vec3 vN; varying vec2 vUv; uniform float uRound;
      void main() {
        vec3 n = normal;
        ${leaf ? 'vec3 radial = normalize(vec3(position.x, (position.y - 0.62) * 0.55, position.z) + vec3(0.0, 0.06, 0.0)); n = normalize(mix(n, radial, uRound));' : ''}
        vN = normalize(normalMatrix * n);
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D map; uniform float cutoff;
      varying vec3 vN; varying vec2 vUv;
      void main() {
        if (cutoff > 0.0 && texture2D(map, vUv).a < cutoff) discard;
        vec3 n = normalize(vN);
        ${leaf ? '' : 'if (!gl_FrontFacing) n = -n;'}
        gl_FragColor = vec4(n * 0.5 + 0.5, ${leaf ? (1 - open).toFixed(3) : '1.0'});
      }`,
  });
}

// ---------------------------------------------------------------- the forest
export class Vegetation {
  /** world: the generated world; renderer: render/Renderer.js (for the impostor pictures and the sun). */
  /** onProgress(f): how far its trees' pictures are, the most of the work the first time a set is wanted. */
  static async create(world, renderer, onProgress = null) {
    const set = TREE_SETS[world.map.trees] || TREE_SETS.ashwood;
    // (each set's models loaded once: the open world's maps that grow the same set share them)
    if (!LOADED.has(set)) LOADED.set(set, loadTrees(set).catch((e) => { LOADED.delete(set); throw e; }));
    const trees = await LOADED.get(set);
    // (its pictures taken first, once for each set of trees: bake)
    const gl = renderer.renderer;
    if (!BAKED.has(gl)) BAKED.set(gl, new Map());
    const B = BAKED.get(gl);
    if (!B.has(set)) B.set(set, Vegetation.bake(gl, set.kinds, trees, set.open, onProgress).catch((e) => { B.delete(set); throw e; }));
    const baked = await B.get(set);
    return new Vegetation(world, renderer, trees, set, baked);
  }

  /** baked: the set's pictures (Vegetation.bake). */
  constructor(world, renderer, assets, set, baked) {
    this.world = world;
    this.set = set;
    this.kinds = set.kinds;
    this.widthOf = this.kinds.map((k) => set.width?.[k] ?? 1);
    this.nearOf = this.kinds.map((k) => set.near?.[k] ?? 1);
    this.fade = this.kinds.map(() => ({ value: new THREE.Vector2() }));
    this.setFade();
    this.renderer = renderer;
    this.trees = world.trees;
    this.assets = assets;
    this.uniforms = { uWarm: { value: world.map.damp ? 1 : 0 }, uTime: { value: 0 }, uSunDirW: { value: new THREE.Vector3(0, 1, 0) }, uSunColor: { value: new THREE.Color(1, 1, 1) }, uLod: { value: new THREE.Vector2() }, uSnowY: { value: set.snowed ? 1e6 : world.map.snowLine ?? 1e6 } };
    // (where the map stands in the open world, render/WorldView.js: the cards are placed in the world themselves)
    this.origin = { value: new THREE.Vector3() };
    if (world.H) this.uniforms.shade = shadeOf(world).uniforms;
    this.uniforms.origin = this.origin;
    this.lodAhead = new THREE.Vector2();             // (the near range's middle, from the camera: see AHEAD)
    this.group = new THREE.Group();
    renderer.scene.add(this.group);
    // which species each tree in the world is
    const T = this.trees, n = T.count;
    this.hidden = new Uint8Array(n);
    this.kindOf = new Uint8Array(n);
    const perKind = new Array(this.kinds.length).fill(0);
    for (let i = 0; i < n; i++) {
      const h = Math.sin(i * 91.7) * 43758.5453, r = h - Math.floor(h);
      const k = Math.min(this.kinds.length - 1, set.kindOf(T.type[i], T.h[i], r));
      this.kindOf[i] = k; perKind[k]++;
    }
    // near: the models (one instanced mesh per species and material, sharing the species' instance matrices)
    // each kind's models four times over: whole (near by) and without their twigs (further out), for the picture; and for
    // each shadow map, the near one (whole) and the wide one (with less yet). Those for the shadow maps are drawn into theirs
    // alone: none of them in the picture. pick: the trees gathered round the camera, nearest first (fill), which those
    // drawn are chosen from as it looks about (choose)
    this.near = this.kinds.map((name, k) => {
      const a = assets[name], cap = Math.max(1, Math.min(perKind[k], 2500));
      const mats = a.groups.map((gr) => treeMaterial(gr, this.uniforms, a.radius, false, set.crown?.[name] ?? 0.62, this.fade[k]));
      const models = (part, map = -1) => {
        let matrix = null, color = null;
        const B = { matrix: null, color: null, n: 0 };
        B.meshes = a.groups.map((gr, g) => {
          const m = new THREE.InstancedMesh(part ? lessGeometry(gr, part) : gr.geometry, mats[g], cap);
          if (!matrix) { matrix = m.instanceMatrix; matrix.setUsage(THREE.DynamicDrawUsage); color = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); }
          m.instanceMatrix = matrix;
          m.instanceColor = color;
          m.count = 0;
          m.visible = false;
          m.castShadow = map >= 0;
          m.receiveShadow = map < 0;
          m.frustumCulled = false;
          if (map >= 0) {
            m.frustumCulled = true; m.shadeOnly = true;           // (render/Unseen.js: not made ready for the picture at all)
            m.onBeforeShadow = (_r, _o, _c, shadowCamera) => { m.count = (shadowCamera.right < 40 ? 0 : 1) === map ? B.n : 0; };
            m.onAfterShadow = () => { m.count = 0; };
          }
          this.group.add(m);
          return m;
        });
        B.matrix = matrix; B.color = color;
        return B;
      };
      return { ...models(null), far: models('thin'), cast: [models(null, 0), models('cast', 1)], cap, radius: a.radius, pick: { n: 0, M: new Float32Array(0), C: null, S: null } };
    });
    this.bakeImpostors(baked);
    this.buildGrid();
    this.fillCards();
    this.lastFill = new THREE.Vector3(1e9, 0, 1e9);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(); this._p = new THREE.Vector3();
    this._c = new THREE.Color(); this._up = new THREE.Vector3(0, 1, 0);
  }

  /** The species' pictures (Vegetation.bake), and the cards that show them. */
  bakeImpostors(baked) {
    const { colorRT, normalRT } = baked;
    this.tiles = baked.tiles;
    this.impostorColor = colorRT; this.impostorNormal = normalRT;
    this.makeCards(colorRT, normalRT);
  }

  /**
   * Pictures of each species (kinds, their models: assets) from VIEWS bearings round it, colour with alpha and normals:
   * { colorRT, normalRT, tiles } (each species' column of the atlas). Every species' materials are made first and their
   * shaders (the few they share) compiled in the background where the browser can; drawn as they were made, each
   * species' own disposed after it, the shaders were compiled again for every species, at its first draw, the game
   * waiting on each: seconds held up as a map with another set of trees came in.
   */
  static async bake(gl, kinds, assets, open = {}, onProgress = null) {
    // (a picture 192 x 384 where the graphics card takes a texture tall enough for all the bearings, else 128 x 256)
    const TW = gl.capabilities.maxTextureSize >= 384 * VIEWS ? 192 : 128, TH = TW * 2;
    const N = kinds.length, W = TW * N, H = TH * VIEWS;
    const colorRT = new THREE.WebGLRenderTarget(W, H, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, samples: 0 });
    const normalRT = new THREE.WebGLRenderTarget(W, H, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    const passes = [
      { rt: colorRT, clear: [0.11, 0.14, 0.08], mat: (gr, a) => bakeColorMaterial(gr, a) },
      { rt: normalRT, clear: [0.5, 0.5, 1], mat: (gr, a) => bakeNormalMaterial(gr, open[a.name]) },
    ];
    // each pass's materials for each species' parts, and the scene of them all
    const mats = passes.map((pass) => kinds.map((name) => assets[name].groups.map((gr) => pass.mat(gr, assets[name]))));
    const light = () => new THREE.AmbientLight(0xffffff, 1);
    // their shaders compiled as the pictures will be drawn (into a picture, not tone-mapped), the game going on meanwhile
    const prevTarget = gl.getRenderTarget(), prevTone = gl.toneMapping;
    const ready = passes.map((pass, p) => {
      const all = new THREE.Scene();
      all.add(light());
      kinds.forEach((name, k) => assets[name].groups.forEach((gr, g) => all.add(new THREE.Mesh(gr.geometry, mats[p][k][g]))));
      gl.setRenderTarget(pass.rt);
      gl.toneMapping = THREE.NoToneMapping;
      const done = gl.compileAsync(all, new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10));
      gl.setRenderTarget(prevTarget);
      gl.toneMapping = prevTone;
      return done;
    });
    await Promise.all(ready).catch((e) => console.warn('tree pictures: shaders', e));
    // (what they are drawn with, on the card a few at a time: render/Textures.js)
    const pics = new Set(); for (const m of mats.flat(2)) for (const k in m) if (m[k]?.isTexture) pics.add(m[k]);
    await warmTextures(gl, pics, () => idle(6)).catch((e) => console.warn('tree pictures', e));
    // then the pictures, one at a time, each waited for: a set of trees from every side is a hundred and more, whole trees each at some 600
    // by 1,200. In one go, as a map came in while the game was being driven, it was more than a second's work for a laptop's graphics (eleven
    // drawn by the processor), nothing moving until it was done, and Windows takes the card away from a game that asks that much at once
    const scene = new THREE.Scene();
    scene.add(light());
    const tiles = [], clear = new THREE.Color();
    // (each picture taken SHARP times as large and shrunk into its place: every pixel as much tree as the tree covers of
    // it. Taken at its own size a pixel was all trunk or none, and a rainforest giant's slanting foot came out in steps)
    const SHARP = 3, quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { big: { value: null } }, depthTest: false, depthWrite: false,
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform sampler2D big; uniform vec2 at; void main() {
  ivec2 o = ivec2(gl_FragCoord.xy - at) * ${SHARP}; vec4 sum = vec4(0.0); vec3 plain = vec3(0.0);
  for (int i = 0; i < ${SHARP}; i++) for (int j = 0; j < ${SHARP}; j++) { vec4 c = texelFetch(big, o + ivec2(i, j), 0); sum += vec4(c.rgb * c.a, c.a); plain += c.rgb; }
  gl_FragColor = vec4(sum.a > 0.0 ? sum.rgb / sum.a : plain / ${(SHARP * SHARP).toFixed(1)}, sum.a / ${(SHARP * SHARP).toFixed(1)});
}`,
    }));
    quad.material.uniforms.at = { value: new THREE.Vector2() }; quad.frustumCulled = false;
    const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    /** A piece of it, the game's own drawing left as it was after. */
    const piece = async (colour, draw) => {
      const target = gl.getRenderTarget(), tone = gl.toneMapping, auto = gl.autoClear, alpha = gl.getClearAlpha(), shadows = gl.shadowMap.autoUpdate; gl.getClearColor(clear); const was = clear.clone();
      gl.autoClear = false; gl.toneMapping = THREE.NoToneMapping; gl.shadowMap.autoUpdate = false; gl.setClearColor(colour, 0);
      try { draw(); } finally { gl.setRenderTarget(target); gl.setClearColor(was, alpha); gl.autoClear = auto; gl.toneMapping = tone; gl.shadowMap.autoUpdate = shadows; }
      await settled(gl.getContext()); await idle(6);
    };
    for (const [p, pass] of passes.entries()) {
      const big = new THREE.WebGLRenderTarget(TW * SHARP, TH * SHARP, { colorSpace: pass.rt.texture.colorSpace, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      const back = new THREE.Color(...pass.clear), rt = pass.rt, last = kinds.length - 1;
      // (its smaller copies made once, by the last picture into it: a set for every picture was the most of the work)
      rt.texture.generateMipmaps = false;
      await piece(back, () => { gl.setRenderTarget(rt); gl.clear(true, true, true); });
      for (const [k, name] of kinds.entries()) {
        const a = assets[name], r = a.radius * 1.04, tree = new THREE.Group();
        const cam = new THREE.OrthographicCamera(-r, r, 1.01, -0.01, 0.1, 10);
        cam.updateProjectionMatrix();
        a.groups.forEach((gr, g) => tree.add(new THREE.Mesh(gr.geometry, mats[p][k][g])));
        // (bearing v: the camera at v / VIEWS of a turn round the model, from +z toward +x; a row of the atlas each)
        for (let v = 0; v < VIEWS; v++) {
          const b = v / VIEWS * Math.PI * 2;
          cam.position.set(5 * Math.sin(b), 0, 5 * Math.cos(b));
          cam.lookAt(0, 0, 0);
          await piece(back, () => {
            scene.add(tree);
            gl.setRenderTarget(big);
            gl.clear(true, true, true);
            gl.render(scene, cam);
            scene.remove(tree);
            // (the target's own viewport, in its pixels: the renderer's would be scaled by the screen's pixel ratio)
            quad.material.uniforms.big.value = big.texture; quad.material.uniforms.at.value.set(k * TW, v * TH);
            rt.viewport.set(k * TW, v * TH, TW, TH);
            rt.scissor.set(k * TW, v * TH, TW, TH);
            rt.scissorTest = true;
            if (k === last && v === VIEWS - 1) rt.texture.generateMipmaps = true;
            gl.setRenderTarget(rt);
            gl.render(quad, flat);
            rt.viewport.set(0, 0, rt.width, rt.height);
            rt.scissor.set(0, 0, rt.width, rt.height);
            rt.scissorTest = false;
          });
        }
        if (rt === colorRT) tiles[k] = { u0: k / N, u1: (k + 1) / N, r };
        onProgress?.((p * N + k + 1) / (passes.length * N));
      }
      big.dispose();
    }
    quad.geometry.dispose(); quad.material.dispose();
    // (the materials let go together, their shaders with them, once every picture is taken)
    for (const m of mats.flat(2)) m.dispose();
    return { colorRT, normalRT, tiles };
  }

  /** The cards: one per tree, showing its species' pictures. */
  makeCards(colorRT, normalRT) {
    // one card per tree, made once (fillCards): per-instance position, size, atlas tile, tint, the turn its model has,
    // and the range inside which its model stands in for it (0: none does, the card stays)
    const cap = this.trees.count;
    const corners = new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3), uvs = new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2), quad = new THREE.Uint16BufferAttribute([0, 1, 2, 0, 2, 3], 1);
    const list = (n) => new THREE.InstancedInterleavedBuffer(new Float32Array(cap * n), n, 1);
    this.impOffset = list(3); this.impSize = list(2); this.impTile = list(3); this.impYaw = list(1); this.impNear = list(1).setUsage(THREE.DynamicDrawUsage);   // (tile: u0, du, tint)
    // (on a big map by squares of it, each drawn only when it is in the picture: an 8 km map's 220,000 trees were all sent to
    // the card in every one, those behind you with them. One list for them all still; each square a stretch of it)
    const sections = this.cardSections().map(({ start, count, sphere, box }) => {
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', corners); g.setAttribute('uv', uvs); g.setIndex(quad);
      for (const [name, B] of [['aNear', this.impNear], ['aOffset', this.impOffset], ['aSize', this.impSize], ['aTile', this.impTile], ['aYaw', this.impYaw]]) g.setAttribute(name, new THREE.InterleavedBufferAttribute(B, B.stride, start * B.stride));
      g.instanceCount = 0; g.userData.count = count; g.boundingSphere = sphere || new THREE.Sphere(new THREE.Vector3(), 1e6); g.userData.cull = !!sphere; if (box) { g.boundingBox = box; g.userData.whole = true; } return g;
    });
    const mat = new THREE.MeshStandardMaterial({ map: colorRT.texture, alphaTest: 0.45, roughness: 0.85, metalness: 0 });
    mat.alphaToCoverage = true;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uNormalAtlas = { value: normalRT.texture };
      sh.uniforms.uLod = this.uniforms.uLod;
      sh.uniforms.uOrigin = this.origin; Object.assign(sh.uniforms, this.uniforms.shade || NO_SHADE);
      sh.uniforms.uSnowY = this.uniforms.uSnowY;
      sh.uniforms.uSunDirW = this.uniforms.uSunDirW;
      sh.uniforms.uSunColor = this.uniforms.uSunColor; sh.uniforms.uWarm = this.uniforms.uWarm;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
attribute vec3 aOffset;
attribute vec2 aSize;
attribute vec3 aTile;
attribute float aYaw;
uniform vec3 uOrigin;
attribute float aNear;
uniform vec2 uLod;
varying float vFade;
varying vec3 vRightW;
varying vec3 vToCamW;
varying float vView;
varying vec3 vTint;
varying vec4 vLeafP;
varying float vHigh;
varying float vSunlit;
${SHADE_GLSL}
${TREE_COLOR_GLSL}`)
        .replace('#include <uv_vertex>', `#include <uv_vertex>
#ifdef USE_MAP
  vMapUv = vec2(aTile.x + uv.x * aTile.y, uv.y);
#endif`)
        .replace('#include <beginnormal_vertex>', `vec3 objectNormal = vec3(0.0, 0.0, 1.0);`)
        .replace('#include <begin_vertex>', `
vec3 toCam = cameraPosition - (aOffset + uOrigin); toCam.y = 0.0;
toCam = normalize(toCam + vec3(1e-4, 0.0, 0.0));
vec3 rightW = vec3(toCam.z, 0.0, -toCam.x);
vRightW = rightW; vToCamW = toCam; vTint = treeColor(aYaw / 6.283, (aTile.z - 0.84) / 0.3);
// the camera's bearing on the tree in the model's own turn, in pictures (0 .. VIEWS)
vView = fract((atan(toCam.x, toCam.z) - aYaw) / 6.2831853) * ${VIEWS.toFixed(1)};
float dCam = length(aOffset.xz - uLod);
// (every tree a card, in a mirror's or the paint's picture of the woods, CARDS: how far off it is then from that picture's own camera)
bool cards = abs(uLod.x - ${CARDS.toFixed(1)}) < 1.0;
if (cards) dCam = length(aOffset.xz + uOrigin.xz - cameraPosition.xz);
// (where on the tree, in metres, each with an offset of its own; and across its crown and up it, -1 to 1)
vLeafP = vec4(position.x * aSize.x + aYaw * 31.0, position.y * aSize.y, position.x, position.y * 2.0 - 1.0);
vFade = aNear > 0.0 && !cards ? smoothstep(aNear * ${(1 - BAND).toFixed(3)}, aNear, dCam) : 1.0;
vHigh = aOffset.y + uOrigin.y + position.y * aSize.y;
vSunlit = sunReach(vHigh, aOffset.xz);
vec3 transformed = aOffset + uOrigin + rightW * position.x * aSize.x + vec3(0.0, position.y * aSize.y, 0.0);`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
uniform sampler2D uNormalAtlas;
varying float vSunlit;
uniform vec3 uSunDirW;
uniform vec3 uSunColor;
uniform float uWarm;
varying float vFade;
${IGN}
varying vec3 vRightW;
varying vec3 vToCamW;
varying float vView;
varying vec3 vTint;
varying vec4 vLeafP;
varying float vHigh;
uniform float uSnowY;
float lh(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float ln(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(lh(i), lh(i + vec2(1.0, 0.0)), f.x), mix(lh(i + vec2(0.0, 1.0)), lh(i + vec2(1.0, 1.0)), f.x), f.y); }`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
if (ign(gl_FragCoord.xy) < 1.0 - vFade) discard;
// the pictures from the two bearings either side of the camera's, blended as it turns, each by its cover (a leaf in one
// and sky in the other keeps the leaf's colour, at half its cover; picking one or the other pixel by pixel left the
// crowns dotted wherever the two differ)
float vLow = floor(vView), vW = vView - vLow;
// (never read past the picture's own edges: shrunk, each runs into the next one's in the sheet, and over a far spruce's tip hung the skirts of
// the one above it there, a dark dash in the sky over every treetop. shrunk: one pixel of its small copy, as a share of its height; a
// picture is twice as tall as wide)
float shrunk = max(max(fwidth(vLeafP.z) * 0.25, fwidth(vMapUv.y)), 1e-5), upIt = clamp(vMapUv.y, min(0.5, shrunk), max(0.5, 1.0 - shrunk));
vec2 uvA = vec2(vMapUv.x, (vLow + upIt) / ${VIEWS.toFixed(1)}), uvB = vec2(vMapUv.x, (mod(vLow + 1.0, ${VIEWS.toFixed(1)}) + upIt) / ${VIEWS.toFixed(1)});`)
        .replace('#include <map_fragment>', `vec4 tA = texture2D(map, uvA), tB = texture2D(map, uvB);
float across = fwidth(vLeafP.z) * 0.5; vec2 woodX = dFdx(vec2(vMapUv.x, vMapUv.y / ${VIEWS.toFixed(1)})) * 0.5, woodY = dFdy(vec2(vMapUv.x, vMapUv.y / ${VIEWS.toFixed(1)})) * 0.5;
float wA = tA.a * (1.0 - vW), wB = tB.a * vW;
float inside = clamp(((1.0 - abs(vLeafP.z)) * 0.5 / (2.0 * shrunk) - 0.5) * 2.0, 0.0, 1.0); wA *= inside; wB *= inside;
// (a little of both whatever their cover: where only the sharper copy below still shows wood, a trunk had single pixels of no colour at all, black)
diffuseColor *= vec4((tA.rgb * (wA + 0.002) + tB.rgb * (wB + 0.002)) / (wA + wB + 0.004), wA + wB);`)
        .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb *= vTint;
// the crown leaf by leaf, as the model's is: the picture's needles run together into solid pads as it shrinks, so the
// sky is let through them again (open: how much of it), in gaps a leaf or two across but no finer than the screen can
// show, each size giving way to the next as the tree recedes; and the leaves between them lighter and darker
vec4 nA = texture2D(uNormalAtlas, uvA), nB = texture2D(uNormalAtlas, uvB);
float cover = max(wA + wB, 1e-4), open = clamp(1.0 - (nA.a * (1.0 - vW) + nB.a * vW) / cover, 0.0, 0.5), leaf = smoothstep(0.01, 0.03, open), holes = smoothstep(0.05, 0.16, open);
float leafN = 0.5;
if (leaf > 0.0) {
  float px = max(length(fwidth(vLeafP.xy)), 1e-4), lod = max(0.0, log2(px * 1.5 / 0.14)), l0 = floor(lod);
  vec2 q0 = vLeafP.xy / (0.14 * exp2(l0));
  leafN = mix(ln(q0), ln(q0 * 0.5 + 17.3), lod - l0);
  // (far off, where a gap would be half a metre and more: thinned evenly)
  float even = smoothstep(0.25, 0.8, px), cut = 0.5 + (0.5 - open) * 0.62;
  diffuseColor.a *= mix(1.0, mix(1.0 - smoothstep(cut - 0.08, cut + 0.08, leafN), 1.0 - open * 0.8, even), holes);
  diffuseColor.rgb *= mix(1.0, mix(0.45 + 0.95 * ln(q0 + 41.7), 0.9, 0.6 * even), leaf);
}`)
        // (as much of the pixel as the leaves cover, not all or none of it)
        .replace('#include <alphatest_fragment>', `// (a trunk thinner than a pixel is kept, faint as it gets, and no wider than it is while it is thicker: cut off where the leaves are, an acacia's
// was gone at eighty metres and its crown hung in the air. Its wood from the nearer picture alone and one copy sharper: a picture is taken twice as
// fine up as across, so its small copies run twice as wide as they need, and with both pictures' boughs in it a fork was filled in to a black vase)
if (leaf < 1.0) {
  vec2 uvN = vW < 0.5 ? uvA : uvB; float wood = textureGrad(map, uvN, woodX, woodY).a * inside;
  float slim = 0.5 * min(1.0, 0.012 / max(across, 1e-5));
  diffuseColor.a = mix(smoothstep(slim * 0.8, slim * 1.5, wood), smoothstep(0.18, 0.72, diffuseColor.a), leaf);
} else diffuseColor.a = smoothstep(0.18, 0.72, diffuseColor.a);
if (diffuseColor.a < 0.12) discard;`)
        .replace('#include <normal_fragment_begin>', `
vec3 nT = normalize((nA.xyz * 2.0 - 1.0) * wA + (nB.xyz * 2.0 - 1.0) * wB + vec3(0.0, 0.0, 1e-4));
vec3 nW = normalize(vRightW * nT.x + vec3(0.0, 1.0, 0.0) * nT.y + vToCamW * nT.z);
vec3 normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
vec3 nonPerturbedNormal = normal;`)
        .replace('#include <normal_fragment_maps>', '')
        .replace('#include <lights_physical_fragment>', `{
  // above the snow line, snow lies on what looks up
  float hi = smoothstep(uSnowY - 12.0, uSnowY + 22.0, vHigh);
  if (hi > 0.0) { vec3 wn = inverseTransformDirection(normal, viewMatrix); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.78, 0.84), hi * smoothstep(0.25, 0.75, wn.y)); }
}
#include <lights_physical_fragment>`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{
  vec3 sunV = normalize((viewMatrix * vec4(uSunDirW, 0.0)).xyz);
  float back = pow(max(0.0, dot(normalize(vViewPosition), sunV)), 3.0);
  // (a crown shades itself, which a card can't: the sun on the side of it that faces the sun, little in its midst and
  // behind, broken from bough to bough)
  float lit = dot(vLeafP.zw * vec2(1.0, 0.8), vec2(dot(uSunDirW, vRightW), uSunDirW.y)) + 0.45 * dot(uSunDirW, vToCamW);
  reflectedLight.directDiffuse *= mix(1.0, mix(0.16, 0.85, smoothstep(-0.25, 0.8, lit + (leafN - 0.5) * 0.7)), leaf);
  // (and its trunk stands in the crown's shadow, as a model's does from the shadow map: without it every trunk showed
  // pale against the dark of the woods)
  reflectedLight.directDiffuse *= mix(0.55, 1.0, leaf);
  // (and a little of the sun whichever way it stands: through the leaves, as the model's; and round a trunk's edge and
  // up from the ground at its foot, which its picture is too small to show. Lit from behind, trunks were black)
  reflectedLight.directDiffuse *= vSunlit; reflectedLight.directSpecular *= vSunlit;
  reflectedLight.indirectDiffuse += diffuseColor.rgb * uSunColor * vSunlit * (back * 0.3 * mix(vec3(1.0), vec3(2.0, 1.7, 0.7), uWarm * leaf) + mix(vec3(0.1, 0.09, 0.075), vec3(0.1, 0.11, 0.06) * mix(vec3(1.0), vec3(1.8, 1.4, 0.65), uWarm), leaf));
  // (bark gives back the sky as its model does; a crown's leaves, turned every way, little of it)
  reflectedLight.indirectSpecular *= mix(0.9, 0.2, leaf); reflectedLight.directSpecular *= 0.35;
}`);
      // a modelMatrix-free world position: the cards are placed in world space
      // (a card wholly given way to its model, or past the far range, is put out of view, not drawn and discarded)
      sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `
vec4 mvPosition = viewMatrix * vec4(transformed, 1.0);
gl_Position = projectionMatrix * mvPosition;
if (vFade <= 0.0 || dCam > ${FAR.toFixed(1)}) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);`).replace('#include <worldpos_vertex>', `vec4 worldPosition = vec4(transformed, 1.0);`);
    };
    this.impostors = new THREE.Group();
    for (const g of sections) { const m = new THREE.Mesh(g, mat); m.frustumCulled = g.userData.cull; m.receiveShadow = false; m.castShadow = false; this.impostors.add(m); }
    this.group.add(this.impostors);
  }

  /** The trees in the order their cards are drawn (slot: each tree's place in the lists), and the stretches of it: a square kilometre each on a map of more than three, otherwise all in one. */
  cardSections() {
    const T = this.trees, n = T.count, half = this.world.half || 0, slot = this.slot = new Uint32Array(n); if (half < 1500 || !n) { for (let i = 0; i < n; i++) slot[i] = i; return [{ start: 0, count: n, sphere: null }]; }
    const SIDE = 1024, nx = Math.ceil(2 * half / SIDE), of = (i) => Math.min(nx - 1, Math.max(0, Math.floor((T.z[i] + half) / SIDE))) * nx + Math.min(nx - 1, Math.max(0, Math.floor((T.x[i] + half) / SIDE))), start = new Uint32Array(nx * nx + 1), box = new Map();
    for (let i = 0; i < n; i++) { const c = of(i); start[c + 1]++; let b = box.get(c); if (!b) box.set(c, (b = new THREE.Box3())); b.min.x = Math.min(b.min.x, T.x[i]); b.max.x = Math.max(b.max.x, T.x[i]); b.min.z = Math.min(b.min.z, T.z[i]); b.max.z = Math.max(b.max.z, T.z[i]); b.min.y = Math.min(b.min.y, T.y[i]); b.max.y = Math.max(b.max.y, T.y[i] + T.h[i] * 1.1); }
    for (let c = 0; c < nx * nx; c++) start[c + 1] += start[c]; const at = start.slice(0, nx * nx); for (let i = 0; i < n; i++) slot[i] = at[of(i)]++;
    return [...box].map(([c, b]) => ({ start: start[c], count: start[c + 1] - start[c], box: b.clone().expandByVector(new THREE.Vector3(12, 2, 12)), sphere: b.expandByScalar(16).getBoundingSphere(new THREE.Sphere()) }));
  }

  /** The trees by 32 m cell, to find the ones round the camera without going through them all. */
  buildGrid() {
    const T = this.trees, n = T.count;
    if (!n) { this.grid = null; return; }
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < n; i++) { x0 = Math.min(x0, T.x[i]); x1 = Math.max(x1, T.x[i]); z0 = Math.min(z0, T.z[i]); z1 = Math.max(z1, T.z[i]); }
    const nx = Math.floor((x1 - x0) / CELL) + 1, nz = Math.floor((z1 - z0) / CELL) + 1, cells = nx * nz;
    const start = new Uint32Array(cells + 1), cellOf = new Uint32Array(n), idx = new Uint32Array(n);
    for (let i = 0; i < n; i++) { const c = Math.floor((T.z[i] - z0) / CELL) * nx + Math.floor((T.x[i] - x0) / CELL); cellOf[i] = c; start[c + 1]++; }
    for (let c = 0; c < cells; c++) start[c + 1] += start[c];
    const at = start.slice(0, cells);
    for (let i = 0; i < n; i++) idx[at[cellOf[i]]++] = i;
    this.grid = { x0, z0, nx, nz, start, idx };
  }

  /** A tree's own random numbers (its turn and tint; its width), the same for its model and its card. */
  rand(i) {
    const h1 = Math.sin(i * 12.9898) * 43758.5453, h2 = Math.sin(i * 78.233) * 12543.123;
    return [h1 - Math.floor(h1), h2 - Math.floor(h2)];
  }

  /**
   * Every tree's card, once. Close to the camera the shader fades a card out as its model fades in (so the list never
   * changes as you drive); only a tree whose kind has run out of models keeps its card there (the overflow, fill).
   */
  fillCards() {
    const T = this.trees, n = T.count, K = this.kindOf;
    const off = this.impOffset.array, size = this.impSize.array, tile = this.impTile.array, yaw = this.impYaw.array;
    for (let i = 0; i < n; i++) {
      const k = K[i], [r1, r2] = this.rand(i), t = this.tiles[k], j = this.slot[i];
      const ht = T.h[i], wd = ht * (0.88 + r2 * 0.24) * this.widthOf[k];
      off[j * 3] = T.x[i]; off[j * 3 + 1] = T.y[i] - 0.12; off[j * 3 + 2] = T.z[i];
      size[j * 2] = t.r * wd; size[j * 2 + 1] = ht * 1.02;
      tile[j * 3] = t.u0; tile[j * 3 + 1] = t.u1 - t.u0; tile[j * 3 + 2] = 0.84 + r2 * 0.3;
      yaw[j] = r1 * 6.283;                                             // (as its model is turned: fill)
    }
    this.overflow = new Set();
    this.setCardNear();
    for (const m of this.impostors.children) m.geometry.instanceCount = m.geometry.userData.count;
    this.impOffset.needsUpdate = true; this.impSize.needsUpdate = true; this.impTile.needsUpdate = true; this.impYaw.needsUpdate = true;
    this.farCount = n;
  }

  /** Each card's range inside which its model stands in for it (none for the overflow). */
  setCardNear() {
    const n = this.trees.count, K = this.kindOf, a = this.impNear.array, r = this.nearOf.map((f) => NEAR * f), H = this.trees.h;
    const slot = this.slot; for (let i = 0; i < n; i++) a[slot[i]] = r[K[i]] * nearShare(H[i]);
    for (const i of this.overflow) a[slot[i]] = 0;
    this.impNear.needsUpdate = true;
  }

  /**
   * The trees round the near range's middle (cam) that are to be models: each kind's nearest, as many as it has models
   * for, in order from the camera itself (eye). Which of them are drawn: choose.
   */
  fill(cam, eye = cam) {
    const T = this.trees, K = this.kindOf, G = this.grid, nk = this.kinds.length;
    const m = this._m, q = this._q, s = this._s, p = this._p, c = this._c;
    const rOut = this.kinds.map((_, k) => (NEAR * this.nearOf[k] + MARGIN) ** 2);
    const cand = this._cand || (this._cand = this.kinds.map(() => []));
    for (const l of cand) l.length = 0;
    if (G) {
      const R = Math.sqrt(Math.max(...rOut));
      const i0 = Math.max(0, Math.floor((cam.x - R - G.x0) / CELL)), i1 = Math.min(G.nx - 1, Math.floor((cam.x + R - G.x0) / CELL));
      const k0 = Math.max(0, Math.floor((cam.z - R - G.z0) / CELL)), k1 = Math.min(G.nz - 1, Math.floor((cam.z + R - G.z0) / CELL));
      for (let kz = k0; kz <= k1; kz++) for (let ix = i0; ix <= i1; ix++) {
        const cl = kz * G.nx + ix;
        for (let e = G.start[cl]; e < G.start[cl + 1]; e++) {
          const i = G.idx[e], dx = T.x[i] - cam.x, dz = T.z[i] - cam.z, d2 = dx * dx + dz * dz, k = K[i];
          if (d2 < rOut[k] && !this.hidden[i] && (T.h[i] >= NEAR_H || d2 < (NEAR * this.nearOf[k] * nearShare(T.h[i]) + MARGIN) ** 2)) cand[k].push(d2, i);
        }
      }
    }
    const over = new Set();
    for (let k = 0; k < nk; k++) {
      const nkk = this.near[k], l = cand[k];
      let list = [];
      for (let e = 0; e < l.length; e += 2) list.push(l[e + 1]);
      if (list.length > nkk.cap) {
        // more trees of the kind about than it has models for: the nearest get them, the rest keep their cards
        const order = [];
        for (let e = 0; e < l.length; e += 2) order.push(e);
        order.sort((a, b) => l[a] - l[b]);
        list = order.map((e) => l[e + 1]);
        for (let j = nkk.cap; j < list.length; j++) over.add(list[j]);
        list.length = nkk.cap;
      }
      // (nearest the camera first: what stands behind them is hidden before it is drawn)
      const d2 = (i) => (T.x[i] - eye.x) ** 2 + (T.z[i] - eye.z) ** 2, P = nkk.pick;
      list = list.map((i) => [d2(i), i]).sort((a, b) => a[0] - b[0]);
      if (P.M.length < list.length * 16) { const size = Math.min(nkk.cap, Math.ceil(list.length * 1.3)); P.M = new Float32Array(size * 16); P.C = new Float32Array(size * 3); P.S = new Float32Array(size * 5); }
      P.n = list.length;
      list.forEach(([, i], j) => {
        const [r1, r2] = this.rand(i), ht = T.h[i], wd = ht * (0.88 + r2 * 0.24) * this.widthOf[k];
        q.setFromAxisAngle(this._up, r1 * 6.283);
        s.set(wd, ht, wd);
        p.set(T.x[i], T.y[i] - 0.12, T.z[i]);
        m.compose(p, q, s);
        m.toArray(P.M, j * 16);
        c.setRGB(...treeColor(r1, r2));
        c.toArray(P.C, j * 3);
        // (where it stands, how tall it is and how far its branches reach)
        P.S[j * 5] = p.x; P.S[j * 5 + 1] = p.y; P.S[j * 5 + 2] = p.z; P.S[j * 5 + 3] = ht; P.S[j * 5 + 4] = wd * nkk.radius;
      });
    }
    // the overflow's cards stay up close (and the ones no longer in it fade again)
    let changed = over.size !== this.overflow.size;
    if (!changed) for (const i of over) if (!this.overflow.has(i)) { changed = true; break; }
    if (changed) {
      const a = this.impNear.array;
      for (const i of this.overflow) a[this.slot[i]] = NEAR * this.nearOf[K[i]] * nearShare(T.h[i]);
      for (const i of over) a[this.slot[i]] = 0;
      this.overflow = over;
      this.impNear.needsUpdate = true;
    }
    this.nearCount = this.near.reduce((n, nkk) => n + nkk.pick.n, 0);
    this.lookAt = null;
  }

  /**
   * Of the trees gathered, those the camera sees, whole near by and without their twigs further out; and those whose
   * shadow can fall in each shadow map. All of them were drawn before, whichever way the camera looked, and twice more
   * for the shadows, 85 m round: in thick woods nine million of the eleven million triangles of a frame.
   */
  choose(camera) {
    const cam = camera.position, Q = camera.quaternion, L = this.lookAt, sun = this.renderer.sun, D = this.uniforms.uSunDirW.value, O = this.origin.value;
    const f = sun ? sun.target.position : cam, fx = sun ? f.x - O.x : f.x, fz = sun ? f.z - O.z : f.z, P = camera.projectionMatrix.elements;
    if (L && Math.abs(cam.x - L[0]) + Math.abs(cam.y - L[1]) + Math.abs(cam.z - L[2]) < LOOK_M && Math.abs(Q.x * L[3] + Q.y * L[4] + Q.z * L[5] + Q.w * L[6]) > 1 - LOOK_TURN * LOOK_TURN / 8
      && Math.abs(fx - L[7]) + Math.abs(f.y - L[8]) + Math.abs(fz - L[9]) < LOOK_M && D.x * L[10] + D.y * L[11] + D.z * L[12] > 0.99995 && P[0] === L[13] && P[5] === L[14]) return;
    this.lookAt = [cam.x, cam.y, cam.z, Q.x, Q.y, Q.z, Q.w, fx, f.y, fz, D.x, D.y, D.z, P[0], P[5]];
    // the four sides of the view (through the camera, facing in) and the plane it stands in
    const F = this._sides || (this._sides = new Float64Array(15)), v = this._p, sx = Math.hypot(P[0], 1), sy = Math.hypot(P[5], 1);
    [[P[0] / sx, 0, -1 / sx], [-P[0] / sx, 0, -1 / sx], [0, P[5] / sy, -1 / sy], [0, -P[5] / sy, -1 / sy], [0, 0, -1]].forEach((n, i) => { v.set(...n).applyQuaternion(Q); F[i * 3] = v.x; F[i * 3 + 1] = v.y; F[i * 3 + 2] = v.z; });
    // the shadow maps' own frame: across and up as the sun sees it (three.js's lookAt)
    const rl = Math.hypot(D.x, D.z) || 1, rx = D.z / rl, rz = -D.x / rl, ux = D.y * rz, uy = D.z * rx - D.x * rz, uz = -D.y * rx;
    // (and where a map's still shadows are kept, all that cast into it do, whichever way the camera looks: render/StillShade.js)
    const behind = this.uniforms.uTime.value - (this.mirrorAt ?? -9) < 1, R0 = this.renderer.still, all = [behind || !!R0?.has(this.renderer.sunNear), behind || !!R0?.has(this.renderer.sun)];
    for (const nkk of this.near) {
      const K = nkk.pick, S = K.S, whole = nkk, thin = nkk.far, [close, wide] = nkk.cast;
      let a = 0, b = 0, c0 = 0, c1 = 0;
      const put = (B, j, at) => { const M = B.matrix.array, C = B.color.array, o = at * 16, q = j * 16; for (let e = 0; e < 16; e++) M[o + e] = K.M[q + e]; C[at * 3] = K.C[j * 3]; C[at * 3 + 1] = K.C[j * 3 + 1]; C[at * 3 + 2] = K.C[j * 3 + 2]; };
      for (let j = 0; j < K.n; j++) {
        const x = S[j * 5], y = S[j * 5 + 1], z = S[j * 5 + 2], h = S[j * 5 + 3], w = S[j * 5 + 4];
        const dx = x - cam.x, dy = y + h * 0.5 - cam.y, dz = z - cam.z, d = Math.hypot(dx, dz), R = Math.hypot(h * 0.5, w) + LOOK_M + d * LOOK_TURN;
        let seen = true;
        for (let i = 0; i < 15 && seen; i += 3) seen = dx * F[i] + dy * F[i + 1] + dz * F[i + 2] > -R;
        if (seen) { if (d < WHOLE) put(whole, j, a++); else put(thin, j, b++); }
        if (d > SHADOW_R || !sun) continue;
        // (a shadow is seen only where the camera looks: the tree and the end of its shadow on the ground, falling away
        // from it a good way, both off the same side of the view, so is all between. But a mirror looks behind)
        let off = false;
        if (!seen && !(all[0] && all[1])) {
          const reach = (h / Math.max(0.2, D.y)) * 1.5 + 6, ex = dx - D.x * reach, ey = dy - D.y * reach, ez = dz - D.z * reach;
          for (let i = 0; i < 15 && !off; i += 3) off = dx * F[i] + dy * F[i + 1] + dz * F[i + 2] < -R && ex * F[i] + ey * F[i + 1] + ez * F[i + 2] < -R;
          if (off && !all[0] && !all[1]) continue;
        }
        const px = x - fx, py = y - f.y, pz = z - fz, across = Math.abs(px * rx + pz * rz) - w - LOOK_M, foot = px * ux + py * uy + pz * uz, top = foot + h * uy;
        for (let i = 0; i < 2; i++) if ((!off || all[i]) && across < SHADOW_HALF[i] && foot - w - LOOK_M < SHADOW_HALF[i] && top + w + LOOK_M > -SHADOW_HALF[i]) { if (i) put(wide, j, c1++); else put(close, j, c0++); }
      }
      for (const [B, n, cast] of [[whole, a], [thin, b], [close, c0, 1], [wide, c1, 1]]) {
        B.n = n;
        // (none: not drawn at all, a draw saved; and a shadow map's own drawn into it alone: none in the picture)
        for (const mesh of B.meshes) { mesh.count = cast ? 0 : n; mesh.visible = n > 0; }
        if (!n) continue;
        // (only what is used goes up to the graphics card: a kind's whole buffer is thousands of trees)
        B.matrix.clearUpdateRanges(); B.matrix.addUpdateRange(0, n * 16); B.matrix.needsUpdate = true;
        B.color.clearUpdateRanges(); B.color.addUpdateRange(0, n * 3); B.color.needsUpdate = true;
      }
    }
  }

  /** A broken tree off the map: no card, no model (it is drawn falling and fallen by render/BreakView.js). */
  hideTree(i) {
    if (this.hidden[i]) return;
    this.hidden[i] = 1;
    const j = this.slot[i]; this.impSize.array[j * 2] = 0; this.impSize.array[j * 2 + 1] = 0;
    this.cardsDirty = true;
    this.lastFill.set(1e9, 0, 1e9);
  }

  /** How tree i stands, as its model is drawn: { kind, x, y, z, ht, wd, yaw, tint, color }. */
  treePose(i) {
    const T = this.trees, k = this.kindOf[i], [r1, r2] = this.rand(i), ht = T.h[i];
    return { kind: k, x: T.x[i], y: T.y[i] - 0.12, z: T.z[i], ht, wd: ht * (0.88 + r2 * 0.24) * this.widthOf[k], yaw: r1 * 6.283, tint: 0.84 + r2 * 0.3, color: treeColor(r1, r2) };
  }

  /** The kind there are most of. */
  get commonest() { const n = this.kinds.map(() => 0); for (const k of this.kindOf) n[k]++; return n.indexOf(Math.max(...n)); }

  /** Instanced models of a species for the fallen trees (no wind, no fading out): { meshes, matrix, color, cap }. */
  fallenOf(k, cap = 24) {
    this.fallen ||= [];
    if (this.fallen[k]) return this.fallen[k];
    const a = this.assets[this.kinds[k]];
    let matrix = null, color = null;
    const meshes = a.groups.map((gr) => {
      const m = new THREE.InstancedMesh(gr.geometry, treeMaterial(gr, this.uniforms, a.radius, true, this.set.crown?.[this.kinds[k]] ?? 0.62, null), cap);
      if (!matrix) { matrix = m.instanceMatrix; matrix.setUsage(THREE.DynamicDrawUsage); color = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); }
      m.instanceMatrix = matrix; m.instanceColor = color;
      m.count = 0; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
      this.group.add(m);
      return m;
    });
    return (this.fallen[k] = { meshes, matrix, color, cap });
  }

  /**
   * Out of the camera's range (an open-world map it has driven away from: render/WorldView.js): no models, every tree
   * its card again, until update is called once more.
   */
  rest() {
    if (this.resting) return;
    this.resting = true;
    for (const nkk of this.near) { nkk.pick.n = 0; for (const B of [nkk, nkk.far, ...nkk.cast]) { B.n = 0; for (const m of B.meshes) { m.count = 0; m.visible = false; } } }
    this.nearCount = 0;
    this.lookAt = null;
    this.uniforms.uLod.value.set(1e9, 1e9);
    this.lastFill.set(1e9, 0, 1e9);
  }

  update(camera, dt) {
    this.resting = false;
    this.uniforms.uTime.value += dt;
    if (this.cardsDirty) { this.cardsDirty = false; this.impSize.needsUpdate = true; }
    const r = this.renderer;
    if (r.sun) {
      // the light the shadows come from: the sun, or the moon after dusk
      this.uniforms.uSunDirW.value.subVectors(r.sun.position, r.sun.target.position).normalize();
      this.uniforms.uSunColor.value.copy(r.sun.color).multiplyScalar(Math.min(1.2, r.sun.intensity * 0.35));
    }
    // the near range's middle: ahead of the camera the way it looks (on the level), swinging round with the view
    const cam = camera.position, d = camera.getWorldDirection(this._dir || (this._dir = new THREE.Vector3()));
    const h = Math.hypot(d.x, d.z), k = h > 0.2 ? AHEAD * NEAR / h : 0, a = this.lodAhead;
    a.x += (d.x * k - a.x) * Math.min(1, dt * 2); a.y += (d.z * k - a.y) * Math.min(1, dt * 2);
    const c = this.uniforms.uLod.value.set(cam.x + a.x, cam.z + a.y);
    if (Math.hypot(c.x - this.lastFill.x, c.y - this.lastFill.z) > 12) {
      this.fill({ x: c.x, z: c.y }, { x: cam.x, z: cam.z });
      this.lastFill.set(c.x, 0, c.y);
    }
    this.choose(camera);
  }

  setShadows(on) { for (const nk of this.near) for (const B of nk.cast) for (const m of B.meshes) m.castShadow = on; }

  /**
   * Every tree its card for a moment (on), and back (off): for a mirror's picture, too small to tell a card from the
   * model, and the models (every near tree, drawn whichever way the mirror looks) not drawn into it at all.
   */
  cardsOnly(on) {
    if (on) {
      if (this.shownModels) return;
      this.lodWas = (this.lodWas || new THREE.Vector2()).copy(this.uniforms.uLod.value);
      this.uniforms.uLod.value.set(CARDS, CARDS);
      this.shownModels = [];
      for (const nkk of this.near) for (const m of [...nkk.meshes, ...nkk.far.meshes]) if (m.visible) { m.visible = false; this.shownModels.push(m); }
    } else if (this.shownModels) {
      this.uniforms.uLod.value.copy(this.lodWas);
      for (const m of this.shownModels) m.visible = true;
      this.shownModels = null;
    }
  }

  /** A mirror's picture has just been drawn: it shows the ground behind the camera, and the shadows on it (choose). */
  mirrored() { if (this.uniforms.uTime.value - (this.mirrorAt ?? -9) >= 1) this.lookAt = null; this.mirrorAt = this.uniforms.uTime.value; }

  /** Where the map stands in the open world (its group is placed there; its cards are placed here). */
  setOrigin(x, z) { this.origin.value.set(x, 0, z); }

  /** How far out trees are drawn in full ('max' 720: 320 m, 'ultra' 440: 200 m, 'high' 340: 160 m, 'medium' 240: 60 m, 'low' 150: 38 m, as the game passes it; 'low' looked at from high up, 100: 22 m). */
  setDetailRange(mid) { NEAR = mid >= 700 ? 320 : mid >= 400 ? 200 : mid >= 300 ? 160 : mid >= 200 ? 60 : mid >= 120 ? 38 : 22; WHOLE = mid >= 300 ? 45 : mid >= 200 ? 28 : mid >= 120 ? 15 : 6; this.lookAt = null; this.setFade(); this.setCardNear(); this.lastFill.set(1e9, 0, 1e9); }

  /** Each kind's band where its model gives way to its picture. */
  setFade() { this.kinds.forEach((_, k) => { const d = NEAR * this.nearOf[k]; this.fade[k].value.set(d * (1 - BAND), d); }); }
}

export async function preview(world, r) { const v = await Vegetation.create(world, r); v.update(r.camera, 0); return v; }
