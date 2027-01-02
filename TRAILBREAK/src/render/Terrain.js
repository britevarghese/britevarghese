// Terrain rendering: a quadtree of square patches, each a 32 x 32 grid of quads. Patches near the camera are small
// (16 m, 0.5 m between vertices, fine enough to show ruts), far ones are large; past the map's edge the patches
// follow the far landform out to the horizon. Patches are built on demand (a few per frame), cached, and rebuilt
// where tyres have pressed ruts into the ground. Skirts hide the cracks between patches of different sizes.
//
// Ground: close up, photo-scanned textures of each kind of ground (render/Ground.js), one layer per cell of the map
// (1 m; a big map's bigger: a texture the shader reads), blended between cells by their height maps so stones stand proud of the mud and
// grass grows over the edge of a trail; steep ground is textured from the side. Each vertex carries a tint for the
// colour of the land (lush or dry grass, alpine, wet by the water, worn ruts). Far away the textures fade into the
// vertex colour: each layer's average colour times the tint, baked once into a 2 m colour grid with mip levels so
// distant patches show the average colour of the ground they cover.
//
// Wet ground: mud is always wet (wetter in places), darker and glossy with it; the ruts pressed into it are wetter
// still, and in the deep ones water stands, filling the hollows of the ground's relief first: flat, dark and shiny,
// mirroring the sky. Where there are ruts close to the camera the patches go finer (8 m, a vertex every 25 cm, the
// ruts' own grid), so each rut has its walls and its floor.

import * as THREE from 'three';
import { HASH21 } from './ShaderHash.js';
import { SURFACE } from '../physics/Surfaces.js';
import { MudSkin, SKIN_SPAN, SKIN_CELL } from '../world/MudSkin.js';
import { MudMap, MUD_UNIFORMS, MUD_GLSL } from './MudMap.js';
import { WornTracks, GAUGE, RUT, VERGE_OUT, RIPPLE, RIPPLE_H } from '../world/Worn.js';
import { BEDROCK_GLSL, tn } from '../world/Bedrock.js';
import { vnoise } from '../world/Noise.js';
import { TEA_ROW, TEA_RANGE } from './Tea.js';
import { CRACK_GLSL } from './Ice.js';
import { TRACK_UNIFORMS, TRACK_GLSL, LUG } from './TrackMap.js';
import { BLADES } from './Grass.js';
import { WEATHER_UNIFORMS } from './Weather.js';
import { LIGHT_DIR, SKY_GAIN } from './Sky.js';
import { MIRROR, MIRROR_GLSL } from './Reflect.js';
import { shadeOf, SHADE_GLSL } from './LandShade.js';
import { atLeast } from '../game/Quality.js';
import { idle } from '../core/Idle.js';

// The ground's points put where the ruts are this moment (render/MudMap.js), in place of where they were when the patch was made (rut.x); and the shadow it
// casts by the same.
const LIVE_GLSL = `{ vec2 q = (modelMatrix * vec4(position, 1.0)).xz; float k = mudIn(q); if (k > 0.0) transformed.y += (rut.x - mudSoft(q)) * k; }`;
const LIVE_DEPTH = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
LIVE_DEPTH.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, MUD_UNIFORMS); sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 rut;\n${MUD_GLSL}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${LIVE_GLSL}`); };
LIVE_DEPTH.customProgramCacheKey = () => 'terrain by its live ruts';

/** Whether the ground's shader is made with depth in it from the start (main.js: on a computer that may draw 'max'; elsewhere only once 'max' is picked). */
export const RELIEF = { on: false, mirror: false };
/** How deep each ground's own relief goes (m), for that. */
const DEEP = { gravel: 0.04, pebbles: 0.055, rock: 0.07, dirt: 0.04, forest: 0.035, mud: 0.03, grass: 0.025, sand: 0.014, snow: 0.012, ice: 0.004, road: 0.007, cliff: 0, crag: 0 };

const GRID = 32;
const V = GRID + 1;
// m in from an open edge of a map's square that the far land is still drawn (sunk under the map's ground: holeSink)
const HOLE_BAND = 12;
// m: no patch of the far land along a map's edge larger than this (its points 16 m apart): with them 64 m apart it went across a dip in a ridge there as a
// bridge does, the sky under it
const EDGE_SIZE = 512, EDGE_FAR = 2600;
const ROOT = 8192;              // (a 2 km map's quadtree: the map and the far land round it; a big map's is wider)
const MIN = 16;
const FINE = 8, FINEST = 4;     // (rutted ground close up: a point every 25 cm; and round the ruts themselves one to each of their cells)
const SPLIT_DEFAULT = 2.1;
const MAX_CACHE = 700;
// (the points round one a few metres off, to find the water's edge by: x, z pairs, made once, not at every vertex)
const SHORE = [2.5, 0, -2.5, 0, 0, 2.5, 0, -2.5, 5, 0, -5, 0, 0, 5, 0, -5];
// (and round mud: the earth beside it damp, a metre and a half and three off, the nearer the wetter)
const FRINGE = [1.5, 0, -1.5, 0, 0, 1.5, 0, -1.5, 3, 0, -3, 0, 0, 3, 0, -3];
const RUT_BUDGET = 2;           // patches with fresh ruts rebuilt a frame (the longest waiting first)
// (in the live picture of the ruts, render/MudMap.js, the graphics card draws them as they are: a patch there is made again once no tyre has pressed it for
// so many frames, one in so many: for its colours, and to be as it should when the truck has gone on)
const RUT_REST = 40, RUT_TURN = 6;
const POOL = 48;                // sets of a patch's vertex arrays kept for the next patches (arrays)

// (the patches built a frame, across every terrain drawn, by time: as many as fit in the few ms beginTerrainFrame gives,
// and at least one; a patch the ground can't be drawn without is built whatever it costs. A frame that built a patch of
// fine ground cost tens of ms each, several a frame driving fast: the game stuttered)
let buildUntil = Infinity, builtThisFrame = 0;
// ms a frame the far land has for what a map newly come in has made stale (TerrainRenderer.mend)
const MEND_MS = 2;
/**
 * The far land under a map's square, sunk below the map's own ground (the more the further in): it is drawn a little way in from the square's edge where
 * nothing lies beyond it (HOLE_BAND, the shader), so that where the map's ground and the far land each leave a pixel to the other along the edge (on a
 * crest seen from afar, by a hair either side of the line), it shows the land, not the sky. By the graphics card, so that it is so from the moment the map
 * comes in: made into the patches, it was not until each was made again, and its old surface hung in the sky over the map's edge.
 */
const SINK_GLSL = (n) => `for (int i = 0; i < ${n}; i++) { vec4 h = uHoles[i]; vec2 q = (modelMatrix * vec4(position, 1.0)).xz; if (q.x > h.x && q.x < h.z && q.y > h.y && q.y < h.w) transformed.y -= 0.5 + 1.5 * min(min(q.x - h.x, h.z - q.x), min(q.y - h.y, h.w - q.y)); }`;
export function beginTerrainFrame(ms) { buildUntil = performance.now() + ms; builtThisFrame = 0; }
const mayBuild = () => builtThisFrame === 0 || performance.now() < buildUntil;
const timeLeft = () => performance.now() < buildUntil;

// Which texture layer each surface shows (grass under the trees shows the forest floor). Colours for when the
// textures could not be loaded.
const LAYER_OF = {
  [SURFACE.GRASS]: 'grass', [SURFACE.DIRT]: 'dirt', [SURFACE.GRAVEL]: 'gravel', [SURFACE.ROCK]: 'rock', [SURFACE.MUD]: 'mud',
  [SURFACE.SAND]: 'sand', [SURFACE.SNOW]: 'snow', [SURFACE.ROAD]: 'road', [SURFACE.RIVERBED]: 'pebbles', [SURFACE.ICE]: 'ice',
  [SURFACE.TEA]: 'tea',
};
// a map without a layer of its own for a ground shows another
const FALLBACK = { road: 'gravel', tea: 'forest', forest: 'grass', ice: 'snow', snow: 'rock' };
const PLAIN = {
  grass: 0x6f8c3c, forest: 0x4f4430, dirt: 0x8d7454, gravel: 0x958b7c, rock: 0x8a857d, mud: 0x5e4a33, sand: 0xc8b088,
  snow: 0xeef1f4, ice: 0x7f97a0, pebbles: 0x5f5946, tea: 0x3a6420,
};
// how a tyre's track shows in each kind of ground (render/TrackMap.js): how much darker it is pressed, how deep its
// walls and the tread's lugs are printed (m), how much smoother it is left (pressed mud shines), and how much it is
// crushed grass (browner, not just darker)
const TRACK_LOOK = {
  grass: [0.42, 0.012, 0, 1], forest: [0.4, 0.018, 0, 0.5], dirt: [0.36, 0.027, 0.15, 0], gravel: [0.2, 0.008, 0, 0],
  mud: [0.42, 0.042, 0.45, 0], sand: [0.16, 0.02, 0, 0], snow: [0.17, 0.05, 0.3, 0], pebbles: [0.2, 0.004, 0, 0],
  tea: [0.3, 0.008, 0, 0.5],
  // (rock and road take no print, only the mud a tyre carries out of a mud hole)
  rock: [0.3, 0.003, 0, 0], road: [0.35, 0.002, 0, 0],
  // (ice: scratched white, a hair deep)
  ice: [-0.12, 0.001, 0, 0],
};
const RUT_FULL = 0.6;           // m: a rut so deep is all of vWet.w
// how wet each ground is (0 to 1): mud always, the riverbed's silt a little
const WET = { [SURFACE.MUD]: 0.5, [SURFACE.RIVERBED]: 0.3 };
// loose earth, gravel and sand are blown and washed into one another, metres of it either side of where one gives way to
// the next, and a mud hole is damp round its rim: how much of its neighbours' colour each kind of bare ground takes near
// its edge (bareTones; one kind stopped at the next within the grid's metre, as if cut out of paper)
const BLEED = { dirt: 1, gravel: 1, sand: 1, pebbles: 0.8, mud: 0.45, rock: 0.45 };
// (the open world: how far into a stretch its land's colour comes round to its neighbour's at their seam)
const SEAM_BAND = 160;
// tints of the grass: lush hollows, dry knolls, thin alpine turf
const LUSH = [0.78, 0.93, 0.8], DRY = [1.5, 1.24, 1.3], ALPINE = [1.22, 1.08, 1.15];

function srgbToLinear(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
const lin = (hex) => [srgbToLinear(((hex >> 16) & 255) / 255), srgbToLinear(((hex >> 8) & 255) / 255), srgbToLinear((hex & 255) / 255)];

// shared index buffer: grid + skirt
function makeIndex() {
  const idx = [];
  for (let k = 0; k < GRID; k++) for (let i = 0; i < GRID; i++) {
    const a = k * V + i, b = a + 1, c = a + V, d = c + 1;
    if ((i + k) & 1) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b);
  }
  // skirt: 4 edges, each V vertices, stored after the grid
  const base = V * V;
  const edge = (e, gi) => base + e * V + gi;
  const edges = [
    (t) => t,                       // top row (k = 0)
    (t) => GRID * V + t,            // bottom row
    (t) => t * V,                   // left column
    (t) => t * V + GRID,            // right column
  ];
  for (let e = 0; e < 4; e++) {
    for (let t = 0; t < GRID; t++) {
      const a = edges[e](t), b = edges[e](t + 1), a2 = edge(e, t), b2 = edge(e, t + 1);
      idx.push(a, a2, b, b, a2, b2, a, b, a2, b, b2, a2);   // both windings: skirts seen from either side
    }
  }
  return new THREE.BufferAttribute(new Uint16Array(idx), 1);
}

export class TerrainRenderer {
  /**
   * ground: the loaded textures (render/Ground.js), or null to colour the ground without them. In the open world
   * (render/WorldView.js) a map's terrain stands in a group at its centre (centre: [x, z]) and draws only its own square
   * (clip); and one more draws the far land all round them (far), leaving their squares (holes: [[x0, z0, x1, z1]]).
   */
  constructor(world, scene, { onProgress, ground = null, centre = [0, 0], clip = false, far = false, holes = [], defer = false, blend = null, beyond = null, match = [] } = {}) {
    this.world = world;
    this.scene = scene;
    this.ground = ground;
    this.half = world.half; this.res = world.res;
    this.root = far ? 65536 : world.half > 1024 ? 32768 : ROOT;
    this.centre = centre; this.clip = clip; this.far = far; this.holes = holes;
    // (the open world: the ground drawn past a map's edge, its neighbour's or the far land's, so the slope of the
    // ground at the edge, and its shading, is the same on both sides of the seam)
    this.beyond = beyond;
    // (and a stretch's colour of the land brought to its neighbours' at their seams: [{ side, toneAt(x, z, out) }], the
    // neighbour's kind of ground and tint at a point in this one's coordinates, colourFix)
    this.match = match;
    // (the open world: a stretch's ground textures giving way to its neighbour's set towards their seam, so both sides
    // of it are textured alike: { ground, side, band })
    this.blend = ground && blend?.ground ? blend : null;
    this.snowLine = world.map.snowLine ?? 1e6;                // (no snow on a tropical map)
    this.litter = world.map.litter;                            // how much each type of tree carpets the ground
    // (how far the tint over the textures goes: twice their colour, or a map's own range, its fields' yellow mustard
    // four times the grass's red)
    this.tintK = world.map.tintRange ?? 2;
    this.layers = ground ? ground.layers : Object.keys(PLAIN).map((name) => ({ name, avg: lin(PLAIN[name]), rough: 0.95 }));
    this.layerIndex = {};
    this.layers.forEach((l, i) => { this.layerIndex[l.name] = i; });
    this.group = new THREE.Group();
    this.group.name = 'terrain';
    scene.add(this.group);
    this.index = makeIndex();
    this.cache = new Map();
    this.frame = 0;
    // (a map coming into the open world while the game runs: its colours a slice at a time, `ready`)
    if (!defer) { this.buildColors(onProgress); this.material = this.makeMaterial(); }
    this.shadows = true;
    this.tmpH = new Float32Array((V + 2) * (V + 2));
    this.tmpD = new Float32Array(V * V);
    this.tmpE = new Float32Array((V + 6) * (V + 6));
    this.tmpR = new Float32Array((V + 2) * (V + 2));
    this.tmpQ = new Float32Array((V + 2) * (V + 2) * 5);
    this.tmpP = new Float32Array((V + 2) * (V + 2));
    // (the patches with no worn track on them: one attribute between them all, off any track)
    this.noRut = new THREE.BufferAttribute(new Float32Array((V * V + 4 * V) * 3), 3);
    this.noTrk = new THREE.BufferAttribute(new Float32Array((V * V + 4 * V) * 4).fill(9), 4);
    this.budget = 6;
    this.split = SPLIT_DEFAULT;
    this.fine = true; this.finest = 18;      // (m: how near the camera the ground is at its finest, round the ruts)
  }

  makeMaterial() {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
    const G = this.ground, w = this.world;
    const uniforms = {};
    if (G) {
      const splat = new THREE.DataTexture(this.splat, w.N, w.N, THREE.RedFormat, THREE.UnsignedByteType);
      splat.magFilter = splat.minFilter = THREE.NearestFilter;
      splat.generateMipmaps = false;
      splat.unpackAlignment = 1;
      splat.needsUpdate = true;
      this.splatTex = splat;
      // the shade the trees throw past the shadow maps' reach (a tree out there is a picture, which casts none)
      const C = this.crowns, shade = new THREE.DataTexture(C.data, C.n, C.n, THREE.RedFormat, THREE.UnsignedByteType);
      shade.magFilter = shade.minFilter = THREE.LinearFilter;
      shade.unpackAlignment = 1;
      shade.needsUpdate = true;
      this.shadeTex = shade; this.crowns = null;
      // (the bare ground's colour round about, bareTones; the far land has none)
      const tone = this.bare || { n: 1, data: new Uint8Array(4) }, bare = new THREE.DataTexture(tone.data, tone.n, tone.n, THREE.RGBAFormat, THREE.UnsignedByteType);
      bare.magFilter = bare.minFilter = THREE.LinearFilter; bare.needsUpdate = true;
      this.bareTex = bare; this.bare = null;
      // (and the shade of the land itself: render/LandShade.js)
      if (!this.far && w.H) Object.assign(uniforms, shadeOf(w).uniforms);
      Object.assign(uniforms, {
        uGC: { value: G.color }, uGN: { value: G.normal }, uSplat: { value: splat },
        uLay: { value: this.layers.map((l) => new THREE.Vector4(1 / l.size, l.rough, l.heightW, DEEP[l.name] ?? 0.02)) },
        uDeep: { value: 0 }, ...MIRROR,
        uGain: { value: this.layers.map((l) => new THREE.Vector3(...l.gain)) },
        uBare: { value: bare }, uBareK: { value: 1 / (tone.n * 4 * this.res) },
        uAvgB: { value: this.layers.map((l) => new THREE.Vector4(...l.avg, BLEED[l.name] || 0)) },
        uShade: { value: shade }, uShadeK: { value: new THREE.Vector2(1 / (2 * this.res), 1 / C.n) }, uLightD: LIGHT_DIR, uSkyGain: SKY_GAIN,
        uSplatO: { value: new THREE.Vector2(w.origin, w.origin) }, uSplatN: { value: w.N }, uSplatRes: { value: w.res }, uMapHalf: { value: this.half },
        uCentre: { value: new THREE.Vector2(...this.centre) },
        uFarIds: { value: new THREE.Vector4(...this.farIds()) }, uTexFar: { value: 320 }, uIds: { value: new THREE.Vector3(this.layerIndex.grass, this.layerIndex.rock, this.layerIndex.snow ?? this.layerIndex.rock) },
        // (loose sand is one even colour over its scan's: its own, the great desert's paler and brighter)
        uSandEven: { value: new THREE.Vector3(...(G.map === 'desert' ? [0.52, 0.355, 0.2] : (this.layers[this.layerIndex.sand]?.avg || [0, 0, 0]).map((v) => v * 1.04))) },
        uSnowLine: { value: this.snowLine + 40 }, uIce: { value: this.layerIndex.ice ?? -1 }, uSnow: { value: this.layerIndex.snow ?? -1 }, uSand: { value: w.map.loose === SURFACE.SAND ? this.layerIndex.sand ?? -1 : -1 }, uWindDir: { value: new THREE.Vector2(...(w.map.windDir || [0.86, 0.51])) }, uRelief: { value: 1 }, uTileVar: { value: 1 },
        uTea: { value: this.layerIndex.tea ?? -1 }, uTeaNear: { value: TEA_RANGE.high },
        // (a worn track's: the layers that wear, earth and mud, and the colour of the grass over its hump and verges)
        uIds2: { value: new THREE.Vector2(this.layerIndex.dirt ?? -1, this.layerIndex.mud ?? -1) }, uGrassy: { value: w.map.bareTracks ? 0 : 1 }, uVerge: { value: new THREE.Vector3(...(w.map.vergeTint || [1.04, 1.03, 0.98])) },
        // how strongly its steep rock stands out in beds (the map's rockBeds: Kerala's granite hardly)
        uRockBeds: { value: w.map.rockBeds ?? 1 },
        // its rock's faces, photographed (gFace): their layers (-1: none), one over how many metres each covers; its rock's own colour
        uFace: { value: new THREE.Vector4(this.layerIndex.cliff ?? -1, this.layerIndex.crag ?? -1, 1 / (this.layers[this.layerIndex.cliff]?.size || 8), 1 / (this.layers[this.layerIndex.crag]?.size || 4)) },
        uRoadL: { value: this.layerIndex.road ?? -1 },
        // (how damp its rock is: dark runs down it, and moss)
        uDamp: { value: { kerala: 0.9, jungle: 1, coast: 0.8, canyon: 0, arctic: 0 }[G.map] ?? 0.35 },
        // (the snow country's: paler, lit back from the snow all round it, snow on its ledges and blown into its cracks. Without, a wall in the shade was a black hole in the white)
        uFrosted: { value: G.map === 'arctic' ? 1 : 0 },
        uRockAvg: { value: new THREE.Vector3(...(this.layers[this.layerIndex.rock]?.avg || [0.3, 0.29, 0.27])) },
        // a map of deep mud (world/World.js softness): water standing along most of its tracks' ruts, not stretches
        uMudAvg: { value: new THREE.Vector3(...(this.layers[this.layerIndex.mud]?.avg || [0.1, 0.07, 0.05])) },
        uDeepMud: { value: w.map.deepMud ? 1 : 0 },
        // and how dark the desert varnish streaked down its rock faces is (the map's varnish)
        uVarnish: { value: w.map.varnish ?? 0 },
        // the tyres' tracks (render/TrackMap.js), and how each layer shows them
        ...TRACK_UNIFORMS, ...WEATHER_UNIFORMS, ...BLADES,
        uTrkL: { value: this.layers.map((l) => new THREE.Vector4(...(TRACK_LOOK[l.name] || [0, 0, 0, 0]))) },
      });
      const B = this.blend;
      if (B) {
        // each of this ground's layers, as the neighbour's set has it (by name; -1: none, this one's own stays)
        const other = this.layers.map((l) => B.ground.layers[B.ground.index[l.name]] || null);
        const axisX = B.side === 'east' || B.side === 'west', sign = B.side === 'east' || B.side === 'south' ? 1 : -1;
        Object.assign(uniforms, {
          uGC2: { value: B.ground.color },
          uMap2: { value: this.layers.map((l) => B.ground.index[l.name] ?? -1) },
          uLay2: { value: other.map((o, i) => new THREE.Vector4(o ? 1 / o.size : 1 / this.layers[i].size, 0, 0, 0)) },
          uGain2: { value: other.map((o, i) => new THREE.Vector3(...(o || this.layers[i]).gain)) },
          uSeam: { value: new THREE.Vector4(axisX ? 1 : 0, sign, this.half, B.band ?? 160) },
        });
      }
    }
    // muddy water standing in the ruts (linear RGB): the map's mud (red in Kerala), darker
    // the woods past the map (drawn over the land's colour there: see farCover)
    uniforms.uFarForest = { value: new THREE.Vector3(...(this.farForest || [0.07, 0.11, 0.02])) };
    const mt = w.map.mudTint || [0.085, 0.06, 0.04];
    uniforms.uPuddle = { value: new THREE.Color(mt[0] * 0.35, mt[1] * 0.35, mt[2] * 0.35) };
    uniforms.uTintK = { value: this.tintK };
    // (the open world: a map's own square only, round it the far land's)
    uniforms.uClipC = { value: new THREE.Vector3(this.centre[0], this.centre[1], this.clip ? this.half + 0.02 : 0) };
    const NH = this.holes.length;
    if (NH) uniforms.uHoles = { value: this.holes.map(([x0, z0, x1, z1]) => new THREE.Vector4(x0 + 0.02, z0 + 0.02, x1 - 0.02, z1 - 0.02)) };
    if (!this.far) Object.assign(uniforms, MUD_UNIFORMS);
    this.uniforms = uniforms;
    // (three.js keys its compiled shaders by this function's text: the open world's terrains differ in what is written
    // into theirs, their layers and the far land's holes)
    if (G && RELIEF.on && !this.far) mat.defines = { ...mat.defines, DEEP_GROUND: 1 };
    if (G && RELIEF.mirror && !this.far) mat.defines = { ...mat.defines, WET_MIRROR: 1 };
    mat.customProgramCacheKey = () => `terrain ${G ? this.layers.length : 0} ${NH} ${this.blend ? 1 : 0}${this.far ? ' far' : ''}`;
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
attribute vec3 tint;
attribute vec4 wet;
attribute float cover;
attribute vec4 trk;
attribute float baseY;
attribute vec3 rut;     // (how far its ruts press it down as the patch was made, and how the ground slopes by them along x and z)
uniform float uTintK;
varying vec3 vWPos;
varying vec3 vWNormal;
varying vec3 vTint;
varying vec4 vWet0;    // (how wet, the water standing in its rut, how soft its mud, how deep the rut: 1 at RUT_FULL)
varying float vCover;
varying vec4 vTrk;
varying float vBaseY;
varying vec2 vRut;
${this.far ? '' : MUD_GLSL}
${NH ? `uniform vec4 uHoles[${NH}];` : ''}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
${this.far ? '' : LIVE_GLSL}
${NH ? SINK_GLSL(NH) : ''}`)
        .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vWNormal = objectNormal;
vTint = tint * uTintK;
vWet0 = wet; vRut = rut.yz;
vCover = cover;
vTrk = trk;
vBaseY = baseY;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
varying vec3 vWPos;
varying vec3 vWNormal;
varying vec3 vTint;
varying vec4 vWet0;    // (how wet, the water standing in its rut, how soft its mud, how deep the rut: 1 at RUT_FULL)
varying vec2 vRut;
${this.far ? '' : MUD_GLSL}
varying float vCover;
varying vec4 vTrk;
varying float vBaseY;
uniform vec3 uFarForest;
uniform vec3 uPuddle;
uniform vec3 uClipC;
${NH ? `uniform vec4 uHoles[${NH}];` : ''}
${HASH21}
float th(vec2 p) { return hash21(p); }
float tn(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(th(i), th(i + vec2(1, 0)), u.x), mix(th(i + vec2(0, 1)), th(i + vec2(1, 1)), u.x), u.y); }
// a meadow past the blades that stand on it (render/Grass.js): how light its grass is at p, seen along v (toward the
// camera) over ground of normal n, about 1 in the mean. The look down into it is followed through its height, from the
// tips to the ground, to the first tuft it meets: light at the tips, dark down between them, standing up from the
// ground as tufts do and not lying on it as spots. A tuft is no smaller than a pixel's length on the ground (px), each
// size giving way to the next as they recede
float gSward(vec2 p, float s, float px) {
  // (its finer half gone to its mean where a pixel covers a few of it: it would shimmer as the truck moves)
  float fine = 1.0 - smoothstep(1.0, 2.4, px * s * 2.6);
  return 0.62 * tn(p * s + 3.7) + 0.38 * (fine > 0.0 ? mix(0.5, tn(p * s * 2.6 + 11.9), fine) : 0.5);
}
float gBlades(vec2 p, vec3 v, vec3 n, float px) {
  vec2 slant = v.xz * 0.34 / max(dot(v, n), 0.07);
  float lod = max(0.0, log2(px * 1.2 / 0.22)), l0 = floor(lod), s0 = 4.6 * exp2(-l0), lit = 0.0, left = 1.0;
  for (int k = 0; k < 4; k++) {
    float h = 0.86 - 0.2 * float(k);
    vec2 q = p + slant * h;
    float a = smoothstep(h - 0.1, h + 0.08, mix(gSward(q, s0, px), gSward(q + 5.3, s0 * 0.5, px), lod - l0) * 1.25);
    lit += left * a * (0.3 + 1.35 * h); left *= 1.0 - a;
  }
  return lit + left * 0.3;
}
// churned mud's relief (m): rounded lumps with creases between them, a stride across and a hand's (f1), fingers' (f2)
// how deep a tyre's lugs pressed (0 to 1) where it had rolled al metres, ac of the way across its tread (-1 to 1)
float trkLug(float al, float ac) { float sh = smoothstep(0.55, 0.65, abs(ac)), t = clamp(sin(6.2832 * fract(al / ${LUG} + abs(ac) * 0.45 * (1.0 - sh) + sh * 0.5)) * 1.25 + 0.5, 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
float gLump(vec2 q, float f1, float f2) {
  float a = 2.0 * tn(q * 1.55) - 1.0, b = 2.0 * tn(q * 4.3 + 7.3) - 1.0;
  float c = smoothstep(0.5, 0.85, tn(q * 9.1 + 21.0));
  // (and crumbs and grit in it: with none it was a satin sheet laid over the ground)
  return (0.07 * (1.0 - a * a) + 0.022 * (1.0 - b * b)) * f1 + (0.008 * tn(q * 12.0) + 0.012 * c * c * (0.6 + 0.8 * tn(q * 31.0)) + 0.0045 * tn(q * 43.0)) * f2;
}
// snow as the wind leaves it (m): long low drifts lying along the wind, sharp little ridges cut across them (sastrugi:
// steep to the wind, a tail behind), and its grain; q in the wind's own frame, along it and across
float gDrift(vec2 q, float f1, float f2) {
  float a = tn(q * vec2(0.09, 0.3)), b = tn(q * vec2(0.55, 1.7) + vec2(tn(q * 0.35) * 1.6, 3.1)), r = 1.0 - abs(2.0 * b - 1.0);
  // (and close to, the crust's own grain, coarse as sugar)
  return 0.26 * a * a + 0.0016 * tn(q * 74.0) * f2 * f2 + 0.055 * r * r * smoothstep(0.35, 0.75, tn(q * 0.17 + 9.1)) * f1 + 0.01 * tn(q * vec2(5.0, 9.0)) * f1 + 0.0035 * tn(q * 26.0) * f2;
}
// lumps and crumbs of it lying loose (m): what a plough and tyres have turned up, a fist's (f1) and a walnut's (f2)
float gClots(vec2 q, float f1, float f2) {
  float a = smoothstep(0.58, 0.8, tn(q * 6.3 + 3.7)), b = smoothstep(0.6, 0.82, tn(q * 14.0 + 11.3));
  return 0.03 * a * a * (0.7 + 0.6 * tn(q * 21.0)) * f1 + 0.013 * b * f2;
}
// snow driven hard (m; s along the track, u across it): the prints of all the tyres before, lane beside lane, each its own way worn, and scraped
// along between them
float gPacked(float s, float u, float f2) {
  float lane = floor(u / 0.21), h = th(vec2(lane, 7.0)), on = smoothstep(0.3, 0.6, tn(vec2(s * 0.23 + h * 31.0, lane * 1.7)));
  float ph = fract(s / (0.1 + 0.05 * h) + h * 9.0 + abs(fract(u / 0.21) - 0.5) * 0.9), lug = smoothstep(0.1, 0.3, ph) * (1.0 - smoothstep(0.55, 0.75, ph));
  return (0.011 * lug * on + 0.006 * tn(vec2(s * 0.8, u * 19.0))) * f2 + 0.02 * tn(vec2(s * 0.5, u * 3.1));
}
// blown sand (m): ripples a hand apart across the wind, wandering and forking, long low swells under them; q as gDrift's
float gRipple(vec2 q, float f1, float f2) {
  float w = 2.6 * tn(q * vec2(0.5, 0.16)) + 0.9 * tn(q * vec2(1.3, 0.9) + 7.0), p = fract(q.x * 5.2 + w * 2.1 + 0.25 * sin(q.y * 2.0));
  float r = p < 0.7 ? p / 0.7 : (1.0 - p) / 0.3;
  return 0.011 * r * r * (0.35 + 0.65 * smoothstep(0.25, 0.6, tn(q * 0.23 + 31.0))) * f2 + 0.05 * tn(q * vec2(0.9, 0.35) + 3.0) * f1 + 0.12 * tn(q * vec2(0.17, 0.09));
}
// a lake's ice: how near (x, z) is to one of its cracks (1 on it): long wandering lines where the sheet has worked, two
// sizes of them, the finer between the greater
${CRACK_GLSL}${G ? `
#define NLAYERS ${this.layers.length}
uniform highp sampler2DArray uGC;
uniform highp sampler2DArray uGN;
uniform highp sampler2D uSplat;
uniform vec4 uLay[NLAYERS];
uniform sampler2D uShade;
${this.far || !w.H ? '' : SHADE_GLSL}
uniform vec2 uShadeK;
uniform vec3 uLightD;
uniform float uSkyGain;
uniform vec3 uGain[NLAYERS];
uniform sampler2D uBare; uniform float uBareK; uniform vec4 uAvgB[NLAYERS];
${this.blend ? `#define SEAM
uniform highp sampler2DArray uGC2;
uniform float uMap2[NLAYERS];
uniform vec4 uLay2[NLAYERS];
uniform vec3 uGain2[NLAYERS];
uniform vec4 uSeam;` : ''}
float gSeamW = 0.0;
uniform vec2 uSplatO;
uniform float uSplatN;
uniform float uSplatRes;
uniform float uMapHalf;
uniform vec2 uCentre;
uniform float uTexFar;
uniform float uRockBeds;
uniform vec4 uFace;
uniform float uRoadL;
uniform float uDamp, uFrosted;
uniform vec3 uRockAvg;
uniform float uDeepMud;
uniform float uRain;
uniform float uRainT;
uniform float uWet;
uniform float uPond;
uniform float uVarnish;
uniform vec3 uIds;
uniform vec4 uFarIds;   // the land past the map: its ground below, on the steeps and on the tops (layers), and how level (n.y) a face still is not steep
uniform float uSnowLine;
uniform float uIce;
uniform float uSnow;    // the snow's layer, where there is one (uIds.z is the rock's where there is none; -1)
uniform vec3 uSandEven; // (the colour it evens out to)
uniform float uSand;    // (a desert's sand: blown in ripples; -1: none)
uniform vec2 uWindDir;
uniform float uRelief;
float gTar = 0.0;
#ifdef DEEP_GROUND
uniform float uDeep;
#endif
#ifdef WET_MIRROR
${MIRROR_GLSL}
#endif
uniform float uBlades;
uniform float uTileVar;
uniform float uTea;
uniform float uTeaNear;
uniform vec2 uIds2;
uniform vec3 uMudAvg;
uniform vec3 uVerge;
uniform float uGrassy;
uniform highp sampler2D uTrkMap;
${TRACK_GLSL}
uniform vec4 uTrkWin;
uniform float uTrkSpan;
uniform vec4 uTrkL[NLAYERS];
// a tea estate beyond the hedges (render/Tea.js): the rows as stripes along the contours, leaves over the soil
vec3 gTea(vec3 soil, float dist) {
  float ph = fract(vWPos.y / ${TEA_ROW.toFixed(3)});
  float band = smoothstep(0.06, 0.26, ph) * smoothstep(0.99, 0.72, ph);
  float aa = clamp(fwidth(vWPos.y / ${TEA_ROW.toFixed(3)}) * 2.0 - 0.4, 0.0, 1.0);
  band = mix(band, 0.68, aa);
  float lum = dot(soil, vec3(0.3, 0.5, 0.2));
  vec3 leaf = vec3(0.06, 0.15, 0.03) * (0.7 + 2.2 * lum);
  return mix(soil, leaf, band * smoothstep(uTeaNear * 0.8, uTeaNear, dist));
}
// the projections (top, and the two sides for steep ground), their weights and screen-space derivatives
vec2 gPT, gPX, gPZ, gDTx, gDTy, gDXx, gDXy, gDZx, gDZy;
float gwT, gwX, gwZ, gSX, gSZ;
// (how far off the pixel is for the ground's textures to be mixed with themselves over a larger tile: gColor)
float gFar;
float gFarT;          // the same for the ground seen from above: from nearer by where its cells don't break the tile up
float gPatch = 0.5;   // which of the two sizes of tile lies here, in patches some metres across
// (the cells the tile seen from above is turned and shifted in, about this point: gTop)
vec3 gHW;
vec2 gHR[3], gHO[3];
float gVar;
const mat2 gTurn = mat2(0.766, 0.643, -0.643, 0.766);
float gL[4];
float gW[4];
int gn;
float gId(ivec2 c) {
  c = clamp(c, ivec2(0), ivec2(int(uSplatN) - 1));
  return floor(texelFetch(uSplat, c, 0).r * 255.0 + 0.5);
}
void gAdd(float id, float w) {
  for (int j = 0; j < 4; j++) {
    if (j >= gn) break;
    if (gL[j] == id) { gW[j] += w; return; }
  }
  gL[gn] = id; gW[gn] = w; gn++;
}
// the ground's texture seen from above (its top projection), stochastically: the ground laid out in a triangular grid
// of cells a metre and a half across, each with the tile turned and shifted its own way, the three about a point
// blended (Mikkelsen 2022, "Practical real-time hex-tiling", JCGT 11(2)), the brighter of them favoured in the colour
// so the blend keeps its contrast (the normals, gTopN, each turned back as its copy was, by the cells' weights alone):
// a tile two metres across repeated in one lattice read as a stamped pattern across a mud field or a meadow, seen
// from a truck or from above. Near only (gVar: out past 50 m the tile three and a half times the size mixed in,
// gColor, breaks it up), at High graphics.
void gHex(int j, vec2 v) {
  float t = hash21(v) * 6.2832;
  gHR[j] = vec2(cos(t), sin(t)); gHO[j] = vec2(hash21(v + vec2(17.0, 31.0)), hash21(v + vec2(7.0, 13.0)));
}
vec4 gTop(highp sampler2DArray s, float L, float sc) {
  vec2 uv = gPT * sc, dx = gDTx * sc, dy = gDTy * sc;
  vec4 c = vec4(0.0);
  if (gVar < 1.0) c = textureGrad(s, vec3(uv, L), dx, dy);
  if (gVar > 0.0) {
    vec4 v = vec4(0.0);
    float sum = 0.0;
    for (int j = 0; j < 3; j++) {
      mat2 R = mat2(gHR[j].x, gHR[j].y, -gHR[j].y, gHR[j].x);
      vec4 h = textureGrad(s, vec3(R * uv + gHO[j], L), R * dx, R * dy);
      float w = gHW[j] * (0.4 + 0.6 * dot(h.rgb, vec3(0.299, 0.587, 0.114)));
      v += h * w; sum += w;
    }
    v /= max(sum, 1e-6);
    c = gVar < 1.0 ? mix(c, v, gVar) : v;
  }
  return c;
}
vec2 gTopN(float L, float sc) {
  vec2 uv = gPT * sc, dx = gDTx * sc, dy = gDTy * sc;
  vec2 t = vec2(0.0);
  if (gVar < 1.0) t = textureGrad(uGN, vec3(uv, L), dx, dy).rg * 2.0 - 1.0;
  if (gVar > 0.0) {
    vec2 v = vec2(0.0);
    for (int j = 0; j < 3; j++) {
      mat2 R = mat2(gHR[j].x, gHR[j].y, -gHR[j].y, gHR[j].x);
      v += (transpose(R) * (textureGrad(uGN, vec3(R * uv + gHO[j], L), R * dx, R * dy).rg * 2.0 - 1.0)) * gHW[j];
    }
    v /= max(gHW.x + gHW.y + gHW.z, 1e-6);
    t = gVar < 1.0 ? mix(t, v, gVar) : v;
  }
  return t;
}
#ifdef SEAM
vec4 gColor2(float L, float sc) {
  vec4 c = vec4(0.0);
  if (gwT > 0.0) c += gTop(uGC2, L, sc) * gwT;
  if (gwX > 0.0) c += textureGrad(uGC2, vec3(gPX * sc, L), gDXx * sc, gDXy * sc) * gwX;
  if (gwZ > 0.0) c += textureGrad(uGC2, vec3(gPZ * sc, L), gDZx * sc, gDZy * sc) * gwZ;
  return c;
}
#endif
vec4 gColor(float L, float sc) {
  // (big: how far the ground seen from above is the larger tile's here, see below; where it is all that one's, the small
  // one is not read)
  float big = gwT > 0.0 ? smoothstep(0.1, 0.8, gFarT * (1.0 - gVar) * (0.32 + 0.68 * gPatch)) : 0.0;
  vec4 ct = gwT > 0.0 && big < 1.0 ? gTop(uGC, L, sc) * gwT : vec4(0.0), cs = vec4(0.0);
  if (gwX > 0.0) cs += textureGrad(uGC, vec3(gPX * sc, L), gDXx * sc, gDXy * sc) * gwX;
  if (gwZ > 0.0) cs += textureGrad(uGC, vec3(gPZ * sc, L), gDZx * sc, gDZy * sc) * gwZ;
  // farther off, the same ground over a tile three and a half times the size, turned and shifted: a few metres across,
  // the tile repeats dozens of times in view out there, and its repeats lined up into a pattern. Seen from above the two
  // lie in patches (gPatch), here the one, there the other: half and half all over, the small tile's rows still showed, a
  // gravel plain ruled like a ploughed field; and not where cells already break the pattern up (gTop, at High)
  if (big > 0.0) {
    float s2 = sc * 0.29;
    ct = mix(ct, textureGrad(uGC, vec3(gTurn * gPT * s2 + 0.37, L), gTurn * gDTx * s2, gTurn * gDTy * s2) * gwT, big);
  }
  // (on a face half and half: the repeats made rows of scales of it)
  if (gFar > 0.0) {
    float s2 = sc * 0.29;
    vec4 f = vec4(0.0);
    if (gwX > 0.0) f += textureGrad(uGC, vec3(gTurn * gPX * s2 + 0.37, L), gTurn * gDXx * s2, gTurn * gDXy * s2) * gwX;
    if (gwZ > 0.0) f += textureGrad(uGC, vec3(gTurn * gPZ * s2 + 0.37, L), gTurn * gDZx * s2, gTurn * gDZy * s2) * gwZ;
    if (gwX + gwZ > 0.0) cs = mix(cs, (cs + f) * 0.5, gFar);
  }
  return ct + cs;
}
#ifdef DEEP_GROUND
// the ground with depth ('max', out to uDeep m): its pictures know how high each point of them stands, and here the look at it is followed down through
// those heights to where it meets them, so a stone hides what lies behind it and shifts against it as the camera goes by; and from there the sun's
// ray up again, so it lies in the shade of the stones round it. The heights: 0 (the top) to 1 (the bottom), times the ground's own depth
float gDeepL[2], gDeepW[2], gDeepS[2], gDeepM[2]; vec3 gDeepC; float gSunIn = 1.0, gDown = 0.0;
float gDeepAt(vec2 o) {
  float h = 0.0;
  for (int k = 0; k < 2; k++) {
    if (gDeepW[k] <= 0.0) continue;
    float sc = gDeepS[k], a = 0.0, s = 0.0, s2 = 0.0; vec2 uv = (gPT + o) * sc, dx = gDTx * sc, dy = gDTy * sc;
    if (gVar < 1.0) a = textureGrad(uGC, vec3(uv, gDeepL[k]), dx, dy).a;
    if (gVar > 0.0) {
      float v = 0.0;
      for (int j = 0; j < 3; j++) { if (gDeepC[j] < 0.015) continue; mat2 R = mat2(gHR[j].x, gHR[j].y, -gHR[j].y, gHR[j].x); v += textureGrad(uGC, vec3(R * uv + gHO[j], gDeepL[k]), R * dx, R * dy).a * gDeepC[j]; s += gDeepC[j]; s2 += gDeepC[j] * gDeepC[j]; }
      // (where two of its turned copies run into one another their heights evened out, and lay there a flat band round every cell: kept as far from the mean as in either)
      a = mix(a, clamp(gDeepM[k] + (v - gDeepM[k] * s) / max(sqrt(s2), 1e-6), 0.0, 1.0), gVar);
    }
    h += a * gDeepW[k];
  }
  return 1.0 - h;
}
void gGoDown(vec3 see, float dist, float jit) {
  gDeepC = gHW / max(gHW.x + gHW.y + gHW.z, 1e-9);
  // (the two grounds that lie here most)
  int a = 0, b = -1; for (int j = 1; j < 4; j++) { if (j >= gn) break; if (gW[j] > gW[a]) a = j; } for (int j = 0; j < 4; j++) { if (j >= gn) break; if (j != a && (b < 0 || gW[j] > gW[b])) b = j; }
  gDeepL[0] = gL[a]; gDeepW[0] = gW[a]; gDeepL[1] = b < 0 ? 0.0 : gL[b]; gDeepW[1] = b < 0 || gW[b] < 0.12 ? 0.0 : gW[b];
  float all = gDeepW[0] + gDeepW[1], deep = 0.0; for (int k = 0; k < 2; k++) { gDeepW[k] /= all; vec4 lay = uLay[int(gDeepL[k])]; gDeepS[k] = lay.x; gDeepM[k] = gDeepW[k] > 0.0 ? textureLod(uGC, vec3(gPT * lay.x, gDeepL[k]), 7.0).a : 0.0; deep += lay.w * gDeepW[k]; }
  deep *= smoothstep(uDeep, uDeep * 0.6, dist); if (deep < 0.002) return;
  // how far along the ground the look goes for each metre it goes down (not without end where it only grazes it)
  vec2 way = vec2(see.x, -see.z) / max(-see.y, 0.22) * deep; int N = 6 + int(10.0 * (1.0 - smoothstep(0.25, 0.8, -see.y)));
  float st = 1.0 / float(N), d = 0.0, h = gDeepAt(vec2(0.0)), d0 = 0.0, h0 = h;
  for (int i = 0; i < 16; i++) { if (i >= N || d >= h) break; d0 = d; h0 = h; d += st; h = gDeepAt(way * d); }
  float k = clamp((h0 - d0) / max((h0 - d0) + (d - h), 1e-4), 0.0, 1.0); d = mix(d0, d, k); vec2 at = way * d; float fade = smoothstep(uDeep, uDeep * 0.6, dist); gDown = clamp((d - 1.0 + gDeepM[0] * gDeepW[0] + gDeepM[1] * gDeepW[1]) * 2.0, 0.0, 1.0) * fade;
  // up to the sun
  if (uLightD.y > 0.03) {
    vec2 up = vec2(uLightD.x, -uLightD.z) / max(uLightD.y, 0.2) * deep; float shut = 0.0;
    for (int i = 1; i <= 6; i++) { float t = (float(i) - 0.6 * jit) / 6.0 * d; shut = max(shut, (d - t - gDeepAt(at + up * t)) * (1.0 - 0.5 * t / max(d, 1e-3))); }
    gSunIn = 1.0 - smoothstep(0.02, 0.2, shut) * 0.85 * fade;
  }
  gPT += at;
}
#endif
// a rock face photographed (the ground's cliff and crag layers: even about a grey of 0.36), as it is seen from the side:
// its light and dark about 1 (rgb) and its height (a), s: one over how many metres it covers, wx: how far the face looks
// along x (0: along z), tl: its tilt added, kn times. dx, dy: how the place changes over a pixel.
vec4 gFace(float L, float s, vec2 off, float wx, vec3 dx, vec3 dy, inout vec3 tl, float kn) {
  vec4 c = vec4(0.0);
  if (wx > 0.0) {
    vec3 uv = vec3(vWPos.zy * s + off, L);
    c += textureGrad(uGC, uv, dx.zy * s, dy.zy * s) * wx;
    if (kn > 0.0) { vec2 t = textureGrad(uGN, uv, dx.zy * s, dy.zy * s).rg * 2.0 - 1.0; tl += vec3(0.0, t.y, t.x) * wx * kn; }
  }
  if (wx < 1.0) {
    vec3 uv = vec3(vWPos.xy * s + off + 0.41, L);
    c += textureGrad(uGC, uv, dx.xy * s, dy.xy * s) * (1.0 - wx);
    if (kn > 0.0) { vec2 t = textureGrad(uGN, uv, dx.xy * s, dy.xy * s).rg * 2.0 - 1.0; tl += vec3(t.x, t.y, 0.0) * (1.0 - wx) * kn; }
  }
  return vec4(c.rgb / 0.36, c.a);
}
// bare rock's relief and shade (world/Bedrock.js: the same ledges and joints the vertices near by are moved by)
${BEDROCK_GLSL}
// the normal map's tilt as a world-space vector along the ground
vec3 gTilt(float L, float sc) {
  vec3 d = vec3(0.0);
  if (gwT > 0.0) { vec2 t = gTopN(L, sc); d += vec3(t.x, 0.0, -t.y) * gwT; }
  if (gwX > 0.0) { vec2 t = textureGrad(uGN, vec3(gPX * sc, L), gDXx * sc, gDXy * sc).rg * 2.0 - 1.0; d += vec3(0.0, t.y, -gSX * t.x) * gwX; }
  if (gwZ > 0.0) { vec2 t = textureGrad(uGN, vec3(gPZ * sc, L), gDZx * sc, gDZy * sc).rg * 2.0 - 1.0; d += vec3(gSZ * t.x, t.y, 0.0) * gwZ; }
  return d;
}` : ''}`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
if (uClipC.z > 0.0 && (abs(vWPos.x - uClipC.x) > uClipC.z || abs(vWPos.z - uClipC.y) > uClipC.z)) discard;
${NH ? `for (int i = 0; i < ${NH}; i++) {
  vec4 h = uHoles[i];
  if (vWPos.x > h.x && vWPos.x < h.z && vWPos.z > h.y && vWPos.z < h.w) {
    // (a little way in from an edge with no map beyond it the far land is kept, sunk under the map's ground: see holeSink)
    vec4 e = vec4(vWPos.x - h.x, h.z - vWPos.x, vWPos.z - h.y, h.w - vWPos.z);
    float dIn = min(min(e.x, e.y), min(e.z, e.w));
    if (dIn > ${HOLE_BAND.toFixed(1)}) discard;
    vec2 across = vWPos.xz + (dIn + 1.0) * (dIn == e.x ? vec2(-1.0, 0.0) : dIn == e.y ? vec2(1.0, 0.0) : dIn == e.z ? vec2(0.0, -1.0) : vec2(0.0, 1.0));
    for (int j = 0; j < ${NH}; j++) { vec4 o = uHoles[j]; if (j != i && across.x > o.x && across.x < o.z && across.y > o.y && across.y < o.w) discard; }
  }
}` : ''}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
// (seen along it from far off, a triangle's colours are reckoned past its edges: by snow, dark ice came out below black)
diffuseColor.rgb = clamp(diffuseColor.rgb, 0.0, 1.0);
vec3 gBase = normalize(vWNormal);
// the ruts here (render/MudMap.js): vWet as the patch had it when it was made, or near the truck as it is this moment; gHeap: how high the mud a tyre
// pushed out is piled up (m); gHollow: how deep it lies among what is round it, out of much of the sky's light
vec4 vWet = vWet0; float gHeap = 0.0, gHollow = 0.0, gCut = 0.0; vec2 gRutS = vRut;
${this.far ? '' : `{ float k = mudIn(vWPos.xz); if (k > 0.0) {
  float d = mudAt(vWPos.xz), e = 0.2; vec4 by = vec4(mudAt(vWPos.xz + vec2(e, 0.0)), mudAt(vWPos.xz - vec2(e, 0.0)), mudAt(vWPos.xz + vec2(0.0, e)), mudAt(vWPos.xz - vec2(0.0, e)));
  // (most of the ground has no rut in it: nothing more to find out there)
  gRutS = mix(vRut, abs(d) + dot(abs(by), vec4(1.0)) > 0.002 ? mudSlope(vWPos.xz) : vec2(0.0), k); gHeap = max(0.0, -d) * k;
  gHollow = clamp((d - dot(by, vec4(0.25))) * 4.5, 0.0, 1.0) * k;
  // (water lies level, in the floor: as deep there as the deepest round it less a hand's breadth, not up the walls)
  float floor_ = smoothstep(0.8, 0.93, d / max(0.02, max(max(by.x, by.y), max(max(by.z, by.w), d)))) * (1.0 - smoothstep(0.35, 0.8, length(gRutS)));
  float deep = max(0.0, d), mudHere = smoothstep(0.2, 0.3, vWet0.x), t = clamp((deep - 0.09) / 0.16, 0.0, 1.0);
  gCut = smoothstep(0.012, 0.045, deep) * (1.0 - smoothstep(0.006, 0.05, vWet0.w)) * k;
  vec4 now = vec4(max(vWet0.x, min(0.8, 0.3 + 4.0 * deep) * step(0.004, deep) * mudHere), t * t * (3.0 - 2.0 * t) * clamp(tn(vWPos.xz / 2.6 + 3.3) * 1.7 - 0.45 + 0.35 * vWet0.z, 0.0, 1.0) * mudHere * floor_, vWet0.z, min(1.0, deep / ${RUT_FULL.toFixed(2)}));
  vWet = mix(vWet0, now, k);
} }`}
// (the lie of the land, and the ruts pressed in it)
vec3 gGround = normalize(vec3(gBase.x / max(gBase.y, 0.05) - gRutS.x, 1.0, gBase.z / max(gBase.y, 0.05) - gRutS.y));
vec3 gNW = gGround;
float gRough = -1.0;
float gH = 0.5;
float gPool = 0.0;
float gWet = 0.0;
float gTrkPool = 0.0;
float gTrkWet = 0.0;
float gSpark = 0.0;  // the glitter of snow's grains the sun finds (taken by its light, below)
float gIce = 0.0;    // how much of it is ice, bare and smooth
float gSnow = 0.0;   // ... and snow: light goes into it and comes out again about where it went in (taken by its light, below)
float gSilt = 0.0;   // how much of the ground here is mud
float gMudOff = 0.0;             // how much of this is mud seen from a way off
float gBare = 0.0;
{
  float dist = length(vWPos - cameraPosition);
  float mid = clamp(1.0 - dist / 900.0, 0.0, 1.0);
  float n1 = tn(vWPos.xz * 0.31);
  float n2 = tn(vWPos.xz * 0.11);
  float n3 = tn(vWPos.xz * 0.023);
  float vary = 0.9 + 0.1 * n1 * (1.0 - smoothstep(60.0, 220.0, dist)) + 0.12 * n2 * mid + 0.08 * n3;
${G ? `
  float tex = 1.0 - smoothstep(uTexFar * 0.55, uTexFar, dist);
  gFar = smoothstep(14.0, 45.0, dist);
  gFarT = max(gFar, (1.0 - uTileVar) * smoothstep(8.0, 24.0, dist));
#ifdef SEAM
  { vec2 lp = vWPos.xz - uCentre; gSeamW = 1.0 - smoothstep(0.0, uSeam.w, uSeam.z - mix(lp.y, lp.x, uSeam.x) * uSeam.y); }
#endif
  vec3 n = gBase;
  // projections and their derivatives, taken here where every pixel runs the same code
  gSX = n.x >= 0.0 ? 1.0 : -1.0; gSZ = n.z >= 0.0 ? 1.0 : -1.0;
  gPT = vec2(vWPos.x, -vWPos.z); gPX = vec2(-vWPos.z * gSX, vWPos.y); gPZ = vec2(vWPos.x * gSZ, vWPos.y);
  vec2 qx = vec2(-vWPos.z, vWPos.y), qz = vec2(vWPos.x, vWPos.y);
  gDTx = dFdx(gPT); gDTy = dFdy(gPT);
  gDXx = dFdx(qx) * gSX; gDXy = dFdy(qx) * gSX; gDZx = dFdx(qz) * gSZ; gDZy = dFdy(qz) * gSZ;
  vec3 tw = abs(n.y) > 0.82 ? vec3(0.0, 1.0, 0.0) : pow(abs(n), vec3(6.0));
  tw /= (tw.x + tw.y + tw.z);
  gwT = tw.y > 0.03 ? tw.y : 0.0; gwX = tw.x > 0.03 ? tw.x : 0.0; gwZ = tw.z > 0.03 ? tw.z : 0.0;
  float tws = gwT + gwX + gwZ; gwT /= tws; gwX /= tws; gwZ /= tws;
  // (the cells the tile seen from above is turned and shifted in: the triangle of them about this point, its corners'
  // weights to the 7th, gTop)
  gVar = uTileVar * (1.0 - smoothstep(40.0, 50.0, dist));
  if (gVar > 0.0) {
    vec2 st = gPT / 1.6, sk = vec2(st.x - 0.57735027 * st.y, 1.15470054 * st.y), b = floor(sk), f = sk - b;
    float fz = 1.0 - f.x - f.y, s = fz < 0.0 ? 1.0 : 0.0, s2 = 2.0 * s - 1.0;
    gHW = pow(max(vec3(-fz * s2, s - f.y * s2, s - f.x * s2), 0.0), vec3(7.0));
    gHex(0, b + vec2(s, s)); gHex(1, b + vec2(s, 1.0 - s)); gHex(2, b + vec2(1.0 - s, s));
  }
  if (tex > 0.0) {
    // the layers of the four cells around this point, weighted by distance: the point shifted first by up to most of a
    // cell, in a noise a couple of cells across and a finer one near by, so where one ground meets another its edge
    // wanders as it does on the ground, not stepping along the grid's cells in straight runs and right angles (no
    // further than the physics blends one ground into the next, a cell, world/World.js maxSinkAt; and not at the map's
    // edge, where the next map's ground has to meet it as it is)
    vec2 lpw = vWPos.xz - uCentre, qw = vWPos.xz / (2.3 * uSplatRes);
    vec2 wn = vec2(tn(qw), tn(qw.yx + 17.3)), warp = (wn - 0.5) * 1.2;
    gPatch = smoothstep(0.36, 0.64, 0.5 * (wn.x + wn.y));
    if (dist < 80.0) { vec2 q2 = vWPos.xz / uSplatRes; warp += (vec2(tn(q2 + 5.1), tn(q2.yx + 9.7)) - 0.5) * 0.7 * (1.0 - smoothstep(35.0, 80.0, dist)); }
    // (and a finer one yet, a hand or two across: grass thins out into earth in tufts and bare spots, not at a line)
    if (dist < 45.0) { vec2 q3 = vWPos.xz * 2.3; warp += (vec2(tn(q3 + 2.7), tn(q3.yx + 6.1)) - 0.5) * 0.55 * (1.0 - smoothstep(20.0, 45.0, dist)); }
    vec2 g = (vWPos.xz - uCentre - uSplatO) / uSplatRes + warp * smoothstep(0.0, 4.0 * uSplatRes, uMapHalf - max(abs(lpw.x), abs(lpw.y)));
    vec2 gi = floor(g), f = g - gi;
    ivec2 c = ivec2(gi);
    float i0, i1, i2, i3;
    if (abs(vWPos.x - uCentre.x) < uMapHalf && abs(vWPos.z - uCentre.y) < uMapHalf) {
      i0 = gId(c); i1 = gId(c + ivec2(1, 0)); i2 = gId(c + ivec2(0, 1)); i3 = gId(c + ivec2(1, 1));
    } else {
      // past the edge of the map: rock on the steeps, snow on the tops, and below the country's own ground (map.farGround)
      i0 = n.y < uFarIds.w ? uFarIds.y : vWPos.y > uSnowLine ? uFarIds.z : uFarIds.x;
      i1 = i0; i2 = i0; i3 = i0;
    }
    gn = 1; gL[0] = i0; gW[0] = (1.0 - f.x) * (1.0 - f.y);
    gAdd(i1, f.x * (1.0 - f.y)); gAdd(i2, (1.0 - f.x) * f.y); gAdd(i3, f.x * f.y);
    // (on a face, where it is part rock it is rock, and so is whatever is too steep for earth to lie on: a metre's cell of
    // earth or tarmac beside it, drawn down a wall ten metres high, hung there in long red shards)
    // (and tarmac is laid on the level: up the foot of a bank it is the earth washed down there)
    if (uRoadL >= 0.0 && n.y < 0.95) for (int j = 0; j < 4; j++) { if (j >= gn) break; if (gL[j] == uRoadL && n.y + (tn(vWPos.xz * 1.7) - 0.5) * 0.08 < 0.9) gL[j] = uIds2.x; }
    if (uFace.x >= 0.0) {
      float face = smoothstep(0.7, 0.5, n.y), all = 0.0, rk = 0.0, sheer = smoothstep(0.62, 0.48, n.y);
      if (face > 0.0) {
        if (gn < 4 && sheer > 0.0) gAdd(uIds.y, 0.0);
        for (int j = 0; j < 4; j++) { if (j >= gn) break; if (gL[j] == uIds.y) rk = gW[j]; }
        if (max(rk, sheer) > 0.0) { for (int j = 0; j < 4; j++) { if (j >= gn) break; if (gL[j] != uIds.y) { float g = gW[j] * face * max(smoothstep(0.0, 0.25, rk), sheer); gW[j] -= g; all += g; } } for (int j = 0; j < 4; j++) { if (j >= gn) break; if (gL[j] == uIds.y) gW[j] += all; } }
      }
    }
#ifdef DEEP_GROUND
    for (int j = 0; j < 4; j++) { if (j >= gn) break; if (gL[j] == uRoadL) gTar += gW[j]; }
    // (seen from above, and near: gGoDown)
    if (uDeep > 0.0 && dist < uDeep && gwT > 0.6) gGoDown((vWPos - cameraPosition) / dist, dist, fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))));
#endif
    // blend by height: where one ground's relief stands higher it shows through
    vec4 cs[4];
    float hs[4];
    float top = -1.0;
    for (int j = 0; j < 4; j++) {
      if (j >= gn) break;
      vec4 lay = uLay[int(gL[j])];
      cs[j] = gColor(gL[j], lay.x);
#ifdef SEAM
      if (gSeamW > 0.0) { int li2 = int(gL[j]); float m = uMap2[li2]; if (m >= 0.0) cs[j] = mix(cs[j], gColor2(m, uLay2[li2].x), gSeamW); }
#endif
      if (gL[j] == uTea) cs[j].rgb = gTea(cs[j].rgb, dist);
      hs[j] = gW[j] + cs[j].a * lay.z;
      top = max(top, hs[j]);
    }
    float near = (1.0 - smoothstep(25.0, 140.0, dist)) * uRelief;
    vec3 alb = vec3(0.0), tilt = vec3(0.0);
    float rough = 0.0, sum = 0.0, hgt = 0.0;
    for (int j = 0; j < 4; j++) {
      if (j >= gn) break;
      int li = int(gL[j]);
      vec4 lay = uLay[li];
      float b = max(0.0, hs[j] - top + 0.16);
      sum += b;
#ifdef SEAM
      alb += cs[j].rgb * mix(uGain[li], uGain2[li], uMap2[li] >= 0.0 ? gSeamW : 0.0) * b;
#else
      alb += cs[j].rgb * uGain[li] * b;
#endif
      rough += lay.y * b;
      hgt += cs[j].a * b;
      if (near > 0.0) tilt += gTilt(gL[j], lay.x) * b;
    }
    alb /= sum; rough /= sum; tilt /= sum;
    // (a bare ground near its edge takes on its neighbours' colour, in patches, less on a track: BLEED)
    vec3 bleed = vec3(1.0);
    {
      vec4 mean = vec4(0.0);
      for (int j = 0; j < 4; j++) { if (j >= gn) break; mean += uAvgB[int(gL[j])] * max(0.0, hs[j] - top + 0.16); }
      mean /= sum;
      if (mean.w > 0.01) {
        vec4 bt = texture2D(uBare, (vWPos.xz - uCentre - uSplatO + uSplatRes) * uBareK);
        float k = mean.w * smoothstep(0.02, 0.2, bt.a) * (0.4 + 0.45 * tn(vWPos.xz * 0.31 + 3.7)) * mix(0.35, 1.0, smoothstep(2.0, 5.0, vTrk.x));
        bleed = mix(vec3(1.0), clamp(bt.rgb * bt.rgb / max(mean.rgb * vTint, vec3(0.002)), 0.4, 2.5), k); alb *= bleed;
      }
    }
    // (how much of it is bare earth or mud: where the rain stands in puddles)
    for (int j = 0; j < 4; j++) { if (j >= gn) break; if (gL[j] == uIds2.x || gL[j] == uIds2.y) gBare += max(0.0, hs[j] - top + 0.16); }
    gBare /= sum;
    // bare earth isn't one colour from verge to verge: paler where it has dried to dust and been worn, darker and redder
    // where it holds the damp, in patches some metres across and a few times that
    if (gBare > 0.0) {
      float e1 = tn(vWPos.xz * 0.19 + 13.0), e2 = tn(vWPos.xz * 0.61 + 29.0), e = smoothstep(0.2, 0.8, e1 * 0.62 + e2 * 0.38);
      alb *= mix(vec3(1.0), mix(vec3(0.74, 0.68, 0.64), vec3(1.2, 1.24, 1.3), e), gBare * (1.0 - 0.6 * uWet));
    }
    // a meadow: tufts and clumps of grass in it, lighter and darker (render/Grass.js stands its blades on the near
    // part), so it isn't a flat green out past the blades; a pattern finer than a pixel evens out to its mean
    float mw = 0.0;
    for (int j = 0; j < 4; j++) { if (j >= gn) break; if (gL[j] == uIds.x) mw += max(0.0, hs[j] - top + 0.16); }
    mw /= sum;
    if (mw > 0.0) {
      float px = length(fwidth(vWPos.xz));
      float t1 = tn(vWPos.xz * 1.6 + 3.1), t2 = tn(vWPos.xz * 0.42 + 7.7);
      float m = mix(0.5, t1, 1.0 - smoothstep(0.2, 0.5, px * 1.6)) * 0.55 + mix(0.5, t2, 1.0 - smoothstep(0.2, 0.5, px * 0.42)) * 0.45;
      alb *= 1.0 + (m - 0.5) * 0.55 * mw;
      // (and here and there gone to straw, or grazed thin)
      float dry = smoothstep(0.5, 0.85, tn(vWPos.xz * 0.085 + 41.0) * 0.6 + t2 * 0.4);
      alb *= mix(vec3(1.0), vec3(1.42, 1.12, 1.15), dry * mw * 0.8);
      // (and past the blades that stand on it, blades drawn in it)
      float bl = mw * smoothstep(0.3, 0.75, dist / uBlades) * (1.0 - smoothstep(160.0, 300.0, dist));
      if (bl > 0.01) alb *= mix(1.0, gBlades(vWPos.xz, normalize(cameraPosition - vWPos), n, px), bl);
    }
    // a worn track (world/Worn.js; vTrk: m off its wheel line's middle, m along it, its ruts' depth, m off the line its
    // bare earth reaches): its two ruts pressed hard and dark, the tread marks in them, water standing in them in the
    // mud; the hump between them grown over in clumps of grass; and the verge's grass reaching in to a ragged edge, not
    // a line. In earth and mud only (the rock and the gravel show as they are), out to where it is under a pixel.
    vec3 trkTilt = vec3(0.0);
    float trkSnow = 0.0, trkRut = 0.0;   // (snow driven hard: how much of a track it is here, and of its two ruts)
    vec2 trkS = vec2(0.0), trkU = vec2(0.0);   // (which way the track runs there, and across it)
    if (vTrk.x < 8.0 && vTrk.z > 0.002) {
      float wd = 0.0, wm = 0.0, ws = 0.0;
      for (int j = 0; j < 4; j++) {
        if (j >= gn) break;
        float b = max(0.0, hs[j] - top + 0.16) / sum;
        if (gL[j] == uIds2.x) wd += b; else if (gL[j] == uIds2.y) wm += b; else if (gL[j] == uSnow || gL[j] == uSand) ws += b;
      }
      // (and none where a triangle reaches off the track: its vertex there has none, u and depth 9, and between it and
      // one on the track u runs back through the ruts' place, a false pair of ruts along the edge of the track's reach,
      // stepped as the vertices are; no rut is 40 cm deep, so the depth there gives it away)
      float fade = (1.0 - smoothstep(70.0, 130.0, dist)) * (1.0 - smoothstep(0.4, 0.9, vTrk.z)), soft = wd + wm + ws;
      // (soupy mud has closed over most of what was worn in it: a trace along stretches, not a pair of straight ditches)
      fade *= 1.0 - max(0.7, smoothstep(0.15, 0.7, vWet.z)) * wm * (0.55 + 0.45 * smoothstep(0.35, 0.6, tn(vWPos.xz * 0.37 + 23.0)));
      if (fade * soft > 0.0) {
        float u = vTrk.x, au = abs(u), s = vTrk.y, dep = vTrk.z;
        float px = max(length(fwidth(vWPos.xz)), 1e-3), aa = px * 0.5;
        // the nearer rut: how far off its middle, its floor, and the slope of the ground across the track there
        float r = abs(au - ${GAUGE.toFixed(3)});
        float inRut = 1.0 - smoothstep(${RUT.toFixed(3)} - 0.07 - aa, ${RUT.toFixed(3)} + aa, r);
        float rx = r / ${RUT.toFixed(3)}, dHdr = r < ${RUT.toFixed(3)} ? dep * mix(8.0 * rx * rx * rx * (1.0 - rx * rx * rx * rx), 4.0 * rx * (1.0 - rx * rx), wm / soft) / ${RUT.toFixed(3)} : r < ${(RUT + 0.4).toFixed(3)} ? dep * 0.18 * ${(Math.PI / 0.4).toFixed(4)} * cos((r - ${RUT.toFixed(3)}) / 0.4 * 3.14159) : 0.0;
        float dHdu = dHdr * sign(au - ${GAUGE.toFixed(3)}) * sign(u);
        // (the way across the track, from how u changes over the pixel)
        vec2 dpx = dFdx(vWPos.xz), dpy = dFdy(vWPos.xz);
        float dux = dFdx(u), duy = dFdy(u), det = dpx.x * dpy.y - dpx.y * dpy.x;
        vec2 gu = abs(det) > 1e-10 ? vec2(dux * dpy.y - duy * dpx.y, duy * dpx.x - dux * dpy.x) / det : vec2(0.0);
        gu /= max(length(gu), 1e-4); trkU = gu; trkS = vec2(gu.y, -gu.x);
        trkTilt = -vec3(gu.x, 0.0, gu.y) * dHdu * fade * soft * (1.0 - smoothstep(0.08, 0.3, px));
        // the washboard on its bare earth (world/Worn.js ripple, the physics' own): ripples across it, lit as relief
        // (their slopes a little steeper to the eye than they are, a tenth, as a low sun's shadows make them look) and
        // banded, the loose grit and dust gathered darker in the troughs, the crests beaten paler; gone where a pixel is
        // too coarse for them
        float rpat = smoothstep(0.42, 0.62, tn(vec2(s * 0.045, 11.3))) * (0.8 + 0.4 * (tn(vec2(s * 0.09, 4.7)) - 0.5));
        float dsx = dFdx(s), dsy = dFdy(s);
        if (rpat > 0.0 && px < 0.12) {
          vec2 gs = abs(det) > 1e-10 ? vec2(dsx * dpy.y - dsy * dpx.y, dsy * dpx.x - dsx * dpy.x) / det : vec2(0.0);
          gs /= max(length(gs), 1e-4);
          float k = ${(2 * Math.PI / RIPPLE).toFixed(4)}, dHds = -${RIPPLE_H.toFixed(4)} * k * cos(k * s);
          float rk = rpat * (1.0 - smoothstep(vTrk.w - 0.3, vTrk.w + 0.15, au)) * wd * fade * smoothstep(0.0, 0.03, dep) * (1.0 - smoothstep(0.05, 0.12, px));
          trkTilt -= vec3(gs.x, 0.0, gs.y) * dHds * rk * 1.6;
          alb *= 1.0 - 0.1 * sin(k * s) * rk;
        }
        // tread marks across the ruts, a quarter of a metre apart, chevrons (gone where a pixel is coarser)
        float tread = 0.5 + 0.5 * sin(s * 26.0 + r * 11.0 + tn(vec2(s * 0.3, au)) * 6.0);
        float treadA = 1.0 - smoothstep(0.02, 0.07, px);
        float floorK = 1.0 - smoothstep(0.0, ${RUT.toFixed(3)}, r);
        // the track's bare earth: browner and darker than the dry ground (trodden, and damp in stretches)
        float verge0 = smoothstep(vTrk.w - 0.2, vTrk.w + 0.25, au);
        float damp = smoothstep(0.35, 0.75, tn(vec2(s * 0.07, 1.7)));
        float bare = (1.0 - verge0) * wd * fade;
        alb *= mix(vec3(1.0), vec3(0.8, 0.72, 0.6) * (1.0 - 0.18 * damp), bare);
        alb *= mix(vec3(1.0), vec3(0.74, 0.71, 0.68) * (1.0 - 0.14 * tread * treadA * floorK), inRut * soft * fade);
        // (up a climb they have drained, from one in ten on and all the way by one in four and a half: dry packed earth,
        // matt. Damp and polished, the ruts of a hill climb shone white against a low sun)
        float drained = 1.0 - smoothstep(0.976, 0.995, normalize(vWNormal).y);
        rough = mix(rough, mix(0.72, 0.95, drained), inRut * soft * fade);
        trkSnow = ws * fade * (1.0 - smoothstep(vTrk.w - 0.1, vTrk.w + 0.5, au + (tn(vec2(s * 0.7, au)) - 0.5) * 0.8)); trkRut = ws * fade * inRut * (0.75 + 0.25 * tread * treadA);
        // (close to, more than paint: the prints of all the tyres before pressed in the floors, lane beside lane, each its own way worn; crumbs of
        // earth along the ruts' edges and loose on the crown between them)
        if (uRelief > 0.0 && px < 0.1 && wd + wm > 0.02 && abs(det) > 1e-10) {
          vec2 gs = vec2(dsx * dpy.y - dsy * dpx.y, dsy * dpx.x - dsx * dpy.x) / det; gs /= max(length(gs), 1e-4);
          float ew = (wd * (1.0 - 0.45 * drained * wd) + wm) * fade, f3 = 1.0 - smoothstep(0.012, 0.05, px), es = max(0.012, px);
          if (f3 > 0.0 && inRut > 0.02) {
            float p0 = gPacked(s, u, f3), ps = gPacked(s + es, u, f3) - p0, pu = gPacked(s, u + es, f3) - p0, k = inRut * ew * smoothstep(0.25, 0.6, tn(vec2(s * 0.11, 31.0 + sign(u) * 3.0)) + 0.18);
            trkTilt -= (vec3(gs.x, 0.0, gs.y) * ps + vec3(gu.x, 0.0, gu.y) * pu) / es * 0.95 * k; alb *= 1.0 - 0.2 * k * f3 * (1.0 - smoothstep(0.003, 0.016, p0));
          }
          float lip = (1.0 - smoothstep(0.0, 0.2, abs(r - ${(RUT + 0.05).toFixed(3)}))) * (1.0 - 0.7 * verge0), cl = (0.75 * lip + 0.18 * (1.0 - inRut) * (1.0 - verge0)) * ew, fc = 1.0 - smoothstep(0.03, 0.1, px);
          if (cl * fc > 0.02) {
            float c0 = gClots(vWPos.xz, fc, f3), cx = gClots(vWPos.xz + vec2(es, 0.0), fc, f3) - c0, cz = gClots(vWPos.xz + vec2(0.0, es), fc, f3) - c0;
            trkTilt -= vec3(cx, 0.0, cz) / es * cl; alb *= 1.0 - 0.16 * cl * fc * (1.0 - smoothstep(0.0, 0.012, c0));
          }
        }
        // the hump's grass in clumps; the verge's to a ragged edge
        float clump = tn(vec2(s * 0.6, u * 0.9) + 4.7) * 0.6 + tn(vWPos.xz * 3.3) * 0.4;
        float hump = (1.0 - smoothstep(${(GAUGE - RUT - 0.12).toFixed(3)} - aa, ${(GAUGE - RUT).toFixed(3)} + aa, au)) * smoothstep(0.32, 0.55, clump);
        float rag = (tn(vec2(s * 0.8, au * 1.6) + 9.1) - 0.5) * 0.7 + (tn(vWPos.xz * 2.2 + 1.3) - 0.5) * 0.35;
        float verge = smoothstep(vTrk.w - 0.2 - aa, vTrk.w + 0.25 + aa, au + rag);
        // (and out to a ragged edge of its own a metre or so beyond, well inside the track's reach: past that the
        // ground's own, which on bare earth stopped short where the vertices stop carrying the track, in steps; the
        // grass's twin, render/Grass.js VERGE_OUT)
        verge *= 1.0 - smoothstep(${(VERGE_OUT - 0.1).toFixed(2)} - aa, ${(VERGE_OUT + 0.1).toFixed(2)} + aa, au + (tn(vec2(s * 0.45, 2.9 + au * 0.7)) - 0.5) * 0.9 + (tn(vec2(s * 1.9, 7.7 + au * 2.3)) - 0.5) * 0.4);
        float over = max(hump * 0.92, verge) * wd * fade * uGrassy;
        if (over > 0.0) {
          vec3 ga = gColor(uIds.x, uLay[int(uIds.x)].x).rgb * uGain[int(uIds.x)] * uVerge;
          alb = mix(alb, ga * (0.85 + 0.3 * clump), over);
          rough = mix(rough, uLay[int(uIds.x)].y, over);
        }
        // wet: in the mud its ruts, and water standing along stretches of them; on earth, damp in their floors
        float pn = tn(vec2(s * 0.16, 2.3 + sign(u) * 5.0));
        // (water is there or it isn't, its edge in and out among the lumps: thinned out to nothing it lay over the mud like a band of smoke; and a tyre just through here has ploughed it under)
        float ragged = (tn(vWPos.xz * 1.9 + 3.1) - 0.5) * 0.9 + (tn(vWPos.xz * 6.5) - 0.5) * 0.45 + (tn(vWPos.xz * 19.0) - 0.5) * 0.12, fresh = 1.0 - smoothstep(0.004, 0.03, max(gHeap, vWet.w * ${RUT_FULL.toFixed(2)}));
        float need = mix(1.5, 0.62, smoothstep(0.4 - 0.25 * uDeepMud, 0.62 - 0.25 * uDeepMud, pn)) + ragged;
        gTrkPool = smoothstep(need - 0.05, need + 0.05, floorK) * wm * smoothstep(0.08, 0.2, fade) * fresh;
        // (and after rain, on earth too, over half their length: puddles a few metres long, wet earth between them,
        // filled up from the floor as the rain has filled them, uPond, to the edge the physics' twin finds,
        // world/Worn.js rainWater: where the rut is 1 - 0.65 of the fill as deep as at its middle)
        float fk = uPond * smoothstep(0.48, 0.6, tn(vec2(s * 0.32, 7.1 + sign(u) * 5.0))), pe = 1.0 - 0.65 * fk;
        // (its edge in and out round the clods and the lugs' prints: straight down both sides it was a strip of grey tape)
        pe += ((tn(vWPos.xz * 2.6 + 3.1) - 0.5) * 0.34 + (tn(vWPos.xz * 8.5) - 0.5) * 0.2) * fade * min(1.0, fk * 4.0) + ragged * 0.6 * wm;
        gTrkPool = max(gTrkPool, smoothstep(pe - 0.12, pe + 0.04, floorK) * smoothstep(0.0, 0.15, fk) * (wd * fade + wm * smoothstep(0.08, 0.2, fade)) * fresh);
        gTrkWet = inRut * fade * (wm * 0.75 + wd * (0.12 + 0.3 * damp)) * (1.0 - drained);
      }
    }
    // tyre tracks (render/TrackMap.js): the ground the tyres have just rolled over, pressed darker (grass crushed browner,
    // mud smoothed and wet), the lugs of the tread printed in it across the way they rolled (smeared where they spun),
    // the track's walls and the lugs lit as relief; gone where a pixel is too coarse to show them
    vec3 tyreTilt = vec3(0.0), spoil = vec3(0.0); float trkPress = 0.0, spoilW = 1.0, trkPrint = 0.0;
    float tpx = max(length(fwidth(vWPos.xz)), 1e-3);
    if (vWPos.x > uTrkWin.x && vWPos.z > uTrkWin.y && vWPos.x < uTrkWin.z && vWPos.z < uTrkWin.w && tpx < 0.3) {
      vec2 tuv = vWPos.xz / uTrkSpan;
      vec4 tm = texture(uTrkMap, tuv);
      // (its edge crisp: the picture's pixels are 6 cm, and filtered they soften a track's edge to a blur)
      float st = smoothstep(0.06, 0.3, tm.r) * min(1.0, tm.r * 1.5) * (1.0 - smoothstep(0.1, 0.3, tpx));
      // (what it shoved aside in a low bank along either side of it, broken into lumps: the most of snow and mud, a little of dry earth)
      if (uRelief > 0.0 && tpx < 0.12) {
        float q = 0.13 / uTrkSpan, ra = texture(uTrkMap, tuv + vec2(q, 0.0)).r, rb = texture(uTrkMap, tuv - vec2(q, 0.0)).r, rc = texture(uTrkMap, tuv + vec2(0.0, q)).r, rd = texture(uTrkMap, tuv - vec2(0.0, q)).r;
        float by = max(max(ra, rb), max(rc, rd)) * (1.0 - st); vec2 to = vec2(rb - ra, rd - rc); float tl = length(to);
        if (by > 0.05 && tl > 0.05) { spoil = vec3(to.x, 0.0, to.y) / tl * by * (0.45 + 0.7 * tn(vWPos.xz * 7.0)) * (1.0 - smoothstep(0.05, 0.12, tpx));
          float sk = 0.0; for (int j = 0; j < 4; j++) { if (j >= gn) break; sk += uTrkL[int(gL[j])].y * max(0.0, hs[j] - top + 0.16); }
          spoil *= min(1.0, sk / sum * 20.0);
          // (fresh from under the crust, it is darker than what it lies on; snow's is not)
          alb *= 1.0 - (uSnow >= 0.0 ? 0.0 : 0.22) * min(1.0, length(spoil)) * smoothstep(0.3, 0.6, tn(vWPos.xz * 11.0)); }
      }
      if (st > 0.02) {
        vec4 L = vec4(0.0);
        for (int j = 0; j < 4; j++) { if (j >= gn) break; L += uTrkL[int(gL[j])] * max(0.0, hs[j] - top + 0.16); }
        L /= sum;
        // (which way, how far and how clean by its nearest pixel alone, carried on from that pixel's middle: read between two, where
        // the back tyre's print lies over the front one's, the two distances mixed ran the lugs together into dots)
        vec2 tz = vec2(textureSize(uTrkMap, 0)), tp = tuv * tz;
        vec4 tk = texelFetch(uTrkMap, ivec2(mod(floor(tp), tz)), 0); if (tk.r < 0.04) tk = tm;
        float clean = clamp(trkClean(tk), 0.0, 1.0);
        vec2 dir = trkDir(tk);
        float ac = clamp(tm.g / tm.r * 2.0 - 1.0, -1.0, 1.0);
        // the lugs: chevrons down the middle of the tread, 11 cm apart, staggered blocks on its shoulders
        // (by how far the tyre had rolled: they follow it round a bend)
        float al = trkRolled(tk) + dot((fract(tp) - 0.5) * uTrkSpan / tz.x, dir), seen = 1.0;
        // (and they have depth: the eye, looking along the ground, sees into each print past its near edge, so what is met lies a little further on, the
        // deeper the further (parallax: twice over is near enough for so shallow a thing); and the sun, as low as it stands, leaves its side away from it dark)
        if (uRelief > 0.0 && tpx < 0.02) {
          vec3 V = normalize(cameraPosition - vWPos); vec2 vt = V.xz / max(V.y, 0.22), lt2 = uLightD.xz / max(uLightD.y, 0.2), pr = vec2(-dir.y, dir.x); float dp = L.y * 0.55 * clean, al0 = al, ac0 = ac;
          for (int j = 0; j < 2; j++) { vec2 o = -vt * dp * trkLug(al, ac); al = al0 + dot(o, dir); ac = clamp(ac0 + dot(o, pr) / 0.14, -1.0, 1.0); }
          vec2 o = lt2 * dp * 0.5; seen = 1.0 - 0.5 * clamp((trkLug(al, ac) - trkLug(al + dot(o, dir), ac + dot(o, pr) / 0.14)) * 1.6, 0.0, 1.0) * (1.0 - smoothstep(0.008, 0.02, tpx));
        }
        float sh = smoothstep(0.55, 0.65, abs(ac));
        float ph = fract(al / ${LUG} + abs(ac) * 0.45 * (1.0 - sh) + sh * 0.5);
        float sn = sin(6.2832 * ph), lt = clamp(sn * 1.25 + 0.5, 0.0, 1.0);
        float lug = lt * lt * (3.0 - 2.0 * lt); trkPrint = st * clean;
        float dLug = 6.0 * lt * (1.0 - lt) * 1.25 * 6.2832 * cos(6.2832 * ph) / 0.11;
        float la = (1.0 - smoothstep(0.012, 0.04, tpx)) * clean * st;
        // (dry sand crumbles as the lug leaves it: a soft print, broken here and there)
        float crumb = 0.0; for (int j = 0; j < 4; j++) { if (j >= gn) break; if (gL[j] == uSand) crumb += max(0.0, hs[j] - top + 0.16) / sum; }
        if (crumb > 0.0) { float s1 = 0.5 + 0.5 * sn, br = 0.45 + 0.55 * smoothstep(0.25, 0.6, tn(vWPos.xz * 4.7)); lug = mix(lug, s1 * br, crumb); dLug = mix(dLug, 3.1416 * cos(6.2832 * ph) / 0.11 * br * 0.8, crumb); }
        // (the walls: how hard the ground was pressed a pixel to either side)
        float ex = 1.0 / float(textureSize(uTrkMap, 0).x);
        float gx = texture(uTrkMap, tuv + vec2(ex, 0.0)).r - texture(uTrkMap, tuv - vec2(ex, 0.0)).r;
        float gz = texture(uTrkMap, tuv + vec2(0.0, ex)).r - texture(uTrkMap, tuv - vec2(0.0, ex)).r;
        float wallK = L.y * 1.4 * (1.0 - smoothstep(0.04, 0.12, tpx));
        tyreTilt = vec3(gx, 0.0, gz) / (2.0 * ex * uTrkSpan) * wallK + vec3(dir.x, 0.0, dir.y) * dLug * L.y * 0.5 * la;
        float tl = length(tyreTilt);
        if (tl > 0.8) tyreTilt *= 0.8 / tl;
        vec3 press = mix(vec3(1.0 - L.x), vec3(1.0 - L.x * 0.55, 1.0 - L.x * 0.75, 1.0 - L.x * 1.5), L.w);
        alb *= mix(vec3(1.0), press, st) * (1.0 - mix(0.26, 0.13, crumb) * lug * la * step(0.001, L.y)) * mix(1.0, seen, la);
        // turf torn up where a tyre spun or slid on it (its print smeared): the soil under it, damp and dark
        // (render/Grass.js takes the blades away there)
        float torn = L.w * st * (1.0 - smoothstep(0.25, 0.6, clean)) * smoothstep(0.35, 0.6, tm.r);
        if (torn > 0.01 && uIds2.x >= 0.0) {
          vec4 soil = gColor(uIds2.x, uLay[int(uIds2.x)].x);
          alb = mix(alb, soil.rgb * uGain[int(uIds2.x)] * 0.7, torn);
        }
        rough = mix(rough, rough * (1.0 - L.z), st); trkTilt *= 1.0 - 0.75 * st;
        float ps = 0.0; for (int j = 0; j < 4; j++) { if (j >= gn) break; if (gL[j] == uSnow) ps += max(0.0, hs[j] - top + 0.16) / sum; }
        alb *= mix(vec3(1.0), vec3(0.9, 0.99, 1.1), st * ps); trkPress = st * ps;
        gTrkWet = max(gTrkWet, st * L.z * (1.0 - ps));
      }
    }
    // churned mud: a mud hole or field that trucks have been through before, old ruts crossing it, each pair one
    // truck's wheels, wandering and here and there worn out; their floors darker and wet, water standing along
    // stretches, the spoil beside them, their walls lit as relief (drawn only: the ground the tyres find is as it was)
    vec3 churnTilt = vec3(0.0);
    {
      float wmud = 0.0;
      for (int j = 0; j < 4; j++) { if (j >= gn) break; if (gL[j] == uIds2.y) wmud += max(0.0, hs[j] - top + 0.16); }
      float cf = wmud / sum * (1.0 - smoothstep(55.0, 120.0, dist)) * (1.0 - smoothstep(0.12, 0.45, tpx));
      if (cf > 0.0) {
        float inAll = 0.0, poolC = 0.0;
        for (int k = 0; k < 2; k++) {
          float fk = float(k);
          vec2 dir = k == 0 ? vec2(0.809, 0.588) : vec2(-0.391, 0.921), side = vec2(-dir.y, dir.x);
          float along = dot(vWPos.xz, dir);
          float across = dot(vWPos.xz, side) + (tn(vec2(along * 0.045, fk * 9.1)) - 0.5) * 8.0 + (tn(vec2(along * 0.13, fk * 3.3)) - 0.5) * 1.4;
          // a track every 9 m across, each worn in along some stretches and gone along others, broken up
          float lane = floor(across / 9.0), c = across - (lane + 0.5) * 9.0 + (th(vec2(lane, fk)) - 0.5) * 3.0;
          float on = smoothstep(0.5, 0.68, tn(vec2(along * 0.035 + lane * 3.7, lane * 1.3 + fk * 5.0))) * smoothstep(0.25, 0.5, tn(vec2(along * 0.4, lane * 2.9 + fk)));
          if (on <= 0.0) continue;
          float w = 0.17 + 0.12 * tn(vec2(along * 0.3, lane + fk * 3.0)), aa = tpx * 0.7;
          float r = abs(abs(c) - 0.8);
          float inR = (1.0 - smoothstep(w - 0.06 - aa, w + aa, r)) * on;
          float dep = 0.06 * on * (0.5 + tn(vec2(along * 0.2, lane + fk * 7.0)));
          // (the rut's profile, cos squared, and the spoil a little proud beside it: its slope across)
          float dHdr = r < w ? dep * 1.5708 / w * sin(3.1416 * r / w) : r < w + 0.3 ? dep * 0.25 * 3.1416 / 0.3 * cos((r - w) / 0.3 * 3.1416) : 0.0;
          churnTilt -= vec3(side.x, 0.0, side.y) * dHdr * sign(abs(c) - 0.8) * sign(c);
          inAll = max(inAll, inR);
          // (water standing only in the odd hollow of one)
          poolC = max(poolC, inR * smoothstep(0.72, 0.85, tn(vec2(along * 0.25 + lane * 2.1, fk * 4.0 + lane))) * (1.0 - smoothstep(0.0, w * 0.7, r)));
        }
        churnTilt *= cf * (1.0 - smoothstep(0.03, 0.12, tpx));
        alb *= mix(vec3(1.0), vec3(0.66, 0.64, 0.62), inAll * cf);
        rough = mix(rough, rough * 0.75, inAll * cf);
        gTrkWet = max(gTrkWet, inAll * cf * 0.45);
        gTrkPool = max(gTrkPool, poolC * cf * mix(0.6, 1.0, uDeepMud));
      }
    }
    // deep mud, and mud worked by tyres: a thick wet paste, not the crust the ground's picture was taken of. Its colours
    // run together, its grain is smoothed over, and it lies in soft lumps and folds a hand to a stride across, shining on
    // their backs, water in the hollows between them where it is softest
    {
      float mudW = 0.0;
      for (int j = 0; j < 4; j++) { if (j >= gn) break; if (gL[j] == uIds2.y) mudW += max(0.0, hs[j] - top + 0.16); }
      mudW /= sum;
      // (from a way off its lumps hide each other's shine: the earth's own brown, not a film of sky over all of it)
      { float off = mudW * smoothstep(7.0, 30.0, dist); rough = mix(rough, 1.0, 0.85 * off); alb = mix(alb, uMudAvg * vec3(1.08, 0.98, 0.7), 0.6 * off); gMudOff = off * tex; gSilt = mudW * tex; }
      float worked = max(smoothstep(0.03, 0.2, vWet.w), smoothstep(0.01, 0.06, gHeap));
      float sl = mudW * max(smoothstep(0.1, 0.75, vWet.z), worked) * (1.0 - smoothstep(45.0, 110.0, dist)) * (1.0 - 0.6 * trkPrint);      // (a tyre that rolled clean leaves its print in it, not lumps)
      if (sl > 0.01) {
        vec2 q = vWPos.xz + (vec2(tn(vWPos.xz * 1.3 + 3.1), tn(vWPos.xz * 1.3 + 17.7)) - 0.5) * 0.7;
        float e = max(0.025, tpx), f1 = 1.0 - smoothstep(0.12, 0.4, tpx), f2 = 1.0 - smoothstep(0.04, 0.13, tpx);
        float h0 = gLump(q, f1, f2);
        vec2 dh = vec2(gLump(q + vec2(e, 0.0), f1, f2), gLump(q + vec2(0.0, e), f1, f2)) - h0;
        // (pressed flat in a tyre's own print, st; heaped beside it)
        churnTilt = mix(churnTilt, -vec3(dh.x, 0.0, dh.y) / e * (0.75 + 0.35 * worked), sl);
        tilt *= 1.0 - 0.72 * sl;
        float up = smoothstep(0.02, 0.085, h0);
        // (what the tyres have turned up is fresh from under the crust: darker, its stones in it and not on it, and broken in clods)
        alb = mix(alb, uMudAvg * (0.72 + 0.5 * up) * mix(1.0, 0.8, worked), mix(0.62, 0.86, worked) * sl);
        if (gHeap > 0.01 && tpx < 0.06) { float hk = smoothstep(0.01, 0.08, gHeap) * sl, c0 = gClots(q * 0.8, f1, f2), ce = max(0.012, tpx); vec2 cd = vec2(gClots((q + vec2(ce, 0.0)) * 0.8, f1, f2), gClots((q + vec2(0.0, ce)) * 0.8, f1, f2)) - c0; churnTilt -= vec3(cd.x, 0.0, cd.y) / ce * 1.3 * hk; alb *= 1.0 + 0.35 * hk * (smoothstep(0.0, 0.03, c0) - 0.5); }
        // (it shines where the water stands in it, down between its lumps; their backs are gritty and duller, drained)
        float grit = mix(0.5, tn(vWPos.xz * 57.0), 1.0 - smoothstep(0.008, 0.03, tpx)), low = 1.0 - smoothstep(0.012, 0.055, h0);
        rough = mix(rough, mix(0.66 + 0.24 * (grit - 0.5), 0.36, low), sl); alb *= 1.0 + 0.3 * (grit - 0.5) * sl;
        gTrkWet = max(gTrkWet, sl * (0.36 + 0.5 * low));
        gTrkPool = max(gTrkPool, (1.0 - smoothstep(0.018, 0.034, h0)) * smoothstep(0.55, 0.95, vWet.z) * smoothstep(0.5, 0.75, tn(vWPos.xz * 0.21 + 41.0)) * mudW * f1);
      }
    }
    // snow and ice: their own relief and light, not only a picture of them
    {
      float snowW = 0.0, iceW = 0.0, sandW = 0.0;
      for (int j = 0; j < 4; j++) { if (j >= gn) break; float b = max(0.0, hs[j] - top + 0.16); if (gL[j] == uSnow) snowW += b; else if (gL[j] == uIce) iceW += b; else if (gL[j] == uSand) sandW += b; }
      snowW /= sum; iceW /= sum; sandW /= sum;
      vec2 wq = vec2(dot(vWPos.xz, uWindDir), dot(vWPos.xz, vec2(-uWindDir.y, uWindDir.x)));
      if (snowW > 0.01) {
        float pressed = smoothstep(0.02, 0.1, vWet.w), fade = 1.0 - smoothstep(90.0, 420.0, dist);
        float e = max(0.03, tpx * 1.2), f1 = 1.0 - smoothstep(0.1, 0.5, tpx), f2 = 1.0 - smoothstep(0.02, 0.06, tpx);
        float h0 = gDrift(wq, f1, f2), hx = gDrift(wq + vec2(e, 0.0), f1, f2) - h0, hz = gDrift(wq + vec2(0.0, e), f1, f2) - h0;
        vec2 sl = (hx * uWindDir + hz * vec2(-uWindDir.y, uWindDir.x)) / e;
        tilt *= 1.0 - 0.6 * snowW;
        churnTilt = mix(churnTilt, vec3(-sl.x, 0.0, -sl.y) * 1.25 * fade, snowW * (1.0 - 0.75 * pressed));
        // (its picture run almost even, a breath of blue in its hollows, where only the sky's light comes round to it)
        float lum = dot(alb, vec3(0.3333)), low = smoothstep(0.16, 0.02, h0);
        alb = mix(alb, mix(vec3(lum * 0.8), vec3(0.6, 0.618, 0.645), 0.75) * mix(vec3(1.0), vec3(0.84, 0.92, 1.03), max(low * fade, 0.7 * pressed)), 0.9 * snowW);
        // (a driven track: pressed grey, a little grit in it, its two ruts polished bluer and darker)
        alb *= mix(vec3(1.0), vec3(0.8, 0.82, 0.85) * (0.92 + 0.16 * tn(vWPos.xz * 1.9)), trkSnow * snowW) * mix(vec3(1.0), vec3(0.74, 0.8, 0.88), trkRut * snowW);
        churnTilt *= 1.0 - 0.7 * trkSnow;
        rough = mix(rough, mix(0.72, 0.42, trkRut), snowW);
        if (uRelief > 0.0) {
          // (driven snow, close to: the prints of those before, crumbs along the edges, loose lumps where the plough's bank begins)
          float edge = trkSnow * (1.0 - trkSnow) * 4.0, f3 = 1.0 - smoothstep(0.012, 0.045, tpx), worn = trkSnow * snowW;
          if (worn > 0.02 && f3 > 0.0 && dot(trkS, trkS) > 0.5) {
            float s = vTrk.y, u = vTrk.x, es = max(0.012, tpx), p0 = gPacked(s, u, f3), ps = gPacked(s + es, u, f3) - p0, pu = gPacked(s, u + es, f3) - p0;
            vec2 g = (trkS * ps * sign(dot(trkS, vec2(dFdx(s) * dFdx(vWPos.x) + dFdy(s) * dFdy(vWPos.x), dFdx(s) * dFdx(vWPos.z) + dFdy(s) * dFdy(vWPos.z)))) + trkU * pu) / es;
            churnTilt -= vec3(g.x, 0.0, g.y) * 0.9 * worn * (1.0 - pressed * 0.4); alb *= 1.0 - 0.1 * worn * f3 * (1.0 - smoothstep(0.004, 0.018, p0));
          }
          float cl = (0.25 * (1.0 - trkSnow) * pressed + edge * 0.9 + 0.12) * snowW, fc = 1.0 - smoothstep(0.03, 0.1, tpx);
          if (cl * fc > 0.02) {
            float ec = max(0.012, tpx), c0 = gClots(vWPos.xz, fc, f3), cx = gClots(vWPos.xz + vec2(ec, 0.0), fc, f3) - c0, cz = gClots(vWPos.xz + vec2(0.0, ec), fc, f3) - c0;
            churnTilt -= vec3(cx, 0.0, cz) / ec * cl; alb *= mix(vec3(1.0), vec3(0.9, 0.94, 1.0), cl * fc * smoothstep(0.012, 0.0, c0) * 0.5);
          }
        }
        gSnow = snowW * tex; churnTilt *= 1.0 - 0.8 * trkPress; churnTilt += spoil * snowW; spoilW = 1.0 - snowW;
        // (glitter: here and there a grain that lies just so; another every step you take)
        if (dist < 40.0) {
          vec2 gc = floor(vWPos.xz * 85.0); vec3 vd = normalize(cameraPosition - vWPos);
          float g = th(gc + floor(vd.xz * 19.0) * 7.0 + floor(vd.y * 23.0) * 3.0);
          gSpark = snowW * smoothstep(0.9972, 0.9996, g) * (1.0 - smoothstep(0.004, 0.022, tpx)) * (1.0 - pressed);
        }
      }
      if (sandW > 0.01) {
        float pressed = smoothstep(0.02, 0.1, vWet.w), fade = 1.0 - smoothstep(70.0, 260.0, dist);
        // (none on a slip face: there it only runs)
        float calm = smoothstep(0.86, 0.93, normalize(vWNormal).y);
        float e = max(0.012, tpx), f1 = 1.0 - smoothstep(0.2, 0.7, tpx), f2 = (1.0 - smoothstep(0.02, 0.07, tpx)) * calm;
        float h0 = gRipple(wq, f1, f2), hx = gRipple(wq + vec2(e, 0.0), f1, f2) - h0, hz = gRipple(wq + vec2(0.0, e), f1, f2) - h0;
        vec2 sl = (hx * uWindDir + hz * vec2(-uWindDir.y, uWindDir.x)) / e;
        tilt *= 1.0 - 0.75 * sandW;
        churnTilt = mix(churnTilt, vec3(-sl.x, 0.0, -sl.y) * fade, sandW * (1.0 - 0.85 * max(pressed, trkSnow)));
        float grey = dot(alb, vec3(0.3333)); vec3 even = uSandEven * bleed;
        alb = mix(alb, mix(alb, even, 0.6) * (0.94 + 0.1 * smoothstep(0.0, 0.01, h0 - 0.05 * tn(wq * vec2(0.9, 0.35) + 3.0))), sandW);
        // (a flat sheet of it a way off, too smooth for its ripples to show, read as muddy water standing there: the wind's
        // streaks along it, lighter and darker, coarse grains left in the hollows, and its long swells across the wind)
        { float s1 = tn(wq * vec2(0.55, 0.05) + 3.7), s2 = tn(wq * vec2(2.3, 0.16) + 11.0), s3 = tn(wq * vec2(0.11, 0.035) + 23.0), k2 = 1.0 - smoothstep(0.12, 0.5, tpx), k1 = 1.0 - smoothstep(0.6, 2.4, tpx);
          float band = (s1 - 0.5) * 0.2 * k1 + (s2 - 0.5) * 0.17 * k2 + (s3 - 0.5) * 0.14;
          alb *= mix(vec3(1.0), vec3(1.0 + band, 1.0 + band * 1.08, 1.0 + band * 1.25), sandW * calm * (1.0 - trkSnow)); }
        alb *= mix(vec3(1.0), vec3(0.9, 0.88, 0.86), sandW * trkSnow) * mix(vec3(1.0), vec3(0.8, 0.78, 0.76), sandW * trkRut);
        rough = mix(rough, 0.95, sandW);
      }
      if (iceW > 0.01) {
        // (deep clear ice is dark, the lake under it; white where it has cracked, and milky where old snow froze into it)
        float cr = gCrack(vWPos.xz) * (1.0 - smoothstep(0.05, 0.6, tpx) * 0.7), milk = smoothstep(0.5, 0.82, tn(vWPos.xz * 0.06 + 12.0)) * 0.55 + 0.25 * smoothstep(0.55, 0.9, tn(vWPos.xz * 0.7));
        vec3 deep = mix(vec3(0.045, 0.085, 0.1), alb, 0.45);
        tilt *= mix(1.0, 0.3, smoothstep(30.0, 160.0, dist) * iceW); alb = mix(alb, mix(mix(deep, vec3(0.34, 0.45, 0.5), milk), vec3(0.68, 0.77, 0.82), cr * 0.85), iceW);
        rough = mix(rough, 0.07 + 0.16 * milk + 0.3 * cr, iceW);
        tilt *= 1.0 - 0.88 * iceW;
        gIce = iceW * tex * (1.0 - 0.6 * cr);
      }
    }
    churnTilt += spoil * spoilW;
    diffuseColor.rgb = mix(diffuseColor.rgb, alb * vTint, tex);
    gRough = mix(0.95, rough, tex);
    gH = mix(0.5, hgt / sum, tex);
    gNW = normalize(gNW + tilt * near * 0.9 + trkTilt * tex + tyreTilt * tex + churnTilt * tex);
    // bare rock in relief (a hill's rock is not a smooth bank with a picture of rock on it, world/Bedrock.js): its beds
    // as ledges up a face and stair steps across a slab, its joints as cracks between blocks, darker in the recesses;
    // reckoned in the map's frame from the ground's height before it (baseY), as its vertices near by are moved; out
    // where a ledge is under a few pixels it evens out, and farther the benches go on, every few beds, each bed a
    // shade of its own while it is a few pixels thick, until they too are under a few pixels
    float rw0 = 0.0;
    for (int j = 0; j < 4; j++) { if (j >= gn) break; if (gL[j] == uIds.y) rw0 += max(0.0, hs[j] - top + 0.16); }
    float rk0 = rw0 / sum;
    vec3 n0 = normalize(vWNormal);
    // its faces photographed: broken blocks and tall slabs, each here and there by the ten metres, at their own size and
    // four times it, one over the other, so there is always a crack to see the size of the wall by; matt, in the rock's
    // own colour, darker in its cracks
    float cw = uFace.x >= 0.0 ? rk0 * smoothstep(0.86, 0.66, n0.y) : 0.0;
    if (cw > 0.0) {
      vec3 dx = dFdx(vWPos), dy = dFdy(vWPos), tl = vec3(0.0), k = vec3(1.0);
      float px = max(length(dx), length(dy)), wx = smoothstep(0.3, 0.7, n0.x * n0.x / max(dot(n0.xz, n0.xz), 1e-5));
      float pick = smoothstep(0.4, 0.6, tn(vec2(vWPos.x + vWPos.z, vWPos.y * 1.6) / 19.0 + 5.0)), f1 = 1.0 - smoothstep(0.05, 0.14, px), h1 = 0.5;
      if (f1 > 0.0) {
        vec4 a = pick < 1.0 ? gFace(uFace.x, uFace.z, vec2(0.0), wx, dx, dy, tl, 1.5 * f1 * (1.0 - pick)) : vec4(0.0), b = pick > 0.0 ? gFace(uFace.y, uFace.w * 0.8, vec2(0.0), wx, dx, dy, tl, 1.5 * f1 * pick) : vec4(0.0);
        a = mix(a, b, pick); k *= mix(vec3(1.0), a.rgb, f1); h1 = a.a;
      }
      vec4 c2 = gFace(uFace.x, uFace.z * 0.27, vec2(0.37, 0.19), wx, dx, dy, tl, 1.1);
      k *= mix(vec3(1.0), c2.rgb, 0.8);
      // (its light parts held back: weathered rock is grey-brown, not chalk; in the wet country dark with damp and algae in
      // broad runs down it, and moss on what faces up a little)
      k = min(k, vec3(1.0) + (k - 1.0) * 0.55);
      vec3 rock = mix(diffuseColor.rgb, uRockAvg * vTint, 0.6 * tex) * k, nf = normalize(gNW + tl * cw);
      if (uDamp > 0.0) {
        float along = mix(vWPos.x, vWPos.z, wx), run = smoothstep(0.45, 0.75, tn(vec2(along / 5.0, vWPos.y / 34.0) + 3.0) * 0.6 + tn(vec2(along / 1.3, vWPos.y / 13.0)) * 0.4);
        rock *= mix(vec3(1.0), vec3(0.52, 0.54, 0.46), run * uDamp * 0.8);
        float moss = smoothstep(0.42, 0.72, nf.y + (tn(vWPos.xz / 2.7 + vWPos.y / 3.0) - 0.5) * 0.7 + (tn(vWPos.zy / 0.6 + vWPos.x) - 0.5) * 0.35) * smoothstep(0.35, 0.65, tn(vec2(along, vWPos.y) / 11.0 + 21.0));
        rock = mix(rock, vec3(0.05, 0.075, 0.018) * (0.6 + 0.8 * k.g), moss * uDamp * 0.85);
      }
      if (uFrosted > 0.0) {
        float along = mix(vWPos.x, vWPos.z, wx), fineF = 1.0 - smoothstep(0.25, 1.1, px); rock = mix(vec3(dot(rock, vec3(0.3, 0.55, 0.15))) * vec3(0.96, 1.0, 1.06), rock, 0.45) * 2.6;
        float lies = smoothstep(0.52, 0.76, nf.y + (tn(vWPos.xz / 1.9 + vWPos.y / 2.3) - 0.5) * 0.5 + (tn(vWPos.xz / 0.5 + vWPos.y) - 0.5) * 0.3 * fineF), blown = smoothstep(0.6, 0.85, tn(vec2(along / 4.0, vWPos.y / 1.5) + 7.0) * 0.6 + mix(0.5, tn(vec2(along / 0.8, vWPos.y / 0.4)), fineF) * 0.4) * 0.75;
        rock = mix(rock, vec3(0.72, 0.77, 0.84), max(lies, blown) * uFrosted);
      }
      diffuseColor.rgb = mix(diffuseColor.rgb, rock, cw);
      gNW = nf;
      gRough = mix(gRough, 0.96, cw);
    }
    // (and not where the face is seen edge on: there its ledges glinted)
    rw0 = rw0 / sum * uRockBeds * smoothstep(0.12, 0.4, abs(dot(n0, normalize(cameraPosition - vWPos))));
    float fw = length(fwidth(vWPos)), fine = 1.0 - smoothstep(0.06, 0.25, fw);
    float rw = rw0 * fine, rf = rw0 * (1.0 - fine) * (1.0 - smoothstep(0.7, 2.4, fw));
    if (rw + rf > 0.0) {
      vec3 ta = normalize(vec3(n0.z, 0.0, -n0.x) + vec3(1e-5, 0.0, 0.0)), tb = cross(n0, ta);
      float sl = min(3.0, length(n0.xz) / max(n0.y, 0.3)), slab = 1.0 - smoothstep(0.4, 1.0, sl);
      vec3 p = vec3(vWPos.x - uCentre.x, vBaseY, vWPos.z - uCentre.y);
      if (rw > 0.0) {
        vec2 ax = vec2(n0.z * n0.z, n0.x * n0.x) / max(n0.x * n0.x + n0.z * n0.z, 1e-5);
        float e = 0.1, w = clamp(fw * 2.5, 0.0, 0.45);
        vec2 r0 = brOut(p, ax, slab, w);
        float ha = brOut(p + ta * e, ax, slab, w).x, hb = brOut(p + tb * e, ax, slab, w).x;
        vec3 slope = (ta * (ha - r0.x) + tb * (hb - r0.x)) / e * (0.35 + 0.65 * (1.0 - slab));
        gNW = normalize(gNW - slope * min(1.0, 0.9 / max(length(slope), 1e-4)) * rw);
        diffuseColor.rgb *= mix(1.0, r0.y * (0.88 + 0.4 * clamp(r0.x, 0.0, 0.4)), rw);   // (rw to 1.5: a map of strong beds)
      }
      if (rf > 0.0) {
        // (the benches lit from their slope over a pixel or more, lighter on their lips and darker in the recesses
        // under them; and each bed its own shade, a few per cent lighter or darker, out to where they're a few pixels)
        float e = clamp(fw * 1.5, 0.3, 2.0), s0 = brBed(p), q = 1.0 - slab;
        float b0 = brBench(s0) * q, ba = brBench(brBed(p + ta * e)) * q, bb = brBench(brBed(p + tb * e)) * q;
        vec3 slope = (ta * (ba - b0) + tb * (bb - b0)) / e * (0.35 + 0.65 * q);
        gNW = normalize(gNW - slope * min(1.0, 0.9 / max(length(slope), 1e-4)) * rf);
        float tone = (hash21(vec2(floor(s0), 11.0)) - 0.5) * 0.18 * (1.0 - smoothstep(0.3, 0.8, fw));
        diffuseColor.rgb *= mix(1.0, (0.84 + 0.6 * b0) * (1.0 + tone), rf);
      }
      // (matt: a ledge's top seen edge on caught the sky as a white line)
      gRough = mix(gRough, 1.0, rw + rf);
    }
    // desert varnish (a map's varnish): the dark film of clay and manganese oxides a desert cliff takes on where water
    // runs down it after rain, in streaks hanging from its ledges, a few metres to tens long and as wide as a hand to
    // a couple of metres; out where a streak is under a pixel or two, a shade darker where they run (gone as the benches go)
    float vw = uVarnish * rk0 * smoothstep(0.78, 0.45, n0.y) * (1.0 - smoothstep(0.7, 2.4, fw));
    if (vw > 0.0) {
      // (across the face: z on one facing x, x on one facing z, each reckoned by itself and the two blended by which way
      // it faces. One coordinate mixed of the two by the slope was noise a couple of kilometres from the origin, where a
      // hundredth of a degree of the slope moved it a metre: black specks and wiry lines all over a canyon's walls)
      float wx = smoothstep(0.35, 0.65, n0.x * n0.x / max(n0.x * n0.x + n0.z * n0.z, 1e-5)), y = vWPos.y;
      vec2 a = vec2(vWPos.z, vWPos.x + 57.0), st = vec2(0.0), run = vec2(0.0);
      for (int j = 0; j < 2; j++) {
        if ((j == 0 ? wx : 1.0 - wx) <= 0.0) continue;
        st[j] = tn(vec2(a[j] / 1.6, y / 16.0)) * 0.7 + tn(vec2(a[j] / 0.55, y / 6.0) + 3.1) * 0.3;
        run[j] = smoothstep(0.32, 0.62, tn(vec2(a[j] / 9.0, y / 30.0) + 7.7));
      }
      vec2 wv = vec2(wx, 1.0 - wx);
      float v = dot(mix(vec2(0.32), smoothstep(0.5, 0.74, st), 1.0 - smoothstep(0.25, 1.2, fw)) * run, wv);
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.5, 0.42, 0.4), v * vw);
    }
  }` : ''}
  {
    // steep slopes seen from afar: gullies worn down them by the rain, a few metres to tens across, running downhill,
    // lit and shaded across the slope (out there a mountain's face was a smooth bank: the ground's grid is too coarse
    // for them, and the rock's relief close up is under a pixel); finer than a pixel they even out
    vec3 nG = normalize(vWNormal);
    // (the snow country's rock out where no stone of it is drawn any more: as near to, pale, with snow on it in patches)
    if (uFrosted > 0.0 && tex < 1.0) {
      float bare = smoothstep(0.34, 0.14, dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15))) * smoothstep(0.92, 0.78, nG.y) * (1.0 - tex); if (bare > 0.0) {
        float al = mix(vWPos.x, vWPos.z, smoothstep(0.3, 0.7, nG.x * nG.x / max(dot(nG.xz, nG.xz), 1e-5))), fw = length(fwidth(vWPos)), patchy = smoothstep(0.4, 0.68, tn(vec2(al / 9.0, vWPos.y / 3.4)) * 0.55 + mix(0.5, tn(vec2(al / 2.6, vWPos.y / 1.2) + 5.0), 1.0 - smoothstep(0.8, 2.6, fw)) * 0.45);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.17, 0.18, 0.195), vec3(0.7, 0.75, 0.82), patchy), bare);
      }
    }
    float gw = smoothstep(0.88, 0.62, nG.y) * smoothstep(80.0, 220.0, dist);
    if (gw > 0.0) {
      // (in the world's own frame, two ways: gullies along x on a slope facing x, along z on one facing z, blended by
      // which way it faces; a frame turned with the slope was unsteady this far from the origin, and scrambled them)
      float wx = nG.x * nG.x / max(nG.x * nG.x + nG.z * nG.z, 1e-5), wz = 1.0 - wx;
${G ? `      if (uFace.x >= 0.0) {
        // a mountain's side from photographed rock, tall slabs some forty metres high and crags three times that, one
        // over the other: buttresses, clefts and ledges, lit as they stand (drawn gullies alone hung there like curtains)
        vec3 dx = dFdx(vWPos), dy = dFdy(vWPos), tl = vec3(0.0);
        float w2 = smoothstep(0.3, 0.7, wx);
        vec4 a = gFace(uFace.y, 1.0 / 43.0, vec2(0.0), w2, dx, dy, tl, 1.5), c = gFace(uFace.x, 1.0 / 137.0, vec2(0.23, 0.61), w2, dx, dy, tl, 1.7);
        diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(1.0), a.rgb, 0.8) * mix(vec3(1.0), c.rgb, 0.85), gw * mix(1.0, 0.75, smoothstep(0.62, 0.8, nG.y)));
        gNW = normalize(gNW + tl * gw);
      } else` : ''} {
      float pxg = length(fwidth(vWPos.xz));
      float a1 = 1.0 - smoothstep(1.0, 3.0, pxg), a2 = 1.0 - smoothstep(6.0, 18.0, pxg);
      vec2 p = vWPos.xz + vec2(0.0, vWPos.y * 0.3);
      // across the gullies: z on a slope facing x, x on one facing z (q: across / 9, along / 40, and finer)
      vec2 qa = vec2(p.y / 9.0, p.x / 40.0), qb = vec2(p.x / 9.0, p.y / 40.0);
      vec2 fa = vec2(p.y / 5.5, p.x / 22.0) + 7.3, fb = vec2(p.x / 5.5, p.y / 22.0) + 7.3;
      float hA = tn(qa) * a2 + (tn(fa) - 0.5) * 0.3 * a1, hB = tn(qb) * a2 + (tn(fb) - 0.5) * 0.3 * a1;
      float dA = (tn(qa + vec2(0.06, 0.0)) - tn(qa)) / (0.06 * 9.0) * a2 + (tn(fa + vec2(0.08, 0.0)) - tn(fa)) / (0.08 * 5.5) * 0.3 * a1;
      float dB = (tn(qb + vec2(0.06, 0.0)) - tn(qb)) / (0.06 * 9.0) * a2 + (tn(fb + vec2(0.08, 0.0)) - tn(fb)) / (0.08 * 5.5) * 0.3 * a1;
      gNW = normalize(gNW - vec3(dB * wz, 0.0, dA * wx) * 4.5 * gw);
      diffuseColor.rgb *= mix(1.0, 0.7 + 0.6 * clamp(hA * wx + hB * wz, 0.0, 1.0), gw * a2);
      }
    }
  }
  if (vCover > 0.004) {
    // the woods past the map, crown by crown: clumps of them with clearings and ragged edges, each crown a bump lit by
    // the sun, lighter and darker, yellower and bluer (a pattern finer than a pixel evens out to its mean)
    vec2 p = vWPos.xz;
    float px = length(fwidth(p));
    float a1 = 1.0 - smoothstep(2.0, 6.0, px), a2 = 1.0 - smoothstep(5.0, 16.0, px), a3 = 1.0 - smoothstep(10.0, 40.0, px);
    float clump = tn(p / 31.0 + 11.7) * 0.65 + tn(p / 11.0 + 4.1) * 0.35;
    float cov = smoothstep(0.15, 0.85, vCover * 1.6 - 0.3 + (clump - 0.5) * 1.4 * a3);
    // crowns some 8 m across: their tops in the sun, the gaps between them in shade
    float c0 = tn(p / 7.0), cx = tn((p + vec2(2.4, 0.0)) / 7.0), cz = tn((p + vec2(0.0, 2.4)) / 7.0);
    float hue = tn(p / 17.0 + 3.3);
    vec3 crown = uFarForest * mix(1.0, 0.45 + 1.1 * smoothstep(0.2, 0.8, c0), a1) * mix(vec3(1.0), mix(vec3(0.85, 0.92, 1.0), vec3(1.25, 1.18, 0.78), hue), a2);
    diffuseColor.rgb = mix(diffuseColor.rgb, crown, cov);
    gNW = normalize(gNW + vec3(c0 - cx, 0.0, c0 - cz) * 4.0 * cov * a1);
    gRough = mix(gRough < 0.0 ? 0.95 : gRough, 0.9, cov);
  }
  diffuseColor.rgb *= vary;
  // (pressed and churned ground in the ruts, darker; and what lies deep between its walls sees less of the sky)
  { float f = 1.0 - min(0.45, vWet.w * ${(RUT_FULL * 2.6).toFixed(3)}); diffuseColor.rgb *= vec3(f, f * 0.97, f * 0.94) * (1.0 - 0.45 * gHollow); }
  // wet ground, darker and glossier; and water standing in the ruts, in the hollows first, flat and shiny. After rain
  // (uWet, uPond: they linger as it dries) all of it is wet, the grass and the rock too, and on bare earth and mud the
  // water stands along the ruts and in the deepest hollows of its relief, filling them further where the ground lies
  // low and level (patches a dozen metres across): not on a slope, which it runs off, and not a sheet over all of it
  float rw = uWet * (0.55 + 0.45 * gBare);
  vec2 rp = vWPos.xz * 3.0;
  float rpx = length(fwidth(rp));
  if (vWet.x + vWet.y + gTrkWet + rw > 0.004) {
    float rl = uPond * gBare * smoothstep(0.9, 0.98, gGround.y) * (0.12 + 0.3 * smoothstep(0.5, 0.78, tn(vWPos.xz * 0.08 + 5.3)));
    float pool = max(clamp((max(vWet.y, rl) * 1.3 - gH) * 6.0, 0.0, 1.0), gTrkPool);
    // (the water lies in the hollows of the ground's relief; its bumps stand a little drier: wet mud is wet all over,
    // not dry lumps with water in the gaps between them, a network of dark cracks)
    float wv = max(max(clamp(max(vWet.x, rw) * (1.3 - 0.7 * gH), 0.0, 1.0) * (1.0 - 0.8 * gMudOff), pool), gTrkWet);
    diffuseColor.rgb *= 1.0 - 0.45 * wv;
    gRough = mix(gRough < 0.0 ? 0.95 : gRough, 0.34, wv * 0.8);
    diffuseColor.rgb = mix(diffuseColor.rgb, uPuddle, pool * 0.85);
    // (its surface lies flat before it is smooth: a half-filled hollow is not a tilted mirror catching the sun)
    gRough = mix(gRough, 0.06, pool * pool);
    gNW = normalize(mix(gNW, vec3(0.0, 1.0, 0.0), smoothstep(0.0, 0.45, pool)));
    // (and a film of water smooths its fine relief: wet mud glistens in soft lumps, not a crust lit grain by grain)
    gNW = normalize(mix(gNW, gGround, 0.45 * wv));
    // (the rain's drops ring the standing water: in each cell of a third of a metre a ring every second or so, spreading
    // and fading, at a time and a place of its own)
    // (only where a ring is wider than a pixel, rpx: finer, they would only speckle the water)
    if (uRain > 0.0 && pool > 0.05 && rpx < 0.12) {
      vec2 ci = floor(rp), rip = vec2(0.0);
      for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) {
        vec2 c = ci + vec2(float(a), float(b)), d = rp - c - vec2(th(c), th(c + 7.1));
        float ph = fract(uRainT * 0.9 + th(c + 3.3)), l = length(d), x = (l - ph * 0.8) * 22.0;
        if (abs(x) < 3.1416) rip += d / max(l, 1e-3) * sin(x) * (1.0 - ph) * (1.0 - ph);
      }
      gNW = normalize(gNW + vec3(rip.x, 0.0, rip.y) * 0.3 * pool * uRain * (1.0 - smoothstep(0.05, 0.12, rpx)));
    }
    gPool = pool; gWet = wv;
  }
}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
if (gRough >= 0.0) roughnessFactor = gRough;`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
normal = normalize((viewMatrix * vec4(gNW, 0.0)).xyz);
// (a mirror seen along it, ice or standing water: never tilted so far off that it would show what lies under the horizon)
{ float fl = max(gIce, gPool); if (fl > 0.0) { vec3 V = normalize(vViewPosition); normal = normalize(normal + V * max(0.0, 0.045 - dot(normal, V)) * fl * 1.3); } }`)
        // wet ground: a film of water, which reflects half what the material's usual surface does (water's F0 is
        // 0.02, not 0.04); it mirrors the sky, but low down it would mirror the hills and the trees, not the bright
        // sky the light comes from; and the water in the ruts is murky
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>
// (dry earth, turf and stone are rough to their own depth, their grains shading each other: at a low look they give
// back little of the sky's glare a smooth sheet as rough would. With it red earth looked washed in pale blue, wine red)
reflectedLight.indirectSpecular *= mix(0.3, 1.0, max(smoothstep(0.75, 0.4, gRough), max(gWet, gIce)));
// (and of the sun itself: wet mud glints from a thousand small wet faces turned every way, it is no satin sheet; the water standing in it is a mirror)
{ float w = max(gSilt, 0.6 * gWet) * (1.0 - gPool); reflectedLight.directSpecular *= 1.0 - 0.78 * w; reflectedLight.indirectSpecular *= 1.0 - 0.3 * w; }
reflectedLight.directSpecular += gSpark * reflectedLight.directDiffuse * 7.0;
#ifdef DEEP_GROUND
{ float k = max(gPool, gSnow), s = mix(gSunIn, 1.0, k), o = 1.0 - 0.5 * gDown * (1.0 - k); reflectedLight.directDiffuse *= s; reflectedLight.directSpecular *= s; reflectedLight.indirectDiffuse *= o; reflectedLight.indirectSpecular *= o; }
#endif
#if NUM_DIR_LIGHTS > 0
// snow isn't lit on its skin: light goes some centimetres in, about from grain to grain, and out again beside where it went in. So its light side runs
// over softly into its shade, which keeps a little of it, a crest with the sun behind it glows, and what has gone the furthest through comes out bluest
if (gSnow > 0.01) {
  vec3 sunC = directionalLights[0].color * diffuseColor.rgb * RECIPROCAL_PI, V = normalize(vWPos - cameraPosition);
  float nl = dot(gNW, uLightD), full = dot(sunC, vec3(0.333)) * max(nl, 0.0), got = dot(reflectedLight.directDiffuse, vec3(0.333));
  // (how much of the sun comes to it here past what stands before it: told by what it got where it faces it)
  float lit = mix(0.7, clamp(got / max(full, 1e-4), 0.0, 1.0), smoothstep(0.02, 0.16, nl));
  float round_ = clamp((nl + 0.4) / 1.4, 0.0, 1.0); round_ *= round_;
  float through = pow(max(dot(V, uLightD), 0.0), 4.0) * pow(1.0 - clamp(dot(gNW, -V), 0.0, 1.0), 2.0) * (1.0 - smoothstep(0.55, 0.9, uLightD.y));
  reflectedLight.directDiffuse += gSnow * lit * sunC * (max(0.0, round_ - max(nl, 0.0)) * vec3(0.86, 0.96, 1.08) * 0.8 + through * vec3(1.0, 0.95, 0.9) * 0.55);
}
#endif
${G && !this.far && w.H ? `// (the shade of the hills, all over the map)
{ vec2 at = vWPos.xz - uCentre; if (max(abs(at.x), abs(at.y)) < uMapHalf) { float reach = sunReach(vWPos.y, at); reflectedLight.directDiffuse *= reach; reflectedLight.directSpecular *= reach; } }
` : ''}${G ? `// a wall the sun only grazes: the shadow map, a hand across to a pixel, can't tell which of it is lit, and a low sun left
// a canyon's side in shreds of full light and full shade; the light goes from it evenly instead, as the wall turns away
// (and the walls of a rut, whose flat triangles turned from the sun before the rounded wall did, in teeth)
{ vec3 nW = gGround; float gz = mix(1.0, smoothstep(0.02, 0.36, dot(nW, uLightD)), max(smoothstep(0.80, 0.55, nW.y), smoothstep(0.06, 0.3, length(gRutS)))); reflectedLight.directDiffuse *= gz; reflectedLight.directSpecular *= gz * mix(0.35, 1.0, max(gWet, gIce)); }` : ''}
${G ? `// the woods' shade out where the shadow maps end: each crown's, thrown away from the sun by its height off the ground
{
  float sk = smoothstep(50.0, 76.0, distance(vWPos, cameraPosition));
  vec2 lp = vWPos.xz - uCentre;
  if (sk > 0.0 && max(abs(lp.x), abs(lp.y)) < uMapHalf) {
    vec2 k = uLightD.xz / max(uLightD.y, 0.2);
    float s1 = texture2D(uShade, ((lp + k * 6.0 + uMapHalf) * uShadeK.x + 0.5) * uShadeK.y).r, s0 = texture2D(uShade, ((lp + uMapHalf) * uShadeK.x + 0.5) * uShadeK.y).r;
    reflectedLight.directDiffuse *= 1.0 - 0.8 * s1 * sk;
    reflectedLight.indirectDiffuse *= 1.0 - 0.35 * s0 * sk;
  }
}` : ''}
${G ? `// (under trees water gives back their leaves and not the sky: near black with a little green, here and there a gap of light)
if (gPool > 0.02 || gWet > 0.4) {
  vec2 lp = vWPos.xz - uCentre; if (max(abs(lp.x), abs(lp.y)) < uMapHalf) { float s0 = texture2D(uShade, ((lp + uMapHalf) * uShadeK.x + 0.5) * uShadeK.y).r, gap = smoothstep(0.62, 0.8, tn(vWPos.xz * 1.1 + cameraPosition.xz * 0.35)); reflectedLight.indirectSpecular *= mix(vec3(1.0), mix(vec3(0.13, 0.17, 0.1), vec3(0.75), gap), s0 * max(gPool, 0.5 * gWet)); }
}` : ''}
if (gWet > 0.0) {
  vec3 gR = reflect(normalize(vWPos - cameraPosition), gNW);
  // (but standing water, flat and smooth, gives back the hazy horizon brightly at a glancing look, as wet mud's skin of
  // water does on a map of deep mud, uDeepMud: dull there, they read as dry dark earth)
  float gLow = mix(mix(0.15, 0.4, uDeepMud), 0.6, gPool);
  float gSky = mix(gLow, 1.0, smoothstep(0.0, 0.4, gR.y));
  reflectedLight.indirectSpecular *= mix(1.0, gSky${G ? ' * uSkyGain' : ''}, gWet) * (1.0 - 0.25 * gPool);
  reflectedLight.directSpecular *= 1.0 - 0.5 * gWet;
  // (the film of water on mud is full of its silt: it gives the sky back browner than it is. Clear, the blue of it over
  // the mud's red brown came out purple)
  reflectedLight.indirectSpecular *= mix(vec3(1.0), vec3(1.0, 0.94, 0.78), gSilt * (1.0 - 0.6 * gPool));
}
#ifdef WET_MIRROR
// ('high' and up: standing water shows what stands round it, the banks, the trees, the truck, as a lake does (render/Reflect.js), and wet tarmac a dim
// smear of it)
if (uMirror > 0.0) {
  float m = max(smoothstep(0.12, 0.6, gPool), 0.6 * clamp(gTar, 0.0, 1.0) * smoothstep(0.3, 0.9, gWet)), far = distance(vWPos, cameraPosition); m *= 1.0 - smoothstep(60.0, 90.0, far);
  if (m > 0.02) {
    vec3 V = normalize(cameraPosition - vWPos), N = normalize(mix(vec3(0.0, 1.0, 0.0), gNW, 0.35)); vec4 h = mirrored(vWPos + vec3(0.0, 0.02, 0.0), reflect(-V, N), far);
    reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, h.rgb * (0.02 + 0.98 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0)), h.a * m);
  }
}
#endif`);
    };
    return mat;
  }

  /** Graphics level: how far out the ground is textured, and whether close up its relief is lit. */
  setQuality(q) {
    if (!this.uniforms.uTexFar) return;
    this.uniforms.uTexFar.value = q === 'max' ? 620 : q === 'ultra' ? 420 : q === 'high' ? 320 : q === 'medium' ? 240 : 150;
    this.uniforms.uRelief.value = q === 'low' ? 0 : 1;
    if (atLeast(q, 'high') && this.uniforms.uDeep && !this.far && this.material && !this.material.defines?.WET_MIRROR) { this.material.defines = { ...this.material.defines, WET_MIRROR: 1 }; this.material.needsUpdate = true; }
    const D = this.uniforms.uDeep; if (D && !this.far) { D.value = q === 'max' ? 26 : 0; if (D.value && this.material && !this.material.defines?.DEEP_GROUND) { this.material.defines = { ...this.material.defines, DEEP_GROUND: 1 }; this.material.needsUpdate = true; } }
    this.uniforms.uTileVar.value = atLeast(q, 'high') ? 1 : 0;
    this.fine = true; this.finest = atLeast(q, 'high') ? 18 : q === 'medium' ? 13 : 10;
    this.uniforms.uTeaNear.value = TEA_RANGE[q] || TEA_RANGE.high;
  }

  /**
   * The ground under the woods: how many trees stand over each 2 m cell (a big map's 4 m: each tree counts fully under
   * its crown and less out to the edge of the needles and leaves it drops).
   */
  canopy() {
    const HALF = this.half, CS = 2 * this.res;
    const T = this.world.trees, n = Math.ceil(HALF * 2 / CS) + 1, g = new Float32Array(n * n), crown = new Uint8Array(n * n);
    for (let t = 0; t < (T.base ?? T.count); t++) {                 // (the map's own trees: not the young ones)
      // conifers carpet the ground with needles; birches (type 2) and dead trees much less
      const litter = this.litter ? this.litter[T.type[t]] ?? 1 : T.type[t] === 2 ? 0.35 : T.type[t] === 3 ? 0.5 : 1;
      const R = 1.5 + T.h[t] * 0.3, cx = (T.x[t] + HALF) / CS, cz = (T.z[t] + HALF) / CS, r = R / CS;
      for (let k = Math.max(0, Math.floor(cz - r)); k <= Math.min(n - 1, Math.ceil(cz + r)); k++) {
        for (let i = Math.max(0, Math.floor(cx - r)); i <= Math.min(n - 1, Math.ceil(cx + r)); i++) {
          const d = Math.hypot(i - cx, k - cz) / r;
          if (d >= 1) continue;
          g[k * n + i] += Math.min(1, 1.6 * (1 - d)) * litter;
          // (and its crown alone, about two thirds as far out: the shade it throws, uShade; a dead tree's next to none)
          if (T.type[t] !== 3 || this.litter) crown[k * n + i] = Math.min(255, crown[k * n + i] + 255 * Math.min(1, Math.max(0, 1.9 - 2.7 * d)));
        }
      }
    }
    return { n, g, crown, at: (x, z) => {
      const fx = Math.min(n - 1.001, Math.max(0, (x + HALF) / CS)), fz = Math.min(n - 1.001, Math.max(0, (z + HALF) / CS));
      const i = Math.floor(fx), k = Math.floor(fz), tx = fx - i, tz = fz - k;
      return (g[k * n + i] * (1 - tx) + g[k * n + i + 1] * tx) * (1 - tz) + (g[(k + 1) * n + i] * (1 - tx) + g[(k + 1) * n + i + 1] * tx) * tz;
    } };
  }

  /** How much of the sky the crowns shut out over (x, z), in the map's own frame: 0 to 1. */
  shadeAt(x, z) {
    const I = this.shadeTex?.image; if (!I?.data) return 0;
    const CS = 2 * this.res, i = Math.round((x + this.half) / CS), k = Math.round((z + this.half) / CS); return i < 0 || k < 0 || i >= I.width || k >= I.height ? 0 : I.data[k * I.width + i] / 255;
  }

  /** Texture layer of a cell: its surface's, or the forest floor where trees stand on grass. */
  layerAt(s, x, z, canopy) {
    let name = LAYER_OF[s] || 'grass';
    while (this.layerIndex[name] === undefined && FALLBACK[name]) name = FALLBACK[name];
    if (name === 'grass' && this.layerIndex.forest !== undefined && canopy(x, z) + 0.7 * (vnoise(x / 7, z / 7, 907) - 0.5) + 0.6 * (vnoise(x / 2.2, z / 2.2, 908) - 0.5) > 1.15) return this.layerIndex.forest;
    return this.layerIndex[name] ?? 0;
  }

  /** The colour a kind of ground (a surface's id) is drawn in at (x, z), linear, into out; null where this map has none of it. */
  earthAt(s, x, z, out) {
    const L = this.layerIndex[LAYER_OF[s]], a = L === undefined ? null : this.layers[L]?.avg; if (!a) return null;
    this.tintAt(L, x, z, this.world.terrain ? this.world.terrain(x, z) : 0, 0, out); for (let c = 0; c < 3; c++) out[c] *= a[c]; return out;
  }

  /**
   * The colour of the land over a layer's texture (multiplies it): lush or dry grass and alpine turf, a little
   * variety in everything else, darker on broken steep ground, wet by the water. Writes linear RGB into out.
   */
  tintAt(layer, x, z, h, slope, out) {
    let r = 1, g = 1, b = 1;
    if (layer === this.layerIndex.grass) {
      const n = vnoise(x / 37, z / 37, 901) * 0.6 + vnoise(x / 9, z / 9, 902) * 0.4;
      const m = n < 0.5 ? LUSH : DRY, f = Math.min(1, Math.abs(n - 0.5) * 3);
      r += (m[0] - 1) * f; g += (m[1] - 1) * f; b += (m[2] - 1) * f;
      const t = Math.min(1, Math.max(0, (h - 120) / 160));
      r += (ALPINE[0] - r) * t; g += (ALPINE[1] - g) * t; b += (ALPINE[2] - b) * t;
      // shade grass and moss among the trees
      const c = Math.min(1, this.can(x, z) * 0.7);
      r *= 1 - 0.24 * c; g *= 1 - 0.16 * c; b *= 1 - 0.26 * c;
    } else {
      const f = 0.92 + 0.16 * vnoise(x / 6, z / 6, 903);
      r = f; g = f; b = f;
    }
    // (a map's own colours over its ground: its fields' crops, say)
    const mt = this.world.map?.tint;
    if (mt) { const c = this._mt ||= [1, 1, 1]; c[0] = r; c[1] = g; c[2] = b; mt(x, z, this.layers[layer]?.name, h, c); r = c[0]; g = c[1]; b = c[2]; }
    const sd = 1 - Math.min(0.25, slope * 0.12);
    r *= sd; g *= sd; b *= sd;
    const wl = this.world.water(x, z);
    if (wl > -1e8 && h < wl + 0.45) { const f = h < wl ? 0.7 : 0.82; r *= f; g *= f; b *= f; }
    out[0] = r; out[1] = g; out[2] = b;
    return out;
  }

  /**
   * The layer of every cell (for the shader), and the colour grid and its mip levels (for far away). The colour grid
   * has a point every other cell (the colour shows only on ground far enough off to be past its textures).
   */
  buildColors(onProgress) { for (const _ of this.colorSteps(onProgress)); }   // eslint-disable-line no-unused-vars

  /** A deferred terrain's colours, a few ms at a time in the idle time between frames (core/Idle.js), then its material. */
  async ready(onProgress, slice = 6) {
    let t = performance.now();
    for (const _ of this.colorSteps(onProgress)) {                              // eslint-disable-line no-unused-vars
      if (performance.now() - t > slice) { await idle(slice); t = performance.now(); }
    }
    this.material = this.makeMaterial();
  }

  /** buildColors, a step at a time (every few rows of the grid, every mip level). */
  *colorSteps(onProgress) {
    const w = this.world, N = w.N, O = w.origin, RES = this.res, CS = 2, CN = Math.floor((N - 1) / CS) + 1;
    const col = new Uint8Array(CN * CN * 3), splat = new Uint8Array(N * N);
    const H = w.H, S = w.S, avg = this.layers.map((l) => l.avg), t3 = [0, 0, 0];
    const woods = this.canopy(), can = this.can = woods.at;
    this.crowns = { n: woods.n, data: woods.crown };
    for (let k = 0; k < N; k++) {
      const z = O + k * RES;
      for (let i = 0; i < N; i++) {
        const x = O + i * RES;
        const idx = k * N + i;
        const L = this.layerAt(S[idx], x, z, can);
        splat[idx] = L;
        if (k % CS || i % CS) continue;
        const h = H[idx];
        const i0 = Math.max(0, i - 1), i1 = Math.min(N - 1, i + 1), k0 = Math.max(0, k - 1), k1 = Math.min(N - 1, k + 1);
        const gx = (H[k * N + i1] - H[k * N + i0]) / ((i1 - i0) * RES), gz = (H[k1 * N + i] - H[k0 * N + i]) / ((k1 - k0) * RES);
        this.tintAt(L, x, z, h, Math.sqrt(gx * gx + gz * gz), t3);
        const a = avg[L], c = ((k / CS) * CN + i / CS) * 3;
        col[c] = Math.min(255, Math.round(Math.sqrt(a[0] * t3[0]) * 255));       // stored ~gamma 2 for precision
        col[c + 1] = Math.min(255, Math.round(Math.sqrt(a[1] * t3[1]) * 255));
        col[c + 2] = Math.min(255, Math.round(Math.sqrt(a[2] * t3[2]) * 255));
      }
      if (onProgress && k % 256 === 0) onProgress(k / N);
      if (k % 16 === 15) yield;
    }
    this.splat = splat;
    if (this.match.length || this.blend) yield* this.colourFix(col, CN, RES * CS);
    if (this.ground && !this.far) { this.bare = this.bareTones(col, CN, CS); yield; }
    // mips: level L has cells 2^L cells wide (a box filter of the level below)
    this.mips = [{ n: CN, step: RES * CS, data: col }];
    let prev = this.mips[0];
    while (prev.n > 3) {
      const n = Math.floor((prev.n - 1) / 2) + 1, data = new Uint8Array(n * n * 3);
      for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
        for (let c = 0; c < 3; c++) {
          let sum = 0, cnt = 0;
          for (let dk = -1; dk <= 1; dk++) for (let di = -1; di <= 1; di++) {
            const pi = i * 2 + di, pk = k * 2 + dk;
            if (pi < 0 || pk < 0 || pi >= prev.n || pk >= prev.n) continue;
            const wgt = (di === 0 ? 2 : 1) * (dk === 0 ? 2 : 1);
            sum += prev.data[(pk * prev.n + pi) * 3 + c] * wgt; cnt += wgt;
          }
          data[(k * n + i) * 3 + c] = Math.round(sum / cnt);
        }
      }
      prev = { n, step: prev.step * 2, data };
      this.mips.push(prev);
      yield;
    }
    const li = this.layerIndex;
    // (the far rock toward a grey of its brightness: a red-brown one read pink through the haze)
    const r = avg[li.rock], lum = 0.2126 * r[0] + 0.7152 * r[1] + 0.0722 * r[2];
    this.farRock = r.map((c) => (c * 0.45 + lum * 0.55) * 0.85); this.farGrass = avg[this.farIds()[0]]; this.farSnow = avg[li.snow ?? li.rock];
    this.farForest = [avg[li.grass][0] * 0.55, avg[li.grass][1] * 0.68, avg[li.grass][2] * 0.55];
  }

  /**
   * The colour of the bare ground (BLEED) round every point, some metres about it: the colour grid's bare cells averaged
   * by fours and once more with their neighbours'. { n, data: RGBA, colour ~gamma 2, how much of it round there is bare }.
   */
  bareTones(col, CN, CS) {
    const N = this.world.N, on = this.layers.map((l) => BLEED[l.name] > 0), n = Math.ceil(CN / 2), sum = new Float32Array(n * n * 4), out = new Uint8Array(n * n * 4);
    for (let k = 0; k < CN; k++) for (let i = 0; i < CN; i++) {
      if (!on[this.splat[k * CS * N + i * CS]]) continue;
      const a = (k * CN + i) * 3, o = ((k >> 1) * n + (i >> 1)) * 4;
      for (let c = 0; c < 3; c++) { const v = col[a + c] / 255; sum[o + c] += v * v; }
      sum[o + 3]++;
    }
    const t = [0, 0, 0, 0];
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
      t[0] = t[1] = t[2] = t[3] = 0;
      for (let dk = -1; dk <= 1; dk++) for (let di = -1; di <= 1; di++) {
        const a = i + di, b = k + dk; if (a < 0 || b < 0 || a >= n || b >= n) continue;
        const w = (di ? 1 : 2) * (dk ? 1 : 2), o = (b * n + a) * 4;
        for (let c = 0; c < 4; c++) t[c] += sum[o + c] * w;
      }
      const o = (k * n + i) * 4; if (!t[3]) continue;
      for (let c = 0; c < 3; c++) out[o + c] = Math.min(255, Math.round(Math.sqrt(t[c] / t[3]) * 255));
      out[o + 3] = Math.min(255, Math.round(t[3] / 64 * 255));
    }
    return { n, data: out };
  }

  /**
   * The open world: a stretch's land coloured as its neighbours' where they meet, close up and far off alike. Along each
   * seam, the neighbour's tints against this one's over the same kinds of ground either side (gravel against gravel,
   * grass against grass: over 32 m in from the seam, smoothed along it) give a factor this one's tints take at the
   * edge, fading to none `SEAM_BAND` m in. And the colour grid near a seam shows each kind of ground as the textures
   * there do (where this ground's textures give way to the neighbour's set, blend: that set's colour, as far as they
   * have given way to it), times its tint and that factor. (A factor from the land's average colour either side would
   * take on what differs in the land: grass beside a forest floor turned the colour of a forest floor, rock mauve.)
   */
  *colourFix(col, CN, step) {
    const w = this.world, h = this.half, O = w.origin, RES = this.res, avg = this.layers.map((l) => l.avg);
    const tn = [0, 0, 0], STEP = 16, n = Math.floor(2 * h / STEP) + 1;
    // (smoothed along the seam: the colours of the land, not of each field)
    const smooth = (f, R) => {
      const sm = new Float32Array(n * 3);
      for (let j = 0; j < n; j++) for (let c = 0; c < 3; c++) {
        let sum = 0, cnt = 0;
        for (let q = Math.max(0, j - R); q <= Math.min(n - 1, j + R); q++) { sum += f[q * 3 + c]; cnt++; }
        sm[j * 3 + c] = sum / cnt;
      }
      return sm;
    };
    this.fix = this.match.map(({ side, toneAt }) => {
      const axisX = side === 'east' || side === 'west', sign = side === 'east' || side === 'south' ? 1 : -1;
      const so = new Float32Array(n * 3), st = new Float32Array(n * 3);
      for (let j = 0; j < n; j++) {
        const s = -h + j * STEP;
        // this side's tints over 32 m along the seam and 32 m in from it, and the neighbour's as far in on its side,
        // where the ground is of one kind
        for (let a = -16; a <= 16; a += step) for (let b = 0; b <= 32; b += step) {
          const x = axisX ? sign * (h - b) : s + a, z = axisX ? s + a : sign * (h - b);
          const i = Math.round((x - O) / step), k = Math.round((z - O) / step);
          if (i < 0 || k < 0 || i >= CN || k >= CN) continue;
          const L = this.splat[Math.round((z - O) / RES) * w.N + Math.round((x - O) / RES)];
          if (toneAt(axisX ? sign * (h + b) : s + a, axisX ? s + a : sign * (h + b), tn) !== this.layers[L].name) continue;
          for (let c = 0; c < 3; c++) {
            const v = col[(k * CN + i) * 3 + c] / 255;
            so[j * 3 + c] += v * v / Math.max(1e-4, avg[L][c]); st[j * 3 + c] += tn[c];
          }
        }
      }
      // (over more of the seam: where the ground either side is of one kind is here and there)
      const ss = smooth(so, 8), ts = smooth(st, 8), f = new Float32Array(n * 3);
      for (let q = 0; q < n * 3; q++) f[q] = ss[q] > 0.2 ? Math.min(2, Math.max(0.5, ts[q] / ss[q])) : 1;
      return { axisX, sign, f, STEP, n };
    });
    // each kind of ground's colour where the textures give way to the neighbour's set: the two sets' mixed, colour and
    // gain alike, as the shader mixes them
    const B = this.blend, gain = (l, c) => l.gain?.[c] ?? 1;
    const other = B ? this.layers.map((l) => B.ground.layers[B.ground.index[l.name]] || null) : null;
    const bAxisX = B && (B.side === 'east' || B.side === 'west'), bSign = B && (B.side === 'east' || B.side === 'south') ? 1 : -1;
    const shownAt = (L, x, z, out) => {
      const l = this.layers[L], o = other?.[L];
      const u = o ? Math.min(1, Math.max(0, (h - bSign * (bAxisX ? x : z)) / B.band)) : 1, t = 1 - u * u * (3 - 2 * u);
      for (let c = 0; c < 3; c++) {
        out[c] = t ? (l.avg[c] / gain(l, c) * (1 - t) + o.avg[c] / gain(o, c) * t) * (gain(l, c) * (1 - t) + gain(o, c) * t) : l.avg[c];
      }
      return out;
    };
    const f3 = [0, 0, 0], a3 = [0, 0, 0], R = Math.ceil(Math.max(SEAM_BAND, B?.band ?? 0) / step) + 1;
    for (let k = 0; k < CN; k++) {
      const z = O + k * step;
      for (let i = 0; i < CN; i++) {
        // (a row clear of the seams' bands across the middle: only its ends)
        if (i === R && CN - R > R && h - Math.abs(z) >= R * step) { i = CN - R - 1; continue; }
        const x = O + i * step, fixed = this.fixAt(x, z, f3);
        const L = this.splat[Math.round((z - O) / RES) * w.N + Math.round((x - O) / RES)];
        shownAt(L, x, z, a3);
        if (!fixed && a3[0] === avg[L][0] && a3[1] === avg[L][1] && a3[2] === avg[L][2]) continue;
        const o = (k * CN + i) * 3;
        for (let c = 0; c < 3; c++) {
          const v = col[o + c] / 255, tint = v * v / Math.max(1e-4, avg[L][c]);
          col[o + c] = Math.min(255, Math.round(Math.sqrt(a3[c] * tint * (fixed ? f3[c] : 1)) * 255));
        }
      }
      if (k % 64 === 63) yield;
    }
  }

  /** The factor on the tints of the land at (x, z) (colourFix): false where there is none. */
  fixAt(x, z, out) {
    if (!this.fix) return false;
    out[0] = out[1] = out[2] = 1;
    let any = false;
    for (const F of this.fix) {
      const d = this.half - F.sign * (F.axisX ? x : z);
      if (d >= SEAM_BAND || d < -1) continue;
      const t = Math.max(0, d) / SEAM_BAND, w = 1 - t * t * (3 - 2 * t);
      const u = Math.min(F.n - 1.001, Math.max(0, ((F.axisX ? z : x) + this.half) / F.STEP)), j = Math.floor(u), r = u - j;
      for (let c = 0; c < 3; c++) out[c] *= 1 + ((F.f[j * 3 + c] * (1 - r) + F.f[(j + 1) * 3 + c] * r) - 1) * w;
      any = true;
    }
    return any;
  }

  /** Past the map: the layer the shader shows (rock on the steeps, snow on the tops, grass below). */
  farLayer(h, ny) { const F = this.far4 ||= this.farIds(); return ny < F[3] ? F[1] : h > this.snowLine + 40 ? F[2] : F[0]; }

  /**
   * The ground past the map (layers): what lies on the level, on the steeps and on the tops, and how level a face must be
   * not to count as steep (its normal's y). Grass, and rock past 45 degrees; or a map's own, farGround: { low, steep }: a
   * desert's dunes go on as sand, a volcano's plain as ash (they went on as grass, with a cliff where a dune stood steep).
   */
  farIds() { const li = this.layerIndex, F = this.world.map.farGround; return [li[F?.low] ?? li.grass, li.rock, li.snow ?? li.rock, F?.steep ?? 0.7]; }

  /**
   * The kind of ground at (x, z) (its layer's name: null past the map), with the tint over its texture there written
   * into out (from the colour grid: for colourFix).
   */
  toneAt(x, z, out) {
    const w = this.world, m = this.mips?.[0];
    if (!m || Math.abs(x) > this.half || Math.abs(z) > this.half) return null;
    const CS = Math.round(m.step / this.res);
    const i = Math.min(m.n - 1, Math.max(0, Math.round((x - w.origin) / m.step))), k = Math.min(m.n - 1, Math.max(0, Math.round((z - w.origin) / m.step)));
    const L = this.splat[k * CS * w.N + i * CS], a = this.layers[L].avg, o = (k * m.n + i) * 3;
    for (let c = 0; c < 3; c++) { const v = m.data[o + c] / 255; out[c] = v * v / Math.max(1e-4, a[c]); }
    return this.layers[L].name;
  }

  /** Colour (linear RGB) at (x, z) for a patch with vertex spacing `spacing`. */
  colorAt(x, z, spacing, h, slope, out, woods = true) {
    const w = this.world;
    if (Math.abs(x) <= this.half && Math.abs(z) <= this.half) {
      let L = 0;
      while (L < this.mips.length - 1 && this.mips[L].step * 2 <= spacing) L++;
      const m = this.mips[L];
      const fx = Math.min(m.n - 1.001, Math.max(0, (x - w.origin) / m.step)), fz = Math.min(m.n - 1.001, Math.max(0, (z - w.origin) / m.step));
      const i = Math.floor(fx), k = Math.floor(fz), tx = fx - i, tz = fz - k;
      const o = (k * m.n + i) * 3, d = m.data, rn = m.n * 3;
      for (let c = 0; c < 3; c++) {
        const v = (d[o + c] * (1 - tx) + d[o + 3 + c] * tx) * (1 - tz) + (d[o + rn + c] * (1 - tx) + d[o + rn + 3 + c] * tx) * tz;
        out[c] = (v / 255) * (v / 255);
      }
      return out;
    }
    // past the map: grass and woods low down, rock on the steeps, snow on the tops (woods false: without the woods,
    // which the shader draws over it, crown by crown: farCover)
    const n = vnoise(x / 400, z / 400, 905);
    const f = woods ? this.farCover(x, z, h, slope) : 0;
    const F = this.far4 ||= this.farIds(), rock = Math.min(1, Math.max(0, (slope - 1.127 * Math.sqrt(1 / (F[3] * F[3]) - 1)) * 2.5));
    const snow = Math.min(1, Math.max(0, (h - this.snowLine - 30 - 40 * n) / 40));
    for (let c = 0; c < 3; c++) out[c] = this.farGrass[c];
    w.farLand?.(x, z, out, h);
    for (let c = 0; c < 3; c++) out[c] += (this.farForest[c] - out[c]) * f;
    for (let c = 0; c < 3; c++) out[c] += (this.farRock[c] - out[c]) * rock;
    for (let c = 0; c < 3; c++) out[c] += (this.farSnow[c] - out[c]) * snow;
    return out;
  }

  /**
   * Past the map: how wooded the land is (0 to 1): in broad tracts, as wooded as the map beside it has it (its
   * farWoods), thinning out on the cliffs and under the snow.
   */
  farCover(x, z, h, slope) {
    const w = this.world, d = w.woods ? w.woods(x, z) : w.map.farWoods ?? 0.65;
    const n = vnoise(x / 400, z / 400, 905) * 0.7 + vnoise(x / 110, z / 110, 906) * 0.3;
    const t = Math.min(1, Math.max(0, (n - 0.65 + 0.5 * d) / 0.2));
    const cliff = Math.min(1, Math.max(0, (slope - 1.1) * 2.5)), high = Math.min(1, Math.max(0, (h - this.snowLine + 260) / 200));
    return t * t * (3 - 2 * t) * (1 - cliff) * (1 - high);
  }

  /**
   * How wet the ground is at a vertex (0 to 1, into out[o]) and how deep the water stands in its rut (out[o + 1]):
   * mud is wet, more in places, its ruts wetter the deeper they are, and the deep ones hold water; the ground at the
   * water's edge is wet too, and the earth round mud, damp at its edge rather than dry up to it (on every patch alike:
   * only on the near ones, it ended in a straight line where they met the coarser ones). d: the rut's depth (m), which
   * goes in out[o + 3], and how soft its mud is in out[o + 2].
   */
  wetAt(x, z, h, d, out, o) {
    const w = this.world, s = w.surfaceId(x, z);
    let wv = 0, pv = 0;
    if (s !== SURFACE.MUD && s !== SURFACE.ROCK && s !== SURFACE.ROAD) {
      for (let j = 0; j < FRINGE.length; j += 2) {
        if (w.surfaceId(x + FRINGE[j], z + FRINGE[j + 1]) !== SURFACE.MUD) continue;
        wv = Math.max(wv, (j < 8 ? 0.42 : 0.24) * (0.7 + 0.6 * vnoise(x / 2.3, z / 2.3, 913)));
        if (j < 8) break;
      }
    }
    // (deep mud, world/World.js softness, the wetter: water stands in it; and how soft it is, for the look of it)
    const soft = s === SURFACE.MUD ? w.deepAt(x, z) : 1, base = soft > 1.3 ? WET[s] * 1.5 : WET[s];
    out[o + 2] = Math.round(Math.min(1, Math.max(0, (soft - 1) / 1.3)) * 255);
    out[o + 3] = Math.round(Math.min(1, Math.max(0, d) / RUT_FULL) * 255);
    if (base) {
      wv = Math.max(wv, base * (0.6 + 0.8 * vnoise(x / 13, z / 13, 911)));
      if (d > 0.004) {
        wv = Math.max(wv, Math.min(0.8, 0.3 + d * 4));
        // (the water lies in the rut's floor, more of it in the deeper ones)
        // (in the deep ones, seeping in; along stretches, more of them the softer the mud: a rut just cut is wet mud, not
        // a ditch of water from end to end)
        const t = Math.min(1, Math.max(0, (d - 0.09) / 0.16));
        pv = t * t * (3 - 2 * t) * Math.min(1, Math.max(0, vnoise(x / 2.6, z / 2.6, 912) * 1.7 - 0.62 + 0.2 * Math.min(2, soft - 1)));
      }
    }
    // (and wet up the bank from the water's edge: the water's level there, or a few metres off at the shore)
    let wl = w.water(x, z);
    if (wl < -1e8) for (let j = 0; j < SHORE.length; j += 2) wl = Math.max(wl, w.water(x + SHORE[j], z + SHORE[j + 1]));
    if (wl > -1e8 && h < wl + 0.6) wv = Math.max(wv, h < wl ? 0.6 : 0.85 * (1 - (h - wl) / 0.6));
    out[o] = Math.round(wv * 255); out[o + 1] = Math.round(pv * 255);
  }

  /**
   * The cell of the layer grid (splat) whose ground the shader draws at (x, z), in the map's frame: the cell nearest
   * the point shifted as the shader shifts it (its finer shift near by too), so what stands on the ground or tints it
   * (render/Grass.js, the vertices' tint) keeps to the edges it draws, not to the grid's.
   */
  cellAt(x, z) {
    const w = this.world, res = w.res, X = x + this.centre[0], Z = z + this.centre[1], a = 2.3 * res, b = res;
    const t = Math.min(1, Math.max(0, (this.half - Math.max(Math.abs(x), Math.abs(z))) / (4 * res))), k = t * t * (3 - 2 * t);
    const wx = (tn(X / a, Z / a) - 0.5) * 1.2 + (tn(X / b + 5.1, Z / b + 5.1) - 0.5) * 0.7;
    const wz = (tn(Z / a + 17.3, X / a + 17.3) - 0.5) * 1.2 + (tn(Z / b + 9.7, X / b + 9.7) - 0.5) * 0.7;
    const i = Math.min(w.N - 1, Math.max(0, Math.round((x - w.origin) / res + wx * k)));
    const j = Math.min(w.N - 1, Math.max(0, Math.round((z - w.origin) / res + wz * k)));
    return j * w.N + i;
  }

  /** The ground's height at (x, z): the map's (without a worn track's wear: base), or past it the land beyond. */
  heightAt(x, z, base = false) {
    if (Math.abs(x) <= this.half && Math.abs(z) <= this.half) return base && this.world.terrainBase ? this.world.terrainBase(x, z) : this.world.terrain(x, z);
    return this.beyond ? this.beyond(x, z) : this.world.farHeight(x, z);
  }

  /**
   * A patch's vertex arrays: a set let go by a patch made again or dropped (release), or new ones. (A patch is some
   * 150 kB of them: made new for every patch, driving fast, they were garbage enough to stall the game tens of ms as it
   * was collected.)
   */
  arrays(nV) {
    const a = this.pool?.pop();
    if (a) { a.wet.fill(0); a.cover.fill(0); return a; }
    return { pos: new Float32Array(nV * 3), nor: new Int8Array(nV * 3), col: new Uint8Array(nV * 3), tint: new Uint8Array(nV * 3), wet: new Uint8Array(nV * 4), cover: new Uint8Array(nV), baseY: new Float32Array(nV), colF: new Float32Array(nV * 3) };
  }

  /** A patch's geometry let go, its arrays kept for the next patch. */
  release(g) {
    g.dispose();
    const a = g.userData.arrays;
    if (a && (this.pool ||= []).length < POOL) this.pool.push(a);
  }

  /** Build a patch, all of it now. */
  build(node) {
    if (this.job?.node === node) this.job = null;
    builtThisFrame++;
    const it = this.steps(node, false);
    while (!it.next().done);
  }

  /**
   * Build a patch as far as this frame's time for the ground allows (one at a time, on over the next frames: a coarse
   * patch of the far land, each of its vertices sampling the land of every map round it, takes longer than a frame
   * has): true once it is built. Another asked for while one is on the way waits, unless that one is no longer wanted.
   */
  grow(node) {
    const J = this.job;
    if (J && J.node !== node && J.at >= this.frame - 1) return false;
    if (!J || J.node !== node) this.job = { node, it: this.steps(node, true), at: this.frame };
    this.job.at = this.frame;
    builtThisFrame++;
    do { if (this.job.it.next().done) { this.job = null; return true; } } while (timeLeft());
    return false;
  }

  /**
   * A patch's geometry, made a row of its vertices a step (own: in the scratch arrays of the one patch being grown, its
   * steps spread over frames, not those a patch built all at once uses).
   */
  *steps(node, own) {
    const { x0, z0, size } = node;
    const sp = size / GRID;
    const near = sp <= 1;
    // heights with a one-vertex border for the normals
    const VB = V + 2, w = this.world, ruts = near && w.skin?.chunks.size > 0;
    const J = own ? (this.jobTmp ||= { H: new Float32Array(VB * VB), D: new Float32Array(V * V), E: new Float32Array((V + 6) * (V + 6)), R: new Float32Array(VB * VB), Q: new Float32Array(VB * VB * 5), P: new Float32Array(VB * VB) }) : null;
    const T = own ? J.H : this.tmpH, D = own ? J.D : this.tmpD;
    // (a worn track's ruts, hump and potholes, world/Worn.js: the potholes are in the heights the normals are reckoned
    // from, the ruts only in the vertices' own, the shader lighting them from their profile, which is finer than the
    // vertices out past the nearest patches; and where each vertex is on the track, trk, for the shader. So too bare
    // rock's relief, world/Bedrock.js: on the vertices of the patches near enough for it (a vertex a metre apart or
    // closer), lit by the shader from the ground's height before it, baseY, everywhere)
    const worn = !this.far && w.worn && sp <= 2 && w.worn.near(x0, z0, size, 3) ? w.worn : null;
    const rock = !this.far && w.rockRelief && sp <= 1;
    // (and a rough track's holes, P: their depth, for the water standing in them)
    const R = own ? J.R : this.tmpR, Q = own ? J.Q : this.tmpQ, P = own ? J.P : this.tmpP;
    if (worn) {
      for (let k = -1; k <= V; k++) for (let i = -1; i <= V; i++) {
        if (i === -1 && k > -1) yield;
        const x = x0 + i * sp, z = z0 + k * sp, e = (k + 1) * VB + (i + 1);
        T[e] = this.heightAt(x, z, true);
        R[e] = 0; P[e] = 0; Q[e * 5] = 9; Q[e * 5 + 1] = 0; Q[e * 5 + 2] = 9; Q[e * 5 + 3] = 9; Q[e * 5 + 4] = 0;
        const hit = Math.abs(x) <= this.half && Math.abs(z) <= this.half ? worn.nearest(x, z) : null;
        if (!hit) continue;
        const q = worn.shape(hit, x, z, w.wear(x, z));
        // (a root's bump, pot < 0, left out: render/Roots.js draws it, the root itself)
        const pot = Math.max(0, q.pot);
        // (and what its obstacles raise it, world/Obstacles.js; a mud hole's basin stands full of water, as those holes)
        const lift = worn.obstacles ? worn.lift(hit, x, z) : 0;
        T[e] += lift - pot; R[e] = WornTracks.profile(q.u, q.depth, worn.firm(x, z));
        Q[e * 5] = q.u; Q[e * 5 + 1] = q.s; Q[e * 5 + 2] = q.depth; Q[e * 5 + 3] = q.W; Q[e * 5 + 4] = pot;
        if (worn.lines[hit.t].rough) P[e] = pot;
        if (lift < -0.02 && worn.holeAt(hit)) P[e] = -lift;
      }
      // (a vertex past the track's reach beside one within it carries the track on, as that one has it a step further
      // out: between it and one off the track altogether u would run back through the ruts' place, and the verge's
      // grass would stop short on that side, the track's own earth showing past it in steps as the vertices are; P -1
      // marks it, so the track is carried one step only)
      for (let k = -1; k <= V; k++) for (let i = -1; i <= V; i++) {
        const e = (k + 1) * VB + (i + 1);
        if (Q[e * 5] !== 9 || Math.abs(x0 + i * sp) > this.half || Math.abs(z0 + k * sp) > this.half) continue;
        let f = -1;
        for (let j = 0; j < 4; j++) {
          const ii = i + (j === 0 ? -1 : j === 1 ? 1 : 0), kk = k + (j === 2 ? -1 : j === 3 ? 1 : 0);
          if (ii < -1 || kk < -1 || ii > V || kk > V) continue;
          const g = (kk + 1) * VB + (ii + 1);
          if (Q[g * 5] !== 9 && P[g] >= 0 && (f < 0 || Math.abs(Q[g * 5]) > Math.abs(Q[f * 5]))) f = g;
        }
        if (f < 0) continue;
        Q[e * 5] = Q[f * 5] + Math.sign(Q[f * 5]) * sp; Q[e * 5 + 1] = Q[f * 5 + 1]; Q[e * 5 + 2] = Q[f * 5 + 2]; Q[e * 5 + 3] = Q[f * 5 + 3];
        P[e] = -1;
      }
    } else {
      for (let k = -1; k <= V; k++) {
        for (let i = -1; i <= V; i++) T[(k + 1) * VB + (i + 1)] = this.heightAt(x0 + i * sp, z0 + k * sp, true);
        yield;
      }
    }
    // the ruts, apart from the ground they are pressed in (the graphics card puts them as they are this moment in their place near the truck: LIVE_GLSL),
    // and for their colour and wetness: each point's the mean of what lies about it
    D.fill(0);
    const E = ruts ? (own ? J.E : this.tmpE) : null;
    if (ruts) {
      const g = w.skin, o = Math.max(SKIN_CELL / 2, sp / 4);
      for (let k = -1; k <= V; k++) for (let i = -1; i <= V; i++) {
        const x = x0 + i * sp, z = z0 + k * sp, e = (k + 1) * VB + i + 1;
        E[e] = Math.abs(x) < this.half && Math.abs(z) < this.half ? ((g.raw(x - o, z - o) + g.raw(x + o, z - o) + g.raw(x - o, z + o) + g.raw(x + o, z + o)) / 4) : 0;
        if (i >= 0 && k >= 0 && i < V && k < V) D[k * V + i] = Math.max(0, E[e]);
      }
    }
    const nV = V * V + 4 * V, A = this.arrays(nV);
    const { pos, nor, col, tint, wet, cover, baseY, colF } = A;
    const trk = worn ? new Float32Array(nV * 4).fill(9) : null, rut = ruts ? new Float32Array(nV * 3) : null;
    const c3 = [0, 0, 0], t3 = [0, 0, 0], f3 = [0, 0, 0];
    const inMap = (x, z) => Math.abs(x) <= this.half && Math.abs(z) <= this.half;
    let minY = Infinity, maxY = -Infinity;
    for (let k = 0; k < V; k++) for (let i = 0; i < V; i++) {
      const v = k * V + i;
      const b = T[(k + 1) * VB + (i + 1)], vx = x0 + i * sp, vz = z0 + k * sp;
      const rk = (k + 1) * VB + i + 1, h = b - (worn ? R[rk] : 0) + (rock && inMap(vx, vz) ? w.rockAt(vx, vz, b) : 0) - (ruts ? E[rk] : 0);
      if (ruts) { rut[v * 3] = E[rk]; rut[v * 3 + 1] = (E[rk - 1] - E[rk + 1]) / (2 * sp); rut[v * 3 + 2] = (E[rk - VB] - E[rk + VB]) / (2 * sp); }
      baseY[v] = b;
      const gx = (T[(k + 1) * VB + i + 2] - T[(k + 1) * VB + i]) / (2 * sp), gz = (T[(k + 2) * VB + i + 1] - T[k * VB + i + 1]) / (2 * sp);
      let nx = -gx, ny = 1, nz = -gz;
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz); nx /= l; ny /= l; nz /= l;
      pos[v * 3] = i * sp; pos[v * 3 + 1] = h; pos[v * 3 + 2] = k * sp;
      nor[v * 3] = Math.round(nx * 127); nor[v * 3 + 1] = Math.round(ny * 127); nor[v * 3 + 2] = Math.round(nz * 127);
      const x = x0 + i * sp, z = z0 + k * sp, slope = Math.sqrt(gx * gx + gz * gz);
      const out = !inMap(x, z);
      this.colorAt(x, z, sp, h, slope, c3, !out);
      if (out) cover[v] = Math.round(this.farCover(x, z, h, slope) * 255);
      // the tint over the textures: the land's own, or past the map the far colour over the layer the shader shows
      const L = out ? -1 : this.splat[this.cellAt(x, z)];
      if (!out) this.tintAt(L, x, z, h, slope, t3);
      else { const a = this.layers[this.farLayer(h, ny)].avg; for (let c = 0; c < 3; c++) t3[c] = Math.min(2, Math.max(0.4, c3[c] / a[c])); }
      if (this.fixAt(x, z, f3)) for (let c = 0; c < 3; c++) t3[c] *= f3[c];
      const d = D[v];
      if (d > 0.004) {
        // pressed and churned ground in the ruts; where a spinning tyre has dug through the turf, the soil under it
        // (the grass drawn the colour of the map's bare earth)
        const soil = this.layerIndex.dirt ?? this.layerIndex.mud;
        if ((L === this.layerIndex.grass || L === this.layerIndex.forest) && soil !== undefined) {
          const k = Math.min(1, (d - 0.004) / 0.02), a = this.layers[L].avg, e = this.layers[soil].avg;
          for (let c = 0; c < 3; c++) t3[c] *= 1 + (e[c] / Math.max(1e-4, a[c]) - 1) * k;
        }
      }
      let pot = 0;
      if (worn) {
        const e = ((k + 1) * VB + (i + 1)) * 5;
        for (let c = 0; c < 4; c++) trk[v * 4 + c] = Q[e + c];
        pot = Q[e + 4];
      }
      // (the water in a pothole as in a rut)
      if (inMap(x, z)) this.wetAt(x, z, h, d + pot, wet, v * 4);
      // (and in a rough track's holes on any ground, world/Worn.js holeWater: most of them hold the rain, brown with
      // the earth stirred up in it, its banks wet; the odd one drained)
      const hole = worn ? P[(k + 1) * VB + (i + 1)] : 0;
      if (hole > 0.02) {
        const full = P[(k + 1) * VB + (i + 1)] > 0 && worn.nearest(x, z) && worn.holeAt(worn.hit) ? 1 : WornTracks.holds(x, z), t = Math.min(1, Math.max(0, (hole - 0.06) / 0.1));
        wet[v * 4] = Math.max(wet[v * 4], Math.round(Math.min(0.85, 0.35 + hole * 2.5) * 255));
        wet[v * 4 + 1] = Math.max(wet[v * 4 + 1], Math.round(full * t * t * (3 - 2 * t) * (0.7 + 0.3 * vnoise(x / 2, z / 2, 916)) * 255));
      }
      col[v * 3] = Math.round(Math.sqrt(c3[0]) * 255); col[v * 3 + 1] = Math.round(Math.sqrt(c3[1]) * 255); col[v * 3 + 2] = Math.round(Math.sqrt(c3[2]) * 255);
      for (let c = 0; c < 3; c++) tint[v * 3 + c] = Math.min(255, Math.round(t3[c] * 255 / this.tintK));
      if (h < minY) minY = h; if (h > maxY) maxY = h;
      if (i === V - 1) yield;
    }
    // skirts
    const drop = Math.max(1.5, sp * 2.5);
    const edgeIdx = [(t) => t, (t) => GRID * V + t, (t) => t * V, (t) => t * V + GRID];
    for (let e = 0; e < 4; e++) for (let t = 0; t < V; t++) {
      const src = edgeIdx[e](t), dst = V * V + e * V + t;
      pos[dst * 3] = pos[src * 3]; pos[dst * 3 + 1] = pos[src * 3 + 1] - drop; pos[dst * 3 + 2] = pos[src * 3 + 2];
      for (let c = 0; c < 3; c++) { nor[dst * 3 + c] = nor[src * 3 + c]; col[dst * 3 + c] = col[src * 3 + c]; tint[dst * 3 + c] = tint[src * 3 + c]; }
      for (let c = 0; c < 4; c++) wet[dst * 4 + c] = wet[src * 4 + c]; cover[dst] = cover[src];
      if (trk) for (let c = 0; c < 4; c++) trk[dst * 4 + c] = trk[src * 4 + c];
      if (rut) for (let c = 0; c < 3; c++) rut[dst * 3 + c] = rut[src * 3 + c];
      baseY[dst] = baseY[src];
    }
    // colours are stored gamma-2 encoded: decode in the attribute by squaring? Keep simple: convert to linear floats
    for (let n = 0; n < nV * 3; n++) { const v = col[n] / 255; colF[n] = v * v; }
    const g = new THREE.BufferGeometry();
    g.userData.arrays = A;
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(colF, 3));
    g.setAttribute('tint', new THREE.BufferAttribute(tint, 3, true));
    g.setAttribute('wet', new THREE.BufferAttribute(wet, 4, true));
    g.setAttribute('cover', new THREE.BufferAttribute(cover, 1, true));
    g.setAttribute('trk', trk ? new THREE.BufferAttribute(trk, 4) : this.noTrk);
    g.setAttribute('rut', rut ? new THREE.BufferAttribute(rut, 3) : this.noRut);
    g.setAttribute('baseY', new THREE.BufferAttribute(baseY, 1));
    g.setIndex(this.index);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(size / 2, (minY + maxY) / 2, size / 2), Math.sqrt(2 * (size / 2) ** 2 + ((maxY - minY + drop) / 2) ** 2));
    g.boundingBox = new THREE.Box3(new THREE.Vector3(0, minY - drop, 0), new THREE.Vector3(size, maxY + 0.3, size));
    if (node.mesh) { this.release(node.mesh.geometry); node.mesh.geometry = g; } else {
      node.mesh = new THREE.Mesh(g, this.material); if (!this.far) node.mesh.customDepthMaterial = LIVE_DEPTH;
      node.mesh.position.set(x0, 0, z0);
      node.mesh.matrixAutoUpdate = false;
      node.mesh.updateMatrix();
      node.mesh.receiveShadow = true;
      // (the ground after all that stands on it, and the land beyond the maps after that: the dearest thing on the screen to
      // work out, it was drawn first, and the trees and the truck over it; the far land under the map, none of it seen)
      node.mesh.renderOrder = this.far ? 3 : 2;
    }
    node.edge = this.clip && (x0 < -this.half || z0 < -this.half || x0 + size > this.half || z0 + size > this.half);
    node.mesh.castShadow = this.casts(node);
    node.minY = minY; node.maxY = maxY;
    node.built = true;
    node.dirty = false;
  }

  /** The built patches under n (its children, or theirs, depth levels down) that cover all of it, into out: false if none do. */
  coverOf(n, out, depth) {
    for (let k = 0; k < 4; k++) {
      const c = this.node(n.level + 1, n.ix * 2 + (k & 1), n.iz * 2 + (k >> 1));
      if ((this.clip || this.far) && this.skip(c)) continue;
      if (c.built) out.push(c);
      else if (depth <= 1 || !this.coverOf(c, out, depth - 1)) return false;
    }
    return true;
  }

  node(level, ix, iz) {
    const key = level * 1e8 + ix * 1e4 + iz;
    let n = this.cache.get(key);
    if (!n) {
      const size = this.root / (1 << level);
      n = { key, level, ix, iz, size, x0: -this.root / 2 + ix * size, z0: -this.root / 2 + iz * size, mesh: null, built: false, used: 0, minY: 0, maxY: 0 };
      this.cache.set(key, n);
    }
    return n;
  }

  /** Has the 16 m square a patch lies in ruts in it, or one beside it (a truck on its way here: made finer as it comes in, its first ruts there came late)? */
  rutted(n) {
    const C = this.world.skin?.chunks; if (!C?.size) return false;
    const cx = Math.floor((n.x0 + 0.1) / SKIN_SPAN), cz = Math.floor((n.z0 + 0.1) / SKIN_SPAN);
    for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) if (C.has(MudSkin.key(cx + i, cz + k))) return true;
    return false;
  }

  /** Is there a rut or a bank in an 8 m patch itself (by the 4 m squares of its 16 m that have any: world/MudSkin.js blocks)? */
  rutsIn(n) {
    const B = this.world.skin?.blocks; if (!B?.size) return false;
    const cx = Math.floor((n.x0 + 0.1) / SKIN_SPAN), cz = Math.floor((n.z0 + 0.1) / SKIN_SPAN), b = B.get(MudSkin.key(cx, cz)); if (!b) return false;
    const i = Math.round((n.x0 - cx * SKIN_SPAN) / FINEST), k = Math.round((n.z0 - cz * SKIN_SPAN) / FINEST); return (b & (0b110011 << (i + 4 * k))) !== 0;
  }

  /** Mark patches that show ruts in the given world rectangles as needing a rebuild. */
  markDirty(chunkKeys) {
    const taken = this.world.skin.taken;
    for (const key of chunkKeys) {
      const [x0, z0, x1, z1] = MudSkin.bounds(key), q = taken.get(key) ?? 15, H = SKIN_SPAN / 2;
      for (const n of this.cache.values()) {
        if (!n.built || n.size / GRID > 1) continue;
        if (!(n.x0 < x1 && n.x0 + n.size > x0 && n.z0 < z1 && n.z0 + n.size > z0)) continue;
        // (a fine patch: only if its quarter of the chunk changed)
        if (n.size < SKIN_SPAN && !(q & (1 << ((n.x0 - x0 >= H ? 1 : 0) + (n.z0 - z0 >= H ? 2 : 0))))) continue;
        n.pressed = this.frame; if (!n.dirty) { n.dirty = true; n.dirtySince = this.frame; }
      }
    }
  }

  /**
   * The open world's far land: a map come in. Its square is left to it from now on, and the far land round it (which
   * now meets its edge) is made again, a patch at a time as the frames allow (till then the old, the shader cutting the
   * square out of it: made again all at once, it was a hitch of tens of ms as each map came in).
   */
  setHole(i, rect, margin = 1500) {
    this.holes[i] = rect;
    const [x0, z0, x1, z1] = rect;
    this.uniforms.uHoles?.value[i].set(x0 + 0.02, z0 + 0.02, x1 - 0.02, z1 - 0.02);
    for (const n of this.cache.values()) {
      if (!(n.x0 < x1 + margin && n.x0 + n.size > x0 - margin && n.z0 < z1 + margin && n.z0 + n.size > z0 - margin)) continue;
      if (n.built && !n.dirty) { n.dirty = true; n.dirtySince = this.frame; }
    }
  }

  /** The root's four patches (always drawn), built ahead a step at a time, awaiting wait() between the steps. */
  async prebuild(wait) {
    for (let iz = 0; iz < 2; iz++) for (let ix = 0; ix < 2; ix++) {
      const n = this.node(1, ix, iz);
      if (n.built || ((this.clip || this.far) && this.skip(n))) continue;
      const it = this.steps(n, true);
      while (!it.next().done) await wait();
    }
  }

  /** The open world: a neighbour come in past a map's edge. The patches along the edge are made again on its ground. */
  remakeEdge() {
    const h = this.half;
    for (const n of this.cache.values()) {
      // (a patch whose border of samples, a vertex wide, reaches past the square)
      const sp = n.size / GRID;
      if (n.built && !n.dirty && (n.x0 - sp < -h || n.z0 - sp < -h || n.x0 + n.size + sp > h || n.z0 + n.size + sp > h)) { n.dirty = true; n.dirtySince = this.frame; }
    }
  }

  /** Does a patch cast the sun's shadow: a near one, of a map's own ground. */
  casts(n) { return this.shadows && !this.far && !n.edge && n.size / GRID <= 4; }

  /** A patch of the far land that a map's edge runs through or along. */
  onEdge(n) {
    const x0 = n.x0, z0 = n.z0, x1 = x0 + n.size, z1 = z0 + n.size;
    for (const [a, b, c, d] of this.holes) if (c > a && x0 <= c && x1 >= a && z0 <= d && z1 >= b && !(x0 > a && x1 < c && z0 > b && z1 < d)) return true;
    return false;
  }

  /** A patch none of which is drawn: in the open world, wholly off its map's square, or (the far land) on a map's. */
  skip(n) {
    const x0 = n.x0, z0 = n.z0, x1 = x0 + n.size, z1 = z0 + n.size;
    if (this.clip) return x1 <= -this.half || x0 >= this.half || z1 <= -this.half || z0 >= this.half;
    for (const [hx0, hz0, hx1, hz1] of this.holes) if (x0 >= hx0 + HOLE_BAND && x1 <= hx1 - HOLE_BAND && z0 >= hz0 + HOLE_BAND && z1 <= hz1 - HOLE_BAND) return true;
    return false;
  }

  /**
   * The far land's patches a map come in has made stale (setHole), nearest first, each step of them in a little time of its own each frame, before all
   * else. (They waited their turn after the ground being built round the camera, and while it drove on that turn never came.)
   */
  mend(camPos) {
    const near = (n) => Math.max(0, Math.abs(camPos.x - n.x0 - n.size / 2) - n.size / 2) + Math.max(0, Math.abs(camPos.z - n.z0 - n.size / 2) - n.size / 2);
    let next = this.mending?.dirty && this.mending.used >= this.frame - 3 ? this.mending : null;
    if (!next) { let d = Infinity; for (const n of this.cache.values()) if (n.dirty && n.built && n.used >= this.frame - 3) { const e = near(n); if (e < d) { d = e; next = n; } } }
    this.mending = next; if (!next) return;
    if (this.job && this.job.node !== next) this.job = null;
    const until = buildUntil, built = builtThisFrame; buildUntil = performance.now() + MEND_MS; this.grow(next); buildUntil = until; builtThisFrame = built;
  }

  update(camPos, dir = null) {
    this.frame++;
    // (and what is left to build of it has a little time each frame too, whatever the maps' own ground has used: driving, that used it all, and the far
    // land stayed as coarse as it was made)
    if (this.far) { this.mend(camPos); if (!this.mending) buildUntil = Math.max(buildUntil, performance.now() + MEND_MS); }
    const visible = [], dirty = [];
    let budget = this.budget;
    // (behind the camera, the ground is left coarse: a patch more than 80 m off and more than about 120 degrees round
    // from the way it looks isn't split finer, nor built finer, until the view comes round to it)
    const hx = dir ? dir.x : 0, hz = dir ? dir.z : 0, hl = Math.hypot(hx, hz);
    const want = (n) => {
      const cx = n.x0 + n.size / 2, cz = n.z0 + n.size / 2;
      const dx = Math.max(0, Math.abs(camPos.x - cx) - n.size / 2), dz = Math.max(0, Math.abs(camPos.z - cz) - n.size / 2);
      const dy = n.built ? Math.max(0, camPos.y - n.maxY, n.minY - camPos.y) : 0, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (hl > 0.2 && d > 80) {
        const rx = cx - camPos.x, rz = cz - camPos.z;
        if ((rx * hx + rz * hz) / ((Math.hypot(rx, rz) || 1) * hl) < -0.5) return false;
      }
      if (this.far && n.size > EDGE_SIZE && d < EDGE_FAR && this.onEdge(n)) return true;
      if (n.size === FINE) return d < this.finest && this.rutsIn(n);
      return (n.size > MIN || (n.size > FINE && this.fine && this.rutted(n))) && d < n.size * this.split * 0.5;
    };
    const visit = (n) => {
      n.used = this.frame;
      if ((this.clip || this.far) && this.skip(n)) return;
      if (want(n)) {
        const kids = [this.node(n.level + 1, n.ix * 2, n.iz * 2), this.node(n.level + 1, n.ix * 2 + 1, n.iz * 2), this.node(n.level + 1, n.ix * 2, n.iz * 2 + 1), this.node(n.level + 1, n.ix * 2 + 1, n.iz * 2 + 1)];
        let ready = true;
        for (const k of kids) {
          if (!k.built && !((this.clip || this.far) && this.skip(k))) { if (budget > 0 && mayBuild() && this.grow(k)) budget--; else ready = false; }
        }
        if (ready || !n.built) { for (const k of kids) visit(k); return; }
      }
      if (!n.built) {
        // coarser ground wanted again where finer is still built (the camera gone on, the coarse patch let go of
        // meanwhile): the finer drawn while the coarse grows over the next frames. Built at once, a coarse patch of the
        // far land (each vertex sampling the land of every map round it) held a frame up some 40 ms
        const cover = [];
        if (this.coverOf(n, cover, 2) && !(budget > 0 && mayBuild() && this.grow(n) && budget-- > 0)) {
          for (const k of cover) { k.used = this.frame; if (k.dirty) dirty.push(k); visible.push(k); }
          return;
        }
        if (!n.built) this.build(n);
      }
      if (n.dirty) dirty.push(n);
      visible.push(n);
    };
    // the root's four children are always there
    for (let iz = 0; iz < 2; iz++) for (let ix = 0; ix < 2; ix++) visit(this.node(1, ix, iz));
    // fresh ruts: a truck ploughing new mud changes the ground under it every frame, so its patches are rebuilt in
    // turn, a couple a frame
    if (dirty.length) {
      dirty.sort((a, b) => a.dirtySince - b.dirtySince);
      let done = 0;
      for (const n of dirty) {
        if (done >= RUT_BUDGET || budget <= 0 || !mayBuild()) break;
        // (drawn as it is already, by the live picture of the ruts: not till the tyres have left it, and then in turn)
        if (n.pressed !== undefined && MudMap.holds(n.x0 + this.centre[0], n.z0 + this.centre[1], n.size) && this.job?.node !== n && (this.frame - n.pressed < RUT_REST || this.frame - (this.madeMud ?? -99) < RUT_TURN)) continue;
        if (!this.grow(n)) break; budget--; done++; this.madeMud = this.frame;
      }
    }
    // swap the visible set into the scene
    const g = this.group;
    for (let i = g.children.length - 1; i >= 0; i--) g.remove(g.children[i]);
    for (const n of visible) { g.add(n.mesh); n.mesh.castShadow = this.casts(n); }
    this.visibleCount = visible.length;
    // evict patches unused for a while
    if (this.cache.size > MAX_CACHE) {
      const old = [...this.cache.values()].filter((n) => n.used < this.frame - 120 && n.level > 2).sort((a, b) => a.used - b.used);
      for (const n of old.slice(0, this.cache.size - MAX_CACHE + 50)) {
        if (n.mesh) this.release(n.mesh.geometry);
        this.cache.delete(n.key);
      }
    }
  }
}
