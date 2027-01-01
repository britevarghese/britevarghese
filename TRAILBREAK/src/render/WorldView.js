// The open world drawn (world/OpenWorld.js): each of its maps by its own renderers, as it is drawn alone, in a group
// standing at the map's centre; their terrains each clipped to their own square, and one terrain for the far land all
// round them. The game drives them through the same calls it makes of one map's renderers (terrain.update(camPos),
// vegetation.update(camera, dt), ...): each map's are given the camera, the trucks and the ruts in its own frame.
import * as THREE from 'three';
import { TerrainRenderer } from './Terrain.js';
import { loadGround } from './Ground.js';
import { warmTextures } from './Textures.js';
import { Vegetation } from './Vegetation.js';
import { Grass } from './Grass.js';
import { Ice } from './Ice.js';
import { Stones } from './Stones.js';
import { Tea } from './Tea.js';
import { Rocks } from './Rocks.js';
import { Roots } from './Roots.js';
import { Ledges } from './Ledges.js';
import { Alcoves } from './Alcoves.js';
import { Pillars } from './Pillars.js';
import { Water } from './Water.js';
import { RoadMarkings } from './RoadMarkings.js';
import { RoadWear } from './RoadWear.js';
import { LavaView } from './LavaView.js';
import { Falls } from './Falls.js';
import { Plumes } from './Plumes.js';
import { Landmarks } from './Landmarks.js';
import { photosReady, smallPhotos, setGround } from './Photos.js';
import { loadYard } from './Yard.js';
import { BreakView } from './BreakView.js';
import { BEACON_STRIDE } from '../world/OpenWorld.js';
import { REGIONS, seamPairs } from '../world/maps/world.js';
import { gridOf } from '../world/maps/index.js';
import { DeformGrid } from '../world/Deform.js';
import { SURFACE } from '../physics/Surfaces.js';
import { HaulerView } from './HaulerView.js';
import { LineMarks } from './LineMarks.js';
import { HighwayView } from './HighwayView.js';
import { idle } from '../core/Idle.js';
import { Shades, shadeOf } from './LandShade.js';

// how near (m) the camera must come to a map's square for each of its things to be kept up to date
const NEAR = { grass: 160, tea: 400, rocks: 700, veg: 2600, breaks: 300 };
// how near (m) for a map's small things to be drawn at all: its breakables (saplings, posts, signs), its road paint and
// wear (past it they are under a pixel, but each was drawn whole every frame: a million triangles and more from the maps
// round the one we are in)
const DRAWN = { breaks: 500, roadMarks: 1500 };

/** The ground textures of each set, loaded once. */
const grounds = new Map();
const groundOf = (name, quality) => {
  if (!grounds.has(name)) grounds.set(name, loadGround(name, quality).catch((e) => { console.warn('ground textures', name, e); return null; }));
  return grounds.get(name);
};

/**
 * A mesh that never changes after it is built: its arrays are let go once they are on the graphics card (the bounds
 * the culling needs worked out first, while they are here).
 */
function onCardOnly(mesh) {
  const g = mesh?.geometry;
  if (!g) return;
  if (!g.boundingSphere) g.computeBoundingSphere();
  if (!g.boundingBox) g.computeBoundingBox();
  for (const a of [...Object.values(g.attributes), g.index]) a?.onUpload(function release() { this.array = null; });
}

/**
 * The ground of the open world for the skyline (render/Unseen.js), thirty thousand places a go: on a map the nearest of its own heights; past them all the lowest of the four round it of a grid of 64 m,
 * each worked out once (the far land's cost fifty times a map's).
 */
export function skyGround(world) {
  const S = 64, N = 600, G = new Float32Array(N * N).fill(NaN), corner = (i, k) => { if (i < 0 || k < 0 || i >= N || k >= N) return -Infinity; const q = k * N + i; let h = G[q]; if (h !== h) h = G[q] = world.farHeight((i - N / 2) * S, (k - N / 2) * S); return h; };
  return (x, z) => {
    const r = world.regionAt(x, z); if (r) { const W = r.world, n = W.N, i = Math.round((x - r.cx - W.origin) / W.res), k = Math.round((z - r.cz - W.origin) / W.res); return W.H[Math.min(n - 1, Math.max(0, k)) * n + Math.min(n - 1, Math.max(0, i))]; }
    const i = Math.floor(x / S) + N / 2, k = Math.floor(z / S) + N / 2; return Math.min(corner(i, k), corner(i + 1, k), corner(i, k + 1), corner(i + 1, k + 1));
  };
}

/** A camera seen from a map's own frame (its position less the map's centre). */
class LocalCamera {
  constructor(cx, cz) { this.cx = cx; this.cz = cz; this.camera = new THREE.PerspectiveCamera(); this.last = new Float64Array(32).fill(NaN); }
  of(camera) {
    const c = this.camera, L = this.last, P = camera.position, Q = camera.quaternion, p = camera.projectionMatrix.elements;
    // (worked out once a frame, however many of the map's renderers ask, and only what they read: a whole copy of the
    // camera, its userData through JSON, for every map's every renderer every frame, cost a few ms a frame)
    let same = L[0] === P.x && L[1] === P.y && L[2] === P.z && L[3] === Q.x && L[4] === Q.y && L[5] === Q.z && L[6] === Q.w;
    for (let i = 0; i < 16; i++) if (L[16 + i] !== p[i]) { same = false; L[16 + i] = p[i]; }
    if (same) return c;
    L[0] = P.x; L[1] = P.y; L[2] = P.z; L[3] = Q.x; L[4] = Q.y; L[5] = Q.z; L[6] = Q.w;
    c.position.copy(camera.position); c.quaternion.copy(camera.quaternion); c.scale.copy(camera.scale);
    c.fov = camera.fov; c.aspect = camera.aspect; c.near = camera.near; c.far = camera.far; c.zoom = camera.zoom;
    c.layers.mask = camera.layers.mask;
    c.projectionMatrix.copy(camera.projectionMatrix); c.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    c.position.x -= this.cx; c.position.z -= this.cz;
    c.updateMatrixWorld(true);
    return c;
  }
}

/** One map of the world, drawn. */
export class RegionView {
  /**
   * slice: how long (ms) its ground's colours may hold up a frame (the start map's, on the loading screen: all of it). onStage(name, f): which
   * part of it is being made, and how far that is where it can say (the loading screen's: ui/LoadBar.js).
   */
  static async create(region, renderer, { quality = 'high', audio = null, effects = null, onStage = () => {}, slice = 6, beyond = null, views = [], sun = null } = {}) {
    onStage('lay');
    const M = region.map, ground = await groundOf(M.ground, quality);
    // (a stretch next to a map with ground textures of another set: its own give way to those towards their seam; and
    // the colour of its land comes round to each neighbour's, its average just past the edge)
    let blend = null;
    const match = [];
    for (const [side, nid] of seamPairs(REGIONS[region.index])) {
      const N = REGIONS.find((R) => R.id === nid).map;
      if (N.ground !== M.ground) blend = { side, ground: await groundOf(N.ground, quality), band: 160 };
      const nv = views.find((o) => o.region.id === nid);
      if (nv) {
        const dx = region.cx - nv.region.cx, dz = region.cz - nv.region.cz;
        match.push({ side, toneAt: (x, z, out) => nv.terrain.toneAt(x + dx, z + dz, out) });
      }
    }
    // (a step at a time, the game running between them)
    // (a turn in the idle time between frames, once the game is drawing them: core/Idle.js)
    const tick = () => idle(8);
    const v = new RegionView(region, renderer, ground, { audio, effects, blend, beyond, match });
    const W = region.world;
    // (each part a task of its own, the game drawing frames between them: built back to back, a map's rocks, roots,
    // ledges and overhangs held a frame up for a quarter of a second)
    await tick();
    v.rocks = new Rocks(W, v.group, ground);
    await tick();
    // (a rough track's roots across it: render/Roots.js)
    v.roots = W.worn?.lines.some((l) => l.rough || l.obs?.some((o) => o.k === 'log' || o.k === 'corduroy')) ? new Roots(W, v.group) : null;
    await tick();
    v.ledges = M.ledges ? new Ledges(W, v.group, ground) : null;
    await tick();
    v.alcoves = M.alcoves ? (slice === Infinity ? new Alcoves(W, v.group, ground) : await Alcoves.create(W, v.group, ground, tick)) : null;
    await tick();
    v.pillars = W.boulders.some((b) => b.pillar !== undefined) ? new Pillars(W, v.group, ground) : null;
    await tick();
    v.tea = region.map.tea ? new Tea(W, v.group) : null;
    await tick();
    // (the sea past its edges left to another map on the sea that draws its own: [x0, z0, x1, z1] in this one's frame)
    const holes = REGIONS.filter((R) => R.id !== region.id && R.map.sea).map((R) => {
      const h = gridOf(R.map).half;
      return [R.at[0] - h - region.cx, R.at[1] - h - region.cz, R.at[0] + h - region.cx, R.at[1] + h - region.cz];
    });
    v.water = slice === Infinity ? new Water(W, v.group, { holes }) : await Water.create(W, v.group, { holes }, tick);
    await tick();
    // (a frozen lake's mirror: render/Ice.js)
    v.ice = Ice.of(W, v.group, region.cx, region.cz);
    const now = slice === Infinity;
    const marks = v.marks = now ? new RoadMarkings(W, v.group) : await RoadMarkings.create(W, v.group, tick);
    await tick();
    const wear = v.wear = now ? new RoadWear(W, v.group) : await RoadWear.create(W, v.group, tick);
    // (these never change: their arrays let go once the graphics card has them)
    for (const m of [...v.water.tiles, v.water.sea, ...(marks.mesh?.children || []), ...(wear.mesh?.children || [])]) onCardOnly(m);
    await tick();
    // (the start map's at once, on the loading screen: a little at a time is for the maps that come in while you drive)
    setGround({ snowed: (W.map.snowLine ?? 1e6) < -100 });
    smallPhotos(renderer.quality === 'low');
    onStage('build');
    v.landmarks = slice === Infinity ? new Landmarks(W, v.group) : await Landmarks.create(W, v.group, tick);
    // (what burns there, and what rises: render/LavaView.js, Plumes.js)
    v.lava = M.lava ? new LavaView(W, v.group, v.landmarks.glows) : null;
    // (its waterfalls, and the mist that stands where they land)
    v.falls = M.cascades ? new Falls(M.cascades, W, v.group, renderer.quality) : null;
    const rises = [...(M.plumes || []), ...(v.falls?.list || []).map(({ c, C }) => [C.x + c.way[0] * C.out, C.z + c.way[1] * C.out, 'spray', c.wide / 5])];
    v.plumes = rises.length ? new Plumes(rises, W, v.group, M.windDir) : null;
    if (M.lines) v.lines = new LineMarks(W, v.group);
    if (W.highway) v.highway = now ? new HighwayView(W, v.group) : await HighwayView.create(W, v.group, tick);
    v.haulers = W.haulers ? new HaulerView(W.haulers, v.group, M.windDir) : null;
    await photosReady();                                              // (what they are made of: render/Photos.js)
    await tick();
    onStage('paint', 0);
    await v.terrain.ready((f) => onStage('paint', f), slice);
    // (its hills' shade worked out before it is seen, a slice at a time: render/LandShade.js)
    if (sun?.lengthSq() > 0) for (const S = shadeOf(W); ;) { S.update(sun, true); if (!S.job) break; await tick(); }
    // (its coarsest ground, made ahead a step at a time: the first frame that draws it doesn't wait on it)
    await v.terrain.prebuild(tick);
    onStage('trees');
    v.vegetation = await Vegetation.create(region.world, v.host, (f) => onStage('trees', f));
    onStage('plant');
    await tick();
    v.grass = new Grass(region.world, v.terrain, v.group, ground, v.vegetation.uniforms, { centre: [region.cx, region.cz] });
    v.stones = new Stones(region.world, v.terrain, v.group);
    await tick();
    v.vegetation.setOrigin(region.cx, region.cz);
    // (a felled tree is drawn with shaders of its own, the same for every kind: made now with the rest, not as the first one goes over)
    v.vegetation.fallenOf(v.vegetation.commonest);
    await loadYard(renderer.quality);
    v.breakView = new BreakView(v.group, region.world, v.vegetation, v.localEffects, audio);
    // its shaders compiled before it is shown, in the background where the browser can (no stall as it comes in);
    // its ground has no patches yet: one stands in for them
    const stand = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), v.terrain.material);
    v.group.add(stand);
    // (for the graphics level drawn, or the one being stepped to: render/Renderer.js warm)
    const level = () => renderer.warming || renderer.quality;
    const q = level();
    onStage('shaders');
    await renderer.warm(v.group, q, null, null, slice === Infinity ? (n, of) => onStage('shaders', n / of) : null).catch((e) => console.warn('shaders', e));
    // and its pictures on the graphics card, a few at a time (render/Textures.js warmTextures)
    if (slice !== Infinity) await warmTextures(renderer.renderer, v.group, tick);
    if (level() !== q) await renderer.warm(v.group).catch((e) => console.warn('shaders', e));   // (the level changed meanwhile)
    v.group.remove(stand);
    stand.geometry.dispose();
    renderer.scene.add(v.group);
    return v;
  }

  constructor(region, renderer, ground, { audio, effects, blend, beyond, match }) {
    this.region = region;
    const { cx, cz } = region, W = region.world;
    this.group = new THREE.Group();
    this.group.name = `map ${region.id}`; this.group.userData.still = true;       // (render/StillShade.js, Unseen.js)
    this.group.position.set(cx, 0, cz);
    this.group.updateMatrixWorld(true);
    // (what the forest needs of the renderer: the scene it goes in, the GL context, the sun)
    this.host = { scene: this.group, renderer: renderer.renderer, get sun() { return renderer.sun; } };
    this.local = new LocalCamera(cx, cz);
    this.terrain = new TerrainRenderer(W, this.group, { ground, centre: [cx, cz], clip: true, defer: true, blend, beyond, match });
    // (its rocks, tea, water, road markings and wear, and buildings: create, a step at a time)
    // the effects and sounds of what breaks here, in the world
    this.localEffects = effects && {
      spawn: (x, y, z, ...rest) => effects.spawn(x + cx, y, z + cz, ...rest),
    };
    this.audio = audio;
  }

  /** How far (m) a point (world) is from this map's square. */
  away(x, z) {
    const r = this.region;
    return Math.hypot(Math.max(0, Math.abs(x - r.cx) - r.half), Math.max(0, Math.abs(z - r.cz) - r.half));
  }
}

/**
 * The open world's views, as the game drives one map's: { terrain, vegetation, grass, tea, rocks, water, landmarks,
 * breakView } each answering the calls the game makes of that renderer. Maps join as they come in (add).
 */
/** The light a puff of steam or smoke hangs in: the haze's, the sun's and which side of the picture it is, how dark it is. */
const _air = { light: new THREE.Color(), sun: new THREE.Color(), sunSide: 0, dark: 0 }, _sv = new THREE.Vector3();
const _way = new THREE.Vector3();
function airOf(r, camera) {
  _air.dark = r.dark || 0; _air.light.copy(r.fog.color); const S = r.sun, k = Math.min(1, (S?.intensity || 0) / 4) * 0.42; if (S) _air.sun.copy(S.color).multiplyScalar(k * (1 - _air.dark));
  if (S) { _sv.copy(S.position).sub(S.target.position).normalize().transformDirection(camera.matrixWorldInverse); _air.sunSide = _sv.x * 0.8; } return _air;
}

export class WorldView {
  /** The world's views, with the far land's ground (the start map's textures) loaded. */
  static async create(world, renderer, opts = {}) {
    const S = REGIONS.find((R) => R.id === world.def.start).map;
    return new WorldView(world, renderer, await groundOf(S.ground, opts.quality || 'high'), opts);
  }

  constructor(world, renderer, ground, { quality = 'high', audio = null, effects = null } = {}) {
    this.world = world; this.renderer = renderer; this.quality = quality; this.audio = audio; this.effects = effects;
    this.views = [];
    this.settings = { quality, shadows: true, detail: null };
    this.shades = new Shades(renderer, this.views);
    // the far land all round the maps (each map's square left to it once it is in)
    this.far = new TerrainRenderer(farGround(world), renderer.scene, { far: true, ground, holes: REGIONS.map(() => [0, 0, 0, 0]) }); this.far.group.userData.still = true;
    renderer.keepStill?.(true); renderer.setLand?.(skyGround(world));
    const V = this.views, each = (fn) => { for (const v of V) fn(v); };
    const self = this;
    this.terrain = {
      get budget() { return self.far.budget; },
      set budget(b) { self.far.budget = b; each((v) => { v.terrain.budget = b; }); },
      get split() { return self.far.split; },
      set split(s) { self.far.split = s; each((v) => { v.terrain.split = s; }); },
      get shadows() { return self.far.shadows; },
      set shadows(on) { each((v) => { v.terrain.shadows = on; }); },
      setQuality: (q) => { self.settings.quality = q; self.far.setQuality(q); each((v) => v.terrain.setQuality(q)); },
      update: (camPos, dir) => {
        // (the maps nearest first: the time each frame gives to building ground, render/Terrain.js beginTerrainFrame,
        // goes to the ground nearest us)
        const order = [...V].sort((a, b) => a.away(camPos.x, camPos.z) - b.away(camPos.x, camPos.z));
        for (const v of order) v.terrain.update(_p.set(camPos.x - v.region.cx, camPos.y, camPos.z - v.region.cz), dir);
        self.far.update(camPos, dir);
        // (each map's small things drawn only from near enough to see them: DRAWN)
        for (const v of V) {
          const d = v.away(camPos.x, camPos.z);
          v.breakView.group.visible = d < DRAWN.breaks;
          for (const m of [v.marks?.mesh, v.wear?.mesh]) if (m) { m.visible = d < DRAWN.roadMarks; if (m.visible) m.userData.near?.(camPos.x - v.region.cx, camPos.y, camPos.z - v.region.cz, 1500); }
        }
      },
      markDirty: (perMap) => { for (const [id, keys] of perMap) self.viewOf(id)?.terrain.markDirty(keys); },
      // (the colour of the land, for the maps: whichever map holds the point, else the far land's)
      // (and the far land's own colours: for a map not in yet, ui/MapPaint.js sketchMap)
      tones: () => { const f = self.far; return { grass: f.farGrass, forest: f.farForest, rock: f.farRock, snow: f.farSnow, snowLine: f.snowLine }; },
      colorAt: (x, z, spacing, h, slope, out) => { const v = self.viewAt(x, z); return v ? v.terrain.colorAt(x - v.region.cx, z - v.region.cz, spacing, h, slope, out) : self.far.colorAt(x, z, spacing, h, slope, out); },
    };
    const cam = (v, camera) => v.local.of(camera);
    const near = (v, camera, d) => v.away(camera.position.x, camera.position.z) < d;
    this.vegetation = {
      update: (camera, dt) => each((v) => { if (near(v, camera, NEAR.veg)) v.vegetation.update(cam(v, camera), dt); else v.vegetation.rest(); }),
      setDetailRange: (m) => { self.settings.detail = m; each((v) => v.vegetation.setDetailRange(m)); },
      setShadows: (on) => { self.settings.shadows = on; each((v) => v.vegetation.setShadows(on)); },
      cardsOnly: (on) => each((v) => v.vegetation.cardsOnly(on)),
      mirrored: () => each((v) => v.vegetation.mirrored()),
    };
    this.grass = {
      update: (camera, dt, push = []) => each((v) => {
        if (!near(v, camera, NEAR.grass)) { v.grass.mesh.visible = false; v.stones.mesh.visible = false; return; }
        v.grass.mesh.visible = true;
        // (and the loose stones about the tracks: render/Stones.js)
        v.stones.mesh.visible = v.stones.range > 0;
        const c = cam(v, camera);
        v.stones.update(c);
        v.stones.tread(push.filter((w) => w.R).map((w) => ({ ...w, x: w.cx - v.region.cx, z: w.cz - v.region.cz })));
        const at = (w) => ({ ...w, x: w.x - v.region.cx, z: w.z - v.region.cz });
        v.grass.update(c, dt, Object.assign(push.map(at), { body: push.body ? at(push.body) : null }));
      }),
      markDirty: (perMap) => { for (const [id, keys] of perMap) self.viewOf(id)?.grass.markDirty(keys); },
      setQuality: (q) => each((v) => { v.grass.setQuality(q); v.falls?.setQuality(q); v.stones.setQuality(q); v.roots?.setQuality(q); }),
      get meshes() { return V.map((v) => v.grass.mesh); },
      get mesh() { return null; },
    };
    this.tea = {
      update: (camera) => each((v) => { if (v.tea && near(v, camera, NEAR.tea)) v.tea.update(cam(v, camera)); }),
      markDirty: (perMap) => { for (const [id, keys] of perMap) self.viewOf(id)?.tea?.markDirty(keys); },
      setQuality: (q) => each((v) => v.tea?.setQuality(q)),
      setShadows: (on) => each((v) => v.tea?.setShadows(on)),
      prime: (camera) => each((v) => { if (v.tea && near(v, camera, NEAR.tea)) v.tea.prime(cam(v, camera)); }),
      get mesh() { return null; },
    };
    this.rocks = {
      update: (camera) => {
        // (one map's boulders sorted a frame: those due wait their turn; a map's ledges let go once it is out of reach)
        let sorted = false;
        each((v) => {
          if (!near(v, camera, NEAR.rocks)) { v.ledges?.release(); v.roots?.rest(); return; }
          const c = cam(v, camera);
          if (!sorted) sorted = v.rocks.update(c);
          v.ledges?.update(c);
          v.roots?.update(c);
        });
      },
      setShadows: (on) => each((v) => { v.rocks.setShadows(on); v.roots?.setShadows(on); v.ledges?.setShadows(on); v.alcoves?.setShadows(on); v.pillars?.setShadows(on); }),
    };
    /** The colour of a kind of ground as it is drawn at (x, z), or null (render/Effects.js: what the tyres throw is of it). */
    this.earthAt = (s, x, z, out) => { for (const v of V) { const r = v.region; if (Math.abs(x - r.cx) <= r.half && Math.abs(z - r.cz) <= r.half) return v.terrain.earthAt(s, x - r.cx, z - r.cz, out); } return null; };
    this.ice = {
      /** The nearest lake's mirror drawn (on: 'ultra'), or none; what the ice gives back where there is nothing to look in is nothing (low graphics). */
      reflect: (gl, scene, camera, on, hide, around, shown = true) => { let done = false; each((v) => { if (!v.ice) return; v.ice.mesh.visible = shown; if (!shown || !on || done) v.ice.reflect(gl, scene, camera, false); else done = v.ice.reflect(gl, scene, camera, true, hide, around); }); return done; },
    };
    this.water = { update: (camera, dt, horizon) => each((v) => v.water.update(cam(v, camera), dt, horizon)) };
    this.landmarks = {
      update: (camera, dt) => each((v) => { const c = cam(v, camera); v.landmarks.update(c, dt); v.highway?.update(c.position); v.lava?.update(dt, renderer.dark || 0); v.plumes?.update(dt, airOf(renderer, camera)); if (v.falls) { const near = v.falls.list.some(({ C }) => Math.hypot(C.x - c.position.x, C.z - c.position.z) < 700); v.falls.setVisible(near); if (near) { v.falls.tall = renderer.post?.size.y; v.falls.update(dt, airOf(renderer, camera), camera, _way.copy(renderer.sun.position).sub(renderer.sun.target.position).normalize()); } } v.haulers?.update(v.region.world.clock ?? 0, c, renderer.dark || 0, airOf(renderer, camera)?.light); if (v.breakView.group.visible) v.breakView.yard.update(c.position); }),
      glowsNear: (x, z, r, out) => { for (const v of V) if (v.landmarks && v.away(x, z) < r) v.landmarks.glowsNear(x, z, r, out, v.region.cx, v.region.cz); return out; },
      setFound: (id, on) => {
        const R = REGIONS[Math.floor(id / BEACON_STRIDE)];
        self.found.set(id, on);
        if (R) self.viewOf(R.id)?.landmarks.setFound(id % BEACON_STRIDE, on);
      },
    };
    this.found = new Map();
    this.breakView = {
      // what broke on each map: drawn there, and the local ones, in the world, for the room
      take: (camPos) => {
        const out = [];
        for (const v of V) {
          const r = v.region;
          for (const e of v.breakView.take(_p.set(camPos.x - r.cx, camPos.y, camPos.z - r.cz))) out.push({ ...e, key: `${r.id}:${e.key}`, x: e.x + r.cx, z: e.z + r.cz });
        }
        return out;
      },
      update: (dt, trucks = []) => each((v) => {
        const r = v.region, here = trucks.filter((t) => v.away(t.pos.x, t.pos.z) < NEAR.breaks);
        v.breakView.update(dt, here.map((t) => ({ pos: { x: t.pos.x - r.cx, y: t.pos.y, z: t.pos.z - r.cz }, vel: t.vel }))); if (v.breakView.moving) this.renderer.still?.stale();
      }),
    };
  }

  viewOf(id) { return this.views.find((v) => v.region.id === id); }
  viewAt(x, z) { const r = this.world.regionAt(x, z); return r ? this.viewOf(r.id) : null; }

  /** A map come in: its renderers, set as the others are. */
  async add(region, opts = {}) {
    // (past its edge, the ground as the world has it: a neighbour's where one is in, else the far land's)
    const beyond = (x, z) => this.world.terrain(x + region.cx, z + region.cz);
    const v = await RegionView.create(region, this.renderer, { quality: this.quality, audio: this.audio, effects: this.effects, beyond, views: this.views, sun: this.shades.d, ...opts });
    const s = this.settings;
    v.terrain.setQuality(s.quality); v.grass.setQuality(s.quality); v.stones.setQuality(s.quality); v.falls?.setQuality(s.quality); v.roots?.setQuality(s.quality); v.tea?.setQuality(s.quality);
    v.terrain.split = this.far.split; v.terrain.shadows = this.far.shadows ?? true;
    if (s.detail != null) v.vegetation.setDetailRange(s.detail);
    v.vegetation.setShadows(s.shadows); v.rocks.setShadows(s.shadows); v.roots?.setShadows(s.shadows); v.tea?.setShadows(s.shadows);
    for (const [id, on] of this.found) if (Math.floor(id / BEACON_STRIDE) === region.index) v.landmarks.setFound(id % BEACON_STRIDE, on);
    // (the maps it meets: their edges made again on its ground)
    for (const o of this.views) if (Math.abs(o.region.cx - region.cx) <= o.region.half + region.half + 1 && Math.abs(o.region.cz - region.cz) <= o.region.half + region.half + 1) o.terrain.remakeEdge();
    this.views.push(v);
    this.far.setHole(region.index, [region.cx - region.half, region.cz - region.half, region.cx + region.half, region.cz + region.half]);
    return v;
  }
}
const _p = new THREE.Vector3();

/** The far land as the terrain renderer takes a world: no grid of its own, the open world's far land everywhere. */
function farGround(world) {
  const S = REGIONS.find((R) => R.id === world.def.start).map;
  const empty = { count: 0, x: [], y: [], z: [], h: [], r: [], type: [] };
  return {
    map: { ...S, id: 'far' }, half: 0, res: 1, N: 2, origin: 0,
    H: new Float32Array(4), S: new Uint8Array(4).fill(SURFACE.GRASS), trees: empty,
    deformGrid: new DeformGrid(),
    terrain: (x, z) => world.farHeight(x, z), farHeight: (x, z) => world.farHeight(x, z), woods: (x, z) => world.farWoods(x, z), farLand: (x, z, out, h) => world.farLand?.(x, z, out, h),
    water: () => -Infinity, surfaceId: () => SURFACE.GRASS,
  };
}
