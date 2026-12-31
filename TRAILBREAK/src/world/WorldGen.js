// Builds a map's world from its definition (world/maps/): heights on a fine grid (1 m cells; a big map's bigger),
// ground surfaces, river and lake water levels, trees, boulders, beacons and building colliders. Deterministic (each map has its own seed), pure JS (also
// runs in Node for the tests), so every player's world is identical without sending it over the network.
//
// Order: macro landform on a 4 m grid (rolling hills, mountains, the river valley carved along a level profile that
// only ever runs downhill, edge walls, big lumps) -> 1 m detail (bumps, roughness) -> river channel, fords, lake
// basin, bog, puddles -> trails and the old road blended in (with two-track ruts) -> surfaces -> trees, boulders.
// A map adds its own features at each step through its `gen` hooks (Kerala's paddy terraces, tea estates, plantations).

import { fbm, ridged, vnoise, rng } from './Noise.js';
import { SURFACE } from '../physics/Surfaces.js';
import { gridOf, mapById } from './maps/index.js';
import { inSteps } from './MapFile.js';
import { courseLines, slalomLine } from '../game/Events.js';
import { FORT, fortPlan } from './Fort.js';
import { WornTracks } from './Worn.js';
import { plan as planObstacles, stonesOf } from './Obstacles.js';

export const NO_WATER = -1e9;

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hyp = (a, b) => Math.sqrt(a * a + b * b);

/** Resample a polyline through control points as a Catmull-Rom curve, ~step metres apart. */
export function spline(points, step) {
  const out = [];
  const P = (i) => points[clamp(i, 0, points.length - 1)];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const n = Math.max(1, Math.ceil(hyp(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(points[points.length - 1].slice());
  return out;
}

/**
 * A profile kept within a grade: with Math.min the highest one under h (cut down), with Math.max the lowest one over
 * it (filled up). step[c]: the most it may change between points c-1 and c.
 */
/**
 * A map's edge (side) made straight between every k-th point along it (those the coarser map beside it has too: from
 * `phase`, over lo..hi m along it), easing back to its own ground over the next few rows in.
 */
function evenEdge(H, N, res, origin, { side, lo, hi, k, phase }) {
  const cell = (d, t) => (side === 'west' ? t * N + d : side === 'east' ? t * N + N - 1 - d : side === 'north' ? d * N + t : (N - 1 - d) * N + t);
  const t0 = Math.max(0, Math.ceil((lo - origin) / res)), t1 = Math.min(N - 1, Math.floor((hi - origin) / res)), ROWS = 4;
  for (let d = 0; d < ROWS; d++) {
    const w = 1 - d / ROWS;
    for (let t = t0; t <= t1; t++) {
      const off = (((t - phase) % k) + k) % k, a = t - off, b = a + k;
      if (!off || a < 0 || b > N - 1) continue;
      const lin = H[cell(d, a)] + (H[cell(d, b)] - H[cell(d, a)]) * off / k;
      H[cell(d, t)] += (lin - H[cell(d, t)]) * w;
    }
  }
}

export function limitGrade(h, step, pick) {
  const out = Float64Array.from(h), sgn = pick === Math.min ? 1 : -1;
  for (let c = 1; c < out.length; c++) out[c] = pick(out[c], out[c - 1] + sgn * step[c]);
  for (let c = out.length - 2; c >= 0; c--) out[c] = pick(out[c], out[c + 1] + sgn * step[c + 1]);
  return out;
}

// ---------------------------------------------------------------- a map's landform
const LANDFORMS = new Map();

/**
 * A map's landform, made once per map: the ground before the river valley is carved (baseHeight: the map's own, or
 * rolling hills with its peaks and walls round the edge), the river's level profile, the ground with the valley
 * carved (macroHeight), the big lumps, and the far terrain beyond the map's edge.
 */
export function landform(M) {
  let L = LANDFORMS.get(M.id);
  if (L) return L;
  // (a map without a river: one far off the map, which nothing comes near)
  const S = M.seed, RV = M.river || { points: [[-1e6, -1e6], [-1e6 + 100, -1e6]], widthStart: 0, widthEnd: 0, depthStart: 0, depthEnd: 0, fords: [], none: true };
  const riverCoarsePts = spline(RV.points, 25);
  const riverArc = [0];
  for (let i = 1; i < riverCoarsePts.length; i++) riverArc.push(riverArc[i - 1] + hyp(riverCoarsePts[i][0] - riverCoarsePts[i - 1][0], riverCoarsePts[i][1] - riverCoarsePts[i - 1][1]));
  const riverLen = riverArc[riverArc.length - 1];

  /** Landform before the valley is carved: rolling ground, mountains, the walls around the map. */
  const baseHeight = M.baseHeight || ((x, z) => {
    const wx = x + 110 * fbm(x / 900, z / 900, 2, S + 1);
    const wz = z + 110 * fbm(x / 900 + 7.7, z / 900 - 3.3, 2, S + 2);
    let h = 64 + 24 * fbm(wx / 760, wz / 760, 4, S + 3) + 8 * fbm(wx / 230, wz / 230, 3, S + 4);
    let mount = 0;
    for (let i = 0; i < M.peaks.length; i++) {
      const p = M.peaks[i];
      const dx = wx - p.x, dz = wz - p.z, d2 = (dx * dx + dz * dz) / (p.r * p.r);
      if (d2 > 4) continue;
      mount += p.h * Math.exp(-d2 * 2.3);
    }
    if (mount > 0.5) h += mount * (0.5 + 0.62 * ridged(wx / 270, wz / 270, 5, S + 10));
    const e = Math.max(Math.abs(x), Math.abs(z));
    if (e > 850) h += smoothstep(850, 1180, e) * (230 + 140 * ridged(x / 240, z / 240, 4, S + 20));
    return h;
  });

  // level along the river: never above the land beside it, and falling at least 0.7% (a river that moves); a
  // waterfall keeps its step (the smoothing passes leave the points either side of it alone)
  const riverLevel = (() => {
    const cut = RV.cut ?? 3.5, minDrop = RV.minDrop ?? 0.007;
    // (a river that carries on from another map's has its levels given: levelAt(fraction along it))
    const raw = riverCoarsePts.map(([x, z], i) => (RV.none ? 0 : RV.levelAt ? RV.levelAt(riverArc[i] / riverLen) : baseHeight(x, z) - cut));
    const lv = new Float64Array(raw.length);
    const drop = (i) => (riverArc[i] - riverArc[i - 1]) * minDrop;
    const keep = new Set();
    for (const f of RV.falls || []) {
      let bi = 0;
      riverCoarsePts.forEach(([x, z], i) => { if (hyp(x - f.x, z - f.z) < hyp(riverCoarsePts[bi][0] - f.x, riverCoarsePts[bi][1] - f.z)) bi = i; });
      keep.add(bi); keep.add(bi + 1);
    }
    lv[0] = raw[0];
    for (let i = 1; i < raw.length; i++) lv[i] = Math.min(raw[i], lv[i - 1] - drop(i));
    for (let pass = 0; pass < 6; pass++) {
      for (let i = 1; i < lv.length - 1; i++) if (!keep.has(i)) lv[i] = (lv[i - 1] + 2 * lv[i] + lv[i + 1]) / 4;
      for (let i = 1; i < lv.length; i++) lv[i] = Math.min(lv[i], lv[i - 1] - drop(i));
    }
    return lv;
  })();

  /** Nearest point on the coarse river: distance, level there, fraction along the river (one shared result). */
  const near = { d: 0, level: 0, s: 0 };
  const riverNear = (x, z) => {
    let best = Infinity, bi = 0, bt = 0;
    for (let i = 0; i < riverCoarsePts.length - 1; i++) {
      const a = riverCoarsePts[i], b = riverCoarsePts[i + 1];
      const ax = a[0], az = a[1], bx = b[0], bz = b[1];
      if (x < Math.min(ax, bx) - best || x > Math.max(ax, bx) + best || z < Math.min(az, bz) - best || z > Math.max(az, bz) + best) continue;
      const vx = bx - ax, vz = bz - az, wx = x - ax, wz = z - az;
      const l2 = vx * vx + vz * vz;
      const t = l2 > 0 ? clamp((wx * vx + wz * vz) / l2, 0, 1) : 0;
      const dx = wx - vx * t, dz = wz - vz * t;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d < best) { best = d; bi = i; bt = t; }
    }
    near.d = best;
    near.level = lerp(riverLevel[bi], riverLevel[bi + 1], bt);
    near.s = (riverArc[bi] + (riverArc[bi + 1] - riverArc[bi]) * bt) / riverLen;
    if (RV.smooth) {
      // where a fast-falling river bends, the nearest stretch jumps from one leg to the other: blend the legs within
      // `smooth` m of the nearest, so the valley floor carved from them has no crease
      let wl = 0, ws = 0, wsum = 0;
      for (let i = 0; i < riverCoarsePts.length - 1; i++) {
        const a = riverCoarsePts[i], b = riverCoarsePts[i + 1];
        const vx = b[0] - a[0], vz = b[1] - a[1], wx = x - a[0], wz = z - a[1], l2 = vx * vx + vz * vz;
        const t = l2 > 0 ? clamp((wx * vx + wz * vz) / l2, 0, 1) : 0;
        const d = hyp(wx - vx * t, wz - vz * t);
        if (d > best + RV.smooth) continue;
        const w = (1 - (d - best) / RV.smooth) ** 2;
        wl += w * lerp(riverLevel[i], riverLevel[i + 1], t);
        ws += w * (riverArc[i] + (riverArc[i + 1] - riverArc[i]) * t) / riverLen;
        wsum += w;
      }
      near.level = wl / wsum; near.s = ws / wsum;
    }
    return near;
  };

  /**
   * The landform with the river valley carved in (also the terrain beyond the map edge). A map can widen the valley
   * and its flat floor along the river (valleyAt: fraction along the river -> [width, flat floor's half-width]).
   */
  const W0 = RV.valley ?? 175, bank = RV.bank ?? 0.035;
  const macroHeight = (x, z) => {
    let h = baseHeight(x, z);
    const r = riverNear(x, z);
    let W = W0, flat = 14;
    if (RV.valleyAt) [W, flat] = RV.valleyAt(r.s);
    if (r.d < W) {
      const b = smoothstep(W, flat, r.d);
      const floor = r.level + 2.0 + r.d * bank;
      if (h > floor) h -= (h - floor) * b * 0.93;
      else h = lerp(h, floor, b * 0.8);                                  // no hollows below the river beside it
    }
    return h;
  };

  /** How rough the ground is at a height (big lumps, bumps): more in the mountains. */
  const roughOf = M.roughOf || ((h) => clamp((h - 70) / 170, 0.22, 1));
  /** Big lumps (tens of metres), stronger in the mountains. */
  const lumps = (x, z, h) => roughOf(h) * 5.2 * fbm(x / 46, z / 46, 3, S + 40);
  /** Far terrain (outside the generated grid). */
  const farHeight = (x, z) => { const h = macroHeight(x, z); return h + lumps(x, z, h); };

  L = { baseHeight, riverNear, macroHeight, lumps, roughOf, farHeight, riverLen };
  LANDFORMS.set(M.id, L);
  return L;
}

// building colliders: each a few walls (rows of posts), in the building's own frame
const WALLS = {
  station: (L, wall) => { wall(L, -5, -4, 5, -4); wall(L, 5, -4, 5, 4); wall(L, 5, 4, -5, 4); wall(L, -5, 4, -5, -4); },
  garage: (L, wall) => { wall(L, -3.5, -3, 3.5, -3); wall(L, 3.5, -3, 3.5, 3); wall(L, -3.5, 3, -3.5, -3); },
  cabin: (L, wall) => { wall(L, -3, -2.5, 3, -2.5); wall(L, 3, -2.5, 3, 2.5); wall(L, 3, 2.5, -3, 2.5); wall(L, -3, 2.5, -3, -2.5); },
  firetower: (L, wall) => { for (const [a, b] of [[-2, -2], [2, -2], [2, 2], [-2, 2]]) wall(L, a, b, a, b, 0.3); },
  lookout: (L, wall) => { for (const [a, b] of [[-2, -2], [2, -2], [2, 2], [-2, 2]]) wall(L, a, b, a, b, 0.3); },
  mine: (L, wall) => { wall(L, -4, -2, -4, 3); wall(L, 4, -2, 4, 3); },
  mast: (L, wall) => wall(L, 0, 0, 0, 0, 0.25),
  flag: (L, wall) => wall(L, 0, 0, 0, 0, 0.25),
  turbine: (L, wall) => wall(L, 0, 0, 0, 0, 2.2),
  // (the high pass's, render/build/himal.js)
  gompa: (L, wall) => { for (const [x, z, w, d] of [[0, -5, 15, 11], [-12.2, -4, 9.5, 10], [12.4, -5, 9.6, 9], [-13, 7, 8, 7], [13.2, 6.2, 8, 8.2]]) { const a = w / 2, b = d / 2; wall(L, x - a, z - b, x + a, z - b); wall(L, x + a, z - b, x + a, z + b); wall(L, x + a, z + b, x - a, z + b); wall(L, x - a, z + b, x - a, z - b); } wall(L, -16.6, 13.6, -2.6, 13.6); wall(L, 2.6, 13.6, 16.6, 13.6); wall(L, 0, 9, 0, 9, 0.2); },
  chorten: (L, wall) => { wall(L, -1.2, -1.2, 1.2, -1.2, 0.6); wall(L, 1.2, 1.2, -1.2, 1.2, 0.6); wall(L, -1.2, 0, 1.2, 0, 0.6); },
  mani: (L, wall) => wall(L, -3.9, 0, 3.9, 0, 0.9),
  prayers: (L, wall) => { wall(L, 0, 0, 0, 0, 0.12); wall({ ...L, x: L.to[0], z: L.to[1] }, 0, 0, 0, 0, 0.12); },
  // (a fort's walls stand on the ground under them all along: it runs a long way along its ridge)
  fort: (L, wall) => {
    const { walls, towers, church: [cx, cz, cw] } = fortPlan(L.len);
    for (const [x0, z0, x1, z1] of walls) wall(L, x0, z0, x1, z1, 0.8, true);
    for (const [x, z] of towers) for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; wall(L, x + Math.cos(a) * (FORT.tower - 0.9), z + Math.sin(a) * (FORT.tower - 0.9), x + Math.cos(a) * (FORT.tower - 0.9), z + Math.sin(a) * (FORT.tower - 0.9), 0.9, true); }
    wall(L, cx - cw / 2, cz, cx + cw / 2, cz, 0.6, true);
  },
};
// how far round a building the ground is levelled for it (m)
const PADS = { station: 11, garage: 8, mine: 10, firetower: 7, lookout: 7, cabin: 7, turbine: 7, mast: 4, seismo: 2.5, flag: 1.5 };

// ---------------------------------------------------------------- the generator
/** The ground between a grid's points at (x, z), as it is drawn and driven. */
const between4 = (H, N, res, O, x, z) => {
  const fx = Math.min(N - 1.001, Math.max(0, (x - O) / res)), fz = Math.min(N - 1.001, Math.max(0, (z - O) / res)), i = Math.floor(fx), k = Math.floor(fz), u = fx - i, v = fz - k, o = k * N + i;
  return (H[o] * (1 - u) + H[o + 1] * u) * (1 - v) + (H[o + N] * (1 - u) + H[o + N + 1] * u) * v;
};
/**
 * Each puddle no higher than the lowest place in its rim as the ground is now: a track or a bank laid across it since had left some with their water
 * hanging out over the low side, a pale sheet on edge. One with nothing left to hold is gone.
 */
function settlePuddles({ H, N, RES, W, WATER_N, WATER_RES, O, puddles, NO_WATER }) {
  const at = (x, z) => between4(H, N, RES, O, x, z);
  for (let q = puddles.length - 1; q >= 0; q--) {
    const p = puddles[q]; if (p.level === undefined) continue; let spill = Infinity, low = at(p.x, p.z);
    for (let a = 0; a < 24; a++) { const c = Math.cos(a * Math.PI / 12), s = Math.sin(a * Math.PI / 12); let top = -Infinity; for (let r = 0.2; r <= 1.6; r += 0.15) { const h = at(p.x + c * p.r * r, p.z + s * p.r * r); if (r < 0.7) low = Math.min(low, h); top = Math.max(top, h); } spill = Math.min(spill, top); }
    const level = Math.min(p.level, spill - 0.02), dry = level < low + 0.04; if (!dry && level > p.level - 0.02) continue;
    const was = Math.fround(p.level), n = Math.ceil((p.r + 2 * WATER_RES) / WATER_RES), ci = Math.round((p.x - O) / WATER_RES), ck = Math.round((p.z - O) / WATER_RES);
    for (let k = Math.max(0, ck - n); k <= Math.min(WATER_N - 1, ck + n); k++) for (let i = Math.max(0, ci - n); i <= Math.min(WATER_N - 1, ci + n); i++) if (Math.fround(W[k * WATER_N + i]) === was) W[k * WATER_N + i] = dry ? NO_WATER : level;
    if (dry) puddles.splice(q, 1); else p.level = level;
  }
}
/**
 * A bank where water would stand over lower ground beside it: a pool, a bog or a pond laid at one level on land that falls away had an open side, its
 * water a wall up to two metres high there with the dry ground at its foot. The ground just outside is brought up a hand's breadth over it and
 * falls off outward, one in four. (Not down a hillside stream's fall, nor round what is built at the water, nor at the map's edge, which is the next one's too.)
 */
function holdWater({ H, N, RES, W, WATER_N, WATER_RES, O, HALF, landmarks, offTrack }) {
  const dry = (j) => W[j] <= -1e8, at = (x, z) => between4(H, N, RES, O, x, z), bank = [];
  for (let k = 1; k < WATER_N - 1; k++) for (let i = 1; i < WATER_N - 1; i++) {
    const j = k * WATER_N + i; if (!dry(j)) continue; let top = -Infinity, low = Infinity;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const n = j + b * WATER_N + a; if (dry(n)) continue; const l = W[n]; low = Math.min(low, l); if (l > top && l - at(O + (i + a) * WATER_RES, O + (k + b) * WATER_RES) > 0.05) top = l; }
    if (top === -Infinity || top - low > 0.5) continue;
    const x = O + i * WATER_RES, z = O + k * WATER_RES, need = top + 0.12 - at(x, z); if (need < 0.2 || need > 2.6 || Math.abs(x) > HALF - 16 || Math.abs(z) > HALF - 16) continue;
    if (landmarks.some((L) => Math.abs(L.x - x) < 9 && Math.abs(L.z - z) < 9)) continue; bank.push([x, z, top + 0.12, need]);
  }
  if (!bank.length) return 0; const up = new Map();
  for (const [x, z, top, need] of bank) {
    const R = 1.5 + need * 4, c = Math.round((x - O) / RES), e = Math.round((z - O) / RES), n = Math.ceil(R / RES);
    for (let k = e - n; k <= e + n; k++) for (let i = c - n; i <= c + n; i++) {
      if (i < 1 || k < 1 || i > N - 2 || k > N - 2) continue; const px = O + i * RES, pz = O + k * RES, d = Math.hypot(px - x, pz - z), wet = !dry(Math.round((pz - O) / WATER_RES) * WATER_N + Math.round((px - O) / WATER_RES));
      const h = top - Math.max(0, d - (wet ? 0.3 : 1.2)) * (wet ? 0.9 : 0.25), o = k * N + i; if (h > H[o] && h > (up.get(o) ?? -Infinity)) up.set(o, h);
    }
  }
  // (a track down into the water keeps its way in)
  for (const [o, h] of up) H[o] = lerp(H[o], h, smoothstep(-0.5, 1.5, offTrack(o))); return bank.length;
}
/**
 * A step across a track's bed made a ramp (a map's `ease`: [track, x, z, r], over r m either side of there): where one track's end came down onto
 * another's bed, or onto a river's, it stood a metre and a half over it, a drop straight down.
 */
function easeStep({ H, N, RES, O, tr, x, z, r }) {
  const P = spline(tr.points, 6); let b = 0; P.forEach((p, i) => { if (hyp(p[0] - x, p[1] - z) < hyp(P[b][0] - x, P[b][1] - z)) b = i; });
  const p = P[Math.max(0, b - 1)], q = P[Math.min(P.length - 1, b + 1)], l = hyp(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / l, uz = (q[1] - p[1]) / l;
  const h0 = between4(H, N, RES, O, x - ux * r, z - uz * r), h1 = between4(H, N, RES, O, x + ux * r, z + uz * r), R = Math.ceil((r + 4) / RES), ci = Math.round((x - O) / RES), ck = Math.round((z - O) / RES);
  for (let k = ck - R; k <= ck + R; k++) for (let i = ci - R; i <= ci + R; i++) {
    const dx = O + i * RES - x, dz = O + k * RES - z, s = dx * ux + dz * uz, t = Math.abs(dx * uz - dz * ux); if (Math.abs(s) > r) continue;
    H[k * N + i] = lerp(H[k * N + i], lerp(h0, h1, (s + r) / (2 * r)), smoothstep(tr.width + 3, tr.width + 0.8, t));
  }
}
/**
 * What grows and lies on the ground set down on it: on the ground under it, not at the height of the grid's nearest point (on a slope a metre out of the
 * ground or down in it, on a cliff ten). seat: how each rock sits (its middle over the ground, m), null for one of a stack. A tree on the
 * face of a cliff is taken away.
 */
function settle({ H, N, RES, O, trees, boulders, seat }) {
  const at = (x, z) => between4(H, N, RES, O, x, z); let n = 0;
  for (let i = 0; i < trees.x.length; i++) {
    const x = trees.x[i], z = trees.z[i], a = at(x - 0.5, z), b = at(x + 0.5, z), c = at(x, z - 0.5), d = at(x, z + 0.5); if (Math.hypot(b - a, d - c) > 1.6) continue;
    // (its foot at the lower side of the slope it stands on)
    const y = Math.min(at(x, z), (Math.min(a, b, c, d) + at(x, z)) / 2); for (const k of ['x', 'z', 'r', 'h', 'type']) trees[k][n] = trees[k][i]; trees.y[n] = y; n++;
  }
  for (const k of ['x', 'y', 'z', 'r', 'h', 'type']) trees[k].length = n;
  boulders.forEach((b, i) => { if (seat[i] !== null) b.y = at(b.x, b.z) + seat[i]; });
  // (one of a stack with neither ground nor another under it, its own having gone from a cliff's face, is gone too)
  const cells = new Map(), cell = (x, z) => Math.floor(x / 8) * 100003 + Math.floor(z / 8); for (const b of boulders) { const c = cell(b.x, b.z); if (!cells.has(c)) cells.set(c, []); cells.get(c).push(b); }
  const held = (b) => {
    const foot = b.y - b.ry; for (const [u, v] of [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) if (foot - at(b.x + u * b.rx, b.z + v * b.rz) < 0.2) return true;
    for (let i = -8; i <= 8; i += 8) for (let k = -8; k <= 8; k += 8) for (const q of cells.get(cell(b.x + i, b.z + k)) || []) if (q !== b && q.y < b.y && q.y + q.ry > foot - 0.35 && hyp(q.x - b.x, q.z - b.z) < (q.rx + b.rx) * 0.85) return true; return false;
  };
  // (and so on up it: the one that stood on that one next)
  for (let gone = true; gone;) { gone = false; for (let i = boulders.length - 1; i >= 0; i--) if (seat[i] === null && !held(boulders[i])) { const b = boulders[i], L = cells.get(cell(b.x, b.z)); L.splice(L.indexOf(b), 1); boulders.splice(i, 1); seat.splice(i, 1); gone = true; } }
}

/** Generate a map's world (map: its id or definition; the default map without one). */
export async function generateWorld({ map, onProgress = () => {}, yieldEvery = 64 } = {}) {
  const M = map && typeof map === 'object' ? map : mapById(map);
  const t0 = Date.now();
  const tick = async (f, label) => { onProgress(f, label); await new Promise((r) => setTimeout(r, 0)); };
  await M.load?.();                                 // (a map made from real data: its grids, fetched once)
  const S = M.seed, LF = landform(M), G = M.gen || {};
  // the grids (maps/index.js): 2049 x 2049 1 m cells on a 2 km map, its landform on a 4 m grid, its water on 2 m
  const { half: HALF, res: RES, coarse: COARSE, waterRes: WATER_RES } = gridOf(M);
  const GRID_ORIGIN = -HALF, GRID_N = HALF * 2 / RES + 1, CN = HALF * 2 / COARSE + 1, WATER_N = HALF * 2 / WATER_RES + 1;
  const { macroHeight, lumps, riverNear, roughOf } = LF;
  const RIVER = M.river, LAKE = M.lake, BOG = M.bog, STATION = M.station, BEACONS = M.beacons;
  const RVR = RIVER || { points: [[-1e6, -1e6], [-1e6 + 100, -1e6]], widthStart: 0, widthEnd: 0 };
  const SNOW_LINE = M.snowLine ?? Infinity;
  // (a map can have its snow line vary across it: the open world's pass, snowless where it meets Kerala)
  const snowAt = M.snowLineAt || (() => SNOW_LINE);
  const K = {};                                     // the map's own working state, shared by its hooks

  // ---- macro grid (4 m), with the big lumps baked in
  const coarse = new Float32Array(CN * CN);
  const coarseRough = new Float32Array(CN * CN);
  for (let j = 0; j < CN; j++) {
    const z = GRID_ORIGIN + j * COARSE;
    for (let i = 0; i < CN; i++) {
      const x = GRID_ORIGIN + i * COARSE;
      const h = macroHeight(x, z);
      coarse[j * CN + i] = h + lumps(x, z, h);
      coarseRough[j * CN + i] = roughOf(h);
    }
    if (j % yieldEvery === 0) await tick(0.25 * j / CN, 'Raising the mountains');
  }
  const bil = (grid, x, z) => {
    const fx = clamp((x - GRID_ORIGIN) / COARSE, 0, CN - 1.001), fz = clamp((z - GRID_ORIGIN) / COARSE, 0, CN - 1.001);
    const i = Math.floor(fx), k = Math.floor(fz), tx = fx - i, tz = fz - k;
    const o = k * CN + i;
    return (grid[o] * (1 - tx) + grid[o + 1] * tx) * (1 - tz) + (grid[o + CN] * (1 - tx) + grid[o + CN + 1] * tx) * tz;
  };
  const coarseAt = (x, z) => bil(coarse, x, z);

  // lake level: a little under the lowest ground on its shore. A lake with lobes has bays and points: its distance is
  // measured against a radius that changes round it
  // (a long lake: stretch times as long as it is wide, along the bearing rot; and a lake can be held at a level of its
  // own, hold, a reservoir behind its dam)
  let lake = null;
  const lobeR = (ang) => (LAKE.lobes ? 1 + LAKE.lobes * fbm(Math.cos(ang) * 1.6 + 3.1, Math.sin(ang) * 1.6 - 1.7, 3, S + 61) : 1);
  const LK = LAKE?.stretch || 1, LC = Math.cos(LAKE?.rot || 0), LS = Math.sin(LAKE?.rot || 0);
  const lakeUV = (dx, dz) => (LK === 1 ? [dx, dz] : [(dx * LC + dz * LS) / LK, -dx * LS + dz * LC]);
  const lakeD = (dx, dz) => {
    const [u, v] = lakeUV(dx, dz);
    return LAKE.lobes ? Math.sqrt(u * u + v * v) / lobeR(Math.atan2(v, u)) : Math.sqrt(u * u + v * v);
  };
  if (LAKE) {
    let shoreMin = Infinity;
    for (let a = 0; a < 64; a++) {
      const ang = a / 64 * Math.PI * 2, rr = LAKE.r * lobeR(ang), u = Math.cos(ang) * rr * 1.12 * LK, v = Math.sin(ang) * rr * 1.12;
      shoreMin = Math.min(shoreMin, bil(coarse, LAKE.x + (LK === 1 ? u : u * LC - v * LS), LAKE.z + (LK === 1 ? v : u * LS + v * LC)));
    }
    lake = { ...LAKE, level: LAKE.hold ?? Math.round((shoreMin - 1.2) * 10) / 10 };
  }
  const bogFloor = BOG ? bil(coarse, BOG.x, BOG.z) - 0.8 : 0;
  const stationH = bil(coarse, STATION.x, STATION.z);
  // the sand wash: a dry wash with a level floor along the drag strip, from a run-up before it to a run-off after
  let washFloor = 0, washD = () => Infinity;
  if (M.sandStrip) {
    const [[wx0, wz0], [wx1, wz1]] = M.sandStrip;
    const wl = hyp(wx1 - wx0, wz1 - wz0), wux = (wx1 - wx0) / wl, wuz = (wz1 - wz0) / wl;
    for (let k = 0; k <= 10; k++) washFloor += bil(coarse, lerp(wx0, wx1, k / 10), lerp(wz0, wz1, k / 10)) / 11;
    washD = (x, z) => {
      const t = clamp((x - wx0) * wux + (z - wz0) * wuz, -25, wl + 35);
      return hyp(x - wx0 - wux * t, z - wz0 - wuz * t);
    };
  }
  G.prepare?.({ M, K, coarseAt, LF, origin: GRID_ORIGIN, N: GRID_N, half: HALF, res: RES });

  // ---- fine grid (1 m, or the map's own cell): macro + bumps + lake + bog + station terrace (+ the map's own shaping)
  const N = GRID_N;
  const H = new Float32Array(N * N);
  const surf = new Uint8Array(N * N);
  const bogC = BOG ? Math.cos(BOG.rot) : 1, bogS = BOG ? Math.sin(BOG.rot) : 0;
  const lakeR2 = lake ? (lake.r * 1.5 * (lake.lobes ? 1 + lake.lobes : 1) * LK) ** 2 : 0;
  for (let j = 0; j < N; j++) {
    const z = GRID_ORIGIN + j * RES;
    for (let i = 0; i < N; i++) {
      const x = GRID_ORIGIN + i * RES;
      let h = bil(coarse, x, z);
      const rough = bil(coarseRough, x, z);
      const dk = G.detail ? G.detail(x, z, K) : 1;                // (smooth hillsides on a map that asks for them)
      h += (0.25 + 0.35 * rough) * fbm(x / 7.5, z / 7.5, 2, S + 41) * dk;
      h += 0.06 * (vnoise(x / 1.9, z / 1.9, S + 42) * 2 - 1) * dk;
      // the lake basin
      if (lake) {
        const lx = x - lake.x, lz = z - lake.z, l2 = lx * lx + lz * lz;
        if (l2 < lakeR2) {
          const ld = lakeD(lx, lz);
          const bowl = lake.level - 0.4 - 7 * Math.max(0, 1 - (ld / lake.r) ** 2);
          const k = smoothstep(lake.r * 1.45, lake.r * 0.82, ld);
          if (h > bowl) h = lerp(h, bowl, k);
          const shore = lake.level + (ld - lake.r) * 0.06;
          if (ld > lake.r * 0.9 && h > shore) h = lerp(h, shore, smoothstep(lake.r * 1.5, lake.r * 1.02, ld) * 0.85);
        }
      }
      // the bog: a flat wet hollow
      if (BOG) {
        const bx = x - BOG.x, bz = z - BOG.z;
        if (Math.abs(bx) < BOG.rx * 2 && Math.abs(bz) < BOG.rx * 2) {
          const bu = (bx * bogC + bz * bogS) / BOG.rx, bv = (-bx * bogS + bz * bogC) / BOG.rz;
          const be = Math.sqrt(bu * bu + bv * bv);
          if (be < 1.8) h = lerp(h, bogFloor + 0.35 * fbm(x / 9, z / 9, 2, S + 50) + Math.max(0, be - 0.8) * 1.5, smoothstep(1.8, 0.9, be));
        }
      }
      // the wash floor (wind ripples on it)
      const wd = washD(x, z);
      if (wd < 36) h = lerp(h, washFloor + 0.07 * fbm(x / 8, z / 8, 2, S + 51), smoothstep(36, 15, wd));
      // station terrace
      const sx = x - STATION.x, sz = z - STATION.z;
      if (sx * sx + sz * sz < 75 * 75) h = lerp(h, stationH, smoothstep(75, 42, Math.sqrt(sx * sx + sz * sz)));
      if (G.fine) h = G.fine(x, z, h, K);
      H[j * N + i] = h;
    }
    if (j % yieldEvery === 0) await tick(0.25 + 0.3 * j / N, 'Shaping the valley');
  }

  // ---- river channel, fords, water levels
  const W = new Float32Array(WATER_N * WATER_N).fill(NO_WATER);
  const setWater = (x, z, level) => {
    const i = Math.round((x - GRID_ORIGIN) / WATER_RES), k = Math.round((z - GRID_ORIGIN) / WATER_RES);
    if (i < 0 || k < 0 || i >= WATER_N || k >= WATER_N) return;
    const idx = k * WATER_N + i;
    if (level > W[idx]) W[idx] = level;
  };
  // per cell: distance to the river (0.25 m units, 255 = far) and which river point is nearest
  const riverFine = RIVER ? spline(RIVER.points, 1.5) : [];
  const RP = riverFine.length;
  const rpLevel = new Float32Array(RP), rpHalf = new Float32Array(RP), rpDepth = new Float32Array(RP);
  const rD = new Uint8Array(N * N).fill(255), rI = new Uint16Array(RIVER ? N * N : 1);     // (read only where rD < 255)
  {
    let arc = 0;
    for (let p = 0; p < RP; p++) {
      if (p > 0) arc += hyp(riverFine[p][0] - riverFine[p - 1][0], riverFine[p][1] - riverFine[p - 1][1]);
      const [px, pz] = riverFine[p];
      const n = riverNear(px, pz);
      let half = lerp(RIVER.widthStart, RIVER.widthEnd, n.s) / 2 * (0.85 + 0.3 * vnoise(arc / 60, 0, S + 60));
      let depth = lerp(RIVER.depthStart, RIVER.depthEnd, n.s);
      for (const [fx, fz] of RIVER.fords) {
        const fd = hyp(px - fx, pz - fz);
        if (fd < 28) { const k = smoothstep(28, 8, fd); half *= 1 + 0.6 * k; depth = lerp(depth, 0.42, k); }
      }
      for (const sh of RIVER.shallows || []) {
        // a long shallow, wide stretch (a river run): ankle deep over stones
        const sd = hyp(px - sh.x, pz - sh.z);
        if (sd < sh.r + 25) { const k = smoothstep(sh.r + 25, sh.r, sd); half *= 1 + (sh.widen ?? 0.6) * k; depth = lerp(depth, sh.depth ?? 0.4, k); }
      }
      rpLevel[p] = n.level; rpHalf[p] = half; rpDepth[p] = depth;
      const R = Math.ceil((half + 42) / RES);
      const ci = Math.round((px - GRID_ORIGIN) / RES), ck = Math.round((pz - GRID_ORIGIN) / RES);
      for (let k = Math.max(0, ck - R); k <= Math.min(N - 1, ck + R); k++) {
        const dz = GRID_ORIGIN + k * RES - pz;
        for (let i = Math.max(0, ci - R); i <= Math.min(N - 1, ci + R); i++) {
          const dx = GRID_ORIGIN + i * RES - px;
          const q = Math.min(254, Math.round(Math.sqrt(dx * dx + dz * dz) * 4));
          const idx = k * N + i;
          if (q < rD[idx]) { rD[idx] = q; rI[idx] = p; }
        }
      }
    }
    await tick(0.58, 'Running the river');
    for (let idx = 0; idx < N * N; idx++) {
      if (rD[idx] === 255) continue;
      const d = rD[idx] / 4, p = rI[idx], half = rpHalf[p], level = rpLevel[p];
      let h = H[idx];
      if (d < half) {
        // the bed rises smoothly to the water's edge: no step there
        h = Math.min(h, level - 0.05 - rpDepth[p] * (1 - (d / half) ** 2));
      } else {
        // the banks rise no steeper than about 20 degrees for 25 m (a truck in the river can climb out anywhere),
        // then the limit relaxes so the valley side meets the land without a step. It follows the water level of
        // the nearest stretch of river, so it never cuts below a river running downhill.
        // (a river between cliffs, RIVER.cliffs: its banks ramp up out of the water for 12 m, and its gorge's walls
        // beyond stand as the map has them)
        const k = d - half;
        const cap = level + 0.12 + 0.36 * k + (k > 25 ? 0.06 * (k - 25) ** 2 : 0);
        if (h > cap && !(RIVER.cliffs && k > 12)) h = cap;
        else if (k < 6) h = Math.max(h, level + 0.12 * Math.min(1, k / 1.5));   // no low ground beside the channel
      }
      H[idx] = h;
      if (d < half + 1.5) { const i = idx % N; setWater(GRID_ORIGIN + i * RES, GRID_ORIGIN + (idx - i) / N * RES, level); }
    }
  }
  const riverD = (idx) => (rD[idx] === 255 ? 1e9 : rD[idx] / 4);
  const riverHalf = (idx) => (rD[idx] === 255 ? 0 : rpHalf[rI[idx]]);
  const riverLvl = (idx) => rpLevel[rI[idx]];
  // lake and bog water
  if (lake || BOG) {
    for (let k = 0; k < WATER_N; k++) {
      const z = GRID_ORIGIN + k * WATER_RES;
      for (let i = 0; i < WATER_N; i++) {
        const x = GRID_ORIGIN + i * WATER_RES;
        if (lake && lakeD(x - lake.x, z - lake.z) < lake.r * 1.3 && ((!lake.lobes && LK === 1 && LAKE.hold === undefined) || H[clamp(Math.round((z - GRID_ORIGIN) / RES), 0, N - 1) * N + clamp(Math.round((x - GRID_ORIGIN) / RES), 0, N - 1)] < lake.level + 0.5)) W[k * WATER_N + i] = Math.max(W[k * WATER_N + i], lake.level);
        if (BOG) {
          const bx = x - BOG.x, bz = z - BOG.z, bu = (bx * bogC + bz * bogS) / BOG.rx, bv = (-bx * bogS + bz * bogC) / BOG.rz;
          if (bu * bu + bv * bv < 0.45) W[k * WATER_N + i] = Math.max(W[k * WATER_N + i], bogFloor - 0.06);
        }
      }
    }
  }
  const hAt = (x, z) => H[clamp(Math.round((z - GRID_ORIGIN) / RES), 0, N - 1) * N + clamp(Math.round((x - GRID_ORIGIN) / RES), 0, N - 1)];
  const cellOf = (x, z) => clamp(Math.round((z - GRID_ORIGIN) / RES), 0, N - 1) * N + clamp(Math.round((x - GRID_ORIGIN) / RES), 0, N - 1);
  const ctx = { M, K, N, H, surf, W, origin: GRID_ORIGIN, res: RES, half: HALF, waterN: WATER_N, waterRes: WATER_RES, setWater, hAt, cellOf, riverD, riverHalf, riverLvl, riverFine, coarseAt, lake };

  // the event courses are kept clear of puddles, boulders and trees
  // (the segments bucketed by 64 m cell, each in every cell its box touches: a point near none of them looks at few)
  const courses = courseLines(M), CC = 64, segCells = new Map();
  for (const path of courses) for (let k = 1; k < path.length; k++) {
    const [ax, az] = path[k - 1], [bx, bz] = path[k];
    for (let cz = Math.floor(Math.min(az, bz) / CC); cz <= Math.floor(Math.max(az, bz) / CC); cz++) {
      for (let cx = Math.floor(Math.min(ax, bx) / CC); cx <= Math.floor(Math.max(ax, bx) / CC); cx++) {
        const key = cz * 100003 + cx;
        if (!segCells.has(key)) segCells.set(key, []);
        segCells.get(key).push(ax, az, bx, bz);
      }
    }
  }
  const onCourse = (x, z, w = 7) => {
    for (let cz = Math.floor((z - w) / CC); cz <= Math.floor((z + w) / CC); cz++) {
      for (let cx = Math.floor((x - w) / CC); cx <= Math.floor((x + w) / CC); cx++) {
        const list = segCells.get(cz * 100003 + cx);
        if (!list) continue;
        for (let q = 0; q < list.length; q += 4) {
          const ax = list[q], az = list[q + 1], dx = list[q + 2] - ax, dz = list[q + 3] - az, l2 = dx * dx + dz * dz;
          const t = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1);
          if (hyp(x - ax - dx * t, z - az - dz * t) < w) return true;
        }
      }
    }
    return false;
  };
  ctx.onCourse = onCourse;

  // ---- trails and the road
  await tick(0.62, 'Cutting the trails');
  const R = rng(S + 99);
  const puddles = [];
  // open mud fields (M.mudFields: so many a km of track): broad flats of churned mud a track runs through, pools of
  // standing water in their low spots, no trees on them (their own draws: a map without them is built as it was)
  const RF = rng(S + 313), mudFields = [], mudTries = [];
  const fieldE = (f, x, z) => hyp(x - f.x, z - f.z) / (f.r * (0.8 + 0.3 * fbm(x / 22, z / 22, 2, f.seed)));
  // and fields of rock (M.rockFields, so many a km): knolls of broken rock with boulders on them (theirs too)
  const RK = rng(S + 331), rockFields = [], rockTries = [];
  // every trail point in one list: target height, half-width, kind (1 trail, 2 road), its ford's depth (a causeway's
  // is shallow); and a paved road's own: the shoulder its bed blends into the land over, and whether it is laid
  // level across (a highway's tarmac) and crosses the river on a bridge
  const tpH = [], tpW = [], tpK = [], tpX = [], tpZ = [], tpF = [], tpP = [], tpS = [], tpL = [], tpB = [], tpR = [], tpSf = [];
  const tpA = [];                                   // (its hard shoulder, m)
  const tpT = [];                                   // (tarred, of a country road)
  // (and whether it is on a muddy stretch of its track: M.mudTracks, with their own draws)
  const tpM = [], RT = rng(S + 347);
  // (a point every grid cell along each trail: on a big map's roads more of them than 16 bits count)
  const trailPts = M.trails.map((tr) => spline(tr.points, RES));
  const nTP = trailPts.reduce((a, p, i) => a + p.length + (M.trails[i].extend ? (M.trails[i].extend[0] + M.trails[i].extend[1]) / RES + 2 : 0), 0);
  const tD = new Uint8Array(N * N).fill(255), tI = new (nTP > 65535 ? Uint32Array : Uint16Array)(N * N);   // distance in 0.1 m units
  const trailLines = [];
  for (const [ti, tr] of M.trails.entries()) {
    const pts = trailPts[ti];
    // (a road with lanes: its width and lanes go to the renderer, for the markings)
    trailLines.push({ name: tr.name, kind: tr.kind, points: spline(tr.points, 6), ...(tr.lanes === undefined && tr.kind === 'road' && (tr.surface ?? M.roadSurface) === SURFACE.ROAD ? { tar: tr.width } : {}), ...(tr.lanes !== undefined ? { lanes: tr.lanes, width: tr.width, ...(tr.apron ? { apron: tr.apron } : {}), ...(tr.runway ? { runway: true } : {}), ...(tr.circuit ? { circuit: true } : {}) } : {}), ...(tr.extend ? { extend: tr.extend } : {}), ...(tr.hard > 1 ? { hard: tr.hard } : {}) });
    // (a road in the air, tr.viaduct: no bed of it on the ground, world/Highway.js)
    if (tr.viaduct) continue;
    // the trail's own grade: the ground along it, smoothed (a road more than a trail; a highway over a longer stretch,
    // tr.smooth points). A bridge's deck stands clear of the river under it.
    let hs = pts.map(([x, z]) => {
      if (tr.bridge) { const idx = cellOf(x, z); if (riverD(idx) < riverHalf(idx) + 4) return riverLvl(idx) + 2; }
      return hAt(x, z);
    });
    // (a worn track, M.wornTracks, over a shorter stretch: it keeps more of the lie of the land)
    const worn = M.wornTracks && tr.kind === 'trail';
    const win = Math.max(1, Math.round((tr.smooth ?? (tr.kind === 'road' ? 18 : worn ? 7 : 10)) / RES));
    for (let pass = 0; pass < 3; pass++) {
      const out = new Array(hs.length);
      for (let c = 0; c < hs.length; c++) {
        let sum = 0, cnt = 0;
        for (let q = Math.max(0, c - win); q <= Math.min(hs.length - 1, c + win); q++) { sum += hs[q]; cnt++; }
        out[c] = sum / cnt;
      }
      hs = out;
    }
    // (a map can keep its roads above wet ground: on embankments across its paddy fields)
    if (G.trailFloor) hs = hs.map((h, c) => Math.max(h, G.trailFloor(pts[c][0], pts[c][1], K)));
    // the bed is graded, half cut into the rises and half built up over the dips, so no pitch is steeper than a
    // stock truck climbs in low range: the mean of the deepest cut and the highest fill that keep within the grade
    const gmax = tr.grade ?? (tr.kind === 'road' ? 0.14 : 0.34);
    const step = pts.map((q, c) => (c ? hyp(q[0] - pts[c - 1][0], q[1] - pts[c - 1][1]) * gmax : 0));
    // (by at most 3 m either way: a climb steeper than that on average stays steep rather than becoming a cutting or
    // an embankment)
    // (a highway's cuttings and embankments go deeper: tr.cut metres)
    // (a hill climb, tr.natural, isn't graded at all: it goes straight up the land as it is)
    const cut = limitGrade(hs, step, Math.min), fill = limitGrade(hs, step, Math.max), cm = tr.natural ? 0 : tr.cut ?? 3;
    hs = hs.map((h, c) => clamp((cut[c] + fill[c]) / 2, h - cm, h + cm));
    // where it fords the river it dips to the bed, and the banks are cut down to it in ramps (a bridge doesn't)
    const laid = G.track ? hs.slice() : null, wet = new Float32Array(laid ? hs.length : 0).fill(1e9);
    for (let p = 0; p < pts.length && !tr.bridge; p++) {
      const ci = Math.round((pts[p][0] - GRID_ORIGIN) / RES), ck = Math.round((pts[p][1] - GRID_ORIGIN) / RES);
      if (ci < 0 || ck < 0 || ci >= N || ck >= N) continue;
      const idx = ck * N + ci;
      if (riverD(idx) < riverHalf(idx) + 3) { hs[p] = Math.min(hs[p], riverLvl(idx) - (tr.ford ?? 0.38)); if (laid) wet[p] = 0; }
    }
    // (an unmade track's ramps gentler than its climbs: a truck comes out onto them with wet tyres and no run)
    if (!tr.natural) hs = limitGrade(hs, laid ? step.map((v) => v * 0.6) : step, Math.min);
    // (an unmade track, G.track, is ramped down so only to its fords: anywhere else a steep pitch stays one, however
    // far it goes on, rather than being dug out until it isn't)
    if (laid) {
      for (let c = 1; c < hs.length; c++) wet[c] = Math.min(wet[c], wet[c - 1] + RES);
      for (let c = hs.length - 2; c >= 0; c--) wet[c] = Math.min(wet[c], wet[c + 1] + RES);
      hs = hs.map((h, c) => Math.max(h, laid[c] - Math.max(0, 60 - wet[c]) * gmax * 0.6));
    }
    // its ends stay where they are: on the ground, or on the trail they join (eased in over a ramp)
    for (const e of [0, pts.length - 1]) {
      let target = hAt(pts[e][0], pts[e][1]), bd = 4;
      for (let q = 0; q < tpX.length; q++) { const d = hyp(tpX[q] - pts[e][0], tpZ[q] - pts[e][1]); if (d < bd) { bd = d; target = tpH[q]; } }
      const off = target - hs[e], D = Math.max(20, Math.abs(off) / 0.12);
      for (let c = e, s = 0; s < D && c >= 0 && c < pts.length; c += e ? -1 : 1) {
        hs[c] += off * (1 - s / D);
        const n = c + (e ? -1 : 1);
        if (n >= 0 && n < pts.length) s += hyp(pts[n][0] - pts[c][0], pts[n][1] - pts[c][1]);
      }
    }
    // (a worn track where it leaves another road or track: at that one's height for as long as it runs beside it, its bed
    // within the other's, and only then on its own way: laid at its own height from the start, the other's bed was cut
    // through half its width, a drop of a metre down its middle)
    for (const e of worn ? [0, pts.length - 1] : []) {
      const dir = e ? -1 : 1, own = G.track ? hs.slice() : null;
      let last = -1;
      for (let c = e, arc = 0; arc < 90 && c >= 0 && c < pts.length; c += dir, arc += RES) {
        let bd = Infinity, bq = -1;
        for (let q = 0; q < tpX.length; q++) { const d = hyp(tpX[q] - pts[c][0], tpZ[q] - pts[c][1]); if (d < bd) { bd = d; bq = q; } }
        if (bq < 0 || (bd > 9 && arc > 14)) break;
        if (bd < tpW[bq] + tr.width + 1.5) { hs[c] = tpH[bq]; last = c; }
      }
      // (an unmade one eases off the other's height onto the lie of its own land, however steep that is)
      if (own && last >= 0) {
        const off = hs[last] - own[last], D = Math.max(15, Math.abs(off) / 0.1);
        for (let c = last + dir, s = RES; s < D && c >= 0 && c < pts.length; c += dir, s += RES) hs[c] = own[c] + off * (1 - s / D);
        continue;
      }
      for (let c = last + dir; last >= 0 && c >= 0 && c < pts.length; c += dir) {
        const from = hs[c - dir], d = hs[c] - from, most = RES * Math.min(gmax, 0.2);
        if (Math.abs(d) <= most) break;
        hs[c] = from + Math.sign(d) * most;
      }
    }
    // (where it crosses a track laid before it: at that one's height for as long as it is on its bed, and eased back to its
    // own either side, M.crossings. Each at its own height, the later one was a trench or a bank across the earlier)
    if (M.crossings) {
      const pin = pts.map(([x, z], c) => { const ci = Math.round((x - GRID_ORIGIN) / RES), ck = Math.round((z - GRID_ORIGIN) / RES); if (ci < 0 || ck < 0 || ci >= N || ck >= N) return null; const i = ck * N + ci; return tD[i] < 255 && tD[i] / 10 < tpW[tI[i]] + 0.6 * tr.width ? tpH[tI[i]] - hs[c] : null; });
      const n = pts.length, back = new Float32Array(n).fill(1e9), on = new Float32Array(n).fill(1e9), ob = new Float32Array(n), oo = new Float32Array(n);
      for (let c = 0; c < n; c++) if (pin[c] !== null) { back[c] = 0; ob[c] = pin[c]; } else if (c) { back[c] = back[c - 1] + RES; ob[c] = ob[c - 1]; }
      for (let c = n - 1; c >= 0; c--) if (pin[c] !== null) { on[c] = 0; oo[c] = pin[c]; } else if (c < n - 1) { on[c] = on[c + 1] + RES; oo[c] = oo[c + 1]; }
      const ease = (off, d) => { const D = Math.max(12, Math.abs(off) / 0.11); return d < D ? off * (1 - d / D) : 0; };
      hs = hs.map((h, c) => { const a = back[c], b = on[c]; return a > 1e8 && b > 1e8 ? h : h + (a > 1e8 ? ease(oo[c], b) : b > 1e8 ? ease(ob[c], a) : a + b === 0 ? ob[c] : (ease(ob[c], a) * b + ease(oo[c], b) * a) / (a + b)); });
    }
    // (a road that runs on into the next map of the open world, crossing the edge at a slant: its bed carried straight
    // on past its ends, tr.extend [start, end] m, at the height of each end, so it is paved right up to the edge rather
    // than stopping square to itself, short of the edge on one side)
    const fp = pts.slice(), fh = Array.from(hs);
    if (tr.extend) {
      const on = (e, len) => {
        const a = pts[e], b = pts[e ? pts.length - 2 : 1], l = hyp(a[0] - b[0], a[1] - b[1]) || 1, out = [];
        for (let d = RES; d <= len; d += RES) out.push([a[0] + (a[0] - b[0]) / l * d, a[1] + (a[1] - b[1]) / l * d]);
        return out;
      };
      const [e0, e1] = tr.extend;
      if (e0) { const add = on(0, e0).reverse(); fp.unshift(...add); fh.unshift(...add.map(() => hs[0])); }
      if (e1) { const add = on(pts.length - 1, e1); fp.push(...add); fh.push(...add.map(() => hs[hs.length - 1])); }
    }
    const base = tpH.length;
    const shoulder = tr.shoulder ?? 6;
    for (let p = 0; p < fp.length; p++) {
      tpH.push(fh[p]); tpW.push(tr.width); tpK.push(tr.kind === 'road' ? 2 : 1); tpX.push(fp[p][0]); tpZ.push(fp[p][1]); tpF.push(tr.ford);
      tpS.push(shoulder); tpL.push(tr.level ? 1 : 0.97); tpB.push(!!tr.bridge);
      // (a road's surface: the map's, or its own: tr.surface)
      tpR.push(tr.surface ?? M.roadSurface ?? SURFACE.GRAVEL); tpSf.push(tr.surface !== undefined); tpM.push(0); tpP.push(tr.bank || 0); tpA.push(tr.apron || 0); tpT.push(!M.highway && tr.kind === 'road' && tr.lanes !== 0 && (tr.surface ?? M.roadSurface) === SURFACE.ROAD);
    }
    const Rr = Math.ceil((tr.width + shoulder) / RES);
    for (let p = 0; p < fp.length; p++) {
      const [px, pz] = fp[p];
      const ci = Math.round((px - GRID_ORIGIN) / RES), ck = Math.round((pz - GRID_ORIGIN) / RES);
      for (let k = Math.max(0, ck - Rr); k <= Math.min(N - 1, ck + Rr); k++) {
        const dz = GRID_ORIGIN + k * RES - pz;
        for (let i = Math.max(0, ci - Rr); i <= Math.min(N - 1, ci + Rr); i++) {
          const dx = GRID_ORIGIN + i * RES - px;
          const q = Math.min(254, Math.round(Math.sqrt(dx * dx + dz * dz) * 10));
          const idx = k * N + i;
          // (a highway's own width is its own: a side road comes up to it, not into it)
          if (q < tD[idx] && !(M.highway && tD[idx] < 255 && tpW[tI[idx]] > 8 && !tr.highway && tD[idx] < (tpW[tI[idx]] + tpA[tI[idx]] + 0.6) * 10)) { tD[idx] = q; tI[idx] = base + p; }
        }
      }
    }
    // muddy stretches of a track (M.mudTracks: the share of its length), 40 to 120 m each where it runs fairly level,
    // off the courses, the station's yard (and as far round it as the map says, M.calm: a rainforest whose one way out was mud
    // to the axles stopped nearly every car within sight of the lodge) and the river (its fords as they are): the track and its verges churned to
    // mud, the ruts sunk deeper and water standing in them every 15 to 30 m; and of a dirt or gravel road (not a paved
    // one) a little less, its verges mud and the water standing on its shoulders
    const byRoad = tr.kind === 'road';
    // (a trail can have its own share of mud, tr.mud: a rough one through the woods less of it, for its roots)
    const muddy = tr.kind === 'trail' ? tr.mud ?? 1 : byRoad && !tr.level && (tr.surface ?? M.roadSurface ?? SURFACE.GRAVEL) !== SURFACE.ROAD ? 0.6 : 0;
    const share = tr.mudTracks ?? M.mudTracks;
    if (share && muddy) {
      const want = share * muddy * fp.length * RES;
      for (let t = 0, got = 0; t < 40 && got < want; t++) {
        const len = Math.round((40 + 80 * RT()) / RES), p0 = Math.floor(RT() * Math.max(1, fp.length - len)), p1 = Math.min(fp.length - 1, p0 + len);
        let ok = p1 > p0 && Math.abs(fh[p1] - fh[p0]) / ((p1 - p0) * RES) < 0.055;
        for (let p = p0; p <= p1 && ok; p += 4) {
          const [x, z] = fp[p];
          const c = cellOf(x, z);
          // (nor where a worn track climbs: no truck gets up a hill of mud)
          const q = Math.round(6 / RES), a = Math.max(0, p - q), b = Math.min(fp.length - 1, p + q);
          if (worn && Math.abs(fh[b] - fh[a]) / ((b - a) * RES) > 0.065) ok = false;
          if (tpM[base + p] || onCourse(x, z, tr.width + 6) || hyp(x - STATION.x, z - STATION.z) < (M.calm ?? 60) || riverD(c) < riverHalf(c) + 15) ok = false;
        }
        if (!ok) continue;
        for (let p = p0; p <= p1; p++) tpM[base + p] = 1;
        got += (p1 - p0) * RES;
        for (let p = p0 + Math.round(8 / RES); p < p1 - Math.round(4 / RES); p += Math.round((15 + 15 * RT()) / RES)) {
          const a = fp[Math.max(0, p - 1)], b = fp[Math.min(fp.length - 1, p + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1, side = (RT() < 0.5 ? -1 : 1) * (byRoad ? tr.width + 1.6 : 0.8);
          puddles.push({ x: fp[p][0] - (b[1] - a[1]) / l * side, z: fp[p][1] + (b[0] - a[0]) / l * side, r: 1.4 + 1.6 * RT(), depth: 0.14 + 0.12 * RT() });
        }
      }
    }
    // a few puddles on each trail, in its lower stretches
    if (tr.kind === 'trail') {
      for (let n = 0; n < (M.puddles ?? 4); n++) {
        const p = Math.floor((0.15 + 0.7 * R()) * pts.length);
        const [px, pz] = pts[p];
        if (hyp(px - STATION.x, pz - STATION.z) < 90 || hs[p] > snowAt(px, pz) - 20) continue;
        const pd = { x: px + (R() - 0.5) * 1.5, z: pz + (R() - 0.5) * 1.5, r: 3.5 + R() * 4, depth: 0.28 + R() * 0.2 };
        // water lies on the level: none where the trail climbs (it would be a hole cut into the hill), nor on a
        // course (after the draws, so the rest of the world stays as it was)
        const grade = Math.abs(hs[Math.min(pts.length - 1, p + 6)] - hs[Math.max(0, p - 6)]) / 12;
        if (grade < 0.035 && !onCourse(pd.x, pd.z, pd.r + 6)) puddles.push(pd);
      }
    }
    // (a field of mud or of rock: a few places to try for each, where the track runs level enough, off the station's
    // yard and the courses, the track through it off its middle, or beside a road, the road along its edge clear of its
    // shoulders; the first of them the ground suits is taken, below)
    const tryFields = (perKm, rnd, out, r0, r1, steep, seed) => {
      if (!perKm || (tr.kind !== 'trail' && !byRoad)) return;
      for (let n = Math.floor(perKm * (byRoad ? 0.6 : 1) * pts.length * RES / 1000 + rnd()); n > 0; n--) {
        const tries = [];
        for (let t = 0; t < 12; t++) {
          const p = Math.floor((0.06 + 0.88 * rnd()) * pts.length), r = r0 + (r1 - r0) * rnd(), u = rnd() - 0.5;
          const side = byRoad ? Math.sign(u) * (tr.width + (tr.level ? tr.shoulder ?? 6 : 0) + 4 + r * 0.8) : u * r;
          const a = pts[Math.max(0, p - 1)], b = pts[Math.min(pts.length - 1, p + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1;
          const f = { x: pts[p][0] - (b[1] - a[1]) / l * side, z: pts[p][1] + (b[0] - a[0]) / l * side, r, seed: seed + Math.floor(rnd() * 1000) };
          const span = Math.round(20 / RES), grade = Math.abs(hs[Math.min(pts.length - 1, p + span)] - hs[Math.max(0, p - span)]) / (2 * span * RES);
          if (grade > steep || hyp(f.x - STATION.x, f.z - STATION.z) < r + 45 || Math.abs(f.x) > HALF - r - 20 || Math.abs(f.z) > HALF - r - 20) continue;
          if (!onCourse(f.x, f.z, r * 1.15 + 8) && !G.noField?.(f.x, f.z, r, ctx)) tries.push(f);
        }
        if (tries.length) out.push(tries);
      }
    };
    // (the bogs a map puts on this track itself, M.deepBogs { on: its name, near: [x, z], r }: on it there, whatever the
    // ground, before any field the draws choose)
    for (const b of M.deepBogs || []) {
      if (b.on !== tr.name) continue;
      let p = 0;
      for (let q = 1; q < pts.length; q++) if (hyp(pts[q][0] - b.near[0], pts[q][1] - b.near[1]) < hyp(pts[p][0] - b.near[0], pts[p][1] - b.near[1])) p = q;
      mudTries.unshift([{ x: pts[p][0], z: pts[p][1], r: b.r ?? 34, seed: S + 320 + p, bog: b }]);
    }
    tryFields(tr.mudFields ?? M.mudFields, RF, mudTries, 26, 60, 0.1, S + 320);
    tryFields(M.rockFields, RK, rockTries, 18, 40, 0.3, S + 340);
    // a paved road's verges (tr.verge.puddles: so many a km): rain standing in the dips just off the tarmac, the
    // ground round it trodden to mud (kept off the road itself, another road's and the courses)
    if (tr.verge?.puddles) {
      for (let n = Math.round(tr.verge.puddles * pts.length / 1000); n > 0; n--) {
        const p = Math.floor((0.03 + 0.94 * R()) * pts.length), side = R() < 0.5 ? 1 : -1, r = 1.1 + R() * 1.3;
        const a = pts[Math.max(0, p - 1)], b = pts[Math.min(pts.length - 1, p + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1;
        const off = side * (tr.width + 1.6 + r);
        const pd = { x: pts[p][0] - (b[1] - a[1]) / l * off, z: pts[p][1] + (b[0] - a[0]) / l * off, r, depth: 0.12 + R() * 0.1, verge: true };
        if (!onCourse(pd.x, pd.z, pd.r + 4)) puddles.push(pd);
      }
    }
  }
  const trailD = (idx) => (tD[idx] === 255 ? 1e9 : tD[idx] / 10);
  const trailW = (idx) => (tD[idx] === 255 ? 0 : tpW[tI[idx]]);
  const trailK = (idx) => (tD[idx] === 255 ? 0 : tpK[tI[idx]]);
  Object.assign(ctx, { trailD, trailW, trailK });
  // (on a highway map a road's height between two of its points, not the nearer one's: steps of a hand at 250 km/h)
  const between = (p, idx) => {
    const i = idx % N, x = GRID_ORIGIN + i * RES, z = GRID_ORIGIN + (idx - i) / N * RES; let h = tpH[p], best = 1e9;
    for (const q of [p - 1, p]) {
      if (q < 0 || q + 1 >= tpH.length) continue; const vx = tpX[q + 1] - tpX[q], vz = tpZ[q + 1] - tpZ[q], l2 = vx * vx + vz * vz; if (l2 > 4 * RES * RES || l2 < 1e-6) continue;       // (the next road's)
      const t = clamp(((x - tpX[q]) * vx + (z - tpZ[q]) * vz) / l2, 0, 1), d = hyp(x - tpX[q] - vx * t, z - tpZ[q] - vz * t); if (d < best) { best = d; h = tpH[q] + (tpH[q + 1] - tpH[q]) * t; }
    }
    return h;
  };
  for (let idx = 0; idx < N * N; idx++) {
    if (tD[idx] === 255) continue;
    const d = tD[idx] / 10, p = tI[idx], width = tpW[p];
    // (a worn track, M.wornTracks: not laid on the land and smoothed into it over its shoulders, but worn into it, its
    // bed some 10 to 25 cm below the verges, which come up to it over 3 m where it runs on the level of the land (where
    // it is cut into a slope or built up over a drop, over its whole shoulder still); its ruts are finer than the grid,
    // world/Worn.js)
    const worn = M.wornTracks && tpK[p] === 1;
    const sh = worn ? lerp(Math.min(3, tpS[p]), tpS[p], smoothstep(0.5, 2, Math.abs(H[idx] - tpH[p]))) : tpS[p];
    const w = d <= width ? 1 : smoothstep(width + sh, width, d);
    let h = lerp(H[idx], M.highway ? between(p, idx) : tpH[p], w * tpL[p]);
    if (worn) h -= (0.1 + 0.15 * vnoise(tpX[p] / 21, tpZ[p] / 21, S + 361)) * smoothstep(width + 0.8, width * 0.6, d);
    else if (tpK[p] === 1 && d < width) h -= 0.07 * Math.exp(-(((d - 0.8) / 0.22) ** 2));       // two-track ruts
    // (deeper in the mud: a track's ruts, a road's verges)
    if (tpM[p] && tpK[p] === 1 && d < width + 1.5) h -= 0.05 + (d < width && !worn ? 0.1 * Math.exp(-(((d - 0.8) / 0.35) ** 2)) : 0);
    else if (tpM[p] && d > width && d < width + 3) h -= 0.06;
    // (a track through deep snow, tr.bank m: what the plough threw out of it or the wheels pressed down in it stands along
    // either side, in heaps where a plough has been; and none across the yard the trucks start in, M.spawn)
    if (tpP[p] && d > width) {
      const q = d - width, i = idx % N, k = (idx - i) / N, high = tpP[p] > 0.4;
      const yard = M.spawn ? smoothstep(26, 46, hyp(GRID_ORIGIN + i * RES - M.spawn.x, GRID_ORIGIN + k * RES - M.spawn.z)) : 1;
      h += yard * tpP[p] * smoothstep(-0.3, 1.3, q) * smoothstep(high ? 4 : 5, high ? 1.5 : 1.6, q) * (0.7 + 0.6 * vnoise((GRID_ORIGIN + i * RES) / 2.7, (GRID_ORIGIN + k * RES) / 2.7, S + 371));
    }
    if (riverD(idx) < riverHalf(idx) && !tpB[p]) h = Math.min(h, riverLvl(idx) - (tpF[p] !== undefined ? tpF[p] - 0.05 : 0.3));   // keep fords wet
    H[idx] = h;
  }
  // (a field is kept clear of the buildings, the lake and the river)
  const fieldClear = (q) => {
    const c = cellOf(q.x, q.z);
    return riverD(c) > riverHalf(c) + q.r + 10 && !(lake && hyp(q.x - lake.x, q.z - lake.z) < lake.r * 1.5 + q.r)
      && !M.landmarks.some((L) => hyp(L.x - q.x, L.z - q.z) < q.r + 25);
  };
  // the mud fields: each where the first of its places will have it, on fairly level ground (the land round it within a
  // quarter of its size), clear of the others; each a shallow lumpy dish, deeper off the track, and pools in it
  for (const tries of mudTries) {
    const f = tries.find((q) => {
      if (q.bog) return true;
      let lo = Infinity, hi = -Infinity;
      for (let a = 0; a < 16; a++) { const h = hAt(q.x + Math.cos(a * Math.PI / 8) * q.r, q.z + Math.sin(a * Math.PI / 8) * q.r); lo = Math.min(lo, h); hi = Math.max(hi, h); }
      return hi - lo < q.r * 0.25 && fieldClear(q) && !mudFields.some((g) => hyp(g.x - q.x, g.z - q.z) < g.r + q.r + 20);
    });
    if (!f) continue;
    mudFields.push(f);
    const ci = Math.round((f.x - GRID_ORIGIN) / RES), ck = Math.round((f.z - GRID_ORIGIN) / RES), Rr = Math.ceil(f.r * 1.2 / RES);
    for (let k = Math.max(0, ck - Rr); k <= Math.min(N - 1, ck + Rr); k++) for (let i = Math.max(0, ci - Rr); i <= Math.min(N - 1, ci + Rr); i++) {
      const x = GRID_ORIGIN + i * RES, z = GRID_ORIGIN + k * RES, e = fieldE(f, x, z);
      if (e >= 1) continue;
      const idx = k * N + i, on = trailD(idx) < trailW(idx) + 1;
      if (on && trailK(idx) === 2) continue;           // (a road's bed stays as it was laid)
      H[idx] -= (on ? 0.06 : 0.28) * (1 - e * e) + (on ? 0.03 : 0.08) * (fbm(x / 3.5, z / 3.5, 2, f.seed + 1) + 0.3);
    }
    for (let n = 2 + Math.floor(f.r / 12); n > 0; n--) {
      const a = RF() * Math.PI * 2, d = Math.sqrt(RF()) * f.r * 0.6;
      puddles.push({ x: f.x + Math.cos(a) * d, z: f.z + Math.sin(a) * d, r: 2.5 + RF() * 4.5, depth: 0.18 + RF() * 0.17 });
    }
  }
  // a map's deep bogs (M.deepBogs: how many times softer than mud each is in its heart, { soft, name }, for the mud
  // fields nearest its station in turn, world/World.js deepAt): each field's dish sunk deeper off its track, and more
  // pools in it (their own draws, so a map without them is as it was)
  const deepBogs = [];
  if (M.deepBogs?.length && mudFields.length) {
    const near = [...mudFields].sort((a, b) => hyp(a.x - STATION.x, a.z - STATION.z) - hyp(b.x - STATION.x, b.z - STATION.z));
    const RB = rng(S + 391);
    M.deepBogs.forEach((b, j) => {
      const f = b.on ? mudFields.find((q) => q.bog === b) : near[j];
      if (!f) return;
      deepBogs.push(b.bed ? [f.x, f.z, f.r, b.soft, 0.6, b.bed] : [f.x, f.z, f.r, b.soft ?? b]);
      const ci = Math.round((f.x - GRID_ORIGIN) / RES), ck = Math.round((f.z - GRID_ORIGIN) / RES), Rr = Math.ceil(f.r * 1.2 / RES);
      for (let kk = Math.max(0, ck - Rr); kk <= Math.min(N - 1, ck + Rr); kk++) for (let i = Math.max(0, ci - Rr); i <= Math.min(N - 1, ci + Rr); i++) {
        const x = GRID_ORIGIN + i * RES, z = GRID_ORIGIN + kk * RES, e = fieldE(f, x, z);
        if (e >= 1) continue;
        const idx = kk * N + i, on = trailD(idx) < trailW(idx) + 1;
        if (on && trailK(idx) === 2) continue;           // (a road's bed stays as it was laid)
        H[idx] -= (on ? 0.05 : 0.25) * (1 - e * e);
      }
      for (let n = 4 + Math.floor(f.r / 7); n > 0; n--) {
        const a = RB() * Math.PI * 2, d = Math.sqrt(RB()) * f.r * 0.55;
        puddles.push({ x: f.x + Math.cos(a) * d, z: f.z + Math.sin(a) * d, r: 2.2 + RB() * 3.8, depth: 0.18 + RB() * 0.2 });
      }
    });
  }
  // the rock fields: each where the first of its places will have it, clear of the mud fields and each other; a knoll of
  // broken rock, its ground raised and rough (eased down beside a track, and only rough on it)
  for (const tries of rockTries) {
    const f = tries.find((q) => fieldClear(q) && ![...mudFields, ...rockFields].some((g) => hyp(g.x - q.x, g.z - q.z) < g.r + q.r + 15));
    if (!f) continue;
    f.relief = 0.8 + 1.4 * RK();
    rockFields.push(f);
    const ci = Math.round((f.x - GRID_ORIGIN) / RES), ck = Math.round((f.z - GRID_ORIGIN) / RES), Rr = Math.ceil(f.r * 1.2 / RES);
    for (let k = Math.max(0, ck - Rr); k <= Math.min(N - 1, ck + Rr); k++) for (let i = Math.max(0, ci - Rr); i <= Math.min(N - 1, ci + Rr); i++) {
      const x = GRID_ORIGIN + i * RES, z = GRID_ORIGIN + k * RES, e = fieldE(f, x, z);
      if (e >= 1) continue;
      const idx = k * N + i, td = trailD(idx), tw = trailW(idx);
      if (td < tw + 1 && trailK(idx) === 2) continue;   // (a road's bed stays as it was laid)
      const off = td > 1e8 ? 1 : smoothstep(tw, tw + 5, td);
      H[idx] += f.relief * (1 - e * e) ** 0.7 * (0.55 + 0.6 * fbm(x / 7, z / 7, 2, f.seed + 2)) * (0.12 + 0.88 * off)
        + (0.06 + 0.24 * off) * (fbm(x / 2.5, z / 2.5, 2, f.seed + 3) + 0.4);
    }
  }
  // carve the puddles (only where the ground all round is level: on a side slope one would be a pothole with a wall)
  for (const pd of puddles) {
    const ci = Math.round((pd.x - GRID_ORIGIN) / RES), ck = Math.round((pd.z - GRID_ORIGIN) / RES), Rr = Math.ceil((pd.r + 2) / RES);
    // (none in the river, where a track fords it shallow; nor a verge's on any road's tarmac)
    const pc = cellOf(pd.x, pd.z);
    if ((pd.verge && trailD(pc) < trailW(pc) + pd.r + 1) || riverD(pc) < riverHalf(pc) + pd.r + (pd.verge ? 3 : 1)) { pd.skip = true; continue; }
    // (nor into the side of another: its rim gone, that one's water would stand over this one's)
    if (puddles.some((q) => q !== pd && q.level !== undefined && !q.skip && hyp(q.x - pd.x, q.z - pd.z) < q.r + pd.r + 1.5)) { pd.skip = true; continue; }
    let rim = Infinity, rimTop = -Infinity;
    for (let k = ck - Rr; k <= ck + Rr; k++) for (let i = ci - Rr; i <= ci + Rr; i++) {
      if (i < 0 || k < 0 || i >= N || k >= N) continue;
      const d = hyp(GRID_ORIGIN + i * RES - pd.x, GRID_ORIGIN + k * RES - pd.z);
      if (d > pd.r && d < pd.r + 1.5) { rim = Math.min(rim, H[k * N + i]); rimTop = Math.max(rimTop, H[k * N + i]); }
    }
    if (!Number.isFinite(rim) || rimTop - rim > 0.45) { pd.skip = true; continue; }
    pd.level = rim - 0.1;
    for (let k = ck - Rr; k <= ck + Rr; k++) for (let i = ci - Rr; i <= ci + Rr; i++) {
      if (i < 0 || k < 0 || i >= N || k >= N) continue;
      const d = hyp(GRID_ORIGIN + i * RES - pd.x, GRID_ORIGIN + k * RES - pd.z);
      if (d >= pd.r) continue;
      const idx = k * N + i;
      H[idx] = Math.min(H[idx], rim - pd.depth * (1 - (d / pd.r) ** 2) - 0.02);
    }
    for (let a = -pd.r; a <= pd.r; a += WATER_RES) for (let b = -pd.r; b <= pd.r; b += WATER_RES) {
      if (a * a + b * b < pd.r * pd.r * 0.8) setWater(pd.x + a, pd.z + b, pd.level);
    }
  }
  { const keep = puddles.filter((pd) => !pd.skip); puddles.length = 0; puddles.push(...keep); }
  // the map's own water (paddy fields), clear of the trails
  G.water?.(ctx);

  // ---- landmark pads (flatten under buildings)
  const landmarks = M.landmarks.map((L) => ({ ...L }));
  const pads = { ...PADS, ...(M.pads || {}) };
  // (in the open world, M.wornTracks: a building's pad doesn't level the bed of a track or road beside it, nor the
  // verge just off it; its yard comes up or down to the track over a bank instead. Levelled, a house's yard below a
  // track cut a step into it a truck went over the edge of)
  // (and a highway map's roads as they are laid: a car park's level carried over the road beside it was a step in a climb)
  const padKeep = M.wornTracks ? (idx) => (tD[idx] === 255 ? 1 : smoothstep(trailW(idx) + 0.5, trailW(idx) + 3, trailD(idx))) : M.highway ? (idx) => (tD[idx] === 255 ? 1 : smoothstep(trailW(idx) + 1, trailW(idx) + 8, trailD(idx))) : () => 1;
  for (const L of landmarks) {
    const pad = pads[L.type] || 0;
    // (a car park beside a road, however the land falls away there: level with the road)
    L.y = L.level ? hAt(...L.level) : hAt(L.x, L.z);
    if (!pad) continue;
    const h0 = L.y;
    const ci = Math.round((L.x - GRID_ORIGIN) / RES), ck = Math.round((L.z - GRID_ORIGIN) / RES), Rr = Math.ceil((pad + 6) / RES);
    for (let k = ck - Rr; k <= ck + Rr; k++) for (let i = ci - Rr; i <= ci + Rr; i++) {
      if (i < 0 || k < 0 || i >= N || k >= N) continue;
      const idx = k * N + i;
      H[idx] = lerp(H[idx], h0, smoothstep(pad + 6, pad, hyp(GRID_ORIGIN + i * RES - L.x, GRID_ORIGIN + k * RES - L.z)) * padKeep(idx));
    }
  }
  ctx.landmarks = landmarks;
  // the map's last word on its ground, once everything is cut into it (a stretch between two maps meets them here)
  G.finish?.(ctx);
  // (in the open world, where a coarser map beside it was laid onto its edge: that edge straight between the other's
  // points, as the other's ground is drawn and driven between them, so the two meet all along it with no crack)
  for (const e of M.evenEdges || []) evenEdge(H, N, RES, GRID_ORIGIN, e);
  await tick(0.7, 'Laying the ground');

  // ---- surfaces
  const waterAt = (x, z) => {
    const i = Math.round((x - GRID_ORIGIN) / WATER_RES), k = Math.round((z - GRID_ORIGIN) / WATER_RES);
    if (i < 0 || k < 0 || i >= WATER_N || k >= WATER_N) return NO_WATER;
    return W[k * WATER_N + i];
  };
  ctx.waterAt = waterAt;
  const GARDEN = M.rockGarden, WASH = M.sandWash;
  const lakeShoreR2 = lake ? (lake.r * 1.3 * (lake.lobes ? 1 + lake.lobes : 1) * LK) ** 2 : 0, washR2 = WASH ? 1.3 * WASH.r * WASH.r : 0, gardenR2 = GARDEN ? 1.3 * GARDEN.r * GARDEN.r : 0;
  for (let k = 0; k < N; k++) {
    const z = GRID_ORIGIN + k * RES;
    const k0 = Math.max(0, k - 1), k1 = Math.min(N - 1, k + 1);
    for (let i = 0; i < N; i++) {
      const x = GRID_ORIGIN + i * RES;
      const idx = k * N + i;
      const h = H[idx];
      const i0 = Math.max(0, i - 1), i1 = Math.min(N - 1, i + 1);
      const gx = (H[k * N + i1] - H[k * N + i0]) / ((i1 - i0) * RES), gz = (H[k1 * N + i] - H[k0 * N + i]) / ((k1 - k0) * RES);
      const sl = Math.sqrt(gx * gx + gz * gz);
      let s = SURFACE.GRASS;
      if (vnoise(x / 13, z / 13, S + 70) > 0.8) s = SURFACE.DIRT;
      const rd = riverD(idx), rh = riverHalf(idx);
      // snow and rock on the heights and the steeps
      const snowLine = snowAt(x, z);
      if (h > snowLine - 30 && h > snowLine + 28 * (vnoise(x / 60, z / 60, S + 71) * 2 - 1)) s = sl > 1.1 ? SURFACE.ROCK : SURFACE.SNOW;
      else if (sl > 1.0 || (sl > 0.68 && vnoise(x / 11, z / 11, S + 72) > 0.45)) s = SURFACE.ROCK;
      if (GARDEN) {
        const gdx = x - GARDEN.x, gdz = z - GARDEN.z;
        if (gdx * gdx + gdz * gdz < gardenR2 && Math.sqrt(gdx * gdx + gdz * gdz) < GARDEN.r * (0.8 + 0.3 * vnoise(x / 20, z / 20, S + 73))) s = SURFACE.ROCK;
      }
      // sand on the lake shore, the wash and the river's banks
      if (lake) {
        const lx = x - lake.x, lz = z - lake.z, l2 = lx * lx + lz * lz;
        if (l2 < lakeShoreR2 && h < lake.level + 1.6 && lakeD(lx, lz) < lake.r * 1.12 + 6 * vnoise(x / 15, z / 15, S + 74)) s = SURFACE.SAND;
      }
      if (WASH) {
        const sx = x - WASH.x, sz = z - WASH.z;
        if (sx * sx + sz * sz < washR2 && Math.sqrt(sx * sx + sz * sz) < WASH.r * (0.75 + 0.4 * vnoise(x / 25, z / 25, S + 75))) s = SURFACE.SAND;
      }
      if (washD(x, z) < 15 + 5 * vnoise(x / 12, z / 12, S + 79)) s = SURFACE.SAND;
      if (rd < rh + 4 && rd >= rh - 0.5) s = vnoise(x / 9, z / 9, S + 76) > 0.45 ? SURFACE.SAND : SURFACE.GRAVEL;
      // the bog
      if (BOG) {
        const bx = x - BOG.x, bz = z - BOG.z;
        if (Math.abs(bx) < BOG.rx * 1.4 && Math.abs(bz) < BOG.rx * 1.4) {
          const bu = (bx * bogC + bz * bogS) / BOG.rx, bv = (-bx * bogS + bz * bogC) / BOG.rz, b2 = bu * bu + bv * bv;
          if (b2 < 1.6 && b2 < 1 + 0.35 * fbm(x / 14, z / 14, 2, S + 77)) s = SURFACE.MUD;
        }
      }
      // the map's own ground (plantations, paddies, quarries)
      if (G.surface) s = G.surface(x, z, h, sl, s, idx, ctx);
      // trails and road (on top)
      const td = trailD(idx), tw = trailW(idx);
      // (up in the snow a trail is the lookout's gravel track, ploughed, with the snow banked either side)
      // (a trail laid with its own surface, tr.surface: a logging road's gravel over whatever it crosses)
      // (and over bare rock where the map has it on bedrock, G.bedrock: worn into it no further)
      // (or on whatever ground it crosses, where the map leaves its tracks unmade: G.track(surface, slope) gives it, or nothing)
      const kept = td < tw * 0.95 && trailK(idx) === 1 && !tpSf[tI[idx]] ? G.track?.(s, sl, x, z) : undefined;
      if (kept !== undefined) s = kept;
      else if (tpP[tI[idx]] && td >= tw * 0.95 && td < tw + 4) s = SURFACE.SNOW;
      // (a hard shoulder, tr.apron: tarmac past its edge lines)
      // (and a tarred road's laid a little past its edge, so that the ground's own torn edge is out under the shoulder render/RoadWear.js paints, not in over its lines)
      else if (td < tw * 0.95 || (M.highway && tpA[tI[idx]] && td < tw + tpA[tI[idx]] + 0.9) || (tpT[tI[idx]] && td < tw + 0.35 + RES * 0.35)) s = trailK(idx) === 2 || tpSf[tI[idx]] ? tpR[tI[idx]] : s === SURFACE.SNOW ? SURFACE.GRAVEL : (s === SURFACE.MUD ? SURFACE.MUD : s === SURFACE.ROCK && (sl > 0.5 || G.bedrock?.(x, z)) ? SURFACE.ROCK : SURFACE.DIRT);
      else if (td < tw + 1.6 && (s === SURFACE.GRASS || s === M.vergeOf) && vnoise(x / 3, z / 3, S + 78) > 0.4) s = SURFACE.DIRT;
      // (a muddy stretch: a track and its verges mud, a road's verges)
      if (td < tw + 3 && tpM[tI[idx]] && s !== SURFACE.RIVERBED && s !== SURFACE.SNOW && s !== SURFACE.ICE && s !== SURFACE.ROAD) {
        if (trailK(idx) === 1 ? td < tw + 2.5 && !tpSf[tI[idx]] : td >= tw * 0.95) s = SURFACE.MUD;
      }
      // under water (a track's crossing of a pool: stones on its floor, driven there till the mud was gone)
      const wl = waterAt(x, z);
      if (wl > NO_WATER && h < wl - 0.05 && !(M.roadSurface !== undefined && s === M.roadSurface) && !M.spate) s = rd < rh + 1 || (!M.mudBed && h < wl - 0.35 && td < tw + 1.5) ? SURFACE.RIVERBED : s === SURFACE.MUD ? SURFACE.MUD : s === SURFACE.SAND && M.sandBed ? SURFACE.SAND : SURFACE.RIVERBED;
      surf[idx] = s;
    }
    if (k % yieldEvery === 0) await tick(0.7 + 0.12 * k / N, 'Laying the ground');
  }
  for (const [fields, ground] of [[mudFields, SURFACE.MUD], [rockFields, SURFACE.ROCK]]) {
    for (const f of fields) {
      const ci = Math.round((f.x - GRID_ORIGIN) / RES), ck = Math.round((f.z - GRID_ORIGIN) / RES), Rr = Math.ceil(f.r * 1.2 / RES);
      for (let k = Math.max(0, ck - Rr); k <= Math.min(N - 1, ck + Rr); k++) for (let i = Math.max(0, ci - Rr); i <= Math.min(N - 1, ci + Rr); i++) {
        const idx = k * N + i, s = surf[idx];
        if (fieldE(f, GRID_ORIGIN + i * RES, GRID_ORIGIN + k * RES) >= 1 || s === SURFACE.RIVERBED || s === SURFACE.SNOW || s === SURFACE.ROAD) continue;
        if (trailD(idx) < trailW(idx) && (trailK(idx) === 2 || tpSf[tI[idx]])) continue;
        surf[idx] = ground;
      }
    }
  }
  // (the rock fields by 128 m cell, for the trees to keep off them)
  const rockCells = new Map();
  for (const f of rockFields) {
    for (let cz = Math.floor((f.z - f.r * 1.2) / 128); cz <= Math.floor((f.z + f.r * 1.2) / 128); cz++) {
      for (let cx = Math.floor((f.x - f.r * 1.2) / 128); cx <= Math.floor((f.x + f.r * 1.2) / 128); cx++) {
        const key = cz * 1000 + cx;
        if (!rockCells.has(key)) rockCells.set(key, []);
        rockCells.get(key).push(f);
      }
    }
  }
  if (rockFields.length) ctx.rockField = (x, z) => (rockCells.get(Math.floor(z / 128) * 1000 + Math.floor(x / 128)) || []).some((f) => fieldE(f, x, z) < 1.05);
  for (const pd of puddles) {
    const ci = Math.round((pd.x - GRID_ORIGIN) / RES), ck = Math.round((pd.z - GRID_ORIGIN) / RES), Rr = Math.ceil((pd.r + 1.5) / RES);
    for (let k = ck - Rr; k <= ck + Rr; k++) for (let i = ci - Rr; i <= ci + Rr; i++) {
      if (i < 0 || k < 0 || i >= N || k >= N) continue;
      if (hyp(GRID_ORIGIN + i * RES - pd.x, GRID_ORIGIN + k * RES - pd.z) < pd.r + 1.2 && surf[k * N + i] !== SURFACE.SNOW) surf[k * N + i] = SURFACE.MUD;
    }
  }

  // (a track that climbs drains: its mud washed off to the firm earth under it, on any grade a truck could not pull up in
  // it, with a ragged edge; and where it crosses a pool deeper than the hubs, a floor of stones, the mud long driven off)
  const wt = M.wornTracks ? new WornTracks(M, HALF) : null;
  const bogs = mudFields.filter((f) => f.bog);
  for (const L of wt?.lines || []) {
    const a = {}, b = {}, q = {};
    for (let s = 0; s <= L.len; s += RES / 2) {
      if (!wt.pointAt(L, Math.max(0, s - 5), a) || !wt.pointAt(L, Math.min(L.len, s + 5), b) || !wt.pointAt(L, s, q)) continue;
      const steep = Math.abs(hAt(b.x, b.z) - hAt(a.x, a.z)) / 10;
      const deep = waterAt(q.x, q.z) - hAt(q.x, q.z) > 0.4;
      // (a bog a map put on it is one: nothing drains there but a real bank)
      const bog = bogs.some((f) => hyp(f.x - q.x, f.z - q.z) < f.r * 0.8);
      // (and one with no bottom has none under the water either; nor has a map's standing water, M.mudBed)
      if (deep && (bogs.some((f) => f.bog?.bed && hyp(f.x - q.x, f.z - q.z) < f.r) || (M.mudBed && riverD(cellOf(q.x, q.z)) > riverHalf(cellOf(q.x, q.z)) + 2))) continue;
      if (!deep && steep < (bog ? 0.13 : 0.06) + 0.03 * vnoise(s / 7, L.seed % 1000, S + 402)) continue;
      const w = (L.width || 2.3) + 0.4 + 1.2 * vnoise(s / 3, L.seed % 1000, S + 403);
      for (let u = -w; u <= w; u += RES / 2) {
        const idx = cellOf(q.x - q.dz * u, q.z + q.dx * u);
        if (surf[idx] === SURFACE.MUD) surf[idx] = deep ? SURFACE.RIVERBED : SURFACE.DIRT;
      }
    }
  }

  // ---- the graded trails' obstacles (world/Obstacles.js), planned over the ground as it lies, and their own ground
  // laid under them: a ledge's bedrock, a gully's shingle, a hole's mud (their stones with the boulders, below)
  const obstacles = {}, stones = [];
  if (M.wornTracks && M.trails.some((t) => t.hard > 1)) {
    const worn = new WornTracks(M, HALF), p = {}, near = new Map(), CELL = 16;
    M.trails.forEach((t, i) => { for (const [x, z] of trailPts[i]) { const k = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`; if (!near.has(k)) near.set(k, []); near.get(k).push(x, z, i); } });
    const straights = (M.events || []).filter((e) => e.kind !== 'trail').map((e) => (e.kind === 'line' ? e.line : [e.start, ...e.gates]));
    const lineOff = (l, x, z) => {
      let d = Infinity;
      for (let q = 1; q < l.length; q++) {
        const [ax, az] = l[q - 1], bx = l[q][0] - ax, bz = l[q][1] - az, t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1), 0, 1);
        d = Math.min(d, hyp(x - ax - bx * t, z - az - bz * t));
      }
      return d;
    };
    const meets = (x, z, i, r) => {
      const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
      for (let c = cz - 1; c <= cz + 1; c++) for (let a = cx - 1; a <= cx + 1; a++) { const l = near.get(`${a},${c}`); if (l) for (let q = 0; q < l.length; q += 3) if (l[q + 2] !== i && hyp(l[q] - x, l[q + 1] - z) < r) return true; }
      return false;
    };
    for (const L of worn.lines) {
      const ti = M.trails.findIndex((t) => t.name === L.name);
      if (L.hard < 2 || M.trails.filter((t) => t.name === L.name).length > 1) continue;
      const seen = new Map();
      const at = (s) => {
        const key = Math.round(s);
        if (seen.has(key)) return seen.get(key);
        const g = { ok: false, ground: 'earth', grade: 0, fall: 0, woods: !!M.trailWoods, rocky: false, dry: M.mudTracks === 0, clay: !!M.clay };
        seen.set(key, g);
        if (!worn.pointAt(L, s, p)) return g;
        const { x, z, dx, dz } = p, lx = -dz, lz = dx, idx = cellOf(x, z), sf = surf[idx], h = hAt(x, z);
        // (G.plain: where a map's own ground, its dunes or its pits, is obstacle enough; so is a bog)
        if (G.plain?.(x, z) || bogs.some((f) => hyp(f.x - x, f.z - z) < f.r + 6)) return g;
        if (HALF - Math.max(Math.abs(x), Math.abs(z)) < 60 || sf === SURFACE.ROAD || sf === SURFACE.RIVERBED || sf === SURFACE.ICE || riverD(idx) < riverHalf(idx) + 9) return g;
        if (meets(x, z, ti, 13) || hyp(x - STATION.x, z - STATION.z) < (M.calm ?? 45) || straights.some((l) => lineOff(l, x, z) < 14) || BEACONS.some((b) => hyp(x - b.x, z - b.z) < 7)) return g;
        if (landmarks.some((q) => q.type !== 'sign' && hyp(x - q.x, z - q.z) < 17)) return g;
        for (const [a, b] of [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]]) if (waterAt(x + a, z + b) > hAt(x + a, z + b) - 0.1) return g;
        g.ok = true;
        g.ground = sf === SURFACE.ROCK ? 'rock' : sf === SURFACE.MUD ? 'mud' : sf === SURFACE.SAND ? 'sand' : sf === SURFACE.SNOW ? 'snow' : 'earth';
        let rk = 0;
        for (let a = 0; a < 8; a++) if (surf[cellOf(x + 9 * Math.cos(a * 0.785), z + 9 * Math.sin(a * 0.785))] === SURFACE.ROCK) rk++;
        g.rocky = rk > 2;
        g.grade = (hAt(x + dx * 6, z + dz * 6) - hAt(x - dx * 6, z - dz * 6)) / 12;
        const l = hAt(x + lx * 9, z + lz * 9) - h, r = hAt(x - lx * 9, z - lz * 9) - h;
        g.fall = Math.min(l, r) < -2 ? (l < r ? 1 : -1) : 0;
        return g;
      };
      const list = planObstacles(L, at, M.crawl || 0);
      if (!list.length) continue;
      obstacles[L.name] = list;
      for (const o of list) {
        const rocky = at((o.a + o.b) / 2).rocky || at((o.a + o.b) / 2).ground === 'rock';
        const lay = o.k === 'ledges' ? SURFACE.ROCK : o.k === 'rocks' ? (rocky ? SURFACE.ROCK : M.slick ? SURFACE.DIRT : SURFACE.GRAVEL) : o.k === 'washout' ? (M.slick ? SURFACE.DIRT : SURFACE.GRAVEL) : o.k === 'hole' ? SURFACE.MUD : -1;
        for (let s = o.a + 1; lay >= 0 && s <= o.b - 1; s += RES / 2) {
          if (!worn.pointAt(L, s, p)) continue;
          const w = o.w + (vnoise(s / 2.3, o.seed, S + 401) - 0.35) * 2;
          for (let u = -w; u <= w; u += RES / 2) {
            const idx = cellOf(p.x - p.dz * u, p.z + p.dx * u), q = surf[idx];
            if (q !== SURFACE.SNOW && q !== SURFACE.ROAD && q !== SURFACE.RIVERBED) surf[idx] = lay;
          }
        }
        // (on a map whose tracks have no bottom, M.trackSoft, a log road's two ends made up with earth: a truck sunk to its
        // axles in front of one met the first log as a wall)
        if (o.k === 'corduroy' && M.trackSoft) for (const s0 of [o.a - 4.5, o.b - 0.5]) for (let s = s0; s <= s0 + 5; s += RES / 2) {
          if (!worn.pointAt(L, s, p)) continue;
          for (let u = -2.6; u <= 2.6; u += RES / 2) { const idx = cellOf(p.x - p.dz * u, p.z + p.dx * u); if (surf[idx] === SURFACE.MUD) surf[idx] = SURFACE.DIRT; }
        }
        // (its blocks beside the track kept off any other way through there, and off this one's next bend)
        if (o.k === 'rocks') for (const q of stonesOf(o)) {
          if (!worn.pointAt(L, q.s, p)) continue;
          const x = p.x - p.dz * q.u, z = p.z + p.dx * q.u, h = worn.nearest(x, z);
          if (h && Math.abs(h.s - q.s) > 6) continue;
          if (M.trails.some((t, i) => t.name !== L.name && trailPts[i].some((c) => hyp(c[0] - x, c[1] - z) < (t.width || 2.2) + q.size + 1))) continue;
          stones.push({ ...q, x, z });
        }
      }
    }
  }

  // ---- boulders
  await tick(0.84, 'Rolling boulders');
  const boulders = [];
  const addBoulder = (x, z, size, bury = 0.38, rnd = R) => {
    const rx = size * (0.8 + 0.5 * rnd()), rz = size * (0.8 + 0.5 * rnd()), ry = size * (0.55 + 0.35 * rnd());
    boulders.push({ x, y: hAt(x, z) - ry * bury, z, rx, ry, rz, yaw: rnd() * Math.PI * 2, shade: rnd() });
  };
  // the rock garden: a field of boulders with a way through for the bold
  if (GARDEN) {
    for (let n = 0; n < 340; n++) {
      const a = R() * Math.PI * 2, d = Math.sqrt(R()) * GARDEN.r;
      const x = GARDEN.x + Math.cos(a) * d, z = GARDEN.z + Math.sin(a) * d;
      if (BEACONS.some((b) => hyp(x - b.x, z - b.z) < 6)) continue;
      addBoulder(x, z, 0.6 + R() * 0.9 + R() * R() * 1.3, 0.22 + R() * 0.22);
    }
  }
  // the rock fields' boulders: big ones off the track, on it only small ones bedded down, to crawl over
  for (const f of rockFields) {
    for (let n = Math.round(Math.PI * f.r * f.r / 26); n > 0; n--) {
      const a = RK() * Math.PI * 2, d = Math.sqrt(RK()) * f.r * 0.95, x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d, roll = RK();
      const idx = cellOf(x, z), on = trailD(idx) < trailW(idx) + 2;
      if ((on && (roll < 0.6 || trailK(idx) === 2)) || onCourse(x, z, 5) || BEACONS.some((b) => hyp(x - b.x, z - b.z) < 6)) continue;
      if (on) addBoulder(x, z, 0.25 + 0.25 * RK(), 0.5, RK);
      else addBoulder(x, z, 0.4 + RK() * 0.9 + RK() * RK() * 1.8, 0.2 + RK() * 0.2, RK);
    }
  }
  // along the river and on the rocky steeps, and here and there on open ground (a map's looseRocks: so many times the
  // usual)
  // (as many as the map's area holds, unless it says how many)
  const area = (HALF / 1024) ** 2, bDraws = Math.round(9000 * area), bMax = M.boulderMax ?? Math.round(1400 * area * Math.max(1, M.looseRocks ?? 1));
  for (let n = 0; n < bDraws && boulders.length < bMax; n++) {
    const x = (R() * 2 - 1) * (HALF - 30), z = (R() * 2 - 1) * (HALF - 30);
    const idx = cellOf(x, z), s = surf[idx];
    const nearRiver = riverD(idx) < riverHalf(idx) + 6;
    const p = s === SURFACE.ROCK ? 0.35 : nearRiver ? 0.25 : s === SURFACE.SNOW ? 0.05 : 0.012 * (M.looseRocks ?? 1);
    if (R() > p) continue;
    // (clear of the road: a wide one's tarmac too, on a map that scatters them about: looseRocks)
    if (trailD(idx) < (M.looseRocks ? trailW(idx) + 3 : 4.5) || hyp(x - STATION.x, z - STATION.z) < (M.looseRocks ? 50 : 80)) continue;
    addBoulder(x, z, 0.4 + R() * R() * (s === SURFACE.ROCK ? 2.4 : 1.3));
    if (onCourse(x, z, 9)) boulders.pop();                            // (after its draws: the rest stays as it was)
  }
  G.boulders?.(ctx, addBoulder, boulders);
  // (a trail's rock gardens': bedded down, standing out as far as they were planned to)
  for (const q of stones) { const ry = q.top / 0.62; boulders.push({ x: q.x, y: hAt(q.x, q.z) - ry * 0.38, z: q.z, rx: q.size, ry, rz: q.size * 0.85, yaw: q.yaw, shade: q.shade }); }
  // the trials line: the big boulders on it rolled aside, the small ones bedded down to rocks a truck can crawl over or
  // straddle
  const tl = slalomLine(M);
  if (tl) {
    for (const b of boulders) {
      const Rb = Math.max(b.rx, b.rz);
      let on = false;
      for (let k = 1; k < tl.length && !on; k++) {
        const [ax, az] = tl[k - 1], [bx, bz] = tl[k], dx = bx - ax, dz = bz - az;
        const t = clamp(((b.x - ax) * dx + (b.z - az) * dz) / (dx * dx + dz * dz), 0, 1);
        on = hyp(b.x - ax - dx * t, b.z - az - dz * t) < Rb + 2.2;
      }
      if (!on) continue;
      const g = hAt(b.x, b.z);
      if (Rb > 1) b.gone = true;
      else if (b.y + b.ry - g > 0.3) b.y = g + 0.3 - b.ry;
    }
    const keep = boulders.filter((b) => !b.gone); boulders.length = 0; boulders.push(...keep);
  }

  // ---- a rocky hill's own rock (M.rockRelief, with its own draws, so a map without it is as it was): tors on its
  // crests, free-standing stacks of the blocks their rock's joints and beds part it into, rising from bare rock on the
  // rounded top; the blocks they have shed strewn down the slope below them in trails (clitter); and at the foot of
  // each rock face the stones it has shed lying in an apron (talus), the bigger ones rolled the farther. All of it
  // clear of the tracks, the courses, the buildings and the beacons.
  const torSites = [];
  if (M.rockRelief) {
    const RS = rng(S + 371);
    const clearOf = (x, z, r) => Math.abs(x) < HALF - r - 30 && Math.abs(z) < HALF - r - 30 && !onCourse(x, z, r + 10)
      && hyp(x - STATION.x, z - STATION.z) > r + 90 && !landmarks.some((L) => hyp(L.x - x, L.z - z) < r + 30) && !BEACONS.some((b) => hyp(b.x - x, b.z - z) < r + 8);
    const offTrack = (x, z, m) => { const c = cellOf(x, z); return trailD(c) > trailW(c) + m; };
    const dry = (x, z) => waterAt(x, z) < hAt(x, z) - 0.3;
    const slopeAt = (x, z) => [(hAt(x + 1, z) - hAt(x - 1, z)) / 2, (hAt(x, z + 1) - hAt(x, z - 1)) / 2];
    // a block (b: which of the block shapes): its half-sizes, sunk `bury` of its height into the ground at its foot or
    // stood on the block under it (on: that block's top)
    const block = (x, z, w, d, hgt, yaw, on) => {
      const ry = hgt / 2, y = on === undefined ? hAt(x, z) - ry * 0.3 : on + ry * 0.62;
      boulders.push({ x, y, z, rx: w, ry, rz: d, yaw, shade: RS(), block: Math.floor(RS() * 6) });
      return y + ry * 0.66;
    };
    // the crests: on a 24 m lattice, the points higher than all round them out to 60 m that stand 6 m or more over the
    // ring 60 m out, below the snow, the most prominent first, 250 m apart
    const cand = [];
    for (let z = GRID_ORIGIN + 90; z < HALF - 90; z += 24) for (let x = GRID_ORIGIN + 90; x < HALF - 90; x += 24) {
      const h = hAt(x, z);
      let top = true, ring = 0;
      for (let a = 0; a < 12 && top; a++) {
        const c = Math.cos(a * Math.PI / 6), sn = Math.sin(a * Math.PI / 6), far = hAt(x + c * 60, z + sn * 60);
        if (hAt(x + c * 30, z + sn * 30) > h || far > h) top = false;
        ring += far;
      }
      if (top && h - ring / 12 > 6 && h < snowAt(x, z) - 20 && dry(x, z)) cand.push([h - ring / 12, x, z]);
    }
    cand.sort((a, b) => b[0] - a[0]);
    for (const [, cx, cz] of cand) {
      if (torSites.length >= (M.tors ?? 4)) break;
      const x = cx + (RS() - 0.5) * 16, z = cz + (RS() - 0.5) * 16, r = 8 + 6 * RS();
      if (torSites.some((t) => hyp(t.x - x, t.z - z) < 250) || !clearOf(x, z, r + 8) || !offTrack(x, z, r + 8)) continue;
      torSites.push({ x, z, r });
      // its bare rock, ragged-edged
      const ci = Math.round((x - GRID_ORIGIN) / RES), ck = Math.round((z - GRID_ORIGIN) / RES), Rr = Math.ceil(r * 1.5 / RES);
      for (let k = Math.max(0, ck - Rr); k <= Math.min(N - 1, ck + Rr); k++) for (let i = Math.max(0, ci - Rr); i <= Math.min(N - 1, ci + Rr); i++) {
        const px = GRID_ORIGIN + i * RES, pz = GRID_ORIGIN + k * RES;
        if (hyp(px - x, pz - z) < r * (0.85 + 0.55 * vnoise(px / 5, pz / 5, S + 372)) && dry(px, pz)) surf[k * N + i] = SURFACE.ROCK;
      }
      // its stacks, set out along its joints (turned the same way): a few columns of two or three blocks, the lower
      // ones broader, each a little off the one under it
      const th = RS() * Math.PI, ca = Math.cos(th), sa = Math.sin(th), cols = 3 + Math.floor(RS() * 4);
      for (let c = 0; c < cols; c++) {
        const u = (RS() - 0.5) * r * 0.8, v = (RS() - 0.5) * r * 0.45, W = 1.3 + RS() * 1.5;
        const bx = x + ca * u - sa * v, bz = z + sa * u + ca * v;
        let top;
        for (let k = 0, n = 1 + Math.floor(RS() * 3.3); k < n; k++) {
          const f = 1 - 0.14 * k, ox = k ? (RS() - 0.5) * 0.6 : 0, oz = k ? (RS() - 0.5) * 0.6 : 0;
          top = block(bx + ox, bz + oz, W * (0.85 + 0.3 * RS()) * f, W * (0.65 + 0.3 * RS()) * f, 1.1 + RS() * 0.9, th + (RS() - 0.5) * 0.25, top);
        }
      }
      // the clitter: trails of fallen blocks down the steepest way off it, thinning out
      for (let t = 0, nt = 2 + Math.floor(RS() * 3); t < nt; t++) {
        let px = x + (RS() - 0.5) * r, pz = z + (RS() - 0.5) * r;
        for (let st = 0; st < 16; st++) {
          const [gx, gz] = slopeAt(px, pz), gl = hyp(gx, gz);
          if (gl < 0.05) { px += (RS() - 0.5) * 6; pz += (RS() - 0.5) * 6; continue; }
          const step = 2.5 + RS() * 3.5;
          px -= gx / gl * step + (RS() - 0.5) * 2.4; pz -= gz / gl * step + (RS() - 0.5) * 2.4;
          if (!clearOf(px, pz, 2) || !offTrack(px, pz, 2.5) || !dry(px, pz)) break;
          if (RS() < 0.8 - st * 0.03) { const w = (0.5 + RS() * 0.9) * (1 - st * 0.025); block(px, pz, w, w * (0.6 + 0.4 * RS()), w * (0.8 + 0.6 * RS()), RS() * Math.PI); }
        }
      }
    }
    // talus: at the foot of each rock face, where the ground below it eases to between 7 and 40 degrees, the stones
    // it has shed, thickest close under it, the bigger ones farther out
    const nTal = Math.round(2600 * area * (M.talus ?? 1));
    for (let n = 0, tries = 0; n < nTal && tries < nTal * 40; tries++) {
      const x = (RS() * 2 - 1) * (HALF - 40), z = (RS() * 2 - 1) * (HALF - 40), idx = cellOf(x, z);
      const [gx, gz] = slopeAt(x, z), sl = hyp(gx, gz);
      if (sl > 0.85 || sl < 0.12 || surf[idx] === SURFACE.RIVERBED || surf[idx] === SURFACE.ROAD || surf[idx] === SURFACE.SNOW) continue;
      let face = 0;
      for (let d = 3; d <= 21 && !face; d += 3) {
        const ux = x + gx / sl * d, uz = z + gz / sl * d, [hx, hz] = slopeAt(ux, uz);
        if (hyp(hx, hz) > 1.05 && surf[cellOf(ux, uz)] === SURFACE.ROCK) face = d;
      }
      if (!face || RS() > 1.15 - face / 21 || !offTrack(x, z, 2) || onCourse(x, z, 6) || !dry(x, z) || !clearOf(x, z, 1)) continue;
      addBoulder(x, z, 0.16 + RS() * RS() * 0.6 + face / 21 * 0.3, 0.22 + RS() * 0.18, RS);
      n++;
    }
    // (the trees keep off a tor's bare rock as off a field of rock)
    const inField = ctx.rockField;
    ctx.rockField = (x, z) => !!inField?.(x, z) || torSites.some((t) => hyp(t.x - x, t.z - z) < t.r * 1.4);
  }

  // ---- trees
  await tick(0.9, 'Planting the forest');
  const trees = { x: [], y: [], z: [], r: [], h: [], type: [] };
  const clear = [...landmarks.map((L) => [L.x, L.z, L.type === 'station' ? 45 : L.type === 'fort' ? L.len / 2 + 15 : 16]), ...BEACONS.map((b) => [b.x, b.z, 12]), [STATION.x, STATION.z, 60]];
  if (G.trees) G.trees({ ...ctx, R, trees, clear, lake, boulders }); else {
    const STEP = 5;
    for (let z = GRID_ORIGIN + 3; z < HALF - 3; z += STEP) {
      for (let x = GRID_ORIGIN + 3; x < HALF - 3; x += STEP) {
        const px = x + (R() - 0.5) * STEP * 0.9, pz = z + (R() - 0.5) * STEP * 0.9;
        const idx = cellOf(px, pz);
        const s = surf[idx], h = H[idx];
        if (s === SURFACE.MUD || s === SURFACE.SAND || s === SURFACE.RIVERBED || s === SURFACE.GRAVEL || s === SURFACE.ROCK) continue;
        if (trailD(idx) < trailW(idx) + 3.2 || riverD(idx) < riverHalf(idx) + 3) continue;
        const wl = waterAt(px, pz);
        if (wl > NO_WATER && h < wl + 0.3) continue;
        let blocked = false;
        for (const [cx, cz, cr] of clear) if (Math.abs(px - cx) < cr && Math.abs(pz - cz) < cr && hyp(px - cx, pz - cz) < cr) { blocked = true; break; }
        if (blocked) continue;
        // forest density: patchy woods, thicker on the hills to the west and the north slopes, thin on the meadows
        let dens = 0.5 + 0.55 * fbm(px / 310, pz / 310, 3, S + 80) + 0.25 * fbm(px / 70, pz / 70, 2, S + 81);
        dens += smoothstep(-200, -800, px) * 0.35 + smoothstep(-100, -600, pz) * 0.2 - smoothstep(500, 950, pz) * 0.3;
        if (s === SURFACE.SNOW) dens *= 0.25;
        if (h > snowAt(px, pz) + 40) dens *= 0.3;
        dens = clamp(dens - 0.12, 0, 0.9) ** 1.9 * (M.woods ?? 1);
        if (R() > dens) continue;
        const nearWater = riverD(idx) < riverHalf(idx) + 12 || (lake && hyp(px - lake.x, pz - lake.z) < lake.r + 60);
        const type = nearWater && R() < 0.55 ? 2 : (h > 200 || R() < 0.35) ? 1 : (R() < 0.02 ? 3 : 0);
        const ht = type === 2 ? 9 + R() * 7 : type === 1 ? 11 + R() * 10 : type === 3 ? 7 + R() * 6 : 12 + R() * 11;
        if (onCourse(px, pz)) continue;                  // event courses are kept clear (after the draws: the rest stays put)
        trees.x.push(px); trees.y.push(hAt(px, pz)); trees.z.push(pz);
        trees.r.push(type === 2 ? 0.14 + R() * 0.08 : 0.18 + ht * 0.012 + R() * 0.06);
        trees.h.push(ht); trees.type.push(type);
      }
    }
  }

  // (none whose branches would reach through a tunnel's or a gallery's wall: taken out once all are planted, the rest where they were)
  if (M.highway?.tubes) { const T = trees, out = (i) => M.highway.tubes.some((q) => hyp(T.x[i] - q.near[0], T.z[i] - q.near[1]) < q.len / 2 + 25) && trailD(cellOf(T.x[i], T.z[i])) < trailW(cellOf(T.x[i], T.z[i])) + 3.4 + T.h[i] * 0.24; let n = 0; for (let i = 0; i < T.x.length; i++) { if (out(i)) continue; if (n !== i) for (const k in T) T[k][n] = T[k][i]; n++; } for (const k in T) T[k].length = n; }

  // ---- the last of the ground, now that all is set out on it (so that nothing is set out differently for it), and everything set down on that
  // (how high each rock sits over the grid's point by it, as it was set: kept)
  const seat = boulders.map((b) => (b.block === undefined && b.pillar === undefined ? b.y - hAt(b.x, b.z) : null));
  // (how far off a track's bed the ground is, m: none of this raises a step beside one, or in it)
  ctx.offTrack = (idx) => (tD[idx] === 255 ? 25 : trailD(idx) - trailW(idx));
  // (a tarred road whole where a gravel one or a track comes onto it: that one's surface was laid across half of it)
  for (let p = 0; p < tpX.length; p++) {
    if (!tpT[p]) continue; const r = tpW[p] + 0.35 + RES * 0.35, n = Math.ceil(r / RES), ci = Math.round((tpX[p] - GRID_ORIGIN) / RES), ck = Math.round((tpZ[p] - GRID_ORIGIN) / RES);
    for (let k = Math.max(0, ck - n); k <= Math.min(N - 1, ck + n); k++) for (let i = Math.max(0, ci - n); i <= Math.min(N - 1, ci + n); i++) if (hyp(GRID_ORIGIN + i * RES - tpX[p], GRID_ORIGIN + k * RES - tpZ[p]) < r) surf[k * N + i] = SURFACE.ROAD;
  }
  G.last?.(ctx);
  settlePuddles({ H, N, RES, W, WATER_N, WATER_RES, O: GRID_ORIGIN, puddles, NO_WATER });
  if (!M.tide) holdWater({ H, N, RES, W, WATER_N, WATER_RES, O: GRID_ORIGIN, HALF, landmarks, offTrack: ctx.offTrack });
  for (const [name, x, z, r] of M.ease || []) easeStep({ H, N, RES, O: GRID_ORIGIN, tr: M.trails.find((t) => t.name === name), x, z, r });
  // (no loose stone on a made road)
  const road = (b) => { const o = cellOf(b.x, b.z); return surf[o] === SURFACE.ROAD || tD[o] !== 255 && tpK[tI[o]] === 2 && trailD(o) < trailW(o) + b.rx * 0.6; };
  // (nor one stuck to the face of a cliff: it lies at its foot or not at all; nor where a map keeps its ground clear, G.clear)
  const sheer = (b) => { const r = Math.max(0.8, b.rx), at = (x, z) => between4(H, N, RES, GRID_ORIGIN, x, z); return Math.hypot(at(b.x + r, b.z) - at(b.x - r, b.z), at(b.x, b.z + r) - at(b.x, b.z - r)) / (2 * r) > 1.15; };
  for (let i = boulders.length - 1; i >= 0; i--) if (seat[i] !== null && (road(boulders[i]) || sheer(boulders[i]) || G.clear?.(boulders[i].x, boulders[i].z))) { boulders.splice(i, 1); seat.splice(i, 1); }
  settle({ H, N, RES, O: GRID_ORIGIN, trees, boulders, seat });

  // ---- beacons, building colliders (rows of posts along the walls)
  const beacons = BEACONS.map((b) => ({ ...b, y: hAt(b.x, b.z) }));
  const posts = [];
  // (follow: each post on the ground under it, rather than all on the building's floor)
  const wall = (L, x0, z0, x1, z1, r = 0.5, follow = false) => {
    const c = Math.cos(L.yaw), s = Math.sin(L.yaw);
    const n = Math.max(1, Math.round(hyp(x1 - x0, z1 - z0) / 0.9));
    for (let k = 0; k <= n; k++) {
      const lx = lerp(x0, x1, k / n), lz = lerp(z0, z1, k / n), x = L.x + lx * c + lz * s, z = L.z - lx * s + lz * c;
      posts.push({ x, y: follow ? hAt(x, z) : L.y, z, r });
    }
  };
  for (const L of landmarks) (G.walls?.[L.type] || WALLS[L.type])?.(L, wall);

  await tick(1, 'Ready');
  return {
    // (heights and places in whole steps of a millimetre: a file keeps those in a fifth of the room, world/MapFile.js)
    map: M, farHeight: LF.farHeight,
    N, res: RES, origin: GRID_ORIGIN, half: HALF, heights: inSteps(H), surface: surf,
    water: W, waterN: WATER_N, waterRes: WATER_RES,
    lake, bogFloor, puddles, mudFields: mudFields.map((f) => [f.x, f.z, f.r]), deepBogs, rockFields: rockFields.map((f) => [f.x, f.z, f.r]), tors: torSites.map((t) => [t.x, t.z, t.r]),
    trees: { x: inSteps(Float32Array.from(trees.x)), y: inSteps(Float32Array.from(trees.y)), z: inSteps(Float32Array.from(trees.z)), r: inSteps(Float32Array.from(trees.r)), h: inSteps(Float32Array.from(trees.h)), type: Uint8Array.from(trees.type), count: trees.x.length },
    boulders, beacons, landmarks, posts, obstacles,
    trails: trailLines,
    river: { points: RIVER ? spline(RVR.points, 6).map(([x, z]) => { const n = riverNear(x, z); return [x, z, n.level, lerp(RVR.widthStart, RVR.widthEnd, n.s) / 2]; }) : [] },
    extra: K.out || {},
    genMs: Date.now() - t0,
  };
}
