// What the Wilds' four maps share (world/maps/wilds.js): how their tracks are made, their woods, and the shapes they
// are cut from. Each is a 2 km square, as the maps of the mud-and-timber truck games are (their editor's own guide, and
// players' measurements of them: a kilometre to two a side), so there is something to drive every few dozen metres.
import { SURFACE } from '../../physics/Surfaces.js';
import { hash2 } from '../Noise.js';
import { HIGHLAND, ALPINE, alpine, plant, clamp, lerp, smoothstep, vnoise, hyp } from './country.js';

/** Gradient noise, about -1 to 1: rounder than Noise.js's value noise, which lays hills this big out along its grid. */
const DIRS = Array.from({ length: 64 }, (_, i) => [Math.cos(i * Math.PI / 32), Math.sin(i * Math.PI / 32)]);
const grad = (ix, iz, seed, dx, dz) => { const g = DIRS[Math.floor(hash2(ix, iz, seed) * 64)]; return g[0] * dx + g[1] * dz; };
function gnoise(x, z, seed) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), w = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  const a = grad(ix, iz, seed, fx, fz), b = grad(ix + 1, iz, seed, fx - 1, fz), c = grad(ix, iz + 1, seed, fx, fz - 1), d = grad(ix + 1, iz + 1, seed, fx - 1, fz - 1);
  const n = a + (b - a) * u;
  return 1.6 * (n + (c + (d - c) * u - n) * w);
}
/** Its fractal sum, about -1 to 1: each octave turned from the last, so no direction shows. */
export function fbm(x, z, octaves, seed = 0) {
  let s = 0, a = 1, n = 0;
  for (let i = 0; i < octaves; i++) { s += a * gnoise(x, z, seed + i * 17); n += a; a *= 0.5; const t = 1.62 * x - 1.2 * z; z = 1.2 * x + 1.62 * z; x = t; }
  return s / n;
}
/** Sharp crests, 0 to 1, turned the same way. */
export function ridged(x, z, octaves, seed = 0) {
  let s = 0, a = 0.5, w = 1, n = 0;
  for (let i = 0; i < octaves; i++) { let q = 1 - Math.min(1, Math.abs(gnoise(x, z, seed + i * 31)) * 1.25); q *= q * w; w = Math.min(1, q * 2); s += q * a; n += a; a *= 0.5; const t = 1.62 * x - 1.2 * z; z = 1.2 * x + 1.62 * z; x = t; }
  return s / n;
}
/** A line with its corners cut round, twice or so over: what water and wheels make of one. */
export const rounded = (pts, times = 3) => {
  for (let k = 0; k < times; k++) { const o = [pts[0]]; for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [c, d] = pts[i]; o.push([a * 0.75 + c * 0.25, b * 0.75 + d * 0.25], [a * 0.25 + c * 0.75, b * 0.25 + d * 0.75]); } o.push(pts[pts.length - 1]); pts = o; }
  return pts;
};

/** A round patch of ground ({ x, z, rx, rz, rot }), its edge as ragged as `rag`: 0 at its middle, 1 on its edge. */
export const oval = (o, rag = 0.3) => {
  const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0), w = Math.sqrt(o.rx * o.rz) * 0.75, far = 3;
  return (x, z) => {
    const dx = x - o.x, dz = z - o.z, e = hyp((dx * c + dz * s) / o.rx, (-dx * s + dz * c) / o.rz);
    return e > far ? e : e * (1 + rag * fbm(x / w + 3.1, z / w - 1.7, 3, 433));
  };
};
/** The line of a river (its points, as world/WorldGen.js bends them) from nearest a to nearest b, a point every 9 m or so. */
export const along = (river, a, b) => {
  const f = [], P = (i) => river[clamp(i, 0, river.length - 1)];
  for (let i = 0; i < river.length - 1; i++) {
    const p = [P(i - 1), P(i), P(i + 1), P(i + 2)], n = Math.ceil(hyp(p[2][0] - p[1][0], p[2][1] - p[1][1]) / 9);
    for (let k = 0; k < n; k++) { const t = k / n; f.push([0, 1].map((q) => 0.5 * (2 * p[1][q] + (p[2][q] - p[0][q]) * t + (2 * p[0][q] - 5 * p[1][q] + 4 * p[2][q] - p[3][q]) * t * t + (3 * p[1][q] - p[0][q] - 3 * p[2][q] + p[3][q]) * t * t * t))); }
  }
  const at = (q) => f.reduce((m, r, i) => (hyp(r[0] - q[0], r[1] - q[1]) < hyp(f[m][0] - q[0], f[m][1] - q[1]) ? i : m), 0), i = at(a), k = at(b);
  return i < k ? f.slice(i, k + 1) : f.slice(k, i + 1).reverse();
};
/**
 * How far (x, z) is from a line, and how far along it the nearest point is ({ d, s }), out to `reach` m; past that d is
 * 1e9; o: d, and which side of it (negative on its left hand, going along it, y up). Its pieces are kept by 32 m cell, each in every cell it reaches, so a point looks at the few near it.
 */
export function nearTo(line, reach) {
  const C = 32, cells = new Map(), far = { d: 1e9, s: 0, o: 1e9 }, hit = { d: 0, s: 0, o: 0 };
  let s0 = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], l = hyp(bx - ax, bz - az) || 1e-6, seg = [ax, az, (bx - ax) / l, (bz - az) / l, l, s0];
    s0 += l;
    for (let k = Math.floor((Math.min(az, bz) - reach) / C); k <= Math.floor((Math.max(az, bz) + reach) / C); k++) for (let j = Math.floor((Math.min(ax, bx) - reach) / C); j <= Math.floor((Math.max(ax, bx) + reach) / C); j++) {
      const mx = (j + 0.5) * C - ax, mz = (k + 0.5) * C - az, t = clamp(mx * seg[2] + mz * seg[3], 0, l);
      if (hyp(mx - seg[2] * t, mz - seg[3] * t) > reach + C * 0.71) continue;
      const key = k * 4096 + j, c = cells.get(key);
      if (c) c.push(seg); else cells.set(key, [seg]);
    }
  }
  return (x, z) => {
    const c = cells.get(Math.floor(z / C) * 4096 + Math.floor(x / C));
    if (!c) return far;
    let best = reach * reach, s = -1, side = 1;
    for (let i = 0; i < c.length; i++) {
      const g = c[i], dx = x - g[0], dz = z - g[1], t = Math.min(g[4], Math.max(0, dx * g[2] + dz * g[3])), ex = dx - g[2] * t, ez = dz - g[3] * t, q = ex * ex + ez * ez;
      if (q < best) { best = q; s = g[5] + t; side = dx * g[3] - dz * g[2] > 0 ? -1 : 1; }
    }
    if (s < 0) return far;
    hit.d = Math.sqrt(best); hit.s = s; hit.o = hit.d * side;
    return hit;
  };
}
/** Rounded hills round a map's outer sides: how high (m) they stand at (x, z); sides: { west, east, north, south } m. */
export const rim = (x, z, sides, from = 700) => {
  // (their foot wanders in and out by a hundred metres, and two sides run into each other round a corner)
  const e = from + 90 * fbm(x / 260, z / 260, 2, 911);
  let h = 0;
  const up = (d, top) => { if (top && d > e) h = hyp(h, top * smoothstep(e, 1140, d)); };
  up(-x, sides.west); up(x, sides.east); up(-z, sides.north); up(z, sides.south);
  return h;
};

/**
 * A track of the Wilds: one truck wide, never graded: it lies on the land (dips and lifts kept: `smooth` m), climbs as
 * steeply as the ground does, and winds (tools/routeroads.mjs wander).
 */
export const track = (via, o = {}) => ({ via, kind: 'trail', width: 1.9, smooth: 5, cut: 1.6, grade: 0.4, wander: 3, routeGrade: 0.26, shoulder: 4.5, ...o });
/** A hill climb: straight up the fall line, as trucks have torn it. */
export const climb = (points, o = {}) => ({ points, kind: 'trail', natural: true, width: 2.4, smooth: 8, cut: 1.2, grade: 0.62, shoulder: 4, ...o });

/** The ground its tracks keep: they are worn into the earth, and cross ice, snow, sand and bare rock as those lie (the snow
 * blown and driven off their steeps, down to the stones). */
export const unmade = (s, sl) => (s === SURFACE.SNOW && sl > 0.17 ? SURFACE.GRAVEL : [SURFACE.ICE, SURFACE.SNOW, SURFACE.SAND, SURFACE.ROCK, SURFACE.GRAVEL].includes(s) ? s : undefined);

/** What each map starts from: the forest's look, ground worn by trucks, no road anywhere. */
export const WILD = {
  ...HIGHLAND, pads: { ...HIGHLAND.pads, logs: 6, sawmill: 13, wreck: 3 }, ground: 'ashwood', trees: 'ashwood', farWoods: 0.7,
  under: { bush: 0.55, fern: 0.62, reed: 0.75 },
  roadside: { ...HIGHLAND.roadside, markers: 130, gauges: true },
  roadSurface: SURFACE.GRAVEL, wornTracks: true, rockRelief: true, looseRocks: 5, res: 1, trailWoods: true,
  mudTint: [0.27, 0.19, 0.105],
  dust: { [SURFACE.MUD]: [0.16, 0.115, 0.075], [SURFACE.DIRT]: [0.3, 0.215, 0.14], [SURFACE.SAND]: [0.42, 0.34, 0.24], [SURFACE.ROAD]: [0.3, 0.29, 0.27] },
};

/**
 * Its woods: density(x, z, s, h) (0 to 1: the share of the places a tree could stand that have one), kinds(pick, x, z)
 * the kind there. They close in to a truck's width of the tracks.
 */
export function woods(ctx, { step = 5, near = 1.5, density, kind }) {
  plant(ctx, step, (x, z, s, h, R, roll) => {
    if (roll > density(x, z, s, h)) return null;
    const k = kind(R(), x, z, h);
    return k === null ? null : alpine(k, R);
  }, near);
}
/** Dead trunks standing in water (a drowned wood), which nothing else is planted in: inside(x, z) 0 to 1 how thick. */
export function drowned(ctx, box, inside, step = 7) {
  const { trees: T, hAt, waterAt, trailD, trailW, cellOf, R } = ctx;
  for (let z = box.z0; z < box.z1; z += step) for (let x = box.x0; x < box.x1; x += step) {
    const px = x + (R() - 0.5) * step, pz = z + (R() - 0.5) * step, roll = R(), [type, ht, r] = alpine(R() < 0.8 ? ALPINE.snag : ALPINE.birch, R), i = cellOf(px, pz);
    if (roll > inside(px, pz) || waterAt(px, pz) < hAt(px, pz) || trailD(i) < trailW(i) + 1.6) continue;
    T.x.push(px); T.y.push(hAt(px, pz)); T.z.push(pz); T.h.push(ht * 0.8); T.r.push(r); T.type.push(type);
  }
}

/** Standing water over a shape: to `level` wherever inside(x, z). */
export function flood({ setWater, waterRes }, o, inside, level) {
  const r = Math.max(o.rx, o.rz) * 1.3;
  for (let x = o.x - r; x <= o.x + r; x += waterRes) for (let z = o.z - r; z <= o.z + r; z += waterRes) if (inside(x, z)) setWater(x, z, typeof level === 'function' ? level(x, z) : level);
}

export { ALPINE, clamp, lerp, smoothstep, vnoise, hyp };
