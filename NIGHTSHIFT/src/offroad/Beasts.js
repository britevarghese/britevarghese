// The wild animals of the Ghats: elephants in their families, gaur, sambar, chital, boar, langurs, peafowl, junglefowl, a leopard by night. Each herd has its own
// stretch of forest (the same one each time you come), grazes there, drifts on together, looks up at a car a way off; most of them are gone into the trees when
// it comes near. Elephants and gaur aren't: they stand and face you, ears out, and a car that pushes in on elephants is charged - a rush that stops short. Nobody
// is ever run over: what's quick leaps aside, what's big is as solid as it looks. Bodies and movement: Body.js, BeastView.js.
import { BeastView } from './BeastView.js';
import { REST } from './Body.js';
import { wildVoice } from './BeastSounds.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), turnTo = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }, hash = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k + 3, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// how many go together, how fast it walks and runs (m/s) and turns (rad/s), how near a car may come (m), half its width and length, does it stand its ground, how often it's met
const KIND = {
  elephant: { n: [3, 6], walk: 1.25, run: 6, turn: 0.9, fear: 17, wide: 0.95, long: 1.7, bold: true, odds: 2.2, young: 0.42 }, gaur: { n: [3, 5], walk: 1.1, run: 9, turn: 1.6, fear: 15, wide: 0.55, long: 1.25, bold: true, odds: 1.6, young: 0.55 },
  sambar: { n: [2, 3], walk: 1.1, run: 11, turn: 2.6, fear: 34, wide: 0.3, long: 0.9, odds: 1.6, young: 0.6 }, chital: { n: [6, 11], walk: 1, run: 12, turn: 3.2, fear: 32, wide: 0.22, long: 0.7, odds: 2.6, young: 0.6 }, boar: { n: [3, 6], walk: 1, run: 8.5, turn: 3, fear: 21, wide: 0.22, long: 0.6, odds: 1.8, young: 0.45 },
  langur: { n: [4, 8], walk: 0.9, run: 7, turn: 4, fear: 16, wide: 0.14, long: 0.35, odds: 1.6, young: 0.55, sits: 0.6 }, peafowl: { n: [1, 3], walk: 0.6, run: 4.5, turn: 4, fear: 17, wide: 0.15, long: 0.4, odds: 1.3 }, fowl: { n: [2, 4], walk: 0.5, run: 4.2, turn: 5, fear: 12, wide: 0.1, long: 0.2, odds: 1.2 }, leopard: { n: [1, 1], walk: 1.1, run: 12, turn: 2.8, fear: 30, wide: 0.22, long: 0.65, odds: 0.7, night: true },
};
const NAMES = Object.keys(KIND), CELL = 170, SEE = 150, GONE = 210, MOST = 26;

export class Beasts {
  constructor(game, wild, o = {}) { this.g = game; this.w = game.world; this.W = wild; this.herds = new Map(); this.view = null; this.quality = o.quality || 'high'; this.none = !!o.none; this.t = 0; this.M = new Float32Array(384); this.o = { x: 0, z: 0 }; this.loading = new Set(); this.boxes = []; }
  // whose country a square of it is: nobody's, mostly
  _herd(i, k, night) {
    const r = hash(i, k, 1); if (r > 0.42) return null; let q = hash(i, k, 2) * NAMES.reduce((s, n) => s + (KIND[n].night && !night ? 0 : KIND[n].odds), 0), name = NAMES[0]; for (const n of NAMES) { if (KIND[n].night && !night) continue; q -= KIND[n].odds; if (q <= 0) { name = n; break; } }
    const K = KIND[name], cx = (i + 0.25 + 0.5 * hash(i, k, 3)) * CELL, cz = (k + 0.25 + 0.5 * hash(i, k, 4)) * CELL; if (!this._wood(cx, cz)) return null; const n = Math.round(K.n[0] + (K.n[1] - K.n[0]) * hash(i, k, 5)), L = [];
    for (let j = 0; j < n; j++) { const a = hash(i, k, 10 + j) * TAU, d = 1.5 + 9 * hash(i, k, 40 + j) * (K.wide + 0.4), x = cx + Math.cos(a) * d * 1.6, z = cz + Math.sin(a) * d * 1.6; if (!this._free(x, z, K.wide + 0.3)) continue; const young = K.young && n > 2 && j === n - 1; L.push({ name, K, x, z, yaw: hash(i, k, 70 + j) * TAU, v: 0, cycle: hash(i, k, 90 + j), k: (young ? K.young : 0.9 + 0.2 * hash(i, k, 110 + j)) * (j === 0 ? 1.06 : 1), seed: hash(i, k, 130 + j), do: 'graze', until: 2 + 6 * hash(i, k, 150 + j), male: !young && (j === 0 || hash(i, k, 190 + j) < 0.3), S: { ...REST, trunk: { mouth: 0, reach: 0, up: 0, ground: 0 } }, tint: [0, 1, 2].map((c) => 0.86 + 0.24 * hash(i, k, 170 + j * 3 + c * 0)).concat([name === 'elephant' || name === 'boar' ? 0.35 : 0.05]), turn: 0, y: null, near: 0 }); }
    return L.length ? { name, x: cx, z: cz, L, seen: 0, i, k } : null;
  }
  _wood(x, z) { const o = (this._k ||= {}); const t = this.w.tileAt(x, z); if (!t?.ready) return false; const c = t.classAt(-x - t.E0, z - t.N0); if (c !== 3 && c !== 11) return false; return !this.W.patch.kind(x, z, o) || o.free > 0.9; }
  _free(x, z, r) { const L = this.w.collision.query(x - r, z - r, x + r, z + r, (this._q ||= [])); for (const c of L) { if (c.kind === 'none' || c.beast) continue; const dx = x - c.cx, dz = z - c.cz; if (Math.abs(dx * c.cos - dz * c.sin) < c.hx + r && Math.abs(dx * c.sin + dz * c.cos) < c.hz + r) return false; } return !this.w.inWater?.(x, z); }

  update(dt, f) {
    if (this.none || dt <= 0) return; const g = this.g, W = this.w, P = this.W.patch; this.t += dt; const night = (g.env?.state?.night || 0) > 0.5, car = g.onFoot?.active ? null : g.player?.state, px = f.x, pz = f.z, ps = Math.sqrt(f.vx * f.vx + f.vz * f.vz) || 0;
    // who lives round here: looked at twice a second
    if ((this.look = (this.look || 0) - dt) <= 0) {
      this.look = 0.5; const ci = Math.floor(px / CELL), ck = Math.floor(pz / CELL); let n = 0; for (const [key, q] of this.herds) { const h = q.h; if (h ? Math.hypot(h.x - px, h.z - pz) > GONE + 60 : Math.max(Math.abs(q.i - ci), Math.abs(q.k - ck)) > 2) { this.herds.delete(key); continue; } if (h) n += h.L.length; }
      for (let i = ci - 1; i <= ci + 1; i++) for (let k = ck - 1; k <= ck + 1; k++) { const key = i * 100003 + k; if (this.herds.has(key) || n > MOST) continue; const x = (i + 0.5) * CELL, z = (k + 0.5) * CELL, d = Math.hypot(x - px, z - pz); if (d > SEE + CELL * 0.5) continue; if (!W.tileAt(x, z)?.ready) continue; const h = this._herd(i, k, night); if (h && Math.hypot(h.x - px, h.z - pz) < 45 && this.t > 4) continue; /* (not out of nothing beside you) */ this.herds.set(key, { i, k, h }); if (h) { n += h.L.length; this._bring(h.name); } }
    }
    const V = this.view; if (!V) return; for (const b of this.boxes) { this.w.collision.remove(b); } this.boxes.length = 0; if (Math.abs(this.o.x - px) > 400 || Math.abs(this.o.z - pz) > 400) { this.o.x = Math.round(px); this.o.z = Math.round(pz); V.group.position.set(this.o.x, 0, this.o.z); V.group.updateMatrixWorld(true); }
    const cam = g.camera.position; V.begin(); const horn = this.horn; this.horn = false;
    for (const { h } of this.herds.values()) { if (!h || !V.rig(h.name)) continue; this._mind(h, dt, px, pz, ps, car, horn); for (const b of h.L) this._live(b, h, dt, px, pz, car, cam, V); } V.end();
  }
  _bring(name) { if (this.loading.has(name)) return; this.loading.add(name); this.view ||= new BeastView(this.g.scene, this.quality); this.view.load([name]).catch((e) => { console.error('[Beasts] ' + name + ': ' + e.message); }); if (!this.o.x && this.g.player) { const f = this.g.focusState; this.o.x = Math.round(f.x); this.o.z = Math.round(f.z); } this.view.group.position.set(this.o.x, 0, this.o.z); this.view.group.updateMatrixWorld(true); }

  // what the herd makes of it all
  _mind(h, dt, px, pz, ps, car, horn) {
    let near = 1e9; for (const b of h.L) { const d = b.near = Math.hypot(b.x - px, b.z - pz); if (d < near) near = d; } const K = h.L[0].K, loud = horn ? 2 : 1, F = K.fear * (car ? 0.65 + Math.min(1, ps / 6) * 0.6 : 0.5) * loud;
    if (K.bold) {
      // (face it, together; and elephants pushed too close: one of them comes)
      if (near < F * 1.5) { h.watch = 3; if (h.name === 'elephant' && near < 9 && (h.cross = (h.cross || 0) + dt * (ps > 1 || horn ? 1.6 : 0.4)) > 1.6 && !h.charge) { h.charge = 3.4; h.cross = -4; const b = h.L.reduce((a, c) => (c.k > a.k ? c : a)); b.do = 'charge'; b.until = 2.6; this._call(b, 'charge'); } } else h.cross = Math.max(0, (h.cross || 0) - dt * 0.3); h.watch = Math.max(0, (h.watch || 0) - dt); h.charge = Math.max(0, (h.charge || 0) - dt);
      if (near < 6 && ps > 3) for (const b of h.L) if (b.near < 9 && b.do !== 'charge') { b.do = 'flee'; b.until = 2.5; b.to = Math.atan2(b.x - px, b.z - pz) + (b.seed - 0.5); }
    } else if (near < F) { if (h.L[0].do !== 'flee') this._call(h.L[0], 'alarm'); const a = Math.atan2(h.x - px, h.z - pz); for (const b of h.L) if (b.do !== 'flee') { b.do = 'flee'; b.wait = b.seed * 0.35; b.until = 3.5 + 3 * b.seed; b.to = a + (b.seed - 0.5) * 0.9; } } else if (near < F * 1.9) h.watch = 1.5; else h.watch = Math.max(0, (h.watch || 0) - dt);
    // (and to each other, now and then)
    if ((h.say = (h.say ?? 6 + 40 * h.L[0].seed) - dt) <= 0) { h.say = 25 + 60 * Math.random(); if (near < 160) this._call(h.L[Math.floor(Math.random() * h.L.length)], h.watch > 0 ? 'warn' : 'call'); }
    // (moving on together, now and then; its middle goes with them)
    let x = 0, z = 0; for (const b of h.L) { x += b.x; z += b.z; } h.x += (x / h.L.length - h.x) * Math.min(1, dt); h.z += (z / h.L.length - h.z) * Math.min(1, dt); if ((h.move = (h.move ?? 12 + 20 * h.L[0].seed) - dt) <= 0) { h.move = 18 + 26 * Math.random(); const a = Math.random() * TAU, d = 10 + 22 * Math.random(), gx = h.x + Math.cos(a) * d, gz = h.z + Math.sin(a) * d; if (this._wood(gx, gz)) for (const b of h.L) if (b.do !== 'flee' && b.do !== 'charge') { b.do = 'walk'; b.gx = gx + (b.seed - 0.5) * 9; b.gz = gz + (b.k - 0.9) * 30; b.until = d / b.K.walk + 3; b.wait = b.seed * 2; } }
  }
  _call(b, what) { const A = this.g.audio, L = A?.listener; if (!A?.ctx || (this.g.settings.audio.master ?? 1) <= 0) return; const p = L?.position || this.g.camera.position, dx = b.x - p.x, dz = b.z - p.z, d = Math.sqrt(dx * dx + dz * dz), r = L?.right; wildVoice({ ctx: A.ctx, master: A.buses?.sfx }, b.name, what, d, r && d > 1 ? (dx * r.x + dz * r.z) / d : 0, b.k); }
  _live(b, h, dt, px, pz, car, cam, V) {
    const K = b.K, S = b.S, W = this.w; b.until -= dt; let want = 0, dir = b.yaw; const face = Math.atan2(px - b.x, pz - b.z), ease = (k, v, r = 3) => { S[k] += (v - S[k]) * Math.min(1, dt * r); };
    if (b.wait > 0) b.wait -= dt; else if (b.do === 'flee') { want = K.run * (0.75 + 0.25 * b.seed) * (b.k < 0.7 ? 0.85 : 1); dir = b.to; if (b.until <= 0) { b.do = 'stand'; b.until = 2 + 3 * b.seed; h.watch = 3; } } else if (b.do === 'charge') { dir = face; want = b.near > 7.5 ? K.run : 0; if (b.until <= 0) { b.do = 'back'; b.until = 3; } } else if (b.do === 'back') { dir = face + Math.PI; want = K.walk * 1.3; if (b.until <= 0) { b.do = 'graze'; b.until = 8; } } else if (b.do === 'walk') { const dx = b.gx - b.x, dz = b.gz - b.z; dir = Math.atan2(dx, dz); want = K.walk; if (b.until <= 0 || dx * dx + dz * dz < 2) { b.do = 'graze'; b.until = 6 + 12 * Math.random(); } } else if (b.until <= 0) { b.do = K.sits && Math.random() < K.sits ? 'sit' : Math.random() < 0.7 ? 'graze' : 'stand'; b.until = 5 + 12 * Math.random(); }
    const watch = h.watch > 0 && b.do !== 'flee' && b.do !== 'charge'; if (watch && K.bold && b.do !== 'back') { dir = face; want = 0; } else if (watch) want = 0;
    // round what's in its way
    if (want > 0) { const r = K.wide * b.k + 0.25, ahead = 0.8 + want * 0.35; for (let q = 0; q < 6; q++) { const a = dir + [0, 0.5, -0.5, 1, -1, 1.7][q]; if (this._free(b.x + Math.sin(a) * ahead, b.z + Math.cos(a) * ahead, r)) { dir = a; break; } if (q === 5) want *= 0.15; } }
    const d = turnTo(b.yaw, dir), step = clamp(d, -K.turn * dt * (1 + b.v / K.run), K.turn * dt * (1 + b.v / K.run)); b.yaw += step; b.turn += (clamp(step / dt / K.turn, -1, 1) - b.turn) * Math.min(1, dt * 4); if (Math.abs(d) > 1.4) want *= 0.4; b.v += clamp(want - b.v, -dt * K.run * 1.4, dt * K.run * 0.9);
    b.x += Math.sin(b.yaw) * b.v * dt; b.z += Math.cos(b.yaw) * b.v * dt;
    // (never under a car: it's aside in time)
    if (car && b.near < 5) { const c = Math.cos(car.yaw), s = Math.sin(car.yaw), dx = b.x - car.x, dz = b.z - car.z, u = dx * c - dz * s, w = dx * s + dz * c, hw = 1.05 + K.wide * b.k, hl = 2.2 + K.long * b.k; if (!K.bold && Math.abs(u) < hw && Math.abs(w) < hl) { const p = (hw - Math.abs(u)) * Math.sign(u || 1); b.x += c * p * Math.min(1, dt * 9); b.z -= s * p * Math.min(1, dt * 9); if (b.do !== 'flee') { b.do = 'flee'; b.wait = 0; b.until = 3; } b.to = car.yaw + Math.sign(u || 1) * 1.2; } }
    if (b.near > GONE) return; const y = W.groundHeight(b.x, b.z, b.y ?? undefined); b.y = b.y === null || Math.abs(y - b.y) > 1.5 ? y : b.y + (y - b.y) * Math.min(1, dt * 8); const L = K.long * b.k * 0.7;
    // solid, the big ones
    if (K.bold && b.near < 40 && this.g.world.collision) { const c = { kind: 'building', beast: b, cx: b.x, cz: b.z, hx: K.wide * b.k * 0.75, hz: K.long * b.k * 0.85, cos: Math.cos(b.yaw), sin: Math.sin(b.yaw), h: b.y + 2 * b.k, minX: 0, maxX: 0, minZ: 0, maxZ: 0, _q: 0 }; W.collision.add(c); this.boxes.push(c); }
    // ---- as it looks
    const R = V.rig(b.name), G = R.gait(b.v / Math.sqrt(b.k)); b.cycle = (b.cycle + b.v * dt / (G.stride * b.k)) % 1; S.t = this.t; S.seed = b.seed; S.speed = b.v / Math.sqrt(b.k); S.cycle = b.cycle; S.turn = b.turn; S.big = b.k < 0.7 ? 1.12 : 1; S.horn = b.male ? 1 : b.name === 'gaur' ? (b.k < 0.7 ? 0.35 : 0.85) : 0.02;
    ease('graze', b.do === 'graze' && !watch && b.v < 0.3 && !R.trunk ? 1 : 0, 1.6); ease('alert', watch || b.do === 'stand' ? 1 : 0); ease('look', watch ? clamp(turnTo(b.yaw, face), -1.2, 1.2) : 0.35 * Math.sin(this.t * 0.31 + b.seed * 40), 2.5); ease('sit', b.do === 'sit' && !watch ? 1 : 0, 2); ease('effort', b.v > K.walk * 2 ? 1 : 0, 0.7); ease('tail', b.do === 'flee' && b.name !== 'elephant' && b.name !== 'peafowl' ? 1 : 0, 4); ease('ears', (watch || b.do === 'charge') && b.name === 'elephant' ? 1 : watch ? 0.6 : 0, 4); ease('chew', b.do === 'stand' || b.do === 'graze' ? 0.7 : 0);
    if (R.trunk) { const T = S.trunk, q = (this.t * 0.16 + b.seed * 9) % 1, eat = b.do === 'graze' && !watch, k = Math.min(1, dt * 3); T.ground += ((eat && q < 0.4 ? 1 : 0) - T.ground) * k; T.mouth += ((eat && q > 0.45 && q < 0.72 ? 1 : 0) - T.mouth) * k; T.up += ((b.do === 'charge' ? 0.8 : 0) - T.up) * k; S.jaw += ((b.do === 'charge' ? 0.8 : 0) - S.jaw) * k; }
    if (b.near < 70) { const sn = Math.sin(b.yaw), cs = Math.cos(b.yaw), a = W.groundHeight(b.x + sn * L, b.z + cs * L, b.y), c = W.groundHeight(b.x - sn * L, b.z - cs * L, b.y); ease('slope', clamp(-(a - c) / (2 * L), -0.45, 0.45), 5); }
    const dc = Math.hypot(b.x - cam.x, b.z - cam.z); if (dc > SEE + 40) return; R.pose(S, this.M); V.add(b.name, this.M, b.x - this.o.x, b.y, b.z - this.o.z, b.yaw, b.k, V.level(dc, R.high), b.tint);
  }
}
