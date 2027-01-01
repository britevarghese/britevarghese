// Effects: pooled GPU-friendly particles (instanced camera-facing quads) for tire smoke, dust,
// sparks, rain splashes, engine smoke; plus a ring-buffer tire-mark mesh. No per-particle objects.
import * as THREE from 'three';
import { smokePuff, radialGlow, skidTex } from './Textures.js';
import { clamp } from '../core/util.js';
import { Near } from '../core/Near.js';
import { Puffs, Bits } from './Spray.js';
import { Tracks } from './Tracks.js';

const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

// Smoke uses age buckets (4 materials with decreasing opacity) so every particle fades without
// custom shaders — keeps the system compatible with both WebGL2 and WebGPU renderers.
class SmokePool {
  constructor(scene, max, color, blending = THREE.NormalBlending) {
    this.max = max;
    this.parts = [];
    this.buckets = [];
    const geo = new THREE.PlaneGeometry(1, 1);
    const ops = [0.3, 0.2, 0.12, 0.05];
    this.baseColor = new THREE.Color(color);
    this.mats = [];
    for (const o of ops) {
      const mat = new THREE.MeshBasicMaterial({ map: smokePuff(), color, transparent: true, opacity: o, depthWrite: false, blending, fog: true });
      this.mats.push(mat);
      const mesh = new THREE.InstancedMesh(geo, mat, max);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
      mesh.frustumCulled = false; mesh.count = 0; mesh.renderOrder = 6;
      scene.add((this.near ||= new Near()).add(mesh));
      this.buckets.push(mesh);
    }
  }
  emit(x, y, z, vx, vy, vz, size, life, grow = 2.5, tint = 1) {
    if (this.parts.length >= this.max) this.parts.shift();
    this.parts.push({ x, y, z, vx, vy, vz, size, life, age: 0, grow, rot: Math.random() * 6.28, tint });
  }
  update(dt, camera) {
    const counts = [0, 0, 0, 0];
    this.near.at(camera.position.x, camera.position.z);
    const q = camera.quaternion;
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.age += dt;
      if (p.age >= p.life) { this.parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.vx *= 1 - dt * 1.5; p.vz *= 1 - dt * 1.5; p.vy = p.vy * (1 - dt) + dt * 0.4;
      const t = p.age / p.life;
      const b = Math.min(3, Math.floor(t * 4));
      const mesh = this.buckets[b];
      if (counts[b] >= this.max) continue;
      const s = p.size * (1 + t * p.grow);
      _m.compose(_p.set(p.x, p.y, p.z), q, _s.set(s, s, s));
      mesh.setMatrixAt(counts[b], _m);
      mesh.setColorAt(counts[b], _c.setScalar(p.tint));
      counts[b]++;
    }
    this.buckets.forEach((m, i) => { m.count = counts[i]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; });
  }
  get count() { return this.parts.length; }
  // unlit particles: match the scene's light level (bright grey smoke glowing at night looks fake)
  setLight(k) { for (const m of this.mats) m.color.copy(this.baseColor).multiplyScalar(k); }
}

// Additive sparks: color fades to black = invisible, single draw call.
class SparkPool {
  constructor(scene, max) {
    this.max = max; this.parts = [];
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshBasicMaterial({ map: radialGlow('rgba(255,240,200,1)', 'rgba(255,160,60,0.6)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = 7;
    this.near = new Near(); scene.add(this.near.add(this.mesh));
  }
  emit(x, y, z, vx, vy, vz, life = 0.5, size = 0.12, color = 0xffc070) {
    if (this.parts.length >= this.max) this.parts.shift();
    this.parts.push({ x, y, z, vx, vy, vz, life, age: 0, size, color, floor: this.ground ? this.ground(x, z, y) + 0.05 : 0.05 });
  }
  update(dt, camera) {
    let n = 0;
    this.near.at(camera.position.x, camera.position.z);
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.age += dt;
      if (p.age >= p.life) { this.parts.splice(i, 1); continue; }
      p.vy -= 9.8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < p.floor) { p.y = p.floor; p.vy *= -0.4; p.vx *= 0.7; p.vz *= 0.7; }
      const k = 1 - p.age / p.life;
      _m.compose(_p.set(p.x, p.y, p.z), camera.quaternion, _s.set(p.size * (0.6 + k), p.size * (0.6 + k), 1));
      this.mesh.setMatrixAt(n, _m);
      this.mesh.setColorAt(n, _c.setHex(p.color).multiplyScalar(k * 2.2));
      n++;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

// Tire marks: a ring buffer of quads, extended while a wheel is sliding.
class SkidMarks {
  constructor(scene, maxQuads = 3000) {
    this.max = maxQuads;
    const pos = new Float32Array(maxQuads * 4 * 3);
    const uv = new Float32Array(maxQuads * 4 * 2);
    const col = new Float32Array(maxQuads * 4 * 4);
    const idx = new Uint32Array(maxQuads * 6);
    for (let i = 0; i < maxQuads; i++) {
      idx.set([i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3], i * 6);
      uv.set([0, 0, 1, 0, 0, 1, 1, 1], i * 8);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    const mat = new THREE.MeshBasicMaterial({ map: skidTex(), vertexColors: true, transparent: true, depthWrite: false, color: 0x000000, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    mat.color.setRGB(0.02, 0.02, 0.02);
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
    scene.add(this.mesh);
    this.next = 0;
    this.last = new Map(); // wheelKey -> {l:[x,y,z], r:[x,y,z]}
  }
  add(key, x, y, z, dirX, dirZ, width, intensity) {
    const prev = this.last.get(key);
    // the mark runs along the tire's actual path (in a drift that's far from the car's heading)
    if (prev) { const mx = x - prev.cx, mz = z - prev.cz, d = Math.hypot(mx, mz); if (d > 0.05) { dirX = mx / d; dirZ = mz / d; } }
    const nx = -dirZ * width / 2, nz = dirX * width / 2;
    const l = [x + nx, y, z + nz], r = [x - nx, y, z - nz];
    if (prev && Math.hypot(prev.cx - x, prev.cz - z) < 4) {
      if (Math.hypot(prev.cx - x, prev.cz - z) < 0.35) return;
      const i = this.next;
      const pos = this.mesh.geometry.attributes.position, col = this.mesh.geometry.attributes.color;
      // (from an origin near by, the marks already there moved with it: see core/Near.js)
      const O = this.mesh.position;
      if (Math.abs(x - O.x) > 1500 || Math.abs(z - O.z) > 1500) {
        const ox = Math.round(x), oz = Math.round(z), a = pos.array; for (let k = 0; k < a.length; k += 3) { a[k] += O.x - ox; a[k + 2] += O.z - oz; }
        O.set(ox, 0, oz);
      }
      let o = i * 12; for (const c of [prev.l, prev.r, l, r]) { pos.array[o++] = c[0] - O.x; pos.array[o++] = c[1]; pos.array[o++] = c[2] - O.z; }
      const a0 = prev.a, a1 = clamp(intensity, 0, 1) * 0.92;
      col.array.set([1, 1, 1, a0, 1, 1, 1, a0, 1, 1, 1, a1, 1, 1, 1, a1], i * 16);
      pos.needsUpdate = true; col.needsUpdate = true;
      pos.clearUpdateRanges?.(); col.clearUpdateRanges?.();
      this.next = (this.next + 1) % this.max;
      this.last.set(key, { l, r, a: a1, cx: x, cz: z });
    } else this.last.set(key, { l, r, a: clamp(intensity, 0, 1) * 0.92, cx: x, cz: z });
  }
  lift(key) { this.last.delete(key); }
}

export class Effects {
  // gl: whether the renderer takes shaders written as text (WebGL); otherwise the plain clouds
  constructor(scene, preset, gl = true) {
    this.preset = preset; this.gl = gl;
    const k = preset.particles, pool = (n, col, o) => (gl ? new Puffs(scene, n, col, o) : new SmokePool(scene, n, col));
    this.smoke = pool(Math.floor(260 * k) + 40, 0xd8dce0, { opacity: 0.3 });
    this.dust = pool(Math.floor(420 * k) + 60, gl ? 0xb59a80 : 0x8a7a66, { opacity: 0.27, rise: 0.22, drag: 1.15, thin: 0.9 });
    this.mist = gl ? new Puffs(scene, Math.floor(420 * k) + 60, 0xe4eaee, { opacity: 0.19, rise: -0.35, drag: 1.7, thin: 0.9 }) : this.smoke;
    this.dark = pool(Math.floor(80 * k) + 20, 0x202020, { opacity: 0.4, rise: 0.7 });
    this.bits = new Bits(scene, Math.floor(160 * k) + 20); this.tracks = gl ? new Tracks(scene, Math.floor(2600 * Math.max(0.35, k))) : null;
    this.sparks = new SparkPool(scene, Math.floor(220 * k) + 30);
    this.splash = new SparkPool(scene, Math.floor(160 * k) + 20);
    this.skids = new SkidMarks(scene, Math.floor(2500 * Math.max(0.5, k)));
    this.steam = pool(Math.floor(110 * k) + 20, 0xe8ecf0, { opacity: 0.26 });
    this.steamSources = [];
    this.scale = k;
  }

  // the height of the ground, for whatever rises from it, falls on it or bounces off it
  setGround(f) { this.ground = this.sparks.ground = this.splash.ground = this.bits.ground = f; for (const P of [this.smoke, this.dust, this.dark, this.steam, this.mist]) if (P) P.ground = f; }

  // manholes that vent steam (city atmosphere); picked once from the planner's props
  setSteamSources(list) { this.steamSources = list; this._steamT = 0; }

  ambient(dt, camPos, env) {
    if (!this.steamSources.length || dt <= 0) return;
    const rate = (0.35 + (env?.night || 0) * 0.65) * (1 + (env?.rain || 0) * 0.6) * this.scale;
    for (const v of this.steamSources) {
      const d = Math.hypot(v.x - camPos.x, v.z - camPos.z);
      if (d > 120) continue;
      if (Math.random() < dt * 6 * rate) {
        const r = () => Math.random() - 0.5;
        this.steam.emit(v.x + r() * 0.5, (v.y || 0) + 0.15, v.z + r() * 0.5, r() * 0.4, 0.9 + Math.random() * 0.8, r() * 0.4, 0.7 + Math.random() * 0.4, 3.5 + Math.random() * 1.5, 3.2, 1);
      }
    }
  }

  // tire smoke / marks for a vehicle this frame
  vehicle(v, dt, env) {
    const s = v.state, p = v.p;
    const slide = s.drifting || (s.handbrake > 0 && Math.abs(s.speed) > 5) || v.physics.lastWheelspin > 0.25 || (s.brake > 0.8 && Math.abs(s.speed) > 20 && s.onGround);
    const intensity = s.drifting ? clamp(s.slip * 2.5, 0.55, 1) : v.physics.lastWheelspin > 0.25 ? v.physics.lastWheelspin : 0.6;
    const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
    const wet = env?.wetness || 0;
    const speed = Math.hypot(s.vx, s.vz);
    // (where the wheels are, and at the road's height there: at sea level, as it was, all the smoke, dust and spray of a
    // drive in Kerala was under the ground)
    const P = v.physics, H = P.hubs, soft = !!P.world?.layout?.offRoad?.(s.x, s.z);
    for (let i = 0; i < H.length; i++) {
      const key = v.id + ':' + i;
      const [wx, wz] = P.corners[i], wy = P.groundH[i] || 0;
      const front = H[i].f > 0;
      // fronts only scrub visibly when the car is well sideways
      const marks = front ? s.drifting && s.slip > 0.3 && speed > 6 : slide && speed > 3;
      if (marks && s.onGround) {
        const onRoad = !soft;
        this.skids.add(key, wx, wy + 0.02, wz, sn, cs, 0.26, intensity * (front ? 0.45 : 1) * (1 - wet * 0.6));
        // (rubber smokes on dry tar only: pulling away in the rain the car was gone in a white wall of it)
        if (!front && Math.random() < dt * 30 * this.scale * Math.max(0, 1 - wet * 2.2)) {
          const pool = onRoad ? this.smoke : this.dust;
          pool.emit(wx + (Math.random() - 0.5) * 0.3, wy + 0.3, wz + (Math.random() - 0.5) * 0.3, -s.vx * 0.12 + (Math.random() - 0.5), 0.5 + Math.random() * 0.5, -s.vz * 0.12 + (Math.random() - 0.5), 0.7 + intensity * 0.6, 1.3 + intensity * 1.0, 2.3, wet > 0.5 ? 0.8 : 1);
        }
      } else this.skids.lift(key);
      const S = P.softW?.[i] ?? (soft ? 1 : 0), slip = Math.max(slide && !front ? intensity : 0, P.lastWheelspin > 0.15 && !front ? P.lastWheelspin : 0);
      if (this.gl) { this._wheel(key, wx, wy, wz, s, speed, S, wet, slip, env?.rain || 0, sn, cs, dt, H[i].l, front); continue; }
      // dust off a dry verge or a dirt road
      if (!front && soft && wet < 0.3 && speed > 5 && s.onGround && Math.random() < dt * (4 + speed) * this.scale) {
        this.dust.emit(wx + (Math.random() - 0.5) * 0.3, wy + 0.15, wz + (Math.random() - 0.5) * 0.3, -s.vx * 0.05 + (Math.random() - 0.5), 0.5 + Math.random() * 0.7, -s.vz * 0.05 + (Math.random() - 0.5), 0.5 + speed * 0.03, 1.1, 2.6, 0.9 + Math.random() * 0.2);
      }
      // rain spray behind tires
      if (!front && wet > 0.4 && speed > 12 && s.onGround && Math.random() < dt * 30 * this.scale) {
        this.smoke.emit(wx, wy + 0.3, wz, -s.vx * 0.2, 0.8, -s.vz * 0.2, 0.6, 0.6, 3, 0.9);
      }
    }
    // damaged engine smoke
    if (s.damage > 0.55 && Math.random() < dt * 12 * this.scale) {
      this.dark.emit(s.x + sn * p.length * 0.35, s.y + 1.0, s.z + cs * p.length * 0.35, s.vx * 0.5, 1.5, s.vz * 0.5, 0.6, 2, 3, 1);
    }
  }

  // One wheel, where it is: what it throws up and what it leaves behind. S: how soft it is there (0 tar, 0.75 an earth road, 1 open ground)
  _wheel(key, x, y, z, s, speed, S, wet, slip, rain, sn, cs, dt, side, front) {
    const R = Math.random, r = () => R() - 0.5, v = Math.min(1, speed / 22), K = this.scale, on = s.onGround, back = s.speed < 0 ? 1 : -1;
    if (S > 0.3 && on && (speed > 0.6 || slip > 0.2)) this.tracks?.add(key, x, y, z, 0.2, S, wet, slip, front); else this.tracks?.lift(key);
    if (!on || (speed < 2 && slip < 0.2)) return; const go = (rate) => { let n = rate * dt * K; n = Math.floor(n) + (R() < n % 1 ? 1 : 0); return Math.min(6, n); };
    // dry earth: a cloud that hangs behind the car; and a trace of it off any road's dusty edge
    const dry = Math.max(0, 1 - wet * 1.6);
    for (let n = go(dry * S * (S > 0.9 ? 0.45 : 1) * (5 + 34 * v + 46 * slip)); n > 0; n--) this.dust.emit(x + r() * 0.35, y + 0.14 + R() * 0.12, z + r() * 0.35, s.vx * 0.16 + sn * back * 1.3 + r() * 1.3, 0.35 + R() * 0.9 * (0.5 + v), s.vz * 0.16 + cs * back * 1.3 + r() * 1.3, 0.34 + 0.3 * v + 0.3 * slip, 1.7 + R() * 1.6, 3.6 + 2.6 * v, 0.75 + 0.5 * R());
    // pebbles, and in the wet clods of mud, off a wheel that digs
    for (let n = go(S * (slip * 34 + v * (wet > 0.35 ? 15 : 3.5))); n > 0; n--) { const h = 1.2 + R() * 3.4 * (0.4 + slip + v * 0.6), b = -(0.12 + 0.3 * R()); this.bits.emit(x, y + 0.12, z, s.vx * 0.35 + sn * back * (1.5 + 3 * R() * (slip + v)) + r() * 2 + s.vx * b, h, s.vz * 0.35 + cs * back * (1.5 + 3 * R() * (slip + v)) + r() * 2 + s.vz * b, wet > 0.35 ? 0.012 + 0.03 * R() * R() : 0.008 + 0.014 * R(), 1.1 + R() * 1.4, wet > 0.35 ? [0x3a1d10, 0x4a2814, 0x2c170d][Math.floor(R() * 3)] : [0x7a4a2c, 0x8b6a4c, 0x5f3520][Math.floor(R() * 3)]); }
    // wet tar: the fine spray that hangs behind it, thicker with the square of the speed, and the drops thrown out aside
    if (S < 0.5 && wet > 0.25 && speed > 5) { const q = wet * (v * v + slip * 0.12); for (let n = go(q * 44); n > 0; n--) this.mist.emit(x + r() * 0.3, y + 0.1 + R() * 0.16, z + r() * 0.3, s.vx * 0.42 + r() * 1.6 + cs * side * 0.6, 0.8 + R() * 1.5, s.vz * 0.42 + r() * 1.6 - sn * side * 0.6, 0.3 + 0.5 * v, 0.5 + R() * 0.7, 2.6, 0.5 + 0.5 * R()); for (let n = go(q * 40); n > 0; n--) this.splash.emit(x, y + 0.08, z, s.vx * 0.5 + r() * 3 + cs * side * 2.6, 1 + R() * 2.2, s.vz * 0.5 + r() * 3 - sn * side * 2.6, 0.32, 0.03, 0x55606a); }
  }
  // The others' wheels, near by: the spray behind a lorry in the rain, the dust a bus draws off the edge of the road
  traffic(list, cam, dt, env) {
    if (!this.gl || dt <= 0) return; const wet = env?.wetness || 0, R = Math.random, K = this.scale; for (let i = 0; i < list.length; i++) {
      const c = list[i], v = c.v || 0; if (v < 6 || c.parked) continue; const dx = c.x - cam.x, dz = c.z - cam.z, d = dx * dx + dz * dz; if (d > 4200) continue; const L = c.spec?.length || (c.half || 2.2) * 2, big = L > 6.5 ? 2.2 : c.spec?.bike ? 0.35 : 1, q = Math.min(1, v / 20), sn = Math.sin(c.yaw), cs = Math.cos(c.yaw), b = -(L / 2 - 0.7);
      if (wet > 0.25) { let n = wet * q * q * 26 * big * dt * K; n = Math.floor(n) + (R() < n % 1 ? 1 : 0); for (; n > 0; n--) { const w = (R() - 0.5) * 1.5, y = c.y + 0.2; this.mist.emit(c.x + sn * b + cs * w, y, c.z + cs * b - sn * w, sn * v * 0.42 + (R() - 0.5) * 1.5, 0.7 + R() * 1.3, cs * v * 0.42 + (R() - 0.5) * 1.5, 0.45 + 0.4 * big * q, 0.6 + R() * 0.8, 2.6, 0.6 + 0.5 * R()); } }
      else if (big > 2 || R() < 0.3) { let n = (big > 2 ? 9 : 2.5) * q * dt * K; if (R() < n) { const w = R() < 0.7 ? 1 : -1; this.dust.emit(c.x + sn * b + cs * w, c.y + 0.12, c.z + cs * b - sn * w, sn * v * 0.25, 0.4 + R() * 0.4, cs * v * 0.25, 0.4 * Math.min(1.5, big), 1.6 + R(), 4, 0.35 + 0.2 * R()); } }
    }
  }

  // (y: above the ground there)
  impact(x, y, z, nx, nz, strength, vx = 0, vz = 0) {
    if (this.ground) y += this.ground(x, z);
    const n = Math.floor((6 + strength * 30) * this.scale) + 2;
    for (let i = 0; i < n; i++) {
      const sp = 3 + Math.random() * 8 * strength;
      this.sparks.emit(x, y, z, nx * sp + (Math.random() - 0.5) * 6 + vx * 0.3, 1 + Math.random() * 4, nz * sp + (Math.random() - 0.5) * 6 + vz * 0.3, 0.3 + Math.random() * 0.5);
    }
    if (strength > 0.3) this.dust.emit(x, y, z, nx, 0.6, nz, 1.2, 1.2, 2);
  }

  landing(x, y, z, strength) {
    for (let i = 0; i < 6 * this.scale + 2; i++) this.dust.emit(x + (Math.random() - 0.5) * 2, y + 0.2, z + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, 0.5, (Math.random() - 0.5) * 3, 1 + strength, 1.4, 2.5);
  }

  rainSplashes(dt, camPos, rain) {
    if (rain < 0.2) return;
    const n = Math.floor(dt * 160 * rain * this.scale);
    for (let i = 0; i < n; i++) {
      const x = camPos.x + (Math.random() - 0.5) * 30, z = camPos.z + (Math.random() - 0.5) * 30;
      this.splash.emit(x, (this.ground ? this.ground(x, z, camPos.y) : 0) + 0.05, z, (Math.random() - 0.5) * 0.6, 0.8 + Math.random(), (Math.random() - 0.5) * 0.6, 0.18, 0.05, 0x8090a0);
    }
  }

  // by the light as it is: the sun's, the sky's (Environment)
  setAir(E) { if (!this.gl) return; const s = E.sun, h = E.hemi, d = E.sunDirNow, n = E.state.night || 0; for (const p of [this.smoke, this.dust, this.mist, this.dark, this.steam]) p.light(s.color, E.state.sunK > 0 ? s.intensity : 0, h.color, h.intensity, d, n); this.tracks?.air(E); }
  setLight(night) {
    const k = 1 - night * 0.62;
    this.smoke.setLight(k); this.dust.setLight(k); this.dark.setLight(1); this.steam.setLight(k * 0.9);
  }

  update(dt, camera) {
    this.smoke.update(dt, camera); this.dust.update(dt, camera); this.dark.update(dt, camera); this.steam.update(dt, camera); if (this.mist !== this.smoke) this.mist.update(dt, camera); this.bits.update(dt, camera);
    this.sparks.update(dt, camera); this.splash.update(dt, camera);
  }
  get particleCount() { return this.smoke.count + this.dust.count + this.dark.count + this.sparks.parts.length + this.splash.parts.length; }
}
