// Developer preview of the open world's tracks: one of its maps, drawn as the game draws it, with a truck standing on
// any of its tracks and the camera behind it, for pictures while building (a map's data from window.mapData(id) if the
// page is given one, or with &ready=1 the file tools/maps.mjs built; else built here).
//   trail.html?map=canyon&truck=wrangler&quality=high     then window.stand({ trail, at, view, hour, bare: no truck in it })
import { plateOf } from '../game/plateOf.js';
import { loadDriverAssets } from '../render/DriverAssets.js';
import * as THREE from 'three';
import { OpenWorld } from '../world/OpenWorld.js';
import { generateRegionWith, seamsFor, needs } from '../world/BigWorldGen.js';
import { landform } from '../world/WorldGen.js';
import { unpackMap } from '../world/MapFile.js';
import { regionById, worldOf, useWorld, WORLD_DEFS } from '../world/maps/world.js';
import { Renderer } from '../render/Renderer.js';
import { WorldView } from '../render/WorldView.js';
import { TruckModel } from '../render/TruckModel.js';
import { loadTruckAsset } from '../render/TruckAssets.js';
import { truckSpec } from '../physics/trucks.js';
import { Vehicle, PHYS_DT } from '../physics/Vehicle.js';
import { Effects, ON_GLASS } from '../render/Effects.js';
import { TrackMap } from '../render/TrackMap.js';
import { MudMap } from '../render/MudMap.js';
import { Lens } from '../render/Lens.js';
import { CameraRig } from '../core/CameraRig.js';
import { MUD_TINT } from '../render/TruckModel.js';
import { WEATHER_UNIFORMS } from '../render/Weather.js';

const q = new URLSearchParams(location.search), id = q.get('map') || 'canyon', quality = q.get('quality') || 'high';
useWorld(worldOf(id));
const done = new Map();
async function build(rid) {
  if (done.has(rid)) return;
  const given = await window.mapData?.(rid) || (q.has('ready') && await unpackMap(await (await fetch(`/assets/world/${rid}.world`)).arrayBuffer()));
  if (given) { const R = regionById(rid); await R.map.load?.(); done.set(rid, { ...given, map: R.map, farHeight: landform(R.map).farHeight }); return; }
  for (const n of needs(rid)) await build(n);
  done.set(rid, await generateRegionWith(rid, seamsFor(rid, done)));
}
await build(id);
const world = new OpenWorld(WORLD_DEFS[worldOf(id)]);
const region = world.add(id, done.get(id));
const soaked = world.map.soaked;
if (soaked) { world.setWet(soaked.wet, soaked.pond); WEATHER_UNIFORMS.uWet.value = soaked.wet; WEATHER_UNIFORMS.uPond.value = soaked.pond; }
await region.map.load?.();
const r = new Renderer(document.getElementById('app'));
r.setQuality(quality);
const view = await WorldView.create(world, r, { quality });
view.vegetation.setDetailRange(quality === 'ultra' ? 440 : quality === 'high' ? 340 : 240);
await view.add(region, { slice: Infinity });
view.terrain.setQuality(quality);
view.terrain.budget = 4000;
view.terrain.split = quality === 'ultra' ? 2.5 : 2.1;

const truck = q.get('truck') || 'thar';
await loadTruckAsset(truck);
await loadDriverAssets(q.get('driver'));
const spec = truckSpec(truck), car = new Vehicle(spec), model = new TruckModel(spec, q.get('paint') || '#b5532c', { driver: q.get('driver'), plate: plateOf(`Driver ${truck}`, worldOf(id)) });
r.scene.add(model.root);
const at = new THREE.Vector3(), fwd = new THREE.Vector3(), cam = r.camera;

/** The tracks of the map: their names. */
window.tracks = () => world.data.trails.filter((t) => t.region === id).map((t) => t.name);
/**
 * The truck set down on a track (at: 0 to 1 along it) or at { x, z, yaw }, and a picture of it from behind (view: 'chase'),
 * ahead ('front'), the side ('side'), low by a wheel ('low'), or above ('top').
 */
window.stand = ({ trail, at: k = 0.5, s: along, kind, nth = 0, short = 6, x, z, yaw = 0, view: from = 'chase', hour = 15, back = 7.4, up = 2.6, frames = 2, fov, turn, bare = false }) => {
  model.root.visible = !bare;
  const G = region.world.worn, L = trail && G?.lines.find((l) => l.name === trail), q = {};
  if (kind) {
    // (short of the nth obstacle of a kind)
    const o = (L.obs || []).filter((b) => b.k === kind)[nth] || L.obs[0];
    along = o.a - short + (kind === 'ledges' ? 2 : 0);
  }
  if (along != null && G.pointAt(L, along, q)) { x = q.x + region.cx; z = q.z + region.cz; const e = {}; G.pointAt(L, along + 3, e); yaw = Math.atan2(e.x - q.x, e.z - q.z); }
  else if (trail) {
    const P = world.data.trails.find((t) => t.region === id && t.name === trail).points, n = P.length, i = Math.min(n - 2, Math.floor(k * (n - 1)));
    const p = (j) => { const a = P[Math.max(0, Math.min(n - 1, j))]; return [a.x ?? a[0], a.z ?? a[1]]; };
    const [ax, az] = p(i), [bx, bz] = p(i + 2);
    x = ax; z = az; yaw = Math.atan2(bx - ax, bz - az);
  }
  r.setTime(hour);
  car.place(world, x, z, yaw);
  for (let s = 0; s < 480; s++) car.step({ throttle: 0, brake: 0, steer: 0, handbrake: 1 }, world);
  model.root.position.set(car.pos.x, car.pos.y, car.pos.z);
  model.root.quaternion.set(car.quat.x, car.quat.y, car.quat.z, car.quat.w);
  model.updateWheels(car.wheels.map((_, w) => car.wheelState(w)));
  if (frames < 1) return null;
  return window.look({ yaw: yaw + (turn || 0), view: from, back, up, frames, fov });
};
/** The camera set by the truck where it is, and the picture drawn. */
window.look = ({ yaw = 0, view: from = 'chase', back = 7.4, up = 2.6, frames = 2, settle = 6, fov = 62 }) => {
  at.copy(model.root.position);
  fwd.set(Math.sin(yaw), 0, Math.cos(yaw));
  const side = new THREE.Vector3(fwd.z, 0, -fwd.x), look = at.clone();
  if (from === 'chase') { cam.position.copy(at).addScaledVector(fwd, -back); look.addScaledVector(fwd, 6); }
  else if (from === 'front') cam.position.copy(at).addScaledVector(fwd, back).addScaledVector(side, 2.5);
  else if (from === 'side') cam.position.copy(at).addScaledVector(side, back);
  else if (from === 'low') { cam.position.copy(at).addScaledVector(fwd, -4.5).addScaledVector(side, 2.2); look.addScaledVector(fwd, 5); up = 0.7; }
  else { cam.position.copy(at).addScaledVector(fwd, -10); up = 26; }
  cam.fov = fov; cam.near = 0.2; cam.updateProjectionMatrix();
  if (['wheel', 'bumper', 'mirror', 'cab', 'hood'].includes(from)) {
    // (the game's own: core/CameraRig.js)
    const rig = new CameraRig(cam, world); rig.mode = from; rig.update(0.016, { root: model.root, spec: car.spec, speed: 0 }, null);
  } else {
  cam.position.y = Math.max(world.terrain(cam.position.x, cam.position.z) + (from === 'low' ? 0.6 : 0.9), at.y + up);
  cam.lookAt(look);
  }
  return window.seen({ focus: at, frames, settle });
};
/** Everything about the camera where it is brought in, and the picture drawn. */
window.seen = ({ focus = at, frames = 2, settle = 6 } = {}) => {
  cam.updateMatrixWorld(true); (window.mud ||= new MudMap()).update(r.renderer, world.regions, car.pos.x, car.pos.z);
  const dir = cam.getWorldDirection(new THREE.Vector3());
  // (the ground's patches brought in first, then the frames drawn: the last one with the light settled)
  for (let f = 0; f < settle; f++) view.terrain.update(cam.position, dir);
  r.updateSun(focus);
  view.vegetation.update(cam, 0.016); view.water?.update?.(cam, 0.016); view.rocks?.update?.(cam); view.tea?.update?.(cam);
  // (the undergrowth is made a few chunks a frame: all of it here)
  for (let f = 0; f < 40; f++) view.grass.update(cam, 0.016, car.wheels.filter((w) => w.contact).map((w) => ({ x: w.hub.x, z: w.hub.z, r: 0.01, cx: w.cx, cz: w.cz, hx: w.headX, hz: w.headZ, R: car.spec.tyre.radius, half: car.tyre.footW * 0.5 })));
  r.updateSun(focus);
  // (the map's own air: its haze, its cloud, core/Game.js)
  if (world.airAt) r.setAir(world.airAt(cam.position.x, cam.position.z));
  for (let f = 0; f < frames; f++) r.render();
  return { grass: view.grass.meshes.map((m) => m.geometry.instanceCount).join(), under: Object.entries(view.viewOf(id)?.grass?.under?.meshes || {}).map(([k, m]) => `${k} ${m.count}`).join(', '), x: +at.x.toFixed(1), z: +at.z.toFixed(1), y: +at.y.toFixed(1), tris: r.renderer.info.render.triangles, up: +model.root.quaternion.y.toFixed(2) };
};
/**
 * The truck driven from { x, z, yaw } (or a track's place, as stand) for `secs`, ruts pressed and mud thrown as in the
 * game, and a picture as it goes: v0 (m/s to start at), throttle, steer, low (low range and lockers), dirt (on the paint).
 */
let fx = null, tracks = null;
window.drive = (o) => {
  const { secs = 3, throttle = 1, steer = 0, v0 = 0, low = false, dirt = 0.5, frames = 2 } = o;
  if (!fx) {
    fx = new Effects(r.scene); fx.setPalette(region.map.dust); { const d = region.map.windDir || [0.6, 0.35], l = Math.hypot(d[0], d[1]) || 1; fx.wind = { x: d[0] / l * 2.4, z: d[1] / l * 2.4 }; } fx.dustiness = region.map.dustiness ?? 1; if (region.map.mudTint) MUD_TINT.setRGB(...region.map.mudTint);
    r.lens = new Lens(); r.lensOn = true; r.dayOn = new THREE.Color(0.8, 0.8, 0.8);
    tracks = new TrackMap(512); tracks.warm(r.renderer); fx.onLand = (x, z, s) => tracks.splat(x, z, s);
  }
  window.stand({ ...o, ...(o.local ? { x: o.x + region.cx, z: o.z + region.cz } : {}), frames: 0 });
  const v = car, dt = 1 / 60;
  if (low) { const d = v.dt; d.low = d.t.low > 1; d.lockRear = d.diffs.rear === 'locker'; d.lockFront = d.diffs.front === 'locker'; }
  v.dt.fourWD = v.dt.drive === '4wd' || v.dt.fourWD;
  v.vel.set(v.fwd.x * v0, 0, v.fwd.z * v0);
  for (const w of v.wheels) w.omega = v0 / v.spec.tyre.radius;
  let deep = 0;
  for (let f = 0; f < secs * 60; f++) {
    for (let s = 0; s < Math.round(dt / PHYS_DT); s++) v.step({ throttle, brake: 0, steer, handbrake: 0 }, world);
    for (const w of v.wheels) { deep = Math.max(deep, w.sink); fx.wheel(`me-${w.index}`, w, dt, v.speed, w.hub.x, w.hub.y, w.hub.z, w.headX, w.headZ, v.spec.tyre.radius); }
    fx.mud?.('me', dt, v, world);
    world.settle(dt, [v.pos]);
    model.updateWheels(v.wheels.map((_, w) => v.wheelState(w)), dt);
    tracks.follow(v.pos.x, v.pos.z);
    for (const w of v.wheels) tracks.wheel(`me-${w.index}`, w.cx, w.cz, w.headX, w.headZ, v.tyre.footW, w.contact ? w.surf : null, w.slipSpeed, w.sink, 0);
    const hb = v.spec.hull[0];
    fx.hull('me', dt, v.pos.x, v.pos.y, v.pos.z, v.vel.x, v.vel.z, v.fwd.x, v.fwd.z, hb.h[0], hb.c[2] + hb.h[2] - (v.spec.cgZ || 0), v.waterDepth, world.water(v.pos.x, v.pos.z), 0, 0);
    // (the camera behind it, as the game's follows)
    cam.position.set(v.pos.x - v.fwd.x * 7, v.pos.y + 2.4, v.pos.z - v.fwd.z * 7); cam.lookAt(v.pos.x, v.pos.y + 0.8, v.pos.z); cam.updateMatrixWorld(true);
    fx.onGlass ||= (x, y, s, c, what) => { if (what === ON_GLASS.WATER) r.lens.wet(x, y, Math.min(0.026, s)); else if (what === ON_GLASS.DRY) r.lens.dust(s, c); else r.lens.hit(x, y, s, c); };
    fx.update(dt, world, cam);
    { let k = 0, c = null; for (const w of v.wheels) if (w.contact && w.surf.name === 'mud') { c = fx.colors[w.surf.id]; k += Math.max(0, Math.abs(w.spin) - 2) * 0.03 + (w.sink || 0) * Math.max(0, Math.abs(v.speed) - 2) * 0.12; } r.lens.update(dt, Math.min(1, k), c ? [c[0] * 0.85, c[1] * 0.83, c[2] * 0.8] : undefined, 0, c ? 0 : Math.min(1, Math.max(0, Math.abs(v.speed) - 2.5) * Math.min(1, 2 * Math.max(v.waterDepth, v.wheels.reduce((s, w) => s + (w.water || 0), 0) / 4 * 0.75)) * 0.13)); }
    if (f % 12 === 0) tracks.draw(r.renderer);
  }
  tracks.draw(r.renderer);
  model.root.position.set(v.pos.x, v.pos.y, v.pos.z);
  model.root.quaternion.set(v.quat.x, v.quat.y, v.quat.z, v.quat.w);
  model.updateWheels(v.wheels.map((_, w) => v.wheelState(w)), dt);
  model.flexTyres?.(v.wheels, dt);
  model.setDirt(dirt, 1);
  window.look({ ...o, yaw: Math.atan2(v.fwd.x, v.fwd.z), frames: 0 });
const d = world.skin.takeDirty();
  if (d) { view.terrain.markDirty(d); view.grass.markDirty(d); }
  const Rn = r;
  fx.setLight(Rn.sky.sunDir, Rn.sun.color, Rn.sun.intensity, Rn.hemi.color, Rn.hemi.groundColor, Rn.hemi.intensity / (Rn.envOn ? 0.45 : 1));
  window.look({ ...o, yaw: Math.atan2(v.fwd.x, v.fwd.z), frames, settle: 60 });
  return { deepest: +deep.toFixed(2), sink: v.wheels.map((w) => +w.sink.toFixed(2)).join('/'), kmh: +(v.speed * 3.6).toFixed(1), live: fx.live, x: +v.pos.x.toFixed(1), z: +v.pos.z.toFixed(1), tris: r.renderer.info.render.triangles };
};
// the animals, where the map has them: window.wildShot({ kind, herd, m, secs, side, up, look, truck: false, act: wait until one of them is at one of these, aside: turned from them by (rad) }): that herd as it is after
// `secs` of its life, from `m` metres off, `up` m over the ground
if (region.map.wild) {
  const { WildLife } = await import('../render/WildLife.js'); const L = window.wildlife = new WildLife(region, r, { talk: false });
  window.wildShot = async ({ kind, herd = 0, m = 14, secs = 20, up = 1.6, look = 1.0, hour = 9, fov = 45, turn = null, act = null, talk = false, truck = false, lead = false, aside = 0 }) => {
    for (let i = 0; i < 600 && !(L.ready && L.awake); i++) await new Promise((q) => setTimeout(q, 100));
    const W = L.wild, H = W.herds.filter((h) => h.kind === kind)[herd], T = world.regions.find((q) => q.id === region.id).world.trees, live = async (s) => { const t0 = W.t; while (W.t - t0 < s) { W.update(0.1, { trucks: [], eyes: [[H.x, H.z]], hour, sky: 'clear' }); for (const a of W.all) if (Math.hypot(a.x - H.x, a.z - H.z) < 80) L.dress(a, 0.1); await new Promise((q) => setTimeout(q, 12)); } };
    if (act) for (let i = 0; i < 40 && !H.all.some((a) => act.includes(a.act) && !a.goal); i++) await live(3); else await live(secs);
    const C = lead ? H.all.find((a) => a.role === lead) || H.all[0] : act ? H.all.find((a) => act.includes(a.act)) || H : H; let best = null;
    for (let i = 0; i < 48; i++) { const q = turn ?? i / 48 * 6.2832, x = C.x + Math.cos(q) * m, z = C.z + Math.sin(q) * m; let bad = 0; for (let d = 1; d <= m; d += 0.8) { const px = C.x + Math.cos(q) * d, pz = C.z + Math.sin(q) * d; W.near(W.trunks, px, pz, 2.2, (k) => { const l = Math.hypot(T.x[k] - px, T.z[k] - pz); if (l < 1.8) bad += 1.9 - l; }); bad += 3 * Math.max(0, W.ground(px, pz) - (W.ground(C.x, C.z) * (1 - d / m) + W.ground(x, z) * d / m) - 0.5); } if (W.deep(x, z) > 0.6) bad += 3; if (!best || bad < best[0]) best = [bad, x, z]; }
    const [, x, z] = best; window.stand({ x: truck ? C.x + region.cx + 6 : region.cx + 1000, z: truck ? C.z + region.cz + 6 : region.cz + 1000, hour, frames: 0 }); L.talk = talk;
    r.camera.position.set(x + region.cx, W.ground(x, z) + up, z + region.cz); r.camera.fov = fov; r.camera.updateProjectionMatrix(); r.camera.lookAt(C.x + region.cx, W.ground(C.x, C.z) + look, C.z + region.cz); r.camera.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), aside); r.camera.updateMatrixWorld(true);
    L.draw(0.016); window.seen({ focus: new THREE.Vector3(C.x + region.cx, W.ground(C.x, C.z), C.z + region.cz), frames: 0, settle: 8 }); L.draw(0.016); if (talk) L.think.call(L, [], 0); for (let i = 0; i < 2; i++) r.render(); return H.all.map((a) => `${a.role} ${a.act}${a.v > 0.1 ? '>' : ''}`).join(', ') + ' | ' + H.all.map((a) => a.words.join(' ')).slice(0, 3).join(' / ');
  };
}
window.view = r; window.world = world; window.views = view; window.car = car; window.model = model;
window.__ready = true;
