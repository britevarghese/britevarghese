// Grass you can see the blades of: a few thousand small tufts in a square round the player that moves with them, so
// the ground close by is rough growing grass and not a painted plane. (The trees' own tufts, KeralaTrees, are the tall
// clumps scattered per tile; this is the lawn between them.)
//
// The square is a grid of 3 m cells addressed round a torus: as the player moves, only the cells that came into it are
// filled again, a budget of them a frame. A cell's tufts are the same every time (hashed from the cell), stand only on
// ground that grows things - never a road or its verge, water, a building's footprint - on the terrain's height, and
// shrink to nothing toward the square's edge so none pops in. They take the ground's light (normals straight up),
// lean with a slow wind, and are one draw call.
import { inPorch } from './Porches.js';
import { inField } from '../air/Field.js';
import { opens } from '../world/Doorway.js';
import * as THREE from 'three';
import { C, TILE } from './KeralaTile.js';
import { cutoutTexture } from '../renderer/Textures.js';

const CELL = 3;
const POOL = 7;   // how far a street lamp's pool of light reaches (KeralaTile._lampPools)
// how thickly each kind of ground is grown over (0: bare)
const GROW = { [C.grass]: 1, [C.land]: 0.85, [C.scrub]: 0.9, [C.grove]: 0.7, [C.forest]: 0.6, [C.wetland]: 0.9, [C.religious]: 0.6, [C.town]: 0.7 };
const hash = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k + 1, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// blades fanning up from a root, dark at the foot and light at the tip, in greys (the tuft's own colour tints it)
function bladeTex() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d', { willReadFrequently: true }); g.scale(2, 2);
  let s = 977;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) {
    // (thinning and shorter toward the sides, so neighbouring tufts run into each other and none reads as a card)
    const u = (rnd() + rnd()) / 2 - 0.5, x0 = 64 + u * 112, lean = (rnd() - 0.5) * 44 + u * 26, h = (40 + rnd() * 86) * (1 - Math.abs(u) * 0.8), w = 2 + rnd() * 3.2;
    const tip = [x0 + lean, 128 - h], mid = [x0 + lean * 0.35, 128 - h * 0.55];
    const gr = g.createLinearGradient(0, 128, 0, 128 - h), l = 150 + rnd() * 90;
    gr.addColorStop(0, `rgb(${l * 0.6},${l * 0.62},${l * 0.52})`); gr.addColorStop(1, `rgb(${l},${l},${l * 0.92})`);
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(x0 - w, 128); g.quadraticCurveTo(mid[0] - w * 0.6, mid[1], tip[0], tip[1]); g.quadraticCurveTo(mid[0] + w * 0.6, mid[1], x0 + w, 128); g.fill();
  }
  return cutoutTexture(cv);
}

// a patch of sward 1.4 m across: two dozen small cards of blades standing about in it every way, taller in the middle, the
// root at the origin, every normal straight up
function tuftGeometry() {
  const pos = [], uv = [], nor = [], idx = [];
  let s = 4211; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 24; k++) {
    // (spread by the golden angle: no gaps, no rows)
    const r = Math.sqrt((k + 0.3) / 24) * 0.72, t = k * 2.39996 + rnd() * 0.5, x = Math.cos(t) * r, z = Math.sin(t) * r, a = t * 1.7 + rnd(), w = 0.09 + rnd() * 0.07, h = (0.19 - r * 0.1) * (0.6 + rnd() * 0.75);
    const cx = Math.cos(a) * w, cz = Math.sin(a) * w, o = k * 4, lx = (rnd() - 0.5) * 0.1, lz = (rnd() - 0.5) * 0.1, m = rnd() < 0.5;
    pos.push(x - cx, 0, z - cz, x + cx, 0, z + cz, x + cx + lx, h, z + cz + lz, x - cx + lx, h, z - cz + lz);
    uv.push(m ? 1 : 0, 0, m ? 0 : 1, 0, m ? 0 : 1, 1, m ? 1 : 0, 1);
    for (let i = 0; i < 4; i++) nor.push(0, 1, 0);
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _c = new THREE.Color();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export class GrassField {
  // look: the WebGPU renderer's node materials (NodeLook.js), when the game runs on it
  constructor(world, scene, preset, look = null) {
    this.world = world; this.scene = scene; this.look = look;
    this.U = { uCam: { value: new THREE.Vector3() }, uR: { value: 30 }, uT: { value: 0 }, uLamp: { value: 0 } };
    this.setPreset(preset);
  }

  // preset.grass: { r: the square's half-width in metres, k: tufts a cell } (absent: none)
  setPreset(p) {
    const cfg = p?.grass || null, key = cfg ? `${cfg.r}:${cfg.k}` : '';
    if (key === this.key) return;
    this.key = key;
    this.dispose();
    if (cfg) this._build(cfg.r, cfg.k);
  }

  _build(r, k) {
    const N = this.N = Math.max(4, Math.round((2 * r) / CELL)); this.K = k;
    const gpu = this.look ? this.look.grassMaterial((this.tex = bladeTex())) : null;
    if (gpu) this.U = gpu.U;
    this.U.uR.value = (N * CELL) / 2 - CELL;
    const U = this.U;
    const mat = this.mat = gpu ? gpu.mat : new THREE.MeshLambertMaterial({ map: (this.tex = bladeTex()), alphaTest: 0.45, side: THREE.DoubleSide });
    // (the node material has these written in already)
    if (!gpu) mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = 'uniform vec3 uCam; uniform float uR, uT; attribute float aLamp; varying float vLamp;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vLamp = aLamp * (0.45 + 0.55 * uv.y);
        { vec3 ip = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          // gone toward the square's edge; and the tips leaning with the wind, each tuft in its own time
          transformed *= 1.0 - smoothstep(uR * 0.7, uR, distance(ip.xz, uCam.xz));
          float w = sin(uT * 1.6 + ip.x * 0.61 + ip.z * 0.83) + 0.5 * sin(uT * 2.9 + ip.x * 1.7 - ip.z * 1.3);
          transformed.xz += vec2(0.035, 0.022) * w * uv.y; }`);
      // (lit as the ground is, from both sides of a card: the back face's normal isn't turned to face down)
      sh.fragmentShader = 'uniform float uLamp; varying float vLamp;\n' + sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal *= faceDirection;')
        // (a street lamp's light: its pool is a layer laid on the ground, and the tufts stood up through it black)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(2.6, 1.45, 0.55) * vLamp * uLamp;');
    };
    if (!gpu) { mat.customProgramCacheKey = () => 'klGrassField'; opens(mat, true); }   // (none on the floor of a house one goes in to)
    const mesh = this.mesh = new THREE.InstancedMesh((this.geo = tuftGeometry()), mat, N * N * k);
    mesh.name = 'grassField'; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, _c.setRGB(1, 1, 1)); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    // what each tuft gets of the street lamps' light; with its root before it for the node material (NodeLook.grassMaterial)
    this.root = new THREE.InstancedBufferAttribute(new Float32Array(N * N * k * (gpu ? 4 : 1)), gpu ? 4 : 1).setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute(gpu ? 'aRoot' : 'aLamp', this.root);
    for (let i = 0; i < N * N * k; i++) mesh.setMatrixAt(i, ZERO);
    this.held = new Int32Array(N * N * 2).fill(0x7fffffff);   // the world cell each slot holds (none yet)
    this.bare = new Uint8Array(N * N).fill(1);                // the slot's tufts all put away
    this.origin = null;
    this.scene.add(mesh);
  }

  // something was laid out within r of (x, z): the tufts there to be set again
  again(x, z, r) { const H = this.held; if (!H) return; for (let k = 0; k < H.length; k += 2) if (Math.abs((H[k] + 0.5) * CELL - x) < r + CELL && Math.abs((H[k + 1] + 0.5) * CELL - z) < r + CELL) H[k] = 0x7fffffff; }

  // slot (a, b)'s tufts put away
  _clear(a, b) {
    const base = (b * this.N + a) * this.K;
    for (let t = 0; t < this.K; t++) this.mesh.setMatrixAt(base + t, ZERO);
  }

  // the street lamps whose pool of light reaches the cell round x, z: [x, z, x, z...] (a pool lies a metre further out
  // over the road than its lamp's head)
  _lampsBy(x, z) {
    const W = this.world, out = this._lamps ||= [], T = this._lampT ||= [], far = POOL + CELL; out.length = T.length = 0;
    for (let q = 0; q < 4; q++) {
      const t = W.tileAt(x + (q & 1 ? far : -far), z + (q & 2 ? far : -far)), L = t?.lampHeads;
      if (!L || T.includes(t)) continue;
      T.push(t);
      for (let k = 0; k < L.length; k += 3) if (Math.abs(L[k] - x) < far && Math.abs(L[k + 2] - z) < far) out.push(L[k], L[k + 2]);
    }
    return out;
  }

  // slot (a, b)'s tufts for world cell (i, j); false (and nothing written) if its ground isn't built yet: to be tried
  // again
  _fill(a, b, i, j) {
    const W = this.world, mesh = this.mesh, K = this.K, base = (b * this.N + a) * K, O = this.origin;
    const x0 = i * CELL, z0 = j * CELL, cx = x0 + CELL / 2, cz = z0 + CELL / 2, tile = W.tileAt(cx, cz);
    // (where the map has no tile - the open sea, past its edge - there never will be any: bare, and done with)
    if (!tile && W.tileSet && !W.tileSet.has(W.key(Math.floor(-cx / TILE), Math.floor(cz / TILE)))) { this._clear(a, b); return true; }
    // (and the tiles beside it, where it's by an edge: whether a road runs there isn't known until they are)
    if (!tile?.ready || !W.groundKnown(cx, cz, 18) || (W.wild && !W.wild.knows(cx, cz))) return false;
    const near = this._lampsBy(cx, cz), R = this.root, wide = R.itemSize === 4;
    for (let t = 0; t < K; t++) {
      const x = x0 + hash(i, j, t * 5) * CELL, z = z0 + hash(i, j, t * 5 + 1) * CELL;
      const T = W.tileAt(x, z);
      const grow = T?.ready ? GROW[T.classAt(-x - T.E0, z - T.N0)] || 0 : 0;
      // (2.4 m clear of the carriageway: its verge, kerb and drain are earth and stone)
      if (hash(i, j, t * 5 + 2) >= grow || !W.offCarriageway(x, z, 2.4) || (T.rails?.runs.length && T.rails.near(-x - T.E0, z - T.N0, 3.4)) || inField(x, z, 1) || (W.yards.length && W.yardGap(x, z) < 0.15) || T.wor?.within(x, z, 0.4) || T.sta?.at(x, z, 0.4) || T.lan?.near(-x - T.E0, z - T.N0, 0) || T.gro?.at(x, z, 0.3) || (T._porch && inPorch(T, -x - T.E0, z - T.N0, 0.1, true)) || T.riv?.within(x, z, 0.6) || (W.trains?.st.size && W.trains.floorAt(x, z, 1e4) > -1e8)) {   // (nor between the rails, nor on an airfield)
        mesh.setMatrixAt(base + t, ZERO); continue; }
      const h = hash(i, j, t * 5 + 3), sc = 0.7 + h * 0.6;
      _p.set(x - O.x, W.groundHeight(x, z) - 0.02, z - O.z);
      _q.setFromAxisAngle(_up, hash(i, j, t * 5 + 4) * Math.PI * 2);
      _m.compose(_p, _q, _s.set(sc, sc * (0.8 + hash(j, i, t) * 0.7), sc));
      mesh.setMatrixAt(base + t, _m);
      let lit = 0;
      for (let q = 0; q < near.length; q += 2) lit += Math.max(0, 1 - Math.hypot(near[q] - x, near[q + 1] - z) / POOL) ** 1.3;
      if (wide) R.setXYZW(base + t, _p.x, _p.y, _p.z, lit); else R.setX(base + t, lit);
      // a plant's own green, drier here and lusher there in drifts some metres across
      const dr = 0.5 + 0.5 * Math.sin(x * 0.043 + Math.sin(z * 0.031) * 2.1) * Math.cos(z * 0.037 + 1.3), v = 0.8 + h * 0.35;
      // (and one in nine gone to straw)
      if (hash(j, t, i) < 0.11) mesh.setColorAt(base + t, _c.setRGB(0.42 * v, 0.36 * v, 0.17 * v));
      else mesh.setColorAt(base + t, _c.setRGB((0.17 + 0.16 * dr) * v, (0.27 + 0.09 * dr) * v, (0.065 + 0.035 * dr) * v));
    }
    return true;
  }

  update(dt, focus) {
    const mesh = this.mesh;
    if (!mesh) return;
    this.U.uT.value = (this.U.uT.value + dt) % 1000;
    this.U.uCam.value.set(focus.x, 0, focus.z);
    this.U.uLamp.value = this.world.M?.klLampPool?.opacity || 0;
    // positions are kept near an origin of their own (world coordinates here run to 1e5 m: a float's 8 mm)
    if (!this.origin || Math.abs(focus.x - this.origin.x) > 1500 || Math.abs(focus.z - this.origin.z) > 1500) {
      this.origin = { x: Math.round(focus.x), z: Math.round(focus.z) };
      mesh.position.set(this.origin.x, 0, this.origin.z); mesh.updateMatrixWorld();
      this.held.fill(0x7fffffff); this.wait = 0;
    }
    // the cell the square is centred on: moved on only once the player is a little way into the next (stood on the
    // line between two, the least sway sent a row of cells out and brought it back, a buffer to the GPU each time)
    const fx = focus.x / CELL, fz = focus.z / CELL;
    if (this.gi === undefined || fx < this.gi - 0.15 || fx >= this.gi + 1.15) this.gi = Math.floor(fx);
    if (this.gj === undefined || fz < this.gj - 0.15 || fz >= this.gj + 1.15) this.gj = Math.floor(fz);
    const N = this.N, ci = this.gi - (N >> 1), cj = this.gj - (N >> 1);
    // (nothing to do while the player stays in the same cell with the square full; and where some of it waits on
    // ground still being built, a look every quarter of a second, not every frame)
    if (ci === this.ci && cj === this.cj && (this.wait = (this.wait || 0) - dt) > 0) return;
    this.ci = ci; this.cj = cj;
    let budget = Math.max(12, Math.round(420 / this.K)), filled = false, changed = false, pending = false;   // (tufts a frame, whatever their number a cell)
    const at = this.touched ||= []; at.length = 0;   // (the slots written this time)
    const H = this.held, B = this.bare;
    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) {
      // the world cell this slot stands for now: the one in [ci, ci + N) that is a (mod N)
      const i = ci + ((((a - ci) % N) + N) % N), j = cj + ((((b - cj) % N) + N) % N), k = b * N + a, s = k * 2;
      if (H[s] === i && H[s + 1] === j) continue;
      if (budget <= 0) { pending = true; continue; }
      if (this._fill(a, b, i, j)) { H[s] = i; H[s + 1] = j; B[k] = 0; budget--; filled = changed = true; at.push(k); continue; }
      // not yet: the cell it held before is out of the square, so those tufts are put away (once)
      pending = true; H[s] = 0x7fffffff;
      if (!B[k]) { this._clear(a, b); B[k] = 1; changed = true; at.push(k); }
    }
    this.pending = pending;
    this.wait = !pending ? 0.5 : filled ? 0 : 0.25;
    if (!changed) return;
    // (only the slots written go to the GPU, neighbours together: the whole square is over half a megabyte)
    const send = (A) => {
      const n = this.K * A.itemSize;
      for (let q = 0; q < at.length;) { let e = q + 1; while (e < at.length && at[e] === at[e - 1] + 1) e++; A.addUpdateRange(at[q] * n, (e - q) * n); q = e; }
      A.needsUpdate = true;
    };
    send(mesh.instanceMatrix); if (filled) { send(mesh.instanceColor); send(this.root); }
  }

  dispose() {
    if (!this.mesh) return;
    this.mesh.removeFromParent();
    this.geo.dispose(); this.mat.dispose(); this.tex.dispose(); this.mesh.dispose?.();
    this.mesh = null;
  }
}
