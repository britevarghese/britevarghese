// Walk into any plain building: when the player steps through its door, the ground floor is generated inside the
// footprint (rooms split by partition walls with doorways, furniture by room type, windows with grills, tube lights
// and ceiling fans), solid for walking and the camera, and thrown away again on the way out. Same building, same
// rooms: the layout is seeded from the building. Kerala homes (sit-out living room, bedrooms with steel almirahs,
// a kitchen with a gas stove and cylinder, a tiled bathroom), shops (shelves round the walls, a counter facing the
// door, a store room behind), offices and sheds.
// The lighting is baked into the vertices (tube light falloff, ambient occlusion, daylight from the windows) and
// mixed in the shader by the time of day, so going in adds no lights and recompiles nothing.
import { placeRooms, fit as placeFit, chairRow } from './PlaceRooms.js';
import { shopFit, SHOP_PAINT } from './ShopRooms.js';
import { ware, liteWare, matteMaterial, shineMaterial, paneMaterial } from './Wares.js';
import { StreetShops, roomOf, shellOf } from './StreetShops.js';
import './WaresShop.js';
import { GOODS } from './Goods.js';
import { shopOf } from '../kerala/ShopSigns.js';
import { cashTexture } from './Cash.js';
import * as THREE from 'three';
import { cut, openTo, wiper } from './Doorway.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { roomTexture, seedRoom, dress, kindOf, softBox, turned, drape, leaves } from './RoomTex.js';

const WALL = 0.1, DOOR_W = 0.95, DOOR_H = 2.1;
export const INDOOR = 3;   // render layer: inside, the camera sees only the room and the player (a garden tree or a
                           // neighbour's wall standing into the footprint stays outside)
const _c = new THREE.Color(), _m4 = new THREE.Matrix4(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector4();
const hex = (h) => _c.set(h).clone();

// a floor of 60 cm vitrified tiles (or red oxide), grout lines in the texture, tinted per building
function floorTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const x = cv.getContext('2d');
  x.fillStyle = '#e8e4dc'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { const v = 200 + Math.random() * 40 | 0; x.fillStyle = `rgba(${v},${v - 4},${v - 10},0.25)`; x.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 5, 1 + Math.random() * 3); }
  x.fillStyle = 'rgba(80,70,60,0.55)'; x.fillRect(0, 0, 256, 3); x.fillRect(0, 0, 3, 256);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// colour * (ambient * daylight + tube light * lamps on): attribute `light` = (ambient, lamp)

// (stuff: what each thing is made of drawn on it, from the stack of pictures: RoomTex.js. look: the WebGPU renderer's share)
// what shows through a window: the sky, and the trees and a wall of next door, out of focus
function outsideTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, '#dfeaf4'); q.addColorStop(0.5, '#f4f4ea'); q.addColorStop(1, '#c4cfae'); g.fillStyle = q; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 46; i++) { const x = Math.random() * 128, y = 62 + Math.random() * 66, r = 7 + Math.random() * 16, b = g.createRadialGradient(x, y, 0, x, y, r), k = Math.random(), col = k < 0.7 ? `${70 + k * 60 | 0},${110 + k * 60 | 0},${50 + k * 40 | 0}` : '214,196,160'; b.addColorStop(0, `rgba(${col},0.6)`); b.addColorStop(1, `rgba(${col},0)`); g.fillStyle = b; g.fillRect(x - r, y - r, r * 2, r * 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// the evening news, on every television
function newsTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 144; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 256, 144); q.addColorStop(0, '#12306a'); q.addColorStop(1, '#3a7ac0'); g.fillStyle = q; g.fillRect(0, 0, 256, 144);
  g.fillStyle = 'rgba(255,255,255,0.12)'; for (let i = 0; i < 6; i++) g.fillRect(20 + i * 42, 0, 14, 144);
  g.fillStyle = '#7a1c30'; g.beginPath(); g.ellipse(176, 128, 44, 46, 0, 0, 7); g.fill(); g.fillStyle = '#120c0a'; g.beginPath(); g.ellipse(176, 58, 23, 27, 0, 0, 7); g.fill(); g.fillStyle = '#9a6844'; g.fillRect(168, 74, 16, 18); g.beginPath(); g.ellipse(176, 62, 16, 21, 0, 0, 7); g.fill();
  g.fillStyle = '#d8a838'; g.fillRect(18, 26, 96, 52); g.fillStyle = '#3a6a4a'; g.fillRect(22, 30, 88, 44); g.fillStyle = '#c8b890'; g.fillRect(22, 58, 88, 16);
  g.fillStyle = '#c01c24'; g.fillRect(0, 112, 256, 20); g.fillStyle = '#fff'; g.font = '700 14px "Nirmala UI","Noto Sans Malayalam",sans-serif'; g.fillText('മലബാർ വാർത്ത · LIVE', 8, 127);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const _gm = new THREE.Matrix4(), _gp = new THREE.Vector3(), _gq = new THREE.Quaternion(), _gs = new THREE.Vector3(), _gy = new THREE.Vector3(0, 1, 0);
function litMaterial(opts, { stuff = null, look = null } = {}) {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, ...opts });
  m.userData.u = { uDay: { value: 1 }, uLamp: { value: 1 } };
  if (look) return look.roomLook(m, stuff);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, m.userData.u);
    if (stuff) sh.uniforms.uRoom = { value: stuff };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 light; varying vec2 vLight;' + (stuff ? ' attribute float kind; varying vec3 vRoom;' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLight = light;' + (stuff ? ' vRoom = vec3(uv, kind);' : ''));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uDay; uniform float uLamp; varying vec2 vLight;' + (stuff ? ' uniform sampler2DArray uRoom; varying vec3 vRoom;' : ''))
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + (stuff ? '{ vec4 rt = texture(uRoom, vec3(vRoom.xy, floor(vRoom.z + 0.5))); diffuseColor.rgb = mix(rt.rgb, rt.rgb * diffuseColor.rgb, rt.a); }\n' : '') + 'diffuseColor.rgb *= vLight.x * uDay + vLight.y * uLamp;');
  };
  m.customProgramCacheKey = () => (stuff ? 'interiorStuff' : 'interiorLit');
  return m;
}

// who works there, and what they wear: police in khaki, nurses in white, a doctor's coat, teachers as they please
const KHAKI = { top: 0xa08a5a, bottom: 0x8c7a52, role: 'police' }, STAFF = { police: { sex: 'm', age: 41, outfit: KHAKI, job: 'constable' }, inspector: { sex: 'm', age: 49, outfit: KHAKI, job: 'police inspector' }, hospital: { sex: 'f', age: 34, outfit: { top: 0xf3f6f6, bottom: 0xe6ecee }, job: 'nurse' }, ward: { sex: 'f', age: 29, outfit: { top: 0xf3f6f6, bottom: 0xe6ecee }, job: 'nurse' }, doctor: { sex: 'm', age: 52, outfit: { top: 0xf6f8f8, bottom: 0x2a2f3a }, job: 'doctor' }, class: { age: 44, job: 'school teacher' } };

const _leaf = new THREE.Vector3();
// a rack half as wide: its boards and back cut to size, its ends moved in, what stands past them left out
const slim = (o) => ({ ...o, w: 0.86, parts: o.parts.filter((q) => (q.ware ? Math.abs(q.at[0]) < 0.33 : Math.abs(q[0]) > 0.7 || Math.abs(q[0]) + Math.min(q[3], 0.2) / 2 < 0.38 || q[3] > 1.2)).map((q) => { if (q.ware || (q[3] < 1.2 && Math.abs(q[0]) <= 0.7)) return q; const p = [...q]; if (q[3] >= 1.2) p[3] = q[3] - 0.76; else p[0] = Math.sign(q[0]) * (Math.abs(q[0]) - 0.38); return p; }) });
// a counter for a shop two metres wide
const small1 = () => ({ w: 1.2, d: 0.55, h: 1.1, solidH: 1.0, parts: [[0, 0, 0.27, 1.18, 0.92, 0.52, '#7a5a3a'], [0, 0.92, 0.27, 1.24, 0.035, 0.58, '#3a3a40'], [0, 0.12, 0.538, 1.02, 0.7, 0.012, '#5a3e28', 0, null, 'wood'], [0.36, 0.955, 0.25, 0.24, 0.08, 0.26, '#16181e'], [0.36, 1.035, 0.18, 0.2, 0.06, 0.07, '#16181e'], [-0.2, 0.955, 0.28, 0.2, 0.014, 0.15, '#ffffff', 0, null, 'paper']] });
// how much of the day reaches a thing z in the room of a shop that's open to the street at D
const inAt = (D, z) => (D === null ? 1 : 0.44 + 0.62 * Math.exp(-Math.max(0, D - z) / 2.1));
export class Interiors {
  constructor(game) {
    this.game = game;
    this.active = null;          // { c, group, colliders, floor, ceil, door: {x, z, out: [x, z]} }
    this.colliders = [];
    const look = game.rm?.look || null;
    this.mat = litMaterial({}, { stuff: roomTexture(), look });
    this.floorMat = litMaterial({ map: floorTexture() }, { look });
    this.notes = litMaterial({ map: cashTexture() }, { look });   // bundles of currency notes (a bank's strongroom), tinted per bundle
    this.glass = new THREE.MeshBasicMaterial({ color: 0xdde8f0, map: outsideTexture(), fog: false });
    this.tv = new THREE.MeshBasicMaterial({ color: 0xffffff, map: newsTexture(), fog: false });
    this.glow = new THREE.MeshBasicMaterial({ color: 0xf4fbff, fog: false });
    this.screen = new THREE.MeshBasicMaterial({ color: 0x1a2a40, fog: false });
    this.far = { mat: litMaterial({}, { stuff: roomTexture(), look }), floorMat: litMaterial({ map: this.floorMat.map }, { look }), glow: this.glow.clone() };   // (the shops seen from the street have their own light: one may stand in a house's room meanwhile)
    this.fans = [];
    this.fade = 0; this.fadeEl = null; this.pending = null; this.street = new StreetShops(game, this);   // (the shops along the street, seen into from it)
  }

  // ------------------------------------------------------------------ door finding
  // the building wall the player is standing at and facing: { c, side, t } (side: 'x+' 'x-' 'z+' 'z-', t: along it)
  doorAt(x, z, yaw) {
    const col = this.game.world.collision;
    if (!col || this.active) return null;
    // (a door somebody is sent to: anywhere before it will do, whichever way one faces. The mark on the ground is 1.4 m from
    // the bank's wall: stood on it, or by the door with a shoulder to it, there was nothing on the screen)
    for (const [c, cu] of this.custom || []) {
      const k = cu.side[1] === '+' ? 1 : -1, p = cu.side[0] === 'x' ? [k * c.hx, cu.t] : [cu.t, k * c.hz], w = this._toWorld(c, p[0], p[1]);
      if (Math.hypot(w[0] - x, w[1] - z) < 2.7) return { c, side: cu.side, t: cu.t };
    }
    const tmp = this._tmp || (this._tmp = []);
    col.query(x - 1.5, z - 1.5, x + 1.5, z + 1.5, tmp);
    let best = null, bd = 1.05;
    for (const c of tmp) {
      if (!c.bld) continue;
      const lx = (x - c.cx) * c.cos - (z - c.cz) * c.sin, lz = (x - c.cx) * c.sin + (z - c.cz) * c.cos;
      const ox = Math.abs(lx) - c.hx, oz = Math.abs(lz) - c.hz;
      if (ox > 0 && oz > 0) continue;               // round a corner
      const d = Math.max(ox, oz);
      if (d < -0.1 || d > bd) continue;
      const side = ox > oz ? (lx > 0 ? 'x+' : 'x-') : (lz > 0 ? 'z+' : 'z-');
      const along = side[0] === 'x' ? c.hz : c.hx;
      if (along < 1.4) continue;
      const D = !this.custom?.get(c) && c.bld.door, at = D ? D.t : side[0] === 'x' ? lz : lx;
      if (D && (side !== D.side || Math.abs((side[0] === 'x' ? lz : lx) - D.t) > 1.2)) continue;   // (in by its door, where it has one to be seen)
      const t = Math.max(-along + 0.85, Math.min(along - 0.85, at));
      // facing the wall: the walk direction in the building's frame against the outward normal
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      const flx = fx * c.cos - fz * c.sin, flz = fx * c.sin + fz * c.cos;
      const nrm = side === 'x+' ? flx : side === 'x-' ? -flx : side === 'z+' ? flz : -flz;
      if (nrm > -0.35) continue;
      bd = d; best = { c, side, t };
    }
    return best;
  }

  // ------------------------------------------------------------------ in by walking
  /** The nearest way in from here: a shop that's open, a house's or an office's own door. { c, side, t, x, z, d, key, open: { w, h, leaf, color } } */
  _wayIn(x, z, R = 7) {
    const W = this.game.world, col = W.collision, tmp = this._wtmp ||= []; if (!col) return null; col.query(x - R, z - R, x + R, z + R, tmp); let best = this.street.door(x, z, R), bd = best ? best.d : R; const seen = new Set();
    for (const c of tmp) {
      const B = c.bld; if (!B || seen.has(c) || this.custom?.get(c) || c.off) continue; seen.add(c); const see = (e, n, k, make) => {
        const wx = -(B.E0 + e), wz = B.N0 + n, d = Math.hypot(wx - x, wz - z); if (d >= bd) return; const dx = wx - c.cx, dz = wz - c.cz, lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos, ox = Math.abs(lx) - c.hx, oz = Math.abs(lz) - c.hz, side = ox > oz ? (lx > 0 ? 'x+' : 'x-') : lz > 0 ? 'z+' : 'z-', o = make(); if (!o) return;
        const half = side[0] === 'x' ? c.hz : c.hx, t = side[0] === 'x' ? lz : lx; if (half < o.w / 2 + 0.25) return; bd = d; best = { c, side, t: Math.max(o.w / 2 + 0.2 - half, Math.min(half - o.w / 2 - 0.2, t)), wall: side[0] === 'x' ? Math.abs(lx) : Math.abs(lz), x: wx, z: wz, d, key: k, open: o }; };
      if (B.shops?.length) { if (this.game.rm?.look) for (const [e, n, i, wide, shut] of B.shops) { if (!shut) see(e, n, `${Math.round(wide * 100)}:${i}:${Math.round(e * 10)}:${Math.round(n * 10)}`, () => ({ w: Math.max(1.3, Math.min(2.9, wide - 0.7)), h: 2.16, leaf: false })); } }
      else if (B.door && B.doorE !== undefined) see(B.doorE, B.doorN, `h${Math.round(c.cx)}:${Math.round(c.cz)}`, () => ({ w: B.house ? 1.36 : 1.5, h: 2.2, leaf: true, color: B.doorC && `#${_c.setRGB(...B.doorC).getHexString()}` }));
    }
    // (hospitals, schools, police stations: kerala/Places.js)
    for (const T of W.tiles?.values() || []) for (const E of T.entrances || []) { const d = Math.hypot(E.x - x, E.z - z); if (d < bd && this.game.hours?.opened(E) !== false) { bd = d; best = { c: E.room, E, side: 'z+', t: 0, wall: E.room.hz, x: E.x, z: E.z, d, key: E.key, open: { w: E.w, h: E.h, leaf: true, color: E.door, glass: E.glass } }; } }
    return best;
  }
  // the room behind it, its front wall where the street's wall stands (the building's box can reach a little past it)
  _roomFor(D) {
    if (D.shop) return roomOf(D.shop); const IN = 0.05; if (D.E) return [this._inset(D.c, IN), { c: D.c, side: D.side, t: 0, open: D.open }];
    const door = { c: D.c, side: D.side, t: D.t, open: D.open }; let [c, d] = D.c.bld.shop ? this._shop(D.c, door) : [D.c, door]; const x = D.side[0] === 'x', sg = D.side[1] === '+' ? 1 : -1, over = (x ? D.c.hx : D.c.hz) - D.wall;
    if (Math.abs(over) > 0.015 && Math.abs(over) < 1.2) { const p = this._toWorld(c, x ? -sg * over / 2 : 0, x ? 0 : -sg * over / 2); c = { ...c, of: c.of || c, cx: p[0], cz: p[1], [x ? 'hx' : 'hz']: (x ? c.hx : c.hz) - over / 2 }; }
    return [this._inset(c, IN), { ...d, open: D.open }];
  }
  // (its walls a little inside the street's: in the same place, the two flickered through each other)
  _inset(c, m) { return { ...c, of: c.of || c, hx: c.hx - m, hz: c.hz - m }; }
  // the walls of the whole building as they are to whoever's before it: a gap where the way in is (its box is one solid block)
  _shell(c, D) {
    if (D.E) return D.E.shell; if (D.shop) return shellOf(D.shop);
    const out = [], T = 0.16, slab = (x0, x1, z0, z1) => { if (x1 - x0 < 0.02 || z1 - z0 < 0.02) return; const p = this._toWorld(c, (x0 + x1) / 2, (z0 + z1) / 2); out.push({ cx: p[0], cz: p[1], hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, cos: c.cos, sin: c.sin, angle: c.angle, h: c.h, kind: 'interior' }); }, X = D.side[0] === 'x' ? D.wall : c.hx, Z = D.side[0] === 'z' ? D.wall : c.hz;
    for (const sd of ['x+', 'x-', 'z+', 'z-']) { const x = sd[0] === 'x', sg = sd[1] === '+' ? 1 : -1, at = sg * (sd === D.side ? D.wall : x ? c.hx : c.hz), lo = Math.min(at, at - sg * T), hi = Math.max(at, at - sg * T), half = x ? c.hz : c.hx; for (const [a, b] of sd === D.side ? [[-half, D.t - D.open.w / 2], [D.t + D.open.w / 2, half]] : [[-half, half]]) { if (x) slab(lo, hi, a, b); else slab(a, b, lo, hi); } } void X; void Z; return out;
  }
  /** Coming up to a door: the room's made ready behind it, a few milliseconds at a time, and the wall opened on to it. */
  _come(dt, s) {
    const near = this.ready || this.making; this._look = (this._look || 0) - dt;
    if (this._look <= 0) { this._look = 0.15; const D = this._wayIn(s.x, s.z, near ? 8 : 6.5); if (D && !this._no?.has(D.key) && (!near || (D.key !== near.D.key && D.d < near.D.d2 - 1.2))) { this._shut(); this.making = { D, it: this._steps(...this._roomFor(D)) }; } if (this.ready || this.making) { const N = (this.ready || this.making).D; N.d2 = Math.hypot(N.x - s.x, N.z - s.z); if (N.d2 > 11) this._shut(); } }
    if (this.making) { const t0 = performance.now(); let q; try { do q = this.making.it.next(); while (!q.done && performance.now() - t0 < 4); } catch (e) { console.error(`the room at ${this.making.D.key}: ${e.message}`); (this._no ||= new Set()).add(this.making.D.key); this.making = null; return; } if (q.done) { const D = this.making.D; this.making = null; this._stand(q.value, D); } }
    const A = this.ready; if (!A) return; A.k = Math.min(1, A.k + dt / 0.35); openTo(A.k); this._leaves(A, dt, s);
    if (this.beyond(s.x, s.z, A) < -0.12) this._in(A);
  }
  // doors swing for whoever's before them, and to again behind them
  _leaves(A, dt, s) { if (!A.leaves?.length) return; const D = A.D, d = Math.hypot(D.x - s.x, D.z - s.z), want = d < 2.1 || (this.active === A && d < 2.6) ? 1 : 0; if (want !== A.want) { if (A.want !== undefined) this.game.audio?.playEvent('doorOpen', { intensity: 0.7, position: { x: D.x, y: A.floor + 1, z: D.z } }); A.want = want; } A.swing = (A.swing || 0) + (want - (A.swing || 0)) * Math.min(1, dt * 5.5); for (const l of A.leaves) { l.m.rotation.y = l.base + l.s * A.swing * 1.5; l.m.visible = !this._inSight(l, s); } }
  // (a leaf standing between the camera and you, or right before the camera: not drawn. In at the school's door, one saw nothing but wood)
  _inSight(l, s) {
    const c = this.game.camera?.position, F = this.game.onFoot; if (!c || !F?.active || l.cx === undefined) return false;
    let best = 9; const dx = s.x - c.x, dz = s.z - c.z, L = dx * dx + dz * dz || 1; if (L > 36) return false;
    for (let k = 0; k <= 4; k++) { _leaf.set(l.cx * k * 0.5, 1.1, 0).applyMatrix4(l.m.matrixWorld); const t = Math.max(0, Math.min(1, ((_leaf.x - c.x) * dx + (_leaf.z - c.z) * dz) / L)), wide = 0.12 + 0.26 * t; best = Math.min(best, Math.hypot(c.x + dx * t - _leaf.x, c.z + dz * t - _leaf.z) - wide); if (Math.hypot(_leaf.x - c.x, _leaf.z - c.z) < 0.6) best = 0; }
    return best < (l.m.visible ? 0.02 : 0.1);
  }
  _stand(g, D) {
    const c = D.c, B = c.bld; Object.assign(g, { D, k: 0, of: c, skip: D.E ? D.E.skip : D.shop ? D.shop.of.sol : [c], shell: this._shell(c, D) }); this.ready = g; if (D.E) { D.E.open = true; if (D.E.front) D.E.front.door.visible = false; } if (D.E) g.title = D.E.place.name || undefined; this.game.scene.add(g.group); g.group.traverse((o) => { o.layers.enable(0); o.layers.enable(INDOOR); }); this.game.onFoot.body.group.traverse((o) => o.layers.enable(INDOOR)); this.game.scene.traverse((o) => { if (o.isLight) o.layers.enable(INDOOR); });
    this._folk(g, c, B); const x = D.side[0] === 'x', w = D.open.w, a = c.angle + (x ? Math.PI / 2 : 0), i = this._toWorld(c, x ? Math.sign(D.side === 'x+' ? 1 : -1) * D.wall : D.t, x ? D.t : (D.side === 'z+' ? 1 : -1) * D.wall);
    // (the opening's own frame: x along the wall. The whole floor of the room in it, for the ground that comes up through a floor)
    const cos = Math.cos(a), sin = Math.sin(a), q = [g.c.cx - i[0], g.c.cz - i[1]], mid = [q[0] * cos - q[1] * sin, q[0] * sin + q[1] * cos]; cut({ x: i[0], y: g.floor, z: i[1], cos, sin, w, h: D.open.h, foot: [mid[0], mid[1], x ? g.c.hz : g.c.hx, x ? g.c.hx : g.c.hz] });
  }
  // each kind of ware in the room in one draw (or two: what shines and what doesn't). { ware, v, what (GOODS), x, y, z (the world), o: which way it's reached from, at: where in which mesh }
  *_goods(wares, group, c, floor, rooms, D = null) {
    const kinds = new Map(), out = []; for (const w of wares) { const k = `${w.ware}|${w.v}`; if (!kinds.has(k)) kinds.set(k, []); kinds.get(k).push(w); }
    let t0 = performance.now(); for (const L of kinds.values()) {
      const w = ware(L[0].ware, L[0].v), M = []; if (performance.now() - t0 > 2) { yield; t0 = performance.now(); }
      for (const [g, m] of [[w.matte, matteMaterial()], [w.shine, shineMaterial()]]) if (g) { const o = new THREE.InstancedMesh(g, m, L.length); o.userData.shared = true; o.frustumCulled = false; group.add(o); M.push(o); }
      L.forEach((q, i) => { _gm.compose(_gp.set(q.x, q.y, q.z), _gq.setFromAxisAngle(_gy, q.rot), _gs.setScalar(q.s)); for (const o of M) { o.setMatrixAt(i, _gm); o.setColorAt(i, _c.setScalar(inAt(D, q.z))); } const what = !q.fix && GOODS[q.ware]; if (what) { const [x, z] = this._toWorld(c, q.x, q.z), a = q.o + c.angle; out.push({ ware: q.ware, v: q.v, what, x, y: floor + q.y, z, o: [Math.sin(a), Math.cos(a)], M, i, m: _gm.clone(), n: out.length, room: rooms.find((r) => q.x > r.x0 - 0.1 && q.x < r.x1 + 0.1 && q.z > r.z0 - 0.1 && q.z < r.z1 + 0.1)?.type }); } });
    }
    return out;
  }
  // the goods of a shop across the street: all of them in two draws, what shines and what doesn't. gone: the numbers of those that have been taken (as _goods counts them)
  *_few(wares, group, gone, D = null) {
    const kinds = new Map(); for (const w of wares) { const k = `${w.ware}|${w.v}`; if (!kinds.has(k)) kinds.set(k, []); kinds.get(k).push(w); }
    const M = [[], []], N = [0, 0]; let n = 0, t0 = performance.now(); for (const L of kinds.values()) { const w = liteWare(L[0].ware, L[0].v); if (performance.now() - t0 > 2) { yield; t0 = performance.now(); } for (const q of L) { if (!q.fix && GOODS[q.ware] && gone?.includes(n++)) continue; [w.matte, w.shine].forEach((g, i) => { if (g) { M[i].push([g, q]); N[i] += g.attributes.position.count; } }); } }
    for (let i = 0; i < 2; i++) {
      if (!N[i]) continue; const P = new Float32Array(N[i] * 3), O = new Int8Array(N[i] * 3), C = new Uint8Array(N[i] * 3); let at = 0; for (const [g, q] of M[i]) {
        const p = g.attributes.position.array, o = g.attributes.normal.array, c = g.attributes.color.array, k = p.length, lit = Math.sqrt(inAt(D, q.z)) * 200, cs = Math.cos(q.rot) * q.s, sn = Math.sin(q.rot) * q.s, c1 = Math.cos(q.rot) * 127, s1 = Math.sin(q.rot) * 127;
        for (let j = 0; j < k; j += 3) { P[at + j] = q.x + p[j] * cs + p[j + 2] * sn; P[at + j + 1] = q.y + p[j + 1] * q.s; P[at + j + 2] = q.z - p[j] * sn + p[j + 2] * cs; O[at + j] = o[j] * c1 + o[j + 2] * s1; O[at + j + 1] = o[j + 1] * 127; O[at + j + 2] = -o[j] * s1 + o[j + 2] * c1; for (let e = 0; e < 3; e++) C[at + j + e] = Math.min(255, Math.sqrt(Math.max(0, c[j + e])) * lit); }
        at += k; if (performance.now() - t0 > 2) { yield; t0 = performance.now(); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(O, 3, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 3, true)); group.add(new THREE.Mesh(g, i ? shineMaterial(true) : matteMaterial(true)));
    } return [];
  }
  // one of them held up a little, as it's looked at (1), as it was (0), gone (-1)
  raise(g, k) { _gm.copy(g.m); if (k < 0) _gm.scale(_gs.setScalar(1e-5)); else if (k) { _gm.scale(_gs.setScalar(1 + 0.1 * k)); _gm.elements[13] += 0.012 * k; } for (const o of g.M) { o.setMatrixAt(g.i, _gm); o.instanceMatrix.needsUpdate = true; } }
  // what lay on something that has been taken comes down onto what's under that (a bolt of cloth off the bottom of the pile, and the ones over it stayed where they were, in the air)
  settle(L) {
    if (!L?.length) return; const box = (g) => (g.box ||= (() => { const b = new THREE.Box3(); for (const o of g.M) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); b.union(o.geometry.boundingBox.clone().applyMatrix4(g.m)); } return b; })());
    if (!L.rests) { L.rests = true; const over = (a, b) => { const w = Math.min(a.max.x, b.max.x) - Math.max(a.min.x, b.min.x), d = Math.min(a.max.z, b.max.z) - Math.max(a.min.z, b.min.z); return w > 0 && d > 0 && w * d > 0.15 * Math.min((a.max.x - a.min.x) * (a.max.z - a.min.z), (b.max.x - b.min.x) * (b.max.z - b.min.z)); }; for (const g of L) { const a = box(g); g.on = L.filter((h) => h !== g && Math.abs(box(h).max.y - a.min.y) < 0.03 && over(a, box(h))); } }
    for (let n = 0, again = true; again && n < 30; n++) { again = false; for (const g of L) { if (g.gone || !g.on.length || g.on.some((h) => !h.gone)) continue; const d = box(g).min.y - Math.min(...g.on.map((h) => box(h).min.y)); g.on = [...new Set(g.on.flatMap((h) => h.on))].filter((h) => h !== g); if (d > 0.004) { g.m.elements[13] -= d; g.y -= d; g.box.translate(new THREE.Vector3(0, -d, 0)); this.raise(g, 0); } again = true; } }
  }
  _in(A) { this.active = A; this.colliders = A.colliders; if (this.game.peds) this.game.peds.indoorColliders = A.colliders; const t = A.title; if (t && this._said !== t) { this._said = t; this.game.ui?.toast?.(t, '', 1.6); } }
  _out() { this.active = null; this.colliders = []; if (this.game.peds) this.game.peds.indoorColliders = null; if (this.game.env) this.game.env.indoorLamp = 0; this.game.rm.post?.ao?.indoor?.(false); }
  _shut() { this.making = null; const A = this.ready; if (!A) return; if (A.D?.shop && A.goods?.some((o) => o.gone)) this.street.stale(A.D.shop); if (this.active === A) this._out(); this.ready = null; openTo(0); this._put(A); this._view = null; }
  _put(A) { if (A.D?.E) { A.D.E.open = false; if (A.D.E.front) A.D.E.front.door.visible = true; } this._show([]); for (const p of A.folk || []) this.game.peds?.remove(p); this.game.scene.remove(A.group); A.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); else if (o.isMesh) o.geometry.dispose(); }); A.dispose?.(); }

  /** Each picture, once the camera's where it will be: what's drawn. Outside, the street, with the room through its door. Inside, the room, and the street through the door if that's in sight. */
  view(cam, dt = 1 / 60) {
    this.street.update(dt, cam);
    const A = this.active || this.ready; if (!A || !A.D) { if (this._wipe?.visible) this._wipe.visible = false; return; }
    const c = A.c, dx = cam.position.x - c.cx, dz = cam.position.z - c.cz, lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos, inside = Math.abs(lx) < c.hx - 0.02 && Math.abs(lz) < c.hz - 0.02 && cam.position.y < A.ceil + 0.3; let how = 'street';
    if (inside) { how = 'room'; cam.updateMatrixWorld(); _m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse.copy(cam.matrixWorld).invert()); const D = A.D, w = D.open.w / 2, ux = D.side[0] === 'x' ? c.sin : c.cos, uz = D.side[0] === 'x' ? c.cos : -c.sin; let x0 = 9, x1 = -9, y0 = 9, y1 = -9, behind = 0; for (const a of [-w, w]) for (const y of [0, D.open.h]) { _v3.set(D.x + ux * a, A.floor + y, D.z + uz * a); const q = _v4.set(_v3.x, _v3.y, _v3.z, 1).applyMatrix4(_m4); if (q.w <= 0.05) { behind++; continue; } x0 = Math.min(x0, q.x / q.w); x1 = Math.max(x1, q.x / q.w); y0 = Math.min(y0, q.y / q.w); y1 = Math.max(y1, q.y / q.w); } if (behind < 4 && (behind || (x0 < 1 && x1 > -1 && y0 < 1 && y1 > -1))) how = 'both'; }
    if (!this._wipe) { this._wipe = wiper(); this._wipe.layers.enable(INDOOR); this.game.scene.add(this._wipe); } this._base ??= cam.layers.mask;
    if (how !== this._view) { cam.layers.mask = how === 'room' ? 1 << INDOOR : this._base | (1 << INDOOR); this._wipe.visible = how === 'both'; this._view = how; }
    if (how === 'both') { const U = this._wipe.material.uniforms; U.uEye.value.copy(cam.position); _m4.extractRotation(cam.matrixWorld).multiply(cam.projectionMatrixInverse); U.uInv.value.copy(_m4); }
    const late = how === 'both' ? 1000 : 0, L = [A.group, this.game.onFoot.body.group, ...(A.folk || []).map((p) => p.human?.group)]; if (late !== this._late || L.length !== this._lateN || this._lateT-- <= 0) { this._late = late; this._lateN = L.length; this._lateT = 20; for (const g of L) g?.traverse((o) => { if (o.isMesh) o.renderOrder = late; }); }
  }

  // ------------------------------------------------------------------ enter / leave
  // (builder: a layout of its own for this building, e.g. the story's bank: Bank.js)
  enter(door, builder = null) {
    if (this.active) return; this._shut();
    const cu = !builder && this.custom?.get(door.c);
    if (cu) { builder = cu.builder; door = { ...door, side: cu.side, t: cu.t }; }
    const c = door.c, B = c.bld;
    const g = builder ? builder(this, c, door) : this._build(...(B.shop ? this._shop(c, door) : [c, door]));
    this.game.scene.add(g.group);
    g.group.traverse((o) => o.layers.set(INDOOR));
    this.game.onFoot.body.group.traverse((o) => o.layers.enable(INDOOR));
    this.game.scene.traverse((o) => { if (o.isLight) o.layers.enable(INDOOR); });   // same lights: nothing recompiles
    this._mask = this.game.camera.layers.mask;
    this.game.camera.layers.set(INDOOR);
    c.off = true;                                  // its outer box no longer pushes the player out
    const P = this.game.peds; this._folk(g, c, B);
    if (P) P.indoorColliders = g.colliders;
    this.active = g;
    this.colliders = g.colliders;
    const p = this._toWorld(g.c, ...g.spawn);
    const f = this.game.onFoot, s = f.state;
    s.x = p[0]; s.z = p[1]; s.y = B.floor; s.vx = s.vz = 0; f.vy = 0;
    s.yaw = g.spawnYaw + c.angle; f.camYaw = s.yaw; f.camPitch = 0.12;
    f.camPos.set(s.x - Math.sin(s.yaw) * 1.5, s.y + 1.7, s.z - Math.cos(s.yaw) * 1.5);
    this.game.ui?.toast?.(g.title || { house: 'Home', shop: 'Shop', office: 'Office', shed: 'Shed' }[g.type] || 'Inside', '', 1.2);
  }

  _folk(g, c, B) {
    const P = this.game.peds;
    // whoever is in here: the keeper of the shop, the people of the house, customers at the tables
    g.folk = [];
    // (a house's own people, those who are at home at this hour, each at what they'd be doing: life/Life.js)
    const own = g.type === 'house' && this.game.life?.on ? this.game.life.inside(c) : null; if (own && g.spots) g.people = this._athome(own, g.spots);
    const S = g.D?.shop, fk = S && (S.folk ||= this.street.folk?.of(S, g, this.game.env?.hour ?? 12)), same = fk?.length ? fk.map((q, i) => ({ x: q.at[0], z: q.at[1], yaw: q.at[2], keeper: i === 0 && !!g.keeper, as: { who: q.who }, quiet: i > 0 })) : null;   // (the same as one saw from the street)
    if (P?.spawnIndoor) for (const q of [...(same || []), ...(g.keeper && !same ? [{ x: g.keeper[0], z: g.keeper[1], yaw: g.keeper[2], keeper: true, as: STAFF[B.place?.kind] }] : []), ...(g.people || [])]) {
      const k = this._toWorld(g.c, q.x, q.z), p = P.spawnIndoor(k[0], B.floor, k[1], q.yaw + c.angle, q.lives || null, q.as || null); if (!p) continue;
      if (q.keeper) { if (p.stand) p.stand.trade = g.trade?.type; g.person = p; }
      if (q.pot && /^(cook|tiffin)/.test(q.lives?.do || 'cook')) { const w = this._toWorld(g.c, q.pot.x, q.pot.z); p.stand.pot = { x: w[0], y: B.floor + q.pot.y, z: w[1] }; }
      if (q.sit) p.stand.sit = q.sit; if (q.quiet) p.greeted = true;
      g.folk.push(p);
    }
    g.person ||= g.folk[0];
  }

  // who's in and where: whoever's cooking in the kitchen, the rest on the sofa and the chairs, or standing about. In bed: not to be seen
  _athome(own, S) {
    const out = [], cook = /^(cook|tiffin)/, sits = [...S.sits], stands = [...S.stands]; own.sort((a, b) => cook.test(b.do) - cook.test(a.do));
    for (const q of own) { if (q.do === 'sleep' || q.do === 'nap' || out.length > 4) continue; const kt = stands.findIndex((o) => o.kitchen), k = cook.test(q.do) && (S.cooks.length || kt >= 0) ? S.cooks.shift() || stands.splice(kt, 1)[0] : (!cook.test(q.do) && !(q.who.child > 0 && q.who.child < 9) && sits.shift()) || stands.shift(); if (k) out.push({ ...k, lives: q, quiet: out.length > 0 }); } return out;
  }

  leave() {
    const A = this.active;
    if (!A) return; if (A.D) { const f = this.game.onFoot.state, p = this._toWorld(A.of, ...(A.D.side === 'x+' ? [A.of.hx + 0.85, A.D.t] : A.D.side === 'x-' ? [-A.of.hx - 0.85, A.D.t] : A.D.side === 'z+' ? [A.D.t, A.of.hz + 0.85] : [A.D.t, -A.of.hz - 0.85])); f.x = p[0]; f.z = p[1]; this._out(); return; }
    const c = A.c, f = this.game.onFoot, s = f.state;
    const p = this._toWorld(c, ...A.outside);
    s.x = p[0]; s.z = p[1]; s.vx = s.vz = 0;
    const W = this.game.world; s.y = W.footY ? W.footY(s.x, s.z, A.floor + 0.5) : W.layout.groundHeight(s.x, s.z, A.floor + 0.5);
    s.yaw = A.outYaw + c.angle; f.camYaw = s.yaw;
    f.camPos.set(s.x - Math.sin(s.yaw) * 3, s.y + 2, s.z - Math.cos(s.yaw) * 3);
    this.dispose();
  }

  dispose() {
    const A = this.active;
    if (!A) return; if (A.D) { this._shut(); return; }
    (A.c.of || A.c).off = false;
    this._show([]);
    for (const p of A.folk || (A.person ? [A.person] : [])) this.game.peds?.remove(p);
    if (this.game.peds) this.game.peds.indoorColliders = null;
    this.game.camera.layers.mask = this._mask ?? 1;
    this.game.scene.remove(A.group);
    A.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); else if (o.isMesh) o.geometry.dispose(); });
    A.dispose?.();
    this.active = null; this.colliders = []; this.fans = [];
    if (this.game.env) this.game.env.indoorLamp = 0;
    this.game.rm.post?.ao?.indoor?.(false);
    this.game.env?.update?.(0, this.game.camera.position, true);   // the sky light back to outdoors
  }

  _show(L) {
    const S = (this._shown ||= new Set());
    for (const h of S) if (!L.includes(h)) { h.group.traverse((o) => o.layers.disable(INDOOR)); S.delete(h); }
    for (const h of L) if (!S.has(h)) { h.group.traverse((o) => o.layers.enable(INDOOR)); S.add(h); }
  }

  // how far (x, z) is out past the walls of the building one is in (less than nothing: inside them)
  beyond(x, z, A = this.active) { const c = A?.c; if (!c) return -Infinity; const dx = x - c.cx, dz = z - c.cz; return Math.max(Math.abs(dx * c.cos - dz * c.sin) - c.hx, Math.abs(dx * c.sin + dz * c.cos) - c.hz); }

  // the player near the way out (the inside of the door they came in by)
  nearExit(x, z) {
    const A = this.active;
    if (!A || A.barred) return false;
    const p = this._toWorld(A.c, ...A.exit);
    return Math.hypot(x - p[0], z - p[1]) < 1.15;
  }

  // (without the opening: up against the door, and one's in)
  // the story's own building (the bank): in by walking at its door as anywhere else. (Only F had let one in there: walking, one stood before a shut wall)
  _storyIn(s) {
    if (!((this.game.input?.controls.throttle || 0) > 0.3)) return false;
    for (const [c, cu] of this.custom) {
      if (!cu.walk?.() || !cu.side) continue; const x = cu.side[0] === 'x', sg = cu.side[1] === '+' ? 1 : -1, dx = s.x - c.cx, dz = s.z - c.cz, lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos, off = sg * (x ? lx : lz) - (x ? c.hx : c.hz), along = (x ? lz : lx) - cu.t, fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), to = -sg * (x ? fx * c.cos - fz * c.sin : fx * c.sin + fz * c.cos);
      if (off > 0.75 || off < -0.6 || Math.abs(along) > 1.3 || to < 0.6) continue; this.blink(() => { if (!this.active) this.enter({ c, side: cu.side, t: cu.t }); }); return true;
    } return false;
  }
  _stepIn(s) { this._look = (this._look || 0) - 1; if (this._look > 0) return; this._look = 6; const D = this._wayIn(s.x, s.z, 1.5); if (!D || this._not === D.key) { if (!D) this._not = null; return; } const c = D.c, x = D.side[0] === 'x', dx = s.x - c.cx, dz = s.z - c.cz, along = x ? dx * c.sin + dz * c.cos : dx * c.cos - dz * c.sin, off = Math.abs(x ? dx * c.cos - dz * c.sin : dx * c.sin + dz * c.cos) - D.wall; if (off < 0.55 && Math.abs(along - D.t) < D.open.w / 2) { this._not = D.key; this.blink(() => { this.enter({ c, side: D.side, t: D.t }); if (this.active) this.active.open = true; }); } }

  _lit(A, env) {
    const night = env?.night ?? 0, day = 1 - night, lamps = A.type === 'shop' || A.type === 'office' || A.c.bld.place ? 0.3 + 0.7 * night : Math.min(1, 0.25 + night * 1.2);
    { const k = Math.min(1.15, 0.3 + 0.62 * day + 0.5 * lamps); matteMaterial().color.setScalar(k); shineMaterial().color.setScalar(k * 0.78); } for (const m of [this.mat, this.floorMat, this.notes]) { m.userData.u.uDay.value = A.c.bld.own ? 0.16 + 0.74 * day : 0.22 + 0.78 * day; m.userData.u.uLamp.value = lamps; } this.glass.color.setRGB(0.07 + 0.68 * day, 0.09 + 0.72 * day, 0.16 + 0.72 * day); this.glow.color.setScalar(lamps > 0.5 ? 1 : 0.45); return lamps;
  }

  // a black blink while the door is used; `fn` runs at the dark moment
  blink(fn) {
    if (this.pending) return;
    if (!this.fadeEl) {
      const d = document.createElement('div');
      d.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;z-index:40;transition:none';
      document.body.appendChild(d); this.fadeEl = d;
    }
    this.pending = { fn, t: 0 };
  }

  update(dt, env) {
    if (this.pending) {
      const P = this.pending; P.t += dt;
      if (P.t >= 0.22 && P.fn) { const fn = P.fn; P.fn = null; fn(); }
      // (dark a moment longer, while the people in there get their faces: they came out of thin air after you'd gone in)
      if (!P.fn && P.t < 0.5 && (P.wait = (P.wait || 0) + dt) < 0.9 && this.active?.folk?.some((p) => !p.human)) P.t = 0.24;
      const o = P.t < 0.22 ? P.t / 0.22 : Math.max(0, 1 - (P.t - 0.3) / 0.3);
      this.fadeEl.style.opacity = o.toFixed(3);
      if (P.t > 0.6) { this.pending = null; this.fadeEl.style.opacity = '0'; }
    }
    // (on foot by a door: the room behind it. WebGL only: with WebGPU one goes in by walking up to it, and it's dark for a moment)
    { const F = this.game.onFoot, s = F.state, walk = F.active && !this.pending && !F.seq && !F.inter?.busy; if (!this.active && walk && this.game.world.kerala) { if (this.custom?.size && this._storyIn(s)) { /* (in) */ } else if (!this.game.rm?.look) this._come(dt, s); else this._stepIn(s); } else if (!F.active && (this.ready || this.making)) this._shut(); if (this.active?.D) { const A = this.active; this._leaves(A, dt, s); if (F.active && this.beyond(s.x, s.z, A) > 0.12) { this._out(); A.D.d2 = 1; } } }
    const A = this.active;
    if (!A) { if (this.ready) this._lit(this.ready, env); return; }   // (its lamps and daylight, seen in at the door)
    // out past its walls, whichever way: outside, then. (Only the rooms are drawn while one's inside, and only F at the door
    // counted as leaving: out through the bank's open door at a run - "Get out of the bank" - and there was nothing in the
    // world but the crew, the bank's front room, and black)
    if (!A.D && this.game.onFoot.active && !this.pending && this.beyond(this.game.onFoot.state.x, this.game.onFoot.state.z) > 0.7) { this.leave(); return; }
    // left some other way (respawn, a loaded save, back in a car): gone
    if (Math.hypot(this.game.onFoot.state.x - A.c.cx, this.game.onFoot.state.z - A.c.cz) > 60 || !this.game.onFoot.active) { this.dispose(); return; }
    const lamps = this._lit(A, env);
    // the player is lit by the room: the sky light turns into tube light (same light, nothing recompiles)
    if (this.game.env) this.game.env.indoorLamp = lamps;
    for (const f of A.fans || this.fans) f.rotation.y += dt * 9;
    // whoever is in here (their character comes from the crowd's pool) is drawn on the indoor layer
    this._show((A.folk || (A.person ? [A.person] : [])).map((p) => p.human).filter(Boolean));
    this.game.rm.post?.ao?.indoor?.(true);
    this._tvT = (this._tvT || 0) + dt; this.tv.color.setScalar(0.82 + 0.1 * Math.sin(this._tvT * 7.3) * Math.sin(this._tvT * 2.1));
    A.tick?.(dt);
  }

  // ------------------------------------------------------------------ geometry helpers
  _toWorld(c, lx, lz) { return [c.cx + lx * c.cos + lz * c.sin, c.cz - lx * c.sin + lz * c.cos]; }

  // The one shop of a building that one goes in to: a room behind its own front, as wide as that is, the others' to its
  // sides: a box within the building's (party: the walls that aren't the building's own), and the door along it
  _shop(c, door) {
    const B = c.bld, x = door.side[0] === 'x', s = door.side[1] === '+' ? 1 : -1, half = x ? c.hz : c.hx, deep = x ? c.hx : c.hz;
    let trade = null, m = door.t, w = 6, k = Math.round(door.t);
    if (B.shops?.length) {
      const q = x ? [s * c.hx, door.t] : [door.t, s * c.hz], p = this._toWorld(c, q[0], q[1]), T = this.game.world.tileAt?.(p[0], p[1]); let bd = 36;
      if (T) for (const [e, n, i, wide] of B.shops) {
        const dx = -(T.E0 + e) - p[0], dz = T.N0 + n - p[1], d = dx * dx + dz * dz;
        if (d < bd) { bd = d; trade = shopOf(i); k = i; w = wide; m = door.t + (x ? dx * c.sin + dz * c.cos : dx * c.cos - dz * c.sin); }
      }
    }
    const hw = Math.min(half, Math.max(w, 5) / 2 + WALL), hd = Math.min(deep, 4.6 + (k % 5) * 0.3); m = Math.max(hw - half, Math.min(half - hw, m));
    if (half - hw < 0.6 && deep - hd < 0.6) return [{ ...c, trade }, door];
    const lx = x ? s * (c.hx - hd) : m, lz = x ? m : s * (c.hz - hd), p = this._toWorld(c, lx, lz), a = x ? 'z' : 'x', on = 0.05;
    return [{ ...c, of: c, cx: p[0], cz: p[1], hx: x ? hd : hw, hz: x ? hw : hd, trade, bld: { ...B, seed: ((B.seed || 1) ^ Math.imul(k + 7, 2654435761)) >>> 0 },
      party: { [a + '+']: half - (m + hw) > on, [a + '-']: half + (m - hw) > on, [door.side[0] + (s > 0 ? '-' : '+')]: deep - hd > on } }, { ...door, t: Math.max(0.85 - hw, Math.min(hw - 0.85, door.t - m)) }];
  }

  _build(c, door) { const it = this._steps(c, door); let q; while (!(q = it.next()).done); return q.value; }
  // lite: a shop as it's seen from the street ({ gone: which goods aren't there any more }): the same room, its goods made of few corners and all in one, no fans turning
  *_steps(c, door, lite = null) {
    const B = c.bld;
    let s = B.seed || 1;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const pick = (a) => a[Math.floor(rnd() * a.length) % a.length];
    const W = c.hx - WALL, D = c.hz - WALL, H = B.ceil - B.floor;
    const trade = c.trade || null, party = c.party || {};
    const type = B.place ? (/^(post|office|fire|cinema|library)$/.test(B.place.kind) ? 'office' : B.place.kind) : B.shop ? 'shop' : B.kind === 2 ? 'shed' : B.kind === 4 ? 'office' : 'house';
    // ---- the entry door on the inside of the wall they walked up to
    const side = door.side, t = door.t;
    const sideNorm = { 'x+': [-1, 0], 'x-': [1, 0], 'z+': [0, -1], 'z-': [0, 1] }[side]; // inward
    const dpos = side === 'x+' ? [W, t] : side === 'x-' ? [-W, t] : side === 'z+' ? [t, D] : [t, -D];
    const O = door.open || null, DW = O ? O.w : DOOR_W, wings = [];   // (O: the way in stands open to the street: how wide, how high, leaves to it or none)
    const doorways = [{ axis: side[0], at: side[0] === 'x' ? dpos[0] : dpos[1], c: t, outer: true, w: DW }];
    // ---- rooms: split the floor plan while the rooms are big
    const rooms = [];
    let keeper = null, spots = null; const buyers = [];
    const limit = type === 'shop' ? 7.5 : type === 'office' ? 6.5 : type === 'shed' ? 99 : type === 'hall' ? 11 : B.place ? 6.2 : 4.3;
    const near = (r, axis, v) => doorways.some((d) => d.axis !== axis && Math.abs(d.c - v) < DOOR_W / 2 + 0.45 &&
      (d.axis === 'x' ? d.at >= r.x0 - 0.02 && d.at <= r.x1 + 0.02 : d.at >= r.z0 - 0.02 && d.at <= r.z1 + 0.02));
    const parts = [];
    const split = (r, depth) => {
      const w = r.x1 - r.x0, d = r.z1 - r.z0;
      if (Math.max(w, d) < limit * 1.2 || depth >= (type === 'shop' ? 1 : 3) || w * d < 8) { rooms.push(r); return; }
      const axis = type === 'shop' ? side[0] : (w >= d ? 'x' : 'z');    // a shop: the store room across the back
      const lo = axis === 'x' ? r.x0 : r.z0, hi = axis === 'x' ? r.x1 : r.z1;
      if (hi - lo < 4.4) { rooms.push(r); return; }
      let at = null;
      for (let k = 0; k < 8 && at === null; k++) {
        let v = type === 'shop' ? (side === 'x+' || side === 'z+' ? lo + (hi - lo) * 0.3 : lo + (hi - lo) * 0.7) : lo + (hi - lo) * (0.36 + rnd() * 0.28);
        if (type === 'shop') v += (rnd() - 0.5) * 0.3;
        if (v - lo < 2.1 || hi - v < 2.1 || near(r, axis, v)) continue;
        at = v;
      }
      if (at === null) { rooms.push(r); return; }
      // the partition and its doorway (somewhere along it, clear of its ends)
      const a0 = axis === 'x' ? r.z0 : r.x0, a1 = axis === 'x' ? r.z1 : r.x1;
      const dc = a0 + 0.75 + rnd() * Math.max(0, a1 - a0 - 1.5);
      doorways.push({ axis, at, c: dc });
      parts.push({ axis, at, a0, a1, dc });
      const A = { ...r }, Bb = { ...r };
      if (axis === 'x') { A.x1 = at - WALL / 2; Bb.x0 = at + WALL / 2; } else { A.z1 = at - WALL / 2; Bb.z0 = at + WALL / 2; }
      split(A, depth + 1); split(Bb, depth + 1);
    };
    split({ x0: -W, x1: W, z0: -D, z1: D }, 0);
    // ---- room types
    const inR = (r, x, z) => x >= r.x0 - 0.05 && x <= r.x1 + 0.05 && z >= r.z0 - 0.05 && z <= r.z1 + 0.05;
    const entry = rooms.find((r) => inR(r, dpos[0] + sideNorm[0] * 0.3, dpos[1] + sideNorm[1] * 0.3)) || rooms[0];
    const area = (r) => (r.x1 - r.x0) * (r.z1 - r.z0);
    const others = rooms.filter((r) => r !== entry).sort((a, b) => area(a) - area(b));
    if (type === 'house') {
      entry.type = 'living';
      if (others.length && area(others[0]) < 9 && others.length > 1) others.shift().type = 'bath';
      const order = ['kitchen', 'bed', 'bed', 'dining', 'bed', 'store'];
      others.sort((a, b) => area(b) - area(a)).forEach((r, i) => { r.type = order[i] || 'bed'; });
      // the kitchen goes to a mid-sized room, the biggest one other than the hall is a bedroom
      const big = others[0], k = others.find((r) => r.type === 'kitchen');
      if (big && k && big === k && others.length > 1) { big.type = 'bed'; others[1].type = 'kitchen'; }
    } else if (type === 'shop') { entry.type = 'shop'; others.forEach((r) => { r.type = 'store'; }); }
    else if (type === 'office') { entry.type = 'office'; others.forEach((r, i) => { r.type = i === 0 && area(r) < 9 ? 'bath' : 'office'; }); }
    else if (B.place) entry.type = placeRooms(type, others, area);
    else { entry.type = 'shed'; others.forEach((r) => { r.type = 'store'; }); }
    for (const r of rooms) r.light = [(r.x0 + r.x1) / 2, H - 0.35, (r.z0 + r.z1) / 2];

    // ---- palette
    const own = trade && (SHOP_PAINT[{ Opticals: 'medical', 'Umbrella Mart': 'fancy', Chips: 'bakery', 'Cool Bar': 'tea' }[trade.type] || trade.front]); const paint = own?.wall || (type === 'house' ? pick(['#e9dfc4', '#d9e6d0', '#e6d2c8', '#cfe0e6', '#efe6b8', '#e4d6ea']) : type === 'shed' ? '#9a958c' : pick(['#ecebe4', '#e2e6e0']));
    const floorTint = own?.floor || (type === 'shed' ? '#7c766c' : type === 'house' ? pick(['#ffffff', '#f4e4d0', '#b8584a', '#d8d0c0']) : pick(['#ffffff', '#e8e0d4']));
    const wood = pick(['#6b4428', '#7a5232', '#5a3a22']);

    // ---- geometry: boxes with colour and baked light
    const geos = [], floorGeos = [], glassGeos = [], glowGeos = [], screenGeos = [], tvGeos = [];
    const colliders = [], people = []; seedRoom(B.seed);
    const roomOf = (x, z) => rooms.find((r) => inR(r, x, z)) || entry;
    const bake = (geo, col, opts = {}) => {
      const P = geo.attributes.position, N = geo.attributes.normal, n = P.count;
      const C = new Float32Array(n * 3), L = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
        const r = roomOf(x + nx * 0.06, z + nz * 0.06), l = r.light;
        const dx = l[0] - x, dy = l[1] - y, dz = l[2] - z, dd = Math.hypot(dx, dy, dz) || 1;
        const lam = Math.max(0, (dx * nx + dy * ny + dz * nz) / dd);
        // occlusion: dark into the corners and under things
        const wx = Math.min(x - r.x0, r.x1 - x), wz = Math.min(z - r.z0, r.z1 - z), edge = Math.min(wx, wz);
        let ao = Math.min(1, 0.62 + 0.38 * Math.min(1, Math.max(0, edge) / 0.7));
        ao *= 0.72 + 0.28 * Math.min(1, y / 1.4);
        if (ny < -0.5 && !opts.ceil) ao *= 0.55;
        ao *= opts.ao ?? 1;
        const sky = (opts.ceil ? 0.78 : 0.62 + 0.25 * ny + 0.13) * ao * (B.own ? 0.24 + 0.86 * Math.exp(-Math.max(0, D - z) / 2.1) : 1);   // (a shop open to the street: the day comes in from there, and less of it further in)
        const lamp = (0.25 + lam * 1.25 / (1 + 0.07 * dd * dd)) * ao;
        C[i * 3] = col.r; C[i * 3 + 1] = col.g; C[i * 3 + 2] = col.b;
        L[i * 2] = sky * 0.95; L[i * 2 + 1] = lamp;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
      geo.setAttribute('light', new THREE.BufferAttribute(L, 2));
      if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
      return geo;
    };
    // a box in building-local space (centre x, bottom y, centre z), optionally turned by `rot`
    const box = (x, y, z, w, h, d, color, rot = 0, list = geos, seg = 1, kind = null) => {
      const g = new THREE.BoxGeometry(w, h, d, seg > 1 ? Math.max(1, Math.round(w / seg)) : 1, seg > 1 ? Math.max(1, Math.round(h / seg)) : 1, seg > 1 ? Math.max(1, Math.round(d / seg)) : 1);
      if (list === geos) dress(g, kind || kindOf(color));
      g.translate(0, h / 2, 0);
      if (rot) g.rotateY(rot);
      g.translate(x, y, z);
      if (list === geos || list === floorGeos) bake(g, typeof color === 'string' ? hex(color) : color);
      list.push(g);
      return g;
    };
    // ... one that isn't a box: round (true), a cushion ('soft'), folds of cloth ('drape'), turned on a wheel ('pot', 'lamp'...)
    const shaped = (shape, x, y, z, w, h, d, color, rot, kind, r) => {
      const g = shape === true ? new THREE.CylinderGeometry(w / 2, w / 2, h, 16) : shape === 'soft' ? softBox(w, h, d, r) : shape === 'drape' ? drape(w, h, d) : shape === 'leaves' ? leaves(w, h) : shape === 'ball' ? new THREE.IcosahedronGeometry(0.5, 1).scale(w, h, d) : turned(shape, w, h);
      dress(g, kind || kindOf(color)); if (rot) g.rotateY(rot); g.translate(x, y + h / 2, z); bake(g, typeof color === 'string' ? hex(color) : color); geos.push(g);
      if (shape === 'drape') { const b = g.clone(), I2 = b.index.array; for (let k = 0; k < I2.length; k += 3) { const t = I2[k]; I2[k] = I2[k + 1]; I2[k + 1] = t; } geos.push(b); }   // (and its other side)
    };
    const solid = (x, z, hx, hz, h) => {
      const p = this._toWorld(c, x, z);
      colliders.push({ cx: p[0], cz: p[1], hx, hz, cos: c.cos, sin: c.sin, angle: c.angle, h: B.floor + h, kind: 'interior', lx: x, lz: z });
    };

    // floor (tiles: uv in 60 cm), ceiling
    {
      const g = new THREE.PlaneGeometry(2 * W + 0.2, 2 * D + 0.2, Math.ceil(W * 1.5), Math.ceil(D * 1.5));
      g.rotateX(-Math.PI / 2);
      const P = g.attributes.position, U = g.attributes.uv;
      for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / 0.6, P.getZ(i) / 0.6);
      bake(g, hex(floorTint)); floorGeos.push(g);
      const cg = new THREE.PlaneGeometry(2 * W + 0.2, 2 * D + 0.2, Math.ceil(W), Math.ceil(D));
      cg.rotateX(Math.PI / 2); cg.translate(0, H, 0);
      dress(cg, 'plaster'); bake(cg, hex('#f2f0ea'), { ceil: true }); geos.push(cg);
    }
    // outer walls, inner faces; windows cut into them (sill 0.9 m, 1.2 m tall) with the gaps filled round them
    const windows = [];   // { axis, at, c, w } for furniture to keep clear of
    const outer = [['x', -W, -D, D, 'x-'], ['x', W, -D, D, 'x+'], ['z', -D, -W, W, 'z-'], ['z', D, -W, W, 'z+']];
    const wallColor = (x, z) => (roomOf(x, z).type === 'bath' ? hex('#e6f0f4') : hex(paint)), wallKind = (x, z) => (roomOf(x, z).type === 'bath' ? 'tile' : 'plaster');
    for (const [axis, at, a0, a1, sd] of outer) { yield;   // (a wall a picture)
      // openings along this wall: the door and the windows (a window every ~3.2 m, clear of partitions)
      const ops = [];
      if (sd === side) ops.push(O ? { c: t, w: O.w, y0: 0, y1: O.h, door: true } : { c: t, w: DOOR_W + 0.1, y0: 0, y1: DOOR_H + 0.05, door: true });
      const L = a1 - a0, nwin = type === 'shed' || party[sd] ? 0 : Math.floor(L / 3.2);
      for (let k = 0; k < nwin; k++) {
        const cc = a0 + (k + 0.5) * (L / nwin), w = type === 'shop' ? 1.5 : 1.2;
        if (ops.some((o) => Math.abs(o.c - cc) < (o.w + w) / 2 + 0.4)) continue;
        if (parts.some((p) => p.axis !== axis && Math.abs(p.at - cc) < w / 2 + 0.3)) continue;
        if (rnd() < 0.15) continue;
        ops.push({ c: cc, w, y0: 0.9, y1: 2.1 });
        windows.push({ axis, at, c: cc, w });
      }
      ops.sort((a, b) => a.c - b.c);
      const seg = (b0, b1, y0, y1) => {
        if (b1 - b0 < 0.01 || y1 - y0 < 0.01) return;
        const mc = (b0 + b1) / 2, len = b1 - b0, nIn = -Math.sign(at), wc = at + Math.sign(at) * WALL / 2;
        const g = axis === 'x' ? new THREE.BoxGeometry(WALL, y1 - y0, len, 1, Math.max(1, Math.round((y1 - y0) / 0.8)), Math.max(1, Math.round(len / 0.8))) : new THREE.BoxGeometry(len, y1 - y0, WALL, Math.max(1, Math.round(len / 0.8)), Math.max(1, Math.round((y1 - y0) / 0.8)), 1);
        g.translate(axis === 'x' ? wc : mc, y0 + (y1 - y0) / 2, axis === 'x' ? mc : wc); dress(g, wallKind(axis === 'x' ? at + nIn * 0.3 : mc, axis === 'x' ? mc : at + nIn * 0.3));
        bake(g, wallColor(axis === 'x' ? at + nIn * 0.3 : mc, axis === 'x' ? mc : at + nIn * 0.3)); geos.push(g);
      };
      let cur = a0 - WALL;
      for (const o of ops) {
        seg(cur, o.c - o.w / 2, 0, H);
        seg(o.c - o.w / 2, o.c + o.w / 2, 0, o.y0);
        seg(o.c - o.w / 2, o.c + o.w / 2, o.y1, H);
        cur = o.c + o.w / 2;
      }
      seg(cur, a1 + WALL, 0, H);
      // wall solid
      const mc = (a0 + a1) / 2, hl = (a1 - a0) / 2 + WALL;
      for (const [b0, b1] of O && sd === side ? [[mc - hl, t - O.w / 2], [t + O.w / 2, mc + hl]] : [[mc - hl, mc + hl]]) { const m = (b0 + b1) / 2, q = (b1 - b0) / 2; if (q < 0.02) continue; if (axis === 'x') solid(at + Math.sign(at) * WALL / 2, m, WALL / 2 + 0.02, q, H); else solid(m, at + Math.sign(at) * WALL / 2, q, WALL / 2 + 0.02, H); }
      // fill the openings: the door (closed, wooden panels in a frame), windows (glass, wooden frame, steel grill)
      for (const o of ops) {
        const P = (along, out) => (axis === 'x' ? [at + Math.sign(at) * out, along] : [along, at + Math.sign(at) * out]);
        const rot = axis === 'x' ? Math.PI / 2 : 0;
        if (o.door && O) {
          // (its frame, the sill, and the leaves, which swing in: hinged at the frame, each a mesh of its own)
          const fc = O.leaf ? hex(O.color || wood).multiplyScalar(0.8) : hex('#8d9296'); for (const sgn of [-1, 1]) { const q = P(o.c + sgn * (O.w / 2 - 0.03), WALL * 0.5 + 0.03); box(q[0], 0, q[1], 0.06, O.h, WALL + 0.13, fc, rot, geos, 1, O.leaf ? 'wood' : 'metal'); }
          { const q = P(o.c, WALL * 0.5 + 0.03); box(q[0], O.h - 0.06, q[1], O.w, 0.06, WALL + 0.13, fc, rot, geos, 1, O.leaf ? 'wood' : 'metal'); box(q[0], -0.02, q[1], O.w, 0.035, WALL + 0.18, '#8c8880', rot, geos, 1, 'plaster'); }
          if (O.leaf) for (const sgn of [-1, 1]) {   // (a hospital's: glass in metal)
            const w = O.w / 2 - 0.065, hh = O.h - 0.09, col = hex(O.color || wood), L = [], put = (x, y, w0, h0, d0, z0, k) => { const g = new THREE.BoxGeometry(w0, h0, d0); dress(g, O.glass ? 'metal' : 'wood'); g.translate(x, y, z0); const q = P(o.c, -0.4); g.translate(q[0], 0, q[1]); bake(g, col.clone().multiplyScalar(k)); g.translate(-q[0], 0, -q[1]); L.push(g.index ? g.toNonIndexed() : g); };
            if (O.glass) { for (const x of [0.03, w - 0.03]) put(-sgn * x, hh / 2 + 0.02, 0.06, hh, 0.045, 0, 1); for (const y of [0.05, 1.02, hh - 0.03]) put(-sgn * w / 2, y, w, 0.07, 0.045, 0, 1); } else { put(-sgn * w / 2, hh / 2 + 0.02, w, hh, 0.045, 0, 1); } if (!O.glass) for (const [y, ph] of [[0.2, 0.27], [0.5, 0.22], [0.8, 0.27]]) for (const f of [-1, 1]) put(-sgn * w / 2, hh * y + 0.02, w * 0.68, hh * ph, 0.012, f * 0.027, 0.86); put(-sgn * (w - 0.07), 1.02, 0.03, 0.2, 0.09, 0, 1.7);
            for (const g of L) for (const k of Object.keys(g.attributes)) if (!['position', 'color', 'light', 'uv', 'kind'].includes(k)) g.deleteAttribute(k); const m = new THREE.Mesh(mergeGeometries(L, false), this.mat), q = P(o.c + sgn * (O.w / 2 - 0.06), WALL * 0.45); if (O.glass) { const gl = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, hh - 0.1, 0.012).translate(-sgn * w / 2, hh / 2 + 0.02, 0), this.pane ||= new THREE.MeshStandardMaterial({ name: 'doorGlass', color: 0x9fb8bc, roughness: 0.08, transparent: true, opacity: 0.22, depthWrite: false })); m.add(gl); } m.position.set(q[0], 0, q[1]); m.rotation.y = rot; wings.push({ m, cx: -sgn * w / 2, base: rot, s: sgn * (axis === 'x' ? Math.sign(at) : -Math.sign(at)) });
          }
        } else if (o.door) {
          const [x, z] = P(o.c, WALL * 0.5);
          box(x, 0, z, DOOR_W, DOOR_H, 0.05, wood, rot);
          const [fx, fz] = P(o.c, 0.02);
          for (const sgn of [-1, 1]) { const q = P(o.c + sgn * (DOOR_W / 2 + 0.04), 0.02); box(q[0], 0, q[1], 0.08, DOOR_H + 0.08, 0.1, '#4a3020', rot); }
          box(fx, DOOR_H, fz, DOOR_W + 0.16, 0.08, 0.1, '#4a3020', rot);
          // handle and a bolt
          const hq = P(o.c + DOOR_W * 0.38, -0.01); box(hq[0], 1.0, hq[1], 0.03, 0.14, 0.05, '#c8c0a0', rot);
          const bq = P(o.c + DOOR_W * 0.3, -0.01); box(bq[0], 1.7, bq[1], 0.16, 0.03, 0.04, '#b0a888', rot);
        } else {
          const [gx, gz] = P(o.c, WALL * 0.75);
          const gg = axis === 'x' ? new THREE.PlaneGeometry(o.w, o.y1 - o.y0) : new THREE.PlaneGeometry(o.w, o.y1 - o.y0);
          gg.rotateY(axis === 'x' ? (at > 0 ? -Math.PI / 2 : Math.PI / 2) : at > 0 ? Math.PI : 0);
          gg.translate(gx, (o.y0 + o.y1) / 2, gz); glassGeos.push(gg);
          // frame
          for (const sgn of [-1, 1]) { const q = P(o.c + sgn * o.w / 2, WALL * 0.4); box(q[0], o.y0, q[1], 0.07, o.y1 - o.y0, WALL * 0.9, '#5a3c26', rot); }
          for (const yy of [o.y0 - 0.04, o.y1 - 0.03]) { const q = P(o.c, WALL * 0.4); box(q[0], yy, q[1], o.w + 0.1, 0.07, WALL * 1.1, '#5a3c26', rot); }
          { const q = P(o.c, WALL * 0.4); box(q[0], o.y0, q[1], 0.05, o.y1 - o.y0, WALL * 0.8, '#5a3c26', rot); }
          // grill: vertical bars
          const nb = Math.round(o.w / 0.12);
          for (let k = 1; k < nb; k++) { const q = P(o.c - o.w / 2 + k * o.w / nb, 0.02); box(q[0], o.y0, q[1], 0.014, o.y1 - o.y0, 0.014, '#2a2c30', rot); }
          { const q = P(o.c, 0.02); box(q[0], (o.y0 + o.y1) / 2, q[1], o.w, 0.02, 0.014, '#2a2c30', rot); }
          // curtains on a rod, drawn to the sides or half across, in houses
          if (type === 'house' && rnd() < 0.85) {
            const col = pick(['#9a3a36', '#3a6a86', '#c8a050', '#6a8a4a', '#d8cfc0', '#8a5a86']), half = 0.3 + rnd() * 0.22, y0 = o.y0 - 0.01, hh = o.y1 - o.y0 + 0.17;
            { const q = P(o.c, -0.07); box(q[0], o.y1 + 0.15, q[1], o.w + 0.4, 0.022, 0.022, '#6a4a2a', rot); }
            for (const sgn of [-1, 1]) { const w = o.w * half, q = P(o.c + sgn * (o.w / 2 + 0.12 - w / 2), -0.07); shaped('drape', q[0], y0, q[1], w, hh, 0.07, hex(col), rot, 'cloth'); }
          }
        }
      }
    }
    // partitions with their doorways (door frame, lintel above)
    for (const p of parts) { yield;
      const segs = [[p.a0 - WALL, p.dc - DOOR_W / 2, 0, H], [p.dc + DOOR_W / 2, p.a1 + WALL, 0, H], [p.dc - DOOR_W / 2, p.dc + DOOR_W / 2, DOOR_H, H]];
      for (const [b0, b1, y0, y1] of segs) {
        if (b1 - b0 < 0.01) continue;
        const mc = (b0 + b1) / 2, len = b1 - b0;
        const g = p.axis === 'x' ? new THREE.BoxGeometry(WALL, y1 - y0, len, 1, Math.max(1, Math.round((y1 - y0) / 0.8)), Math.max(1, Math.round(len / 0.8))) : new THREE.BoxGeometry(len, y1 - y0, WALL, Math.max(1, Math.round(len / 0.8)), Math.max(1, Math.round((y1 - y0) / 0.8)), 1);
        g.translate(p.axis === 'x' ? p.at : mc, y0 + (y1 - y0) / 2, p.axis === 'x' ? mc : p.at); dress(g, 'plaster');
        bake(g, hex(paint)); geos.push(g);
        if (y0 === 0) { if (p.axis === 'x') solid(p.at, mc, WALL / 2 + 0.02, len / 2, H); else solid(mc, p.at, len / 2, WALL / 2 + 0.02, H); }
      }
      const rot = p.axis === 'x' ? Math.PI / 2 : 0;
      for (const sgn of [-1, 1]) { const q = p.axis === 'x' ? [p.at, p.dc + sgn * DOOR_W / 2] : [p.dc + sgn * DOOR_W / 2, p.at]; box(q[0], 0, q[1], 0.07, DOOR_H, WALL + 0.06, '#5a3c26', rot); }
      { const q = p.axis === 'x' ? [p.at, p.dc] : [p.dc, p.at]; box(q[0], DOOR_H - 0.06, q[1], DOOR_W + 0.1, 0.07, WALL + 0.06, '#5a3c26', rot); }
    }

    yield;
    // ---- furniture
    // keep-out zones (local AABBs): in front of every doorway, both sides
    const taken = [];
    for (const d of doorways) {
      const half = (d.w || DOOR_W) / 2 + 0.25, deep = B.own && d.outer ? 0.4 : 1.0;   // (a shop that's open all along its front: goods from the first step on)
      if (d.axis === 'x') taken.push([d.at - deep, d.at + deep, d.c - half, d.c + half]); else taken.push([d.c - half, d.c + half, d.at - deep, d.at + deep]);
    }
    const hit = (L, b) => L.some((o) => b[0] < o[1] && b[1] > o[0] && b[2] < o[3] && b[3] > o[2]);
    const floorTaken = [], wallTaken = [];   // things on the floor; things on the walls (and the tall furniture)
    const free = (b, decor) => b[0] >= -W - 0.01 && b[1] <= W + 0.01 && b[2] >= -D - 0.01 && b[3] <= D + 0.01 && !hit(taken, b) && !hit(decor ? wallTaken : floorTaken, b);
    // an item is a list of parts in item space: x across, z out from its back (0..d), y up; placed with its back
    // to a wall of the room (or in the middle), turned to face into the room
    const todo = [], wares = [], paneGeos = [], toSit = [];   // (wares: things made as themselves, Wares.js; panes: glass one sees through)
    const place = (r, item, where = 'wall', turned = null, at0 = null) => {
      const { w, d, h, parts: P, solidH = h, decor = false } = item;
      const tries = [];
      if (at0) tries.push(...at0); else if (where === 'centre') {
        const mx = (r.x0 + r.x1) / 2, mz = (r.z0 + r.z1) / 2;
        for (const rot of turned !== null ? [turned] : rnd() < 0.5 ? [0, Math.PI / 2] : [Math.PI / 2, 0]) tries.push({ x: mx, z: mz, rot, c: true });
      } else {
        const sides = [['z', r.z0, 0], ['z', r.z1, Math.PI], ['x', r.x0, Math.PI / 2], ['x', r.x1, -Math.PI / 2]].sort(() => rnd() - 0.5);
        for (const [ax, at, rot] of sides) {
          const a0 = ax === 'z' ? r.x0 : r.z0, a1 = ax === 'z' ? r.x1 : r.z1;
          const n = Math.max(1, Math.floor((a1 - a0 - w) / 0.25));
          const start = Math.floor(rnd() * (n + 1));
          for (let k = 0; k <= n; k++) {
            const v = a0 + w / 2 + ((k + start) % (n + 1)) * 0.25;
            if (v + w / 2 > a1 + 0.01) continue;
            if (ax === 'z') tries.push({ x: v, z: at, rot }); else tries.push({ x: at, z: v, rot });
          }
        }
      }
      for (const T of tries) {
        // footprint in local space
        const sn = Math.sin(T.rot), cs = Math.cos(T.rot);
        const zc = T.c ? 0 : d / 2;  // centred items: geometry spans z -d/2..d/2
        const cx = T.x + sn * (zc - (T.c ? 0 : 0)), cz = T.z + cs * zc;
        const ex = Math.abs(cs) * w / 2 + Math.abs(sn) * d / 2, ez = Math.abs(sn) * w / 2 + Math.abs(cs) * d / 2;
        const bb = [cx - ex, cx + ex, cz - ez, cz + ez];
        if (!free(bb, decor)) continue;
        if (h > 0.95 && windows.some((wn) => (wn.axis === 'x' ? bb[0] < wn.at + 0.3 && bb[1] > wn.at - 0.3 && bb[2] < wn.c + wn.w / 2 && bb[3] > wn.c - wn.w / 2 : bb[2] < wn.at + 0.3 && bb[3] > wn.at - 0.3 && bb[0] < wn.c + wn.w / 2 && bb[1] > wn.c - wn.w / 2))) continue;
        if (!(bb[0] >= r.x0 - 0.01 && bb[1] <= r.x1 + 0.01 && bb[2] >= r.z0 - 0.01 && bb[3] <= r.z1 + 0.01)) continue;
        if (decor) wallTaken.push(bb); else { floorTaken.push(bb); if (h > 1.5) wallTaken.push([bb[0], bb[1], bb[2], bb[3]]); }
        const oz = T.c ? -d / 2 : 0;
        for (const q of P) {
          if (q.ware) { const [ax, ay, az] = q.at, z2 = az + oz; wares.push({ ware: q.ware, v: q.v || 0, x: T.x + ax * cs + z2 * sn, y: ay, z: T.z - ax * sn + z2 * cs, rot: T.rot + (q.rot || 0), s: q.s || 1, fix: q.fix, o: T.rot }); continue; }
          const px = q[0], pz = q[2] + oz;
          const lx = T.x + px * cs + pz * sn, lz = T.z - px * sn + pz * cs;
          todo.push(q, lx, lz, T.rot);   // (made afterwards, a few at a time: a tray of tomatoes is a hundred things)
        }
        if (solidH > 0.35) solid(cx, cz, ex, ez, solidH);
        // (where one sits on it: [x, z, which way round, how high])
        const seats = (item.seats || []).map(([px, pz0, a, hh]) => { const pz = pz0 + oz; return { x: T.x + px * cs + pz * sn, z: T.z - px * sn + pz * cs, yaw: T.rot + a, sit: hh }; });
        toSit.push(...seats); return { x: cx, z: cz, rot: T.rot, seats };
      }
      return false;
    };

    // the furniture catalogue: [x, y, z(centre), w, h, d, colour, list?, shape?, what it's made of?, how round?]
    const kinded = (c, k) => { c.kind = k; return c; };
    const T1 = (ware, x, y, z, v = 0, rot = 0, fix = false, s = 1) => ({ ware, at: [x, y, z], v, rot, fix, s }), some = (n) => Math.floor(rnd() * n), may = (p, ...L) => (rnd() < p ? L : []);
    // (small things to eat and wash with sold over the counter: not where they sell beds)
    const PACKETS = !trade || ['Stores', 'Bakery', 'Fancy', 'Tea Stall', 'Traders', 'Cool Bar', 'Chips', 'Hotel', 'Restaurant', 'Medicals', 'Agencies'].includes(trade.type);
    const I = {
      sofa: (col) => { const c2 = kinded(col.clone().multiplyScalar(1.12), 'cloth'), acc = kinded(hex(pick(['#c8a050', '#e0d8c8', '#4a6a7a', '#8a3a3a'])), 'cloth'); kinded(col, 'cloth'); return { w: 1.95, d: 0.88, h: 0.88, seats: [[-0.42, 0.56, 0, 0.54], [0.3, 0.56, 0, 0.54]], parts: [
        [0, 0.09, 0.45, 1.86, 0.27, 0.8, col, 0, 'soft', 'cloth', 0.05], ...[-0.42, 0.42].flatMap((x) => [[x, 0.32, 0.52, 0.82, 0.17, 0.68, c2, 0, 'soft', 'cloth', 0.06], [x, 0.4, 0.19, 0.8, 0.46, 0.2, c2, 0, 'soft', 'cloth', 0.08]]),
        [0, 0.12, 0.08, 1.86, 0.7, 0.14, col, 0, 'soft', 'cloth', 0.05], ...[-0.9, 0.9].map((x) => [x, 0.1, 0.45, 0.17, 0.52, 0.84, col, 0, 'soft', 'cloth', 0.07]), [0.7, 0.47, 0.34, 0.3, 0.32, 0.13, acc, 0, 'soft', 'cloth', 0.06],
        ...[-0.85, 0.85].flatMap((x) => [[x, 0, 0.1, 0.06, 0.1, 0.06, wood], [x, 0, 0.8, 0.06, 0.1, 0.06, wood]])] }; },
      tv: () => ({ w: 1.4, d: 0.45, h: 1.2, solidH: 0.6, parts: [[0, 0.06, 0.22, 1.4, 0.44, 0.42, wood], [0, 0.5, 0.22, 1.44, 0.03, 0.45, wood], ...[-0.46, 0, 0.46].flatMap((x) => [[x, 0.1, 0.435, 0.42, 0.36, 0.012, wood], [x + 0.14, 0.27, 0.445, 0.09, 0.014, 0.02, '#c8ccd0']]), [-0.64, 0, 0.22, 0.05, 0.06, 0.36, wood], [0.64, 0, 0.22, 0.05, 0.06, 0.36, wood],
        [0, 0.53, 0.2, 0.4, 0.03, 0.2, '#141416'], [0, 0.55, 0.19, 0.06, 0.08, 0.04, '#141416'], [0, 0.62, 0.19, 1.06, 0.62, 0.04, '#101010', 0, 'soft', 'plain', 0.015], [0, 0.635, 0.2115, 1.0, 0.565, 0.004, '#000', tvGeos], [0.56, 0.53, 0.24, 0.13, 0.2, 0.13, '#b8743a', 0, 'vase'], [-0.52, 0.53, 0.26, 0.2, 0.03, 0.15, '#1c1d20']] }),
      chair: () => ({ w: 0.56, d: 0.56, h: 0.87, solidH: 0.36, seats: [[0, 0.32, 0, 0.42]], parts: [T1('chair', 0, 0, 0.3, some(5), 0, true)] }),
      showcase: () => { const P = [[0, 0, 0.21, 1.2, 0.8, 0.42, wood], [0, 0.8, 0.02, 1.2, 1.0, 0.03, wood], [-0.585, 0.8, 0.2, 0.03, 1.0, 0.38, wood], [0.585, 0.8, 0.2, 0.03, 1.0, 0.38, wood], [0, 1.77, 0.2, 1.24, 0.04, 0.42, wood], [0, 1.28, 0.2, 1.14, 0.02, 0.34, wood], [0, 0.12, 0.425, 0.012, 0.6, 0.006, '#2a1a10'], [-0.06, 0.42, 0.43, 0.02, 0.1, 0.02, '#c8ccd0'], [0.06, 0.42, 0.43, 0.02, 0.1, 0.02, '#c8ccd0'], [0, 0.8, 0.39, 0.03, 1.0, 0.02, wood]];
        for (const y of [0.82, 1.3]) for (let x = -0.45; x < 0.5; x += 0.22) { const k = rnd(); if (k < 0.3) P.push([x, y, 0.18, 0.13, 0.16 + rnd() * 0.12, 0.13, pick(['#b8743a', '#3a6a8a', '#e8e0d0', '#8a2a2a']), 0, 'vase']); else if (k < 0.55) P.push([x, y, 0.1, 0.19, 0.19, 0.015, pick(['#f0ece0', '#c8ccd0']), 0, 'soft', 'plain', 0.007]); else if (k < 0.8) for (let q = 0; q < 4; q++) P.push([x - 0.06 + q * 0.04, y, 0.16, 0.034, 0.2 + rnd() * 0.05, 0.17, pick(['#2a4a8a', '#8a2a2a', '#2a6a4a', '#5a3a6a', '#d08030']), 0, null, 'spine']); else P.push(T1(...pick([['radio', x + 0.02, y, 0.2], ['camera', x, y, 0.2], ['teddy', x, y, 0.19, some(4)], ['flowers', x, y, 0.18, some(4)], ['toycar', x, y, 0.2, some(4), 0.8], y > 1 ? ['nila', x, y, 0.18, 0, 0, false, 0.9] : ['globe', x, y, 0.2]]))); }
        return { w: 1.24, d: 0.44, h: 1.82, parts: P }; },
      bed: () => { const sh = kinded(hex(pick(['#b03a48', '#3a6aa0', '#d8a850', '#5a8a5a', '#8a6aa0'])), 'sheet'); return { w: 1.65, d: 2.08, h: 1.0, solidH: 0.55, parts: [[0, 0.12, 1.05, 1.62, 0.18, 2.0, wood], [0, 0, 0.04, 1.65, 1.0, 0.07, wood], [0, 0.4, 0.085, 1.3, 0.45, 0.02, wood], [0, 0.1, 2.05, 1.65, 0.42, 0.05, wood], ...[-0.77, 0.77].flatMap((x) => [[x, 0, 0.12, 0.08, 0.14, 0.08, wood], [x, 0, 1.98, 0.08, 0.14, 0.08, wood]]),
        [0, 0.29, 1.05, 1.54, 0.2, 1.92, '#efeadf', 0, 'soft', 'cloth', 0.07], [0, 0.33, 1.3, 1.6, 0.19, 1.42, sh, 0, 'soft', 'sheet', 0.07], [-0.38, 0.46, 0.33, 0.62, 0.15, 0.4, '#f6f3ea', 0, 'soft', 'cloth', 0.075], [0.38, 0.46, 0.33, 0.62, 0.15, 0.4, '#f6f3ea', 0, 'soft', 'cloth', 0.075]] }; },
      almirah: () => { const col = kinded(hex(pick(['#5a6a5a', '#7a8088', '#4a5a6a', '#8a7a68'])), 'metal'); return { w: 0.95, d: 0.55, h: 1.95, parts: [[0, 0.05, 0.27, 0.95, 1.9, 0.53, col], [-0.235, 0.1, 0.54, 0.455, 1.8, 0.012, col], [0.235, 0.1, 0.54, 0.455, 1.8, 0.012, col], [0, 0.1, 0.545, 0.012, 1.8, 0.006, '#1a1a1a'], [0.235, 0.75, 0.549, 0.34, 1.02, 0.006, '#ffffff', 0, null, 'mirror'], [0.05, 1.0, 0.565, 0.03, 0.2, 0.03, '#c8ccd0'], [0, 0, 0.27, 0.9, 0.05, 0.5, '#333'],
        [-0.2, 1.95, 0.27, 0.5, 0.22, 0.4, pick(['#5a2a2a', '#2a3a5a', '#4a4a4a']), 0, 'soft', 'cloth', 0.04]] }; },
      desk: () => ({ w: 1.2, d: 0.6, h: 0.75, parts: [[0, 0.72, 0.3, 1.2, 0.04, 0.6, wood], [-0.56, 0, 0.3, 0.05, 0.72, 0.56, wood], [0.56, 0, 0.3, 0.05, 0.72, 0.56, wood], [0.36, 0.5, 0.3, 0.36, 0.22, 0.54, wood], [0.36, 0.6, 0.575, 0.1, 0.016, 0.02, '#c8ccd0'], [0.1, 0.76, 0.34, 0.3, 0.008, 0.38, '#ffffff', 0, null, 'paper'],
        ...[0, 1, 2].map((k) => [-0.36 + rnd() * 0.02, 0.76 + k * 0.035, 0.2, 0.18, 0.034, 0.24, pick(['#2a4a8a', '#8a2a2a', '#2a6a4a', '#d8b040'])]), [0.45, 0.76, 0.14, 0.09, 0.11, 0.09, '#3a5a7a', 0, true], ...[0, 1, 2].map((k) => [0.435 + k * 0.014, 0.8, 0.135 + (k % 2) * 0.02, 0.008, 0.14, 0.008, pick(['#c83030', '#e0b030', '#1c1c1c'])]), ...may(0.45, T1('laptop', 0.14, 0.77, 0.3, some(3))), ...may(0.6, T1('schoolbag', -0.3, 0, 0.35, some(4), 0.3)), ...may(0.35, T1('globe', -0.1, 0.76, 0.16))] }),
      office: () => ({ w: 1.4, d: 0.7, h: 1.1, parts: [[0, 0.72, 0.35, 1.4, 0.04, 0.7, '#8a7458'], [-0.66, 0, 0.35, 0.05, 0.72, 0.66, '#5a5a5a'], [0.66, 0, 0.35, 0.05, 0.72, 0.66, '#5a5a5a'], [0, 0.76, 0.12, 0.5, 0.32, 0.03, '#111'], [0, 0.78, 0.13, 0.46, 0.28, 0.01, '#000', screenGeos], [0, 0.76, 0.42, 0.42, 0.02, 0.14, '#2a2a2a']] }),
      cabinet: () => ({ w: 0.5, d: 0.6, h: 1.35, parts: [[0, 0, 0.3, 0.5, 1.35, 0.6, '#7c8288'], [0, 0.3, 0.61, 0.2, 0.03, 0.02, '#ccc'], [0, 0.75, 0.61, 0.2, 0.03, 0.02, '#ccc'], [0, 1.15, 0.61, 0.2, 0.03, 0.02, '#ccc']] }),
      counter: () => { const P = [[0, 0, 0.3, 2.2, 0.82, 0.56, '#cfc8ba', 0, null, 'plaster'], [0, 0.82, 0.3, 2.24, 0.04, 0.62, '#3a3a40', 0, null, 'granite'], [0, 0.88, 0.006, 2.2, 0.6, 0.012, '#eef4f4', 0, null, 'tile'], ...[-0.82, -0.28, 0.28, 0.82].flatMap((x) => [[x, 0.08, 0.585, 0.5, 0.68, 0.014, wood], [x + 0.18, 0.5, 0.6, 0.016, 0.12, 0.02, '#c8ccd0']]),
          // the stove, two burners, something on the boil
          [-0.55, 0.86, 0.3, 0.66, 0.05, 0.38, '#c8ccd0', 0, null, 'metal'], ...[-0.72, -0.38].flatMap((x) => [[x, 0.91, 0.28, 0.17, 0.025, 0.17, '#141414', 0, true], [x, 0.885, 0.495, 0.045, 0.03, 0.03, '#1c1c1c', 0, true]]), [-0.72, 0.935, 0.28, 0.25, 0.17, 0.25, '#c8ccd0', 0, 'pot'], [-0.72, 1.1, 0.28, 0.19, 0.05, 0.19, '#c8ccd0', 0, 'lid'], T1('cooker', -0.38, 0.935, 0.26, 0, 0.5), T1('mixie', 0.98, 0.86, 0.24, some(3)), T1('spices', -0.05, 0.86, 0.1, 0, 0, true, 0.8),
          // the sink and its tap
          [0.62, 0.835, 0.32, 0.5, 0.032, 0.38, '#9aa0a8', 0, null, 'metal'], [0.62, 0.86, 0.1, 0.03, 0.26, 0.03, '#c8ccd0', 0, true], [0.62, 1.1, 0.18, 0.026, 0.026, 0.18, '#c8ccd0']];
        for (let k = 0; k < 5; k++) P.push([-0.06 + k * 0.085, 0.86, 0.11, 0.075, 0.12, 0.075, pick(['#d8a040', '#a83a24', '#e8d8a0', '#5a3418', '#8a9a4a']), 0, true], [-0.06 + k * 0.085, 0.98, 0.11, 0.078, 0.018, 0.078, '#b02828', 0, true]);
        return { w: 2.24, d: 0.62, h: 1.05, solidH: 0.9, parts: P }; },
      fridge: () => { const c = pick(['#e8e8e8', '#b8bcc4', '#7a1c24', '#3a4a6a']); return { w: 0.65, d: 0.68, h: 1.66, parts: [[0, 0.03, 0.31, 0.64, 1.63, 0.6, c, 0, 'soft', 'plain', 0.03], [0, 0.05, 0.625, 0.62, 1.08, 0.05, c, 0, 'soft', 'plain', 0.02], [0, 1.15, 0.625, 0.62, 0.49, 0.05, c, 0, 'soft', 'plain', 0.02], [-0.25, 0.75, 0.665, 0.025, 0.32, 0.025, '#c8ccd0'], [-0.25, 1.2, 0.665, 0.025, 0.2, 0.025, '#c8ccd0'], [0.14, 1.32, 0.653, 0.09, 0.09, 0.006, pick(['#e8b030', '#3a9a5a', '#c83a2a'])], [0.1, 1.66, 0.3, 0.34, 0.2, 0.26, '#d8b88a', 0, 'bowl', 'jute']] }; },
      vessels: () => { const P = [[-0.48, 0, 0.15, 0.04, 1.6, 0.3, wood], [0.48, 0, 0.15, 0.04, 1.6, 0.3, wood], ...[0, 0.42, 0.84, 1.26].map((y) => [0, y, 0.15, 1.0, 0.03, 0.3, wood])];
        for (const y of [0.45, 0.87, 1.29]) for (let x = -0.36; x < 0.42; x += 0.17 + rnd() * 0.07) { const k = rnd(), w = 0.13 + rnd() * 0.07; P.push(k < 0.45 ? [x, y, 0.15, w, 0.12 + rnd() * 0.12, w, '#c8ccd0', 0, 'pot'] : k < 0.65 ? [x, y, 0.15, w + 0.04, 0.07, w, '#b8bcc0', 0, 'bowl'] : k < 0.85 ? [x, y, 0.15, 0.1, 0.17 + rnd() * 0.06, 0.1, '#c8ccd0', 0, true] : [x, y, 0.15, w, 0.18, w, '#a86a3a', 0, 'pot']); }
        P.push([-0.2, 0.03, 0.17, 0.3, 0.3, 0.3, '#b8683a', 0, 'pot'], [0.2, 0.03, 0.17, 0.26, 0.26, 0.26, '#a86a3a', 0, 'pot']); return { w: 1.0, d: 0.32, h: 1.62, parts: P }; },
      table: (n) => ({ w: 1.4, d: 0.85, h: 0.77, parts: [[0, 0.73, 0.42, 1.4, 0.04, 0.85, wood], [-0.64, 0, 0.08, 0.05, 0.73, 0.05, wood], [0.64, 0, 0.08, 0.05, 0.73, 0.05, wood], [-0.64, 0, 0.77, 0.05, 0.73, 0.05, wood], [0.64, 0, 0.77, 0.05, 0.73, 0.05, wood],
        ...(n ? [...[-0.35, 0.35].flatMap((x) => [T1('chair', x, 0, -0.16, n === true ? 4 : 0, 0, true), T1('chair', x, 0, 1.0, n === true ? 4 : 0, Math.PI, true)]), T1('tumblers', -0.42, 0.77, 0.5, 0, 0, true), T1('steelset', 0.36, 0.77, 0.45), ...(rnd() < 0.6 ? [T1('bananas', 0.02, 0.77, 0.4, some(3))] : [T1('flowers', 0.02, 0.77, 0.42, some(4))])] : [])] }),
      coffee: () => ({ w: 1.0, d: 0.55, h: 0.44, parts: [[0, 0.38, 0.27, 1.0, 0.035, 0.55, wood], [0, 0.12, 0.27, 0.84, 0.02, 0.42, wood], ...[-0.44, 0.44].flatMap((x) => [[x, 0, 0.06, 0.05, 0.38, 0.05, wood], [x, 0, 0.48, 0.05, 0.38, 0.05, wood]]), [0.2, 0.415, 0.27, 0.34, 0.006, 0.42, '#ffffff', 0, null, 'paper'], [-0.26, 0.415, 0.2, 0.065, 0.1, 0.065, '#c8ccd0', 0, true], [-0.26, 0.5, 0.2, 0.058, 0.006, 0.058, '#7a4420', 0, true], [-0.12, 0.415, 0.36, 0.17, 0.05, 0.17, '#e8e4da', 0, 'bowl'], ...may(0.6, T1('phone', 0.4, 0.415, 0.3, some(5), 0.4)), ...may(0.5, T1('flowers', 0, 0.415, 0.16, some(4)))] }),
      rug: () => ({ w: 2.0, d: 1.4, h: 0.01, parts: [[0, 0, 0.7, 2.0, 0.012, 1.4, pick(['#7a2a2a', '#3a4a6a', '#8a6a3a', '#3a5a4a']), 0, null, 'rug']] }),
      toilet: () => ({ w: 0.45, d: 0.7, h: 0.8, parts: [[0, 0, 0.42, 0.36, 0.38, 0.5, '#f4f4f4', 0, 'soft', 'plain', 0.1], [0, 0.37, 0.42, 0.42, 0.05, 0.54, '#ffffff', 0, 'soft', 'plain', 0.024], [0, 0.4, 0.1, 0.42, 0.36, 0.18, '#f4f4f4', 0, 'soft', 'plain', 0.04], [0, 0.76, 0.1, 0.06, 0.02, 0.06, '#c8ccd0', 0, true]] }),
      bucket: () => ({ w: 0.45, d: 0.45, h: 0.4, solidH: 0, parts: [[0, 0, 0.22, 0.36, 0.34, 0.36, pick(['#2a5aa8', '#c83030', '#3a9a5a']), 0, 'bowl'], [0.24, 0, 0.32, 0.15, 0.13, 0.15, '#e8c040', 0, 'bowl'], [0, 0.85, 0.03, 0.06, 0.06, 0.08, '#c0c4c8']] }),
      basin: () => ({ w: 0.55, d: 0.45, h: 1.6, solidH: 0.85, parts: [[0, 0.7, 0.23, 0.52, 0.17, 0.42, '#f6f6f6', 0, 'soft', 'plain', 0.07], [0, 0, 0.12, 0.14, 0.7, 0.14, '#f6f6f6', 0, true], [0, 0.862, 0.24, 0.36, 0.006, 0.26, '#cfd8da', 0, true], [0, 0.86, 0.06, 0.03, 0.12, 0.03, '#c8ccd0', 0, true], [0, 1.1, 0.01, 0.47, 0.57, 0.02, wood], [0, 1.13, 0.022, 0.41, 0.51, 0.004, '#ffffff', 0, null, 'mirror']] }),
      shelf: (fill) => {
        const parts = [[0, 0, 0.22, 1.6, 0.06, 0.45, '#8a8a84'], [-0.78, 0, 0.22, 0.04, 2.0, 0.45, '#8a8a84'], [0.78, 0, 0.22, 0.04, 2.0, 0.45, '#8a8a84'], [0, 0, 0.02, 1.6, 2.0, 0.03, '#a0a098']];
        for (let k = 0; k < 4; k++) {
          const y = 0.08 + k * 0.5; parts.push([0, y + 0.36, 0.22, 1.56, 0.03, 0.43, '#8a8a84']);
          if (!fill) continue;
          let x = -0.72;
          while (x < 0.66) { const w = 0.08 + rnd() * 0.18, hh = 0.12 + rnd() * 0.2; parts.push([x + w / 2, y + 0.39, 0.22, w * 0.9, hh, 0.3, pick(['#c83a2a', '#e8b030', '#2a7ac8', '#3aa04a', '#f0f0f0', '#8a3aa0', '#e87a2a', '#3a4a5a']), 0, null, 'pack']); x += w; }
        }
        return { w: 1.6, d: 0.45, h: 2.0, parts };
      },
      shopCounter: () => ({ w: 2.0, d: 0.65, h: 1.16, solidH: 1.0, parts: [[0, 0, 0.32, 2.0, 0.92, 0.62, '#7a5a3a'], [0, 0.92, 0.32, 2.06, 0.04, 0.68, '#3a3a40'], [0, 0.2, 0.638, 1.8, 0.55, 0.012, '#4a3626', 0, null, 'wood'], ...(PACKETS ? [[0, 0.47, 0.6, 1.76, 0.012, 0.1, '#d8d4c8']] : [-0.6, 0, 0.6].map((x) => [x, 0.24, 0.648, 0.5, 0.47, 0.012, '#7a5a3a'])), ...Array.from({ length: PACKETS ? 13 : 0 }, (_, k) => [-0.78 + k * 0.13, k % 2 ? 0.24 : 0.49, 0.66, 0.11, 0.17, 0.03, pick(['#c83a2a', '#e8b030', '#2a7ac8', '#3aa04a', '#e87a2a', '#8a3aa0']), 0, null, 'pack']), // (the till, its keys and its little screen; jars of sweets with their lids; the bill book and a pen)
        [0.6, 0.96, 0.3, 0.36, 0.09, 0.34, '#2a2c30'], [0.6, 1.05, 0.2, 0.3, 0.012, 0.16, '#c8ccd0'], [0.6, 1.05, 0.36, 0.3, 0.1, 0.05, '#1c1d20'], [0.6, 1.08, 0.388, 0.2, 0.05, 0.004, '#8ad0a0'],
        ...(PACKETS ? [-0.82, -0.62, -0.42] : []).flatMap((x) => { const q = pick(['#d8a040', '#c83a3a', '#e8d090', '#8a4a20', '#5a9a4a', '#e88aa0']); return [[x, 0.96, 0.42, 0.14, 0.17, 0.14, q, undefined, true], [x, 1.13, 0.42, 0.13, 0.03, 0.13, '#b02828', undefined, true]]; }), [0.05, 0.96, 0.24, 0.16, 0.02, 0.22, '#e8e4d4'], [0.05, 0.98, 0.24, 0.15, 0.004, 0.03, '#2a4a8a'], [0.18, 0.96, 0.24, 0.012, 0.01, 0.14, '#1a3a9a']] }),
      // a dressing table: a mirror, and what's kept before it
      dresser: () => ({ w: 0.95, d: 0.45, h: 1.7, solidH: 0.8, parts: [[0, 0.68, 0.22, 0.95, 0.035, 0.44, wood], [-0.33, 0, 0.22, 0.26, 0.68, 0.42, wood], [0.33, 0, 0.22, 0.26, 0.68, 0.42, wood], ...[-0.33, 0.33].flatMap((x) => [0.12, 0.4].flatMap((y) => [[x, y, 0.434, 0.22, 0.24, 0.01, wood], [x, y + 0.11, 0.444, 0.07, 0.014, 0.018, '#c8a050']])), [0, 0.715, 0.03, 0.72, 0.98, 0.04, wood], [0, 0.755, 0.052, 0.64, 0.9, 0.004, '#ffffff', 0, null, 'mirror'], ...may(0.75, T1('jewelbox', -0.28, 0.715, 0.24, 0, 0.15)), T1('perfume', 0.02, 0.715, 0.3, some(4)), T1('perfume', 0.1, 0.715, 0.22, some(4), 0.4), ...may(0.7, T1('glassb', 0.3, 0.715, 0.3, some(4))), ...may(0.4, T1('watch', 0.18, 0.715, 0.34, some(3)))] }),
      // shelves on the kitchen's wall with the steel on them
      steels: () => ({ decor: true, w: 1.25, d: 0.32, h: 2.1, solidH: 0, parts: [...[1.42, 1.78].flatMap((y) => [[0, y, 0.15, 1.24, 0.025, 0.28, wood], [-0.5, y - 0.1, 0.03, 0.03, 0.1, 0.04, wood], [0.5, y - 0.1, 0.03, 0.03, 0.1, 0.04, wood]]), T1('pots', -0.34, 1.445, 0.15, some(3), 0, false, 0.95), T1('steelset', 0.3, 1.445, 0.15), T1('jar', -0.5, 1.805, 0.14, some(8), 0, false, 0.9), T1('jar', -0.34, 1.805, 0.14, some(8), 0, false, 0.9), T1('oil', -0.2, 1.805, 0.14, some(3)), T1('pots', 0.22, 1.805, 0.15, some(3), 0.4, false, 0.85)] }),
      // what's left at the door
      footwear: () => ({ w: 0.75, d: 0.32, h: 0.5, solidH: 0.3, parts: [[-0.36, 0, 0.15, 0.03, 0.46, 0.3, wood], [0.36, 0, 0.15, 0.03, 0.46, 0.3, wood], [0, 0.05, 0.15, 0.7, 0.02, 0.29, wood], [0, 0.26, 0.15, 0.7, 0.02, 0.29, wood], [0, 0.45, 0.15, 0.76, 0.02, 0.32, wood], T1('chappal', -0.2, 0.07, 0.16, some(4), 0, false, 0.95), T1(pick(['ladies', 'sneaker']), 0.08, 0.07, 0.16, some(3), 0, false, 0.95), T1('leather', -0.12, 0.28, 0.16, some(3), 0, false, 0.95), T1('chappal', 0.16, 0.28, 0.16, some(4), 0, false, 0.95), ...may(0.6, T1('helmet', -0.18, 0.47, 0.15, some(5), 0.3))] }),
      pooja: () => ({ decor: true, w: 0.42, d: 0.12, h: 2.0, solidH: 0, parts: [[0, 1.48, 0.05, 0.42, 0.02, 0.1, wood], { ware: 'pooja', at: [0, 1.5, 0.05], v: 0, rot: 0, s: 0.95, fix: true }] }),
      corner: () => ({ w: 0.42, d: 0.36, h: 0.9, solidH: 0, parts: [T1('bat', -0.08, 0, 0.12, 0, 0.1), T1('football', 0.1, 0, 0.2, some(2)), ...may(0.6, T1('umbrella', -0.17, 0, 0.1, some(6)))] }),
      larder: () => { const it = I.shelf(false), Y = [0, 1, 2, 3].map((k) => 0.47 + k * 0.5), P = it.parts; P.push(T1('rice', -0.55, 0.06, 0.24, some(3)), T1('rice', -0.3, 0.06, 0.24, some(3)), T1('pots', 0.3, 0.06, 0.24, some(3)), T1('jar', -0.6, Y[0], 0.24, some(8)), T1('jar', -0.42, Y[0], 0.24, some(8)), T1('oil', -0.24, Y[0], 0.24, some(3)), T1('oil', -0.14, Y[0], 0.24, some(3)), T1('coconut', 0.15, Y[0], 0.2), T1('coconut', 0.3, Y[0], 0.26), T1('coconut', 0.45, Y[0], 0.2), T1('steelset', -0.4, Y[1], 0.24), T1('eggs', 0.35, Y[1], 0.22), T1('tfan', -0.45, Y[2], 0.22, some(3), 0, false, 0.95), T1('iron', 0.05, Y[2], 0.24), T1('torch', 0.3, Y[2], 0.24, 0, 0.5)); return it; },
      crates: () => (rnd() < 0.5 ? { w: 1.1, d: 0.5, h: 0.78, parts: [T1('crate', -0.27, 0, 0.23, some(3), 0, true), T1('crate', 0.27, 0, 0.23, some(3), 0.06, true), T1('crate', -0.1, 0.385, 0.23, some(3), -0.08, true), ...[-0.2, 0, -0.1].map((x, k) => T1('coconut', x, 0.42, 0.17 + k * 0.07))] } : { w: 1.0, d: 0.45, h: 0.95, parts: [0, 1, 2, 3, 4].map((k) => T1('carton', k < 4 ? -0.24 + (k % 2) * 0.47 : -0.02, Math.floor(k / 2) * 0.302, 0.21, k % 3, (rnd() - 0.5) * 0.12, true)) }),
      sacks: () => ({ w: 1.2, d: 0.7, h: 0.7, parts: [[-0.3, 0, 0.35, 0.56, 0.36, 0.66, '#d8ccb0', 0, 'soft', 'jute', 0.12], [0.3, 0, 0.35, 0.56, 0.36, 0.66, '#d0c4a4', 0, 'soft', 'jute', 0.12], [0, 0.33, 0.35, 0.6, 0.34, 0.62, '#e0d4b8', 0, 'soft', 'jute', 0.12]] }),
      cylinder: () => ({ w: 0.36, d: 0.36, h: 0.62, solidH: 0, parts: [[0, 0, 0.18, 0.32, 0.6, 0.32, '#b02020', 0, 'gas', 'metal'], [0, 0.55, 0.18, 0.2, 0.06, 0.2, '#8a1818', 0, true, 'metal']] }),
      bike: () => ({ w: 0.6, d: 1.8, h: 1.0, solidH: 0.8, parts: [[0, 0, 0.3, 0.1, 0.55, 0.55, '#1a1a1a'], [0, 0, 1.5, 0.1, 0.55, 0.55, '#1a1a1a'], [0, 0.4, 0.9, 0.28, 0.35, 1.0, pick(['#b02020', '#203a80', '#1a1a1a'])], [0, 0.75, 1.05, 0.26, 0.1, 0.6, '#151515'], [0, 0.75, 0.35, 0.6, 0.04, 0.04, '#333']] }),
      clock: () => { const h = rnd() * 6.28; return { decor: true, w: 0.32, d: 0.05, h: 2.2, solidH: 0, parts: [[0, 1.89, 0.02, 0.32, 0.32, 0.035, '#5a3a22', 0, 'soft', 'plain', 0.016], [0, 1.915, 0.036, 0.27, 0.27, 0.012, '#f8f4e8', 0, 'soft', 'plain', 0.006], [0, 2.045, 0.045, 0.014, 0.1, 0.004, '#111'], [0.035, 2.043, 0.045, 0.075, 0.014, 0.004, '#111'], ...[0, 1, 2, 3].map((k) => [[0, 0.115], [0.115, 0], [0, -0.115], [-0.115, 0]][k]).map(([x, y]) => [x, 2.045 + y, 0.044, 0.014, 0.014, 0.004, '#8a1c14'])] }; },
      calendar: () => ({ decor: true, w: 0.4, d: 0.03, h: 2.05, solidH: 0, parts: [[0, 1.45, 0.012, 0.38, 0.5, 0.01, '#ffffff', 0, null, 'calendar'], [0, 1.95, 0.012, 0.39, 0.016, 0.016, '#3a3a3a']] }),
      photo: () => { const f = pick(['view', 'couple', 'view']), w = f === 'view' ? 0.62 : 0.4, h = f === 'view' ? 0.44 : 0.5; return { decor: true, w, d: 0.04, h: 2.1, solidH: 0, parts: [[0, 1.52, 0.015, w, h, 0.03, '#6a4a2a'], [0, 1.555, 0.031, w - 0.07, h - 0.07, 0.004, '#ffffff', 0, null, f]] }; },
      // the brass lamp by the wall, a small stool under it; a plant in its pot; the day's shirts on their hooks; the switches
      nila: () => ({ w: 0.36, d: 0.36, h: 0.95, solidH: 0, parts: [[0, 0, 0.18, 0.34, 0.22, 0.34, wood], [0, 0.22, 0.18, 0.24, 0.66, 0.24, '#d8a83a', 0, 'lamp', 'steel']] }),
      plant: () => ({ w: 0.5, d: 0.5, h: 1.0, solidH: 0.4, parts: [[0, 0, 0.25, 0.34, 0.3, 0.34, '#a85a34', 0, 'pot'], [0, 0.285, 0.25, 0.22, 0.02, 0.22, '#3a2a1c', 0, true], [0, 0.29, 0.25, 0.62, 0.72, 0.62, pick(['#3a7a34', '#4a8a3a', '#2f6a30']), 0, 'leaves'], [0, 0.29, 0.25, 0.44, 0.5, 0.44, '#6a9a48', 0, 'leaves']] }),
      hooks: () => { const P = [[0, 1.72, 0.012, 0.9, 0.08, 0.02, wood]]; for (let k = 0; k < 4; k++) { const x = -0.33 + k * 0.22; P.push([x, 1.7, 0.04, 0.02, 0.03, 0.05, '#c8ccd0']); if (rnd() < 0.75) P.push([x, 1.0 + rnd() * 0.15, 0.07, 0.19, 0.62, 0.06, hex(pick(['#e8e4da', '#6a8ab0', '#b04a4a', '#4a6a4a', '#d8b060'])), 0, 'drape', 'cloth']); } return { decor: true, w: 0.9, d: 0.12, h: 1.85, solidH: 0, parts: P }; },
      switches: () => ({ decor: true, w: 0.24, d: 0.03, h: 1.45, solidH: 0, parts: [[0, 1.3, 0.008, 0.22, 0.13, 0.014, '#f2efe6', 0, 'soft', 'plain', 0.006], ...[0, 1, 2, 3].map((k) => [-0.075 + k * 0.05, 1.335, 0.018, 0.028, 0.055, 0.01, k === 3 ? '#c83a2a' : '#ffffff'])] }),
      tube: () => ({ decor: true, w: 1.25, d: 0.08, h: 2.6, solidH: 0, parts: [[0, 2.45, 0.03, 1.25, 0.06, 0.05, '#e8e8e8'], [0, 2.43, 0.07, 1.2, 0.035, 0.035, '#fff', glowGeos]] }),
    };
    const fabric = () => hex(pick(['#7a3a2a', '#3a4a6a', '#6a6a4a', '#8a5a3a', '#4a2a3a']));
    const plastic = () => hex(pick(['#f2f2ee', '#c83030', '#2a5ab0', '#3a8a4a']));

    const sits = [], cooks = [], staff = [];   // the seats there are; where one stands to cook
    for (const r of rooms) {
      yield; const big = area(r) > 10;
      switch (r.type) {
        case 'living': { place(r, I.rug(), 'centre') && place(r, I.coffee(), 'centre'); const so = place(r, I.sofa(fabric())); place(r, I.tv()); place(r, I.showcase()); const nila = place(r, I.nila()); place(r, I.chair(plastic())); if (rnd() < 0.7) place(r, I.plant()); if (r === entry) place(r, I.footwear()); if (nila) place(r, I.pooja()); if (rnd() < 0.5) place(r, I.corner()); if (big) place(r, I.chair(plastic())); if (so) sits.push(...so.seats); break; }
        case 'bed': place(r, I.bed()); place(r, I.almirah()); place(r, I.dresser()); if (rnd() < 0.7) place(r, I.hooks()); if (big) place(r, I.desk()) && place(r, I.chair(plastic())); break;
        case 'kitchen': { const k = place(r, I.counter());  if (k) { const s = Math.sin(k.rot), c0 = Math.cos(k.rot), at = (u, v) => [k.x + c0 * u + s * v, k.z - s * u + c0 * v], pot = at(-0.72, 0.28); /* (before the stove, at the left end; or as near it as there's room) */ const S = [[-0.62, 0.95], [-0.4, 0.95], [-0.62, 1.1], [-0.1, 0.95], [0.3, 0.95], [-0.3, 1.2], [0.6, 1]].map(([u, v]) => { const q = at(u, v); return { x: q[0], z: q[1], yaw: Math.atan2(pot[0] - q[0], pot[1] - q[1]), r, pot: u < 0 ? { x: pot[0], y: 1.13, z: pot[1] } : null }; }); cooks.push({ ...S[0], alts: S }); } place(r, I.fridge()); place(r, I.vessels()); if (type === 'house') place(r, I.steels()); place(r, I.cylinder()); if (big) place(r, I.table(false), 'centre'); break; }
        case 'dining': place(r, I.table(true), 'centre'); place(r, I.basin()); place(r, I.fridge()); place(r, I.showcase()); break;
        case 'bath': place(r, I.toilet()); place(r, I.bucket()); place(r, I.basin()); break;
        case 'shop': {
          // the counter: across the room a step in from the door - before anything else: after the
          // tables or the beds there was no room for it in some shops, and nobody to keep them
          const mx = (r.x0 + r.x1) / 2, mz = (r.z0 + r.z1) / 2;
          // (by what the board over the door says)
          const fit = trade ? shopFit(trade.front, trade.type, { rnd, pick, hex, wood, pane: paneGeos, glow: glowGeos, ...I }) : Array.from({ length: 8 }, () => [() => I.shelf(true), 'wall']);
          // a shop on the street, open all along its front (StreetShops.js): the counter two metres in, to one side if there'd be no way past it; racks along both walls from the front to the back and across
          // the back, boxes on top of them; strings of packets, bananas and shirts hung out in front
          // (round the corner from its door: a rack or two behind glass, to be looked at from the street)
          if (B.window) { const G2 = fit.lines?.length && !fit.one ? fit.lines : fit.shown; taken.length = 0; let k = Math.floor(rnd() * G2.length), v = r.x0 + 0.02; const put = (o) => { const left = r.x1 - v - o.w; if (left < -0.01) return false; const pad = left < 0.9 ? left / 2 : 0; if (!place(r, o, 'wall', null, [{ x: v + pad + o.w / 2, z: r.z0, rot: 0 }])) return false; v += o.w + pad + 0.03; return true; };
            for (let n = 0; v < r.x1 - 0.5 && n < 9; n++) { yield; if (![0, 1, 2].some((i) => put(G2[(k + i) % G2.length]())) && !put(fit.small()) && !put(fit.boxes())) break; k++; } break; }
          if (B.own) {
            const deep = r.z1 - r.z0, wide = r.x1 - r.x0, big1 = fit.counter?.() || I.shopCounter(), it = wide < big1.w + 0.55 || (deep < 3.2 && !fit.counter && wide < 3) ? small1() : big1, z = r.z1 - (deep > 5.2 ? 3.35 : deep > 4.5 ? 3.0 : 0.98), back = Math.max(0.92, Math.min(1.15, deep - (r.z1 - z) - 0.47)), s = rnd() < 0.5 ? -1 : 1, x = wide > it.w + 2.3 ? mx : s > 0 ? r.x1 - it.w / 2 - 0.03 : r.x0 + it.w / 2 + 0.03;
            const q = fit.nocounter ? null : place(r, it, 'centre', null, [{ x, z, rot: 0, c: true }]); if (q) { keeper = [q.x, Math.max(r.z0 + 0.3, q.z - Math.min(0.72, back - 0.24)), 0]; for (const u of [-0.42, 0.38]) buyers.push([q.x + u * Math.min(1, it.w / 1.6), Math.min(r.z1 - 0.3, q.z + it.d / 2 + 0.34 + rnd() * 0.1), Math.PI + (rnd() - 0.5) * 0.5]); floorTaken.push([q.x - it.w / 2, q.x + it.w / 2, q.z - back, q.z + it.d / 2 + 0.62]); if (x !== mx) floorTaken.push(s > 0 ? [r.x0 - 1, r.x0 + 0.95, z - 0.75, z + 0.75] : [r.x1 - 0.95, r.x1 + 1, z - 0.75, z + 0.75]); }
            if (fit.lines?.length) { let k = Math.floor(rnd() * fit.lines.length); const fits = (T, o) => { const x90 = T.rot !== 0, cx = T.x + Math.sin(T.rot) * o.d / 2, cz = T.z + Math.cos(T.rot) * o.d / 2, ex = (x90 ? o.d : o.w) / 2, ez = (x90 ? o.w : o.d) / 2; return free([cx - ex, cx + ex, cz - ez, cz + ez], false); }; let few = false, held = null; const rack = (at) => { held ||= few ? fit.small() : fit.lines[k % fit.lines.length](); let it2 = held, T2 = at(it2); if ((!T2 || !fits(T2, it2)) && it2.w > 1.45 && it2.w < 1.75 && it2.h > 1.6) { it2 = slim(it2); T2 = at(it2); }   /* (no room for one of 1.6 m: one half as wide) */ if (!T2 || !fits(T2, it2)) return 0; if (it2.h > 1.9 && it2.h < 2.05) for (const u of [-0.45, 0.03, 0.5]) if (rnd() < 0.62) it2.parts.push({ ware: 'carton', at: [u + (rnd() - 0.5) * 0.06, 2.0, 0.22], v: Math.floor(rnd() * 3), rot: (rnd() - 0.5) * 0.2, fix: true }); held = null; if (!place(r, it2, 'wall', null, [T2])) return 0; k++; return it2.w; };
              for (const go of fit.one ? [0] : [0, 1]) { few = !!go; held = null; for (const sd of fit.one ? [x > mx ? -1 : x < mx ? 1 : s] : [-1, 1]) for (let v = r.z1 - (fit.one ? 0.75 : 0.42); v > r.z0 + 0.5;) { const w = rack((o) => (v - o.w < r.z0 ? null : { x: sd < 0 ? r.x0 : r.x1, z: v - o.w / 2, rot: -sd * Math.PI / 2 })); if (w) yield; v -= w ? w + 0.02 : 0.12; }
              if (!fit.one) for (let v = r.x0 + 0.02; v < r.x1 - 0.6;) { yield; const w = rack((o) => (v + o.w > r.x1 ? null : { x: v + o.w / 2, z: r.z0, rot: 0 })); v += w ? w + 0.02 : 0.12; } } }
            if (fit.front?.length) { const rack = fit.lines?.length ? 0.48 : 0.03; let left = r.x1 - r.x0 - 2 * rack - 1.05, k = Math.floor(rnd() * fit.front.length); for (const sd of rnd() < 0.5 ? [-1, 1] : [1, -1]) { const o = fit.front[k++ % fit.front.length](); if (o.w > left) continue; const x = sd < 0 ? r.x0 + rack + o.w / 2 : r.x1 - rack - o.w / 2; if (place(r, o, 'wall', null, [{ x, z: r.z1 - 0.42 - o.d, rot: 0 }])) left -= o.w; yield; } }
            for (const [ware0, v, u, y, back, rot, sc] of fit.hung?.(r.x1 - r.x0) || []) wares.push({ ware: ware0, v, x: mx + u, y, z: r.z1 - back, rot: rot || 0, s: sc || 1, o: 0 });
          }
          const ct = B.own ? null : place({ x0: mx - 1.6, x1: mx + 1.6, z0: mz - 1.6, z1: mz + 1.6 }, fit.counter?.() || I.shopCounter(), 'centre', Math.atan2(-sideNorm[0], -sideNorm[1]));
          for (const [it, where] of fit) { if (B.own && fit.lines?.length && fit.lines.includes(it)) continue; yield; const q = place(r, it(), where); if (q?.seats?.length) sits.push(...q.seats); }
          // the shopkeeper behind it, facing the door
          if (ct) { const vx = ct.x - dpos[0], vz = ct.z - dpos[1], l = Math.hypot(vx, vz) || 1; keeper = [ct.x + vx / l * 0.75, ct.z + vz / l * 0.75, Math.atan2(-vx, -vz)]; }
          place(r, I.chair(plastic()));
          break;
        }
        case 'office': { for (let k = 0; k < Math.max(1, Math.floor(area(r) / 9)); k++) { if (!place(r, I.office())) break; } place(r, I.cabinet()); place(r, I.cabinet()); place(r, I.chair(plastic())); place(r, I.chair(plastic())); if (big) place(r, I.office(), 'centre'); break; }
        case 'store': if (type === 'house') { place(r, I.larder()); if (rnd() < 0.4) place(r, I.corner()); } else place(r, I.shelf(rnd() < 0.5)); place(r, I.crates()); place(r, I.sacks()); place(r, I.crates()); break;
        case 'reception': case 'ward': case 'doctor': case 'class': case 'staff': case 'charge': case 'inspector': case 'cell': case 'hall': { const L = placeFit(r.type, I, { hex, pick, rnd, wood }, Math.atan2(-sideNorm[0], -sideNorm[1])) || []; for (let k = 0; k < L.length; k++) { const [it, where, turned] = L[k]; yield; const mx = (r.x0 + r.x1) / 2, mz = (r.z0 + r.z1) / 2, q = place(turned !== undefined && where === 'centre' ? { x0: Math.max(r.x0, mx - 2), x1: Math.min(r.x1, mx + 2), z0: Math.max(r.z0, mz - 1.8), z1: Math.min(r.z1, mz + 1.8) } : r, it(), where, turned ?? null); if (q?.seats?.length) sits.push(...q.seats); if (q && !k && r.type === 'hall') { const c = pick(['#a8241e', '#2a5a9a', '#d8d4c8', '#2f7a4a']), fx = Math.sin(q.rot), fz = Math.cos(q.rot); for (let j = 0; j < 9; j++) for (const u of [-1.78, 1.78]) { yield; const x = q.x + fx * (3 + j * 0.98) + fz * u, z = q.z + fz * (3 + j * 0.98) - fx * u, ex = Math.abs(fz) * 1.52 + Math.abs(fx) * 0.32, ez = Math.abs(fx) * 1.52 + Math.abs(fz) * 0.32; if (x - ex < r.x0 + 0.3 || x + ex > r.x1 - 0.3 || z - ez < r.z0 + 0.3 || z + ez > r.z1 - 0.3) continue; const w = place({ x0: x - ex, x1: x + ex, z0: z - ez, z1: z + ez }, chairRow(c), 'centre', q.rot + Math.PI); if (w?.seats?.length && rnd() < 0.4) sits.push(w.seats[Math.floor(rnd() * 5)]); } } if (q && !k && r === entry && r.type !== 'class') { const vx = q.x - dpos[0], vz = q.z - dpos[1], l = Math.hypot(vx, vz) || 1; keeper = [q.x + vx / l * 0.8, q.z + vz / l * 0.8, Math.atan2(-vx, -vz)]; } if (q && !k && STAFF[r.type] && rnd() < 0.8) { const f = r.type === 'class' ? 0.95 : -0.55; staff.push({ x: q.x + Math.sin(q.rot || 0) * f, z: q.z + Math.cos(q.rot || 0) * f, yaw: (q.rot || 0) + (f > 0 ? 0 : 0), quiet: true, as: STAFF[r.type] }); } } break; }
        case 'shed': place(r, I.bike()); place(r, I.crates()); place(r, I.sacks()); place(r, I.shelf(false)); place(r, I.crates()); break;
      }
      // on the walls: a tube light (every room), a clock, a calendar, a photo
      yield; place(r, I.tube());
      place(r, I.switches());
      if (r.type !== 'bath' && r.type !== 'store') { place(r, I.clock()); if (rnd() < 0.8) place(r, I.calendar()); if (type === 'house' && rnd() < 0.7) place(r, I.photo()); }
    }

    yield;
    for (let i = 0, t0 = performance.now(); i < todo.length; i += 4) {
      const q = todo[i], lx = todo[i + 1], lz = todo[i + 2], rot = todo[i + 3]; if (q[8]) shaped(q[8], lx, q[1], lz, q[3], q[4], q[5], q[6], rot, q[9], q[10]); else box(lx, q[1], lz, q[3], q[4], q[5], q[6], rot, q[7] || geos, 1, q[9]);
      if (performance.now() - t0 > 2) { yield; t0 = performance.now(); }
    }
    yield;
    // ---- who's in. At home, more often than not somebody on the sofa and somebody in the kitchen, never nobody at all but
    // for one house in six; at the tables of a hotel or a tea shop, whoever is eating. (By the hour's own dice, not the
    // building's: the same house has other people in at other times)
    {
      const U = Math.random, clear = (q) => q && !floorTaken.some((b) => q.x > b[0] - 0.14 && q.x < b[1] + 0.14 && q.z > b[2] - 0.14 && q.z < b[3] + 0.14) && !doorways.some((d) => Math.hypot(q.x - (d.axis === 'x' ? d.at : d.c), q.z - (d.axis === 'x' ? d.c : d.at)) < 0.6);
      if (type === 'house') { const stands = []; for (let k = 0; k < 90 && stands.length < 4; k++) { const r = (k < 30 && !stands.length && rooms.find((o) => o.type === 'kitchen')) || rooms[k % rooms.length]; if (r.type === 'bath' || r.type === 'store') continue; const q = { x: r.x0 + 0.5 + U() * (r.x1 - r.x0 - 1), z: r.z0 + 0.5 + U() * (r.z1 - r.z0 - 1) }; if (clear(q) && Math.hypot(q.x - dpos[0], q.z - dpos[1]) > 1.6 && !stands.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 0.9)) stands.push({ ...q, kitchen: r.type === 'kitchen', yaw: Math.atan2(dpos[0] - q.x, dpos[1] - q.z) }); } spots = { cooks: cooks.map((q) => q.alts.find(clear)).filter(Boolean), sits: sits.slice(), stands }; }
      if (type === 'house' && U() < 0.84) {
        const c0 = cooks.map((q) => q.alts.find(clear)).find(Boolean), s0 = sits.length && U() < 0.75 ? sits[Math.floor(U() * sits.length)] : null;
        if (s0) people.push({ ...s0 }); if (c0 && (!s0 || U() < 0.6)) people.push({ x: c0.x, z: c0.z, yaw: c0.yaw, quiet: people.length > 0 });
        if (!people.length) for (let k = 0; k < 40; k++) { const q = { x: entry.x0 + 0.5 + U() * (entry.x1 - entry.x0 - 1), z: entry.z0 + 0.5 + U() * (entry.z1 - entry.z0 - 1) }; if (clear(q) && Math.hypot(q.x - dpos[0], q.z - dpos[1]) > 1.5) { people.push({ ...q, yaw: Math.atan2(dpos[0] - q.x, dpos[1] - q.z) }); break; } }
      } else if ((type === 'shop' && !B.own) || B.place) for (const q of sits) if (people.length < 4 && U() < 0.4) people.push({ ...q, quiet: true });
      if (B.place) people.push(...staff.filter((q) => q.x > -W + 0.3 && q.x < W - 0.3 && q.z > -D + 0.3 && q.z < D - 0.3));
    }

    // ---- meshes
    const group = new THREE.Group();
    group.position.set(c.cx, B.floor, c.cz);
    group.rotation.y = c.angle;
    // (everything of one material in one mesh, a few thousand points at a time: done in one go it was the one step that held a picture up, 20 ms of it for a house)
    const merge = function* (list, mat, keep) {
      if (!list.length) return; let n = 0; for (const q of list) n += q.index ? q.index.count : q.attributes.position.count;
      const g = new THREE.BufferGeometry(), out = keep.map((k) => { const a = list[0].attributes[k]; return { k, s: a.itemSize, to: new a.array.constructor(n * a.itemSize), norm: a.normalized }; });
      let at = 0, t0 = performance.now();
      for (const q of list) {
        const ix = q.index?.array, m = ix ? ix.length : q.attributes.position.count;
        for (const { k, s, to } of out) { const from = q.attributes[k].array; if (!ix) to.set(m * s === from.length ? from : from.subarray(0, m * s), at * s); else for (let v = 0, o = at * s; v < m; v++) { let f = ix[v] * s; for (let e = 0; e < s; e++) to[o++] = from[f++]; } }
        at += m; if (performance.now() - t0 > 2) { yield; t0 = performance.now(); }
      }
      for (const { k, s, to, norm } of out) g.setAttribute(k, new THREE.BufferAttribute(to, s, norm));
      const m = new THREE.Mesh(g, mat); m.frustumCulled = false; group.add(m);
    };
    yield; yield* merge(geos, this.mat, ['position', 'color', 'light', 'uv', 'kind']); for (const l of wings) group.add(l.m);
    yield; yield* merge(floorGeos, this.floorMat, ['position', 'color', 'light', 'uv']);
    yield* merge(glassGeos, this.glass, ['position', 'uv']);
    yield* merge(tvGeos, this.tv, ['position', 'uv']);
    yield* merge(glowGeos, this.glow, ['position']);
    yield* merge(screenGeos, this.screen, ['position']); yield;
    // the goods, each kind drawn in one go; a glass case's panes after them
    const goods = lite ? yield* this._few(wares, group, lite.gone, B.own ? D : null) : yield* this._goods(wares, group, c, B.floor, rooms, B.own ? D : null);
    if (!lite) yield* merge(paneGeos, paneMaterial(), ['position']);
    // ceiling fans: a down-rod, a motor and three blades, turning
    const fans = [];
    for (const r of rooms) {
      if (lite || r.type === 'bath' || r.type === 'store' || area(r) < 6) continue;
      const fan = new THREE.Group();
      const parts = [];
      const rod = new THREE.CylinderGeometry(0.02, 0.02, 0.35, 6); rod.translate(0, -0.175, 0); dress(rod, 'metal'); bake(rod, hex('#e8e4dc')); parts.push(rod);
      const mot = new THREE.CylinderGeometry(0.14, 0.12, 0.12, 12); mot.translate(0, -0.4, 0); dress(mot, 'metal'); bake(mot, hex('#d8d4cc')); parts.push(mot);
      for (let k = 0; k < 3; k++) { const b = new THREE.BoxGeometry(0.11, 0.012, 0.6); b.translate(0, -0.42, 0.42); dress(b, 'metal'); b.rotateY(k * Math.PI * 2 / 3); bake(b, hex('#e0dcd2')); parts.push(b); }
      const g = mergeGeometries(parts.map((q) => { const o = q.index ? q.toNonIndexed() : q; o.deleteAttribute('normal'); return o; }), false);
      fan.add(new THREE.Mesh(g, this.mat));
      fan.position.set(r.light[0], H, r.light[2]);
      group.add(fan); fans.push(fan);
    }
    group.traverse((o) => { o.castShadow = false; o.receiveShadow = false; });
    // where the player appears (just inside the door, facing in) and leaves (just outside, facing out)
    // (a step and a half in where there's room: right at the door the view, with the wall at its back, was all shoulder)
    const spawnAt = [1.4, 1.1].find((d) => { const x = dpos[0] + sideNorm[0] * d, z = dpos[1] + sideNorm[1] * d; return inR(entry, x + sideNorm[0] * 0.5, z + sideNorm[1] * 0.5) && !floorTaken.some((b) => x > b[0] - 0.35 && x < b[1] + 0.35 && z > b[2] - 0.35 && z < b[3] + 0.35); }) || 0.75;
    const spawn = [dpos[0] + sideNorm[0] * spawnAt, dpos[1] + sideNorm[1] * spawnAt];
    const exit = [dpos[0] + sideNorm[0] * 0.4, dpos[1] + sideNorm[1] * 0.4];
    const outLocal = side === 'x+' ? [c.hx + 0.85, t] : side === 'x-' ? [-c.hx - 0.85, t] : side === 'z+' ? [t, c.hz + 0.85] : [t, -c.hz - 0.85];
    const spawnYaw = Math.atan2(sideNorm[0], sideNorm[1]), outYaw = Math.atan2(-sideNorm[0], -sideNorm[1]);
    return { c, group, colliders, people, spots, fans, leaves: wings, open: !!O, way: O && { side, t, w: O.w, h: O.h }, floor: B.floor, ceil: B.ceil, type, rooms, spawn, spawnYaw, exit, outside: outLocal, outYaw, keeper, buyers, seats: toSit, trade, goods, title: trade ? `${trade.name} ${trade.type}` : undefined };
  }
}
