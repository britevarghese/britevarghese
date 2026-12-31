// Life on Kerala's water: country boats (vallam, the canopied kind) with their people, and speed boats out on a ride, moving about the
// backwaters and the harbour near the camera (the boats that carry passengers from jetty to jetty: water/Ferries.js). Each boat holds a heading, looks ahead for the shore and turns toward
// open water, bobs and rolls on the surface; boats far away are dropped and new ones put on open water nearby
// (ferries only where the channel is wide). Models: public/assets/models/props (tools/import-props.mjs).
import * as THREE from 'three';
import { AssetManager } from '../assets/AssetManager.js';
import { Near } from '../core/Near.js';
import { Riders } from '../traffic/Riders.js';
import { speedBoat, SPEED } from '../water/SpeedBoat.js';

const KINDS = {
  vallam: { file: 'props/boat_vallam.glb', speed: [1.2, 2.2], clear: 14, turn: 0.35, weight: 4, bob: 0.06 },
  canopy: { file: 'props/boat_canopy.glb', speed: [1.4, 2.6], clear: 18, turn: 0.3, weight: 3, bob: 0.05 },
  speed: { speed: [8, 12.5], clear: 34, turn: 0.42, weight: 1.6, bob: 0.02, max: 2 },
};
// who's aboard: [x, y (the seat), z, on their feet, in khaki]; the first is the one who steers
const ABOARD = { vallam: [[0, 0.42, -2.3], [0, 0.36, 1.2]], canopy: [[0, 0.42, -2.2], [0.3, 0.36, 0.2], [-0.3, 0.36, 0.2], [0, 0.36, 1.0]], speed: SPEED.seats.map(([x, y, z]) => [x, y + 0.05, z]) };
const MAX = 10, NEAR = 90, FAR = 700, DROP = 1000;

export class KeralaBoats {
  constructor(world, scene, assets) {
    this.world = world; this.scene = scene;
    this.models = {};
    this.boats = [];
    this.t = 0; this.R = Math.random;
    for (const [k, K] of Object.entries(KINDS)) { if (!K.file) continue;
      assets.loadGLTF('/assets/models/' + K.file, 1).then((g) => {
        // (some models ship glowing, mirror-metal or paper-white paint: real paint here, white at ~80%)
        g.scene.traverse((o) => { for (const m of [].concat(o.material || [])) { if (m.emissive) { m.emissive.setScalar(0); m.emissiveMap = null; } if (m.color) { const hi = Math.max(m.color.r, m.color.g, m.color.b); if (hi > 0.8) m.color.multiplyScalar(0.8 / hi); } if (m.metalness !== undefined) { m.metalness = Math.min(m.metalness, 0.3); m.roughness = Math.max(m.roughness ?? 1, 0.5); } } });
        this.models[k] = g.scene; { const q = new THREE.Box3().setFromObject(g.scene); g.scene.userData.hull = { wide: Math.max(0.4, (q.max.x - q.min.x) * 0.42), bow: q.max.z * 0.9, stern: -q.min.z * 0.92 }; }   // (half as wide as at the water, from its middle to the bow and the stern: renderer/Wake.js)
      }).catch(() => {});
    }
  }

  // open water at (x, z), clear for r metres round it
  _open(x, z, r) {
    const W = this.world;
    if (!W.inWater(x, z)) return false; const T = W.tileAt(x, z); if (T?._wpolys?.some((P) => { if (P.box[2] - P.box[0] > 130 || P.box[3] - P.box[1] > 130) return false; const e = -x - T.E0, n = z - T.N0; return e > P.box[0] && e < P.box[2] && n > P.box[1] && n < P.box[3]; })) return false;   /* (nor on a pond: one lay in a temple's) */
    for (let a = 0; a < 8; a++) { const t = a * Math.PI / 4; if (!W.inWater(x + Math.sin(t) * r, z + Math.cos(t) * r)) return false; }
    return true;
  }

  _surface(x, z) {
    const t = this.world.tileAt(x, z);
    return t?.ready ? t.waterTop(-x - t.E0, z - t.N0) : null;
  }

  update(dt, cam, wakes = null) {
    this.t += dt; if (!this.people) { this.nr = new Near(); this.people = new Riders(this.scene, this.nr, 40); } this.nr.at(cam.x, cam.z); this.people.begin();
    const R = this.R;
    // drop the far ones
    for (let i = this.boats.length - 1; i >= 0; i--) {
      const b = this.boats[i];
      if (Math.hypot(b.x - cam.x, b.z - cam.z) > DROP || b.y === null) { this.scene.remove(b.obj); this.boats.splice(i, 1); }
    }
    // a few tries a frame to put a new one on open water nearby
    if (this.boats.length < MAX) {
      for (let k = 0; k < 6; k++) {
        const kinds = Object.keys(KINDS).filter((n) => (this.models[n] || n === 'speed') && (!KINDS[n].max || this.boats.filter((b) => b.kind === n).length < KINDS[n].max));
        if (!kinds.length) break;
        let tot = 0; for (const n of kinds) tot += KINDS[n].weight;
        let r = R() * tot, kind = kinds[0];
        for (const n of kinds) { r -= KINDS[n].weight; if (r <= 0) { kind = n; break; } }
        const K = KINDS[kind], a = R() * Math.PI * 2, d = NEAR + R() * (FAR - NEAR);
        const x = cam.x + Math.sin(a) * d, z = cam.z + Math.cos(a) * d;
        if (!this._open(x, z, K.clear)) continue;
        if (this.boats.some((b) => Math.hypot(b.x - x, b.z - z) < 60)) continue;
        const y = this._surface(x, z);
        if (y === null) continue;
        const fast = kind === 'speed' ? speedBoat(Math.floor(R() * 5), R() < 0.4) : null, obj = fast ? fast.group : AssetManager.clone(this.models[kind]); if (fast) this.models.speed ||= { userData: { hull: { wide: SPEED.wide, bow: SPEED.bow, stern: SPEED.stern } } };
        if (!fast) obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        this.scene.add(obj);
        this.boats.push({ kind, obj, x, z, y, yaw: R() * Math.PI * 2, v: K.speed[0] + R() * (K.speed[1] - K.speed[0]), steer: 0, look: 0, ph: R() * 10, id: Math.floor(R() * 1e6), n: 1 + Math.round(R() * (ABOARD[kind].length - 1)), motor: fast?.motor, lean: 0 });
        break;
      }
    }
    // sail: look ahead for the shore, turn toward open water
    for (const b of this.boats) {
      const K = KINDS[b.kind];
      if ((b.look -= dt) <= 0) {
        b.look = 0.5;
        const ahead = 10 + b.v * 8 + K.clear;
        const clear = (yaw) => this._open(b.x + Math.sin(yaw) * ahead, b.z + Math.cos(yaw) * ahead, K.clear * 0.6);
        if (clear(b.yaw)) b.steer *= 0.5;
        else {
          b.steer = 0;
          for (const d of [0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, Math.PI]) if (clear(b.yaw + d)) { b.steer = Math.sign(d) || 1; break; }
          if (!b.steer) b.steer = 1;    // boxed in: come round
        }
      }
      b.yaw += b.steer * K.turn * dt;
      // slower while turning hard
      const v = b.v * (b.steer ? 0.6 : 1);
      const nx = b.x + Math.sin(b.yaw) * v * dt, nz = b.z + Math.cos(b.yaw) * v * dt;
      if (this.world.inWater(nx, nz)) { b.x = nx; b.z = nz; }
      const y = this._surface(b.x, b.z);
      if (y !== null) b.y = y; if (wakes && Math.abs(b.x - cam.x) < 170 && Math.abs(b.z - cam.z) < 170) { const H = this.models[b.kind].userData.hull; wakes.boat(b, b.x, b.y, b.z, b.yaw, v, H.wide, H.bow, H.stern, b.kind === 'speed' ? 0.7 : 0.2, dt); }
      const t = this.t + b.ph;
      b.obj.position.set(b.x, b.y + Math.sin(t * 1.3) * K.bob, b.z);
      b.obj.rotation.set(Math.sin(t * 1.1) * K.bob * 0.4, b.yaw, Math.sin(t * 0.9) * K.bob * 0.6 - b.steer * v * 0.004, 'YXZ');
      if (b.kind === 'speed') { b.lean += (-b.steer * 0.3 - b.lean) * Math.min(1, dt * 1.8); const p = Math.min(1, v / 9); b.obj.position.y += 0.18 * p + Math.abs(Math.sin(t * 3.1)) * 0.03 * p; b.obj.rotation.set(-0.055 * p - Math.abs(Math.sin(t * 3.1)) * 0.012, b.yaw, b.lean, 'YXZ'); if (b.motor) b.motor.rotation.y = -b.steer * 0.35; }
      const d = Math.hypot(b.x - cam.x, b.z - cam.z); if (d < 150) { b.obj.updateMatrixWorld(); const A = ABOARD[b.kind]; for (let i = 0; i < b.n; i++) this.people._one(b, b.obj.matrixWorld, i, A[i][0], A[i][1], A[i][2], false); }
    }
    this.people.end();
  }
}
