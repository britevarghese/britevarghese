// The ground near the truck as the tyres press it, moved on the graphics card (render/Terrain.js draws by it): a picture of the heights of the skin
// of soft ground (world/MudSkin.js) for SPAN metres about the truck, a pixel to a cell, 12.5 cm: how far the ground there is pressed down (m), less than
// nothing where the mud a tyre pushed out is piled up beside its rut. The terrain's vertices go down and up by it, its light is worked out from it pixel by
// pixel, and its shadow is cast by it, so a rut is there in the frame the tyre makes it, whatever the ground's own points were when its patch was made. A
// patch used to be made anew on the processor for that, two a frame, at 25 cm: the ruts came in late, and as soft dips.
//
// It is TILE m squares of the world, K by K of them, laid in the picture by where they are (a square's place is its index mod K, so the picture wraps
// round): driving on, those left behind are written over with the ones ahead. Only the cells that changed are sent, a few hundred a frame, on every graphics level.
import * as THREE from 'three';
import { SKIN_CELL, SKIN_SPAN, SKIN_N } from '../world/MudSkin.js';

const TILE = SKIN_SPAN, N = SKIN_N, K = 4, SIDE = N * K, SPAN = TILE * K;
/** The uniforms the terrains share: the picture, the part of the world it holds (x0, z0, x1, z1). */
export const MUD_UNIFORMS = { uMud: { value: null }, uMudWin: { value: new THREE.Vector4(0, 0, 0, 0) } };
/**
 * GLSL: how far inside the picture a point of the world is (0 to 1, easing in over its outermost metres), what it holds there, and the ground's slope by it
 * (m a metre, along x and z: what is added to the ground's own).
 */
export const MUD_GLSL = `
uniform highp sampler2D uMud;
uniform vec4 uMudWin;
float mudIn(vec2 p) { vec2 a = p - uMudWin.xy, b = uMudWin.zw - p; return smoothstep(0.3, 2.5, min(min(a.x, a.y), min(b.x, b.y))); }
float mudAt(vec2 p) { return textureLod(uMud, p / ${SPAN.toFixed(1)}, 0.0).r; }
// (and the mean of what lies round it, half a cell to every side: a point of the ground between two cells of a rut's wall took one or the other)
float mudSoft(vec2 p) { const float e = ${(SKIN_CELL / 2).toFixed(4)}; return 0.25 * (mudAt(p + vec2(e, e)) + mudAt(p + vec2(-e, e)) + mudAt(p + vec2(e, -e)) + mudAt(p - vec2(e, e))); }
// (by the eight about it: by two either way, a wall lying across the cells at a slant was lit in scallops)
vec2 mudSlope(vec2 p) {
  const float e = 0.11; float a = mudAt(p + vec2(-e, -e)), b = mudAt(p + vec2(0.0, -e)), c = mudAt(p + vec2(e, -e)), d = mudAt(p + vec2(-e, 0.0)), f = mudAt(p + vec2(e, 0.0)), g = mudAt(p + vec2(-e, e)), h = mudAt(p + vec2(0.0, e)), i = mudAt(p + vec2(e, e));
  return vec2(a + 2.0 * d + g - c - 2.0 * f - i, a + 2.0 * b + c - g - 2.0 * h - i) / (8.0 * e);
}`;

const half = THREE.DataUtils.toHalfFloat, ZERO = half(0), mod = (a) => ((a % K) + K) % K;

export class MudMap {
  constructor() {
    const make = (data) => { const t = new THREE.DataTexture(data, SIDE, SIDE, THREE.RedFormat, THREE.HalfFloatType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
    this.data = new Uint16Array(SIDE * SIDE); this.src = make(this.data); this.tex = make(new Uint16Array(SIDE * SIDE)); MUD_UNIFORMS.uMud.value = this.tex;
    this.held = new Array(K * K).fill(null);      // the square of the world each part of the picture holds: 'x,z'
    this.box = new THREE.Box2(); this.at = new THREE.Vector2(); this.sent = 0; this.ox = NaN; this.oz = NaN;
  }

  /** The cells (i0, k0) to (i1, k1) of the world (counted over all of it), of one square, read from the maps' skins and written into the picture. */
  write(regions, i0, k0, i1, k1) {
    const D = this.data, px = (i) => ((i % SIDE) + SIDE) % SIDE;
    for (let k = k0; k <= k1; k++) D.fill(ZERO, px(k) * SIDE + px(i0), px(k) * SIDE + px(i0) + i1 - i0 + 1);
    for (const r of regions) {
      const g = r.world.skin; if (!g?.chunks.size) continue;
      const ox = Math.round((r.cx || 0) / SKIN_CELL), oz = Math.round((r.cz || 0) / SKIN_CELL);
      for (let cx = Math.floor((i0 - ox) / N); cx <= Math.floor((i1 - ox) / N); cx++) for (let cz = Math.floor((k0 - oz) / N); cz <= Math.floor((k1 - oz) / N); cz++) {
        const c = g.chunk(cx, cz, false); if (!c) continue;
        const a = Math.max(i0, cx * N + ox), b = Math.min(i1, cx * N + ox + N - 1);
        for (let k = Math.max(k0, cz * N + oz); k <= Math.min(k1, cz * N + oz + N - 1); k++) {
          let s = (k - oz - cz * N) * N + a - ox - cx * N, d = px(k) * SIDE + px(a);
          for (let i = a; i <= b; i++, s++, d++) { const v = c[s]; if (v !== 0) D[d] = half(v); }
        }
      }
    }
  }

  /** Those cells sent to the graphics card. */
  send(gl, i0, k0, i1, k1) {
    const x = ((i0 % SIDE) + SIDE) % SIDE, z = ((k0 % SIDE) + SIDE) % SIDE;
    this.box.min.set(x, z); this.box.max.set(x + i1 - i0 + 1, z + k1 - k0 + 1); this.at.set(x, z);
    gl.copyTextureToTexture(this.src, this.tex, this.box, this.at); this.sent += (i1 - i0 + 1) * (k1 - k0 + 1);
  }

  /** Each frame, before the ground is drawn: round (x, z); regions: the maps in, [{ cx, cz, world }]. */
  update(gl, regions, x, z) {
    const ox = Math.round(x / TILE) - K / 2, oz = Math.round(z / TILE) - K / 2;
    if (ox !== this.ox || oz !== this.oz) { this.ox = ox; this.oz = oz; MUD_UNIFORMS.uMudWin.value.set(ox * TILE, oz * TILE, (ox + K) * TILE, (oz + K) * TILE); }
    // (another world, or a map come in or gone: what the picture holds may be another ground's)
    if (regions.length !== this.of?.length || regions.some((r, i) => r.world !== this.of[i])) { this.of = regions.map((r) => r.world); this.held.fill(null); for (const r of regions) r.world.skin?.rects.clear(); }
    this.sent = 0;
    for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) {
      const tx = ox + i, tz = oz + j, at = mod(tz) * K + mod(tx), key = `${tx},${tz}`; if (this.held[at] === key) continue;
      this.held[at] = key; this.write(regions, tx * N, tz * N, tx * N + N - 1, tz * N + N - 1); this.send(gl, tx * N, tz * N, tx * N + N - 1, tz * N + N - 1);
    }
    // (what the tyres have changed since, as far as it lies in the picture, a square at a time)
    for (const r of regions) {
      const g = r.world.skin; if (!g?.rects.size) continue; const cxo = Math.round((r.cx || 0) / SKIN_CELL), czo = Math.round((r.cz || 0) / SKIN_CELL);
      for (const [key, q] of g.rects) {
        const cx = Math.round(key / 65536), cz = key - cx * 65536, a = cx * N + cxo + q[0], b = cz * N + czo + q[1], c = cx * N + cxo + q[2], d = cz * N + czo + q[3];
        for (let tx = Math.floor(a / N); tx <= Math.floor(c / N); tx++) for (let tz = Math.floor(b / N); tz <= Math.floor(d / N); tz++) {
          if (tx < ox || tz < oz || tx >= ox + K || tz >= oz + K) continue;
          const i0 = Math.max(a, tx * N), k0 = Math.max(b, tz * N), i1 = Math.min(c, tx * N + N - 1), k1 = Math.min(d, tz * N + N - 1);
          this.write(regions, i0, k0, i1, k1); this.send(gl, i0, k0, i1, k1);
        }
      }
      g.rects.clear();
    }
  }

  /** Is all of the square from (x0, z0), size across, well inside the picture (so that the ground there needs nothing made anew)? */
  static holds(x0, z0, size) { const w = MUD_UNIFORMS.uMudWin.value; return x0 > w.x + 2.5 && z0 > w.y + 2.5 && x0 + size < w.z - 2.5 && z0 + size < w.w - 2.5; }

  dispose() { this.src.dispose(); this.tex.dispose(); }
}
