// One 2 km tile of Kerala (tools/kerala/build_tiles.py): decoded data, the ground under it, and the meshes
// built from it — terrain coloured by land use, roads draped on the ground with markings, buildings with
// Kerala roofs, water, coconut palms — plus the building colliders.
//
// Frames: tile data is in metres east (e) / north (n) of the tile's south-west corner. The game's +X is west,
// so a tile's group sits at (x = -E0, z = N0) and its local vertices are (x = -e, z = n). Every mesh stays in
// local coordinates (small floats) wherever the tile is in the state.
import { TileRails } from '../rail/Rails.js';
import { levelField, ownBuilding } from '../air/Field.js';
import { TileWorship } from '../places/InTile.js';
import { Bazaar } from '../places/Bazaar.js';
import { Wayside } from '../places/Wayside.js';
import { MOSQUES, GONE, FUEL } from '../places/WayData.js';
import { TileStands, yardsOf, addStands, standWords } from '../places/BusStand.js';
import { TileGrounds, levelGrounds } from '../places/Grounds.js';
import { TileGhats } from '../places/River.js';
import { placesOf, addEntrance, proper, boardOf, nameOn } from './Places.js';
import { opens } from '../world/Doorway.js';
import { addShops, ONE, TWO } from './ShopSigns.js';
import { placesOfTile, shopsOfTile, takeShop, lanesOfTile } from './RealPlaces.js';
import { TileLanes, laneNear } from '../places/Lanes.js';
import { valleys, valleyWater, lowWater, valleyByRoads, valleyAt, valleyMesh } from './Valley.js';
import { byLanding } from '../water/Stops.js';
import { tankOf, tankFloor, tankStones } from '../places/Tank.js';
import { TileLights } from '../places/Lights.js';
import { TileSights } from '../places/Sights.js';
import { TileParks } from '../places/Parks.js';
import { depots } from '../places/Depot.js';
import { mergeSteps } from '../places/Steps.js';
export { mergeSteps };
import { TileForts, levelForts } from '../places/Fort.js';
import { steelRoads, trusses } from '../places/Truss.js';
import { TileFalls, levelFalls, fallsInRiver, bankFalls } from '../places/Falls.js';
import { prepareSites, levelSites } from '../places/Akkare.js';
import { CHAIRS } from './WareProps.js';
import { addPorch, addGate, inPorch, layPorch, porchY, shopSteps } from './Porches.js';
import { homeOf, oddHome, blockOf, frameOf, farRoof, planOf, packPlan, Home } from './Villas.js';
import { FACADE_DEF } from '../renderer/Textures.js';
import { WILD, WILD_HEAD, WILD_CUT } from '../offroad/Hole.js';
import * as THREE from 'three';
import { mergeFast as mergeGeometries } from '../core/MergeFast.js';   // (three's, with a fast path: see there)

import { TILE, C, LU_COLOR } from './Classes.js';
export { TILE, C };
export const GRID = 33;
const STEP = TILE / (GRID - 1);
const TEA_MIN = 900;                       // ground (m) above which open land is a tea estate
const INLAND = 4;                         // ground (m) above which water is a hill river or pond, not sea level
const NO_CANAL = new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat); NO_CANAL.needsUpdate = true;
const RASTER = 256;                       // land-use raster per tile (7.8 m per pixel)
const PX = RASTER / TILE;

// road classes (build_tiles.py ROAD_CLS): half widths (m) and draw order
export const ROAD_HALF = [7, 6, 4.6, 4, 3.5, 2.8, 2.6, 2.2, 1.9, 1.6, 2];

// (The two busiest loops of laying the roads, in functions of their own: inside the build's generator, which stops and
// starts again hundreds of times a tile, they never got to run as the browser's fast code for long, and every sum in
// them was a new number on the heap - a quarter of a gigabyte a tile)
// a road's heights smoothed along it, four times over: F is how far along each point is, wt the road each stands for
function smoothProfile(raw, F0, wt0) {
  const n = raw.length, F = Float64Array.from(F0), wt = Float64Array.from(wt0);
  let sm = Float64Array.from(raw), o = new Float64Array(n);
  for (let pass = 0; pass < 4; pass++) {
    let lo = 0, hi = 0;
    for (let i = 0; i < n; i++) {
      // (32 m either way, each point counting for the road it stands for: a bend's points are a metre apart, and
      // eight of them either way took in no more than the bend itself - every hairpin kept the bumps of its ground,
      // a 60 % ramp and a 0.4 m kink in the ghat roads)
      while (F[i] - F[lo] > 32.5) lo++;
      while (hi + 1 < n && F[hi + 1] - F[i] <= 32.5) hi++;
      let s2 = 0, sx = 0, sxx = 0, sxy = 0, c = 0;
      for (let k = lo; k <= hi; k++) { const x2 = F[k] - F[i], w = wt[k]; s2 += w * sm[k]; sx += w * x2; sxx += w * x2 * x2; sxy += w * x2 * sm[k]; c += w; }
      const det = c * sxx - sx * sx;
      // (the middle of the road: its mean. By an end, where the window is cut short: the line through what it holds)
      o[i] = (F[i] > 31 && F[n - 1] - F[i] > 31) || det < 1e-6 * c * c ? s2 / c : (sxx * s2 - sx * sxy) / det;
    }
    const t = sm; sm = o; o = t;
  }
  return sm;
}
// the ground round one length of road (a to b, at ya to yb) brought toward its level, each point by how near it is
function stampRoad(G, a, b, ya, yb, hw, inner, nCap) {
  const { N, S, pre, Ws, Ys, Am, capD, capY, capK } = G, ae = a[0], an = a[1], de = b[0] - ae, dn = b[1] - an, l2 = de * de + dn * dn || 1, R = inner + 40;
  const i0 = Math.max(0, Math.ceil((Math.min(ae, b[0]) - R) / S)), i1 = Math.min(N - 1, Math.floor((Math.max(ae, b[0]) + R) / S));
  const j0 = Math.max(0, Math.ceil((Math.min(an, b[1]) - R) / S)), j1 = Math.min(N - 1, Math.floor((Math.max(an, b[1]) + R) / S));
  for (let j = j0; j <= j1; j++) for (let ii = i0; ii <= i1; ii++) {
    const e = ii * S, n = j * S, u = Math.max(0, Math.min(1, ((e - ae) * de + (n - an) * dn) / l2));
    const d = hyp(ae + de * u - e, an + dn * u - n), y = ya + (yb - ya) * u, k = j * N + ii;
    const B = Math.min(40, Math.max(8, Math.abs(y - pre[k]) * 1.6));
    if (d >= inner + B) continue;
    const w = d <= inner ? 1 : _smooth(1 - (d - inner) / B), q = w / ((0.5 + d) * (0.5 + d));
    Ws[k] += q; Ys[k] += q * y; if (w > Am[k]) Am[k] = w;
    // under and beside the road the ground stays below its surface (a neighbour's grading or a hillside can't
    // push up through it), rising gently away from the edge
    // (from the nearest point of the road: from any point within reach, a road climbing at 15 % held the ground
    // under it at its level 13 m further down the hill, 2 to 3 m below its surface)
    if (d <= inner && d < capD[k]) { if (capD[k] === Infinity) capK[nCap++] = k; capD[k] = d; capY[k] = y - 0.05 + Math.max(0, d - hw) * 0.03; }
  }
  return nCap;
}

// The settling of one stretch of road (see KeralaTile._settle): its points a..b are the unknowns of a least-squares fit,
// each term w (c0 y[i] + c1 y[i + 1] + c2 y[i + 2] - t)^2, so a matrix with two bands either side of its diagonal. A point
// outside the stretch stays as it is.
// (functions of their own on plain arrays: as closures made afresh for every stretch they took ten times as long)
function term(G, a, b, i, c0, c1, c2, t, w) {
  const { Y, d0, d1, d2, rh } = G;
  if (i < a) { t -= c0 * Y[i]; c0 = 0; if (i + 1 < a) { t -= c1 * Y[i + 1]; c1 = 0; } }
  if (i + 2 > b) { if (c2 !== 0) { t -= c2 * Y[i + 2]; c2 = 0; } if (i + 1 > b && c1 !== 0) { t -= c1 * Y[i + 1]; c1 = 0; } }
  const k = i - a;
  if (c0 !== 0) { d0[k] += w * c0 * c0; rh[k] += w * c0 * t; if (c1 !== 0) d1[k] += w * c0 * c1; if (c2 !== 0) d2[k] += w * c0 * c2; }
  if (c1 !== 0) { d0[k + 1] += w * c1 * c1; rh[k + 1] += w * c1 * t; if (c2 !== 0) d1[k + 1] += w * c1 * c2; }
  if (c2 !== 0) { d0[k + 2] += w * c2 * c2; rh[k + 2] += w * c2 * t; }
}
// what a road wants for itself: to stay near where it was graded (Pf), its shape bent as little as may be, no knee sharper
// than BEND_MAX of slope a metre (nor 4 % at once) and no slope over Pg
const BEND = 160000, BEND_MAX = 0.025, STEEP = 3000, SHORT = 80;
function stretchTerms(G, a, b) {
  const { Y, Y0, D, Run, Pf, Pg, Tw, Ps, d0, d1, d2, rh } = G, n = b - a + 1, M = Y.length;
  d1.fill(0, 0, n); d2.fill(0, 0, n);
  for (let k = 0; k < n; k++) { d0[k] = Pf[a + k]; rh[k] = Pf[a + k] * Y0[a + k]; }
  for (let g = Math.max(a - 1, 0), e = Math.min(b + 1, M - 1); g <= e; g++) {
    const nx = g + 1 < M && Run[g + 1] === Run[g];
    if (nx && g > 0 && Run[g - 1] === Run[g]) {
      const h1 = D[g] - D[g - 1], h2 = D[g + 1] - D[g], c0 = 1 / h1, c2 = 1 / h2, c1 = -c0 - c2, h = (h1 + h2) / 2, v = (Y[g + 1] - Y[g]) / h2 - (Y[g] - Y[g - 1]) / h1, lim = Math.max(0.04, BEND_MAX * h), out = Math.abs(v) > lim;
      term(G, a, b, g - 1, c0, c1, c2, c0 * Y0[g - 1] + c1 * Y0[g] + c2 * Y0[g + 1], BEND / h * (out ? 0.05 : 1));
      if (out) term(G, a, b, g - 1, c0, c1, c2, v > 0 ? lim : -lim, BEND / h);
    }
    if (nx && g >= a) { const h = D[g + 1] - D[g], v = (Y[g + 1] - Y[g]) / h, lim = Pg[g]; if (Math.abs(v) > lim) term(G, a, b, g, -1 / h, 1 / h, 0, v > 0 ? lim : -lim, STEEP * h * (Tw[g] < 1 ? 50 : 1)); if (Math.abs(v) > Ps[g]) term(G, a, b, g, -1 / h, 1 / h, 0, v > 0 ? Ps[g] : -Ps[g], STEEP * h * SHORT); }
  }
}
// solved (the matrix as L D L', then down and up) into Y1; returns how far it moved at most
function stretchSolve({ Y, Y1, d0, d1, d2, rh }, a, b) {
  const n = b - a + 1; let most = 0;
  for (let i = 0; i < n; i++) {
    let p = d0[i], q = d1[i], r = rh[i];
    if (i > 0) { const l = d1[i - 1], d = d0[i - 1]; p -= l * l * d; q -= l * d2[i - 1] * d; r -= l * rh[i - 1]; }
    if (i > 1) { const l = d2[i - 2]; p -= l * l * d0[i - 2]; r -= l * rh[i - 2]; }
    d0[i] = p; d1[i] = q / p; d2[i] /= p; rh[i] = r;
  }
  for (let i = n - 1; i >= 0; i--) {
    let v = rh[i] / d0[i]; if (i + 1 < n) v -= d1[i] * rh[i + 1]; if (i + 2 < n) v -= d2[i] * rh[i + 2];
    rh[i] = v; Y1[a + i] = v; const m = Math.abs(v - Y[a + i]); if (m > most) most = m;
  }
  return most;
}

// Numbers for a mesh as they're made, straight into a typed array that doubles when it's full. (Each corner of each kerb
// stone and wall as a little list, spread into a longer one, was half the garbage of a tile's build - over 700 MB of it
// in a town - and the garbage collector's stops were the longest frames of a drive)
const NONE = new Float32Array(0);
class Floats {
  constructor() { this.a = NONE; this.n = 0; }
  get length() { return this.n; }
  // room for k more: the array to write them to, from this.n on
  room(k) {
    if (this.n + k > this.a.length) { const b = new Float32Array(Math.max(this.a.length * 2, this.n + k, 768)); b.set(this.a.subarray(0, this.n)); this.a = b; }
    return this.a;
  }
  push3(x, y, z) { const a = this.room(3), i = this.n; a[i] = x; a[i + 1] = y; a[i + 2] = z; this.n = i + 3; }
  push2(x, y) { const a = this.room(2), i = this.n; a[i] = x; a[i + 1] = y; this.n = i + 2; }
  done() { const a = this.a.slice(0, this.n); this.a = null; return a; }
}
// two triangles, a b c and a c d, into K (p: places, c: colours): a and d in colour c1, b and c in c2
function quadTo(K, a, b, c, d, c1, c2) {
  const P = K.p.room(18), C = K.c.room(18); let i = K.p.n, j = K.c.n;
  for (let k = 0; k < 6; k++) {
    const v = k === 0 || k === 3 ? a : k === 1 ? b : k === 5 ? d : c, col = k === 0 || k === 3 || k === 5 ? c1 : c2;
    P[i++] = v[0]; P[i++] = v[1]; P[i++] = v[2]; C[j++] = col[0]; C[j++] = col[1]; C[j++] = col[2];
  }
  K.p.n = i; K.c.n = j;
}
// a strip of kerb, drain or shoulder from one row across the road (A) to the next (B): from o0 metres out at height h0
// to o1 at h1
function stripTo(K, A, B, o0, h0, o1, h1, c1, c2) {
  const P = K.p.room(18), C = K.c.room(18); let i = K.p.n, j = K.c.n;
  for (let k = 0; k < 6; k++) {
    const Q = k < 2 || k === 3 ? A : B, inner = k === 0 || k === 3 || k === 5, o = inner ? o0 : o1, col = inner ? c1 : c2;
    P[i++] = -(Q.e + Q.ne * o); P[i++] = Q.y0 + (inner ? h0 : h1); P[i++] = Q.n + Q.nn * o;
    C[j++] = col[0]; C[j++] = col[1]; C[j++] = col[2];
  }
  K.p.n = i; K.c.n = j;
}

// How far every place in a tile is, at the least, from the nearest road's edge: quarter metres, up to 16 m, a number
// for each 5 m square (from 50 m outside the tile). Planting, walls, houses and stalls ask whether they're on or by a
// road well over a million times a tile, nearly always nowhere near one, and each asking walked the roads round it
// and left garbage behind (5 GB of it round Kannur); this answers at once and makes none
const GAP_N = 420, GAP_MAX = 16;
function roadGaps(roads) {
  const D = new Uint8Array(GAP_N * GAP_N).fill(GAP_MAX * 4);
  for (const r of roads) {
    const hw = r.cls <= 2 && r.lanes ? Math.max(ROAD_HALF[r.cls], r.lanes * 1.75) : ROAD_HALF[r.cls] ?? 2, R = hw + GAP_MAX + 3.6;
    for (let i = 1; i < r.pts.length; i++) {
      const ax = r.pts[i - 1][0], az = r.pts[i - 1][1], dx = r.pts[i][0] - ax, dz = r.pts[i][1] - az, l2 = dx * dx + dz * dz || 1;
      const x0 = Math.max(0, Math.floor((Math.min(ax, ax + dx) - R + 50) / 5)), x1 = Math.min(GAP_N - 1, Math.floor((Math.max(ax, ax + dx) + R + 50) / 5));
      const z0 = Math.max(0, Math.floor((Math.min(az, az + dz) - R + 50) / 5)), z1 = Math.min(GAP_N - 1, Math.floor((Math.max(az, az + dz) + R + 50) / 5));
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
        const e = x * 5 - 47.5, n = z * 5 - 47.5, t = Math.max(0, Math.min(1, ((e - ax) * dx + (n - az) * dz) / l2)), ue = ax + dx * t - e, un = az + dz * t - n;
        // (less the half diagonal of the square: no place in it is nearer than this)
        const q = Math.floor((Math.sqrt(ue * ue + un * un) - 3.54 - hw) * 4), k = x * GAP_N + z;
        if (q < D[k]) D[k] = q > 0 ? q : 0;
      }
    }
  }
  return D;
}
function roadGap4(D, e, n) {
  const x = Math.floor((e + 50) / 5), z = Math.floor((n + 50) / 5);
  return x >= 0 && z >= 0 && x < GAP_N && z < GAP_N ? D[x * GAP_N + z] : 0;
}
// (the length of (a, b): Math.hypot, called from the per-frame ground and road look-ups - every wheel of every car -
// returned a fresh boxed number each time, ~10 MB of garbage a second of driving)
const hyp = (a, b) => Math.sqrt(a * a + b * b);
// how far (e, n) lies past row b of a drawn strip's rows R, along the line from row a to row b (see _drawnAt)
function pastRow(R, e, n, i, s) { const k = i * 6; return s * ((e - R[k]) * R[k + 3] - (n - R[k + 1]) * R[k + 2]); }
// is a point that lies t of the way along a piece of road (l2 long, squared) past the road's own end there (at: 1 its first
// piece, 2 its last, 3 both)? Its strip is cut off square: a lesser road was tucked under, or tilted to, a main road's
// end carried on level, half a metre off its own grade a few metres on
function pastPiece(t, l2, at) { return ((at & 1) && t < 0 && t * t * l2 > 0.04) || ((at & 2) && t > 1 && (t - 1) * (t - 1) * l2 > 0.04); }
const MQ = new Float64Array(6 * 20);   // (KeralaTile._mouthY's own, kept from call to call)
// (m2: a building smaller than this on a service road gives way to it; a bigger one, the road stops at)
const SMALL_HOUSE = 130, GROUND = (r) => !r.T.bridge && !r.T.tunnel && r.T.kind !== 2;   // (tracks that lie on the ground)
// a road's lowest level: the sea and the backwaters stand at 0.25 m
const ROAD_FLOOR = 0.75;
// land-use / class raster codes (R channel of the class canvas)
const VALID = new Uint8Array(256);
for (const v of Object.values(C)) VALID[v] = 1;
// the class raster's colour for a code: the code in red, full green and a check value in blue, on black (open land).
// A canvas smooths every shape's edge, blending codes - a road's edge over open land read 20 or 21, water or the sea,
// and the ground was sunk 2.2 m round a survey point there, or a road's end over 'the sea' left a tile's edge uncapped
const KC = (c) => `rgb(${c},255,${(c * 67 + 13) & 255})`;
// the class at pixel (px, py) of a class raster's data L. A shape's edge over open land: green is how much of the
// pixel it covers, red over green its code - the code if it covers half, else land. One shape's edge over another's
// fails the check: the nearest unblended pixel round it (else, as before, mostly land or mostly road)
function clsAt(L, px, py) {
  const k = (py * RASTER + px) * 4, R = L[k], Gc = L[k + 1], B = L[k + 2];
  if (Gc < 128) return C.land;
  const c = Gc === 255 ? R : Math.round(R * 255 / Gc);
  if (VALID[c] && Math.abs(B - ((c * 67 + 13) & 255) * Gc / 255) <= 3) return c;
  const ok = (x, y) => { if (x < 0 || y < 0 || x >= RASTER || y >= RASTER) return -1; const q = (y * RASTER + x) * 4, v = L[q]; return L[q + 1] === 0 ? C.land : L[q + 1] === 255 && L[q + 2] === ((v * 67 + 13) & 255) && VALID[v] ? v : -1; };
  for (let r = 1; r <= 2; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const v = ok(px + a, py + b); if (v >= 0) return v; }
  return R < 15 ? C.land : C.road;
}
// the whole class raster read once (a lookup per pixel after: classAt is asked a great deal)
function clsDecode(L) {
  const out = new Uint8Array(RASTER * RASTER);
  for (let py = 0; py < RASTER; py++) for (let px = 0; px < RASTER; px++) out[py * RASTER + px] = clsAt(L, px, py);
  return out;
}

// ------------------------------------------------------------------------------------------- decoding
export function decodeLine(a, from, out = []) {
  let x = 0, z = 0;
  for (let i = from; i + 1 < a.length; i += 2) {
    if (i === from) { x = a[i]; z = a[i + 1]; } else { x += a[i]; z += a[i + 1]; }
    out.push([x / 10, z / 10]);
  }
  return out;
}
// vertex colours as bytes (a quarter of the memory of floats: kerbs, walls and shading run to millions of vertices)
function byteColors(c, n) {
  const a = new Uint8Array(c.length);
  for (let i = 0; i < c.length; i++) a[i] = Math.max(0, Math.min(255, Math.round(c[i] * 255)));
  return new THREE.BufferAttribute(a, n, true);
}
// make every triangle of a (mostly horizontal) surface face up: the mirrored x axis makes winding easy to get wrong
export function faceUp(g) {
  const P = g.attributes.position.array, I = g.index.array;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
    const ux = P[b] - P[a], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vz = P[c + 2] - P[a + 2];
    if (uz * vx - ux * vz < 0) { const k = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = k; }
  }
  g.index.needsUpdate = true;
  return g;
}

// vertex normals as three's computeVertexNormals makes them (each face's (C - B) x (A - B) added to its corners, then
// normalised), in typed arrays: three's goes through accessor calls per corner, a tile's slowest part of a few steps
export function fastNormals(g) {
  const P = g.attributes.position.array, I = g.index ? g.index.array : null, n = I ? I.length : P.length / 3, N = new Float32Array(P.length);
  for (let t = 0; t + 2 < n; t += 3) {
    const a = (I ? I[t] : t) * 3, b = (I ? I[t + 1] : t + 1) * 3, c = (I ? I[t + 2] : t + 2) * 3;
    const cx = P[c] - P[b], cy = P[c + 1] - P[b + 1], cz = P[c + 2] - P[b + 2], ax = P[a] - P[b], ay = P[a + 1] - P[b + 1], az = P[a + 2] - P[b + 2];
    const nx = cy * az - cz * ay, ny = cz * ax - cx * az, nz = cx * ay - cy * ax;
    if (I) { N[a] += nx; N[a + 1] += ny; N[a + 2] += nz; N[b] += nx; N[b + 1] += ny; N[b + 2] += nz; N[c] += nx; N[c + 1] += ny; N[c + 2] += nz; }
    else { N[a] = N[b] = N[c] = nx; N[a + 1] = N[b + 1] = N[c + 1] = ny; N[a + 2] = N[b + 2] = N[c + 2] = nz; }
  }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  return g;
}
// a chunk of window sunshades from its 7 numbers each (e0, n0, e1, n1 along the wall; oe, on out from it; y the top):
// 8 corners - along the wall at the top, out at the top, out 11 cm lower, back at the wall - and 3 quads over them
const LEDGE_Q = [0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5, 4, 6, 5, 5, 6, 7];
export function ledgeGeometry(F) {
  const n = (F.length / 7) | 0, pos = new Float32Array(n * 24), idx = n * 8 > 65535 ? new Uint32Array(n * 18) : new Uint16Array(n * 18);
  for (let i = 0; i < n; i++) {
    const o = i * 7, ae = F[o], an = F[o + 1], be = F[o + 2], bn = F[o + 3], oe = F[o + 4], on = F[o + 5], y = F[o + 6], yb = y - 0.11, p = i * 24;
    pos[p] = -ae; pos[p + 1] = y; pos[p + 2] = an; pos[p + 3] = -be; pos[p + 4] = y; pos[p + 5] = bn;
    pos[p + 6] = -(ae + oe); pos[p + 7] = y; pos[p + 8] = an + on; pos[p + 9] = -(be + oe); pos[p + 10] = y; pos[p + 11] = bn + on;
    pos[p + 12] = -(ae + oe); pos[p + 13] = yb; pos[p + 14] = an + on; pos[p + 15] = -(be + oe); pos[p + 16] = yb; pos[p + 17] = bn + on;
    pos[p + 18] = -ae; pos[p + 19] = yb; pos[p + 20] = an; pos[p + 21] = -be; pos[p + 22] = yb; pos[p + 23] = bn;
    for (let k = 0; k < 18; k++) idx[i * 18 + k] = i * 8 + LEDGE_Q[k];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1)); fastNormals(g);
  g.computeBoundingSphere();
  return g;
}
// a flat mesh's normals (no index: each triangle its own) as bytes, -127..127 for -1..1: a quarter of the floats' 12
// bytes a corner, for the same shading (the triangle's own direction, to within half a degree)
export function byteNormals(g) {
  const P = g.attributes.position.array, N = new Int8Array(P.length);
  for (let a = 0; a + 8 < P.length; a += 9) {
    const cx = P[a + 6] - P[a + 3], cy = P[a + 7] - P[a + 4], cz = P[a + 8] - P[a + 5], ax = P[a] - P[a + 3], ay = P[a + 1] - P[a + 4], az = P[a + 2] - P[a + 5];
    const nx = cy * az - cz * ay, ny = cz * ax - cx * az, nz = cx * ay - cy * ax, l = Math.sqrt(nx * nx + ny * ny + nz * nz), k = l > 0 ? 127 / l : 0;
    const qx = Math.round(nx * k), qy = Math.round(ny * k), qz = Math.round(nz * k);
    N[a] = N[a + 3] = N[a + 6] = qx; N[a + 1] = N[a + 4] = N[a + 7] = qy; N[a + 2] = N[a + 5] = N[a + 8] = qz;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3, true));
  return g;
}
// KLT1 binary tile (tools/kerala/build_tiles.py encode_tile) -> the same arrays as the JSON form (decimetres)
export function decodeBinary(buf) {
  const u8 = new Uint8Array(buf);
  let o = 0;
  const uv = () => { let v = 0, sh = 0, b; do { b = u8[o++]; v += (b & 0x7f) * 2 ** sh; sh += 7; } while (b & 0x80); return v; };
  const sv = () => { const v = uv(); return v % 2 ? -(v + 1) / 2 : v / 2; };
  if (String.fromCharCode(u8[0], u8[1], u8[2], u8[3]) !== 'KLT1') throw new Error('not a KLT1 tile');
  o = 4;
  const tx = sv(), tz = sv(), d = sv();
  const h = new Int16Array(GRID * GRID);
  const dv = new DataView(buf, o, GRID * GRID * 2);
  for (let i = 0; i < h.length; i++) h[i] = dv.getInt16(i * 2, true);
  o += GRID * GRID * 2;
  const td = new TextDecoder();
  const n = []; for (let i = uv(); i > 0; i--) { const L = uv(); n.push(td.decode(u8.subarray(o, o + L))); o += L; }
  const line = (out) => { const c = uv(); for (let i = 0; i < c; i++) { out.push(sv() * 2, sv() * 2); } return out; };
  const r = []; for (let i = uv(); i > 0; i--) { const a = [sv(), sv(), sv(), sv(), sv(), sv(), sv()]; r.push(line(a)); }
  const b = []; for (let i = uv(); i > 0; i--) { const a = [uv(), uv()]; b.push(line(a)); }
  const polys = () => { const out = []; for (let i = uv(); i > 0; i--) { const k = uv(), rings = []; for (let j = uv(); j > 0; j--) rings.push(line([])); out.push([k, rings]); } return out; };
  const w = polys(), lu = polys();
  const wl = []; for (let i = uv(); i > 0; i--) { const a = [uv(), uv()]; wl.push(line(a)); }
  const rl = []; for (let i = uv(); i > 0; i--) { const a = [uv()]; rl.push(line(a)); }
  const p = []; for (let i = uv(); i > 0; i--) p.push([uv(), sv() * 2, sv() * 2, sv()]);
  return { k: [tx, tz], d, h, n, r, b, w, wl, lu, rl, p };
}
function b64ToInt16(s) {
  const bin = atob(s), n = bin.length >> 1, out = new Int16Array(n);
  for (let i = 0; i < n; i++) { const lo = bin.charCodeAt(i * 2), hi = bin.charCodeAt(i * 2 + 1); out[i] = (hi << 8 | lo) << 16 >> 16; }
  return out;
}

// height on a square grid of N x N vertices S apart, split into triangles a-c-b / b-c-d (as the terrain is indexed)
function gridAt(H, N, S, e, n) {
  const gx = Math.min(N - 1.0001, Math.max(0, e / S)), gz = Math.min(N - 1.0001, Math.max(0, n / S));
  const i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j;
  const a = H[j * N + i], b = H[j * N + i + 1], c = H[(j + 1) * N + i], d = H[(j + 1) * N + i + 1];
  return fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
}

const _cr = (p0, p1, p2, p3, t) => p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
const _smooth = (x) => x * x * (3 - 2 * x);

// the 62.5 m survey grid, resampled smoothly (Catmull-Rom) to N x N
function _resample(H, N) {
  const S = TILE / (N - 1), F = new Float32Array(N * N), r = [0, 0, 0, 0];
  const at = (i, j) => H[Math.min(GRID - 1, Math.max(0, j)) * GRID + Math.min(GRID - 1, Math.max(0, i))];
  for (let j = 0; j < N; j++) {
    const gz = j * S / STEP, j0 = Math.min(GRID - 2, Math.floor(gz)), fz = gz - j0;
    for (let i = 0; i < N; i++) {
      const gx = i * S / STEP, i0 = Math.min(GRID - 2, Math.floor(gx)), fx = gx - i0;
      for (let b = -1; b <= 2; b++) r[b + 1] = _cr(at(i0 - 1, j0 + b), at(i0, j0 + b), at(i0 + 1, j0 + b), at(i0 + 2, j0 + b), fx);
      F[j * N + i] = _cr(r[0], r[1], r[2], r[3], fz);
    }
  }
  return F;
}

const LAMP_POOL_PTS = 1 + 4 * 12;   // (points of a street lamp's pool: the middle and four rings of twelve)
export class KeralaTile {
  constructor(tx, tz, data) {
    this.tx = tx; this.tz = tz;
    this.E0 = tx * TILE; this.N0 = tz * TILE;
    this.data = data;
    if (data.b && !data._gone) { data._gone = true; const G = GONE.map(([x, z]) => [-x - this.E0, z - this.N0]).filter(([e, n]) => e > -20 && n > -20 && e < TILE + 20 && n < TILE + 20); if (G.length) data.b = data.b.filter((q) => { const R = decodeLine(q, 2); let e = 0, n = 0; for (const p of R) { e += p[0] / R.length; n += p[1] / R.length; } return !G.some(([a, c]) => hyp(a - e, c - n) < 5); }); }   // (houses of the map that stand no more, or are something else: places/WayData.js)
    this.district = data.d;
    this.names = (data.n || []).map(proper);
    this.poi = [...(data.p || []), ...placesOfTile(tx, tz), ...[...MOSQUES.map((q) => [3, q[0], q[1], '']), ...FUEL.map((q) => [15, ...q])].map(([k, x, z, n]) => [k, Math.round((-x - tx * TILE) * 10), Math.round((z - tz * TILE) * 10), n]).filter(([, e, n]) => e > 0 && n > 0 && e < TILE * 10 && n < TILE * 10)]; if (FUEL.length) this.poi = this.poi.filter((q) => q[0] !== 15 || FUEL.some((f) => f[2] === q[3]) || !FUEL.some(([x, z]) => hyp(-x - tx * TILE - q[1] / 10, z - tz * TILE - q[2] / 10) < 90));   // (hospitals, schools, police stations...: Places.js, RealPlaces.js)
    this.sells = shopsOfTile(tx, tz); this.lanes = lanesOfTile(tx, tz); prepareSites(this, data);
    const hq = typeof data.h === 'string' ? b64ToInt16(data.h) : data.h;
    this.h = new Float32Array(GRID * GRID);
    for (let i = 0; i < hq.length; i++) this.h[i] = hq[i] / 4;
    levelField(this, this.h, GRID); levelGrounds(this, this.h, GRID); levelSites(this, this.h, GRID); levelForts(this, this.h, GRID); this.frt = new TileForts(this); this.lig = new TileLights(this); this.sig = new TileSights(this); this.fal = new TileFalls(this); this.prk = new TileParks(this);   // (an airport's flat ground, made after the survey: air/Field.js)
    // (the graded surface, a bridge's deck and the strip as drawn come later in the build: there from the start, empty,
    // so a road keeps one shape - each added later gave the roads new shapes as a tile was built, and the lookups the
    // build leans on, onRoad first, were thrown out of their fast code again and again)
    this.roads = (data.r || []).map((r) => ({ cls: r[0], lanes: r[1], flags: r[2], layer: r[3], name: this.names[r[4]] || '', ref: this.names[r[5]] || '', dirt: r[6] === 1, pts: decodeLine(r, 7), surf: null, deck: null, drawn: null }));
    addStands(this, data, (h) => decodeLine(h, 2)); this.yard = yardsOf(this, data.b || [], (h) => decodeLine(h, 2));   // (a bus stand's yard: null, or whether (e, n) is in one)
    steelRoads(this);
    this._shortTunnels();
    this._roundCorners();
    this.colliders = [];
    this.ready = false;
  }

  // A service road the map takes right through a building (a covered way, an underground car park, or two surveys that
  // don't agree) stops at its wall, as at a gate, and goes on from the other side: it was drawn into the wall, and a car
  // on it ran into the building. (A small house that stands on one goes instead: see _buildings. Roads with traffic on
  // them always have the right of way)
  *_cutService(d) {
    const G = 32, cells = new Map(), key = (a, b) => a * 1000 + b;
    this.roads.forEach((r, ri) => {
      if (r.cls !== 8 || r.flags & 6 || r.pts.length < 2) return;
      for (let i = 1; i < r.pts.length; i++) {
        const [ae, an] = r.pts[i - 1], [be, bn] = r.pts[i], k = Math.max(1, Math.ceil(hyp(be - ae, bn - an) / 16));
        for (let q = 0; q <= k; q++) { const c = key(Math.floor((ae + (be - ae) * q / k) / G), Math.floor((an + (bn - an) * q / k) / G)); let S = cells.get(c); if (!S) cells.set(c, S = new Set()); S.add(ri); }
      }
    });
    if (!cells.size) return;
    const hits = new Map();   // road -> the outlines it may run through
    for (let bi = 0; bi < (d.b || []).length; bi++) {
      if ((bi & 63) === 63 && this._due()) { yield 'tile:service+'; this._ys = performance.now(); }
      const R = decodeLine(d.b[bi], 2); if (R.length < 3) continue;
      let e0 = Infinity, e1 = -Infinity, n0 = Infinity, n1 = -Infinity, A = 0;
      for (let i = 0, j = R.length - 1; i < R.length; j = i++) { const [e, n] = R[i]; if (e < e0) e0 = e; if (e > e1) e1 = e; if (n < n0) n0 = n; if (n > n1) n1 = n; A += R[j][0] * n - e * R[j][1]; }
      if (Math.abs(A) / 2 < SMALL_HOUSE) continue;
      for (let a = Math.floor(e0 / G); a <= Math.floor(e1 / G); a++) for (let b = Math.floor(n0 / G); b <= Math.floor(n1 / G); b++) for (const ri of cells.get(key(a, b)) || []) { let L = hits.get(ri); if (!L) hits.set(ri, L = new Set()); L.add(R); }
    }
    const inside = (R, e, n) => { let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) { const [xi, yi] = R[i], [xj, yj] = R[j]; if ((yi > n) !== (yj > n) && e < ((xj - xi) * (n - yi)) / (yj - yi) + xi) c = !c; } return c; };
    // and one along a wall, the map's line less than half its width from it (or on it): moved over, clear of the wall, by
    // 2.2 m at the most, easing out and back; its ends stay where they are unless they were cut free (f0, f1)
    const NEED = ROAD_HALF[8] + 0.15, clear = (P, L, f0, f1) => {
      const S = [], D = [];
      for (let i = 0; i < P.length; i++) {
        if (i) { const [ae, an] = P[i - 1], [be, bn] = P[i], l = hyp(be - ae, bn - an), k = Math.max(1, Math.ceil(l / 2)), d0 = D[D.length - 1]; for (let q = 1; q < k; q++) { S.push([ae + (be - ae) * q / k, an + (bn - an) * q / k, 0]); D.push(d0 + l * q / k); } D.push(d0 + l); } else D.push(0);
        S.push([P[i][0], P[i][1], 1]);
      }
      const m = S.length, off = new Float64Array(m); let any = false;
      for (let i = 0; i < m; i++) {
        const a = S[Math.max(0, i - 1)], b = S[Math.min(m - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1, ne = -(b[1] - a[1]) / l, nn = (b[0] - a[0]) / l; S[i].push(ne, nn);
        let lo = 0, hi = 0;   // (how far to the left, and to the right, it has to go)
        for (const R of L) for (let q = 0, j = R.length - 1; q < R.length; j = q++) {
          const [xe, xn] = R[j], de = R[q][0] - xe, dn = R[q][1] - xn;
          if (Math.max(xe, xe + de) < S[i][0] - NEED || Math.min(xe, xe + de) > S[i][0] + NEED || Math.max(xn, xn + dn) < S[i][1] - NEED || Math.min(xn, xn + dn) > S[i][1] + NEED) continue;
          const u = Math.max(0, Math.min(1, ((S[i][0] - xe) * de + (S[i][1] - xn) * dn) / (de * de + dn * dn || 1))), we = xe + de * u - S[i][0], wn = xn + dn * u - S[i][1], d = hyp(we, wn);
          if (d >= NEED) continue;
          // (the side the building is on: its middle's, for a wall right under the line)
          // (not one ahead of it, that it stops at)
          let c = we * ne + wn * nn; if (Math.abs(we * nn - wn * ne) > Math.max(0.3, Math.abs(c))) continue;
          if (Math.abs(c) < 0.25) { let me = 0, mn = 0; for (const [e, n] of R) { me += e; mn += n; } c = (me / R.length - S[i][0]) * ne + (mn / R.length - S[i][1]) * nn; }
          if (c > 0) hi = Math.max(hi, NEED - d); else lo = Math.max(lo, NEED - d);
        }
        // (walls on both sides: between the two)
        off[i] = Math.max(-2.2, Math.min(2.2, lo && hi ? (lo - hi) / 2 : lo - hi)); if (off[i]) any = true;
      }
      if (!any) return P;
      const o2 = off.slice();
      for (let i = 0; i < m; i++) if (off[i]) for (const s of [1, -1]) for (let j = i + s; j >= 0 && j < m; j += s) { const w = Math.abs(off[i]) - Math.abs(D[j] - D[i]) * 0.25; if (w <= 0) break; if (!off[j] && w > Math.abs(o2[j])) o2[j] = Math.sign(off[i]) * w; }
      return S.flatMap(([e, n, own, ne, nn], i) => {
        const cap = Math.min(f0 ? 9 : D[i] * 0.35, f1 ? 9 : (D[m - 1] - D[i]) * 0.35), o = Math.max(-cap, Math.min(cap, o2[i]));
        return Math.abs(o) > 0.05 ? [[e + ne * o, n + nn * o]] : own || (o2[i - 1] || o2[i + 1]) ? [[e, n]] : [];
      });
    };
    for (const [ri, L] of hits) {
      if (this._due()) { yield 'tile:service+'; this._ys = performance.now(); }
      // walked every half metre: the stretches in the open, each ending a metre from the wall
      const r = this.roads[ri], P = r.pts, runs = [];
      let cur = null, D = 0, wall = -Infinity, cut = false;
      const at = (e, n, corner) => {
        const inn = [...L].some((R) => inside(R, e, n));
        if (inn) { cut = true; wall = D; if (cur) { runs.push([cur, D - 1]); cur = null; } return; }
        if (!cur && D - wall >= 1) cur = [[e, n, D]]; else if (cur && corner) cur.push([e, n, D]);
        else if (cur) cur.tail = [e, n, D];
      };
      at(P[0][0], P[0][1], true);
      for (let i = 1; i < P.length; i++) {
        const [ae, an] = P[i - 1], [be, bn] = P[i], l = hyp(be - ae, bn - an), k = Math.max(1, Math.ceil(l / 0.5)), D0 = D;
        for (let q = 1; q <= k; q++) { D = D0 + l * q / k; at(ae + (be - ae) * q / k, an + (bn - an) * q / k, q === k); }
      }
      if (!cut) { r.pts = clear(P, [...L], false, false); continue; }
      if (cur) runs.push([cur, Infinity]);
      const parts = [];
      for (const [C, end] of runs) {
        // (back to a metre short of the wall)
        const Q = C.filter((q) => q[2] < end - 0.3), last = Q[Q.length - 1], t = C.tail; if (!last) continue;
        if (end < Infinity && t && t[2] > last[2] + 0.3) { const k = Math.min(1, (end - last[2]) / (t[2] - last[2])); Q.push([last[0] + (t[0] - last[0]) * k, last[1] + (t[1] - last[1]) * k, last[2] + (t[2] - last[2]) * k]); }
        if (Q.length > 1 && Q[Q.length - 1][2] - Q[0][2] >= 5) parts.push(clear(Q.map(([e, n]) => [e, n]), [...L], Q[0][2] > 0.01, end < Infinity));
      }
      // (nothing of it left in the open: a way inside a building, not drawn - as a tunnel isn't)
      if (!parts.length) { r.flags |= 4; continue; }
      r.pts = parts[0]; for (const q of parts.slice(1)) this.roads.push({ ...r, pts: q });
    }
  }

  // a road that stops a metre or three short of the edge of the one it runs to (its last point lost in the map's
  // simplifying): run on to that road's middle. Its lanes were joined to the other road all the same, over a strip of
  // bare ground a wheel dropped 0.3 m onto
  *_joinGaps() {
    const G = 25, grid = new Map(), at = new Set(), pk = (p) => Math.round(p[0]) * 4096 + Math.round(p[1]), dup = new Set();
    const roads = this.roads.filter((r) => !(r.flags & 4) && r.cls <= 8 && r.pts.length > 1);
    for (const [ri, r] of roads.entries()) {
      if ((ri & 31) === 31 && this._due()) { yield 'grade:gaps'; this._ys = performance.now(); }
      for (const p of r.pts) { const k = pk(p); if (at.has(k)) dup.add(k); else at.add(k); }
      for (let i = 1; i < r.pts.length; i++) {
        const a = r.pts[i - 1], b = r.pts[i];
        for (let x = Math.floor(Math.min(a[0], b[0]) / G); x <= Math.floor(Math.max(a[0], b[0]) / G); x++) for (let y = Math.floor(Math.min(a[1], b[1]) / G); y <= Math.floor(Math.max(a[1], b[1]) / G); y++) { const k = x * 1000 + y; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(ri, i); }
      }
    }
    for (const [ri, r] of roads.entries()) {
      if ((ri & 31) === 31 && this._due()) { yield 'grade:gaps'; this._ys = performance.now(); }
      if (r.flags & 2) continue;
      for (const end of [0, 1]) {
        const P = r.pts, q = end ? P[P.length - 1] : P[0], b = end ? P[P.length - 2] : P[1];
        if (dup.has(pk(q)) || Math.min(q[0], q[1], TILE - q[0], TILE - q[1]) < 12) continue;
        let best = null;
        for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) {
          const L = grid.get((Math.floor(q[0] / G) + x) * 1000 + Math.floor(q[1] / G) + y); if (!L) continue;
          for (let j = 0; j < L.length; j += 2) {
            if (L[j] === ri) continue;
            const o = roads[L[j]], c = o.pts[L[j + 1] - 1], d = o.pts[L[j + 1]], de = d[0] - c[0], dn = d[1] - c[1], t = Math.max(0, Math.min(1, ((q[0] - c[0]) * de + (q[1] - c[1]) * dn) / (de * de + dn * dn || 1)));
            const pe = c[0] + de * t, pn = c[1] + dn * t, dd = hyp(pe - q[0], pn - q[1]);
            if (!best || dd < best.dd) best = { dd, o, p: [pe, pn] };
          }
        }
        if (!best || best.o.flags & 2) continue;
        const hw = best.o.cls <= 2 && best.o.lanes ? Math.max(ROAD_HALF[best.o.cls], best.o.lanes * 1.75) : ROAD_HALF[best.o.cls];
        if (best.dd < hw - 0.4 || best.dd > Math.min(7, hw + 4)) continue;
        // (only the way it was going: not a lane that ends beside another road)
        const l = hyp(q[0] - b[0], q[1] - b[1]) || 1;
        if (((q[0] - b[0]) * (best.p[0] - q[0]) + (q[1] - b[1]) * (best.p[1] - q[1])) / (l * best.dd) < 0.5) continue;
        if (end) P.push(best.p); else P.unshift(best.p);
        this._rg = null; this._overC = null; this._deckC = null; this._kinC = null;
      }
    }
  }

  // a 'tunnel' of a few metres with no road over it - a culvert's mouth, a way through under the railway - is road like
  // the rest: tunnels aren't drawn, and each of these (one in thirty tiles) was a hole in its road, a drop of up to 2.8 m
  // on a hillside, and the end of every lane that led to it
  _shortTunnels() {
    const o3 = (p, q, s) => (q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0]);
    for (const r of this.roads) {
      if (!(r.flags & 4) || r.cls > 8 || r.pts.length < 2) continue;
      const P = r.pts; let L = 0; for (let i = 1; i < P.length; i++) L += hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      if (L > 60) continue;
      const over = this.roads.some((o) => o !== r && !(o.flags & 4) && o.cls <= 8 && o.pts.some((b, j) => j && P.some((d, i) => {
        if (!i) return false;
        const a = o.pts[j - 1], c = P[i - 1];
        return o3(a, b, c) * o3(a, b, d) < 0 && o3(c, d, a) * o3(c, d, b) < 0;
      })));
      if (!over) r.flags &= ~4;
    }
  }

  // ground height (game y) at tile-local (e, n): the triangles exactly as drawn (the fine, graded grid once built)
  heightAt(e, n) { return gridAt(this.h, this.gn || GRID, this.gs || STEP, e, n); }

  classAt(e, n) {
    if (!this.cls) return 0;
    const px = Math.min(RASTER - 1, Math.max(0, Math.floor(e * PX))), py = Math.min(RASTER - 1, Math.max(0, Math.floor((TILE - n) * PX)));
    return this.cls[py * RASTER + px];
  }

  // ------------------------------------------------------------------------------------------ build
  build(M, opts) {
    const it = this.buildSteps(M, opts);
    let r;
    while (!(r = it.next()).done);
    return r.value;
  }

  // inside a build step: has ~3 ms of work gone by since the last pause? (resumed steps reset _ys)
  _due() { return performance.now() - (this._ys ?? (this._ys = performance.now())) > 2; }

  // the build in stages (a generator), so the world can spread a tile over several frames instead of stalling one
  *buildSteps(M, opts) {
    this._ys = performance.now();
    const d = this.data;
    const g = new THREE.Group();
    g.name = `kl_${this.tx}_${this.tz}`;
    g.position.set(-this.E0, 0, this.N0);
    this.group = g; this.rails = new TileRails(this);   // (the railway through it: rail/Rails.js)
    yield* this._cutService(d);
    yield* this._joinGaps();
    this._valley = valleys(this, decodeLine);   // (the wide rivers of the hills: Valley.js)
    yield* this._rasters(d, opts);
    yield 'tile:smooth';   // (each its own step: with the rasters' last, up to 30 ms)
    this._smoothTowns();
    yield 'tile:sink';
    this._sinkWater(this._edgeShared = opts.edgeSink);
    yield 'tile:rasters';
    this._refine(opts.terrainN || 129); valleyWater(this, this._edgeShared); fallsInRiver(this); bankFalls(this, this.cls, this.visCanvas.getContext('2d'), RASTER, C.water, C.forest, LU_COLOR[C.forest] || '#2f4a20'); lowWater(this, this._edgeShared, decodeLine, (e, n) => { const c = this.classAt(e, n); return c === C.water || c === C.sea; });
    yield* this._gradeRoads();
    if (this.rails.runs.length) { yield 'tile:rails+grade'; this.rails.grade(); }
    this.h0r = null;
    yield 'tile:carve';
    yield* this._carveSteps();
    this._sinkPonds(); valleyByRoads(this);
    yield 'tile:grade';
    const beach = yield* this._beachSteps(M, d);
    g.add(yield* this._terrainSteps(M));
    for (const m of beach) g.add(m);
    yield 'tile:water';
    const water = yield* this._waterSteps(M, d);
    if (water) g.add(water);
    yield 'tile:terrain';
    for (const m of yield* this._roads(M)) g.add(m);
    yield 'tile:roads';
    if (this.rails.runs.length && M.rail) { for (const m of yield* this.rails.build(M.rail, () => { if (!this._due()) return false; this._ys = performance.now(); return true; })) g.add(m); yield 'tile:rails'; }
    if (M.worship) { this.sta = new TileStands(this); this.sta.rows(); }
    for (const m of yield* this._street(M, opts)) g.add(m);
    yield 'tile:street';
    if (M.grounds) { this.gro = new TileGrounds(this); for (const m of yield* this.gro.build(M.grounds, opts.shadows, () => { if (!this._due()) return false; this._ys = performance.now(); return true; })) g.add(m); }   // (stadiums, pitches, playgrounds: places/Grounds.js)
    for (const m of yield* this._buildings(M, d, opts)) g.add(m);   // (walls, houses and poles keep off junction corners)
    if (M.worship) { this.riv = new TileGhats(this); for (const m of this.riv.build(M.worship.paint, opts.shadows)) g.add(m); }   // (the landings on the rivers: places/River.js)
    yield 'tile:buildings';
    for (const m of yield* this._poles(M, opts)) g.add(m);
    for (const m of yield* this.prk.lights(M)) g.add(m);
    this._nearJunction = null;
    yield 'tile:poles';
    if (opts.trees) { this.trees = yield* opts.trees.plantSteps(this); g.add(this.trees.group); yield 'tile:trees'; }
    else { const palms = this._palms(opts); if (palms) g.add(palms); }
    this._bx = null;   // (the footprints' grid is for the planting only: ~2 MB a tile kept for nothing; rebuilt if asked)
    yield* this._clearRoadsSteps(this.colliders);
    g.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix(); });
    g.updateMatrixWorld(true);
    this.ready = true;
    return g;
  }

  // class canvas (what is where: water / land use / roads / buildings) + the visible ground colours
  // (a generator: it pauses every few milliseconds, the world spreading it over frames)
  *_rasters(d, opts = {}) {
    const mk = () => { const c = document.createElement('canvas'); c.width = c.height = RASTER; return c; };
    const vis = mk(), cl = mk(), V = vis.getContext('2d', { willReadFrequently: true }), K = cl.getContext('2d', { willReadFrequently: true }); // both read back below: kept on the CPU
    V.fillStyle = LU_COLOR[0]; V.fillRect(0, 0, RASTER, RASTER);
    K.fillStyle = 'rgb(0,0,0)'; K.fillRect(0, 0, RASTER, RASTER);   // (open land: see KC)
    // (the browser keeps a canvas's drawing to do later, all at once, when it's read: here a pixel read before each
    // pause has it done a slice at a time - all of a tile's at the read below, up to 30 ms)
    const fl = () => { V.getImageData(0, 0, 1, 1); K.getImageData(0, 0, 1, 1); };
    const path = (ctx, rings) => {
      ctx.beginPath();
      for (const ring of rings) {
        ring.forEach(([e, n], i) => { const x = e * PX, y = (TILE - n) * PX; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
        ctx.closePath();
      }
    };
    const rings = (arr) => arr.map((r) => decodeLine(r, 0));
    for (const [k, rr] of d.lu || []) {
      if (this._due()) { fl(); yield 'raster:landuse+'; this._ys = performance.now(); }
      const R = rings(rr);
      path(V, R); V.fillStyle = LU_COLOR[k] || LU_COLOR[0]; V.fill('evenodd');
      path(K, R); K.fillStyle = KC(k); K.fill('evenodd');
    }
    this.side = Wayside.of(this); this.side?.paint(V, K, KC, TILE, PX); this.baz = Bazaar.of(this); this.baz?.paint(V, K, KC, TILE, PX);   // (Peravoor's main street: trodden earth between the houses, no meadow)
    this.prk.paint(path, V, K, KC);   // (parks, beaches, the big bus stands' yards: places/Parks.js)
    for (const [k, rr] of d.w || []) {
      if (this._due()) { fl(); yield 'raster:landuse+'; this._ys = performance.now(); }
      const R = rings(rr), code = k === 9 ? C.sea : C.water;
      path(V, R); V.fillStyle = this._valley?.has(rr) ? '#85775a' : '#5f5c47';   // (a hill river's shore: sand and gravel)
      V.fill('evenodd'); { const hill = this._valley?.has(rr); V.strokeStyle = hill ? '#8b7a58' : '#75694c'; V.lineWidth = Math.max(1.5, (hill ? 7 : 5) * PX); V.stroke(); }
      path(K, R); K.fillStyle = KC(code); K.fill('evenodd');
    }
    // rivers and canals drawn as lines
    for (const w of d.wl || []) {
      const pts = decodeLine(w, 2), wd = w[1] / 10;
      K.strokeStyle = KC(C.water);   // (not painted on the ground: the channel is cut and drawn)
      for (const ctx of [K]) { ctx.lineWidth = Math.max(1, wd * PX); ctx.beginPath(); pts.forEach(([e, n], i) => { const x = e * PX, y = (TILE - n) * PX; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.stroke(); }
    }
    fl(); yield 'raster:mottle';
    // laterite earth under the trees, a little texture so nothing is a flat colour
    V.globalAlpha = 0.18;
    let s = (this.tx * 73856093 ^ this.tz * 19349663) >>> 0;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const MOTTLE = ['#2f4a20', '#3c5a26', '#6b5a3a', '#8a5a3c', '#7a7048'];
    for (let i = 0; i < 2600; i++) { if ((i & 127) === 127 && this._due()) { fl(); yield 'raster:mottle+'; this._ys = performance.now(); } V.fillStyle = MOTTLE[Math.floor(rnd() * MOTTLE.length)]; const r = 0.8 + rnd() * rnd() * 7; V.beginPath(); V.ellipse(rnd() * RASTER, rnd() * RASTER, r, r * (0.5 + rnd() * 0.5), rnd() * 3, 0, 6.283); V.fill(); }
    V.globalAlpha = 1;
    fl(); yield 'raster:infill';
    // the houses and shops the map hasn't got (see _infill), before anything is drawn from the building list
    if (!d._infill) { yield* this._infill(d, clsDecode(K.getImageData(0, 0, RASTER, RASTER).data), opts.maxBuildings ?? 6000); d._infill = true; }
    // swept earth yards round the houses (Kerala compounds), a little wider than the footprint
    V.fillStyle = 'rgba(132,96,66,0.55)'; V.strokeStyle = 'rgba(132,96,66,0.45)'; V.lineJoin = 'round';
    V.lineWidth = Math.max(1, 7 * PX);
    fl(); yield 'raster:yards';
    for (let i = 0; i < (d.b || []).length; i++) {
      if ((i & 15) === 15) if (this._due()) { fl(); yield 'raster:yards+'; this._ys = performance.now(); }
      path(V, [decodeLine(d.b[i], 2)]); V.fill(); V.stroke();
    }
    // red laterite earth along the road edges (Kerala's verges)
    V.lineCap = 'round'; V.lineJoin = 'round'; V.globalAlpha = 0.55; V.strokeStyle = '#8a563a';
    for (const r of this.roads) {
      if (r.cls > 7) continue;
      if (this._due()) { fl(); yield 'raster:verges+'; this._ys = performance.now(); }
      V.lineWidth = Math.max(1.5, (ROAD_HALF[r.cls] * 2 + 3.5) * PX);
      V.beginPath(); r.pts.forEach(([e, n], i) => { const x = e * PX, y = (TILE - n) * PX; if (i) V.lineTo(x, y); else V.moveTo(x, y); }); V.stroke();
    }
    V.globalAlpha = 1;
    // roads and buildings into the class map (palms keep off them)
    fl(); yield 'raster:roads';
    K.lineCap = 'round';
    for (const r of this.roads) {
      if (this._due()) { fl(); yield 'raster:roads+'; this._ys = performance.now(); }
      K.strokeStyle = KC(C.road); K.lineWidth = Math.max(0.9, (ROAD_HALF[r.cls] * 2 + 2) * PX);
      K.beginPath(); r.pts.forEach(([e, n], i) => { const x = e * PX, y = (TILE - n) * PX; if (i) K.lineTo(x, y); else K.moveTo(x, y); }); K.stroke();
      if (r.dirt) { V.strokeStyle = '#8c5a3a'; V.lineWidth = Math.max(1, ROAD_HALF[r.cls] * 2 * PX); V.lineCap = 'round'; V.beginPath(); r.pts.forEach(([e, n], i) => { const x = e * PX, y = (TILE - n) * PX; if (i) V.lineTo(x, y); else V.moveTo(x, y); }); V.stroke(); }
    }
    fl(); yield 'raster:buildings';
    K.fillStyle = KC(C.building);
    for (let i = 0; i < (d.b || []).length; i++) {
      if ((i & 63) === 63) if (this._due()) { fl(); yield 'raster:buildings+'; this._ys = performance.now(); }
      path(K, [decodeLine(d.b[i], 2)]); K.fill();
    }
    fl(); yield 'raster:read';
    this.cls = clsDecode(K.getImageData(0, 0, RASTER, RASTER).data);
    // tea: the open slopes of the high ranges (Munnar, Vagamon, Peermade) are tea estates. Marked in the ground
    // texture's alpha; the terrain shader draws the bushes in rows along the contours there
    if (Math.max(...this.h) >= TEA_MIN) {
      const img = V.getImageData(0, 0, RASTER, RASTER), A = img.data;
      for (let py = 0; py < RASTER; py++) for (let px = 0; px < RASTER; px++) {
        const e = (px + 0.5) / PX, n = TILE - (py + 0.5) / PX;
        if (this.isTea(e, n)) A[(py * RASTER + px) * 4 + 3] = 128;
      }
      V.putImageData(img, 0, 0);
    }
    this.visCanvas = vis;
  }

  // ground under lakes, rivers and the sea sits below the water surface
  // SRTM is a 30 m radar surface with creases and roof-top bumps; the ground under a town has been levelled.
  // Relax the height grid toward its neighbours in proportion to how built-up each point is (tile borders stay
  // fixed so neighbouring tiles still meet).
  _smoothTowns() {
    const H = this.h, W = new Float32Array(GRID * GRID), BUILT = new Set([C.town, C.commercial, C.industrial, C.building, C.road]);
    const r = STEP * 0.35;
    for (let j = 1; j < GRID - 1; j++) for (let i = 1; i < GRID - 1; i++) {
      let k = 0;
      for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, -r], [r, -r], [-r, r]]) if (BUILT.has(this.classAt(i * STEP + a, j * STEP + b))) k++;
      W[j * GRID + i] = Math.min(1, k / 5);
    }
    for (let pass = 0; pass < 3; pass++) {
      const S = H.slice();
      for (let j = 1; j < GRID - 1; j++) for (let i = 1; i < GRID - 1; i++) {
        const w = W[j * GRID + i];
        if (!w) continue;
        let sum = 0;
        for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) sum += S[(j + b) * GRID + i + a];
        H[j * GRID + i] = S[j * GRID + i] + (sum / 9 - S[j * GRID + i]) * w * 0.7;
      }
    }
    this.smoothed = W.reduce((a, b) => a + (b > 0), 0);
  }

  // Water beds: the coast, backwaters and lowland rivers lie at sea level; a river, pond or reservoir up in the hills
  // lies at its own height (sinking it to sea level dug pits a kilometre and more deep beside the hill roads)
  // (the water areas only - the sea, backwaters, lakes, ponds: a river or a stream the map draws as a line is a channel
  // cut on its own, and a survey point one happened to cross sank 2.2 m, a dip 125 m across round it. At a tile's edge,
  // the neighbour knowing nothing of the stream, the two tiles' ground stood 2 m apart for 120 m. Each point tried just
  // inside the tile: the areas are cut at its edge)
  // (and a point on the edge is the neighbour's too: sunk or not as whichever of the two tiles was built first had it.
  // Each tile's map is cut at its edge, and water along it was in one tile's at a point and not the other's - the
  // ground 2.2 m apart there, 5.6 m on the coast)
  _sinkWater(shared = null) {
    const H = this.h;
    this.waterLevel = 0.25;
    this.h0 = H.slice();
    const areas = (this.data.w || []).map(([, rr]) => rr.map((q) => decodeLine(q, 0)));
    const inArea = (e, n) => {
      e = Math.min(TILE - 0.5, Math.max(0.5, e)); n = Math.min(TILE - 0.5, Math.max(0.5, n));
      return areas.some((rings) => { let c = false; for (const R of rings) for (let i = 0, j = R.length - 1; i < R.length; j = i++) { const [xi, yi] = R[i], [xj, yj] = R[j]; if ((yi > n) !== (yj > n) && e < ((xj - xi) * (n - yi)) / (yj - yi) + xi) c = !c; } return c; });
    };
    for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
      const c = this.classAt(i * STEP, j * STEP), edge = i === 0 || j === 0 || i === GRID - 1 || j === GRID - 1;
      const k = edge && shared ? `${Math.round(-(this.E0 + i * STEP))},${Math.round(this.N0 + j * STEP)}` : null;
      // (under a road too: roads over water are carried on bridge decks)
      let sink = k ? shared.get(k) : undefined;
      if (sink === undefined) { sink = (c === C.water || c === C.sea) && inArea(i * STEP, j * STEP) ? (c === C.sea ? 2 : 1) : 0; if (k) shared.set(k, sink); }
      if (sink) {
        // (2: the sea, at sea level wherever it is. A survey point in it that read high - a cliff's foot, a headland - was taken
        // for a hill lake's and stood metres up out of the water, a green hump along the shore)
        const h = H[j * GRID + i];
        H[j * GRID + i] = (sink === 2 || h < INLAND ? Math.min(h, 0) : h) - 2.2;
      }
    }
  }

  // Canals, rivers and streams the map draws as lines: a channel with stone walls and the water well below its banks
  // (they were a flat sheet of water lying on the ground, roads and all, that people walked and drove on). Kept clear
  // of the roads (a road crosses on its own graded level: a culvert or a bridge with its parapets).
  _carveWaterways() { const it = this._carveSteps(); while (!it.next().done); }
  *_carveSteps() {
    this._hPre = this.h.slice();
    yield* this._canalsSteps();
  }

  // the open stretches of every canal, river and stream line (broken where a road crosses), and from them: a 2 m mask
  // that cuts the channel out of the terrain (the ground grid is far too coarse to show a 10 m channel), and a lookup
  // for the ground in it (the bed, under the water)
  _canals() {
    if (this._cn) return this._cn;
    const it = this._canalsSteps();
    let r;
    while (!(r = it.next()).done);
    return r.value;
  }
  // (in steps, a pause when the build's slice of the frame is up: the lines, the mask drawn, read back and turned
  // over, all at once, took up to a seventh of a second)
  *_canalsSteps() {
    if (this._cn) return this._cn;
    const out = this._cn = [];
    // (a river's line runs down the middle of its mapped water as well: there it's no channel of its own. It was dug into the river's bed with banks to it, one river inside the other)
    const wide = (this.data.w || []).filter(([k]) => k !== 9).map(([, rr]) => { const R = rr.map((r) => decodeLine(r, 0)), b = [Infinity, Infinity, -Infinity, -Infinity]; for (const [e, n] of R[0]) { b[0] = Math.min(b[0], e); b[1] = Math.min(b[1], n); b[2] = Math.max(b[2], e); b[3] = Math.max(b[3], n); } return { R, b }; }), inWide = ([e, n]) => wide.some(({ R, b }) => { if (e < b[0] || e > b[2] || n < b[1] || n > b[3]) return false; let c = false; for (const r of R) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > n) !== (r[j][1] > n) && e < (r[j][0] - r[i][0]) * (n - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; });
    for (const w of this.data.wl || []) {
      if (this._due()) { yield 'tile:canals+'; this._ys = performance.now(); }
      if (w[0] === 3) continue;
      const pts = decodeLine(w, 2), hw = Math.max(1.5, w[1] / 20);
      let cur = [];
      const flush = () => { if (cur.length > 1) out.push({ kind: w[0], hw, run: cur }); cur = []; };
      for (let i = 0; i < pts.length; i++) {
        // (a pause along a long one too: a river's whole line, looked over every 3 m for roads, took up to 70 ms)
        const [ae, an] = pts[Math.max(0, i - 1)], [be, bn] = pts[i], k = i ? Math.max(1, Math.ceil(hyp(be - ae, bn - an) / 3)) : 1;
        for (let s2 = i ? 1 : 0; s2 <= k; s2++) {
          if (this._due()) { yield 'tile:canals+'; this._ys = performance.now(); }
          const q = i ? [ae + (be - ae) * s2 / k, an + (bn - an) * s2 / k] : pts[0];
          if ((wide.length && inWide(q)) || (this.fal?.all.length && this.fal.cuts(q[0], q[1]))) { flush(); continue; }
          // over a road: where it crosses (a culvert), a break; where it runs along it (the map's line lies on the road),
          // beside it, as Kerala's canals run
          const r = this._roadNear(q[0], q[1], hw + 0.8);
          if (!r) { cur.push(q); continue; }
          const [ue, un] = [pts[Math.min(pts.length - 1, Math.max(1, i))][0] - pts[Math.max(0, Math.min(pts.length - 2, i - 1))][0], pts[Math.min(pts.length - 1, Math.max(1, i))][1] - pts[Math.max(0, Math.min(pts.length - 2, i - 1))][1]];
          const ul = hyp(ue, un) || 1;
          if (Math.abs((ue * r.ue + un * r.un) / ul) < 0.8) { flush(); continue; }
          const side = r.d > 0.05 ? 1 : (cur.length ? Math.sign((cur[cur.length - 1][0] - r.ce) * r.ne + (cur[cur.length - 1][1] - r.cn) * r.nn) || 1 : 1);
          const sg = Math.sign((q[0] - r.ce) * r.ne + (q[1] - r.cn) * r.nn) || side, off = r.hw + hw + 1.4;
          const p2 = [r.ce + r.ne * off * sg, r.cn + r.nn * off * sg];
          if (this._roadNear(p2[0], p2[1], hw + 0.5)) { flush(); continue; }   // (no room: another road there too)
          cur.push(p2);
        }
      }
      flush();
    }
    // physics lookup (20 m cells): [e0, n0, e1, n1, hw, kind]
    this._cnG = new Map();
    for (const c of out) for (let i = 1; i < c.run.length; i++) {
      const [a, b] = [c.run[i - 1], c.run[i]], key = Math.floor((a[0] + b[0]) / 40) * 1000 + Math.floor((a[1] + b[1]) / 40);
      if (!this._cnG.has(key)) this._cnG.set(key, []);
      this._cnG.get(key).push(a[0], a[1], b[0], b[1], c.hw, c.kind);
    }
    // water mapped as areas: the narrow ones (canals, rivers, ponds; mean width under ~70 m) treated the same way:
    // cut out of the ground, walled, a bed under them (the wide backwaters and the sea lie on the sunken ground)
    const polys = this._wpolys = [];
    for (const [k, rr] of this.data.w || []) {
      if (k === 9) continue;
      if (this._due()) { yield 'tile:canals+'; this._ys = performance.now(); }
      if (this._valley?.has(rr)) continue;
      const ring = decodeLine(rr[0], 0); if (ring.length < 3) continue;
      let area = 0, per = 0;
      for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; area += a[0] * b[1] - b[0] * a[1]; per += hyp(b[0] - a[0], b[1] - a[1]); }
      area = Math.abs(area) / 2;
      if (!per || area / per * 2 > 70) continue;
      const holes = rr.slice(1).map((h) => decodeLine(h, 0));
      let lo = Infinity; for (const [e, n] of ring) lo = Math.min(lo, this._h0At(e, n));
      const tank = holes.length ? null : tankOf(this, ring, lo, this.waterLevel), y = tank ? tank.y : lo >= INLAND ? lo - 0.4 : this.waterLevel;   // (as _water lays it; a temple's pond lies deeper: places/Tank.js)
      let e0 = Infinity, n0 = Infinity, e1 = -Infinity, n1 = -Infinity; for (const [e, n] of ring) { e0 = Math.min(e0, e); n0 = Math.min(n0, n); e1 = Math.max(e1, e); n1 = Math.max(n1, n); }
      polys.push({ ring, holes, y, box: [e0, n0, e1, n1], src: rr, hill: lo >= INLAND, tank });
    }
    // the mask (1024 px, rows from the south, as the terrain's uv runs)
    if ((out.length || polys.length) && typeof document !== 'undefined') {
      yield 'tile:canals+'; this._ys = performance.now();
      const R = 1024, k = R / TILE, cv = document.createElement('canvas'); cv.width = cv.height = R;
      const g = cv.getContext('2d', { willReadFrequently: true });
      g.strokeStyle = '#fff'; g.lineCap = 'butt'; g.lineJoin = 'round';
      for (const c of out) { g.lineWidth = c.hw * 2 * k; g.beginPath(); c.run.forEach(([e, n], i) => { const x = e * k, y = (TILE - n) * k; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); }
      if (this._due()) { g.getImageData(0, 0, 1, 1); yield 'tile:canals+mask'; this._ys = performance.now(); }   // (the drawing done so far, done now: see _rasters)
      g.fillStyle = '#fff';
      for (const P of polys) { g.beginPath(); for (const R of [P.ring, ...P.holes]) R.forEach(([e, n], i) => { const x = e * k, y = (TILE - n) * k; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.fill('evenodd'); }
      // (but never under a road: a road over the water is a bridge or a culvert, drawn on its own)
      if (this._due()) { g.getImageData(0, 0, 1, 1); yield 'tile:canals+mask'; this._ys = performance.now(); }   // (the drawing done so far, done now: see _rasters)
      g.globalCompositeOperation = 'destination-out'; g.lineCap = 'round';
      for (const r of this.roads) { if (this._due()) { g.getImageData(0, 0, 1, 1); yield 'tile:canals+mask'; this._ys = performance.now(); } if (r.flags & 4 || r.cls > 8 || r.deck) continue; g.lineWidth = (ROAD_HALF[r.cls] * 2 + 1) * k; g.beginPath(); r.pts.forEach(([e, n], i) => { const x = e * k, y = (TILE - n) * k; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); }
      g.globalCompositeOperation = 'source-over';
      g.getImageData(0, 0, 1, 1); yield 'tile:canals+'; this._ys = performance.now();
      const src = g.getImageData(0, 0, R, R).data, a = new Uint8Array(R * R);
      for (let y = 0; y < R; y++) {
        if ((y & 63) === 63 && this._due()) { yield 'tile:canals+'; this._ys = performance.now(); }
        for (let x = 0; x < R; x++) a[(R - 1 - y) * R + x] = src[(y * R + x) * 4];
      }
      const t = this.canalMask = new THREE.DataTexture(a, R, R, THREE.RedFormat);
      t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    }
    return out;
  }

  // the nearest drivable road strip within margin of (e, n): its centreline point, unit direction, normal, half width,
  // and how far off its centre (e, n) is; or null
  _roadNear(e, n, margin) {
    if (!this._rg) this.nearRoad(e, n, 1);
    let best = null;
    if (roadGap4(this._rd, e, n) > Math.max(0, margin * 4)) return best;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const L = this._rg.get(((Math.floor(e / 25) + a) * 1000 + Math.floor(n / 25) + b) | 0); if (!L) continue;
      for (let j = 0; j < L.length; j += 6) {
        const cls = L[j + 4] | 0, r = this.roads[L[j + 5] | 0]; if (cls > 8 || r.flags & 4) continue;
        const hw = cls <= 2 && r.lanes ? Math.max(ROAD_HALF[cls], r.lanes * 1.75) : ROAD_HALF[cls];
        const ax = L[j], az = L[j + 1], dx = L[j + 2] - ax, dz = L[j + 3] - az, l2 = dx * dx + dz * dz || 1, l = Math.sqrt(l2);
        const t = Math.max(0, Math.min(1, ((e - ax) * dx + (n - az) * dz) / l2)), ce = ax + dx * t, cn = az + dz * t, d = hyp(e - ce, n - cn);
        if (d > hw + margin || (best && d - hw > best.d - best.hw)) continue;
        best = { ce, cn, ue: dx / l, un: dz / l, ne: -dz / l, nn: dx / l, hw, d };
      }
    }
    return best;
  }

  // what one stands on in it: the bed, or a temple pond's steps
  canalFloorAt(e, n) { const b = this.canalBedAt(e, n); if (b > -1e8) for (const P of this._wpolys || []) if (P.tank && e > P.box[0] && e < P.box[2] && n > P.box[1] && n < P.box[3] && Math.abs(P.y - 0.9 - b) < 0.01) return tankFloor(P, e, n, b); return b; }
  // the bed of a channel at (e, n) (water 0.9 m deep below the surface), or -Infinity outside every one
  canalBedAt(e, n) {
    for (const P of this._wpolys || []) {
      // (points read by index, not unpacked: [x, y] = p made an iterator a point, at V8's middle tier, every point of
      // every pond's rings each call - a wheel a frame. Nor a new list of the rings each call)
      const B = P.box; if (e < B[0] || e > B[2] || n < B[1] || n > B[3]) continue;
      let inside = false;
      for (let h = -1; h < P.holes.length; h++) { const R = h < 0 ? P.ring : P.holes[h]; for (let i = 0, j = R.length - 1; i < R.length; j = i++) { const xi = R[i][0], yi = R[i][1], xj = R[j][0], yj = R[j][1]; if ((yi > n) !== (yj > n) && e < (xj - xi) * (n - yi) / (yj - yi || 1e-9) + xi) inside = !inside; } }
      if (inside) return P.y - 0.9;
    }
    if (!this._cnG) return -Infinity;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const L = this._cnG.get(((Math.floor(e / 20) + a) * 1000 + Math.floor(n / 20) + b) | 0); if (!L) continue;
      for (let j = 0; j < L.length; j += 6) {
        const ax = L[j], az = L[j + 1], dx = L[j + 2] - ax, dz = L[j + 3] - az, l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((e - ax) * dx + (n - az) * dz) / l2));
        if ((ax + dx * t - e) ** 2 + (az + dz * t - n) ** 2 < (L[j + 4] - 0.2) ** 2) return this._wwY(e, n, L[j + 5] | 0) - (L[j + 5] === 2 ? 0.5 : 0.9);
      }
    }
    return -Infinity;
  }

  // a waterway's surface at (e, n): sea level on the lowland (never above the bank), otherwise 0.7 m (a stream: 0.4 m)
  // under the ground it runs through (as it was before the channel was cut)
  _wwY(e, n, kind) {
    const g = this._hPre ? gridAt(this._hPre, this.gn, this.gs, e, n) : this.heightAt(e, n);
    return Math.min(this._waterY(e, n), g - (kind === 2 ? 0.4 : 0.7));
  }

  // a hill pond beside a road: 0.4 m below that road at the most. Level with the survey's lowest shore as it was, one
  // stood 1.5 m over the road graded down past it, its bed a wall across the lane
  // (a wide lake too, but no further than its bed allows, 1.5 m, and not one that runs on into the next tile)
  _sinkPonds() {
    const boxes = new Map(), all = (this._wpolys || []).filter((W) => W.hill || W.tank), done = new Set(all.map((W) => W.src));
    this._pondY = new Map();
    for (const [k, rr] of this.data.w || []) {
      if (k === 9 || done.has(rr) || this._valley?.has(rr)) continue;
      const ring = decodeLine(rr[0], 0); if (ring.length < 3) continue;
      let lo = Infinity, e0 = Infinity, n0 = Infinity, e1 = -Infinity, n1 = -Infinity;
      for (const [e, n] of ring) { lo = Math.min(lo, this._h0At(e, n)); e0 = Math.min(e0, e); n0 = Math.min(n0, n); e1 = Math.max(e1, e); n1 = Math.max(n1, n); }
      if (lo >= INLAND && Math.min(e0, n0, TILE - e1, TILE - n1) > 2) all.push({ ring, y: lo - 0.4, box: [e0, n0, e1, n1], src: rr, wide: true });
    }
    for (const W of all) {
      const [e0, n0, e1, n1] = W.box; let y = W.y;
      for (const r of this.roads) {
        const S = r.surf; if (!S || r.cls > 8) continue;   // (a bridge too: a low one lay under the lake it crosses)
        let B = boxes.get(r); if (!B) { B = [Infinity, Infinity, -Infinity, -Infinity]; for (const [e, n] of S.P) { B[0] = Math.min(B[0], e); B[1] = Math.min(B[1], n); B[2] = Math.max(B[2], e); B[3] = Math.max(B[3], n); } boxes.set(r, B); }
        const m = S.hw + 2.5; if (B[0] - m > e1 || B[2] + m < e0 || B[1] - m > n1 || B[3] + m < n0) continue;
        S.P.forEach(([e, n], i) => {
          if (S.y[i] - 0.4 >= y || e < e0 - m || e > e1 + m || n < n0 - m || n > n1 + m) return;
          let hit = false; const R = W.ring;
          for (let a = 0, b = R.length - 1; a < R.length && !hit; b = a++) { const de = R[a][0] - R[b][0], dn = R[a][1] - R[b][1], u = Math.max(0, Math.min(1, ((e - R[b][0]) * de + (n - R[b][1]) * dn) / (de * de + dn * dn || 1))); hit = hyp(R[b][0] + de * u - e, R[b][1] + dn * u - n) < m; }
          if (hit) y = S.y[i] - 0.4;
        });
      }
      this._pondY.set(W.src, W.y = W.wide ? Math.max(y, W.y - 1.5) : y);
    }
  }

  // the water surface at (e, n): sea level on the lowland, otherwise just under the ground it runs through
  // (the water as drawn, for what floats on it: the sea at sea level. By the survey under it, a boat off a headland sailed
  // metres up in the air)
  waterTop(e, n) { return this.classAt(e, n) === C.sea ? 0 : this._waterY(e, n); }
  _waterY(e, n) {
    if (this._vw) { const v = valleyAt(this._vw, e, n); if (v > -1e8) return v; }
    const g0 = this._h0At(e, n);
    return g0 < INLAND ? this.waterLevel : Math.max(this.heightAt(e, n) + 0.12, g0 - 0.6);
  }

  // The map draws a road as straight pieces with a corner wherever it changes direction; a real road turns in a
  // curve. Every corner is rounded into an arc (wider for the bigger roads, as tight as the pieces either side
  // allow); the points where roads meet stay where they are, so junctions still join.
  _roundCorners() {
    const key = ([e, n]) => `${Math.round(e * 10)},${Math.round(n * 10)}`, uses = new Map();
    for (const r of this.roads) for (const p of r.pts) { const k = key(p); uses.set(k, (uses.get(k) || 0) + 1); }
    for (const r of this.roads) {
      const P = r.pts; if (P.length < 3) continue;
      const R = r.cls <= 1 ? 90 : r.cls <= 3 ? 50 : r.cls <= 5 ? 28 : 14, out = [P[0]];
      for (let i = 1; i < P.length - 1; i++) {
        const A = P[i - 1], B = P[i], Cn = P[i + 1];
        const l1 = hyp(B[0] - A[0], B[1] - A[1]), l2 = hyp(Cn[0] - B[0], Cn[1] - B[1]);
        if (uses.get(key(B)) > 1 || l1 < 0.5 || l2 < 0.5) { out.push(B); continue; }
        const u1 = [(B[0] - A[0]) / l1, (B[1] - A[1]) / l1], u2 = [(Cn[0] - B[0]) / l2, (Cn[1] - B[1]) / l2];
        const th = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1])));
        if (th < 0.05) { out.push(B); continue; }
        // tangent length for radius R, at most a little under half of each piece (the next corner needs the rest)
        const t = Math.min(R * Math.tan(Math.min(th, 2.8) / 2), l1 * 0.48, l2 * 0.48);
        if (t < 1.5) { out.push(B); continue; }   // (too short to matter)
        const S0 = [B[0] - u1[0] * t, B[1] - u1[1] * t], S1 = [B[0] + u2[0] * t, B[1] + u2[1] * t];
        // (a quadratic curve through the corner: close to a circular arc, a point every ~8 degrees, at least ~1.5 m apart)
        const k = Math.max(2, Math.min(Math.ceil(th / 0.14), Math.floor(t * 2 / 1.5)));
        for (let j = 0; j <= k; j++) {
          const q = j / k, a = (1 - q) * (1 - q), b = 2 * q * (1 - q), c = q * q;
          out.push([a * S0[0] + b * B[0] + c * S1[0], a * S0[1] + b * B[1] + c * S1[1]]);
        }
      }
      out.push(P[P.length - 1]);
      r.pts = out;
    }
  }

  // Kerala's lowlands and midlands are built along nearly every road: a house in its compound every plot or so, and
  // in town a run of shops at the road's edge. OSM has only some of them mapped; the rest are filled in here, on
  // plots along the roads where the land is buildable (not paddy, water, forest, open grass or rock) and nothing is
  // mapped: shops set at the footpath in town, houses set back behind a yard elsewhere.
  // the map's shops within r of a point: where they begin in this.sells
  shopsNear(e, n, r) {
    const S = this.sells; if (!S) return []; if (!this._sg) { this._sg = new Map(); for (let i = 0; i < S.length; i += 3) { const k = Math.floor(S[i + 1] / 40) * 100 + Math.floor(S[i + 2] / 40); if (!this._sg.has(k)) this._sg.set(k, []); this._sg.get(k).push(i); } }
    const out = []; for (let x = Math.floor((e - r) / 40); x <= Math.floor((e + r) / 40); x++) for (let z = Math.floor((n - r) / 40); z <= Math.floor((n + r) / 40); z++) for (const i of this._sg.get(x * 100 + z) || []) if (hyp(S[i + 1] - e, S[i + 2] - n) < r) out.push(i); return out;
  }
  // (and where the map has shops but nobody has drawn the houses they're in - a third of them all - a row of shops stands there)
  *_infill(d, L, maxB) {
    const list = d.b || (d.b = []);
    if (list.length >= maxB) return;
    let s = (this.tx * 7919 ^ this.tz * 104729 ^ 0x2f6a) >>> 0;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const lu = (e, n) => L[Math.min(RASTER - 1, Math.max(0, Math.floor((TILE - n) * PX))) * RASTER + Math.min(RASTER - 1, Math.max(0, Math.floor(e * PX)))];
    const OK = new Set([C.land, C.grove, C.town, C.commercial, C.scrub]), TOWN = new Set([C.town, C.commercial]);
    // how high one of ours is: as one or another of the map's own houses round it (measured: tools/kerala/build_heights.py), four floors at most; where there are none, one floor or two
    const Q = 130, hs = new Map(); for (const b of list) { if (b[0] > 4 || b.length < 8) continue; const k = Math.floor(b[2] / 10 / Q) * 100 + Math.floor(b[3] / 10 / Q); if (!hs.has(k)) hs.set(k, []); hs.get(k).push(b[1] / 10); }
    const high = (e, n, r, town) => { const L = [], x = Math.floor(e / Q), z = Math.floor(n / Q); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const h of hs.get((x + a) * 100 + z + b) || []) L.push(h); if (L.length < 5) return town ? (r < 0.7 ? 6.2 : 3.6) : r < 0.55 ? 3.6 : 6.4; L.sort((a, b) => a - b); return Math.max(3.2, Math.min(12.4, L[Math.floor(r * L.length)])); };
    // what's taken: the mapped buildings (their box and a margin), then each new one
    const G = 2, occ = new Set(), mark = (e0, n0, e1, n1, m) => { for (let x = Math.floor((e0 - m) / G); x <= Math.floor((e1 + m) / G); x++) for (let z = Math.floor((n0 - m) / G); z <= Math.floor((n1 + m) / G); z++) occ.add(x * 10000 + z); };
    const free = (e0, n0, e1, n1) => { for (let x = Math.floor(e0 / G); x <= Math.floor(e1 / G); x++) for (let z = Math.floor(n0 / G); z <= Math.floor(n1 / G); z++) if (occ.has(x * 10000 + z)) return false; return true; };
    // (in slices, here and along each road, plot by plot: a town's few thousand mapped footprints, or one long road's
    // hundreds of plots, took 30-50 ms in one go)
    for (let i = 0; i < list.length; i++) {
      if ((i & 127) === 127 && this._due()) { yield 'raster:infill+'; this._ys = performance.now(); }
      const R = decodeLine(list[i], 2); let e0 = Infinity, e1 = -Infinity, n0 = Infinity, n1 = -Infinity; for (const [e, n] of R) { e0 = Math.min(e0, e); e1 = Math.max(e1, e); n0 = Math.min(n0, n); n1 = Math.max(n1, n); } mark(e0, n0, e1, n1, 1.5);
    }
    if (this._due()) { yield 'raster:infill+'; this._ys = performance.now(); }
    const isl = this._islands();
    const add = [];
    for (const r of this.roads) {
      if (this._due()) { yield 'raster:infill+'; this._ys = performance.now(); }
      if (r.cls > 7 || r.flags & 6 || r.pts.length < 2) continue;
      const hw = r.cls <= 2 && r.lanes ? Math.max(ROAD_HALF[r.cls], r.lanes * 1.75) : ROAD_HALF[r.cls];
      // walk the road: a plot every so often on each side
      const P = r.pts, D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      const len = D[D.length - 1]; if (len < 30) continue;
      const at = (d0) => { let i = 1; while (i < P.length - 1 && D[i] < d0) i++; const u = (d0 - D[i - 1]) / ((D[i] - D[i - 1]) || 1), a = P[i - 1], b = P[i], l = (D[i] - D[i - 1]) || 1; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, (b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
      for (const side of [1, -1]) {
        for (let d0 = 12 + rnd() * 8; d0 < len - 12;) {
          if (this._due()) { yield 'raster:infill+'; this._ys = performance.now(); }
          const [e, n, te, tn] = at(d0), ne = -tn * side, nn = te * side;
          if (gridAt(this.h, GRID, STEP, e, n) > 450) { d0 += 25; continue; }   // (not up in the high ranges)
          const c0 = lu(e + ne * (hw + 6), n + nn * (hw + 6)), town = TOWN.has(c0) || (r.cls < 8 && this.shopsNear(e + ne * (hw + 7), n + nn * (hw + 7), 17).length > 0);
          const w = town ? 6 + rnd() * 4 : 8 + rnd() * 5;
          const plot = this.side?.empty(e + ne * (hw + 6), n + nn * (hw + 6)) ? 0 : this.baz ? this.baz.plot(e + ne * (hw + 6), n + nn * (hw + 6)) : 2; if (plot === 0 || plot === 1 && !town) { d0 += w; continue; }   // (Peravoor's main street: no homes on it)
          if (!OK.has(c0) || this.yard?.(e, n) || this.frt.all.length && this.frt.near(e + ne * (hw + 6), n + nn * (hw + 6), 12) || this.lanes.length && laneNear(this.lanes, e + ne * (hw + 6), n + nn * (hw + 6), 8) || rnd() > (town ? 0.9 : 0.5)) { d0 += w + 2 + rnd() * 6; continue; }
          const back = town ? hw + 2.4 + rnd() * 0.8 : hw + 5 + rnd() * 6, dep = town ? 9 + rnd() * 5 : 7 + rnd() * 4;
          const c = [e + ne * (back + dep / 2), n + nn * (back + dep / 2)];
          const ring = [[-w / 2, -dep / 2], [w / 2, -dep / 2], [w / 2, dep / 2], [-w / 2, dep / 2]].map(([a, b]) => [c[0] + te * a + ne * b, c[1] + tn * a + nn * b]);
          let e0 = Infinity, e1 = -Infinity, n0 = Infinity, n1 = -Infinity; for (const [x, z] of ring) { e0 = Math.min(e0, x); e1 = Math.max(e1, x); n0 = Math.min(n0, z); n1 = Math.max(n1, z); }
          const good = e0 > 2 && n0 > 2 && e1 < TILE - 2 && n1 < TILE - 2 && free(e0, n0, e1, n1) && !isl.some((I) => hyp(c[0] - I.ce, c[1] - I.cn) < I.rin + 6)
            && [...ring, c].every(([x, z]) => OK.has(lu(x, z)) && !this.onRoad(x, z, 1.2))
            && !this.onRoad(c[0] - ne * dep * 0.25, c[1] - nn * dep * 0.25, 1.2) && !this.prk?.onSeaWalk(c[0], c[1], Math.max(w, dep) / 2 + 2.6);
          if (good) {
            mark(e0, n0, e1, n1, town ? 0.3 : 2.5);
            const H = high(c[0], c[1], rnd(), town);
            const out = [town ? 4 : 1, Math.round(H * 10)];
            let px = 0, pz = 0;
            ring.forEach(([x, z], i) => { const X = Math.round(x * 10), Z = Math.round(z * 10); if (i) out.push(X - px, Z - pz); else out.push(X, Z); px = X; pz = Z; });
            add.push([(town ? 0 : 10) + r.cls + rnd(), out]);
          }
          d0 += w + (town ? 0.2 + rnd() * 1.5 : 4 + rnd() * 10);
        }
      }
    }
    // (a budget: town shop rows first, then the houses along the bigger roads)
    // (none within sight of the roads we have pictures of, Peravoor to Kelakam: what stands there is what the map has, nothing else. "Why are you adding additional buildings": a green and a blue block by Kelakam's bus stand, where there are trees)
    const seen = Bazaar.known(this), keep = add.sort((a, b) => a[0] - b[0]).slice(0, Math.max(0, Math.min(maxB - list.length, Math.round(maxB * 0.2)))).map((a) => a[1]).filter((q) => !seen?.(q[2] / 10, q[3] / 10));
    list.push(...keep);
    this.infilled = keep.length;
  }

  // roundabout islands: OSM maps the ring in pieces (flag 8); its points chained together, centred, the island as
  // big as fits inside the carriageway. [{ ce, cn, rin, grp: [[e, n, road]] }], worked out once
  _islands() {
    if (this._isl) return this._isl;
    const pts = [];
    for (const r of this.roads) if (r.flags & 8 && !(r.flags & 4)) for (const p of r.pts) pts.push([p[0], p[1], r]);
    const used = new Uint8Array(pts.length), out = [];
    for (let i = 0; i < pts.length; i++) {
      if (used[i]) continue;
      const grp = [pts[i]]; used[i] = 1;
      for (let q = 0; q < grp.length; q++) for (let j = 0; j < pts.length; j++) if (!used[j] && hyp(pts[j][0] - grp[q][0], pts[j][1] - grp[q][1]) < 40) { used[j] = 1; grp.push(pts[j]); }
      if (grp.length < 5) continue;
      let ce = 0, cn = 0; for (const [e, n] of grp) { ce += e; cn += n; } ce /= grp.length; cn /= grp.length;
      // (only a ring all round its centre: the points spread over every direction)
      const sect = new Set(grp.map(([e, n]) => Math.floor((Math.atan2(n - cn, e - ce) + Math.PI) / (Math.PI / 4))));
      if (sect.size < 6) continue;
      let rin = Infinity;
      for (const [e, n, r] of grp) { const hw = r.cls <= 2 && r.lanes ? Math.max(ROAD_HALF[r.cls], r.lanes * 1.75) : ROAD_HALF[r.cls]; rin = Math.min(rin, hyp(e - ce, n - cn) - hw - 0.6); }
      if (!(rin >= 2.5 && rin <= 45) || this.onRoad(ce, cn, 0, -1, 8)) continue;
      out.push({ ce, cn, rin, grp });
    }
    return (this._isl = out);
  }

  // the grid inBuilding looks in, built in steps (a pause when due() says so: a town's few thousand footprints took
  // ~20 ms at once, the first time a tree was planted)
  *bxSteps(due) {
    if (this._bx) return;
    const bx = new Map(), list = this.data?.b || [];
    for (let i = 0; i < list.length; i++) {
      if ((i & 127) === 127 && due()) yield 'bx+';
      const mv = this._moved?.get(i); if (mv === null) continue; const R = mv || decodeLine(list[i], 2); let e0 = Infinity, e1 = -Infinity, n0 = Infinity, n1 = -Infinity;   // (as they stand, not as the map has them: see _buildings)
      for (const [x, z] of R) { e0 = Math.min(e0, x); e1 = Math.max(e1, x); n0 = Math.min(n0, z); n1 = Math.max(n1, z); }
      const box = [e0, n0, e1, n1, R];
      for (let x = Math.floor((e0 - 4) / 10); x <= Math.floor((e1 + 4) / 10); x++) for (let z = Math.floor((n0 - 4) / 10); z <= Math.floor((n1 + 4) / 10); z++) { const k = x * 10000 + z; if (!bx.has(k)) bx.set(k, []); bx.get(k).push(box); }
    }
    if (!this._bx) this._bx = bx;
  }

  // inside (or within m of) a building's footprint: a 10 m grid of the footprints' boxes, built once
  inBuilding(e, n, m = 0) {
    if (!this._bx) { const it = this.bxSteps(() => false); while (!it.next().done); }
    for (const [e0, n0, e1, n1, R] of this._bx.get((Math.floor(e / 10) * 10000 + Math.floor(n / 10)) | 0) || []) {
      if (e < e0 - m || e > e1 + m || n < n0 - m || n > n1 + m) continue;
      // inside the outline, or within m of one of its walls
      let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) { const [xi, yi] = R[i], [xj, yj] = R[j]; if ((yi > n) !== (yj > n) && e < ((xj - xi) * (n - yi)) / (yj - yi) + xi) c = !c; }
      if (c) return true;
      if (m > 0) for (let i = 0, j = R.length - 1; i < R.length; j = i++) { const [ax, az] = R[j], [bx, bz] = R[i], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((e - ax) * dx + (n - az) * dz) / l2)); if (hyp(ax + dx * u - e, az + dz * u - n) < m) return true; }
    }
    return false;
  }

  // a tea garden at (e, n): open land high in the hills (not forest, grassland, water, roads or buildings)
  isTea(e, n) {
    const c = this.classAt(e, n);
    return (c === C.land || c === C.grove || c === C.scrub || c === C.paddy) && this.heightAt(e, n) >= TEA_MIN;   // (farmland up there is tea, not paddy)
  }

  _h0At(e, n) { return this.h0 ? gridAt(this.h0, GRID, STEP, e, n) : this.heightAt(e, n); }

  // The 62.5 m survey grid, resampled smoothly (Catmull-Rom) to N x N: no 60 m facets for roads to sit across, and
  // fine enough for the ground to be graded along each road. The tile's edge rows depend only on the edge rows of
  // the survey grid, so neighbouring tiles still meet exactly.
  // (the survey before the water beds were sunk too, resampled alike: the ground a road beside a pond keeps)
  _refine(N) {
    const S = TILE / (N - 1);
    this.h0r = this.h0 ? _resample(this.h0, N) : null;
    this.h = _resample(this.h, N); this.gn = N; this.gs = S; if (levelField(this, this.h, N) && this.h0r) levelField(this, this.h0r, N); if (levelGrounds(this, this.h, N) && this.h0r) levelGrounds(this, this.h0r, N); if (levelSites(this, this.h, N) && this.h0r) levelSites(this, this.h0r, N); if (levelForts(this, this.h, N) && this.h0r) levelForts(this, this.h0r, N); if (levelFalls(this, this.h, N) && this.h0r) levelFalls(this, this.h0r, N);
  }

  // Roads are built into the hillside as real ones are: along each road the ground takes a smoothed profile of
  // itself, level across the road and a few metres either side, then cut into the slope above and filled below,
  // the cut or fill running out over a distance that grows with its height. Where roads meet or run close, the
  // nearest road shapes the ground. Not at the tile's edge rows (so tiles meet), and the profile runs into the
  // natural ground over the last 40 m before a tile edge.
  // a road tagged as a bridge on dry land is a flyover only where another road passes beneath it (crosses it in plan
  // without meeting it); otherwise it's a culvert or a mistagged way, and stays at road level
  // (returns where they cross: the flyover is raised over those points and ramps down from them)
  _roadBeneath(r) {
    const cross = [];
    const seg = (a, b, c, d) => {
      const o = (p, q, s2) => (q[0] - p[0]) * (s2[1] - p[1]) - (q[1] - p[1]) * (s2[0] - p[0]);
      const d1 = o(a, b, c), d2 = o(a, b, d);
      if (!(d1 * d2 < 0 && o(c, d, a) * o(c, d, b) < 0)) return false;
      const u = d1 / (d1 - d2); cross.push([c[0] + (d[0] - c[0]) * u, c[1] + (d[1] - c[1]) * u]); return true;
    };
    const mine = new Set(r.pts.map(([e, n]) => `${Math.round(e)},${Math.round(n)}`));
    for (const o of this.roads) {
      // (not a road in a tunnel: an underpass runs below ground, not drawn; a bridge over it is a crossing at ground
      // level, which was lifted 5 m on steep ramps as if over a road in the open)
      if (o === r || o.flags & 2 || o.flags & 4 || o.cls > 8 || o.pts.length < 2) continue;
      if (o.pts.some(([e, n]) => mine.has(`${Math.round(e)},${Math.round(n)}`))) continue;
      for (let i = 1; i < r.pts.length; i++) for (let j = 1; j < o.pts.length; j++) seg(r.pts[i - 1], r.pts[i], o.pts[j - 1], o.pts[j]);
    }
    for (const c of this.rails?.crossings(r.pts) || []) if (!c.r.T.bridge) cross.push([c.e, c.n]);   // (nor a railway: the flyovers over it stood at its level)
    return cross;
  }

  // (a generator: it pauses every few milliseconds, the world spreading it over frames)
  *_gradeRoads(again = false) {
    const N = this.gn, S = this.gs, pre = this.h.slice(), H = this.h, h0r = this.h0r;
    const Ws = new Float32Array(N * N), Ys = new Float32Array(N * N), Am = new Float32Array(N * N), Cap = new Float32Array(N * N).fill(Infinity);
    // each road's own smoothed profile first; then where roads meet they share one height, each road easing to it
    // over its last 30 m (else two roads would meet a step apart on a hillside)
    // (a point is known by where it is to the metre, and points within 0.6 m of one another are one: a link road's end
    // and the highway's point it starts from lay 0.31 m apart across a metre's boundary, and no junction was found -
    // the side road chained onto the link met the highway's edge 0.46 m below it)
    const reg = new Map(), key = ([e, n]) => {
      const re = Math.round(e), rn = Math.round(n);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of reg.get((re + a) * 100000 + rn + b) || []) if ((q[0] - e) ** 2 + (q[1] - n) ** 2 < 0.36) return q[2];
      const k = `${re},${rn}`, g = re * 100000 + rn; if (!reg.has(g)) reg.set(g, []); reg.get(g).push([e, n, k]); return k;
    };
    const roads = [], node = new Map(), nodeW = new Map();
    // the hill lakes and their levels (see _waterSteps): a road over one lies above it. The survey dips behind a dam, and
    // the road along the dam's top ran 9 m under the reservoir
    const lakes = [];
    for (const [k, rr] of this.data.w || []) {
      if (k === 9 || this._valley?.has(rr)) continue;
      const R = decodeLine(rr[0], 0); let lo = Infinity, e0 = Infinity, n0 = Infinity, e1 = -Infinity, n1 = -Infinity;
      for (const [e, n] of R) { lo = Math.min(lo, this._h0At(e, n)); e0 = Math.min(e0, e); n0 = Math.min(n0, n); e1 = Math.max(e1, e); n1 = Math.max(n1, n); }
      if (R.length > 2 && lo >= INLAND) lakes.push([R, lo + 0.3, e0, n0, e1, n1]);
    }
    const lakeAt = (e, n) => {
      let y = -Infinity;
      for (const [R, top, e0, n0, e1, n1] of lakes) {
        if (top <= y || e < e0 || e > e1 || n < n0 || n > n1) continue;
        let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) if ((R[i][1] > n) !== (R[j][1] > n) && e < ((R[j][0] - R[i][0]) * (n - R[i][1])) / (R[j][1] - R[i][1]) + R[i][0]) c = !c;
        if (c) y = top;
      }
      if (this._vw && this.classAt(e, n) === C.water) { const v = valleyAt(this._vw, e, n); if (v > -1e8) y = Math.max(y, v + 0.7); }
      return y;
    };
    const isW = (e, n) => { const c = this.classAt(e, n); return c === C.water || c === C.sea; };
    // 1. each road sampled every ~4 m: points, ground under them, water under them
    // (every 2 m over the last 10 m to a road it ends on: a lane climbing at 20 % off a highway's edge, 6 m from the
    // highway's middle, had no point there, and cut the corner between those at 4 and 8 m: 0.4 m under the edge)
    const E = [], meet = new Map(), ek = ([e, n]) => Math.round(e * 2) * 10000 + Math.round(n * 2);
    for (const r of this.roads) if (!(r.flags & 4) && r.cls <= 8) r.pts.forEach((p, i) => { const k = ek(p); meet.set(k, (meet.get(k) || 0) + (i && i < r.pts.length - 1 ? 2 : 1)); });
    for (const r of this.roads) {
      if (this._due()) { yield 'grade:sample+'; this._ys = performance.now(); }
      if (r.flags & 4 || r.cls > 8 || r.pts.length < 2) continue;
      const lanes = r.lanes || (r.cls <= 1 ? 4 : r.cls <= 3 ? 2 : r.cls <= 6 ? 2 : 1);
      const hw = r.cls <= 2 && r.lanes ? Math.max(ROAD_HALF[r.cls], lanes * 1.75) : ROAD_HALF[r.cls];
      const P = [], at = [], nl = r.pts.length - 1, L = [0]; for (let i = 1; i <= nl; i++) L.push(L[i - 1] + hyp(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]));
      const f0 = meet.get(ek(r.pts[0])) > 2 ? 10 : 0, f1 = L[nl] - (meet.get(ek(r.pts[nl])) > 2 ? 10 : 0);
      for (let i = 1; i <= nl; i++) {
        const [ae, an] = r.pts[i - 1], [be, bn] = r.pts[i], l = L[i] - L[i - 1], k = Math.max(1, Math.ceil(l / 4));
        for (let s = i === 1 ? 0 : 1; s <= k; s++) {
          if (s) { const d = L[i - 1] + l * (s - 0.5) / k; if ((d < f0 || d > f1) && l / k > 2.4) { P.push([ae + (be - ae) * (s - 0.5) / k, an + (bn - an) * (s - 0.5) / k]); at.push(-1); } }
          P.push([ae + (be - ae) * s / k, an + (bn - an) * s / k]); at.push(s === k ? i : s === 0 ? i - 1 : -1);
        }
      }
      if (P.length < 2) continue;
      // (the road's own pixels read as road: over water means water on both sides of it)
      // (and whether the water is on both sides, as under a crossing: a road along a canal bank, the canal's line
      // drawn over its centre, has it on one side only)
      const across = P.map(([e, n], i) => {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], de = b[0] - a[0], dn = b[1] - a[1], l = hyp(de, dn) || 1;
        // (past a road beside it: a highway's two halves on one bridge each saw the other there, no water, and the
        // bridge over a lake in Kollam was laid 2.3 m under it)
        const wetBy = (s) => { for (const o of [hw + 5, hw + 14, hw + 24]) { const x = e - dn / l * o * s, y = n + de / l * o * s; if (isW(x, y)) return true; if (this.classAt(x, y) !== C.road) return false; } return false; };
        return wetBy(1) && wetBy(-1);
      });
      const water = P.map(([e, n], i) => across[i] || isW(e, n));
      // (in the lowlands, the ground before the water beds were sunk, at most half a metre lower: a road beside a
      // creek doesn't dip into its bed; h0 is shared along the tile edges, so neighbours agree. Not in the hills:
      // the coarse survey grid stands far above a valley floor there)
      // (at the tile's edge: the survey before the water was sunk, which both tiles share. The sunk ground can differ
      // there, one tile reading water at the edge and the other not: a road met its other half 0.5 m higher or lower)
      // (and anywhere, the same ground resampled before the beds were sunk: up in the hills a road beside a pond or a
      // reservoir dipped 2 m and more into its bed, a hump either side where it met the roads above)
      // (by the edge, the survey resampled smoothly: its edge row is the neighbour's too. Straight lines between the
      // survey's points 62.5 m apart made a sharp crest every 62.5 m on a road along the edge, 15 % up onto the flat)
      const rawAt = (e, n) => {
        const g = gridAt(pre, N, S, e, n), h0 = this._h0At(e, n), he = h0r ? gridAt(h0r, N, S, e, n) : h0;
        const y = Math.max(g, he - 0.5, h0 < 25 ? h0 - 0.5 : g, lakes.length ? lakeAt(e, n) : g), dE = Math.min(e, n, TILE - e, TILE - n);
        // (and never lower than half a metre over the sea: the land behind the bunds, and the survey over water, lie up to
        // 5 m below it, and roads there ran under the lagoon's surface. A real one is on a bank)
        return Math.max(ROAD_FLOOR, dE < 20 ? he + (y - he) * _smooth(dE / 20) : y);
      };
      const cross = (r.flags & 2) && !water.some(Boolean) ? this._roadBeneath(r) : [];
      E.push({ r, hw, P, at, raw: P.map(([e, n]) => rawAt(e, n)), water, across, over: cross.length > 0, cross });
    }
    yield 'grade:cross';
    // two roads crossing in the map without a shared point: a junction all the same, one level. A bridge's too: raised
    // there, it isn't one (see the junctions below); left on the ground (no room for its ramps), it crosses the other
    // road at its level - left out, a highway mapped as a bridge crossed a street 0.24 m above it
    {
      const SG = new Map(), gk = (e, n) => Math.floor(e / 40) * 100000 + Math.floor(n / 40);
      E.forEach((x, xi) => { for (let i = 1; i < x.P.length; i++) { const k = gk(...x.P[i]); if (!SG.has(k)) SG.set(k, []); SG.get(k).push(xi, i); } });
      const o = (p, q, s2) => (q[0] - p[0]) * (s2[1] - p[1]) - (q[1] - p[1]) * (s2[0] - p[0]), seen = new Set();
      const crossings = (x, xi, i0, i1) => {
        for (let i = i0; i < i1; i++) {
          const a = x.P[i - 1], b = x.P[i], ge = Math.floor(b[0] / 40), gn = Math.floor(b[1] / 40);
          for (let A = -1; A <= 1; A++) for (let B = -1; B <= 1; B++) {
            const L = SG.get((ge + A) * 100000 + gn + B); if (!L) continue;
            for (let q = 0; q < L.length; q += 2) {
              const yi = L[q]; if (yi <= xi) continue;
              const y = E[yi], j = L[q + 1], c = y.P[j - 1], d = y.P[j], d1 = o(a, b, c), d2 = o(a, b, d);
              if (!(d1 * d2 < 0 && o(c, d, a) * o(c, d, b) < 0)) continue;
              const u = d1 / (d1 - d2), pe = c[0] + (d[0] - c[0]) * u, pn = c[1] + (d[1] - c[1]) * u, k = `x${Math.round(pe)},${Math.round(pn)}`;
              // (not where they already meet at a shared point close by)
              if (seen.has(xi + k) || x.r.pts.some((p2) => hyp(p2[0] - pe, p2[1] - pn) < 6 && y.r.pts.some((p3) => Math.abs(p3[0] - p2[0]) < 0.5 && Math.abs(p3[1] - p2[1]) < 0.5))) continue;
              seen.add(xi + k);
              const near = (P, pi) => (hyp(P[pi - 1][0] - pe, P[pi - 1][1] - pn) < hyp(P[pi][0] - pe, P[pi][1] - pn) ? pi - 1 : pi);
              (x.xj ||= []).push([near(x.P, i), k, y, pe, pn]); (y.xj ||= []).push([near(y.P, j), k, x, pe, pn]);
            }
          }
        }
      };
      for (let xi = 0; xi < E.length; xi++) for (let i = 1, x = E[xi]; i < x.P.length; i += 16) {
        if (this._due()) { yield 'grade:cross+'; this._ys = performance.now(); }
        crossings(x, xi, i, Math.min(i + 16, x.P.length));
      }
      // a road ending on another's carriageway without a shared point (a T in the map's pieces, the shared point
      // dropped from the other's line or its end just short of it): a junction too. Its end kept a level of its own: a
      // culvert's deck ended 0.27 m over the main road it joins
      for (let xi = 0; xi < E.length; xi++) {
        const x = E[xi];
        if ((xi & 15) === 15 && this._due()) { yield 'grade:cross+'; this._ys = performance.now(); }
        if (x.over) continue;   // (a short piece mapped as a bridge that stays on the ground joins like any road: see up, below)
        for (const i of [0, x.P.length - 1]) {
          const [e0, n0] = x.P[i], ge = Math.floor(e0 / 40), gn = Math.floor(n0 / 40);
          // (alt: the nearest that has no point there. Two lanes that end at one point on a main road's carriageway, the
          // main road's own line without that point, found only each other: their corner stood 1.5 m over the main road)
          let best = null, alt = null, ends = true;
          const at0 = (q) => hyp(q[0] - e0, q[1] - n0) < 0.6;
          for (let A = -1; A <= 1; A++) for (let B = -1; B <= 1; B++) {
            const L = SG.get((ge + A) * 100000 + gn + B); if (!L) continue;
            for (let q = 0; q < L.length; q += 2) {
              if (L[q] === xi) continue;
              const y = E[L[q]], j = L[q + 1], c = y.P[j - 1], d = y.P[j], se = d[0] - c[0], sn = d[1] - c[1];
              const u = Math.max(0, Math.min(1, ((e0 - c[0]) * se + (n0 - c[1]) * sn) / (se * se + sn * sn || 1)));
              const pe = c[0] + se * u, pn = c[1] + sn * u, dd = hyp(pe - e0, pn - n0);
              if (!(dd < y.hw + 1)) continue;
              if (!best || dd < best.dd) best = { dd, y, j, u };
              if (dd < 0.6 && y.r.pts.some(at0)) { if (!at0(y.r.pts[0]) && !at0(y.r.pts[y.r.pts.length - 1])) ends = false; }
              else if (dd < 1.5 && y.r.cls <= x.r.cls && (!alt || dd < alt.dd)) alt = { dd, y, j, u };
            }
          }
          if (!best) continue;
          if (alt && ends && best.dd < 0.6 && best.y.r.pts.some(at0)) best = alt;
          // (not where the two share a point: that junction is in already)
          const shared = x.r.pts.some((p2) => hyp(p2[0] - e0, p2[1] - n0) < 6 && best.y.r.pts.some((p3) => Math.abs(p3[0] - p2[0]) < 0.5 && Math.abs(p3[1] - p2[1]) < 0.5));
          if (shared) continue;
          // (nor where its end runs on over the other's line: that crossing is the junction. Both, each road was
          // brought to the other's level there, and the two missed each other by 0.3 m)
          // (kept as a junction with a bridge's ramp, though: a ramp takes no part in a crossing - it passes over - and a
          // side road whose end ran half a metre past the middle of one was left on the ground, 1.1 m below it)
          const over = !!x.xj?.some((c) => c[2] === best.y && hyp(c[3] - e0, c[4] - n0) < 6);
          // (the ending road is brought to the other's level there once that is settled: see the junctions below)
          const t = { i, y: best.y, j: best.j, u: best.u, x, over };
          (x.tj ||= []).push(t); if (!over) (best.y.tjOn ||= []).push(t);
        }
      }
    }
    // a dual carriageway's other half: a bridge piece beside a flyover (within 30 m) is a flyover too (the check for
    // a road beneath can miss one half)
    for (const x of E) {
      if (!(x.r.flags & 2) || x.over || x.water.some(Boolean)) continue;
      const m = x.P[x.P.length >> 1];
      const twin = E.find((o) => o !== x && o.over && o.P.some(([e, n]) => hyp(e - m[0], n - m[1]) < 30));
      if (twin) { x.over = true; x.cross = twin.cross; }
    }
    // a roundabout is one level all round: OSM maps its ring in pieces, and each arm pulled the ring to its own height
    // where it joined (0.74 m up and down between two arms, 8 m apart). The ring at its ground's mean; the arms ease
    // onto it (its junctions take the ring's level, below)
    yield 'grade:rings';
    const ringY = new Map();
    // (each road's index looked up once: indexOf for every road, twice over, was most of this step - up to 40 ms)
    const RI = new Map(this.roads.map((r, i) => [r, i]));
    this._islands();
    if (this._due()) { yield 'grade:rings+'; this._ys = performance.now(); }
    for (const isl of this._islands()) {
      // (only the pieces that go round it, and none that runs out over the tile's edge, where both tiles must have one
      // level: a road mapped as part of the roundabout for 1 km was level too, 100 m of it in a trench 8 m deep)
      const far = 2.2 * (isl.rin + 7) + 5, round = (r) => r.pts.every(([e, n]) => hyp(e - isl.ce, n - isl.cn) < far && Math.min(e, n, TILE - e, TILE - n) > 0.31);
      const rs = new Set(isl.grp.map((g) => g[2])), xs = E.filter((x) => rs.has(x.r) && !x.water.some(Boolean) && round(x.r)), all = xs.flatMap((x) => x.raw);
      if (all.length) { const y = all.reduce((a, b) => a + b, 0) / all.length; for (const x of xs) ringY.set(x, y); }
    }
    // (every road's points, by where they are: the roads meeting at a junction)
    const vtx = new Map();
    for (const x of E) { const ri = RI.get(x.r); for (const pt of x.r.pts) { const k = key(pt); if (!vtx.has(k)) vtx.set(k, new Set()); vtx.get(k).add(ri); } }
    if (this._due()) { yield 'grade:rings+'; this._ys = performance.now(); }
    // (and every road's two ends, by where they are: a side road ending on a ramp)
    const endsAt = new Map(), eg = (e, n) => Math.floor(e / 16) * 100000 + Math.floor(n / 16);
    for (const x of E) {
      const ri = RI.get(x.r);
      for (const pt of [x.r.pts[0], x.r.pts[x.r.pts.length - 1]]) { const k = eg(pt[0], pt[1]); if (!endsAt.has(k)) endsAt.set(k, []); endsAt.get(k).push(pt[0], pt[1], ri, x.r.cls); }
    }
    // 2. chains: where exactly two road ends meet (and nothing else passes), it is one road in OSM's pieces (a bridge
    //    is usually its own short way): graded as one, so a bridge's ramps run on into its approaches
    const ends = new Map(), through = new Set();
    E.forEach((x, i) => {
      x.r.pts.forEach((pt, k) => { if (k > 0 && k < x.r.pts.length - 1) through.add(key(pt)); });
      for (const [end, pt] of [[0, x.r.pts[0]], [1, x.r.pts[x.r.pts.length - 1]]]) { const k = key(pt); if (!ends.has(k)) ends.set(k, []); ends.get(k).push([i, end]); }
    });
    if (this._due()) { yield 'grade:rings+'; this._ys = performance.now(); }
    const link = new Map();   // `${i},${end}` -> [j, endJ]
    // at a junction the road carries straight on: of the ends meeting there, the pair heading most nearly opposite
    // ways (within ~35 degrees of straight, similar classes) is one road; the rest are side roads
    const dirOut = ([i, end]) => { const p = E[i].r.pts, a = end ? p[p.length - 1] : p[0], b = end ? p[p.length - 2] : p[1], l = hyp(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    for (const [k, L] of ends) {
      if (L.length < 2) continue;
      if (L.length === 2 && !through.has(k)) { if (L[0][0] !== L[1][0]) { link.set(L[0].join(','), L[1]); link.set(L[1].join(','), L[0]); } continue; }
      const cand = [];
      for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) {
        if (L[a][0] === L[b][0] || Math.abs(E[L[a][0]].r.cls - E[L[b][0]].r.cls) > 2) continue;
        const [ax, ay] = dirOut(L[a]), [bx, by] = dirOut(L[b]), dot = ax * bx + ay * by;
        if (dot < -0.82) cand.push([dot, a, b]);
      }
      cand.sort((x, y) => x[0] - y[0]);
      const taken = new Set();
      for (const [, a, b] of cand) { if (taken.has(a) || taken.has(b)) continue; taken.add(a); taken.add(b); link.set(L[a].join(','), L[b]); link.set(L[b].join(','), L[a]); }
    }
    yield 'grade:chains';
    const used = new Uint8Array(E.length), chains = [];
    for (let i = 0; i < E.length; i++) {
      if (used[i]) continue;
      // walk back to the chain's first piece, then forward
      let cur = i, fwd = true, guard = 0;
      for (;;) { const prev = link.get(`${cur},${fwd ? 0 : 1}`); if (!prev || prev[0] === i || guard++ > E.length) break; fwd = prev[1] === 1; cur = prev[0]; }
      const C2 = []; guard = 0;
      for (;;) { if (used[cur]) break; used[cur] = 1; C2.push([cur, fwd]); const nx = link.get(`${cur},${fwd ? 1 : 0}`); if (!nx || guard++ > E.length) break; cur = nx[0]; fwd = nx[1] === 0; }
      chains.push(C2);
    }
    // 3. each chain's profile: the ground smoothed along it (SRTM in town is rooftops and trees: a long window), the raw
    //    ground kept at the tile's edge (the neighbour sees the same) and eased into over 80 m; decks where it crosses
    //    water or runs over another road
    yield 'grade:profiles';
    for (const ch of chains) {
      if (this._due()) { yield 'grade:profiles+'; this._ys = performance.now(); }
      const P = [], raw = [], water = [], across = [], over = [], own = [], brg = [], ring = [];
      for (const [ei, fwd] of ch) {
        const x = E[ei], n = x.P.length;
        for (let q = 0; q < n; q++) {
          const i = fwd ? q : n - 1 - q;
          if (P.length && q === 0) { own.push([ei, i, P.length - 1]); continue; }   // the shared joint
          // (raised only over the road beneath: within ~22 m of where it crosses; the ramps do the rest)
          own.push([ei, i, P.length]); P.push(x.P[i]); raw.push(x.raw[i]); water.push(x.water[i]); across.push(x.across[i]); ring.push(ringY.get(x)); over.push(x.over && x.cross.some(([ce, cn]) => hyp(ce - x.P[i][0], cn - x.P[i][1]) < 22));
          brg.push((x.r.flags & 34) === 2 ? x.r.cls : 0);   // (32: a bridge that ends at the edge or just past it - see tools/kerala/edge_bridges.mjs)
        }
      }
      const D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      // (near a chain's end the window is cut short: a straight line fitted to what it holds, not their mean. The
      // mean of a road climbing to its end lies below the end: a side road met the road at the top of a hill 2 m
      // under it, a 4 m hump between that junction and the next one 7 m on)
      // (a sharp bend is laid nearly flat, the climb taken on the straights, as a ghat road's hairpins are: for the
      // smoothing its metres count for less the tighter it turns, a quarter in a hairpin. As steep round the bend as the
      // hill, a hairpin's two arms lay 0.7 m apart in height across its inside, and the inner wheels dropped off one
      // onto the other)
      const F = [0];
      for (let i = 1, a = 0, b = 0; i < P.length; i++) {
        const m = (D[i] + D[i - 1]) / 2;
        while (a + 1 < i && m - D[a + 1] > 5) a++;
        while (b < i || (b + 1 < P.length && D[b] - m < 5)) b++;
        const u0 = P[a], u1 = P[a < i - 1 ? i - 1 : i], v0 = P[b > i ? i : i - 1], v1 = P[b];
        const ue = u1[0] - u0[0], un = u1[1] - u0[1], ve = v1[0] - v0[0], vn = v1[1] - v0[1], c = (ue * ve + un * vn) / ((hyp(ue, un) || 1) * (hyp(ve, vn) || 1)), turn = Math.acos(Math.max(-1, Math.min(1, c))) / Math.max(4, (D[b] - D[a]) * 0.6);
        F.push(F[i - 1] + (D[i] - D[i - 1]) * Math.max(0.25, 1 / (1 + (turn * 13) ** 2)));
      }
      const wt = F.map((d, i) => Math.max(0.05, ((i + 1 < F.length ? F[i + 1] : d) - (i ? F[i - 1] : d)) / 2));
      const sm = smoothProfile(raw, F, wt);
      // (but not far off the ground: round a hairpin the average would cut metres into the hill or float over it)
      const prof = P.map(([e, n], i) => raw[i] + 5 * Math.tanh((sm[i] - raw[i]) / 5) * _smooth(Math.min(1, Math.max(0, Math.min(e, n, TILE - e, TILE - n) / 80))));
      // (a roundabout's ring level; a road carrying straight on from it, in the same chain, eases off it over 30 m)
      if (ring.some((y) => y !== undefined)) {
        const at = P.map((_, i) => i).filter((i) => ring[i] !== undefined);
        for (let i = 0; i < P.length; i++) {
          if (ring[i] !== undefined) { prof[i] = ring[i]; continue; }
          const a = at.reduce((b, j) => (Math.abs(D[j] - D[i]) < Math.abs(D[b] - D[i]) ? j : b), at[0]), d = Math.abs(D[a] - D[i]);
          if (d < 30) prof[i] = ring[a] + (prof[i] - ring[a]) * _smooth(d / 30);
        }
      }
      // a flyover cut by the tile's edge: the road beneath may be in the neighbour only, so where a dry bridge meets
      // the edge both tiles hold it clear at the edge (the shared ground there plus a flyover's height) and ramp
      // down from it: the two halves meet in the air. Every other raised piece is back on the ground at the edge.
      const edge = P.map(([e, n]) => Math.min(e, n, TILE - e, TILE - n)), atEdge = [];
      // (over water or not: one tile saw the river at the edge and the other, its pixel there a bank, didn't, and the
      // bridge's halves stood 5 m apart. What both know is that it is a bridge, its class and the shared ground)
      for (const i of [0, P.length - 1]) if (edge[i] < 1.5 && brg[i]) { over[i] = true; atEdge.push(i); }
      // (the water under a road comes and goes where the road's own strip is painted over it: a river crossing
      // read as a string of little culverts. Gaps under 40 m between wet stretches are the same water, where the
      // whole is a river's width (80 m or more): drains and ditches near each other stay culverts)
      if (Math.min(...ch.map(([ei]) => E[ei].r.cls)) <= 5) {   // (main and district roads: the river bridges)
        const w2 = water.slice();
        for (let i = 0, last = -1; i < P.length; i++) if (water[i]) { if (last >= 0 && i > last + 1 && D[i] - D[last] < 40) for (let k = last + 1; k < i; k++) w2[k] = true; last = i; }
        for (let i = 0; i < P.length;) {
          if (!w2[i]) { i++; continue; }
          let j = i; while (j + 1 < P.length && w2[j + 1]) j++;
          // (and mostly water: a string of drains through a town with dry road between them is not a river)
          let wl = 0; for (let k = i + 1; k <= j; k++) if (water[k] || water[k - 1]) wl += D[k] - D[k - 1];
          if (D[j] - D[i] >= 80 && wl >= (D[j] - D[i]) * 0.4) for (let k = i; k <= j; k++) water[k] = true;
          i = j + 1;
        }
      }
      // (water along the road, not across it: a road on a canal's bank, the canal drawn over its centre, was raised
      // on a deck all along the bank with steep ramps at each end. A crossing has the water on both sides of the
      // road for a good part of the way over; a culvert's few metres change nothing either way)
      for (let i = 0; i < P.length;) {
        if (!water[i] || over[i]) { i++; continue; }
        let j = i; while (j + 1 < P.length && water[j + 1] && !over[j + 1]) j++;
        let both = 0; for (let k = i; k <= j; k++) both += across[k] ? 1 : 0;
        if (D[j] - D[i] + 4 >= 14 && both < (j - i + 1) * 0.3) for (let k = i; k <= j; k++) water[k] = false;
        i = j + 1;
      }
      const wet = water.map((w, i) => w || over[i]);
      const cls = Math.min(...ch.map(([ei]) => E[ei].r.cls)), raised = new Uint8Array(P.length);
      if (wet.some(Boolean)) {
        const want = new Array(P.length).fill(-Infinity);
        let bigSpan = false;
        for (let i = 0; i < P.length;) {
          if (!wet[i]) { i++; continue; }
          let j = i; while (j + 1 < P.length && wet[j + 1]) j++;
          const span = D[j] - D[i] + 4, bank = Math.max(i > 0 ? prof[i - 1] : -Infinity, j + 1 < P.length ? prof[j + 1] : -Infinity);
          // a drain or ditch (a culvert under the road) changes nothing; a canal bridge rises a little; rivers and
          // backwaters get a deck
          if (span < 14 && !over.slice(i, j + 1).some(Boolean)) {
            // (straight across from bank to bank: under it the ground is the sunk water bed)
            // (a drain running off the tile's edge: to the level both tiles agree on there. Held at the bank's level
            // to the edge, the road met its other half 0.8 m lower: the neighbour may not see the drain at all)
            const a0 = i > 0 ? prof[i - 1] : edge[0] < 1.5 ? prof[0] : null, b0 = j + 1 < P.length ? prof[j + 1] : edge[P.length - 1] < 1.5 ? prof[P.length - 1] : null;
            // (with the bank on one side only, where the road ends over a drain (the main road's, at a junction's
            // mouth): it carries on at its grade. Held level at the bank, a lane coming down a hill at 14 % met the
            // main road flat, a knee)
            const grade = (k0, k1) => (k0 >= 0 && k1 < P.length && D[k1] > D[k0] ? Math.max(-0.15, Math.min(0.15, (prof[k1] - prof[k0]) / (D[k1] - D[k0]))) : 0);
            for (let k = i; k <= j; k++) {
              const u = (D[k] - D[Math.max(0, i - 1)]) / ((D[Math.min(P.length - 1, j + 1)] - D[Math.max(0, i - 1)]) || 1);
              const y = a0 !== null && b0 !== null ? a0 + (b0 - a0) * u
                : a0 !== null ? a0 + grade(i - 2, i - 1) * (D[k] - D[i - 1]) : b0 !== null ? b0 - grade(j + 1, j + 2) * (D[j + 1] - D[k]) : prof[k];
              if (y > prof[k]) prof[k] = y;
            }
            i = j + 1; continue;
          }
          // (an overpass with no room for its ramps: the road it rides meets other roads too close to either end to
          // climb a lorry's height at a grade a car can drive, 15 %. A short service bridge was lifted 5 m on ramps of
          // 27 % between two junctions 18 m off: it crosses at the ground instead. A ramp cut by the tile's edge runs
          // on in the neighbour. (Over a road, not mostly water: a drain beside the street is no river)
          // (nor one the tile's edge cuts: the other half can't know there is no room on this side)
          if (over.slice(i, j + 1).some(Boolean) && !atEdge.some((a) => a >= i && a <= j) && water.slice(i, j + 1).filter(Boolean).length * 2 < j - i + 1) {
            const need = cls <= 3 ? 6.5 : 5.2, room = (k, end) => (edge[end] < 1.5 ? Infinity : Math.abs(D[k] - D[end]));
            if (Math.min(room(i, 0), room(j, P.length - 1)) * 0.15 < need) { for (let k = i; k <= j; k++) { wet[k] = false; over[k] = false; } i = j + 1; continue; }
          }
          // (a main road's bridge over a river clears the water by a boat's height)
          const lift = span < 32 ? 0.3 : cls <= 3 ? 2.5 : cls <= 5 ? 2 : 1.5, clear = span < 32 ? 0.6 : span >= 80 && cls <= 3 ? 6 : 2;
          if (span >= 32 || over[i]) bigSpan = true;
          // (a hill stream or pond lies below its banks: the coarse survey can put its level well above them)
          // (but a river 60 m and more across is drawn at its surveyed level: the bridge clears that)
          const wy = (k) => { const y = this._waterY(P[k][0], P[k][1]); return Number.isFinite(bank) && span < 60 && this._h0At(P[k][0], P[k][1]) >= INLAND ? Math.min(y, bank - 0.3) : y; };
          // (from bank to bank: a long bridge between banks at different heights slopes between them)
          const b0 = i > 0 ? prof[i - 1] : bank, b1 = j + 1 < P.length ? prof[j + 1] : bank;
          const bankAt = (k) => (span < 60 || !Number.isFinite(b0) || !Number.isFinite(b1) ? bank : b0 + (b1 - b0) * (D[k] - D[i]) / ((D[j] - D[i]) || 1));
          for (let k = i; k <= j; k++) want[k] = atEdge.includes(k) ? raw[k] + (brg[k] <= 3 ? 6.5 : brg[k] <= 5 ? 5.2 : 3.6) : water[k] ? Math.max(Number.isFinite(bank) ? bankAt(k) + lift : -Infinity, wy(k) + clear)
            : raw[k] + (cls <= 3 ? 6.5 : 5.2);   // a flyover: clear of the road (and traffic) beneath
          i = j + 1;
        }
        // ramps: 7 % up and down (4 % for a little canal bridge), running on along the chain into the approaches
        // two decks whose ramps would meet are one: level between them, no dip in a V. Further apart the road comes
        // back down to the ground between them (held up the whole way it was a bridge over dry land, from nowhere)
        const rk0 = bigSpan ? 0.07 : 0.04;
        for (let a = -1, i = 0; i < P.length; i++) {
          if (!Number.isFinite(want[i])) continue;
          const reach = a >= 0 ? (Math.max(0, want[a] - prof[a]) + Math.max(0, want[i] - prof[i])) / rk0 + 10 : 0;
          if (a >= 0 && i > a + 1 && D[i] - D[a] < Math.min(250, reach)) for (let k = a + 1; k < i; k++) want[k] = Math.max(want[k], want[a] + (want[i] - want[a]) * (D[k] - D[a]) / (D[i] - D[a]));
          a = i;
        }
        // (the height above the road's own profile eases off, not the absolute height: down a hillside steeper than
        // the ramp, a fixed-slope ramp would never meet the ground again)
        const ex = want.map((w, i) => w - prof[i]), rk = bigSpan ? 0.07 : 0.04;
        for (let i = 1; i < P.length; i++) ex[i] = Math.max(ex[i], ex[i - 1] - (D[i] - D[i - 1]) * rk);
        for (let i = P.length - 2; i >= 0; i--) ex[i] = Math.max(ex[i], ex[i + 1] - (D[i + 1] - D[i]) * rk);
        // (a road over water at the edge that isn't mapped as a bridge: down to the shared ground there. The other tile may
        // see no water, and the two met 0.72 m apart, and 2.3 m)
        const held = atEdge;
        for (let i = 0; i < P.length; i++) if (!held.some((a) => Math.abs(D[a] - D[i]) < 200)) ex[i] = Math.min(ex[i], edge[i] * rk);
        // a ramp is back on the ground where it crosses another road's carriageway (held up, it was a slab across the
        // street from nowhere); from there it may climb more steeply (12 %) to the span. The span itself as it is
        {
          const mine = new Set(ch.map(([ei]) => this.roads.indexOf(E[ei].r)));
          // (not at a junction it shares with the road there, by the water: the head of a canal bridge right at a
          // junction stays up, the side road climbing to meet it (a junction on a ramp, below). Brought down there, it
          // dipped 1.5 m in a V. A flyover's ramp still comes down to the junction at its foot)
          // (and the first few metres on from it, still on that road's carriageway: brought down there, the road fell off
          // the junction 1.7 m in 3)
          const byWater = [];
          for (let i = 0; i < P.length; i++) { const J = vtx.get(key(P[i])); if (J && J.size > 1 && wet.some((w, k) => w && Math.abs(D[k] - D[i]) < 12)) byWater.push([D[i], J]); }
          const atJ = (i) => { let S = mine; for (const [d, J] of byWater) if (Math.abs(d - D[i]) < 14) S = new Set([...S, ...J]); return S; };
          // (nor where a lesser road ends on it: that one climbs to meet the ramp. Brought down to it, a main road's
          // approach dipped 0.3 m in a V where a lane ended on it, the lane meeting it at the bottom, 0.4 m below its
          // edge. A road crossing it still brings it down)
          const rc = Math.min(...ch.map(([ei]) => E[ei].r.cls)), rr = Math.max(...ch.map(([ei]) => E[ei].hw)) + 2;
          const tees = (i, S) => {
            const [e, n] = P[i], ge = Math.floor(e / 16), gn = Math.floor(n / 16);
            let out = S;
            for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
              const L = endsAt.get((ge + a) * 100000 + gn + b); if (!L) continue;
              for (let q = 0; q < L.length; q += 4) if (L[q + 3] > rc && hyp(L[q] - e, L[q + 1] - n) < rr) { if (out === S) out = new Set(S); out.add(L[q + 2]); }
            }
            return out;
          };
          // (nor where the span is too near to get down in time, at 15 %: a flyover that comes off its bridge right over a
          // lane was brought down to it there, a cliff 6 m high. It passes over that lane as well)
          const span = []; for (let i = 0; i < P.length; i++) if (wet[i] && ex[i] > 0.05) span.push(i);
          const lands = (i) => !span.some((k) => ex[k] - Math.abs(D[k] - D[i]) * 0.15 > 0.3);
          let any = false;
          for (let i = 0; i < P.length; i++) if (!wet[i] && ex[i] > 0.05 && lands(i) && this.onRoad(P[i][0], P[i][1], 0.5, tees(i, atJ(i)), 8)) { ex[i] = 0; any = true; }
          if (any) {
            for (let i = 1; i < P.length; i++) if (!wet[i]) ex[i] = Math.min(ex[i], ex[i - 1] + (D[i] - D[i - 1]) * 0.12);
            for (let i = P.length - 2; i >= 0; i--) if (!wet[i]) ex[i] = Math.min(ex[i], ex[i + 1] + (D[i + 1] - D[i]) * 0.12);
          }
        }
        // (a bridge at the tile's edge: exactly the level both halves know, whatever is higher further on coming down to it)
        for (const a of atEdge) { ex[a] = want[a] - prof[a]; for (let i = 0; i < P.length; i++) ex[i] = Math.min(ex[i], ex[a] + Math.abs(D[i] - D[a]) * 0.1); }
        // (and an end at the edge that is no bridge: down on the ground there, however near the bridge is, and whatever
        // the chain's other end does)
        for (const a of [0, P.length - 1]) if (edge[a] < 0.5 && !atEdge.includes(a)) for (let i = 0; i < P.length; i++) ex[i] = Math.min(ex[i], Math.abs(D[i] - D[a]) * 0.12);
        for (let i = 0; i < P.length; i++) if (ex[i] > 0) { if (ex[i] > 0.3) raised[i] = 1; prof[i] += ex[i]; }
      }
      // back to the pieces
      const per = new Map();
      for (const [ei, i, ci] of own) { if (!per.has(ei)) per.set(ei, new Array(E[ei].P.length)); per.get(ei)[i] = ci; }
      for (const [ei, map] of per) {
        const x = E[ei], yy = map.map((ci) => prof[ci]), ww = map.map((ci) => wet[ci]);
        // a deck where the road is lifted clear (water spans, flyovers and their ramps)
        if (map.some((ci) => raised[ci])) x.r.deck = { P: x.P, y: yy, wet: ww, hw: x.hw }; else x.r.deck = null;
        const joins = [];
        x.at.forEach((pi, i) => {
          if (pi < 0) return;
          // a junction takes the height of its most important road (side roads meet the main road where it is; the
          // main road doesn't dip or rise to meet them); roads of the same class share the average
          const k = key(x.r.pts[pi]); joins.push([i, k]);
          if (!nodeW.has(k)) nodeW.set(k, []); nodeW.get(k).push(x.r.flags & 8 ? -1 : x.r.cls, x.hw, x);
          // (a roundabout's ring first; a link road after the roads of its class it links: a highway's two
          // carriageways each met the link across the median at the link's own level there, 0.95 m apart)
          const o = node.get(k); const c = x.r.flags & 8 ? -1 : x.r.cls + (x.r.flags & 16 ? 0.5 : 0);
          if (!o || c < o[2]) node.set(k, [yy[i], 1, c, (o?.[3] || 0) + 1, raised[map[i]], o?.[5], o?.[6]]); else if (c === o[2]) { o[0] += yy[i]; o[1]++; o[3]++; o[4] |= raised[map[i]]; } else o[3]++;
          const q = node.get(k); if (raised[map[i]] && !(q[5] >= yy[i])) { q[5] = yy[i]; q[6] = c; }
        });
        for (const [i, k] of x.xj || []) {
          if (raised[map[i]]) continue;   // (a bridge ramp passing over: no junction there)
          joins.push([i, k]);
          if (!nodeW.has(k)) nodeW.set(k, []); nodeW.get(k).push(x.r.flags & 8 ? -1 : x.r.cls, x.hw, x);
          const o = node.get(k), c = x.r.flags & 8 ? -1 : x.r.cls + (x.r.flags & 16 ? 0.5 : 0);
          if (!o || c < o[2]) node.set(k, [yy[i], 1, c, (o?.[3] || 0) + 1, raised[map[i]]]); else if (c === o[2]) { o[0] += yy[i]; o[1]++; o[3]++; o[4] |= raised[map[i]]; } else o[3]++;
        }
        // (the level both tiles know at the edge: kept for the end, see _settle. Up to half a metre short of it: one of two
        // carriageways ended 0.4 m short in one tile, was not seen there as a pair with the other, and lay 0.4 m off its other half.
        // Main roads only: a lane that ends there may have none to meet it in the next tile)
        const rim = []; for (const i of [0, x.P.length - 1]) if (Math.min(x.P[i][0], x.P[i][1], TILE - x.P[i][0], TILE - x.P[i][1]) < (x.r.cls <= 4 ? 0.5 : 0.01)) rim.push([i, yy[i]]);
        roads.push((x.R = { rim, hw: x.hw, P: x.P, prof: yy, joins, wet: ww, cls: x.r.cls, up: map.map((ci) => raised[ci]), tj: x.tj, tjOn: x.tjOn, src: x }));
        x.r.surf = { P: x.P, y: yy, hw: x.hw, at: x.at };   // the road's own surface (drawn and driven on): see _surfAt
      }
    }
    // roads running side by side (a highway and its service road, two carriageways, a lane along a main road) are
    // levelled together: the ground between them can't hold two levels a few metres apart, it would leave a wall.
    // Not decks or their ramps (a flyover beside its service road is meant to stand above it), not crossing roads,
    // and eased off at the tile's edge (the neighbour sees the raw level there)
    yield 'grade:side';
    {
      const G = new Map(), gk = (e, n) => Math.floor(e / 16) * 100000 + Math.floor(n / 16);
      roads.forEach((R, ri) => R.P.forEach(([e, n], i) => { if (R.up[i] || R.wet[i]) return; const k = gk(e, n); if (!G.has(k)) G.set(k, []); G.get(k).push(ri, i); }));
      // (each road's direction at each of its points, once)
      const dirs = new Map(roads.map((R) => {
        const n = R.P.length, V = new Float64Array(n * 2);
        for (let i = 0; i < n; i++) { const a = R.P[Math.max(0, i - 1)], b = R.P[Math.min(n - 1, i + 1)], de = b[0] - a[0], dn = b[1] - a[1], l = hyp(de, dn) || 1; V[i * 2] = de / l; V[i * 2 + 1] = dn / l; }
        return [R, V];
      }));
      const bR = [], bW = new Float64Array(64), bY = new Float64Array(64);
      for (let pass = 0; pass < 2; pass++) {
        const shift = (R) => {
          const dl = new Float32Array(R.P.length), DR = dirs.get(R);
          for (let i = 0; i < R.P.length; i++) {
            if (R.up[i] || R.wet[i]) continue;
            const e = R.P[i][0], n = R.P[i][1], ux = DR[i * 2], uy = DR[i * 2 + 1];
            // (each neighbouring road counts once, by its closest point; roads more than ~3 m apart in height are
            // terraced one above the other, not side by side)
            let nb = 0;
            const ge = Math.floor(e / 16), gn = Math.floor(n / 16);
            for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
              const L = G.get((ge + a) * 100000 + gn + b); if (!L) continue;
              for (let q = 0; q < L.length; q += 2) {
                const o = roads[L[q]]; if (o === R) continue;
                // (a highway's two carriageways: one road, level with each other. Tied as loosely as the rest, two
                // 11 m apart stayed 0.95 m apart, and the link across the median between them a 16 % ramp)
                const dual = R.cls <= 3 && o.cls === R.cls && (R.src.r.flags & o.src.r.flags & 1);
                const j = L[q + 1], d = hyp(o.P[j][0] - e, o.P[j][1] - n), gap = R.hw + o.hw + (dual ? 14 : 6);
                if (d > gap || Math.abs(o.prof[j] - R.prof[i]) > 3) continue;
                const DO = dirs.get(o); if (Math.abs(ux * DO[j * 2] + uy * DO[j * 2 + 1]) < 0.8) continue;
                // (and two whose strips overlap - a lane along a main road, 5 m between their middles - are one stretch
                // of tarmac: as level as a highway's two halves. Tied loosely they stayed 0.27 m apart, and the lesser
                // road's lane, running on the main road's edge, dropped that much in one where they parted)
                const one = dual || d < R.hw + o.hw + 0.5;
                const w = one ? 1 - (d / gap) ** 2 : (1 - d / gap) * 0.5; let c = 0; while (c < nb && bR[c] !== L[q]) c++;
                if (c === nb) { if (nb === 64) continue; bR[nb++] = L[q]; bW[c] = -Infinity; }
                if (w > bW[c]) { bW[c] = w; bY[c] = o.prof[j]; }
              }
            }
            let sw = 1, sy = R.prof[i];
            for (let c = 0; c < nb; c++) { sw += bW[c]; sy += bY[c] * bW[c]; }
            dl[i] = (sy / sw - R.prof[i]) * _smooth(Math.min(1, Math.max(0, Math.min(e, n, TILE - e, TILE - n) / 80)));
          }
          // (smoothed along the road: no kink where the neighbour starts or ends)
          const Dd = [0]; for (let i = 1; i < R.P.length; i++) Dd.push(Dd[i - 1] + hyp(R.P[i][0] - R.P[i - 1][0], R.P[i][1] - R.P[i - 1][1]));
          // (and still nothing at the tile's edge: the average reached it from the road's last 16 m)
          const eg = (i) => { const [e, n] = R.P[i]; return _smooth(Math.min(1, Math.min(e, n, TILE - e, TILE - n) / 16)); };
          return dl.map((_, i) => { let s2 = 0, c = 0; for (let k = i; k >= 0 && Dd[i] - Dd[k] <= 16; k--) { s2 += dl[k]; c++; } for (let k = i + 1; k < dl.length && Dd[k] - Dd[i] <= 16; k++) { s2 += dl[k]; c++; } return s2 / c * eg(i); });
        };
        const deltas = [];
        for (const R of roads) { if (this._due()) { yield 'grade:side+'; this._ys = performance.now(); } deltas.push(shift(R)); }
        roads.forEach((R, ri) => { for (let i = 0; i < R.P.length; i++) R.prof[i] += deltas[ri][i]; });
        // (and the junctions' levels with them: taken before, they pulled each road back where it was - a highway's
        // two carriageways, levelled together, went back to 1 m apart at the junctions along them)
        roads.forEach((R, ri) => {
          const c = R.src.r.flags & 8 ? -1 : R.cls + (R.src.r.flags & 16 ? 0.5 : 0);
          for (const [i, k] of R.joins) { const o = node.get(k); if (o && o[2] === c) o[0] += deltas[ri][i]; }
        });
      }
    }
    // (the most important roads first: a side road ending on one without a shared point meets it at its final level)
    yield 'grade:junctions';
    // (along each chain, not piece by piece: the road eases to a junction across the joint into its next piece as
    // well. Each piece on its own, the joint held the correction to nothing there: a junction 3.6 m from a joint was
    // a 1 m step up a 29 % slope)
    const runs = chains.map((ch) => {
      const parts = [], C = [], joints = new Set();   // C: the piece and its sample at each point along the chain
      for (const [ei, fwd] of ch) {
        const R = E[ei].R, n = R.P.length, at = new Array(n);
        for (let q = 0; q < n; q++) {
          const i = fwd ? q : n - 1 - q;
          if (q === 0 && C.length) { at[i] = C.length - 1; joints.add(key(R.P[i])); continue; }   // (the shared joint)
          at[i] = C.length; C.push([R, i]);
        }
        parts.push([R, at]);
      }
      return { parts, C, joints, cls: Math.min(...parts.map(([R]) => R.cls)) };
    });
    // two junctions close together on a road (OSM maps a staggered crossing so): each took the level of the roads
    // meeting there, and on a hillside those were a metre and more apart a few metres from each other (a 27 % pitch
    // between junctions 4.6 m apart). Brought within the grade the hillside has there (8 % at least); the less
    // important junction gives way, two alike meet halfway
    {
      const lvl = (o) => o[0] / o[1], fixed = (o) => o[4] || o[5] !== undefined, pairs = [];
      for (const { parts, C, joints } of runs) {
        const D = [0]; for (let i = 1; i < C.length; i++) { const a = C[i - 1][0].P[C[i - 1][1]], b = C[i][0].P[C[i][1]]; D.push(D[i - 1] + hyp(b[0] - a[0], b[1] - a[1])); }
        const js = [];
        for (const [R, at] of parts) for (const [j, k] of R.joins) { const o = node.get(k); if (o && o[3] >= 2 && !(o[3] === 2 && joints.has(k))) js.push([D[at[j]], k]); }
        js.sort((a, b) => a[0] - b[0]);
        for (let q = 1; q < js.length; q++) { const d = js[q][0] - js[q - 1][0]; if (d > 0.5 && d < 25 && js[q][1] !== js[q - 1][1]) pairs.push([js[q - 1][1], js[q][1], d]); }
      }
      // (a crossing without a shared point is keyed 'x' + where they cross)
      const g0 = (k) => { const [e, n] = k.replace(/^x/, '').split(',').map(Number); return h0r ? gridAt(h0r, N, S, e, n) : this._h0At(e, n); };
      for (let pass = 0; pass < 8 && pairs.length; pass++) for (const [ka, kb, d] of pairs) {
        const a = node.get(ka), b = node.get(kb), dy = lvl(b) - lvl(a), ex = Math.abs(dy) - Math.max(0.08 * d, Math.abs(g0(kb) - g0(ka)) + 0.04 * d);
        if (!(ex > 0) || (fixed(a) && fixed(b))) continue;
        const wa = fixed(a) || a[2] < b[2] ? 0 : fixed(b) || b[2] < a[2] ? 1 : 0.5, m = Math.sign(dy) * ex;
        a[0] += m * wa * a[1]; b[0] -= m * (1 - wa) * b[1];
      }
    }
    for (const { parts, C, joints } of runs.sort((a, b) => a.cls - b.cls)) {
      if (this._due()) { yield 'grade:junctions+'; this._ys = performance.now(); }
      const P = C.map(([R, i]) => R.P[i]), prof = C.map(([R, i]) => R.prof[i]), up = C.map(([R, i]) => R.up[i]), runX = new Set(parts.map(([R]) => R.src));
      // distance along the road
      const D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      const J = [], had = new Set(), fade = (dy) => Math.min(150, Math.max(45, Math.abs(dy) / 0.08, Math.sqrt(1300 * Math.abs(dy))));
      // (a side road is at the junction's level right across the more important road's carriageway, not only at its
      // centre line: coming down a hillside it met the main road's edge half a metre up, a step off the kerb there.
      // Held level over the other road's half-width either side of the junction, eased into beyond that)
      // (at the other road's own level where the edge is reached, not the junction point's: a side road meeting a
      // highway at a slant, the highway falling 6 % past the junction, met its edge 0.26 m above it)
      const atD = (d, A = prof) => { let k = 1; while (k < D.length - 1 && D[k] < d) k++; const t = Math.max(0, Math.min(1, (d - D[k - 1]) / ((D[k] - D[k - 1]) || 1))); return Array.isArray(A[0]) ? [A[k - 1][0] + (A[k][0] - A[k - 1][0]) * t, A[k - 1][1] + (A[k][1] - A[k - 1][1]) * t] : A[k - 1] + (A[k] - A[k - 1]) * t; };
      const levelOn = (Y, [e, n], reach = Y.hw + 1.5) => {
        let bd = Infinity, y = null;
        for (let k = 1; k < Y.P.length; k++) {
          const a = Y.P[k - 1], b = Y.P[k], de = b[0] - a[0], dn = b[1] - a[1], u = Math.max(0, Math.min(1, ((e - a[0]) * de + (n - a[1]) * dn) / (de * de + dn * dn || 1)));
          const dd = hyp(a[0] + de * u - e, a[1] + dn * u - n); if (dd < bd) { bd = dd; y = Y.prof[k - 1] + (Y.prof[k] - Y.prof[k - 1]) * u; }
        }
        return bd < reach ? y : null;
      };
      // (a road passing through a junction of its own kind: only so far towards the next junction along that the
      // climb between them is no more than 2 % steeper for it. Two T junctions 7 m apart and 0.64 m different, a
      // plateau at each, left a 15 % ramp between them, 0.3 m below the road forking off it there. The junctions are
      // J's first nj entries. Not a side road meeting a main road: its edge is what matters there)
      const flats = [];
      let nj = 0;
      // (along a fork - another road leaving the junction close beside this one - as far as the two overlap, at the
      // other branch's level there: each on its own grade, two branches 30 degrees apart were 0.17 m different where
      // their carriageways still overlapped 8 m out. Following its slope: held flat, a lane forking off a highway that
      // falls 10 % there stood 1 m above it, still on its carriageway)
      const flat = (d0, yJ, w, Y, lim, fk) => {
        for (const sg of [-1, 1]) {
          const f = fk?.[sg > 0 ? 1 : 0], fork = !!f && f.L > w;
          // (a short link between two carriageways isn't all plateau and cliff)
          let dd = Math.min(fork ? f.L : w, D[D.length - 1] / 4);
          // (any other junction: room left to climb to the next at 15 %. A lane with two bigger roads ending on it 6 m
          // apart, one a metre higher, was level across the mouth of each, and a step of 0.8 m between. A quarter of the
          // way level at the least: a link of 16 m climbing 3.7 m had none, and stood 1 m over the main road's edge)
          for (let q = 0; q < nj; q++) {
            const g = (J[q][0] - d0) * sg; if (g < 0.5) continue;
            const dy = Math.abs(atD(J[q][0]) + J[q][1] - yJ), k = dy / g + 0.02; dd = Math.min(dd, lim ? (g - dy / k) / 2 : Math.max(g / 4, (g - dy / Math.max(0.15, k)) / 2));
          }
          const d = d0 + sg * dd; if (dd < 0.5 || d <= 0.5 || d >= D[D.length - 1] - 0.5) continue;
          // (the other road's slope there, from the junction's level: its own correction to that level is the same
          // a few metres either side, whether it is graded yet or not)
          const YY = fork ? f.Y : Y, rr = fork ? f.reach : undefined;
          const y1 = YY ? levelOn(YY, atD(d, P), rr) : null, y0 = YY ? levelOn(YY, atD(d0, P), rr) : null;
          const yE = y1 != null && y0 != null ? yJ + y1 - y0 : null, dy = (yE ?? yJ) - atD(d); J.push([d, dy, fade(dy)]);
        }
      };
      for (const [R, at] of parts) {
        for (const t of R.tj || []) {
          const { i, y, j, u } = t, Y = y.R, ci = at[i];
          if (!Y || y.r.cls > R.cls + 1) continue;   // (a main road ending on a lane: no)
          // (a causeway or a bridge that ends on a higher bridge over the same water climbs to it: left at its own height,
          // a lane ended against the side of the Pullooppi bridge, 4 m under its deck)
          const bridge = up[ci] && R.wet[i] && Y.wet[j]; if (up[ci] && !bridge) continue;
          if (t.over && !(Y.up[j - 1] || Y.up[j])) continue;   // (a crossing, dealt with as one)
          const dy = Y.prof[j - 1] + (Y.prof[j] - Y.prof[j - 1]) * u - prof[ci];
          // (passing under or beside a ramp: its own level. Not under one less than 3.5 m up: no room to pass under
          // that, the road climbs to meet it - kept 1.7 m below, a lane ending on a bridge's approach met its side)
          if ((Y.up[j - 1] || Y.up[j]) && Math.abs(dy) > 3.5 && !bridge) continue;
          if (!had.has(ci)) { had.add(ci); J.push([D[ci], dy, fade(dy)]); t.lvl = prof[ci] + dy; if (y.r.cls <= R.cls) flats.push([D[ci], t.lvl, Y.hw + 0.5, Y]); }
        }
        // and a road ending on this one that way, graded already (a more important one, or one of its own kind): this
        // one stays at the level it met it at there, and level across its width, as at a shared point. Graded after
        // it, this one's own junctions moved it: a main road ending on a lane met it 0.3 m above it
        for (const t of R.tjOn || []) {
          const c0 = at[t.j - 1], c1 = at[t.j], X = t.x;
          if (t.lvl == null || c0 == null || c1 == null || up[c0] || up[c1]) continue;
          const d = D[c0] + (D[c1] - D[c0]) * t.u;
          if (J.some((q) => Math.abs(q[0] - d) < 1)) continue;
          const dy = t.lvl - atD(d); J.push([d, dy, fade(dy)]);
          if (X.r.cls < R.cls || (X.r.cls === R.cls && !(X.r.flags & 16))) flats.push([d, t.lvl, X.hw + 0.5, X.R, X.r.cls === R.cls]);
        }
        for (const [j, k] of R.joins) {
          const o = node.get(k), ci = at[j];
          if (!o || o[3] < 2 || had.has(ci)) continue;
          if (o[3] === 2 && joints.has(k)) continue;   // (the joint between two of its own pieces and nothing else)
          // a junction on a bridge's or flyover's ramp is at the ramp's height (a side road of about the same
          // importance climbs to meet it, the ramp doesn't dip to the road below)
          const onRamp = o[5] !== undefined && o[6] <= o[2] + 2;
          const dy = (onRamp ? o[5] : o[0] / o[1]) - prof[ci];
          // (a lane joined in the map to a flyover's or bridge's ramp passes under or beside it: it keeps its own level)
          if ((o[4] || onRamp) && Math.abs(dy) > 3.5 && R.cls > Math.min(o[2], onRamp ? o[6] : 99) + 2) continue;
          // (long enough for no more than 8 % extra grade, and for the dip or rise to be a gentle curve: under
          // 0.3 m of bend over 16 m at its middle)
          had.add(ci); J.push([D[ci], dy, fade(dy)]);
          // (a road ending here, one passing through a more important road's junction, or through a junction of its
          // own kind - OSM splits every piece at a crossroads and the straight ones are graded as one: a fork's two lanes
          // overlapped there at different grades. Not a main road passing a link road: that isn't flattened to it.
          // A road meeting a bridge's ramp too, along the ramp's slope - only its centre line met, a side road joining
          // a ramp 0.3 m up was 0.24 m below it at its edge. Not the raised road itself)
          if (!up[ci] && o[2] <= R.cls) {
            const end = ci === 0 || ci === C.length - 1, W = nodeW.get(k) || []; let w = 0, Y = null;
            for (let q = 0; q < W.length; q += 3) {
              const X = W[q + 2]; if (W[q] > R.cls || X === R.src || W[q + 1] <= w) continue;
              if (!end && W[q] === R.cls && (X.r.flags & 16)) continue;
              w = W[q + 1]; Y = X.R;
            }
            // (not a dual carriageway's two halves parting: the two are levelled side by side already, and a 16 m
            // plateau on one of them stood 0.35 m over the other)
            let fk = null;
            if (!(R.src.r.flags & 1)) for (let q = 0; q < W.length; q += 3) {
              const X = W[q + 2]; if (W[q] > R.cls || runX.has(X) || (X.r.flags & 17)) continue;
              const p = X.R?.joins.find((jk) => jk[1] === k)?.[0]; if (p == null) continue;
              for (const sg of [-1, 1]) {
                const a = P[ci + sg]; if (!a) continue;
                const ux = a[0] - P[ci][0], uz = a[1] - P[ci][1], ul = hyp(ux, uz) || 1;
                for (const xs of [-1, 1]) {
                  const b = X.P[p + xs]; if (!b) continue;
                  const vx = b[0] - X.P[p][0], vz = b[1] - X.P[p][1], c = (ux * vx + uz * vz) / ul / (hyp(vx, vz) || 1);
                  if (c < 0.5) continue;   // (more than 60 degrees apart)
                  const L = Math.min(16, (R.hw + X.hw) / Math.sqrt(Math.max(1e-4, 1 - c * c))), side = sg > 0 ? 1 : 0;
                  fk ||= [null, null];
                  if (!fk[side] || L > fk[side].L) fk[side] = { L, Y: X.R, reach: R.hw + X.hw + 2 };
                }
              }
            }
            if (w) flats.push([D[ci], prof[ci] + dy, w + 0.5, Y, !end && o[2] === R.cls, fk]);
          }
        }
      }
      nj = J.length;
      for (const [d0, yJ, w, Y, lim, fk] of flats) flat(d0, yJ, w, Y, lim, fk);
      // (where the road runs out over the tile's edge it stays at the level both tiles agree on: a junction near the
      // edge, which the neighbour doesn't know of, pulled its end up or down, the road meeting its other half there
      // a step of up to a metre higher or lower)
      // (a junction right on the edge too: it is at that level, not the average of the roads this tile has there)
      if (J.length) for (const i of [0, P.length - 1]) {
        const [e, n] = P[i];
        if (Math.min(e, n, TILE - e, TILE - n) >= 0.01 || up[i]) continue;
        const on = J.filter(([d]) => Math.abs(d - D[i]) < 1);
        if (on.length) for (const q of on) q[1] = 0; else J.push([D[i], 0, 80]);
      }
      // each junction's correction fades out over 45 m (longer for a big one: no more than 8 % extra grade); where two
      // overlap they blend (each weighted by how far the other has faded), exact at each junction and with no jump
      // between them
      if (!J.length) continue;
      for (let i = 0; i < P.length; i++) {
        const act = [], s = [];
        for (let q = 0; q < J.length; q++) { const v = _smooth(Math.max(0, 1 - Math.abs(D[i] - J[q][0]) / J[q][2])); if (v > 0) { act.push(q); s.push(v); } }
        if (!act.length) continue;
        let a = 0, tot = 0, full = 0, fq = 0;
        for (let q = 0; q < act.length; q++) {
          let w = s[q]; for (let r = 0; r < act.length; r++) if (r !== q) w *= 1 - s[r];
          a += J[act[q]][1] * w; tot += w; if (s[q] > full) { full = s[q]; fq = act[q]; }
        }
        // (two junctions closer than the fade share it: normalised so the road still meets both)
        prof[i] += (tot > 1e-6 ? a / tot : J[fq][1]) * full;
      }
      for (const [R, at] of parts) for (let i = 0; i < at.length; i++) R.prof[i] = prof[at[i]];
    }
    // (a road moved out from under a ramp: once more, where it lies now. Nothing is written to the ground before here)
    if (!again && this._partRamps(roads)) { yield 'grade:again'; return yield* this._gradeRoads(true); }
    yield* this._settle(runs, RI);
    yield 'grade:stamp';
    // (capD, capY: how near the road the ground's point k is, and how high it may stand there; capK: the points a road reached)
    const G = { N, S, pre, Ws, Ys, Am, capD: new Float64Array(N * N).fill(Infinity), capY: new Float64Array(N * N), capK: new Int32Array(N * N) };
    for (const { hw, P, prof, wet } of roads) {
      if (this._due()) { yield 'grade:stamp+'; this._ys = performance.now(); }
      const inner = hw + S * 0.75;          // every terrain triangle the road crosses is levelled to it
      let nCap = 0;
      for (let i = 1; i < P.length; i++) {
        if ((i & 15) === 15 && this._due()) { yield 'grade:stamp+'; this._ys = performance.now(); }   // (a long road's whole length: up to 40 ms)
        if (wet[i - 1] || wet[i]) continue;  // a bridge span: the water stays under it
        nCap = stampRoad(G, P[i - 1], P[i], prof[i - 1], prof[i], hw, inner, nCap);
      }
      for (let q = 0; q < nCap; q++) { const k = G.capK[q]; if (G.capY[k] < Cap[k]) Cap[k] = G.capY[k]; G.capD[k] = Infinity; }
    }
    yield 'grade:ground';
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
      const k = j * N + i;
      if (!Ws[k]) continue;
      const edge = Math.min(1, Math.min(i, j, N - 1 - i, N - 1 - j) / 1.5);
      H[k] = pre[k] + (Ys[k] / Ws[k] - pre[k]) * Am[k] * edge;
      // (the row next to the tile's edge too: left uncapped, the ground poked up through a road in a cutting there)
      if (H[k] > Cap[k]) H[k] = Cap[k];
    }
    // the edge row is the neighbour's as well: capped only from what both tiles agree on, each road's level where it
    // crosses the edge, so both cap their shared vertices alike. (From the survey resampled there, a road's level only
    // at a distance from the edge: 0.46 m over the road's own at a crossing in Thalassery, the ground over the road
    // for its last metres)
    // (over water there or not as whichever of the two tiles was built first had it: a stream at the edge in one tile's
    // map and not the other's, one capped and the other not - the ground 0.67 m apart by a lane in Kannur)
    for (const { hw, P, wet, prof } of roads) for (const i of [0, P.length - 1]) {
      const [e, n] = P[i];
      if (Math.min(e, n, TILE - e, TILE - n) > 0.01) continue;
      let w = wet[i];
      const sh = this._edgeShared, k = sh && `w${Math.round(-(this.E0 + e) * 10)},${Math.round((this.N0 + n) * 10)}`;
      if (sh) { const v = sh.get(k); if (v === undefined) sh.set(k, w); else w = v; }
      if (w) continue;
      const y = prof[i], inner = hw + S * 0.75, row = n < 0.01 ? 0 : n > TILE - 0.01 ? N - 1 : -1, col = e < 0.01 ? 0 : e > TILE - 0.01 ? N - 1 : -1;
      // (not the corners: a corner is two other tiles' too, across the other edge, and they know nothing of this road -
      // capped by one tile alone, the ground at a corner stood 0.2-0.5 m apart from the next tile's)
      const along = []; for (let q = 1; q < N - 1; q++) { if (row >= 0) along.push([q, row]); if (col >= 0) along.push([col, q]); }
      for (const [ii, jj] of along) {
        const d = hyp(ii * S - e, jj * S - n), k = jj * N + ii, c = y - 0.05 + Math.max(0, d - hw) * 0.03;
        if (d <= inner && H[k] > c) H[k] = c;
      }
    }
    // the ground between a cell's corners stays under the road too: a road through a cell's near side has the far
    // corner up to S*1.4 away, past the band capped above, and on a hillside that corner held the cell's surface up
    // over the road itself (0.45 m above a main road in Iritty, every cell along it: a jolt at each one at speed). Over
    // the carriageway (every 2 m, five points across) the surface of the ground's triangle is kept under the road,
    // the corners holding it up lowered by just enough, the highest the most (not the near ones, beside the road)
    yield 'grade:cells';
    // (a bridge's span as well: nothing levelled the ground there, and between high banks it stood 0.9 m over the deck)
    const under = ({ hw, P, prof }) => {
      for (let i = 1; i < P.length; i++) {
        const [ae, an] = P[i - 1], [be, bn] = P[i], ya = prof[i - 1], yb = prof[i];
        const L = hyp(be - ae, bn - an) || 1, ne = -(bn - an) / L, nn = (be - ae) / L, steps = Math.max(1, Math.ceil(L / 2));
        for (let s2 = 0; s2 <= steps; s2++) {
          const u = s2 / steps, ce = ae + (be - ae) * u, cn = an + (bn - an) * u, y = ya + (yb - ya) * u - 0.05;
          for (let q5 = -2; q5 <= 2; q5++) {
            const o = q5 * hw / 2, gx = (ce + ne * o) / S, gz = (cn + nn * o) / S;
            // (the edge rows' cells too: the neighbour's ground there comes down with it - see KeralaWorld._stitch. Left at the
            // survey's height, the ground stood up to 1.5 m over roads running along within 15 m of a tile's edge)
            if (gx < 0 || gz < 0 || gx >= N - 1 || gz >= N - 1) continue;
            const i0 = Math.floor(gx), j0 = Math.floor(gz), fx = gx - i0, fz = gz - j0, A = j0 * N + i0, B = A + 1, Cc = A + N, D = Cc + 1;
            // (the triangle the point is in, as gridAt and the mesh split the cell)
            const k0 = fx + fz <= 1 ? A : D, w0 = fx + fz <= 1 ? 1 - fx - fz : fx + fz - 1, w1 = fx + fz <= 1 ? fx : 1 - fz, w2 = fx + fz <= 1 ? fz : 1 - fx;
            const v = H[k0] * w0 + H[B] * w1 + H[Cc] * w2;
            if (v <= y) continue;
            const x0 = Math.max(0, H[k0] - y) * w0, x1 = Math.max(0, H[B] - y) * w1, x2 = Math.max(0, H[Cc] - y) * w2, q = x0 * w0 + x1 * w1 + x2 * w2;
            if (q <= 1e-9) continue;
            const ex = (v - y) / q;
            H[k0] -= ex * x0; H[B] -= ex * x1; H[Cc] -= ex * x2;
          }
        }
      }
    };
    for (const R of roads) { if (this._due()) { yield 'grade:cells+'; this._ys = performance.now(); } under(R); }
  }

  // A road running along beside a flyover's ramp, closer than the two are wide: as the ramp climbs, the road below was
  // left with its edge, or half its width, under a deck a car can't pass beneath, and cars went through it. It is moved
  // over, clear of the ramp - 6 m at the most (a slip road of less than 120 m, 9.6) - easing out and back; every road that
  // meets it there comes along. Nothing moves where the two part or at the tile's edge. True if anything moved
  _partRamps(roads) {
    const G = 16, near = new Map(), gk = (e, n) => Math.floor(e / G) * 100000 + Math.floor(n / G);
    for (const R of roads) for (let i = 0; i < R.P.length; i++) if (R.up[i]) { const k = gk(...R.P[i]); let L = near.get(k); if (!L) near.set(k, L = []); L.push(R, i); }
    if (!near.size) return false;
    const pk = ([e, n]) => Math.round(e * 4) * 100000 + Math.round(n * 4), moved = new Map(); let any = false;
    for (const R of roads) {
      const P = R.P, m = P.length, r = R.src.r; if (r.flags & 10) continue;   // (not a bridge itself, not a roundabout)
      let off = null, len = 0; const by = new Set();
      for (let i = 1; i < m && len < 120; i++) len += hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      const most = len < 120 ? 9.6 : 6;
      for (let i = 0; i < m; i++) {
        if (R.up[i]) continue;
        const a = P[Math.max(0, i - 1)], b = P[Math.min(m - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1, de = (b[0] - a[0]) / l, dn = (b[1] - a[1]) / l, [e, n] = P[i];
        for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) {
          const L = near.get((Math.floor(e / G) + x) * 100000 + Math.floor(n / G) + y); if (!L) continue;
          for (let j = 0; j < L.length; j += 2) {
            const O = L[j], q = L[j + 1]; if (O === R || q + 1 >= O.P.length) continue;
            const [ae, an] = O.P[q], [be, bn] = O.P[q + 1], ve = be - ae, vn = bn - an, l2 = ve * ve + vn * vn || 1, t = ((e - ae) * ve + (n - an) * vn) / l2;
            if (t < 0 || t > 1 || Math.abs(ve * de + vn * dn) < 0.85 * Math.sqrt(l2)) continue;   // (alongside it, not crossing)
            const up = O.prof[q] + (O.prof[q + 1] - O.prof[q]) * t - R.prof[i]; if (up < 0.45 || up > 4) continue;
            const c = (ae + ve * t - e) * -dn + (an + vn * t - n) * de, need = O.hw + R.hw + 0.4 - Math.abs(c);
            if (need <= 0.1 || need > most || Math.abs(c) < 1) continue;
            off ||= new Float64Array(m); by.add(O);
            if (need > Math.abs(off[i])) off[i] = c > 0 ? -need : need;
          }
        }
      }
      if (!off) continue;
      const D = [0]; for (let i = 1; i < m; i++) D.push(D[i - 1] + hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      const o2 = off.slice(), cap = new Float64Array(m).fill(Infinity);
      for (let i = 0; i < m; i++) if (off[i]) for (const s of [1, -1]) for (let j = i + s; j >= 0 && j < m; j += s) { const w = Math.abs(off[i]) - Math.abs(D[j] - D[i]) * 0.14; if (w <= 0) break; if (w > Math.abs(o2[j])) o2[j] = Math.sign(off[i]) * w; }
      // (where it leaves the ramp's own road, and at the tile's edge, it stays)
      const fixed = new Set(); for (const O of by) for (const [, k] of O.joins) fixed.add(k);
      const at = R.joins.filter(([, k]) => fixed.has(k)).map(([i]) => i);
      for (let i = 0; i < m; i++) { cap[i] = Math.max(0, Math.min(P[i][0], P[i][1], TILE - P[i][0], TILE - P[i][1]) - 2) * 0.14; for (const a of at) cap[i] = Math.min(cap[i], Math.abs(D[i] - D[a]) * 0.3); }
      const pts = [];
      for (let i = 0; i < m; i++) {
        const o = Math.max(-cap[i], Math.min(cap[i], o2[i])), own = R.src.at[i] >= 0;
        if (Math.abs(o) < 0.05) { if (own || o2[i - 1] || o2[i + 1]) pts.push(P[i]); continue; }
        const a = P[Math.max(0, i - 1)], b = P[Math.min(m - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1, q = [P[i][0] - (b[1] - a[1]) / l * o, P[i][1] + (b[0] - a[0]) / l * o];
        if (own) moved.set(pk(P[i]), [q, r]);
        pts.push(q); any = true;
      }
      r.pts = pts;
    }
    if (!any) return false;
    for (const r of this.roads) for (let i = 0; i < r.pts.length; i++) { const q = moved.get(pk(r.pts[i])); if (q && q[1] !== r) r.pts[i] = q[0]; }
    this._rg = null; this._overC = null; this._deckC = null; this._kinC = null;
    return true;
  }

  // Wherever two roads' strips lie over one another they are one surface, whatever the map says of how they meet: two
  // lanes side by side 4 m apart, one ending beside another, a road folded back on itself in a hairpin. Joined only at
  // the points they share, they stood up to 4.6 m apart there, and a wheel dropped from one onto the other (a sweep of
  // every road on the map: one step over 20 cm every 20 km). Here every such pair is brought to one level - the lesser
  // road goes to the greater, two alike meet halfway - and what that moves is spread along each road as a bent beam
  // would take it, with no more slope and no sharper a bend than a road has. Only round where something is wrong: a
  // tile with nothing out of line costs the look alone
  // runs: the roads, chained (see _gradeRoads): C[i] = [road, its sample]; RI: each road's index
  *_settle(runs, RI) {
    yield 'grade:settle';
    // (at the tile's edge the level both tiles agree on, before any junction moved it: one 17 m from the edge had lifted
    // a road's end there by a metre. Where roads meet right on the edge, the greatest one's)
    // (and where two roads' strips cross the edge side by side, one level for both: two lanes 3 m apart stood 0.9 m apart
    // there, and neither tile could move its half without parting it from the other's)
    { const rim = [];
      for (const q of runs) for (const [R] of q.parts) for (const [i, y] of R.rim) rim.push({ R, i, y, e: R.P[i][0], n: R.P[i][1] });
      rim.sort((p, q) => p.R.cls - q.R.cls || p.e + p.n - q.e - q.n || p.y - q.y);
      for (let j = 0; j < rim.length; j++) {
        const p = rim[j];
        // (on the same edge: round a corner of the tile, the tile across one edge doesn't have the road crossing the other)
        for (let k = 0; k < j; k++) { const o = rim[k], d = hyp(o.e - p.e, o.n - p.n); if (Math.abs(o.e - p.e) > 0.5 && Math.abs(o.n - p.n) > 0.5) continue;
          const dy = Math.abs(o.y - p.y); if (!(d < 1.5 || (d < o.R.hw + p.R.hw + 0.2 && dy < 1.6) || (d < Math.max(o.R.hw, p.R.hw) && dy < 2.6))) continue;
          // (far apart, they meet halfway: a highway's two carriageways 5.8 m from one another lay 2.1 m apart there, and
          // whichever gave way to the other climbed it all in 4 m)
          if (dy > 0.8 && !o.met) { o.y = (o.y + p.y) / 2; o.R.prof[o.i] = o.y; } o.met = true; p.y = o.y; p.met = true; break; }
        p.R.prof[p.i] = p.y;
      } }
    // every chain's points in one row: where, how high, how far to the next
    let M = 0; for (const q of runs) { q.o = M; M += q.C.length; }
    const E = new Float64Array(M), Nn = new Float64Array(M), Y = new Float64Array(M), D = new Float64Array(M), Rn = new Int32Array(M), Hw = new Float32Array(M), Cl = new Float32Array(M), Up = new Uint8Array(M), We = new Uint8Array(M), Fix = new Uint8Array(M), Run = new Int32Array(M);
    runs.forEach((q, qi) => q.C.forEach(([R, i], k) => {
      const g = q.o + k, [e, n] = R.P[i];
      E[g] = e; Nn[g] = n; Y[g] = R.prof[i]; D[g] = k ? D[g - 1] + Math.max(0.25, hyp(e - E[g - 1], n - Nn[g - 1])) : 0;
      Rn[g] = RI.get(R.src.r); Hw[g] = R.hw; Cl[g] = R.src.r.flags & 8 ? -1 : R.cls; Up[g] = R.up[i] ? 1 : 0; We[g] = R.wet[i] ? 1 : 0; Run[g] = qi;
      if (Math.min(e, n, TILE - e, TILE - n) < 0.01) Fix[g] = 1;   // (at the tile's edge: the level both tiles agree on)
    }));
    // (the point two pieces share is one of them's in the chain: the end at the edge known by the other's, 0.4 m from the
    // edge, wasn't held there, and the two tiles' halves lay 1 m apart)
    for (const q of runs) for (const [R, at] of q.parts) for (const [i] of R.rim) { const g = q.o + at[i]; Fix[g] = 1; Y[g] = R.prof[i]; }
    const Y0 = Y.slice(), last = (g) => g + 1 >= M || Run[g + 1] !== Run[g];
    // where strips overlap: a point of the lesser road (its middle and both edges, every 1.4 m) on the greater's
    // carriageway, or just at its edge
    // (A, V: the piece of the lesser it is on and how far along; B, U: the greater's; W: how much it counts)
    const A = [], V = [], B = [], U = [], W = [], SG = new Map(), gk = (e, n) => Math.floor(e / 16) * 100000 + Math.floor(n / 16);
    for (let g = 0; g < M; g++) if (!last(g)) { const k = gk((E[g] + E[g + 1]) / 2, (Nn[g] + Nn[g + 1]) / 2); let L = SG.get(k); if (!L) SG.set(k, L = []); L.push(g); }
    // (ties: two greater roads a lesser one runs from one to the other of, over a few metres of open ground - the link
    // between a highway's two carriageways. 0.6 m apart in height, all of it was climbed in the 2 m between their edges)
    // (a lane that passes over or under: at least 12 m of it either side, not a stub at a bridge's end)
    const thru = (g) => D[g] > 12 && D[runs[Run[g]].o + runs[Run[g]].C.length - 1] - D[g] > 12;
    const near = new Map(), cand = [], ties0 = [], later = []; let was = null;
    for (let g = 0; g < M; g++) {
      if ((g & 63) === 63 && this._due()) { yield 'grade:settle+'; this._ys = performance.now(); }
      if (last(g)) continue;
      const le = E[g + 1] - E[g], ln = Nn[g + 1] - Nn[g], len = hyp(le, ln), ne = -ln / (len || 1), nn = le / (len || 1), hw = Hw[g], up = Up[g] || Up[g + 1];
      // the pieces near this one that rule over it (its own chain's, where it comes round on itself, the ones before it)
      cand.length = 0;
      const me = E[g] + le / 2, mn = Nn[g] + ln / 2, ge = Math.floor(me / 16), gn = Math.floor(mn / 16);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const L = SG.get((ge + a) * 100000 + gn + b); if (!L) continue;
        for (const j of L) {
          if (Run[j] === Run[g] ? j >= g : !(Cl[j] < Cl[g] || (Cl[j] === Cl[g] && Rn[j] < Rn[g]))) continue;
          if (hyp((E[j] + E[j + 1]) / 2 - me, (Nn[j] + Nn[j + 1]) / 2 - mn) < Hw[j] + hw + (len + D[j + 1] - D[j]) / 2 + 0.6) cand.push(j);
        }
      }
      if (!cand.length) continue;
      const K = Math.max(1, Math.ceil(len / 1.4)), end = last(g + 1);
      for (let k = 0; k < K + (end ? 1 : 0); k++) {
        const v = k / K, ce = E[g] + le * v, cn = Nn[g] + ln * v, tip = (k === 0 && (g === 0 || Run[g - 1] !== Run[g])) || (k === K && end); near.clear();
        // (at a corner its edge lies where the strip's does, square to neither leg: the outside of a hairpin's tip hung
        // over the lane beside it unseen, 0.9 m up. Only where it turns more than 70 degrees: at every bend, it left half as
        // many small steps again as there were)
        let me1 = ne, mn1 = nn;
        if (k === 0 && g > 0 && Run[g - 1] === Run[g]) { const ae = E[g + 1] - E[g - 1], an = Nn[g + 1] - Nn[g - 1], l = hyp(ae, an), pe = E[g] - E[g - 1], pn = Nn[g] - Nn[g - 1]; if (l > 0.3 && pe * le + pn * ln < 0.3 * len * hyp(pe, pn)) { me1 = -an / l; mn1 = ae / l; } }
        for (const j of cand) {
          const de = E[j + 1] - E[j], dn = Nn[j + 1] - Nn[j], l2 = de * de + dn * dn || 1, self = Run[j] === Run[g], upj = Up[j] || Up[j + 1];
          for (let s = -1; s <= 1; s++) {
            const e = ce + me1 * s * hw * 0.85, n = cn + mn1 * s * hw * 0.85, u = Math.max(0, Math.min(1, ((e - E[j]) * de + (n - Nn[j]) * dn) / l2)), d = hyp(E[j] + de * u - e, Nn[j] + dn * u - n);
            // (its own chain: round a corner or a hairpin, where its edge lies nearer another piece of it than its own middle)
            if (self ? (s ? d > hw * 0.85 - 0.3 : d > hw || D[g] - D[j + 1] < hw * 2.2) : d > (s ? Hw[j] - 0.15 : tip ? Hw[j] + 1.5 : Hw[j] + 0.5) || ((upj || up) && d > Hw[j] * 0.8 && !(tip && !s))) continue;
            // (one passing over the other: two levels. Not less than a car's height: no room to pass under that)
            if ((upj || up) && Math.abs(Y[j] + (Y[j + 1] - Y[j]) * u - Y[g] - (Y[g + 1] - Y[g]) * v) > (tip && !s ? 4.2 : Cl[g] < 5 ? 3.2 : thru(g) ? 2.2 : Cl[j] <= 4 ? 2.4 : 3.2)) { later.push(g, v, j, u, tip && !s ? 1 : 0.6); continue; }
            const q = Run[j] * 3 + s + 1, o = near.get(q); if (!o || d < o[2]) near.set(q, [j, u, d, s]);
          }
        }
        let top = null; for (const q of near.values()) if (!q[3] && Run[q[0]] !== Run[g] && !(top && Cl[top[0]] <= Cl[q[0]])) top = q;
        if (top) {
          const at = D[g] + len * v;
          if (was && was[0] === Run[g] && Run[was[1]] !== Run[top[0]] && at - was[3] < 25) ties0.push([was[1], was[2], top[0], top[1], at - was[3]]);
          was = [Run[g], top[0], top[1], at];
        }
        for (const [j, u, d, s] of near.values()) { A.push(g); V.push(v); B.push(j); U.push(u); W.push(tip && !s ? 1 : _smooth(Math.min(1, ((s ? Hw[j] : Hw[j] + 0.7) - d) / 0.8 + 0.05))); }
      }
    }
    // (over more than 6 m they may differ by what a road can climb on the way, 16 %: Sl)
    const Sl = new Map();
    for (const [a, ua, b, ub, L] of ties0) {
      const slack = L < 6 ? 0 : 0.16 * L;
      if (Math.abs(Y[a] + (Y[a + 1] - Y[a]) * ua - Y[b] - (Y[b + 1] - Y[b]) * ub) > (slack ? slack + 1.5 : 2.2)) continue;
      const sw = Cl[a] < Cl[b] || (Cl[a] === Cl[b] && Rn[a] < Rn[b]);
      A.push(sw ? b : a); V.push(sw ? ub : ua); B.push(sw ? a : b); U.push(sw ? ua : ub); W.push(0.5); if (slack) Sl.set(A.length - 1, slack);
    }
    // the steepest and the sharpest a road is let be (a highway less than a lane)
    // (and far less round a hairpin, as one is built: its inside edge is half as long as its middle, and a road climbing
    // 30 % round a bend 6 m wide climbed 60 % there, a car's inner wheels up a step)
    const Tw = new Float32Array(M).fill(1);
    for (let g = 1; g < M - 1; g++) {
      if (Run[g - 1] !== Run[g] || last(g) || Up[g]) continue;
      let a = g - 1, b = g + 1; while (a > 0 && Run[a - 1] === Run[g] && D[g] - D[a] < 6) a--; while (!last(b) && D[b] - D[g] < 6) b++;
      const h1 = hyp(E[g] - E[a], Nn[g] - Nn[a]), h2 = hyp(E[b] - E[g], Nn[b] - Nn[g]); if (h1 < 3 || h2 < 3) continue;
      const c = ((E[g] - E[a]) * (E[b] - E[g]) + (Nn[g] - Nn[a]) * (Nn[b] - Nn[g])) / (h1 * h2); if (c > 0.72) continue;
      Tw[g] = Math.max(0.35, 1 - (0.72 - c) * 0.8);   // (44 degrees in 12 m: all of it; a right angle, and tighter: 0.4)
    }
    // (a short piece much steeper than the 24 m about it - 1.4 m climbed in 4 m between two side roads 7 m apart - is a
    // step, not a hill: Ps, held as firmly as a hairpin)
    const Ps = new Float32Array(M).fill(9);
    for (let g = 0; g < M; g++) {
      if (last(g) || Up[g] || Up[g + 1]) continue;
      let a = g, b = g + 1; while (a > 0 && Run[a - 1] === Run[g] && D[g] - D[a] < 11) a--; while (!last(b) && D[b] - D[g + 1] < 11) b++;
      if (D[b] - D[a] > 15) Ps[g] = Math.max((Cl[g] <= 3 ? 0.13 : Cl[g] <= 5 ? 0.18 : 0.22) * Tw[g], Math.abs(Y0[b] - Y0[a]) / (D[b] - D[a]) + 0.05);
    }
    const steep = (g) => (Cl[g] <= 3 ? 0.13 : Cl[g] <= 5 ? 0.18 : 0.22) * Tw[g], bendMax = BEND_MAX;
    const bend = (g) => { const h1 = D[g] - D[g - 1], h2 = D[g + 1] - D[g]; return (Y[g + 1] - Y[g]) / h2 - (Y[g] - Y[g - 1]) / h1; };
    const mid = (g) => g > 0 && Run[g - 1] === Run[g] && !last(g), over = (g) => Math.max(0.04, bendMax * (D[g + 1] - D[g - 1]) / 2);
    // round what is out of line: the points within a cell of 64 m or its neighbours
    const Lf = new Map();   // (overlaps where one passes over the other, too low: see below)
    const gapAt = (k) => { const lf = Lf.get(k); if (lf) { const d = Y[B[k]] + (Y[B[k] + 1] - Y[B[k]]) * U[k] - Y[A[k]] - (Y[A[k] + 1] - Y[A[k]]) * V[k]; return Math.max(0, lf[0] - Math.abs(d)) * Math.sign(d); } const g = A[k], j = B[k], d = Y[j] + (Y[j + 1] - Y[j]) * U[k] - Y[g] - (Y[g + 1] - Y[g]) * V[k], s = Sl.get(k); return s ? Math.sign(d) * Math.max(0, Math.abs(d) - s) : d; };
    const hot = new Set(), did = new Set(), hk = (g, a = 0, b = 0) => (Math.floor(E[g] / 64) + a) * 1000 + Math.floor(Nn[g] / 64) + b, heat = (g) => { if (!did.has(hk(g))) { did.add(hk(g)); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) hot.add(hk(g, a, b)); } };
    for (let k = 0; k < A.length; k++) if (Math.abs(gapAt(k)) * W[k] > 0.05) heat(A[k]);
    for (let g = 0; g < M; g++) if (mid(g) && (Math.abs(bend(g)) > over(g) * 1.5 || Math.abs(Y[g + 1] - Y[g]) > (steep(g) + 0.04) * (D[g + 1] - D[g]))) heat(g);
    // (and where one passes over the other too low for a bus, which it is lifted for: nothing else may be wrong there)
    for (let q = 0; q < later.length; q += 5) { const g = later[q], v = later[q + 1], j = later[q + 2], u = later[q + 3]; if (Math.abs(Y[j] + (Y[j + 1] - Y[j]) * u - Y[g] - (Y[g + 1] - Y[g]) * v) < 3.75) { heat(g); heat(j); } }
    if (!hot.size) return;
    // the stretches to work on, each solved whole (five unknowns wide at most: a point and two either side)
    const S = [];
    for (let g = 0; g < M;) { if (!hot.has(hk(g))) { g++; continue; } let e = g; while (!last(e) && hot.has(hk(e + 1))) e++; if (e > g) S.push([g, e]); g = e + 1; }
    // (each stretch's own overlaps, and the stretches those tie it to: one that has come to rest is done again only when
    // one of them has moved)
    const on = new Int32Array(M).fill(-1); S.forEach(([a, b], i) => on.fill(i, a, b + 1));
    const by = S.map(() => []), ties = S.map(() => new Set());
    for (let k = 0; k < A.length; k++) { const T = new Set([on[A[k]], on[A[k] + 1], on[B[k]], on[B[k] + 1]]); T.delete(-1); for (const i of T) { by[i].push(k); for (const j of T) if (j !== i) ties[i].add(j); } }
    let stir = new Uint8Array(S.length).fill(1); const least = new Float64Array(S.length).fill(1e9), since = new Int32Array(S.length);
    const n1 = S.reduce((n, [a, b]) => Math.max(n, b - a + 1), 0) + 2, Pf = new Float64Array(M), Pg = new Float64Array(M);
    for (let g = 0; g < M; g++) { Pf[g] = Fix[g] ? 1e9 : (Up[g] ? 15 : 0.3) * ((last(g) ? 0 : D[g + 1] - D[g]) + (g && Run[g - 1] === Run[g] ? D[g] - D[g - 1] : 0) + 0.1) / 2; Pg[g] = steep(g); }
    const G = { Y, Y0, Y1: Y.slice(), D, Run, Pf, Pg, Tw, Ps, d0: new Float64Array(n1), d1: new Float64Array(n1), d2: new Float64Array(n1), rh: new Float64Array(n1) };
    for (let pass = 0; pass < 300; pass++) {
      const next = new Uint8Array(S.length); let any = false;
      for (let si = 0; si < S.length; si++) {
        if (!stir[si]) continue;
        if (this._due()) { yield 'grade:settle+'; this._ys = performance.now(); }
        const [a, b] = S[si]; stretchTerms(G, a, b);
        for (const k of by[si]) {
          const g = A[k], j = B[k], w = 100000 * W[k], gap = gapAt(k), s = Sl.get(k);
          if (s && !gap) continue;
          if (Lf.has(k)) { if (gap > 0) { if (Run[j] === Run[a] && j + 1 >= a && j <= b) term(G, a, b, j, 1 - U[k], U[k], 0, Math.min(Lf.get(k)[1], Y[j] + (Y[j + 1] - Y[j]) * U[k] + gap), w); } else if (gap < 0 && Run[g] === Run[a] && g + 1 >= a && g <= b) term(G, a, b, g, 1 - V[k], V[k], 0, Math.min(Lf.get(k)[1], Y[g] + (Y[g + 1] - Y[g]) * V[k] - gap), w); continue; }
          const sh = Up[j] && !Up[g] ? (We[j] || We[j + 1] ? 0 : 0.08) : Up[g] && !Up[j] ? 0.9 : Cl[j] === Cl[g] ? 0.5 : Cl[g] - Cl[j] > 1 ? 0.08 : 0.2, ta = Y[j] + (Y[j + 1] - Y[j]) * U[k] - gap * sh, tg = s ? ta - Math.sign(gap) * s : ta;
          if (Run[g] === Run[a] && g + 1 >= a && g <= b) term(G, a, b, g, 1 - V[k], V[k], 0, tg, w);
          if (Run[j] === Run[a] && j + 1 >= a && j <= b) term(G, a, b, j, 1 - U[k], U[k], 0, ta, w);
        }
        // (at once, for the next stretch to go by. All of them worked out first and moved together, and forty rounds at
        // most, it stopped short on nearly every tile: a big road gives way to a lane that can't a twelfth of the gap a
        // round. Now to the end, but after forty rounds only where something is still out of line, and still coming right)
        let on2 = stretchSolve(G, a, b) > 0.003; Y.set(G.Y1.subarray(a, b + 1), a);
        if (on2 && pass >= 40) {
          let m = 0; for (const k of by[si]) m = Math.max(m, Math.abs(gapAt(k)) * W[k]);
          if (m < least[si] - 0.004) { least[si] = m; since[si] = pass; }
          on2 = m > 0.04 && pass - since[si] < 30;
        }
        if (on2) { any = true; next[si] = 1; for (const j of ties[si]) next[j] = 1; }
      }
      stir = next;
      // (a side road's end on a raised road's edge, 5.8 m below it as the ground lay, was one passing under it, and stayed
      // so when a slope's settling brought it to 1 m: those that have come so near are one surface after all)
      if (pass === 25 || !any) {
        for (let q = 0; q < later.length; q += 5) {
          const g = later[q], v = later[q + 1], j = later[q + 2], u = later[q + 3]; if (g < 0) continue;
          const d = Math.abs(Y[j] + (Y[j + 1] - Y[j]) * u - Y[g] - (Y[g + 1] - Y[g]) * v), low = d > (later[q + 4] === 1 ? 2.6 : 1.3);
          const ve = E[g + 1] - E[g], vn = Nn[g + 1] - Nn[g], we = E[j + 1] - E[j], wn = Nn[j + 1] - Nn[j], along = Math.abs(ve * we + vn * wn) > 0.85 * hyp(ve, vn) * hyp(we, wn);
          // (a highway's two carriageways on a flyover, 4 m apart in height, their edges over one another: each a deck of
          // its own. Made one where they came near, and not between, there was a pit of 5 m in one of them)
          if (along && Up[g] && Up[j] && later[q + 4] !== 1) continue;
          // (one that does pass over the other is lifted to where a bus fits under it, 3.8 m - unless they meet close by,
          // where it's a ramp coming down. Only where they cross, and by no more than it lacked: two decks side by side, one
          // held level with the other further on, pushed each other up into a hill of 9 m)
          if (low) { if (d > 3.8 || !(d > 0) || along) continue; let meet = false; for (const i of [on[g], on[j]]) if (i >= 0) for (const o of by[i]) if (!Lf.has(o) && ((Run[A[o]] === Run[g] && Run[B[o]] === Run[j]) || (Run[A[o]] === Run[j] && Run[B[o]] === Run[g])) && hyp(E[A[o]] - E[g], Nn[A[o]] - Nn[g]) < 12) { meet = true; break; } if (meet) continue; }
          const k = A.length; if (low) Lf.set(k, [3.8, 2.6 + Math.max(Y[j] + (Y[j + 1] - Y[j]) * u, Y[g] + (Y[g + 1] - Y[g]) * v)]); A.push(g); V.push(v); B.push(j); U.push(u); W.push(later[q + 4]); later[q] = -1;
          const T = new Set([on[g], on[g + 1], on[j], on[j + 1]]); T.delete(-1); for (const i of T) { by[i].push(k); stir[i] = 1; any = true; for (const o of T) if (o !== i) ties[i].add(o); }
        }
      }
      if (!any) break;
    }
    for (const q of runs) { for (const [R, at] of q.parts) for (let i = 0; i < at.length; i++) R.prof[i] = Y[q.o + at[i]]; }
  }

  _terrain(M) { const it = this._terrainSteps(M); let r; while (!(r = it.next()).done); return r.value; }
  // (in three steps - the points, the triangles, the normals: in one, a fine tile's 260 000 points took 85 ms)
  *_terrainSteps(M) {
    const n = this.gn || GRID, S = this.gs || STEP;
    // the edge vertices again, 4 m lower: a skirt round the tile hides cracks against a neighbour drawn coarser
    const edge = [];
    for (let i = 0; i < n; i++) edge.push([i, 0]); for (let j = 0; j < n; j++) edge.push([n - 1, j]);
    for (let i = n - 1; i >= 0; i--) edge.push([i, n - 1]); for (let j = n - 1; j >= 0; j--) edge.push([0, j]);
    const nv = n * n, pos = new Float32Array((nv + edge.length) * 3), uv = new Float32Array((nv + edge.length) * 2);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i;
      pos[k * 3] = -i * S; pos[k * 3 + 1] = this.h[k]; pos[k * 3 + 2] = j * S;
      uv[k * 2] = i / (n - 1); uv[k * 2 + 1] = j / (n - 1);
    }
    edge.forEach(([i, j], q) => { const k = j * n + i, s = nv + q; pos.set([pos[k * 3], pos[k * 3 + 1] - 4, pos[k * 3 + 2]], s * 3); uv.set([uv[k * 2], uv[k * 2 + 1]], s * 2); });
    yield 'terrain:points';
    // index buffers at full, half and quarter detail (the grid is 2^k + 1 vertices a side); the tile picks one by distance
    // (written straight into one typed array. The grid's triangles face up as laid out, x mirrored and all: faceUp
    // found nothing to turn; built as JS lists and copied about, this was a tile's slowest single step)
    const sts = [1, 2, 4].filter((st) => (n - 1) % st === 0), lods = [];
    let total = 0, fullGrid = 0;
    for (const st of sts) total += ((n - 1) / st) ** 2 * 6 + 4 * ((n - 1) / st) * 12;
    const all = new Uint32Array(total);
    let o = 0;
    for (const st of sts) {
      const o0 = o;
      for (let j = 0; j < n - 1; j += st) for (let i = 0; i < n - 1; i += st) {
        const a = j * n + i, b = a + st, c = a + n * st, d = c + st;
        all[o++] = a; all[o++] = b; all[o++] = c; all[o++] = b; all[o++] = d; all[o++] = c;
      }
      if (st === 1) fullGrid = o;
      for (let e = 0; e < 4; e++) for (let q = 0; q < n - 1; q += st) {
        const a = e * n + q, b = a + st, [ia, ja] = edge[a], [ib, jb] = edge[b], A = ja * n + ia, B = jb * n + ib;
        all[o++] = A; all[o++] = B; all[o++] = nv + a; all[o++] = B; all[o++] = nv + b; all[o++] = nv + a;   // both sides
        all[o++] = A; all[o++] = nv + a; all[o++] = B; all[o++] = B; all[o++] = nv + a; all[o++] = nv + b;
      }
      lods.push([o0, o - o0]);
    }
    yield 'terrain:triangles';
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(all.subarray(0, fullGrid), 1)); fastNormals(g);   // (normals from the full grid)
    const N3 = g.attributes.normal.array;
    edge.forEach(([i, j], q) => { const k = (j * n + i) * 3; N3.set([N3[k], N3[k + 1], N3[k + 2]], (nv + q) * 3); });
    // (one index buffer holding every level; the draw range picks the level)
    g.setIndex(new THREE.BufferAttribute(all, 1));
    g.setDrawRange(lods[0][0], lods[0][1]);
    const tex = new THREE.CanvasTexture(this.visCanvas);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, metalness: 0 });
    // relief: the detail texture again as a bump every 3.5 m, so the sun rakes across grass and earth
    if (M.terrainBump) { mat.bumpMap = M.terrainBump; mat.bumpScale = 1.5; }
    if (M.terrainDetail) {
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.uDet = { value: M.terrainDetail };
        sh.uniforms.uCanal = { value: this.canalMask || NO_CANAL }; Object.assign(sh.uniforms, WILD);
        // (vFine: the place on the ground to a tenth of a millimetre, for the blades - see Materials.keralaRoadMaterial. By
        // world coordinates they were laid in blocks of a centimetre and a half)
        sh.vertexShader = 'varying vec3 vWp;\nvarying vec2 vFine, vNw;\nvarying float vUp;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.0)).xyz; vFine = transformed.xz + mod(modelMatrix[3].xz, 8000.0); { vec3 wn = normalize(mat3(modelMatrix) * objectNormal); vUp = wn.y; vNw = wn.xz; }');
        sh.fragmentShader = 'varying vec3 vWp;\nvarying vec2 vFine, vNw;\nvarying float vUp;\nuniform sampler2D uDet;\nuniform sampler2D uCanal;\n' + WILD_HEAD + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + WILD_CUT + ' if (texture2D(uCanal, vMapUv).r > 0.5) discard;   // (a canal: cut out of the ground)\n { vec3 dA = texture2D(uDet, vFine / 2.4).rgb, dB = texture2D(uDet, vWp.zx / 11.0 + 0.31).rgb, dC = texture2D(uDet, vWp.xz / 71.0 + 0.17).rgb;'
          // (uDet: r blades, g clumps, b patches - Textures.groundDetail)
          + ' float g1 = dB.g, green = clamp((diffuseColor.g - max(diffuseColor.r, diffuseColor.b)) * 9.0, 0.0, 1.0);'
          // blades and tufts up close (growing things: strongly; earth and sand: a grain), clumps a few metres across
          + ' diffuseColor.rgb *= mix(1.0, 0.42 + 0.92 * dA.r, mix(0.4, 1.0, green)) * (0.74 + 0.4 * dB.g);'
          // (real grass is a duller green than paint: a little of its colour taken out)
          + ' diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15))), 0.16 * green);'
          // underfoot: the blades themselves, with the dark between them (from a few metres off a lawn was a smooth sheet
          // with tufts stood on it), a sward deeper in colour than its average from far off
          + ' float nk = (1.0 - smoothstep(9.0, 48.0, distance(vWp, cameraPosition)));'
          + ' if (nk > 0.0) { vec3 dN = texture2D(uDet, vFine.yx / 6.1 + 0.53).rgb; float cl = smoothstep(0.37, 0.63, texture2D(uDet, vFine / 2.3 + 0.21).g * 0.6 + dN.g * 0.4), bl = clamp(0.5 + (dN.r - 0.5) * 1.5, 0.0, 1.0); vec3 sw = mix(vec3(0.42, 0.4, 0.17), vec3(0.96, 0.9, 0.48), cl) * (0.35 + 1.1 * bl); diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.72 + 0.5 * bl), sw, green), nk); }'
          + ' diffuseColor.rgb *= mix(vec3(1.0), vec3(0.86, 0.84, 0.6), green);'
          // patches tens of metres across: drier and yellower here, lusher and darker there
          + ' float pt = dC.b * 0.6 + dB.b * 0.4;'
          + ' diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(1.16, 1.06, 0.8), vec3(0.8, 0.95, 0.88), smoothstep(0.3, 0.7, pt)), max(green, 0.3));'
          // and where the grass has worn through, the laterite earth under it
          + ' float bare = smoothstep(0.56, 0.74, dC.g * 0.55 + dB.r * 0.45) * green;'
          + ' diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.115, 0.07) * (0.7 + 0.6 * dA.r), bare * 0.6);'
          // a steep slope, as the monsoon leaves it: runnels straight down it where the rain has washed the red earth bare, and where it's steeper still the rock itself in its layers
          // (the streaks: the ground's own clumps, drawn out down the slope)
          // (how steep the face itself is, not only the normals smoothed over its corners: a cliff one cell wide passed for a meadow, its grass drawn out down it in streaks)
          + ' { float vU = min(vUp, 0.05 + abs(dot(normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))), (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz))); float stp = smoothstep(0.92, 0.74, vU); if (stp > 0.0) { vec2 dn = normalize(vNw + vec2(1e-5)); float q = 0.0; for (int i = -3; i <= 3; i++) q += texture2D(uDet, (vWp.xz + dn * (float(i) * 1.5)) / 6.7).g; q /= 7.0; vec2 wf = abs(dn) / (abs(dn.x) + abs(dn.y)); wf = wf * wf * wf; wf /= wf.x + wf.y; vec3 rb = texture2D(uDet, vWp.zy / vec2(47.0, 29.0) + 0.4).rgb * wf.x + texture2D(uDet, vWp.xy / vec2(47.0, 29.0) + 0.7).rgb * wf.y; vec2 by = (rb.rg - 0.5) * 9.0; vec3 rk = texture2D(uDet, (vWp.zy + by) / vec2(11.3, 6.1)).rgb * wf.x + texture2D(uDet, (vWp.xy + by) / vec2(11.3, 6.1)).rgb * wf.y, rf = texture2D(uDet, vWp.zy / vec2(2.3, 1.7)).rgb * wf.x + texture2D(uDet, vWp.xy / vec2(2.3, 1.7)).rgb * wf.y; float la = rk.g, cut = smoothstep(0.46, 0.55, q * 0.8 + dC.g * 0.2);'
          + '   vec3 earth = mix(vec3(0.15, 0.072, 0.04), vec3(0.3, 0.17, 0.1), dA.r * 0.6 + q * 0.5) * (0.72 + 0.5 * smoothstep(0.42, 0.62, q)), rock = mix(vec3(0.185, 0.176, 0.158) * (0.3 + 1.05 * la) * (0.55 + 0.8 * rf.r) * (0.55 + 0.9 * rb.g), vec3(0.062, 0.095, 0.03) * (0.5 + 1.1 * rf.r), smoothstep(0.45, 0.58, rk.b * 0.35 + rf.g * 0.3 + rb.b * 0.35));'
          + '   diffuseColor.rgb = mix(diffuseColor.rgb, earth, stp * cut * 0.8); diffuseColor.rgb = mix(diffuseColor.rgb, rock, smoothstep(0.82, 0.66, vU) * max(smoothstep(0.4, 0.52, la * 0.6 + q * 0.4), smoothstep(0.72, 0.58, vU)) * 0.94); } }'
          // tea (texture alpha): rounded hedges in rows along the contours, a dark path between, fading to their
          // average colour where the rows get finer than a pixel; on near-level ground no rows show
          + ' float tea = clamp((1.0 - sampledDiffuseColor.a) * 2.2 - 0.05, 0.0, 1.0); diffuseColor.a = 1.0;'
          + ' if (tea > 0.0) { float u = vWp.y / 0.4 + 0.4 * (sin(vWp.x * 0.071) + sin(vWp.z * 0.053 + 1.7)), w = fwidth(u), p = fract(u);'
          + '   float up = clamp(vUp, 0.2, 1.0), sl = sqrt(1.0 - up * up) / up;'
          + '   float dome = clamp(sin(3.14159 * (p - 0.12) / 0.76), 0.0, 1.0), rows = smoothstep(0.06, 0.18, sl);'
          + '   float shade = mix(mix(0.15, 1.0, sqrt(dome)), 0.78, smoothstep(0.15, 0.45, w));'
          + '   vec3 bush = mix(vec3(0.045, 0.1, 0.02), vec3(0.11, 0.17, 0.035), g1 * dome) * mix(0.82, shade, rows), soil = vec3(0.06, 0.045, 0.03);'
          + '   vec3 teaC = mix(soil, bush, mix(0.92, smoothstep(0.0, 0.15, dome) * 0.85 + 0.15, rows * (1.0 - smoothstep(0.15, 0.45, w))));'
          + '   diffuseColor.rgb = mix(diffuseColor.rgb, teaC, tea); } }');
      };
      mat.customProgramCacheKey = () => 'klTerrain3';
      M.look?.terrainLook(mat, M.terrainDetail, this.canalMask);
      if (!M.look) opens(mat, true);   // (the hill inside a house one goes in to)
    }
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    m.name = 'terrain';
    m.userData.lods = lods; m.userData.lod = 0;
    m.userData.skirt = Int32Array.from(edge, ([i, j]) => j * n + i); m.userData.nv = nv;   // (see KeralaWorld._stitch)
    this.terrain = m;
    return m;
  }

  // Where the land meets the sea. The map has the coast as a line and the ground its own height, 16 m between points: the
  // water's edge is where the ground comes up through sea level, up to 60 m from the line, and between the two lay the
  // sea's own dark green, a lawn ending in a ruled line. Found here every 8 m along the coast, and made a beach: sand
  // on the ground (in its picture, before the terrain takes it), the sand the waves have wetted, and the surf on them.
  // (not where a river or a backwater comes out)
  *_beachSteps(M, d) {
    if (!M.klSurf) return [];
    const runs = [], NAT = new Set([C.land, C.paddy, C.grove, C.forest, C.grass, C.sand, C.rock, C.scrub, C.wetland, C.town, C.commercial, C.road, C.building, C.religious, C.industrial]);
    const edge = (a, b) => (a[0] < 2 && b[0] < 2) || (a[1] < 2 && b[1] < 2) || (a[0] > TILE - 2 && b[0] > TILE - 2) || (a[1] > TILE - 2 && b[1] > TILE - 2);
    for (const [k, rr] of d.w || []) {
      if (k !== 9) continue;
      for (const R of rr.map((r) => decodeLine(r, 0))) {
        let run = []; const end = () => { if (run.length > 2) runs.push(run); run = []; };
        for (let i = 0; i < R.length; i++) {
          const a = R[i], b = R[(i + 1) % R.length], L = hyp(b[0] - a[0], b[1] - a[1]); if (L < 0.01) continue; if (edge(a, b)) { end(); continue; }
          for (let q = 0, m = Math.max(1, Math.round(L / 8)); q < m; q++) run.push([a[0] + (b[0] - a[0]) * (q + 0.5) / m, a[1] + (b[1] - a[1]) * (q + 0.5) / m]);
          if (this._due()) { yield 'tile:beach+'; this._ys = performance.now(); }
        }
        end();
      }
    }
    if (!runs.length) return [];
    const sea = (e, n) => this.classAt(e, n) === C.sea, inT = (e, n) => e > 1 && n > 1 && e < TILE - 1 && n < TILE - 1, rows = [];
    for (const P of runs) {
      let row = []; const end = () => { if (row.length > 2) rows.push(row); row = []; };
      for (let i = 0; i < P.length; i++) {
        if ((i & 15) === 15 && this._due()) { yield 'tile:beach+'; this._ys = performance.now(); }
        const a = P[Math.max(0, i - 3)], b = P[Math.min(P.length - 1, i + 3)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1; let ne = -(b[1] - a[1]) / l, nn = (b[0] - a[0]) / l; const [e, n] = P[i];
        const o1 = sea(e + ne * 20, n + nn * 20), o2 = sea(e - ne * 20, n - nn * 20); if (o1 === o2) { end(); continue; } if (o2) { ne = -ne; nn = -nn; }   // (ne, nn: out to sea)
        if (!NAT.has(this.classAt(e - ne * 20, n - nn * 20))) { end(); continue; }
        // the water's edge: the first place going out where the ground is under water and stays so
        let o = null; for (let q = 72; q >= -72; q -= 4) { const x = e + ne * q, z = n + nn * q; if (!inT(x, z)) continue; if (this.heightAt(x, z) > 0.03) { let lo = q, hi = q + 4; for (let t = 0; t < 5; t++) { const m = (lo + hi) / 2; if (this.heightAt(e + ne * m, n + nn * m) > 0.03) lo = m; else hi = m; } o = lo; break; } }
        if (o === null || o > 70) { end(); continue; }
        row.push({ e, n, ne, nn, o });
      }
      end();
    }
    if (!rows.length) return []; this.prk?.edge(rows);
    // (smoothed along the shore, and as points of their own)
    const V = this.visCanvas.getContext('2d'), out = [], surf = { p: [], u: [], c: [], ix: [] }, wet = { p: [], c: [], ix: [] };
    for (const row of rows) {
      const O = row.map((_, i) => { let s = 0, w = 0; for (let q = -3; q <= 3; q++) { const r = row[i + q]; if (r) { const k = 4 - Math.abs(q); s += r.o * k; w += k; } } return s / w; });
      row.forEach((r, i) => { r.e += r.ne * O[i]; r.n += r.nn * O[i]; }); this.prk?.wash(V, PX, row);   // (sand up to where the map has the beach begin)
      // the ground's picture: sand from the water's bed up to 20-odd metres inland, thinning out (7.8 m to a dot of it)
      V.lineCap = 'round'; V.lineJoin = 'round';
      for (const [off, wd, al, col] of [[-16, 34, 0.45, LU_COLOR[8]], [-7, 26, 0.85, LU_COLOR[8]], [12, 34, 1, '#a89870']]) { V.globalAlpha = al; V.strokeStyle = col; V.lineWidth = wd * PX; V.beginPath(); row.forEach((r, i) => { const x = (r.e + r.ne * off) * PX, y = (TILE - r.n - r.nn * off) * PX; if (i) V.lineTo(x, y); else V.moveTo(x, y); }); V.stroke(); }
      V.globalAlpha = 1;
      if (this._due()) { V.getImageData(0, 0, 1, 1); yield 'tile:beach+'; this._ys = performance.now(); }
      // strips along it: across at these distances out from the water's edge [m, how much]
      const strip = (S, cols, rgb, hi, uv) => {
        let v = 0; row.forEach((r, i) => {
          if (i) v += hyp(r.e - row[i - 1].e, r.n - row[i - 1].n); const k0 = S.p.length / 3, endF = Math.min(1, i / 3, (row.length - 1 - i) / 3);
          for (const [o, a] of cols) { const x = r.e + r.ne * o, z = r.n + r.nn * o; S.p.push(-x, Math.max(this.heightAt(x, z) + (hi < 0 ? 0.06 : 0.09), hi), z); S.c.push(...rgb, a * endF); if (uv) S.u.push(o / 26, v / 48); }
          if (i && hyp(r.e - row[i - 1].e, r.n - row[i - 1].n) < 30) { const m = cols.length; for (let q = 0; q < m - 1; q++) { const A = k0 - m + q; S.ix.push(A, A + 1, k0 + q, A + 1, k0 + q + 1, k0 + q); } }
        });
      };
      strip(wet, [[-15, 0], [-10, 0.25], [-6, 0.6], [-2, 0.72], [2, 0.72], [7, 0.3]], [0.17, 0.125, 0.075], -9);
      strip(surf, [[-6, 0], [-3.5, 0.55], [0, 0.95], [5, 0.9], [14, 0.7], [26, 0.45], [40, 0]], [1, 1, 1], 0.1, true);
    }
    for (const [S, mat, name] of [[wet, M.klSand, 'wetsand'], [surf, M.klSurf, 'surf']]) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(S.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(S.c, 4)); if (S.u) g.setAttribute('uv', new THREE.Float32BufferAttribute(S.u, 2));
      g.setIndex(S.ix); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(S.p.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); const m = new THREE.Mesh(g, mat); m.name = name; m.renderOrder = name === 'surf' ? 3 : 1; m.receiveShadow = true; out.push(m);
    }
    return out;
  }

  _water(M, d) { const it = this._waterSteps(M, d); let r; while (!(r = it.next()).done); return r.value; }
  // (a pause between the ponds and the canals, as the frame allows: a backwater tile's in one go took 160 ms)
  *_waterSteps(M, d) {
    const geos = [];
    const ring = (r) => decodeLine(r, 0).map(([e, n]) => new THREE.Vector2(-e, n));
    for (const [k, rr] of d.w || []) {
      if (this._due()) { yield 'tile:water+'; this._ys = performance.now(); }
      if (this._valley?.has(rr)) continue;
      const contour = ring(rr[0]), holes = rr.slice(1).map(ring);
      if (contour.length < 3) continue;
      const tris = THREE.ShapeUtils.triangulateShape(contour, holes);
      const all = [contour, ...holes].flat();
      // a hill pond or reservoir: level with its lowest shore
      let y = k === 9 ? 0 : this.waterLevel;
      if (k !== 9) { let lo = Infinity; for (const q of contour) { const h = this._h0At(-q.x, q.y); if (h < lo) lo = h; } if (lo >= INLAND) y = lo - 0.4; y = this._pondY?.get(rr) ?? y; }   // (by a road: see _sinkPonds)
      const pos = new Float32Array(all.length * 3);
      all.forEach((p, i) => { pos[i * 3] = p.x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = p.y; });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setIndex(tris.flat()); if (k === 9) g.userData.sea = true;
      geos.push(faceUp(g));
    }
    if (this._vw) { const [P, I] = valleyMesh(this._vw), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(P), 3)); g.setIndex(I); geos.push(faceUp(g)); }
    // rivers / canals as ribbons
    // (in runs, broken where a road crosses: the road carries over it)
    for (const c of this._canals()) {
      if (this._due()) { yield 'tile:water+'; this._ys = performance.now(); }
      const g = this._ribbon(c.run, c.hw + 0.3, (e, n) => this._wwY(e, n, c.kind), 1e9);
      if (g) { g.deleteAttribute('uv'); geos.push(faceUp(g)); }
    }
    if (!geos.length) return null;
    yield 'tile:water+merge';
    for (const g of geos) if (!g.attributes.normal) fastNormals(g);
    const merged = mergeGeometries(geos.map((g) => { g.deleteAttribute('normal'); fastNormals(g); const n = g.attributes.position.count; g.setAttribute('aSea', new THREE.BufferAttribute(new Uint8Array(n).fill(g.userData.sea ? 255 : 0), 1, true)); return g; }));   // (aSea: the sea's own colour, or a river's)
    if (!merged) return null;
    const m = new THREE.Mesh(merged, M.klWater || M.water);
    m.name = 'water';
    return m;
  }

  // a flat strip of half width hw along pts (tile-local e/n), at height yOf(e, n); uv: u across, v along (m / vScale)
  // rows: if given, gets each row of the strip as drawn ([e, n, unit normal e, n, left y, right y]), for drawnAt()
  _ribbon(pts, hw, yOf, vScale = 8, rows = null) {
    const it = this._ribbonSteps(pts, hw, yOf, vScale, rows);
    let r; while (!(r = it.next()).done);
    return r.value;
  }

  // (a generator, pausing every 16 rows once the build's few milliseconds are up: a long highway's strip, every row's
  // levels asked of its own grade and the roads by it, took up to 64 ms in one go - a hitch)
  // ends: [the unit direction the road comes in by, the one it goes on by], null where it just ends - see _joinDirs
  *_ribbonSteps(pts, hw, yOf, vScale = 8, rows = null, ends = null) {
    // densify so the strip follows the ground
    const P = [];
    for (let i = 0; i < pts.length; i++) {
      if (i) {
        const [ae, an] = pts[i - 1], [be, bn] = pts[i], L = hyp(be - ae, bn - an), k = Math.ceil(L / 8);
        for (let s = 1; s < k; s++) P.push([ae + (be - ae) * s / k, an + (bn - an) * s / k]);
      }
      P.push(pts[i]);
    }
    if (P.length < 2) return null;
    const pos = new Float32Array(P.length * 6), uv = new Float32Array(P.length * 4), idx = [];
    let along = 0;
    for (let i = 0; i < P.length; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
      let de = b[0] - a[0], dn = b[1] - a[1], l = hyp(de, dn) || 1;
      const on2 = ends && (i === 0 ? ends[0] : i === P.length - 1 ? ends[1] : null);
      if (on2) { de = de / l + on2[0]; dn = dn / l + on2[1]; l = hyp(de, dn) || 1; }
      const ne = -dn / l * hw, nn = de / l * hw;  // left of travel (in e/n)
      if (i) along += hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      const [e, n] = P[i];
      // the ground between vertices is creased (noisy SRTM): sit each vertex on the highest ground around it so
      // no ridge pokes through the strip
      const pe = P[Math.max(0, i - 1)], qe = P[Math.min(P.length - 1, i + 1)];
      // (not on a road's own graded surface: that is smooth and is exactly what the wheels drive on; lifted to the higher
      // ground ahead or behind, a ramp's strip would stand 0.1-0.3 m above them and the tyres sink into it)
      const hi = (oe, on) => yOf.exact?.(e, n) ? yOf(e + oe, n + on, e, n) : Math.max(yOf(e + oe, n + on), yOf((e + pe[0]) / 2 + oe, (n + pe[1]) / 2 + on), yOf((e + qe[0]) / 2 + oe, (n + qe[1]) / 2 + on));
      const yc = hi(0, 0);
      // (0.42 m on its own graded surface: a side road's strip has to tilt with the main road it crosses, and by one
      // climbing at 14 % its lower corner hung over it. 0.8 m made more steps than it took away)
      const dip = yOf.exact?.(e, n) ? 0.42 : 0.25; let yl = Math.max(hi(ne, nn), yc - dip), yr = Math.max(hi(-ne, -nn), yc - dip);
      if ((yl + yr) / 2 < yc) { const up = yc - (yl + yr) / 2; yl += up; yr += up; }  // a ridge along the middle
      pos.set([-(e + ne), yl, n + nn, -(e - ne), yr, n - nn], i * 6);
      if (rows) rows.push(e, n, ne / hw, nn / hw, yl, yr);
      uv.set([0, along / vScale, 1, along / vScale], i * 4);
      if (i) { const q = (i - 1) * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
      if ((i & 3) === 3 && this._due()) { yield 'tile:roads+rib'; this._ys = performance.now(); }   // (each row looks up the ground ~9 times)
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    return faceUp(g);
  }

  // where exactly two pieces of one road meet end to end, the way each runs on into the other: both strips end on the one
  // slanted line between them. Cut off square, each left the outside of the bend open - a wedge of bare ground at every
  // corner made of two pieces, and on a road held up over a culvert a hole 0.9 m deep
  _joinDirs(r) {
    if (!this._endsBy || r.pts.length < 2) return null;
    const hwOf = (o) => (o.cls <= 2 && o.lanes ? Math.max(ROAD_HALF[o.cls], o.lanes * 1.75) : ROAD_HALF[o.cls]);
    const way = (o, s) => { const a = s > 0 ? o.pts[0] : o.pts[o.pts.length - 1], b = s > 0 ? o.pts[1] : o.pts[o.pts.length - 2], de = b[0] - a[0], dn = b[1] - a[1], l = hyp(de, dn) || 1; return [de / l, dn / l]; };   // (away from the point)
    const at = (p, s) => {
      const L = this._endsBy.get(`${Math.round(p[0] * 2)},${Math.round(p[1] * 2)}`); if (!L || L.length !== 4) return null;
      const j = L[0] === r ? 2 : 0, o = L[j], so = L[j + 1];
      if (o === r || !so || Math.abs(hwOf(o) - hwOf(r)) > 0.6 || !!o.dirt !== !!r.dirt) return null;
      const m = way(r, s), w = way(o, so), c = -(m[0] * w[0] + m[1] * w[1]);   // (c: 1 straight on, 0 a square corner)
      if (c < -0.55 || c > 0.9998) return null;
      return s > 0 ? [-w[0], -w[1]] : w;
    };
    return [at(r.pts[0], 1), at(r.pts[r.pts.length - 1], -1)];
  }

  // The earth shoulder each side of a road strip: from the strip's edge, 1.6 m out and down (or up) to the ground,
  // so a road on a low embankment has a slope, not a ledge (roadSurface() gives the physics the same slope).
  // Not where it would reach into a junction or onto another road (ri: this road's index): the raw ground there
  // can stand above the other road's graded surface, and the slope showed as a brown wedge across its lanes.
  _shoulder(g, ri = -1) {
    const P = g.attributes.position.array, n = P.length / 6;
    if (n < 2) return null;
    const pos = [], idx = [], W = 1.6, clash = [];
    for (const side of [0, 1]) {
      const base = pos.length / 3;
      for (let i = 0; i < n; i++) {
        const o = i * 6 + side * 3, q = i * 6 + (1 - side) * 3;
        const ex = P[o], ey = P[o + 1], ez = P[o + 2];
        let dx = ex - P[q], dz = ez - P[q + 2]; const l = hyp(dx, dz) || 1; dx /= l; dz /= l;
        const ox = ex + dx * W, oz = ez + dz * W, gy = this.heightAt(-ox, oz) + 0.03;
        pos.push(ex, ey - 0.005, ez, ox, Math.min(gy, ey - 0.02) + (gy > ey ? (gy - ey) : 0), oz);
        clash.push(this.yard?.(-ox, oz) || this._nearJunction?.(-ox, oz) || this.onRoad(-ox, oz, 0.3, ri) || this.onRoad(-(ex + dx * 0.5), ez + dz * 0.5, 0.1, ri));
      }
      // only where the road and the ground beside it part (a level road needs no slope drawn)
      const drop = (k) => Math.abs(pos[(k * 2) * 3 + 1] - pos[(k * 2 + 1) * 3 + 1]);
      for (let i = 0; i < n - 1; i++) {
        if (drop(base / 2 + i) < 0.12 && drop(base / 2 + i + 1) < 0.12) continue;
        if (clash[side * n + i] || clash[side * n + i + 1]) continue;
        const a = base + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    if (!idx.length) return null;
    // a low bank is bare earth; a tall cut into the hill shows its rock and red earth, a tall fill is held by a grey
    // rubble retaining wall, as on the ghat roads
    const col = new Float32Array(pos.length), E = new THREE.Color(0x5f5644).toArray(), R = new THREE.Color(0x67635a).toArray(), red = this.side ? [0x8f5034, 0x66702f].map((h) => new THREE.Color(h).toArray()) : null, X = new THREE.Color(0x6a5040).toArray();
    for (let k = 0; k < pos.length / 6; k++) {
      const d = pos[k * 6 + 4] - pos[k * 6 + 1], w = Math.min(1, Math.max(0, (Math.abs(d) - 0.8) / 0.6)), T = d > 0 ? X : R;
      for (let c = 0; c < 3; c++) col[k * 6 + c] = col[k * 6 + 3 + c] = E[c] + (T[c] - E[c]) * w;
    }
    // (along the road to Kanichar it's red laterite: drawn with the banks' surface, a piece of its own)
    const idR = []; if (red) { const mine = (k) => this.side.country(-pos[k * 6], pos[k * 6 + 2]); for (let j = 0; j < idx.length; j += 6) { const k = idx[j] >> 1; if (mine(k) && mine(k + 1)) { idR.push(...idx.splice(j, 6)); j -= 6; } } }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    sg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    if (idR.length) {
      const rg = new THREE.BufferGeometry(), c = new Float32Array(pos.length), t = new Float32Array(pos.length / 3 * 2); let u = 0; for (let k = 0; k < pos.length / 6; k++) { if (k) { const d = hyp(pos[k * 6] - pos[k * 6 - 6], pos[k * 6 + 2] - pos[k * 6 - 4]); if (d < 60) u += d; } t[k * 4] = t[k * 4 + 2] = u; t[k * 4 + 1] = 0; t[k * 4 + 3] = W; for (let q = 0; q < 3; q++) { c[k * 6 + q] = red[0][q]; c[k * 6 + 3 + q] = red[0][q] * 0.7 + red[1][q] * 0.3; } }
      rg.setAttribute('color', new THREE.BufferAttribute(c, 3)); rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); rg.setIndex(idR); faceUp(rg); fastNormals(rg); sg.userData.red = rg;
    }
    sg.setIndex(idx); faceUp(sg); fastNormals(sg);
    return sg;
  }

  // (a generator: yields every ~3 ms of work, see _due)
  *_roads(M) {
    this._pv = this._pvq = null;
    const paved = [], dirt = [], white = [], yellow = [], shoulders = [], reds = [];
    const y = (lift) => (e, n) => this.heightAt(e, n) + lift;
    // junctions (points shared by roads): markings stop short of them, as painted lines do
    // (a pause in each of these loops when it's time: the three at once, with a town's few thousand roads, up to 60 ms)
    const seen = new Map(), EB = this._endsBy = new Map();   // (EB: point -> [road, 1 at its start / -1 at its end / 0 passing, ...], for _joinDirs)
    let nq = 0;
    for (const r of this.roads) {
      if ((++nq & 31) === 0 && this._due()) { yield 'tile:roads+junc'; this._ys = performance.now(); }
      if (r.flags & 4 || r.cls > 8) continue;
      const hw = ROAD_HALF[r.cls];
      const last = r.pts.length - 1;
      if (last > 0) r.pts.forEach((p, i) => { const q = `${Math.round(p[0] * 2)},${Math.round(p[1] * 2)}`; if (!EB.has(q)) EB.set(q, []); EB.get(q).push(r, i === 0 ? 1 : i === last ? -1 : 0); });
      for (const [k, mid] of new Map(r.pts.map(([e, n], i) => [`${Math.round(e)},${Math.round(n)}`, i > 0 && i < last]))) { const o = seen.get(k); seen.set(k, o ? [o[0] + 1, Math.max(o[1], hw), o[2] || mid] : [1, hw, mid]); }
    }
    // (and a road ending part-way along another, on no point of it - a T junction drawn that way, or its shared point
    // simplified out of the through road: nothing kept clear of it, and a canal's parapet ran up to the side road's
    // mouth, where a car turning in caught it)
    for (const [ri, r] of this.roads.entries()) {
      if ((++nq & 31) === 0 && this._due()) { yield 'tile:roads+junc'; this._ys = performance.now(); }
      if (r.flags & 4 || r.cls > 8) continue;
      for (const q of [r.pts[0], r.pts[r.pts.length - 1]]) {
        const k = `${Math.round(q[0])},${Math.round(q[1])}`, o = seen.get(k);
        if (!o || o[0] > 1) continue;
        const hwO = this._roadHwAt(q[0], q[1], ri);
        if (hwO > 0) seen.set(k, [2, Math.max(o[1], hwO), true]);
      }
    }
    const JG = new Map();
    for (const [k, [c0, hw, through]] of seen) {
      if ((++nq & 255) === 0 && this._due()) { yield 'tile:roads+junc'; this._ys = performance.now(); }
      if (c0 < 2) continue;
      const c = c0 >= 3 || through ? Math.max(3, c0) : c0;   // (a side road ending on a road passing through: a T junction)
      const [e, n] = k.split(',').map(Number), gk = Math.floor(e / 16) * 1000 + Math.floor(n / 16);
      if (!JG.has(gk)) JG.set(gk, []); JG.get(gk).push(e, n, hw + 2.5, c);
    }
    // (extra: a wider margin; minC: only where that many road ends meet, a real junction rather than one road's
    // two pieces meeting)
    const RL = this.rails?.runs.length ? this.rails : null;
    const nearJ = this._nearJunction = (e, n, extra = 0, minC = 2) => {
      if (RL && RL.near(e, n, 3.6, GROUND)) return true;   // (a railway across it: no kerb, drain or wall there)
      const ge = Math.floor(e / 16), gn = Math.floor(n / 16);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const L = JG.get((ge + a) * 1000 + gn + b); if (!L) continue;
        for (let j = 0; j < L.length; j += 4) if (L[j + 3] >= minC && (L[j] - e) ** 2 + (L[j + 1] - n) ** 2 < (L[j + 2] + extra) ** 2) return true;
      }
      return false;
    };
    // the gap between a dual carriageway's halves by a junction: paved over, level with them (it was bare earth
    // running into the junction past the median's end). (The medians found in a step of their own: with the junctions
    // above, up to 50 ms)
    yield 'tile:roads+med';
    yield* this._mediansSteps(() => { if (!this._due()) return false; this._ys = performance.now(); return true; });
    for (const m of this._medians()) {
      if (!m.fill) continue;
      const c0 = [m.e + m.ne * m.w / 2 - m.ue * 2.1, m.n + m.nn * m.w / 2 - m.un * 2.1], c1 = [m.e + m.ne * m.w / 2 + m.ue * 2.1, m.n + m.nn * m.w / 2 + m.un * 2.1];
      const y = (m.y0 + m.y1) / 2 + 0.07 + (10 - m.cls) * 0.004 - 0.005;
      const gq = this._ribbon([c0, c1], m.w / 2 + 0.25, () => y, 7);
      if (gq) { fastNormals(gq); const n0 = gq.attributes.position.count; gq.setAttribute('junc', new THREE.BufferAttribute(new Float32Array(n0).fill(1), 1)); paved.push(gq); this._paved(gq.attributes.position.array, gq.index?.array); }   // (to walk on as well: no road's own, people crossed it up to the shins in it)
    }
    // wider classes sit a hair higher so junctions don't flicker
    for (const r of this.roads) {
      if (this._due()) { yield 'tile:roads+top'; this._ys = performance.now(); }
      if (r.flags & 4) continue; // tunnels: not drawn on the surface
      const lanes = r.lanes || (r.cls <= 1 ? 4 : r.cls <= 3 ? 2 : r.cls <= 6 ? 2 : 1);
      const hw = r.cls <= 2 && r.lanes ? Math.max(ROAD_HALF[r.cls], lanes * 1.75) : ROAD_HALF[r.cls];
      const lift = r.dirt ? 0.06 : 0.07 + (10 - r.cls) * 0.004;   // (a dirt track always under a paved road it meets)
      // ends cut at the tile border run on a little, so a road crossing the seam at an angle leaves no wedge
      const onEdge = ([e, n]) => e < 0.6 || n < 0.6 || e > TILE - 0.6 || n > TILE - 0.6;
      const run = (a, b) => { const de = a[0] - b[0], dn = a[1] - b[1], l = hyp(de, dn) || 1; return [a[0] + de / l * (hw + 1), a[1] + dn / l * (hw + 1)]; };
      const P = r.pts.length > 1 && (onEdge(r.pts[0]) || onEdge(r.pts[r.pts.length - 1])) ? [...r.pts] : r.pts;
      if (P !== r.pts) { if (onEdge(P[0])) P.unshift(run(P[0], P[1])); if (onEdge(P[P.length - 1])) P.push(run(P[P.length - 1], P[P.length - 2])); }
      // the road's own graded surface (its deck on a bridge), the ground where it has none (beyond a tile-edge cut);
      // inside or by a more important road's strip, as _laid has it
      const ri = this.roads.indexOf(r);
      // (the run-on past the edge carries the grade on from the profile's end, not held at the edge's level: a road
      // climbing at 14-21 % across the edge at a slant had a flat lip 0.26 m off the next tile's strip beside it)
      const S = r.surf, runOn = (e, n) => {
        // (only out past the edge: a hairpin back within 15 m of where it came in was pulled down 3 m by the grade it came in at)
        if (P === r.pts || !S || S.P.length < 2 || !onEdge([e, n])) return 0;
        const L = S.P.length, end = hyp(e - S.P[0][0], n - S.P[0][1]) < hyp(e - S.P[L - 1][0], n - S.P[L - 1][1]) ? [0, 1] : [L - 1, L - 2];
        const a = S.P[end[0]], b = S.P[end[1]], de = a[0] - b[0], dn = a[1] - b[1], l = hyp(de, dn) || 1;
        // (only at that end: a road that curves back from the edge had the grade carried on over a stretch 150 m down it,
        // a slab 2 m up in the air)
        if (!onEdge(a) || hyp(e - a[0], n - a[1]) > hw * 2 + 3) return 0;
        const out = ((e - a[0]) * de + (n - a[1]) * dn) / l;   // (how far past that end, along the road)
        return out > 0 ? Math.max(-0.3, Math.min(0.3, (S.y[end[0]] - S.y[end[1]]) / l)) * out : 0;
      };
      // (ce, cn: the road's middle there, for a point at the strip's edge. A row lies level with it: read at the edge
      // itself, inside a hairpin, that was the other arm's level, the whole strip tilted and lifted up to 0.5 m)
      const ys = (extra) => Object.assign((e, n, ce = e, cn = n) => {
        const v = this._surfAt(r, ce, cn);
        return this._laid(e, n, ri, (v > -1e9 ? v + runOn(ce, cn) : this.heightAt(e, n)) + lift) + extra;
      }, { exact: (e, n) => this._surfAt(r, e, n) > -1e9 });
      // (a point every 2.5 m within 12 m of its junctions and ends, 8 m elsewhere: a side road is held level across
      // the road it joins, then eases into its grade, and drawn straight from the junction to a point 8 m off the strip
      // ran through that bend 0.28 m above it - the wheels dropped off it at the main road's edge)
      // (and by a more important road's strip, where it's eased to that road's level: crossing one without a shared point,
      // its rows 8 m apart, one inside the other's strip and the next well out, joined by a straight line across the edge
      // - a step of 0.19 m where it left a main road climbing at 15 %)
      const F = this._over(ri), G = 25;
      if (this._due()) { yield 'tile:roads+over'; this._ys = performance.now(); }
      const byMain = (e, n) => {
        for (let a = Math.floor((e - 17) / G); a <= Math.floor((e + 17) / G); a++) for (let b = Math.floor((n - 17) / G); b <= Math.floor((n + 17) / G); b++) {
          const L = F.get(a * 1000 + b); if (!L) continue;
          for (let j = 0; j < L.length; j += 8) {
            const ax = L[j], az = L[j + 1], dx = L[j + 2] - ax, dz = L[j + 3] - az, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((e - ax) * dx + (n - az) * dz) / l2));
            if (hyp(ax + dx * t - e, az + dz * t - n) < L[j + 6] + hw + 5) return true;
          }
        }
        return false;
      };
      // (the points of its graded level between two of the map's where the slope changes by 2 % and more: see _gradeRoads)
      let knees = null;
      if (S && S.at) for (let i = 1, i0 = 0; i < S.P.length; i++) {
        if (S.at[i] < 0) continue;
        for (let q = i0 + 1; q < i; q++) {
          const h1 = hyp(S.P[q][0] - S.P[q - 1][0], S.P[q][1] - S.P[q - 1][1]) || 1, h2 = hyp(S.P[q + 1][0] - S.P[q][0], S.P[q + 1][1] - S.P[q][1]) || 1;
          if (Math.abs((S.y[q + 1] - S.y[q]) / h2 - (S.y[q] - S.y[q - 1]) / h1) < 0.02) continue;
          // (by the number of the map's point after it: by the two points themselves, 45.8 and 45.79999999999999, one in a
          // hundred was not found)
          const A = S.P[i0], k = S.at[i]; knees ||= new Map(); let L = knees.get(k); if (!L) knees.set(k, L = []); L.push([hyp(S.P[q][0] - A[0], S.P[q][1] - A[1]), S.P[q]]);
        }
        i0 = i;
      }
      const jn = (q) => (seen.get(`${Math.round(q[0])},${Math.round(q[1])}`)?.[0] || 0) >= 2, Q = [P[0]];
      for (let i = 1; i < P.length; i++) {
        if ((i & 15) === 15 && this._due()) { yield 'tile:roads+pts'; this._ys = performance.now(); }
        const a = P[i - 1], b = P[i], L = hyp(b[0] - a[0], b[1] - a[1]), ja = i === 1 || jn(a), jb = i === P.length - 1 || jn(b);
        // (and wherever its grade bends: rows 8 m apart cut the corner, the strip up to 0.4 m under the road's own level)
        if (L > 3) {
          const k = Math.ceil(L / 2.5), at = [];
          for (let q = 1; q < k; q++) { const d = L * q / k, pt = [a[0] + (b[0] - a[0]) * q / k, a[1] + (b[1] - a[1]) * q / k]; if ((ja && d <= 12) || (jb && L - d <= 12) || (F.size && byMain(...pt))) at.push([d, pt]); }
          const kn = knees?.get(P[0] === r.pts[0] ? i : i - 1); if (kn) for (const [d, pt] of kn) if (!at.some((o) => Math.abs(o[0] - d) < 0.6)) at.push([d, pt]);
          if (kn) at.sort((x, y) => x[0] - y[0]);
          for (const [, pt] of at) Q.push(pt);
        }
        Q.push(b);
      }
      const rows = [];
      const g = yield* this._ribbonSteps(Q, hw, ys(0), 7, rows, this._joinDirs(r)?.map((q, i) => (P === r.pts || P[i ? P.length - 1 : 0] === r.pts[i ? r.pts.length - 1 : 0] ? q : null)) || null);   // (an end run on past the tile's edge has none)
      if (!g) continue;
      // (what the wheels drive on: see _drawnAt. And where it runs on past the edge, which way: the next tile's own strip
      // rules there, where it has one - see roadSurface)
      const outAt = (a, b) => { const de = a[0] - b[0], dn = a[1] - b[1], l = hyp(de, dn) || 1; return [a[0], a[1], de / l, dn / l]; };
      r.drawn = { rows, hw, runOn: P === r.pts ? null : [onEdge(r.pts[0]) && outAt(r.pts[0], r.pts[1]), onEdge(r.pts[r.pts.length - 1]) && outAt(r.pts[r.pts.length - 1], r.pts[r.pts.length - 2])].filter(Boolean) };
      fastNormals(g);
      if (!r.dirt) {
        // in a junction the strips overlap: no ragged edge or verge dust there (it would show on the other road)
        const Pp = g.attributes.position, J = new Float32Array(Pp.count);
        for (let i = 0; i < Pp.count; i++) J[i] = nearJ(-Pp.getX(i), Pp.getZ(i)) ? 1 : 0;   // (its own copy: the tile's may be cleared meanwhile)
        g.setAttribute('junc', new THREE.BufferAttribute(J, 1));
      }
      (r.dirt ? dirt : paved).push(g);
      if (this._due()) { yield 'tile:roads+sh'; this._ys = performance.now(); }
      const sk = r.deck ? null : this._shoulder(g, this.roads.indexOf(r));  // (a road with a bridge: its approaches are banked up instead)
      if (sk) { const rg = sk.userData.red; if (rg) { reds.push(rg); this._paved(rg.attributes.position.array, rg.index.array); } if (sk.index.count) { shoulders.push(sk); this._paved(sk.attributes.position.array, sk.index?.array); } }
      if (r.dirt || r.cls > 4) continue;  // village and town lanes carry no paint
      // markings: dashed white centre line (Indian roads), solid edge lines on the main roads
      if (this._due()) { yield 'tile:roads+cl'; this._ys = performance.now(); }
      this._mark = [r, this.roads.indexOf(r), true]; const cl = yield* this._dashSteps(r.pts, 0, 0.08, 3, 6, ys(0.012)); this._mark[2] = false;
      if (cl) white.push(cl);
      if (r.cls <= 3) for (const pts of this.side ? this.side.lined(r.pts) : [r.pts]) for (const side of [1, -1]) { if (this._due()) { yield 'tile:roads+edge'; this._ys = performance.now(); } const e = yield* this._dashSteps(pts, side * (hw - 0.35), 0.08, 0, 0, ys(0.012)); if (e) (r.cls <= 1 ? yellow : white).push(e); }
      if (this.side) for (const pts of this.side.solidLine(r.pts)) { const e = yield* this._dashSteps(pts, 0, 0.08, 0, 0, ys(0.013)); if (e) white.push(e); }   // (unbroken in the bends: places/Wayside.js)
    }
    this._mark = null;
    this._junctions = [...seen].filter(([, [c]]) => c >= 3).map(([k, [c, hw]]) => { const [e, n] = k.split(',').map(Number); return { e, n, c, r: hw + 2.5 }; });
    // (each kind merged in steps: the whole tile's roads in one merge took up to a ninth of a second)
    const out = [], due = () => { if (!this._due()) return false; this._ys = performance.now(); return true; };
    const kinds = [[paved, M.klRoad || M.road, 'roads'], [dirt, M.klDirtRoad || M.dirt, 'tracks'], [shoulders, M.klShoulder || M.klDirtRoad || M.dirt, 'shoulders'], [reds, M.klSkin || M.dirt, 'shouldersRed'], 'bridges', [white, M.klLineWhite, 'lines'], [yellow, M.klLineYellow, 'linesY']];
    for (const k of kinds) {
      if (this._due()) { yield 'tile:roads+merge'; this._ys = performance.now(); }
      if (k === 'bridges') { const br = this._bridges(); if (br) { const m = new THREE.Mesh(br, M.klBridge || M.klKerb); m.name = 'bridges'; m.castShadow = true; m.receiveShadow = true; out.push(m); } continue; }
      const [list, mat, name] = k;
      if (!list.length) continue;
      const gg = yield* mergeSteps(list, due);
      if (!gg) continue;
      const m = new THREE.Mesh(gg, mat); m.receiveShadow = true; m.name = name; out.push(m);
    }
    return out;
  }

  // ------------------------------------------------------------------------------------------ street edge
  // The flat pieces of a finished square of kerbs, footpaths, ramps, drain covers and shoulders (P: their corners, metres
  // west and north of the tile's corner; ix: which three make a triangle): what one on foot stands on there (paveAt). They
  // were only drawn: everybody on a pavement stood in it to the ankles, on a slope to the shins
  // (those standing above the bare ground only: most of the earth shoulders lie on it)
  _paved(P, ix) {
    const S = (this._pvq ||= new Floats());
    for (let k = 0, N = ix ? ix.length : P.length / 3; k + 2 < N; k += 3) {
      const a = (ix ? ix[k] : k) * 3, b = (ix ? ix[k + 1] : k + 1) * 3, d = (ix ? ix[k + 2] : k + 2) * 3;
      const ax = P[a], ay = P[a + 1], az = P[a + 2], ux = P[b] - ax, uy = P[b + 1] - ay, uz = P[b + 2] - az, vx = P[d] - ax, vy = P[d + 1] - ay, vz = P[d + 2] - az;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.sqrt(nx * nx + ny * ny + nz * nz);
      if (Math.abs(ny) < l * 0.82 || l < 0.12) continue;   // (upright, or a post's top)
      if (ay + (uy + vy) / 3 < this.heightAt(-(ax + (ux + vx) / 3), az + (uz + vz) / 3) + 0.04) continue;
      const Q = S.room(9), m = S.n; for (let c = 0; c < 3; c++) { Q[m + c] = P[a + c]; Q[m + 3 + c] = P[b + c]; Q[m + 6 + c] = P[d + c]; } S.n = m + 9;
    }
  }
  // all of them in: kept as whole numbers (3 cm across, the height finer than 1 cm) and by 5 m squares - a dense town's
  // tile has 150 000, as floats and lists 9 MB
  *_paveDone() {
    const S = this._pvq; this._pvq = null; this._pv = null; if (!S?.n) return;
    const Q = S.a, n = S.n / 9, W = Math.ceil((TILE + 20) / 5), q = new Uint16Array(n * 9), at = new Uint32Array(W * W + 1), K = 65535 / (TILE + 20), cl = (v) => (v < 0 ? 0 : v > 65535 ? 65535 : v);
    let y0 = Infinity, y1 = -Infinity; for (let i = 1; i < n * 9; i += 3) { if (Q[i] < y0) y0 = Q[i]; if (Q[i] > y1) y1 = Q[i]; }
    const ky = 65535 / Math.max(1, y1 - y0), box = (i, f) => { const a = i * 9, x0 = Math.min(q[a], q[a + 3], q[a + 6]), x1 = Math.max(q[a], q[a + 3], q[a + 6]), z0 = Math.min(q[a + 2], q[a + 5], q[a + 8]), z1 = Math.max(q[a + 2], q[a + 5], q[a + 8]), C = 5 * K; for (let x = (x0 / C) | 0; x <= x1 / C; x++) for (let z = (z0 / C) | 0; z <= z1 / C; z++) if (x < W && z < W) f(x * W + z); };
    for (let i = 0; i < n; i++) {
      const a = i * 9; for (let c = 0; c < 9; c += 3) { q[a + c] = cl(Math.round((10 - Q[a + c]) * K)); q[a + c + 1] = cl(Math.round((Q[a + c + 1] - y0) * ky)); q[a + c + 2] = cl(Math.round((Q[a + c + 2] + 10) * K)); }
      box(i, (c) => { at[c + 1]++; }); if ((i & 8191) === 8191 && this._due()) { yield 'street:pave'; this._ys = performance.now(); }
    }
    for (let c = 0; c < W * W; c++) at[c + 1] += at[c];
    const ref = new Uint32Array(at[W * W]), put = at.slice(0, W * W);
    for (let i = 0; i < n; i++) { box(i, (c) => { ref[put[c]++] = i; }); if ((i & 16383) === 16383 && this._due()) { yield 'street:pave'; this._ys = performance.now(); } }
    this._pv = { q, at, ref, W, K, y0, ky, n };
  }
  // the highest of them at (e, n) that's no higher than `top`, or -Infinity where there's none
  paveAt(e, n, top = Infinity) {
    const S = this._pv; if (!S) return -Infinity;
    const cx = Math.floor((e + 10) / 5), cz = Math.floor((n + 10) / 5); if (cx < 0 || cz < 0 || cx >= S.W || cz >= S.W) return -Infinity;
    const c = cx * S.W + cz, Q = S.q, x = (e + 10) * S.K, z = (n + 10) * S.K; let best = -Infinity;
    for (let r = S.at[c]; r < S.at[c + 1]; r++) {
      const k = S.ref[r] * 9, x1 = Q[k], z1 = Q[k + 2], x2 = Q[k + 3] - x1, z2 = Q[k + 5] - z1, x3 = Q[k + 6] - x1, z3 = Q[k + 8] - z1, D = x2 * z3 - x3 * z2; if (D === 0) continue;
      const u = ((x - x1) * z3 - (z - z1) * x3) / D, v = ((z - z1) * x2 - (x - x1) * z2) / D; if (u < -0.02 || v < -0.02 || u + v > 1.02) continue;
      const y = S.y0 + (Q[k + 1] + (Q[k + 4] - Q[k + 1]) * u + (Q[k + 7] - Q[k + 1]) * v) / S.ky; if (y > best && y <= top) best = y;
    }
    return best;
  }

  // Town streets: a concrete kerb with the open roadside drain behind it (slab-covered in stretches) and, on the
  // commercial stretches, a raised footpath; zebra crossings at the busy junctions, painted speed breakers (which
  // vehicles feel: bumpAt / bumpAhead), and iron manhole covers in the carriageway.
  // (generators: they yield partway through, so a tile's build can be spread over frames)
  *_street(M, opts) {
    this._medians();   // (the medians are ground for the physics too)
    if (!M.klKerb) return [];
    let s = (this.tx * 3571 ^ this.tz * 7919 ^ 0x5bd1) >>> 0;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const TOWN = new Set([C.town, C.commercial, C.industrial, C.building]);
    const nj = this._nearJunction || (() => false);
    const builtUp = (e, n, ne, nn, hw) => [1, -1].some((sd) => { const c = this.classAt(e + ne * (hw + 1.3) * sd, n + nn * (hw + 1.3) * sd); return TOWN.has(c) || [3, 9, 16].some((o) => this.classAt(e + ne * (hw + o) * sd, n + nn * (hw + o) * sd) === C.building); });
    // (in 250 m squares, 64 a tile: in 500 m ones a town's square of kerbs was made a mesh in one go, 150 ms, a frame of
    // its own as you drove into it)
    const chunkOf = (e, n) => Math.min(7, Math.max(0, Math.floor(e / 250))) + 8 * Math.min(7, Math.max(0, Math.floor(n / 250)));
    const inTileM = ([e, n]) => e > 0 && n > 0 && e < TILE && n < TILE;
    const kerb = [], zebra = [], bumps = [], holes = [];
    for (let c = 0; c < 64; c++) kerb.push({ p: new Floats(), c: new Floats() });
    const quad = (K, a, b, c2, d, col, col2 = col) => {
      // a-b at the start of the segment, d-c at the end (a/d inner, b/c outer)
      quadTo(K, a, b, c2, d, col, col2);
    };
    this.bumps = [];
    for (const [ri, r] of this.roads.entries()) {
      if (this._due()) { yield 'tile:street+'; this._ys = performance.now(); }
      // (the highways get only their bridge parapets here)
      if ((r.cls < 2 && !r.deck) || r.cls > 7 || r.dirt || r.flags & 4 || r.pts.length < 2) continue;
      const bridge = !!(r.flags & 2), deckOnly = r.cls < 2;
      const hw = r.cls <= 2 && r.lanes ? Math.max(ROAD_HALF[r.cls], r.lanes * 1.75) : ROAD_HALF[r.cls];
      const lift = 0.07 + (10 - r.cls) * 0.004;
      // the line, every ~3 m
      const P = [];
      for (let i = 0; i < r.pts.length; i++) {
        if (i) { const [ae, an] = r.pts[i - 1], [be, bn] = r.pts[i], k = Math.ceil(hyp(be - ae, bn - an) / 3); for (let j = 1; j < k; j++) P.push([ae + (be - ae) * j / k, an + (bn - an) * j / k]); }
        P.push(r.pts[i]);
      }
      const N = P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], de = b[0] - a[0], dn = b[1] - a[1], l = hyp(de, dn) || 1; return [-dn / l, de / l, de / l, dn / l]; });
      const inTile = ([e, n]) => e > 0.5 && n > 0.5 && e < TILE - 0.5 && n < TILE - 0.5;
      // --- kerb, drain, footpath on both sides
      const striped = r.cls <= 3;
      for (const side of [1, -1]) {
        let cover = rnd() < 0.7, runLeft = 6 + rnd() * 20;
        const prof = (i) => {
          const e = P[i][0], n = P[i][1], ne = N[i][0] * side, nn = N[i][1] * side, te = N[i][2], tn = N[i][3];   // (ne, nn: out from the road, this side)
          const c0 = this.classAt(e + ne * (hw + 1.3), n + nn * (hw + 1.3)), onWater = c0 === C.water || c0 === C.sea;
          // built-up: tagged town land, or buildings close beside the road (most of Kerala's streets are untagged)
          let town = !onWater && TOWN.has(c0);
          if (!onWater) for (let q = 0; q < 4 && !town; q++) { const o = hw + (q === 0 ? 3 : q === 1 ? 8 : q === 2 ? 14 : 20), x = e + ne * o, z = n + nn * o; town = this.classAt(x - te * 5, z - tn * 5) === C.building || this.classAt(x + te * 5, z + tn * 5) === C.building; }
          if (town && this.side?.country(e, n)) town = false;   // (no kerb and no footpath out on the road to Kanichar)
          const shop = town && (this.classAt(e + ne * (hw + 2.6), n + nn * (hw + 2.6)) === C.building || c0 === C.commercial);
          // beside a canal, backwater or river (or on a bridge): a side wall with a parapet instead
          let wet = false;
          for (let o = 2.5; o < 9 && !wet; o += o < 5 ? 2.5 : 3) { const c = this.classAt(e + ne * (hw + o), n + nn * (hw + o)); wet = c === C.water || c === C.sea; }
          const water = bridge || wet;
          const sf = this._surfAt(r, e, n);   // (the road's own surface where it has one: the kerb sits on its edge)
          let y0 = (sf > -1e9 ? sf : Math.max(this.heightAt(e + ne * hw, n + nn * hw), this.heightAt(e + ne * (hw + 0.9), n + nn * (hw + 0.9)))) + lift;
          if (water) y0 = Math.max(this.roadSurface(e + ne * (hw - 0.3), n + nn * (hw - 0.3)), bridge ? -Infinity : y0);
          // (the median side of a dual carriageway: the median is drawn there instead)
          const med = this._medianAt(e + ne * (hw + 0.6), n + nn * (hw + 0.6)) > -1e9;
          return { e, n, ne, nn, y0, town: !med && town && !water && r.cls <= 6, shop: !med && shop && r.cls <= 5, water: !med && water, wet: !med && wet, med };
        };
        // (o metres out from a row's middle)
        const xo = (Q, o) => Q.e + Q.ne * o, zo = (Q, o) => Q.n + Q.nn * o;
        let A = prof(0);
        for (let i = 1; i < P.length; i++) {
          // (a pause every few points when it's time: one long road's two sides in one go took up to a sixth of a second)
          if ((i & 3) === 0 && this._due()) { yield 'tile:street+'; this._ys = performance.now(); }
          const B = prof(i);
          const mid = [(P[i][0] + P[i - 1][0]) / 2, (P[i][1] + P[i - 1][1]) / 2];
          if ((runLeft -= 3) < 0) { cover = !cover; runLeft = cover ? 12 + rnd() * 30 : 3 + rnd() * 8; }   // (mostly slabbed over in town)
          if (deckOnly && !(A.water && B.water) || this.yard?.(mid[0], mid[1]) || this.yard?.((xo(A, hw + 1.2) + xo(B, hw + 1.2)) / 2, (zo(A, hw + 1.2) + zo(B, hw + 1.2)) / 2) || this.sta?.autos.length && this.sta.inRow(xo(B, hw + 0.6), zo(B, hw + 0.6)) || this.lanes.length && laneNear(this.lanes, xo(B, hw + 0.6), zo(B, hw + 0.6), 2)) { A = B; continue; }
          if (A.town && B.town && inTile(mid) && !nj(mid[0], mid[1]) && !nj(xo(A, hw + 0.5), zo(A, hw + 0.5)) && !nj(xo(B, hw + 0.5), zo(B, hw + 0.5))
            && !this.onRoad(xo(A, hw + 0.4), zo(A, hw + 0.4), 0.2, ri) && !this.onRoad(xo(B, hw + 0.4), zo(B, hw + 0.4), 0.2, ri)) {
            const K = kerb[chunkOf(mid[0], mid[1])];
            const j = 0.9 + rnd() * 0.12, seg = (i & 1) === 0;
            const conc = [0.3 * j, 0.29 * j, 0.26 * j], grime = [0.16 * j, 0.16 * j, 0.13 * j];
            const face = striped && B.shop ? (seg ? [0.62, 0.62, 0.58] : [0.025, 0.025, 0.025]) : conc;
            const edge = (o0, h0, o1, h1, c0, c1) => stripTo(K, A, B, o0 - 0.25, h0, o1 - 0.25, h1, c0, c1 || c0);
            edge(hw - 0.02, -0.06, hw - 0.02, 0.16, grime, face);               // kerb face
            edge(hw - 0.02, 0.16, hw + 0.2, 0.16, conc);                        // kerb top
            if (cover) edge(hw + 0.2, 0.16, hw + 0.75, 0.17, [0.24 * j, 0.235 * j, 0.21 * j]); // slabs over the drain
            else {
              edge(hw + 0.2, 0.16, hw + 0.2, -0.04, conc, [0.07, 0.08, 0.06]);  // drain: inner wall
              edge(hw + 0.2, -0.04, hw + 0.75, -0.04, [0.05, 0.06, 0.045]);       // water / silt
              edge(hw + 0.75, -0.04, hw + 0.75, 0.17, [0.07, 0.08, 0.06], conc); // outer wall
            }
            if (B.shop && A.shop) {
              edge(hw + 0.75, 0.17, hw + 2.2, 0.2, [0.26 * j, 0.25 * j, 0.22 * j]); // footpath slabs
              edge(hw + 2.2, 0.2, hw + 2.2, -0.35, conc, grime);
            } else edge(hw + 0.75, 0.17, hw + 0.95, -0.35, conc, grime);
          } else if (!r.steel && A.water && B.water && inTile(mid) && !nj(mid[0], mid[1], 4.5) && !nj(xo(A, hw), zo(A, hw), 4.5) && !nj(xo(B, hw), zo(B, hw), 4.5) && Number.isFinite(A.y0) && Number.isFinite(B.y0)
            && !this.onRoad(xo(A, hw), zo(A, hw), 0.6, ri) && !this.onRoad(xo(B, hw), zo(B, hw), 0.6, ri) && !this.onRoad((xo(A, hw) + xo(B, hw)) / 2, (zo(A, hw) + zo(B, hw)) / 2, 0.6, ri)) {
            // canal side / bridge: a whitewashed parapet on a granite side wall going down to the water; solid (it stops
            // short of a junction's corner: room for a car to turn)
            const K = kerb[chunkOf(...mid)];
            const j = 0.9 + rnd() * 0.12, band = bridge && (i & 1) === 0;
            const white = [0.5 * j, 0.5 * j, 0.47 * j], grime = [0.2 * j, 0.21 * j, 0.18 * j], stone = [0.17 * j, 0.15 * j, 0.12 * j];
            const edge = (o0, h0, o1, h1, c0, c1) => stripTo(K, A, B, o0, h0, o1, h1, c0, c1 || c0);
            // (standing just off the carriageway's edge: its road face on the edge, not on the road)
            edge(hw, -0.08, hw, 0.62, grime, band ? [0.03, 0.03, 0.03] : white);                 // parapet, road face
            edge(hw, 0.62, hw + 0.28, 0.62, white);                                             // coping
            edge(hw + 0.28, 0.62, hw + 0.28, -0.1, white, grime);                               // outer face
            if (A.wet || B.wet || !bridge) edge(hw + 0.28, -0.1, hw + 0.42, -2.6, stone, [0.08, 0.09, 0.07]); // side wall down to the water
            const a = [xo(A, hw + 0.14), zo(A, hw + 0.14)], b = [xo(B, hw + 0.14), zo(B, hw + 0.14)], de = b[0] - a[0], dn = b[1] - a[1], L = hyp(de, dn) || 1, ang = Math.atan2(-de / L, dn / L);
            this.colliders.push({ cx: -(this.E0 + (a[0] + b[0]) / 2), cz: this.N0 + (a[1] + b[1]) / 2, hx: 0.16, hz: Math.max(0.2, L / 2 - 0.05), cos: Math.cos(ang), sin: Math.sin(ang), angle: ang, h: Math.max(A.y0, B.y0) + 0.62, kind: 'barrier', minX: Infinity, maxX: 0, minZ: 0, maxZ: 0, _q: 0 });
          } else if (!A.med && !B.med && !A.town && !B.town && !A.water && !B.water && !bridge && r.cls <= 7 && inTile(mid) && !nj(mid[0], mid[1])
            && !this.onRoad(xo(A, hw + 0.5), zo(A, hw + 0.5), 0.2, ri) && !this.onRoad(xo(B, hw + 0.5), zo(B, hw + 0.5), 0.2, ri)) {
            // country road: a dusty earth shoulder along the edge, easing down into a grassy verge (broken where
            // gates and lanes cross)
            const K = kerb[chunkOf(...mid)];
            const j = 0.9 + rnd() * 0.12, grav = [0.17 * j, 0.125 * j, 0.085 * j], gravD = [0.14 * j, 0.11 * j, 0.08 * j], grass = [0.11 * j, 0.15 * j, 0.06 * j];   // (dusty laterite, as the tar's edge breaks into the verge)
            const edge = (o0, h0, o1, h1, c0, c1) => stripTo(K, A, B, o0, h0, o1, h1, c0, c1 || c0);
            if (!this.side?.country(mid[0], mid[1])) {   // (on the road to Kanichar it's red laterite: places/Wayside.js)
              edge(hw - 0.06, -0.02, hw + 0.7, -0.05, gravD, grav);                // earth shoulder
              edge(hw + 0.7, -0.05, hw + 1.25, -0.22, grav, grass);                // down into the grass verge
            }
            // up in the hills, above a drop: a guard post every ~6 m, banded black and white
            if ((i & 1) === 0 && A.y0 > 150 && this.heightAt(xo(A, hw + 3.5), zo(A, hw + 3.5)) < A.y0 - 1.6) {
              const pe = xo(A, hw + 0.95), pn = zo(A, hw + 0.95), y = A.y0 - 0.1, w = 0.08, bands = [[0, 0.2, 1], [0.2, 0.4, 0], [0.4, 0.6, 1], [0.6, 0.8, 0]];
              for (const [h0, h1, wh] of bands) {
                const c = wh ? [0.62, 0.62, 0.6] : [0.03, 0.03, 0.03];
                for (const [a, b] of [[[-w, -w], [w, -w]], [[w, -w], [w, w]], [[w, w], [-w, w]], [[-w, w], [-w, -w]]])
                  quad(K, [-(pe + a[0]), y + h0, pn + a[1]], [-(pe + a[0]), y + h1, pn + a[1]], [-(pe + b[0]), y + h1, pn + b[1]], [-(pe + b[0]), y + h0, pn + b[1]], c);
              }
              quad(K, [-(pe - w), y + 0.8, pn - w], [-(pe - w), y + 0.8, pn + w], [-(pe + w), y + 0.8, pn + w], [-(pe + w), y + 0.8, pn - w], [0.62, 0.62, 0.6]);
            }
          }
          A = B;
        }
      }
      if (bridge || deckOnly || r.cls > 6) continue;
      // --- zebra crossings just short of the busy junctions (main roads in town)
      const stripes = (ce, cn, ue, un) => {
        const y = (e, n) => this.heightAt(e, n) + lift + 0.012;
        for (let o = -hw + 0.6; o <= hw - 0.5; o += 1.1) {
          const se = ce - un * o, sn = cn + ue * o;
          const g = this._ribbon([[se - ue * 1.6, sn - un * 1.6], [se + ue * 1.6, sn + un * 1.6]], 0.28, y, 1e9);
          if (g) { fastNormals(g); zebra.push(g); }
        }
        (this.crossings || (this.crossings = [])).push({ x: -(this.E0 + ce), z: this.N0 + cn, fx: -ue, fz: un, hw });
      };
      // (and where Peravoor's main street really has them: places/Bazaar.js)
      if (r.cls <= 4 && this.baz) for (const s0 of this.baz.zebras) { const [pe, pn] = this.baz.point(s0); let b = null; for (let i = 1; i < r.pts.length; i++) { const [ae, an] = r.pts[i - 1], L = hyp(r.pts[i][0] - ae, r.pts[i][1] - an) || 1, ue = (r.pts[i][0] - ae) / L, un = (r.pts[i][1] - an) / L, t = Math.max(0, Math.min(L, (pe - ae) * ue + (pn - an) * un)), e = ae + ue * t, n = an + un * t, d = hyp(pe - e, pn - n); if (!b || d < b.d) b = { d, e, n, ue, un }; } if (b.d < 2.5 && inTile([b.e, b.n])) stripes(b.e, b.n, b.ue, b.un); }
      if (r.cls <= 4) for (const J of this._junctions || []) {
        if (J.c < 3) continue;
        if (this._due()) { yield 'tile:street+'; this._ys = performance.now(); }
        const i = r.pts.findIndex(([e, n]) => Math.abs(e - J.e) < 1 && Math.abs(n - J.n) < 1);
        if (i < 0) continue;
        for (const dir of [-1, 1]) {
          const k = i + dir;
          if (k < 0 || k >= r.pts.length || rnd() < 0.35) continue;
          const [je, jn] = r.pts[i], [ke, kn] = r.pts[k], L = hyp(ke - je, kn - jn);
          const D = J.r + 2.2;
          if (L < D + 3) continue;
          const ue = (ke - je) / L, un = (kn - jn) / L, ce = je + ue * D, cn = jn + un * D;
          if (!inTile([ce, cn]) || !builtUp(ce, cn, -un, ue, hw)) continue;
          stripes(ce, cn, ue, un);
        }
      }
      // --- speed breakers in town, and manholes
      let acc = 60 + rnd() * 250, accM = 20 + rnd() * 80;
      for (let i = 1; i < r.pts.length; i++) {
        const [ae, an] = r.pts[i - 1], [be, bn] = r.pts[i], L = hyp(be - ae, bn - an);
        if (L < 0.01) continue;
        if (this._due()) { yield 'tile:street+'; this._ys = performance.now(); }
        const ue = (be - ae) / L, un = (bn - an) / L;
        for (; accM < L; accM += 50 + rnd() * 90) {
          const o = (rnd() < 0.5 ? -1 : 1) * hw * (0.25 + rnd() * 0.3), e = ae + ue * accM - un * o, n = an + un * accM + ue * o;
          if (inTile([e, n]) && builtUp(e, n, -un, ue, hw)) holes.push([-e, this.heightAt(e, n) + lift + 0.008, n, rnd() * 6]);
        }
        accM -= L;
        if (r.cls < 3) continue;
        for (; acc < L; acc += 180 + rnd() * 320) {
          const e = ae + ue * acc, n = an + un * acc;
          if (!inTile([e, n]) || nj(e, n) || this.yard?.(e, n) || !builtUp(e, n, -un, ue, hw)) continue;
          bumps.push(this._breaker(e, n, ue, un, hw, lift));
          this.bumps.push({ x: -(this.E0 + e), z: this.N0 + n, fx: -ue, fz: un, hw });
        }
        acc -= L;
      }
    }
    // (out in the country a river or a stream has no walls: an earth bank down into the water, grass over it, boulders along its foot and in the stream)
    const TOWNY = new Set([C.town, C.commercial, C.industrial, C.building]), country = (e, n, oe, on) => { for (const o of [1.5, 5, 9]) { if (TOWNY.has(this.classAt(e + oe * o, n + on * o)) || this.onRoad(e + oe * o, n + on * o, 0.8)) return false; } return true; };
    let rs = (this.tx * 40503 ^ this.tz * 73856093) >>> 0; const rr = () => ((rs = (rs * 1664525 + 1013904223) >>> 0) / 4294967296), SOIL = [0.105, 0.135, 0.05], WET = [0.15, 0.115, 0.075], DEEP = [0.085, 0.075, 0.055];
    // A, B: the water's edge at either end of a piece, (oe, on): outwards from it; wa, wb: the water there
    const earthBank = (K, A, B, [ae, an], [be, bn], wa, wb) => {
      const o = (P, e, n, d, y) => [-(P[0] + e * d), y, P[1] + n * d], ga = Math.max(this.heightAt(A[0] + ae * 1.35, A[1] + an * 1.35), wa + 0.25) - 0.05, gb = Math.max(this.heightAt(B[0] + be * 1.35, B[1] + bn * 1.35), wb + 0.25) - 0.05;
      const a0 = o(A, ae, an, -1.05, wa - 0.6), b0 = o(B, be, bn, -1.05, wb - 0.6), a1 = o(A, ae, an, -0.1, wa + 0.1), b1 = o(B, be, bn, -0.1, wb + 0.1), a2 = o(A, ae, an, 1.35, ga), b2 = o(B, be, bn, 1.35, gb);
      quad(K, a0, a1, b1, b0, DEEP, WET); quad(K, b0, b1, a1, a0, DEEP, WET); quad(K, a1, a2, b2, b1, WET, SOIL); quad(K, b1, b2, a2, a1, WET, SOIL);
    };
    const boulder = (K, e, n, y, r) => {   // (a round one, lying in the bank or the stream: three rings of seven, each corner a little in or out, darker where it's wet)
      const v = 0.095 + rr() * 0.1, k = 7, a0 = rr() * 6.28, sq = 0.7 + rr() * 0.3, h = r * (0.55 + rr() * 0.3), J = Array.from({ length: k * 3 }, () => 0.86 + rr() * 0.28), G3 = [[1, -0.4, 0.45], [0.98, 0.28, 0.85], [0.62, 0.8, 1]], at = (q, i) => { const a = a0 + (i % k) / k * 6.2832, [f, u] = G3[q], R = r * f * J[q * k + i % k]; return [-(e + Math.cos(a) * R), y + h * u, n + Math.sin(a) * R * sq]; }, top = [-e, y + h, n], col = (q) => { const g = v * (q < 0 ? 1.08 : G3[q][2]); return [g, g * 0.97, g * 0.89]; }, put = (p, q) => { K.p.push3(...p); K.c.push3(...col(q)); };
      for (let i = 0; i < k; i++) { for (let q = 0; q < 2; q++) { const A = at(q, i), B = at(q, i + 1), C2 = at(q + 1, i + 1), D = at(q + 1, i); put(A, q); put(C2, q + 1); put(B, q); put(A, q); put(D, q + 1); put(C2, q + 1); } put(top, -1); put(at(2, i + 1), 2); put(at(2, i), 2); } };
    // --- canals and streams: laterite-and-granite walls down from each bank into the water, a coping along the top,
    // a muddy bed; closed off where a road crosses (the culvert)
    yield 'street:canals';
    for (const c of this._canals()) {
      if (this._due()) { yield 'street:canals+'; this._ys = performance.now(); }
      const P = c.run, hw = c.hw + 0.3, stone = [0.33, 0.29, 0.24], cope = [0.55, 0.53, 0.49], mud = [0.08, 0.07, 0.05];
      const nrm = (i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], de = b[0] - a[0], dn = b[1] - a[1], l = hyp(de, dn) || 1; return [-dn / l, de / l]; };
      const at = (i, sd, o) => { const [ne, nn] = nrm(i); return [P[i][0] + ne * o * sd, P[i][1] + nn * o * sd]; };
      const V = ([e, n], y) => [-e, y, n];
      for (let i = 1; i < P.length; i++) {
        // (a pause along a long one: a river's whole run, at once, took up to 36 ms)
        if ((i & 31) === 0 && this._due()) { yield 'street:canals+'; this._ys = performance.now(); }
        const mid = [(P[i][0] + P[i - 1][0]) / 2, (P[i][1] + P[i - 1][1]) / 2];
        if (!inTileM(mid)) continue;
        const K = kerb[chunkOf(...mid)], wa = this._wwY(...P[i - 1], c.kind), wb = this._wwY(...P[i], c.kind);
        for (const sd of [1, -1]) {
          const A = at(i - 1, sd, hw), B = at(i, sd, hw), A2 = at(i - 1, sd, hw + 0.35), B2 = at(i, sd, hw + 0.35);
          { const na = nrm(i - 1), nb = nrm(i); if (c.kind !== 1 && country((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, nb[0] * sd, nb[1] * sd)) { earthBank(K, A, B, [na[0] * sd, na[1] * sd], [nb[0] * sd, nb[1] * sd], wa, wb); if (rr() < (c.kind ? 0.22 : 0.6)) { const o = -0.3 - rr() * 0.9, r = (c.kind ? 0.2 : 0.3) + rr() * rr() * (c.kind ? 0.35 : 0.75); boulder(K, B[0] + nb[0] * sd * o, B[1] + nb[1] * sd * o, wb - 0.05 - o * -0.1, r); } if (sd > 0 && !c.kind && wb > 12 && rr() < 0.3) { const o = (rr() - 0.5) * 1.5 * hw; boulder(K, P[i][0] + nb[0] * o, P[i][1] + nb[1] * o, wb - 0.1, 0.35 + rr() * 0.8); } continue; } }
          const ta = Math.max(this.heightAt(...A2), wa + 0.4) + 0.12, tb = Math.max(this.heightAt(...B2), wb + 0.4) + 0.12;
          quad(K, V(A, wa - 0.95), V(A, ta), V(B, tb), V(B, wb - 0.95), [0.2, 0.18, 0.15], stone);   // the wall
          quad(K, V(B, wb - 0.95), V(B, tb), V(A, ta), V(A, wa - 0.95), [0.2, 0.18, 0.15], stone);   // (both faces)
          quad(K, V(A, ta), V(A2, ta), V(B2, tb), V(B, tb), cope);                                    // coping
          quad(K, V(B, tb), V(B2, tb), V(A2, ta), V(A, ta), cope);
        }
        const L0 = at(i - 1, 1, hw), L1 = at(i, 1, hw), R0 = at(i - 1, -1, hw), R1 = at(i, -1, hw);
        quad(K, V(L0, wa - 0.9), V(R0, wa - 0.9), V(R1, wb - 0.9), V(L1, wb - 0.9), mud);             // the bed
        quad(K, V(L1, wb - 0.9), V(R1, wb - 0.9), V(R0, wa - 0.9), V(L0, wa - 0.9), mud);
      }
      // the ends (at a road: the culvert's headwall)
      for (const i of [0, P.length - 1]) {
        if (!inTileM(P[i])) continue;
        const K = kerb[chunkOf(...P[i])], w = this._wwY(...P[i], c.kind), L = at(i, 1, hw), R = at(i, -1, hw), t = Math.max(this.heightAt(...P[i]), w + 0.4) + 0.12;
        quad(K, V(L, w - 0.95), V(L, t), V(R, t), V(R, w - 0.95), stone); quad(K, V(R, w - 0.95), V(R, t), V(L, t), V(L, w - 0.95), stone);
      }
    }
    // --- the narrow water areas: a stone wall down from the bank all round (open where a road crosses), a muddy bed
    for (const P of this._wpolys || []) {
      if (this._due()) { yield 'street:pools+'; this._ys = performance.now(); }
      const stone = [0.33, 0.29, 0.24], cope = [0.55, 0.53, 0.49], mud = [0.08, 0.07, 0.05], V = ([e, n], y) => [-e, y, n];
      for (const R of [P.ring, ...P.holes]) for (let i = 0; i < R.length; i++) {
        if ((i & 31) === 31 && this._due()) { yield 'street:pools+'; this._ys = performance.now(); }
        const a = R[i], b = R[(i + 1) % R.length], L = hyp(b[0] - a[0], b[1] - a[1]); if (L < 0.5) continue;
        const k = Math.max(1, Math.ceil(L / 4));
        for (let q = 0; q < k; q++) {
          const A = [a[0] + (b[0] - a[0]) * q / k, a[1] + (b[1] - a[1]) * q / k], B = [a[0] + (b[0] - a[0]) * (q + 1) / k, a[1] + (b[1] - a[1]) * (q + 1) / k];
          const mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
          if (!inTileM(mid) || this.onRoad(mid[0], mid[1], 1.2)) continue;
          // (open water on both sides: a channel mapped inside a wider river or backwater, no wall in the middle of it)
          const ux = (B[1] - A[1]) / (L / k), uz = -(B[0] - A[0]) / (L / k), wtr = (o) => { const c = this.classAt(mid[0] + ux * o, mid[1] + uz * o); return c === C.water || c === C.sea; };
          if (wtr(8) && wtr(-8)) continue;
          { const d = this.canalBedAt(mid[0] + ux * 0.7, mid[1] + uz * 0.7) > -1e8 ? -1 : 1, O = [ux * d, uz * d]; if (!P.tank && country(mid[0], mid[1], ...O)) { earthBank(kerb[chunkOf(...mid)], A, B, O, O, P.y, P.y); if (rr() < 0.4) boulder(kerb[chunkOf(...mid)], B[0] - O[0] * (0.3 + rr()), B[1] - O[1] * (0.3 + rr()), P.y - 0.05, 0.25 + rr() * rr() * 0.8); continue; } }
          const K = kerb[chunkOf(...mid)], ta = Math.max(this.heightAt(...A), P.y + 0.4) + 0.12, tb = Math.max(this.heightAt(...B), P.y + 0.4) + 0.12;
          quad(K, V(A, P.y - 0.95), V(A, ta), V(B, tb), V(B, P.y - 0.95), [0.2, 0.18, 0.15], stone);
          quad(K, V(B, P.y - 0.95), V(B, tb), V(A, ta), V(A, P.y - 0.95), [0.2, 0.18, 0.15], stone);
          quad(K, V(A, ta), V(A, ta + 0.04), V(B, tb + 0.04), V(B, tb), cope);
          // (and behind it a strip of the bank just under the ground: the ground is cut open to two metres exactly, the wall stands where the map has it, and one saw the sky between the two)
          { const d = this.canalBedAt(mid[0] + ux * 0.7, mid[1] + uz * 0.7) > -1e8 ? -1 : 1, o = (Q, w) => [Q[0] + ux * d * w, Q[1] + uz * d * w], A1 = o(A, 0.42), B1 = o(B, 0.42), A2 = o(A, 3), B2 = o(B, 3), ya = this.heightAt(...A2) - 0.03, yb = this.heightAt(...B2) - 0.03, bank = [0.105, 0.135, 0.05]; for (const [p, q2, r2, s2, c] of [[V(A, ta + 0.04), V(A1, ta + 0.04), V(B1, tb + 0.04), V(B, tb + 0.04), cope], [V(A1, ta - 0.05), V(A2, ya), V(B2, yb), V(B1, tb - 0.05), bank]]) { quad(K, p, q2, r2, s2, c); quad(K, s2, r2, q2, p, c); } }
        }
      }
      // the bed: the outline triangulated, 0.9 m under the water
      const tris = THREE.ShapeUtils.triangulateShape(P.ring.map(([e, n]) => new THREE.Vector2(e, n)), P.holes.map((h) => h.map(([e, n]) => new THREE.Vector2(e, n))));
      const all = [P.ring, ...P.holes].flat(), c0 = [(P.box[0] + P.box[2]) / 2, (P.box[1] + P.box[3]) / 2];
      if (!inTileM(c0)) continue;
      const K = kerb[chunkOf(...c0)]; if (P.tank) tankStones(K, P);
      for (const [i0, i1, i2] of tris) { for (const ii of [i0, i2, i1, i0, i1, i2]) { K.p.push3(-all[ii][0], P.y - 0.9, all[ii][1]); K.c.push3(...mud); } }
    }
    // --- dual carriageway medians: a kerb painted in black and yellow bands each side, soil on top
    for (const m of this._medians()) {
      if (m.fill) continue;   // (paved: drawn with the roads)
      const mid = [m.e + m.ne * m.w / 2, m.n + m.nn * m.w / 2];
      if (!inTileM(mid)) continue;
      const K = kerb[chunkOf(...mid)], h = 0.22;
      const P = (s2, x, dy) => { const e = m.e + m.ue * s2 + m.ne * x, n = m.n + m.un * s2 + m.nn * x, u = Math.max(0, Math.min(1, x / m.w)); return [-e, m.y0 + (m.y1 - m.y0) * u + 0.07 + dy, n]; };
      const band = ((m.i * 7 + Math.floor(m.a / 4)) & 1) ? [0.55, 0.45, 0.06] : [0.04, 0.04, 0.04];
      const soil = [0.17, 0.13, 0.08], grass = [0.11, 0.17, 0.06];
      const s0 = -2.05, s1 = 2.05, w = m.w;
      quad(K, P(s0, 0, -0.08), P(s0, 0, h), P(s1, 0, h), P(s1, 0, -0.08), band);                 // kerb face, this side
      quad(K, P(s1, w, -0.08), P(s1, w, h), P(s0, w, h), P(s0, w, -0.08), band);                 // and the other
      const kw = Math.min(0.3, w / 4);
      // (the across direction is to either side of the road: face the tops up whichever way it runs)
      const up = (a, b2, c, d, c1, c2) => { const A = P(...a), B = P(...b2), D = P(...d), cr = (B[0] - A[0]) * (D[2] - A[2]) - (B[2] - A[2]) * (D[0] - A[0]);
        if (cr < 0) quad(K, A, B, P(...c), D, c1, c2); else quad(K, B, A, D, P(...c), c2, c1); };
      up([s0, 0, h], [s0, kw, h], [s1, kw, h], [s1, 0, h], band, band);                       // kerb tops, painted
      up([s0, w - kw, h], [s0, w, h], [s1, w, h], [s1, w - kw, h], band, band);
      up([s0, kw, h - 0.02], [s0, w - kw, h - 0.02], [s1, w - kw, h - 0.02], [s1, kw, h - 0.02], soil, grass); // soil and grass between
    }
    // --- roundabouts: the island in the middle (OSM maps the ring in pieces, flag 8): a kerb painted in black and
    // white bands, grass on top, and on the bigger ones a clock tower; solid to cars
    {
      for (const { ce, cn, rin, grp } of this._islands()) {
        if (!(ce > 0.5 && cn > 0.5 && ce < TILE - 0.5 && cn < TILE - 0.5)) continue;   // (its own tile draws it)
        let ysum = 0, yn = 0;
        for (const [e, n, r] of grp) { const y = this._surfAt(r, e, n); if (y > -1e9) { ysum += y; yn++; } }
        const y0 = (yn ? ysum / yn : this.heightAt(ce, cn)) + 0.08, top = y0 + 0.3, K = kerb[chunkOf(ce, cn)], N = Math.max(16, Math.round(rin * 2.5));
        const at = (a, rr, h) => [-(ce + Math.cos(a) * rr), h, cn + Math.sin(a) * rr];
        const grass = [0.1, 0.19, 0.06], soil = [0.12, 0.09, 0.06];
        for (let k = 0; k < N; k++) {
          const a0 = k / N * Math.PI * 2, a1 = (k + 1) / N * Math.PI * 2, band = (k & 1) ? [0.62, 0.62, 0.58] : [0.04, 0.04, 0.04];
          quad(K, at(a0, rin, y0 - 0.8), at(a0, rin, top), at(a1, rin, top), at(a1, rin, y0 - 0.8), band);          // kerb face
          quad(K, at(a0, rin, top), at(a0, rin - 0.3, top), at(a1, rin - 0.3, top), at(a1, rin, top), band);        // kerb top
          quad(K, at(a0, rin - 0.3, top), at(a0, 0, top + 0.05), at(a1, 0, top + 0.05), at(a1, rin - 0.3, top), grass, soil); // lawn
        }
        // a clock tower on the bigger islands (the town's landmark), a short pillar on the small ones
        const box = (x0, x1, y1, y2, col) => {
          const c = [[-x0, -x0], [x0, -x0], [x0, x0], [-x0, x0]];
          for (let q = 0; q < 4; q++) { const [ax, az] = c[q], [bx, bz] = c[(q + 1) % 4], s1 = x1 / x0; quad(K, [-(ce + ax), y1, cn + az], [-(ce + ax * s1), y2, cn + az * s1], [-(ce + bx * s1), y2, cn + bz * s1], [-(ce + bx), y1, cn + bz], col); }
          quad(K, [-(ce - x1), y2, cn - x1], [-(ce + x1), y2, cn - x1], [-(ce + x1), y2, cn + x1], [-(ce - x1), y2, cn + x1], col);
        };
        if (rin >= 7) {
          const cream = [0.68, 0.64, 0.55], face = [0.85, 0.84, 0.78], roof = [0.45, 0.18, 0.1];
          box(1.6, 1.6, top, top + 0.6, [0.45, 0.43, 0.4]); box(1.0, 0.85, top + 0.6, top + 7, cream); box(1.05, 1.05, top + 7, top + 8.4, face); box(1.15, 0.05, top + 8.4, top + 9.6, roof);
        } else box(0.5, 0.35, top, top + 2.2, [0.68, 0.64, 0.55]);
        // solid: an octagon of two crossed boxes inside the kerb
        for (const ang of [0, Math.PI / 4]) this.colliders.push({ cx: -(this.E0 + ce), cz: this.N0 + cn, hx: rin * 0.75, hz: rin * 0.75, cos: Math.cos(ang), sin: Math.sin(ang), angle: ang, h: top, kind: 'barrier', minX: Infinity, maxX: 0, minZ: 0, maxZ: 0, _q: 0 });
        (this.roundabouts ||= []).push({ x: -(this.E0 + ce), z: this.N0 + cn, r: rin });
      }
    }
    yield 'street:mesh';
    // bump lookup grid (50 m cells, game coords)
    this._bg = new Map();
    for (const b of this.bumps) {
      const R = Math.ceil((b.hw + 1) / 50);
      for (let a = -R; a <= R; a++) for (let c = -R; c <= R; c++) { const k = (Math.floor(b.x / 50) + a) * 100003 + Math.floor(b.z / 50) + c; if (!this._bg.has(k)) this._bg.set(k, []); this._bg.get(k).push(b); }
    }
    const out = [];
    for (let c = 0; c < kerb.length; c++) {
      const K = kerb[c];
      if (!K.p.length) continue;
      if (this._due()) { yield 'street:mesh+'; this._ys = performance.now(); }
      const g = new THREE.BufferGeometry();
      const flat = K.p.done(); this._paved(flat);
      g.setAttribute('position', new THREE.BufferAttribute(flat, 3));
      g.setAttribute('color', byteColors(K.c.done(), 3));
      // (its normals as bytes: as floats, a seventh of a gigabyte over the tiles round the player)
      byteNormals(g);
      const m = new THREE.Mesh(g, M.klKerb); m.name = 'kerbs'; m.receiveShadow = true;
      m.userData.cc = [(c % 8) * 250 + 125, Math.floor(c / 8) * 250 + 125]; m.userData.far = 300;
      out.push(m);
    }
    yield* this._paveDone();
    yield 'street:marks';
    if (zebra.length) { const m = new THREE.Mesh(mergeGeometries(zebra), M.klLineWhite); m.name = 'lines'; out.push(m); }
    if (bumps.length) { const m = new THREE.Mesh(mergeGeometries(bumps), M.klKerb); m.name = 'lines'; m.receiveShadow = true; out.push(m); }
    if (holes.length && opts.manholeGeo) {
      const im = new THREE.InstancedMesh(opts.manholeGeo, M.klManhole, holes.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
      holes.forEach(([x, y, z, a], i) => im.setMatrixAt(i, m4.compose(v.set(x, y, z), q.setFromAxisAngle(up, a), one)));
      im.computeBoundingSphere(); im.name = 'lines'; out.push(im);
    }
    return out;
  }

  // a hump across the road, painted in yellow and black bands (~0.1 m high, ~1 m long)
  _breaker(e, n, ue, un, hw, lift) {
    const p = [], c = [], prof = [-0.5, -0.3, -0.12, 0.12, 0.3, 0.5].map((d) => [d, 0.1 * Math.cos(Math.PI * d) ** 2]);
    const bands = Math.max(4, Math.round(hw * 2 / 0.6));
    for (let b = 0; b < bands; b++) {
      const o0 = -hw + (2 * hw * b) / bands, o1 = -hw + (2 * hw * (b + 1)) / bands, col = b & 1 ? [0.02, 0.02, 0.02] : [0.7, 0.42, 0.02];
      for (let k = 0; k < prof.length - 1; k++) {
        const V = (o, [d, h]) => { const pe = e + ue * d - un * o, pn = n + un * d + ue * o; return [-pe, this.heightAt(pe, pn) + lift + h + 0.01, pn]; };
        const a = V(o0, prof[k]), bb = V(o1, prof[k]), cc = V(o1, prof[k + 1]), d = V(o0, prof[k + 1]);
        p.push(...a, ...cc, ...bb, ...a, ...d, ...cc);
        for (let q = 0; q < 6; q++) c.push(...col);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    fastNormals(g);
    if (g.attributes.normal.getY(0) < 0) { const P = g.attributes.position.array; for (let i = 0; i < P.length; i += 9) for (let q = 0; q < 3; q++) { const t = P[i + 3 + q]; P[i + 3 + q] = P[i + 6 + q]; P[i + 6 + q] = t; } fastNormals(g); }
    return g;
  }

  // extra ground height (game coords) from a speed breaker under (x, z)
  bumpAt(x, z) {
    const L = this._bg?.get((Math.floor(x / 50) * 100003 + Math.floor(z / 50)) | 0);
    if (!L) return 0;
    for (const b of L) {
      const dx = x - b.x, dz = z - b.z, a = dx * b.fx + dz * b.fz;
      if (Math.abs(a) < 0.5 && Math.abs(dx * b.fz - dz * b.fx) < b.hw) return 0.1 * Math.cos(Math.PI * a) ** 2;
    }
    return 0;
  }

  // distance to the next breaker ahead along (fx, fz) within range, or -1
  bumpAhead(x, z, fx, fz, range) {
    let best = -1;
    for (const k of [0, 1]) {
      const L = this._bg?.get((Math.floor((x + fx * range * k) / 50) * 100003 + Math.floor((z + fz * range * k) / 50)) | 0);
      if (!L) continue;
      for (const b of L) {
        const dx = b.x - x, dz = b.z - z, a = dx * fx + dz * fz;
        if (a > -0.5 && a < range && Math.abs(dx * fz - dz * fx) < b.hw && Math.abs(fx * b.fx + fz * b.fz) > 0.7 && (best < 0 || a < best)) best = Math.max(0, a);
      }
    }
    return best;
  }

  // KSEB electric poles along the town roads, ~38 m apart on one side, strung with sagging wires
  // (a generator: it pauses between roads when the build's few milliseconds are used - a town's tile took up to 42 ms)
  *_poles(M, opts) {
    if (!opts.poleGeo) return [];
    let s = (this.tx * 7919 ^ this.tz * 104729) >>> 0;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const mats = [], lamps = [], trafos = [], wire = {}, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
    const SP = 38;
    for (const r of this.roads) {
      if (this._due()) { yield 'tile:poles+'; this._ys = performance.now(); }
      if (r.cls < 2 || r.cls > 7 || r.dirt || r.flags & 4 || r.pts.length < 2) continue;
      const side = rnd() < 0.5 ? 1 : -1, off = ROAD_HALF[r.cls] + 1.3;
      let prev = null, acc = SP * rnd();
      for (let i = 1; i < r.pts.length; i++) {
        const [ae, an] = r.pts[i - 1], [be, bn] = r.pts[i], L = hyp(be - ae, bn - an);
        if (L < 0.01) continue;
        const ue = (be - ae) / L, un = (bn - an) / L;
        for (; acc < L; acc += SP) {
          const e = ae + ue * acc - un * off * side, n = an + un * acc + ue * off * side;
          const c = this.classAt(e, n);
          if (e < 1 || n < 1 || e > TILE - 1 || n > TILE - 1 || c === C.water || c === C.sea || c === C.building || this.nearRoad(e, n, Math.min(4.5, off - 0.4)) || this.onRoad(e, n, 0.4) || this._nearJunction?.(e, n, 2.5, 3)) { prev = null; continue; }
          // crossarm across the road: local x -> the road's normal in game space
          const nx = un * side, nz = ue * side, th = Math.atan2(-nz, nx), y = this.heightAt(e, n);
          q.setFromAxisAngle(up, th + (rnd() - 0.5) * 0.08);
          const ch = Math.min(3, Math.floor(e / 500)) + 4 * Math.min(3, Math.floor(n / 500));
          mats.push([m4.compose(v.set(-e, y - 0.05, n), q, one).clone(), ch]);
          // built-up stretches: a streetlight on most poles, now and then a transformer on a two-pole platform
          const town = [[8, 0], [-8, 0], [0, 8], [0, -8], [14, 0], [-14, 0], [0, 14], [0, -14]].some(([a, b]) => { const c2 = this.classAt(e + a, n + b); return c2 === C.building || c2 === C.commercial || c2 === C.town; });
          // streetlights: most poles in town and along the main roads, many on residential streets (KSEB fits a
          // lamp on the poles in front of houses), a few out in the country
          const homes = !town && [[20, 0], [-20, 0], [0, 20], [0, -20], [30, 10], [-30, -10]].some(([a, b]) => this.classAt(e + a, n + b) === C.building);
          if (rnd() < (town ? 0.95 : r.cls <= 4 ? 0.85 : homes ? 0.75 : 0.2)) {
            lamps.push([mats[mats.length - 1][0], ch]);
            const M4 = mats[mats.length - 1][0], hp = new THREE.Vector3(-2.15, 7.1, 0).applyMatrix4(M4);
            (this.lampHeads ||= []).push(hp.x - this.E0, hp.y, hp.z + this.N0);
          }
          else if (rnd() < (town ? 0.25 : 0.05) && r.cls <= 6 && !this.onRoad(e + ue * 2.2, n + un * 2.2, 0.4)) {
            trafos.push([mats[mats.length - 1][0], ch]);
            const de = ue * 2.2, dn = un * 2.2; // the second pole stands 2.2 m along the road
            this.colliders.push({ cx: -(this.E0 + e + de), cz: this.N0 + n + dn, hx: 0.18, hz: 0.18, cos: 1, sin: 0, angle: 0, h: y + 9, kind: 'pole', minX: Infinity, maxX: 0, minZ: 0, maxZ: 0, _q: 0 });
          }
          this.colliders.push({ cx: -(this.E0 + e), cz: this.N0 + n, hx: 0.18, hz: 0.18, cos: 1, sin: 0, angle: 0, h: y + 9, kind: 'pole', minX: Infinity, maxX: 0, minZ: 0, maxZ: 0, _q: 0 });
          const tops = [[-0.7, 8.05], [0.7, 8.05], [0, 8.75]].map(([dx, dy]) => [-e + Math.cos(th) * dx, y + dy, n - Math.sin(th) * dx]);
          if (prev && hyp(tops[0][0] - prev[0][0], tops[0][2] - prev[0][2]) < SP * 1.6) {
            for (let k = 0; k < 3; k++) {
              const A = prev[k], B = tops[k], sag = 0.55 + k * 0.1;
              for (let t = 0; t < 4; t++) {
                const t0 = t / 4, t1 = (t + 1) / 4, s0 = 4 * t0 * (1 - t0) * sag, s1 = 4 * t1 * (1 - t1) * sag;
                (wire[ch] || (wire[ch] = [])).push(A[0] + (B[0] - A[0]) * t0, A[1] + (B[1] - A[1]) * t0 - s0, A[2] + (B[2] - A[2]) * t0,
                  A[0] + (B[0] - A[0]) * t1, A[1] + (B[1] - A[1]) * t1 - s1, A[2] + (B[2] - A[2]) * t1);
              }
            }
          }
          prev = tops;
        }
        acc -= L;
      }
    }
    // one instanced mesh and one wire set per 500 m chunk, drawn near the camera only
    const out = [];
    for (let c = 0; c < 16; c++) {
      const L = mats.filter((m) => m[1] === c), cc = [(c % 4) * 500 + 250, Math.floor(c / 4) * 500 + 250];
      if (L.length) {
        const im = new THREE.InstancedMesh(opts.poleGeo, M.klPole, L.length);
        L.forEach(([m], i) => im.setMatrixAt(i, m));
        im.computeBoundingSphere(); im.name = 'poles'; im.castShadow = !!opts.shadows; im.userData.cc = cc;
        out.push(im);
      }
      for (const [list, geo, mat, name] of [[lamps, opts.lampGeo, M.klPole, 'lampArms'], [lamps, opts.lampHeadGeo, M.klLamp, 'lampHeads'], [trafos, opts.trafoGeo, M.klStop, 'transformers']]) {
        if (!geo || !mat) continue;
        const L2 = list.filter((m) => m[1] === c);
        if (!L2.length) continue;
        const im = new THREE.InstancedMesh(geo, mat, L2.length);
        L2.forEach(([m], i) => im.setMatrixAt(i, m));
        im.computeBoundingSphere(); im.name = name; im.userData.cc = cc; im.castShadow = name === 'transformers' && !!opts.shadows;
        out.push(im);
      }
      const lit = lamps.filter((m) => m[1] === c);
      if (lit.length && M.klLampPool) {
        const im = new THREE.Mesh(yield* this._lampPools(lit), M.klLampPool);
        // (whose pool is where in it: a lamp given a real light has its pool turned down - KeralaLights)
        lamps.forEach((m, i) => { if (m[1] === c) (this.lampPoolOf ||= [])[i] = [im, lit.indexOf(m) * LAMP_POOL_PTS, LAMP_POOL_PTS]; });
        im.name = 'lampPools'; im.userData.cc = cc; im.renderOrder = 2; im.userData.night = true; out.push(im);
      }
      if (wire[c]) {
        const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wire[c], 3));
        const w = new THREE.LineSegments(wg, M.klWire); w.name = 'wires'; w.userData.cc = cc; out.push(w);
      }
    }
    return out;
  }

  // the pools of light under some lamps ([pole's matrix, ...] each), as one shape: discs 12 m round, a little in from the
  // lamp over the road, laid on the road and the ground there. Flat discs were cut off in a hard line wherever the road
  // climbed past the lamp, and hung in the air where it fell
  *_lampPools(list) {
    const RINGS = [2.5, 5, 8, 12], SEG = 12, nv = LAMP_POOL_PTS, P = new Float32Array(list.length * nv * 3), U = new Float32Array(list.length * nv * 2), ix = [];
    const v = new THREE.Vector3(), Y = new Float64Array(nv);
    for (let l = 0; l < list.length; l++) {
      if ((l & 3) === 3 && this._due()) { yield 'tile:poles+'; this._ys = performance.now(); }
      let y0 = 0;
      for (let k = 0; k < nv; k++) {
        const ring = k ? (k - 1) / SEG | 0 : -1, r = k ? RINGS[ring] : 0, a = (k - 1) / SEG * Math.PI * 2, o = (l * nv + k) * 3;
        v.set(-3.2 + Math.cos(a) * r, 0, Math.sin(a) * r).applyMatrix4(list[l][0]);
        // (dark on a wall's top, a bridge over it or a river's bed: no more than it slopes there)
        const y = Math.max(this.heightAt(-v.x, v.z), this.roadSurface(-v.x, v.z, (k ? y0 : v.y) + 1));
        if (!k) y0 = y;
        P[o] = v.x; Y[k] = Math.max(y0 - r * 0.35, Math.min(y0 + r * 0.35, y)); P[o + 2] = v.z;
        U[(l * nv + k) * 2] = 0.5 + Math.cos(a) * r / 24; U[(l * nv + k) * 2 + 1] = 0.5 + Math.sin(a) * r / 24;
        if (!k) continue;
        const b = l * nv + k, n = l * nv + 1 + ring * SEG + k % SEG;   // (the next one round)
        if (!ring) ix.push(l * nv, n, b); else ix.push(b - SEG, n, b, b - SEG, n - SEG, n);
      }
      // (a point in a drain beside the road took the light round it down under the carriageway: no lower than the points
      // either side of it, round and across, have the ground there)
      for (let k = 0; k < nv; k++) {
        let y = Y[k];
        if (k) {
          const ring = (k - 1) / SEG | 0, f = 1 + ring * SEG, j = (k - 1) % SEG, y0 = Y[0];
          const round = y0 + ((Y[f + (j + 1) % SEG] + Y[f + (j + SEG - 1) % SEG]) / 2 - y0) / Math.cos(Math.PI * 2 / SEG);
          const ri = ring ? RINGS[ring - 1] : 0, yi = ring ? Y[k - SEG] : y0, across = ring < RINGS.length - 1 ? yi + (Y[k + SEG] - yi) * (RINGS[ring] - ri) / (RINGS[ring + 1] - ri) : -Infinity;
          y = Math.max(y, Math.min(y + 1.2, Math.max(round, across)));
        }
        P[(l * nv + k) * 3 + 1] = y + 0.28;   // (over the kerbs, and the drains' slabs)
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(ix);
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(P.length).fill(1), 3));
    g.computeBoundingSphere();
    return g;
  }

  // a line offset sideways from the centre: solid (dash = 0) or dashed (dash m on, gap m off)
  _dashes(pts, off, hw, dash, gap, yOf) { const it = this._dashSteps(pts, off, hw, dash, gap, yOf); let r; while (!(r = it.next()).done); return r.value; }
  // (in steps: a pause when the build's slice of the frame is up - a main road's edge line, every 1.5 m of it looked
  // over for junctions and laid on the ground, took up to 40 ms at once)
  // (nor on another main road's tarmac, where two run together at a flat angle: the edge lines of both crossed in the middle of it. At one height only: a flyover's stay as they are over the road beneath)
  _overlaid(e, n) {
    const [r, me, centre] = this._mark; if (!this.onRoad(e, n, -0.25, me, 4)) return false; let y = null; const G = 25;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = this._rg.get(((Math.floor(e / G) + a) * 1000 + Math.floor(n / G) + b) | 0); if (!L) continue; for (let j = 0; j < L.length; j += 6) {
      const cls = L[j + 4] | 0, oi = L[j + 5] | 0; if (cls > 4 || oi === me || (centre && !(cls < r.cls || (cls === r.cls && oi < me)))) continue; const o = this.roads[oi]; if (o.flags & 4 || o.dirt) continue;
      const hw = (cls <= 2 && o.lanes ? Math.max(ROAD_HALF[cls], o.lanes * 1.75) : ROAD_HALF[cls]) - 0.25, ax = L[j], az = L[j + 1], dx = L[j + 2] - ax, dz = L[j + 3] - az, l2 = dx * dx + dz * dz || 1, t = ((e - ax) * dx + (n - az) * dz) / l2, u = Math.max(0, Math.min(1, t)), ue = ax + dx * u - e, un = az + dz * u - n; if (ue * ue + un * un >= hw * hw) continue;
      const end = (p, q, w) => Math.abs(p - w[0]) + Math.abs(q - w[1]) < 0.3; if ((t < 0 && (end(ax, az, o.pts[0]) || end(ax, az, o.pts[o.pts.length - 1]))) || (t > 1 && (end(ax + dx, az + dz, o.pts[0]) || end(ax + dx, az + dz, o.pts[o.pts.length - 1])))) continue;   // (beyond its end: the road goes on as this one)
      const D = o.deck || o.surf, Q = r.deck || r.surf; if (!D || !Q) continue; y ??= this._profileAt(Q, e, n, 1); if (Math.abs(this._profileAt(D, e, n, 0.5) - y) < 0.5) return true;
    } }
    return false;
  }
  *_dashSteps(pts, off, hw, dash, gap, yOf) {
    const due = () => { if (!this._due()) return false; this._ys = performance.now(); return true; };
    const P = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const de = b[0] - a[0], dn = b[1] - a[1], l = hyp(de, dn) || 1;
      P.push([pts[i][0] - dn / l * off, pts[i][1] + de / l * off]);
    }
    // split into the runs clear of junctions (sampled every 1.5 m)
    if (this._nearJunction) {
      const runs = []; let cur = []; const mk = this._mark, no = (q) => this._nearJunction(q[0], q[1]) || (mk && this._overlaid(q[0], q[1]));
      for (let i = 0; i < P.length; i++) {
        if ((i & 15) === 15 && due()) yield 'tile:roads+dash';
        if (i) {
          const [ae, an] = P[i - 1], [be, bn] = P[i], k = Math.max(1, Math.ceil(hyp(be - ae, bn - an) / 1.5));
          for (let j = 1; j < k; j++) { const q = [ae + (be - ae) * j / k, an + (bn - an) * j / k]; if (no(q)) { if (cur.length > 1) runs.push(cur); cur = []; } else cur.push(q); }
        }
        if (no(P[i])) { if (cur.length > 1) runs.push(cur); cur = []; } else cur.push(P[i]);
      }
      if (cur.length > 1) runs.push(cur);
      if (runs.length !== 1 || runs[0].length !== P.length) {
        const nj = this._nearJunction; this._nearJunction = null;
        const parts = [];
        // (the junction test held off for the runs, and put back even if this is dropped part way)
        try { for (const r of runs) { if (due()) yield 'tile:roads+dash'; const g = yield* this._dashSteps(r, 0, hw, dash, gap, yOf); if (g) parts.push(g); } }
        finally { this._nearJunction = nj; }
        return parts.length ? yield* mergeSteps(parts, due) : null;
      }
    }
    if (!dash) { const g = yield* this._ribbonSteps(P, hw, yOf, 1e9); if (g) fastNormals(g); return g; }
    const geos = [];
    let acc = 0, on = true, seg = [P[0]];
    for (let i = 1; i < P.length; i++) {
      let [ae, an] = P[i - 1];
      const [be, bn] = P[i];
      let L = hyp(be - ae, bn - an);
      while (L > 0) {
        const left = (on ? dash : gap) - acc, step = Math.min(left, L);
        const t = step / L, me = ae + (be - ae) * t, mn = an + (bn - an) * t;
        if (on) seg.push([me, mn]);
        acc += step; L -= step; ae = me; an = mn;
        if (acc >= (on ? dash : gap) - 1e-6) {
          if (on && seg.length > 1) { if (due()) yield 'tile:roads+dash'; const g = this._ribbon(seg, hw, yOf, 1e9); if (g) { fastNormals(g); geos.push(g); } }
          on = !on; acc = 0; seg = [[ae, an]];
        }
      }
    }
    if (!geos.length) return null;
    return yield* mergeSteps(geos, due);
  }

  // ------------------------------------------------------------------------------------------ buildings
  // Footprints extruded to their height. Houses get Mangalore-tile hip roofs (terracotta), bigger buildings
  // flat concrete terraces; walls use the facade textures, painted in the colours Kerala houses come in.
  // distance test to the tile's roads up to class maxCls (grid of segments, built on first use)
  // Dual carriageways: OSM draws each half as its own one-way road, a few metres apart. Between them is the median:
  // a low concrete kerb with soil on top, level with the road, not the ground (each half's shoulder sloped down into
  // the gap and left a trench a wheel dropped into). Samples every 4 m along the lower-numbered half, across the gap
  // to the other: { e, n (on this half's edge), ne, nn (unit, across), ue, un (along), w (gap width), y0, y1 (the two
  // road edges' heights) }. Not at junctions or where another road crosses the gap (an opening there).
  _medians() {
    if (!this._med) { const it = this._mediansSteps(() => false); while (!it.next().done); }
    return this._med;
  }
  // (in steps: a pause when due() says so, road by road - a town's dual carriageways, at once, took up to 32 ms. Kept
  // to itself until done, so nothing reads a half-found list meanwhile)
  *_mediansSteps(due) {
    if (this._med) return;
    const out = [];
    if (!this._rg) this.nearRoad(0, 0, 1);
    const hwOf = (r) => (r.cls <= 2 && r.lanes ? Math.max(ROAD_HALF[r.cls], r.lanes * 1.75) : ROAD_HALF[r.cls]);
    const nj = this._nearJunction || (() => false);
    // the road (index) whose strip covers (e, n), besides ri, and its direction there
    // (looked for in the squares round about too: a road is listed only in those its middle runs through, and with a
    // square's border between the other carriageway's edge and its middle, the median was laid over its lanes, up to 6 m)
    const roadAt = (e, n, ri) => {
      if (roadGap4(this._rd, e, n) >= 4) return null;
      let best = null, bd = Infinity;
      for (let a = Math.floor((e - 9) / 25); a <= Math.floor((e + 9) / 25); a++) for (let b = Math.floor((n - 9) / 25); b <= Math.floor((n + 9) / 25); b++) {
        const L = this._rg.get((a * 1000 + b) | 0); if (!L) continue;
        for (let j = 0; j < L.length; j += 6) {
          const oi = L[j + 5] | 0; if (oi === ri) continue;
          const o = this.roads[oi]; if (o.flags & 4 || o.cls > 8) continue;
          const ax = L[j], az = L[j + 1], dx = L[j + 2] - ax, dz = L[j + 3] - az, l2 = dx * dx + dz * dz || 1;
          const t = Math.max(0, Math.min(1, ((e - ax) * dx + (n - az) * dz) / l2)), d = (ax + dx * t - e) ** 2 + (az + dz * t - n) ** 2 - hwOf(o) ** 2;
          if (d < 0 && d < bd) { const l = Math.sqrt(l2); bd = d; best = { oi, o, ux: dx / l, uz: dz / l }; }
        }
      }
      return best;
    };
    for (let ri = 0; ri < this.roads.length; ri++) {
      const r = this.roads[ri];
      if (!(r.flags & 1) || r.flags & 4 || r.cls > 3 || r.pts.length < 2) continue;
      const hw = hwOf(r);
      for (let i = 1; i < r.pts.length; i++) {
        if (due()) yield 'medians+';
        const [ae, an] = r.pts[i - 1], [be, bn] = r.pts[i], L = hyp(be - ae, bn - an); if (L < 1) continue;
        const ue = (be - ae) / L, un = (bn - an) / L;
        for (let a = 2; a < L; a += 4) {
          const e = ae + ue * a, n = an + un * a;
          const atJ = nj(e, n);   // (by a junction: the gap is paved, not a median)
          for (const sd of [1, -1]) {
            const ne = -un * sd, nn = ue * sd;
            let hit = null, g = 0;
            for (g = 0.25; g <= 8; g += 0.25) { hit = roadAt(e + ne * (hw + g), n + nn * (hw + g), ri); if (hit) break; }
            // the other half: one-way, alongside (not a road crossing the gap), and drawn once (by the lower index)
            if (!hit || g < 0.5 || !(hit.o.flags & 1) || hit.o.cls > 3 || Math.abs(hit.ux * ue + hit.uz * un) < 0.9 || hit.oi < ri) continue;
            const pe = e + ne * hw, pn = n + nn * hw, qe = pe + ne * g, qn = pn + nn * g;
            const fill = atJ || nj(qe, qn) || nj(pe + ne * g / 2, pn + nn * g / 2);
            const y0 = this._surfAt(r, e, n), y1 = this._surfAt(hit.o, qe + ne * 0.5, qn + nn * 0.5);
            if (!(y0 > -1e9) || !(y1 > -1e9) || Math.abs(y0 - y1) > 0.6) continue;
            out.push({ e: pe, n: pn, ne, nn, ue, un, w: g, y0, y1, ri, i, a, fill, cls: r.cls });
          }
        }
      }
    }
    if (this._med) return;   // (found meanwhile, all at once)
    // lookup grid (10 m cells)
    const G = new Map();
    out.forEach((m, k) => { const c = Math.floor(m.e / 10) * 1000 + Math.floor(m.n / 10); if (!G.has(c)) G.set(c, []); G.get(c).push(k); });
    this._medG = G; this._med = out;
  }

  // the median's surface at (e, n) (a kerb 0.15 m high, eased up over its first 0.3 m so a wheel rolls over it), or
  // -Infinity outside every median
  _medianAt(e, n) {
    if (!this._medG) return -Infinity;
    let best = -Infinity;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const L = this._medG.get(((Math.floor(e / 10) + a) * 1000 + Math.floor(n / 10) + b) | 0); if (!L) continue;
      for (const k of L) {
        const m = this._med[k], de = e - m.e, dn = n - m.n, along = de * m.ue + dn * m.un, across = de * m.ne + dn * m.nn;
        if (Math.abs(along) > 2.05 || across < -0.05 || across > m.w + 0.05) continue;
        const u = Math.max(0, Math.min(1, across / m.w)), y = m.y0 + (m.y1 - m.y0) * u;
        const ramp = m.fill ? 0 : Math.min(1, Math.max(0, Math.min(across, m.w - across) / 0.3));
        best = Math.max(best, y + 0.07 + (m.fill ? (10 - m.cls) * 0.004 - 0.005 : 0.15 * ramp));
      }
    }
    return best;
  }

  nearRoad(e, n, dist, maxCls = 10) {
    if (!this._rg) {
      const RG = this._rg = new Map(), G = 25;
      this.roads.forEach((r, ri) => { for (let i = 1; i < r.pts.length; i++) {
        const a = r.pts[i - 1], b = r.pts[i];
        for (let gx = Math.floor(Math.min(a[0], b[0]) / G); gx <= Math.floor(Math.max(a[0], b[0]) / G); gx++)
          for (let gz = Math.floor(Math.min(a[1], b[1]) / G); gz <= Math.floor(Math.max(a[1], b[1]) / G); gz++) {
            const k = gx * 1000 + gz; if (!RG.has(k)) RG.set(k, []); RG.get(k).push(a[0], a[1], b[0], b[1], r.cls, ri);
          }
      } });
      // (each cell's pieces as a Float64Array: every wheel, wall and stall asks this grid - one kind of list, packed)
      for (const [k, v] of RG) RG.set(k, Float64Array.from(v));
      this._rd = roadGaps(this.roads);
    }
    if (maxCls > 8 && this.rails?.runs.length && this.rails.near(e, n, dist + 1.4, GROUND)) return true;   // (nothing's planted or built on the railway either)
    if (roadGap4(this._rd, e, n) >= Math.max(1, dist * 4)) return false;
    const G = 25, R = Math.ceil(dist / G);
    for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) {
      const L = this._rg.get(((Math.floor(e / G) + a) * 1000 + Math.floor(n / G) + b) | 0); if (!L) continue;
      for (let j = 0; j < L.length; j += 6) {
        if (L[j + 4] > maxCls) continue;
        const ax = L[j], az = L[j + 1], dx = L[j + 2] - ax, dz = L[j + 3] - az, l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((e - ax) * dx + (n - az) * dz) / l2));
        if ((ax + dx * t - e) ** 2 + (az + dz * t - n) ** 2 < dist * dist) return true;
      }
    }
    return false;
  }

  // Nothing solid stands in a lane: a collider whose box reaches 0.5 m onto a carriageway (map outlines and our road
  // widths don't always agree) is removed, so the worst case is driving through the edge of a wall, never an invisible
  // wall in the road. Returns the colliders kept (filters the array in place).
  // clearRoads, a few milliseconds at a time (a tile has thousands of colliders)
  *_clearRoadsSteps(list) {
    const keep = [];
    for (let i = 0; i < list.length; i++) {
      // (the clock looked at every 8: every 64, a run of long walls, each tried against the roads all along it, took
      // 120 ms)
      if ((i & 7) === 7 && this._due()) { yield 'tile:clear+'; this._ys = performance.now(); }
      if (!this._onRoadBox(list[i])) keep.push(list[i]);
    }
    this.removedColliders = list.length - keep.length;
    list.length = 0; for (let i = 0; i < keep.length; i++) list.push(keep[i]);
    return list;
  }

  _onRoadBox(c) {
    for (let a = -1; a <= 1; a += 0.5) for (let b = -1; b <= 1; b += 0.5) {
      const lx = c.hx * a, lz = c.hz * b, x = c.cx + lx * c.cos + lz * c.sin, z = c.cz - lx * c.sin + lz * c.cos;
      if (this.onRoad(-x - this.E0, z - this.N0, -0.5, -1, 6)) return true;
    }
    return false;
  }

  clearRoads(list) {
    const keep = list.filter((c) => {
      for (let a = -1; a <= 1; a += 0.5) for (let b = -1; b <= 1; b += 0.5) {
        const lx = c.hx * a, lz = c.hz * b, x = c.cx + lx * c.cos + lz * c.sin, z = c.cz - lx * c.sin + lz * c.cos;
        if (this.onRoad(-x - this.E0, z - this.N0, -0.5, -1, 6)) return false;
      }
      return true;
    });
    this.removedColliders = list.length - keep.length;
    list.length = 0; list.push(...keep);
    return list;
  }

  // the bridge deck (or ramp) of road r at (e, n): its profile at the nearest point of its line, or -Infinity when
  // (e, n) is beyond the deck's edge
  _deckAt(r, e, n) { return r.deck ? this._profileAt(r.deck, e, n, 0.5) : -Infinity; }

  // the road's own surface height at (e, n) (its graded profile), or -Infinity when not on it
  _surfAt(r, e, n) { return r.surf ? this._profileAt(r.surf, e, n, 3) : -Infinity; }

  // a road's strip exactly as drawn at (e, n), or -Infinity off it: each row is a straight line across the road from
  // its left edge's height to its right's, the rows joined by flat pieces. (Its centre-line profile is not what is
  // drawn: an edge tucked under another road at a junction tilts the strip, and cars rode up to 0.7 m above it.)
  _drawnAt(r, e, n, margin = 0) {
    const D = r.drawn; if (!D) return -Infinity;
    const R = D.rows, m = R.length / 6;
    if (!D.grid) {
      D.grid = new Map();
      for (let i = 0; i < m; i++) { const k = Math.floor(R[i * 6] / 8) * 100000 + Math.floor(R[i * 6 + 1] / 8); if (!D.grid.has(k)) D.grid.set(k, []); D.grid.get(k).push(i); }
    }
    const ge = Math.floor(e / 8) | 0, gn = Math.floor(n / 8) | 0;
    // (past the strip's last row - or before its first - it's past it for every piece: clamped to the end of the
    // piece before, a point 0.4 m past a climbing road's end at a junction took the height of its row 2 m back up the
    // hill, a 0.3 m step across the junction's mouth)

    // (a closed loop - a residential ring road, its first row on its last - has no end: its joint is a bend like any
    // other, the outside of it its strip's. Read as both ends, the corner there was the ground's, a 0.21 m dip on a turn)
    const ring = m > 2 && hyp(R[0] - R[(m - 1) * 6], R[1] - R[(m - 1) * 6 + 1]) < 0.5;
    // (past the end row's own line, slanted where the road runs on into another piece round a bend: see _joinDirs)
    // (only by that end: anywhere else the line across it says nothing. With both ends 'passed' so, the outside of every
    // bend along the road, past one piece's end and short of the next one's start, was a hole in its strip: 0.3 to 0.6 m
    // deep in the middle of a lane)
    const by1 = m > 1 && !ring && (e - R[(m - 1) * 6]) ** 2 + (n - R[(m - 1) * 6 + 1]) ** 2 < (D.hw + 6) ** 2, by0 = m > 1 && !ring && (e - R[0]) ** 2 + (n - R[1]) ** 2 < (D.hw + 6) ** 2;
    const pastEnd = by1 && pastRow(R, e, n, m - 1, 1) > 0.1, pastStart = by0 && pastRow(R, e, n, 0, -1) > 0.1;
    let bd = Infinity, by = -Infinity;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
      const L = D.grid.get(((ge + a) * 100000 + gn + b) | 0); if (!L) continue;
      for (const i of L) {
        if (i === 0) continue;
        const j = (i - 1) * 6, k = i * 6, ae = R[j], an = R[j + 1], de = R[k] - ae, dn = R[k + 1] - an, l2 = de * de + dn * dn || 1;
        const t = ((e - ae) * de + (n - an) * dn) / l2;
        if ((pastEnd && t > 1) || (pastStart && t < 0)) continue;
        const u = Math.max(0, Math.min(1, t)), ce = ae + de * u, cn = an + dn * u;
        const d = hyp(ce - e, cn - n);
        if (d >= bd) continue;
        // across the road: the signed distance along the rows' normal, each row's line from its right edge to its left
        const ue = R[j + 2] + (R[k + 2] - R[j + 2]) * u, un = R[j + 3] + (R[k + 3] - R[j + 3]) * u;
        const x = Math.max(-1, Math.min(1, ((e - ce) * ue + (n - cn) * un) / D.hw));
        const y0 = (R[j + 4] + R[j + 5]) / 2 + (R[j + 4] - R[j + 5]) / 2 * x, y1 = (R[k + 4] + R[k + 5]) / 2 + (R[k + 4] - R[k + 5]) / 2 * x;
        bd = d; by = y0 + (y1 - y0) * u;
      }
    }
    return bd <= D.hw + margin ? by : -Infinity;
  }

  _profileAt(D, e, n, margin) {
    if (!D.grid) {
      D.grid = new Map();
      D.P.forEach(([pe, pn], i) => { const k = Math.floor(pe / 8) * 100000 + Math.floor(pn / 8); if (!D.grid.has(k)) D.grid.set(k, []); D.grid.get(k).push(i); });
    }
    const ge = Math.floor(e / 8) | 0, gn = Math.floor(n / 8) | 0, PP = D.P;
    let bd = Infinity, by = -Infinity;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
      const L = D.grid.get(((ge + a) * 100000 + gn + b) | 0); if (!L) continue;
      for (const i of L) {
        if (i === 0) continue;
        const A = PP[i - 1], B = PP[i], ae = A[0], an = A[1], de = B[0] - ae, dn = B[1] - an, l2 = de * de + dn * dn || 1;
        const u = Math.max(0, Math.min(1, ((e - ae) * de + (n - an) * dn) / l2)), d = hyp(ae + de * u - e, an + dn * u - n);
        if (d < bd) { bd = d; by = D.y[i - 1] + (D.y[i] - D.y[i - 1]) * u; }
      }
    }
    return bd <= D.hw + margin ? by : -Infinity;
  }

  // under the bridge decks: the concrete girder (sides and soffit) and piers down to the river bed, every ~24 m
  _bridges() {
    const pos = [];
    const quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    const box = (e, n, y0, y1, s) => {
      const v = (x, y, z) => [-(e + x), y, n + z];
      const c = [[-s, -s], [s, -s], [s, s], [-s, s]];
      for (let k = 0; k < 4; k++) { const [x0, z0] = c[k], [x1, z1] = c[(k + 1) % 4]; quad(v(x0, y0, z0), v(x1, y0, z1), v(x1, y1, z1), v(x0, y1, z0)); }
    };
    for (const r of this.roads) {
      const D = r.deck; if (!D) continue;
      const { P, y, hw } = D, w = hw + 0.25, N = P.length;
      const nrm = (i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(N - 1, i + 1)], de = b[0] - a[0], dn = b[1] - a[1], l = hyp(de, dn) || 1; return [-dn / l, de / l]; };
      const high = (i) => y[i] - this.heightAt(P[i][0], P[i][1]) > 1.1;
      for (let i = 1; i < N; i++) {
        if (!high(i - 1) && !high(i)) continue;
        const [n0e, n0n] = nrm(i - 1), [n1e, n1n] = nrm(i);
        const p = (j, ne, nn, o, dy) => [-(P[j][0] + ne * o), y[j] + dy, P[j][1] + nn * o];
        for (const sd of [1, -1]) quad(p(i - 1, n0e, n0n, w * sd, 0), p(i, n1e, n1n, w * sd, 0), p(i, n1e, n1n, w * sd, -1.0), p(i - 1, n0e, n0n, w * sd, -1.0));
        quad(p(i - 1, n0e, n0n, w, -1.0), p(i, n1e, n1n, w, -1.0), p(i, n1e, n1n, -w, -1.0), p(i - 1, n0e, n0n, -w, -1.0));
        // piers: one in the middle of a narrow deck, a pair under a wide one
        if (i % 6 === 0 && high(i) && D.wet[i]) {
          const g = this.heightAt(P[i][0], P[i][1]) - 0.5;
          for (const o of hw > 3.5 ? [hw * 0.55, -hw * 0.55] : [0]) box(P[i][0] + n1e * o, P[i][1] + n1n * o, g, y[i] - 1.0, 0.45);
        }
      }
    }
    if (!pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    fastNormals(g);
    return g;
  }

  // the top of the more important roads' strips covering (e, n) (lower class, or the same class drawn earlier),
  // other than road ri; -Infinity where none covers it. Decks (bridges) aren't covers: what passes under stays under
  // the pieces of the roads more important than road ri (of two alike, the first), within 27 m of it (a strip's edge and
  // 15 m from it), by the grid's
  // cells: what _coverY and _mouthY look through for each of its points. (Every piece of the cells round each point,
  // for every vertex of every strip, made laying a town's roads two fifths slower, a step of 0.13 s)
  _over(ri) {
    const cache = this._overC || (this._overC = new Map());
    let F = cache.get(ri);
    if (F) return F;
    if (!this._rg) this.nearRoad(0, 0, 1);
    const me = this.roads[ri], G = 25;
    let e0 = Infinity, n0 = Infinity, e1 = -Infinity, n1 = -Infinity;
    for (const [e, n] of me.pts) { e0 = Math.min(e0, e); n0 = Math.min(n0, n); e1 = Math.max(e1, e); n1 = Math.max(n1, n); }
    F = new Map();
    for (let a = Math.floor((e0 - 27) / G); a <= Math.floor((e1 + 27) / G); a++) for (let b = Math.floor((n0 - 27) / G); b <= Math.floor((n1 + 27) / G); b++) {
      const L = this._rg.get(a * 1000 + b); if (!L) continue;
      const out = [];
      for (let j = 0; j < L.length; j += 6) {
        const oi = L[j + 5] | 0, cls = L[j + 4] | 0, o = this.roads[oi];
        if (oi === ri || o.flags & 4 || o.deck || o.dirt || !(cls < me.cls || (cls === me.cls && oi < ri))) continue;
        // (its first or its last piece: 1, 2 or 3)
        const p0 = o.pts[0], p1 = o.pts[o.pts.length - 1], at = (i, p) => Math.abs(L[i] - p[0]) < 1e-3 && Math.abs(L[i + 1] - p[1]) < 1e-3;
        out.push(L[j], L[j + 1], L[j + 2], L[j + 3], cls, oi, cls <= 2 && o.lanes ? Math.max(ROAD_HALF[cls], o.lanes * 1.75) : ROAD_HALF[cls], (at(j, p0) ? 1 : 0) + (at(j + 2, p1) ? 2 : 0));
      }
      if (out.length) F.set(a * 1000 + b, Float64Array.from(out));
    }
    cache.set(ri, F);
    return F;
  }

  _coverY(e, n, ri) {
    const F = this._over(ri), G = 25;
    if (!F.size) return -Infinity;
    let best = -Infinity;
    // (the cells within reach of a strip's edge only - a six-lane road's is 10.5 m from its middle)
    const ga = Math.floor((e - 11) / G), gb = Math.floor((e + 11) / G), ha = Math.floor((n - 11) / G), hb = Math.floor((n + 11) / G);
    for (let a = ga; a <= gb; a++) for (let b = ha; b <= hb; b++) {
      const L = F.get(a * 1000 + b); if (!L) continue;
      for (let j = 0; j < L.length; j += 8) {
        const cls = L[j + 4] | 0, o = this.roads[L[j + 5] | 0], hw = L[j + 6];
        const ax = L[j], az = L[j + 1], dx = L[j + 2] - ax, dz = L[j + 3] - az, l2 = dx * dx + dz * dz || 1;
        const t0 = ((e - ax) * dx + (n - az) * dz) / l2, t = Math.max(0, Math.min(1, t0));
        if (pastPiece(t0, l2, L[j + 7])) continue;
        if ((ax + dx * t - e) ** 2 + (az + dz * t - n) ** 2 > (hw - 0.3) ** 2) continue;
        const sf = this._surfAt(o, e, n); if (!(sf > -1e9)) continue;
        // (of two alike, the first as it's laid, not as it was graded: by a highway it is eased to that one's level itself,
        // and the second, tucked under where it would have been, met it 0.23 m down at their junction in Iritty)
        const top = sf + 0.07 + (10 - cls) * 0.004; best = Math.max(best, cls === this.roads[ri].cls ? this._laid(e, n, L[j + 5] | 0, top) : top);
      }
    }
    return best;
  }

  // the top of a more important road's bridge deck at (e, n), -Infinity where there is none: a path drawn over a bridge's
  // road lay on it as a slab 0.2 m thick, a step across the lane. (Only ever lowers a strip - what passes under a flyover,
  // or runs along beside its ramp, stays where it is: see _over)
  _deckTop(e, n, ri) {
    const cache = this._deckC || (this._deckC = new Map());
    let L = cache.get(ri);
    if (!L) {
      const box = (r) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [x, y] of r.pts) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return [a, b, c, d]; };
      const me = this.roads[ri], B = box(me);
      L = this.roads.filter((o, oi) => { if (!o.deck || oi === ri || o.flags & 4 || !(o.cls < me.cls || (o.cls === me.cls && oi < ri))) return false; const O = box(o); return O[0] < B[2] + 12 && O[2] > B[0] - 12 && O[1] < B[3] + 12 && O[3] > B[1] - 12; });
      cache.set(ri, L);
    }
    let best = -Infinity;
    for (const o of L) { const y = this._profileAt(o.deck, e, n, -0.3); if (y > -1e9) best = Math.max(best, y + 0.07 + (10 - o.cls) * 0.004); }
    return best;
  }

  // what laying a road's strip makes of its level y at (e, n): inside a more important road's strip, just under its
  // surface (one continuous top where two roads overlap away from their shared point, not the lesser one's slab and edge
  // standing on the main road - and a lower one too, its rows from there on out to the edge); by that road's edge, eased
  // to its level (a side road crossing a main road climbing at 5 %, at a slant, was level across its mouth, one corner
  // 0.28 m under the main road's edge: a step to drive over). The strips are laid so, and roadSurface reads the same
  _laid(e, n, ri, y) {
    const r = this.roads[ri]; if (r.deck) return y;
    const dk = this._deckTop(e, n, ri); if (y > dk - 0.02 && y < dk + 0.6) return dk - 0.02;
    const cov = this._coverY(e, n, ri);
    if (cov > -1e9) return y > cov - 0.6 ? cov - 0.02 : y;
    const my = r.dirt ? -Infinity : this._mouthY(e, n, ri, y);
    return my > -1e9 ? my : y;
  }

  // a lesser road by a more important one's edge (its mouth at a junction, or alongside): its level y there eased to
  // that road's, -Infinity if there is none - all the way to 1.5 m past the edge, nothing 4.5 m off
  _mouthY(e, n, ri, y) {
    const F = this._over(ri), me = this.roads[ri], G = 25;
    if (!F.size) return -Infinity;
    // the roads within reach, each by its nearest piece (MQ: road, distance, the nearest point, half its width, how far
    // its end is if the point lies past that)
    // (each road's nearest of all: the pieces the point is inside of or past the end of left out one by one, the next
    // one along held it, at a vertex 5 m back up the hill - a strip bent 0.4 m up where a climbing road ended)
    let nq = 0;
    // (only the cells within reach: 4.5 m past a strip's edge, at most 10.5 m from its middle)
    const ga = Math.floor((e - 15) / G), gb = Math.floor((e + 15) / G), ha = Math.floor((n - 15) / G), hb = Math.floor((n + 15) / G);
    for (let a = ga; a <= gb; a++) for (let b = ha; b <= hb; b++) {
      const L = F.get(a * 1000 + b); if (!L) continue;
      for (let j = 0; j < L.length; j += 8) {
        const hw = L[j + 6], ax = L[j], az = L[j + 1], dx = L[j + 2] - ax, dz = L[j + 3] - az, l2 = dx * dx + dz * dz || 1;
        const t0 = ((e - ax) * dx + (n - az) * dz) / l2, t = Math.max(0, Math.min(1, t0)), ce = ax + dx * t, cn = az + dz * t, d = hyp(ce - e, cn - n);
        if (d > hw + 4.5) continue;
        let q = 0; while (q < nq && MQ[q] !== L[j + 5]) q += 6;
        if (q === nq) { if (nq === MQ.length) continue; nq += 6; MQ[q] = L[j + 5]; MQ[q + 1] = MQ[q + 5] = Infinity; MQ[q + 4] = hw; }
        if (pastPiece(t0, l2, L[j + 7])) { if (d < MQ[q + 5]) MQ[q + 5] = d; continue; }
        if (d < MQ[q + 1]) { MQ[q + 1] = d; MQ[q + 2] = ce; MQ[q + 3] = cn; }
      }
    }
    // the two whose edges are nearest, the nearer counting for more: a lane squeezed in between two roads 0.4 m apart
    // was held at the one's level right up to the other's edge
    let o1 = -1, q1 = Infinity, e1 = 0, n1 = 0, o2 = -1, q2 = Infinity, e2 = 0, n2 = 0;
    for (let q = 0; q < nq; q += 6) {
      const d = MQ[q + 1], g = d - MQ[q + 4]; if (g < -0.3 || g > 4.5 || MQ[q + 5] < d + 0.01) continue;
      if (g < q1) { o2 = o1; q2 = q1; e2 = e1; n2 = n1; o1 = MQ[q] | 0; q1 = g; e1 = MQ[q + 2]; n1 = MQ[q + 3]; } else if (g < q2) { o2 = MQ[q] | 0; q2 = g; e2 = MQ[q + 2]; n2 = MQ[q + 3]; }
    }
    let sum = 0, ws = 0;
    for (let i = 0; i < 2; i++) {
      const bi = i ? o2 : o1, be = i ? e2 : e1, bn = i ? n2 : n1, g = Math.max(0, i ? q2 : q1);
      // (where the two are one road's pieces, end to end round a corner, only on the inside of it: a climbing hairpin's
      // outer edge was held at the other piece's level 2 m further up it, 0.35 m above the bend)
      if (bi < 0) continue; const kw = this._kin(ri, bi, e, n); if (!(kw > 0)) continue;
      const bo = this.roads[bi], sf = this._surfAt(bo, be, bn); if (!(sf > -1e9)) continue;
      // (its surface carried on past its edge, level across as its rows are: a row of the lesser road's straddling the
      // edge then lies in its plane - each row is a straight line from one end to the other)
      // (and less the further apart their levels: fully within 0.45 m, not at all 1.05 m apart - one terraced above the
      // other, not the two meeting. And never more than the 0.45 m a lane can lose again by 3 m off at 15 %: one falling
      // away at 60 % was held level for a metre and dropped 0.8 m in the next)
      const top = sf + 0.07 + (10 - bo.cls) * 0.004, ty = bo.cls === me.cls ? this._laid(e, n, bi, top) : top, k = 1 - (Math.abs(ty - y) - 0.45) / 0.6;
      if (!(k > 0)) continue;
      const cap = Math.max(0, 0.45 - 0.15 * g), off = kw * (ty - y) * _smooth(Math.min(1, k)) * _smooth(Math.max(0, Math.min(1, 1 - (g - 1.5) / 3))), v = 1 / (g + 0.1);
      sum += Math.max(-cap, Math.min(cap, off)) * v; ws += v;
    }
    return ws ? y + sum / ws : -Infinity;
  }

  // how much road ri eases to road oi's level at (e, n), 0-1: all of it, but for within 10 m of a point where the two, and
  // no other, meet end to end. There only the inside of the bend, where the one's strip lies over the other's - all of it
  // at the edge, none from the middle outwards
  _kin(ri, oi, e, n) {
    if (!this._endsBy) return 1;
    const C = this._kinC || (this._kinC = new Map()), k = ri * 65536 + oi; let p = C.get(k);
    if (p === undefined) {
      const me = this.roads[ri], a = me.pts, b = this.roads[oi].pts, la = a.length - 1, lb = b.length - 1; p = null;
      for (const i of [0, la]) for (const j of [0, lb]) {
        const q = a[i], o = b[j]; if (Math.abs(q[0] - o[0]) > 0.5 || Math.abs(q[1] - o[1]) > 0.5 || this._endsBy.get(`${Math.round(q[0] * 2)},${Math.round(q[1] * 2)}`)?.length !== 4) continue;
        const a1 = a[i ? la - 1 : 1], b1 = b[j ? lb - 1 : 1], l = hyp(a1[0] - q[0], a1[1] - q[1]) || 1, ue = (a1[0] - q[0]) / l, un = (a1[1] - q[1]) / l, s = Math.sign(ue * (b1[1] - o[1]) - un * (b1[0] - o[0]));
        p = [q[0], q[1], -un * s / (ROAD_HALF[me.cls] || 3), ue * s / (ROAD_HALF[me.cls] || 3)];   // (the way in, over half the road's width)
      }
      C.set(k, p);
    }
    if (p === null) return 1;
    const de = e - p[0], dn = n - p[1], d2 = de * de + dn * dn; if (d2 >= 100) return 1;
    const w = Math.max(0, Math.min(1, de * p[2] + dn * p[3])), t = Math.max(0, (Math.sqrt(d2) - 6) / 4);
    return w + (1 - w) * t;
  }

  // the height of the drawn road surface at (e, n), or -Infinity off the roads. Matches how _ribbon lays the strip:
  // lifted by class, each vertex on the highest ground around it, so wheels sit on the asphalt rather than in it
  roadSurface(e, n, yRef) {
    if (!this._rg) this.nearRoad(e, n, 1);
    const G = 25;
    let best = -Infinity, off = -Infinity, mainCls = 99, mainY = -Infinity, und = -Infinity, nIn = 0, inR = -1, runY = -Infinity, deckY = -Infinity, gapR = -1, gap1 = -Infinity, gapY = -Infinity, gapC = 0, unR = -1, unN = 0, unC = 0, unD = Infinity, unY = -Infinity, unD2 = Infinity, unY2 = -Infinity;
    // (a list kept from call to call, filled by count: emptied with length = 0, V8 let its storage go, and every call
    // - 90 a frame, every wheel - made it again: 300 bytes a call of garbage, with the closure below)
    const on = this._rsOn || (this._rsOn = new Float64Array(64));
    let nOn = 0;
    for (let a = roadGap4(this._rd, e, n) >= 8 ? 2 : -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {   // (2 m or more from every road's edge: nothing to look at)
      const L = this._rg.get(((Math.floor(e / G) + a) * 1000 + Math.floor(n / G) + b) | 0); if (!L) continue;
      for (let j = 0; j < L.length; j += 6) {
        // (the class and road as integers: they're read from the grid's doubles, and used as indexes and passed on)
        const cls = L[j + 4] | 0, ri5 = L[j + 5] | 0, r = this.roads[ri5];
        if (r.flags & 4) continue;
        const hw = (cls <= 2 && r.lanes ? Math.max(ROAD_HALF[cls], r.lanes * 1.75) : ROAD_HALF[cls]) + 0.15;
        const ax = L[j], az = L[j + 1], dx = L[j + 2] - ax, dz = L[j + 3] - az, l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((e - ax) * dx + (n - az) * dz) / l2));
        const ce = ax + dx * t, cn = az + dz * t, dist = hyp(ce - e, cn - n);
        if (dist > hw + 1.6) continue;
        // on a bridge (or its ramps): the deck, and nothing beyond its edge
        if (r.deck) {
          // (and beyond the edge as far as a shoulder would reach: a flyover's, 4 m up, had one sloping down over the lane
          // beside it - a car keeping to that lane's edge went up it, 2.2 m)
          const yd = this._profileAt(r.deck, e, n, dist > hw ? 2 : 0.5), hg = this.heightAt(e, n);
          if (dist > hw && yd > -1e9 && yd < hg + 1.1 && this._deckAt(r, e, n) === -Infinity) { /* a low bank: its slope, below */ } else if (yd > hg + 0.3) {
            // (the deck's strip as drawn, where there is one: the profile alone left wheels 0.3 m into some decks. And
            // whether whoever asks is on it or under it, by the strip too: a deck's profile bending up sharply runs a
            // metre and more over the strip's straight rows, and a car going up it fell through)
            const dd = dist <= hw ? this._drawnAt(r, e, n, 0.3) : -Infinity;
            if (dist <= hw && !(yRef < (dd > -1e9 ? dd : yd) - 1.2)) {
              // (a lesser road's culvert deck where it joins a main road: under the main road's strip, as drawn; a flyover
              // well above it stays a flyover)
              if (r.drawn && dd === -Infinity) {   // (its strip isn't drawn here - but see below, between two decks' ends)
                gapC = Math.max(gapC, cls); if (gapR >= 0 && gapR !== ri5) gapY = Math.max(gapY, yd + 0.07 + (10 - cls) * 0.004); else if (gapR < 0) { gapR = ri5; gap1 = yd + 0.07 + (10 - cls) * 0.004; }
                continue;
              }
              let v = dd > -1e9 ? dd : yd + 0.07 + (10 - cls) * 0.004; const cov = dd === -Infinity && v > best ? this._coverY(e, n, ri5) : -Infinity;
              if (cov > -1e9 && v > cov - 0.02 && v < cov + 1.2) v = cov - 0.02;
              deckY = Math.max(deckY, v);
            }
            continue;
          }
        }
        // its strip as drawn (at the edge, for the shoulder beyond it): exactly what the wheels should touch
        const dr = r.drawn ? this._drawnAt(r, dist <= hw ? e : ce + (e - ce) * (hw - 0.15) / dist, dist <= hw ? n : cn + (n - cn) * (hw - 0.15) / dist, 0.3) : -Infinity;
        // (roads here, or just short of their edge - a side road ending at a road's edge, not its strip. Roads, not
        // pieces: a piece is in every cell of the grid it crosses, and counted once a cell one road was two)
        if (dist <= hw + 0.8) { const ri = ri5; if (inR < 0) { inR = ri; nIn = 1; } else if (ri !== inR) nIn = 2; }
        if (r.drawn && dr === -Infinity) {   // (its strip isn't drawn here: nothing to stand on - but see und below)
          if (dist <= hw - 0.15) { const sf0 = this._surfAt(r, ce, cn); if (sf0 > -1e9) {
            // (each road by its nearest piece: the highest of them all was a road's own level 5 m further up the hill, 0.5 m
            // over the junction)
            if (unR < 0) { unR = ri5; unN = 1; }
            // (written out twice: a function made here for it had everything round it kept in boxes, for every piece of road looked at, 200 KB a picture)
            if (unR === ri5) { if (dist < unD) { unD = dist; unY = this._laid(e, n, ri5, sf0 + 0.07 + (10 - cls) * 0.004); } } else { unN = 2; if (dist < unD2) { unD2 = dist; unY2 = this._laid(e, n, ri5, sf0 + 0.07 + (10 - cls) * 0.004); } }
            und = Math.max(unY, unY2); unC = Math.max(unC, cls);
          } }
          continue;
        }
        const l = Math.sqrt(l2), ue = dx / l * 4, un = dz / l * 4, sf = dr > -1e9 ? -Infinity : this._surfAt(r, ce, cn);
        // (else its own graded surface; the ground only where it has none)
        const y = dr > -1e9 ? dr : (sf > -1e9 ? sf : Math.max(this.heightAt(e, n), this.heightAt(ce, cn), this.heightAt(ce + ue, cn + un), this.heightAt(ce - ue, cn - un))) + 0.07 + (10 - cls) * 0.004;
        // beyond the edge: down the shoulder to the ground (as drawn); under a more important road's strip, as drawn too
        let yy = dist <= hw ? y : y + (this.heightAt(e, n) - y) * ((dist - hw) / 1.6);
        if (dr === -Infinity && yy > (dist <= hw ? best : off)) { const cov = this._coverY(e, n, ri5); if (cov > -1e9 && yy > cov - 0.02) yy = cov - 0.02; }
        // (on its run-on past the tile's edge: only if nothing else is here - the next tile's own strip goes first)
        if (dr > -1e9 && dist <= hw && r.drawn.runOn) {
          let past = false;
          // (only by that end: a road curling back beyond the line across it, half a kilometre off, was 'past' it too, and
          // where a path touched it its own surface gave way to the path's - a hole 1 m deep across a hill road)
          for (const q of r.drawn.runOn) if ((e - q[0]) * q[2] + (n - q[1]) * q[3] > 0.05 && (e - q[0]) ** 2 + (n - q[1]) ** 2 < 225) { past = true; break; }
          if (past) { runY = Math.max(runY, yy); continue; }
        }
        if (dist <= hw) { if (nOn < 64) { on[nOn++] = cls; on[nOn++] = yy; } if (cls < mainCls || (cls === mainCls && yy > mainY)) { if (cls < mainCls) mainY = -Infinity; mainCls = cls; mainY = Math.max(mainY, yy); } } else if (yy > off) off = yy;
      }
    }
    // on a road's carriageway its surface rules: a lesser road whose strip runs into it no higher than just above it
    // (a side road climbing away from a junction overlapped a main road's lane 0.36 m up, a step on the main road)
    for (let i = 0; i < nOn; i += 2) { const y = on[i] > mainCls ? Math.min(on[i + 1], mainY + 0.03) : on[i + 1]; if (y > best) best = y; }
    // a road's own carriageway is what is drawn there: a neighbour's shoulder never lifts a car above it (a road a
    // metre higher alongside a culvert ramp or a junction mouth held autos and cars half a metre in the air)
    // (inside a junction - two roads' carriageways here - where no strip reaches: their own graded level. Each strip
    // ends square at the junction's point, and the outer corner between two leaving it at an angle was the ground's
    // level, a pit 2 m deep in a junction on an embankment in Kannur. And a side road ending just short of another's
    // strip: the gap between them was the verge's level, a crease 0.2 m deep across the side road's mouth)
    // (a deck over another road's carriageway - a flyover's ramp over a service road running along under its edge: the
    // one nearer the height asked from, not the deck whenever it's less than 1.2 m above it - a car on the service road
    // was put up on the ramp, 1.8 m)
    if (deckY > -Infinity) best = best > -Infinity && deckY > best && yRef !== undefined && yRef < (deckY + best) / 2 ? best : Math.max(best, deckY);
    // (between two decks' square ends where one bridge road runs on into another: their level, not the river's bed)
    // (a footpath across the corner fills none of it: it hid the hole from this rule, a pit 1 m deep in a hill road's bend)
    if (gapY > -Infinity && (best === -Infinity || (mainCls >= 7 && mainCls > gapC && deckY === -Infinity && best < Math.min(gap1, gapY)))) best = Math.min(gap1, gapY);
    if (unN === 2 && best > -Infinity && mainCls >= 7 && mainCls > unC && deckY === -Infinity && best < und) best = und;
    this._rsStrip = best > -Infinity;   // (a strip of its own holds the point: see KeralaWorld.groundHeight)
    if (best === -Infinity) best = runY > -Infinity ? runY : nIn >= 2 && und > -Infinity ? und : off;
    // between the two halves of a dual carriageway: the median
    if (this._medG) { const ym = this._medianAt(e, n); if (ym > best && !(yRef < ym - 1.2)) best = ym; }
    return best;
  }

  // the widest other road (not `skip`) whose strip, plus margin, holds (e, n): its half-width, or 0
  _roadHwAt(e, n, skip = -1, margin = 0.5, maxCls = 8) {
    if (!this._rg) this.nearRoad(e, n, 1);
    if (roadGap4(this._rd, e, n) >= Math.max(1, margin * 4)) return 0;
    const G = 25;
    let best = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const L = this._rg.get(((Math.floor(e / G) + a) * 1000 + Math.floor(n / G) + b) | 0); if (!L) continue;
      for (let j = 0; j < L.length; j += 6) {
        const cls = L[j + 4] | 0, ri = L[j + 5] | 0; if (cls > maxCls || ri === skip || (this.roads[ri].flags & 4)) continue;
        const hw = ROAD_HALF[cls], ax = L[j], az = L[j + 1], dx = L[j + 2] - ax, dz = L[j + 3] - az, l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((e - ax) * dx + (n - az) * dz) / l2));
        if ((ax + dx * t - e) ** 2 + (az + dz * t - n) ** 2 < (hw + margin) ** 2) best = Math.max(best, hw);
      }
    }
    return best;
  }

  // the road centre-line pieces (cls up to maxCls, not under a deck) whose strip, half-width plus margin, may reach into
  // the box: [ae, an, be, bn, half-width + margin] each, flat
  _segsNear(e0, n0, e1, n1, maxCls = 7, margin = 0, margin8 = margin) {
    if (!this._rg) this.nearRoad(e0, n0, 1);
    const G = 25, out = [];
    for (let gx = Math.floor((e0 - 8) / G); gx <= Math.floor((e1 + 8) / G); gx++) for (let gz = Math.floor((n0 - 8) / G); gz <= Math.floor((n1 + 8) / G); gz++) {
      const L = this._rg.get(gx * 1000 + gz); if (!L) continue;
      for (let j = 0; j < L.length; j += 6) {
        const cls = L[j + 4] | 0; if (cls > maxCls) continue;
        const r = this.roads[L[j + 5] | 0]; if (r.flags & 4) continue;
        const hw = (cls <= 2 && r.lanes ? Math.max(ROAD_HALF[cls], r.lanes * 1.75) : ROAD_HALF[cls]) + (cls > 7 ? margin8 : margin);
        const ax = L[j], az = L[j + 1], bx = L[j + 2], bz = L[j + 3];
        if (Math.max(ax, bx) < e0 - hw || Math.min(ax, bx) > e1 + hw || Math.max(az, bz) < n0 - hw || Math.min(az, bz) > n1 + hw) continue;
        let dup = false; for (let k = 0; k < out.length && !dup; k += 5) dup = out[k] === ax && out[k + 1] === az && out[k + 2] === bx && out[k + 3] === bz;
        if (!dup) out.push(ax, az, bx, bz, hw);
      }
    }
    if (this.rails?.runs.length) this.rails.segs(e0, n0, e1, n1, 3 + margin, out);
    return out;
  }

  // on a drawn road's surface (its own half-width plus margin), optionally ignoring one road (by index)
  // what a wheel at (e, n) runs on: 0 tar (or a rail crossing's), 1 an earth road, -1 no road
  // the roads about (e, n), into o: paved, how far it is to the edge of the nearest one laid or on a bridge, at most `most` m (less than nothing on it);
  // track, which side of the middle of the nearest earth one it is and how far (m, + to its left; 99 none), and hw, half how wide that is, and (ue, un), the way out from its middle to here
  roadsBy(e, n, most, o) {
    if (!this._rg) this.nearRoad(e, n, 1); if (roadGap4(this._rd, e, n) >= most * 4) return o; const G = 25, r = Math.ceil((most + 8) / G);
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
      const L = this._rg.get(((Math.floor(e / G) + a) * 1000 + Math.floor(n / G) + b) | 0); if (!L) continue;
      for (let j = 0; j < L.length; j += 6) {
        const q = this.roads[L[j + 5] | 0]; if (q.flags & 4) continue; const cls = L[j + 4] | 0, hw = cls <= 2 && q.lanes ? Math.max(ROAD_HALF[cls], q.lanes * 1.75) : ROAD_HALF[cls], ax = L[j], az = L[j + 1], dx = L[j + 2] - ax, dz = L[j + 3] - az, t = Math.max(0, Math.min(1, ((e - ax) * dx + (n - az) * dz) / (dx * dx + dz * dz || 1))), ue = e - ax - dx * t, un = n - az - dz * t, d = hyp(ue, un);
        if (q.dirt && !q.deck) { if (d < Math.abs(o.track)) { o.track = dx * un - dz * ue < 0 ? -d : d; o.hw = hw; o.ue = ue; o.un = un; } } else if (d - hw < o.paved) o.paved = d - hw;
      }
    }
    return o;
  }
  roadKind(e, n) {
    if (!this.onRoad(e, n)) return -1; const G = 25, L = this._rg.get(((Math.floor(e / G)) * 1000 + Math.floor(n / G)) | 0); let k = 0, best = 1e9; if (L) for (let j = 0; j < L.length; j += 6) {
      const r = this.roads[L[j + 5] | 0]; if (r.flags & 4) continue; const ax = L[j], az = L[j + 1], dx = L[j + 2] - ax, dz = L[j + 3] - az, t = Math.max(0, Math.min(1, ((e - ax) * dx + (n - az) * dz) / (dx * dx + dz * dz || 1))), ue = ax + dx * t - e, un = az + dz * t - n, d = ue * ue + un * un; if (d < best) { best = d; k = r.dirt ? 1 : 0; }
    }
    return k;
  }
  onRoad(e, n, margin = 0, skip = -1, maxCls = 8) {
    if (!this._rg) this.nearRoad(e, n, 1);
    if (maxCls === 8 && skip === -1 && this.rails?.runs.length && this.rails.near(e, n, Math.max(0.3, 2.3 + margin), GROUND)) return true;
    if (roadGap4(this._rd, e, n) >= Math.max(1, margin * 4)) return false;   // (0 there: on a road or beside it, or a margin inside its edge asked for)
    const G = 25;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const L = this._rg.get(((Math.floor(e / G) + a) * 1000 + Math.floor(n / G) + b) | 0); if (!L) continue;
      for (let j = 0; j < L.length; j += 6) {
        const cls = L[j + 4] | 0, ri = L[j + 5] | 0;
        if (cls > maxCls || (skip instanceof Set ? skip.has(ri) : ri === skip)) continue;
        const r = this.roads[ri];
        if (r.flags & 4) continue;
        const hw = (cls <= 2 && r.lanes ? Math.max(ROAD_HALF[cls], r.lanes * 1.75) : ROAD_HALF[cls]) + margin;
        const ax = L[j], az = L[j + 1], dx = L[j + 2] - ax, dz = L[j + 3] - az, l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((e - ax) * dx + (n - az) * dz) / l2)), ue = ax + dx * t - e, un = az + dz * t - n;
        if (ue * ue + un * un < hw * hw) return true;
      }
    }
    return false;
  }

  *_buildings(M, d, opts) {
    const byMat = new Map(), roofsTile = [], roofsFlat = [], tanks = [], bulbs = { p: [], c: [] };
    // (the sunshades: 7 numbers each, in 250 m chunks - their meshes are made when the camera comes near: see ledgeGeometry)
    const ledges = Array.from({ length: 64 }, () => new Floats());
    const D = { props: { ac: [], pipe: [], balc: [], post: [], gate: [], gate2: [], awning: [], sign0: [], sign1: [], sign2: [], sign3: [], sign4: [], sign5: [], sign6: [], sign7: [], crate: [], chair: [], scooter: [] }, tint: { post: [], gate: [], gate2: [], awning: [], scooter: [] }, walls: [], ao: [] };
    D.boards = Array.from({ length: 16 }, () => ({ p: new Floats(), n: new Floats(), u: new Floats() })); D.nb = [Math.abs(this.tx * 41 + this.tz * 67), Math.abs(this.tx * 23 + this.tz * 31)];
    D.porch = Array.from({ length: 16 }, () => ({ door: new Floats(), slab: new Floats(), flat: new Floats(), tiled: new Floats() }));
    for (let c = 0; c < 16; c++) { D.walls.push({ p: new Floats(), c: new Floats() }); D.ao.push({ p: new Floats(), c: new Floats() }); }
    const push = (key, g) => { let l = byMat.get(key); if (!l) byMat.set(key, (l = [])); l.push(g); };
    let s = (this.tx * 2654435761 ^ this.tz * 40503) >>> 0;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const maxB = opts.maxBuildings ?? 6000;
    const list = d.b || [];
    // OSM often maps a building twice (an outline plus parts, or overlapping traces): a footprint whose middle
    // lies inside a bigger one is dropped, or its walls and shopfront would poke through the bigger building
    const pre = [], N = Math.min(list.length, maxB);
    for (let bi = 0; bi < N; bi++) {
      if ((bi & 63) === 63 && this._due()) { yield 'tile:buildings+pre'; this._ys = performance.now(); }
      const ring = decodeLine(list[bi], 2);
      let a = 0, ce = 0, cn = 0;
      for (let i = 0; i < ring.length; i++) { const [x1, y1] = ring[i], [x2, y2] = ring[(i + 1) % ring.length]; a += x1 * y2 - x2 * y1; ce += x1; cn += y1; }
      if (a < 0) ring.reverse();
      pre.push({ ring, area: Math.abs(a) / 2, ce: ce / (ring.length || 1), cn: cn / (ring.length || 1) });
    }
    const inside = (R, e, n) => { let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) { const [xi, yi] = R[i], [xj, yj] = R[j]; if ((yi > n) !== (yj > n) && e < ((xj - xi) * (n - yi)) / (yj - yi) + xi) c = !c; } return c; };
    const BG = new Map(), hidden = new Uint8Array(N); for (let bi = 0; bi < N; bi++) if (ownBuilding(-(this.E0 + pre[bi].ce), this.N0 + pre[bi].cn) || this.gro?.at(-(this.E0 + pre[bi].ce), this.N0 + pre[bi].cn, -0.5) || (pre[bi].ring?.length > 2 && byLanding(pre[bi].ring.map(([e, n]) => [-(this.E0 + e), this.N0 + n]), -(this.E0 + pre[bi].ce), this.N0 + pre[bi].cn))) hidden[bi] = 1;   // (an airport's terminal, hangars and tower: its own)
    // (a house at a time in a plain function: the build's generator, which stops and starts again hundreds of times a
    // tile, seldom gets to run as the browser's fast code, and every sum in it is a new number on the heap)
    // how far a footprint has to go to stand clear of some pieces of road ([e, n, how deep it still is in one])
    const shove = (R, segs) => {
      let se = 0, sn = 0, deep = 0;
      for (let it = 0; it < 4; it++) {
        let pe = 0, pn = 0; deep = 0;
        // (the walls every 1.5 m)
        for (let i = 0; i < R.length; i++) {
          const ea = R[i][0], na = R[i][1], eb = R[(i + 1) % R.length][0], nb = R[(i + 1) % R.length][1], k = Math.max(1, Math.ceil(hyp(eb - ea, nb - na) / 1.5));
          for (let q = 0; q < k; q++) {
            const e = ea + (eb - ea) * q / k + se, n = na + (nb - na) * q / k + sn;
            for (let j = 0; j < segs.length; j += 5) {
              const ax = segs[j], az = segs[j + 1], dx = segs[j + 2] - ax, dz = segs[j + 3] - az, hw = segs[j + 4], l2 = dx * dx + dz * dz || 1;
              const t = Math.max(0, Math.min(1, ((e - ax) * dx + (n - az) * dz) / l2)), ce = ax + dx * t, cn = az + dz * t, dd = hyp(e - ce, n - cn);
              if (dd >= hw || hw - dd <= deep) continue;
              const l = Math.sqrt(l2);
              deep = hw - dd; pe = (dd > 0.05 ? (e - ce) / dd : -dz / l) * deep; pn = (dd > 0.05 ? (n - cn) / dd : dx / l) * deep;
            }
          }
        }
        if (deep < 0.02) break;
        se += pe; sn += pn;
      }
      return [se, sn, deep];
    };
    // A house of the map is a house in the game. The roads here are as wide as traffic needs, wider than some of the map's: those that stood in one by a metre were left out, one in five round Peravoor.
    // Moved back off the road, then, up to seven metres; or a little smaller as well, down to six tenths; only where neither fits does it go
    const onIt = (R, ce, cn) => { let on = 0; const m = R.length; if (this.onRoad(ce, cn, -0.4, -1, 7)) return true; for (let i = 0; i < m; i++) { const [e1, n1] = R[i], [e2, n2] = R[(i + 1) % m]; if (this.onRoad(e1, n1, -0.6, -1, 7) || this._nearJunction?.(e1, n1, -0.5, 3)) return true; if (this.onRoad(e1 + (ce - e1) * 0.15, n1 + (cn - n1) * 0.15, -0.4, -1, 7)) on++; for (let j = 1, k = Math.floor(hyp(e2 - e1, n2 - n1) / 3); j < k; j++) { const e = e1 + (e2 - e1) * j / k, n = n1 + (n2 - n1) * j / k; if (this.onRoad(e + (ce - e) * 0.08, n + (cn - n) * 0.08, -0.7, -1, 7)) return true; } } return on >= (m + 1) * 0.34; };
    const saved = (P, near) => {
      for (const k of [1, 0.88, 0.75, 0.62]) {
        if (P.area * k * k < 24) return false; const R = P.ring.map(([e, n]) => [P.ce + (e - P.ce) * k, P.cn + (n - P.cn) * k]); let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity; for (const [e, n] of R) { a0 = Math.min(a0, e); a1 = Math.max(a1, e); b0 = Math.min(b0, n); b1 = Math.max(b1, n); }
        const segs = this._segsNear(a0 - 7.5, b0 - 7.5, a1 + 7.5, b1 + 7.5, 7, 0.3); let se = 0, sn = 0, deep = 1, Q = R; for (let t = 0; t < 3 && deep > 0.05; t++) { const [u, v, d] = shove(Q, segs); se += u; sn += v; deep = d; Q = R.map(([e, n]) => [e + se, n + sn]); if (hyp(se, sn) > 7) break; } if (deep > 0.05 || hyp(se, sn) > 7) continue; const ce = P.ce + se, cn = P.cn + sn; if (onIt(Q, ce, cn)) continue;
        const clash = [[ce, cn], ...Q].some(([e, n]) => { for (const o of near) if (inside(pre[o].ring, e, n)) return true; return false; }) || [...near].some((o) => pre[o].ring.some(([e, n]) => inside(Q, e, n))); if (clash) continue;
        P.ring = Q; P.ce = ce; P.cn = cn; P.area *= k * k; return true;
      } return false;
    };
    const why = globalThis.VETTA_WHY ? (this._why = new Map()) : null, gone = (bi, w) => { hidden[bi] = 1; why?.set(bi, [w, pre[bi].ce, pre[bi].cn]); };
    const sift = (bi) => {
      const P = pre[bi];
      if (P.ring.length < 3) { hidden[bi] = 1; return; }
      let e0 = Infinity, e1 = -Infinity, n0 = Infinity, n1 = -Infinity;
      for (const [e, n] of P.ring) { e0 = Math.min(e0, e); e1 = Math.max(e1, e); n0 = Math.min(n0, n); n1 = Math.max(n1, n); }
      // the bigger buildings near it; this one goes if its middle or most of its corners (pulled in a little) are inside them
      const near = new Set();
      for (let x = Math.floor(e0 / 40); x <= Math.floor(e1 / 40); x++) for (let z = Math.floor(n0 / 40); z <= Math.floor(n1 / 40); z++) for (const o of BG.get(x * 100 + z) || []) near.add(o);
      // OSM building outlines and our road widths don't always agree: a house standing on the carriageway goes
      {
        const R = P.ring, m = R.length;
        let out = this.onRoad(P.ce, P.cn, -0.4, -1, 7), onRd = 0;
        for (let i = 0; i < m && !out; i++) {
          const e1 = R[i][0], n1 = R[i][1], e2 = R[(i + 1) % m][0], n2 = R[(i + 1) % m][1];
          if (this.onRoad(e1 + (P.ce - e1) * 0.15, n1 + (P.cn - n1) * 0.15, -0.4, -1, 7)) onRd++;
          // (any corner more than ~1 m into a carriageway with traffic on it also goes: it would stand in a lane; nor a
          // corner in a junction's mouth)
          out = this.onRoad(e1, n1, -1.0, -1, 7) || !!this._nearJunction?.(e1, n1, -0.5, 3);
          // (and a long building lying across a road: points every ~3 m along its walls, pulled in a little)
          for (let j = 1, k = Math.floor(hyp(e2 - e1, n2 - n1) / 3); j < k && !out; j++) {
            const e = e1 + (e2 - e1) * j / k, n = n1 + (n2 - n1) * j / k;
            out = this.onRoad(e + (P.ce - e) * 0.1, n + (P.cn - n) * 0.1, -1.0, -1, 7);
          }
        }
        if (out || onRd >= (m + 1) * 0.34) { if (!saved(P, near)) { gone(bi, 'road'); return; } e0 = n0 = Infinity; e1 = n1 = -Infinity; for (const [e, n] of P.ring) { e0 = Math.min(e0, e); e1 = Math.max(e1, e); n0 = Math.min(n0, n); n1 = Math.max(n1, n); } }
      }
      // (and one only a little into a carriageway moved back off it, up to 2 m, to stand 0.3 m clear: a car keeping its
      // lane on a narrow road ran into the corner of a house standing 0.3 m into the road. One it can't clear - on a
      // corner between two roads - goes too)
      {
        const shift = (se, sn) => { if (se || sn) { P.ring = P.ring.map(([e, n]) => [e + se, n + sn]); P.ce += se; P.cn += sn; e0 += se; e1 += se; n0 += sn; n1 += sn; } };
        const segs = this._segsNear(e0 - 2.5, n0 - 2.5, e1 + 2.5, n1 + 2.5, 7, 0.3);
        if (segs.length) {
          const [se, sn, deep] = shove(P.ring, segs);
          if (deep > 0.3 || hyp(se, sn) > 2) { if (!saved(P, near)) { gone(bi, 'corner'); return; } e0 = n0 = Infinity; e1 = n1 = -Infinity; for (const [e, n] of P.ring) { e0 = Math.min(e0, e); e1 = Math.max(e1, e); n0 = Math.min(n0, n); n1 = Math.max(n1, n); } }
          else shift(se, sn);
        }
        // (the same by a service road, clear of it or at least 1.4 m from its middle; where there's no room for that a
        // small house goes, a bigger one stays and the road runs past its corner)
        if (this._segsNear(e0, n0, e1, n1, 8, 0.3).length > this._segsNear(e0, n0, e1, n1, 7, 0.3).length) {
          let ok = false;
          for (const m of [0.3, -0.5]) { const [se, sn, deep] = shove(P.ring, this._segsNear(e0 - 2.5, n0 - 2.5, e1 + 2.5, n1 + 2.5, 8, 0.3, m)); if (deep < 0.1 && hyp(se, sn) <= 2.5) { shift(se, sn); ok = true; break; } }
          if (!ok && P.area < SMALL_HOUSE) { gone(bi, 'service road'); return; }
        }
      }
      if (near.size) {
        const pts = [[P.ce, P.cn], ...P.ring.map(([e, n]) => [e + (P.ce - e) * 0.15, n + (P.cn - n) * 0.15])];
        const inAny = ([e, n]) => { for (const o of near) if (inside(pre[o].ring, e, n)) return true; return false; };
        if (inAny(pts[0]) || pts.filter(inAny).length >= pts.length * 0.5) { gone(bi, 'in another'); return; }
      }
      for (let x = Math.floor(e0 / 40); x <= Math.floor(e1 / 40); x++) for (let z = Math.floor(n0 / 40); z <= Math.floor(n1 / 40); z++) { const k = x * 100 + z; if (!BG.has(k)) BG.set(k, []); BG.get(k).push(bi); }
    };
    const moved = new Map();
    for (const bi of [...pre.keys()].sort((a, b) => pre[b].area - pre[a].area)) {
      if (this._due()) { yield 'tile:buildings+hide'; this._ys = performance.now(); }
      const was = pre[bi].ring; sift(bi); if (hidden[bi]) moved.set(bi, null); else if (pre[bi].ring !== was) moved.set(bi, pre[bi].ring);
    }
    // (who stands where, for those who ask from here on: windows, garden walls, trees. By the map a house moved off the road was its own neighbour, and got a wall without a window; and a tree could grow inside it)
    this._moved = moved.size ? moved : null; if (moved.size) { this._bx = null; yield* this.bxSteps(() => { if (!this._due()) return false; this._ys = performance.now(); return true; }); }
    if (this.sta) this.sta.lay(pre, hidden, list);   // (the bus stand: places/BusStand.js)
    if (M.worship) { this.wor = new TileWorship(this); yield* this.wor.lay(pre, hidden, list, roofsTile, bulbs, () => { if (!this._due()) return false; this._ys = performance.now(); return true; }); }   // (churches, temples, mosques: places/InTile.js)
    // (the footpaths, their bridges and arches, the wayside crosses: places/Lanes.js)
    if (M.worship) { const lines = this.lanes; if (lines.length || this.poi.some((q) => q[0] === 19)) { this.lan = new TileLanes(this, lines); this.lan.lay(pre, hidden); } }
    if (M.worship) { this.lig.lay(pre, hidden); this.frt.lay(pre, hidden); this.sig.lay(pre, hidden); this.fal.lay(pre, hidden); this.prk.plan(); }   // (the lighthouses, the forts by the sea: places/Lights.js, places/Fort.js)
    if (!M.worship) this.baz = null; this.baz?.lay(pre, hidden, list); if (M.worship) this.side?.lay(pre, hidden);   // (Peravoor's main street, house by house: places/Bazaar.js)
    const places = placesOf(this, pre, hidden);   // (a hospital, a school, a police station: which building it is)
    // is one of the map's shops in this house, or at its wall? (whatever the map calls the house: in Iritty's main street two in three of them stand in what it has as homes)
    const sellsHere = (ring, ce, cn, area) => { if (!this.sells) return false; const S = this.sells, m = ring.length; let r = 0; for (const [e, q] of ring) r = Math.max(r, hyp(e - ce, q - cn)); for (const i of this.shopsNear(ce, cn, r + 3.5)) { const e = S[i + 1], q = S[i + 2]; if (inside(ring, e, q)) return true; for (let a = m - 1, b = 0; b < m; a = b++) { const de = ring[b][0] - ring[a][0], dn = ring[b][1] - ring[a][1], u = Math.max(0, Math.min(1, ((e - ring[a][0]) * de + (q - ring[a][1]) * dn) / (de * de + dn * dn || 1))); if (hyp(ring[a][0] + de * u - e, ring[a][1] + dn * u - q) < 3.5) return true; } } return false; };
    // a house's walls, sunshades, roof and solid box (what the rest of it needs handed on), and then its details
    const shell = (bi) => {
      const b = list[bi];
      const named = places.get(bi) || null, mall = named?.kind === 'cinema' && named, place = mall ? null : named, baz = this.baz?.by.get(bi) || null, own = !!baz?.f && !place && !mall, sd = (!place && !mall && !baz && this.side?.by.get(bi)) || null, kind = sd ? 1 : mall || own || baz?.plain && !place ? 4 : place && (b[0] < 3 || b[0] === 5) ? 0 : b[0], H = sd ? sd.f * 3.1 : baz ? this.baz.height(bi, Math.max(3.1, b[1] / 10)) : place ? Math.max(b[1] / 10, 3.6) : b[0] >= 6 && b[0] <= 8 ? Math.min(6.4, b[1] / 10) : b[1] / 10, nCol = this.colliders.length;
      const ring = pre[bi].ring;
      if (ring.length < 3) return null;
      const area = pre[bi].area;
      const hs = ring.map(([e, n]) => this.heightAt(e, n));
      let base = Math.min(...hs), high = Math.max(...hs, this.heightAt(pre[bi].ce, pre[bi].cn));
      // whole floors, so the roof never slices through a row of windows
      const colW = 3.2, floorH = 3.1, floors = Math.max(1, Math.round(H / floorH));
      const house = kind === 1 || kind === 2 || (kind === 0 && H < (area < 260 ? 10.5 : 8.5));   // (three floors on a home's plot are a home still)
      const tiled = own ? baz.roof === 't' : sd ? sd.t : house && area < 320 && rnd() < 0.62;
      // (a home, square and with room for it: near by it's drawn as Kerala builds them. Villas.js)
      let home = house && !place && opts.homes !== false ? homeOf(ring, area, floors, tiled, (Math.imul(bi + 1, 0x9e3779b1) ^ Math.imul(this.tx, 73856093) ^ Math.imul(this.tz, 19349663)) >>> 0) : null, block = null;
      if (house && !place && !home && opts.homes !== false) home = oddHome(ring, area, floors, tiled, (Math.imul(bi + 1, 0x9e3779b1) ^ Math.imul(this.tx, 73856093) ^ Math.imul(this.tz, 19349663)) >>> 0);
      if (sd?.c && home) home.wall = sd.c;
      // flat roofs have a parapet round the terrace (below the next row's window sills)
      // walls: each side starts at a bay boundary and holds a whole number of window bays (the texture is
      // 8 bays x 8 floors), so windows are never cut at the corners; sides too short for a window get plain wall
      const n = ring.length, us = [], bays = [];
      for (let i = 0; i < n; i++) {
        const [e1, n1] = ring[i], [e2, n2] = ring[(i + 1) % n];
        const L = hyp(e2 - e1, n2 - n1), sp = L / colW;
        let u0, u1, nb = 0;
        if (sp < 0.62) { const k = 1 + Math.floor(rnd() * 6); u0 = (k - sp / 2) / 8; u1 = (k + sp / 2) / 8; } // between two windows
        else { nb = Math.max(1, Math.round(sp)); const k = Math.floor(rnd() * 8); u0 = k / 8; u1 = (k + nb) / 8; }
        bays.push(nb); us.push(u0, u1);
      }
      // facade: houses in Kerala's paint colours, shops / flats / offices concrete, places of worship white
      // Kerala plaster in a painted tint for homes and most shops / flats; churches, temples and mosques white;
      // industrial sheds corrugated metal; a few concrete office blocks
      const KF = opts.keralaFacade ?? 6;
      let ce = 0, cn = 0; for (const [e, nn] of ring) { ce += e; cn += nn; } ce /= n; cn /= n;
      // town blocks fronting a road: shops on the ground floor
      const stand = this.sta?.of.get(bi) || null; let shop = own && !stand && opts.keralaShop !== undefined ? baz.over !== 'n' : stand ? opts.keralaShop !== undefined : !place && opts.keralaShop !== undefined && H >= 5 && (kind === 4 || kind === 0 || kind === 3) && (kind === 4 || rnd() < 0.8)
        && this.nearRoad(ce, cn, Math.sqrt(area) * 0.6 + 8, kind === 4 ? 8 : 5);
      // (and one that has a shop in it by the map, or stands in a row of them: three and more within 45 m on a road that isn't just a lane, two on a main road. Its front to the road counts, not its middle)
      if (!shop && !stand && !place && this.sells && opts.keralaShop !== undefined && (kind < 2 || kind === 3 || kind === 4) && H >= 3 && area > 18 && area < 3000) { const by = (d, c) => ring.some(([e, q]) => this.nearRoad(e, q, d, c)), m = H >= 5 ? this.shopsNear(ce, cn, 45).length : 0; shop = sellsHere(ring, ce, cn, area) ? by(15, 8) : (m > 2 && by(13, 5)) || (m > 1 && by(13, 3)); }
      if (shop) home = null;
      const fac = home ? KF + 6 : kind === 5 ? 3 : kind === 6 || kind === 7 || kind === 8 ? KF + 6 : shop ? opts.keralaShop + (rnd() < 0.5 ? 0 : 1) : kind === 4 && H > 12 ? (rnd() < 0.5 ? 6 : 1) : KF + 1 + Math.floor(rnd() * 8);
      // each building its own shade of its paint: fresh or faded, a little to one side or the other of the colour, now
      // and then a strong one (eight paints between them all, whole rows of houses were the same)
      const hr = ((h) => () => ((h = (Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0) / 4294967296))((Math.imul(bi + 1, 0x9e3779b1) ^ Math.imul(this.tx, 0x85ebca6b) ^ Math.imul(this.tz, 0xc2b2ae35)) >>> 0); hr();
      const paint = fac >= KF && kind !== 6 && kind !== 7 && kind !== 8 ? hr() : -1, v0 = 0.74 + 0.26 * Math.sqrt(hr()), bold = paint > 0.82 ? 0.3 : 0.12, tone = home ? [16, 8, 0].map((q) => home.wall >> q & 255) : stand?.look?.wall ? [16, 8, 0].map((q) => stand.look.wall >> q & 255) : baz?.f ? this.baz.tone(baz.c) : [0, 0, 0].map(() => (paint < 0 ? 255 : Math.round(255 * v0 * (1 - bold * hr()))));
      const shade = (g, col) => { const k = g.attributes.position.count, a = new Uint8Array(k * 3); for (let i = 0; i < k * 3; i++) a[i] = col[i % 3]; g.setAttribute('color', new THREE.BufferAttribute(a, 3, true)); };
      // the shops are on the sides a street sees (across an empty plot too); on the others the ground floor is as the
      // floors above it, windows in a plain wall (all four sides were shopfronts, on to the neighbours' back gardens)
      let street = null;
      if (shop) {
        street = ring.map(([e1, n1], i) => {
          const [e2, n2] = ring[(i + 1) % n], L = hyp(e2 - e1, n2 - n1) || 1, ue = (e2 - e1) / L, un = (n2 - n1) / L, me = (e1 + e2) / 2, mn = (n1 + n2) / 2;
          return [6, 13, 21].some((d) => this.nearRoad(me + un * d, mn - ue * d, 8, 9));
        });
        if (stand || floors > 6 || !street.some((f, i) => f && bays[i])) street.fill(true);
      }
      // The ground floor's level (the texture's floors start there): the highest ground at its walls, and on the lower sides
      // of a slope a base under it down to the ground, as houses on a hillside are built. It was the lowest corner's: a
      // third of the houses round Kannur have over a metre of slope under them, and stood with their windows in the hill.
      // Shops are at the level of the street they're on
      // (the street it fronts, nearest to it: a lane behind it up the hill counted as well, and the whole row stood 2.5 m over the footpath, with no way in)
      if (shop) {
        const gap = ring.map(([e1, n1], i) => { if (!street[i]) return Infinity; const [e2, n2] = ring[(i + 1) % n], L = hyp(e2 - e1, n2 - n1) || 1, me = (e1 + e2) / 2, mn = (n1 + n2) / 2; for (let d = 1; d < 22; d += 1.5) if (this.onRoad(me + (n2 - n1) / L * d, mn - (e2 - e1) / L * d, 0.5, -1, 8)) return d + (L < 4 ? 3 : 0); return 30; }), g1 = Math.min(...gap);
        let f = -Infinity; for (let i = 0; i < n; i++) if (gap[i] <= g1 + 1.6) f = Math.max(f, hs[i], hs[(i + 1) % n]); high = Math.min(high, f);
      }
      // (flats and shops with rooms over them, of two floors and more: their upper floors near by. The same colour as the painted front they stand before)
      if (!home && !place && !stand && opts.homes !== false && kind !== 5 && (kind < 6 || kind > 8) && floors > 1 && floors < 16 && n <= 40 && area > 30 && area < 3000) { const F = FACADE_DEF[fac] || {}, X = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), w = X(F.wall || '#d8d2c4'), t = F.tint ? X(F.tint) : [255, 255, 255], c = w.map((v, i) => Math.min(255, Math.round(v * t[i] / 255 * (tone[i] ?? 255) / 255))); block = blockOf((Math.imul(bi + 1, 0x9e3779b1) ^ Math.imul(this.tx, 73856093) ^ Math.imul(this.tz, 19349663)) >>> 0, c[0] << 16 | c[1] << 8 | c[2], street, street || ring.map(([e1, n1], i) => { const [e2, n2] = ring[(i + 1) % n], L = hyp(e2 - e1, n2 - n1) || 1, ue = (e2 - e1) / L, un = (n2 - n1) / L, me = (e1 + e2) / 2, mn = (n1 + n2) / 2; return L > 4 && [6, 13, 21].some((d) => this.nearRoad(me + un * d, mn - ue * d, 8, 9)); })); }
      const g0 = stand ? stand.floor : Math.max(base, Math.min(high, base + 2.8)), top = g0 + floors * floorH, over = own && tiled && block ? 0.84 : 0, wallTop = (tiled && !over) || home ? top : top + 0.8;   // (over: a tiled roof on a house with rooms above its shops sits on the wall's top, which near by is drawn that much higher)
      base -= 0.4;
      const under = []; for (let i = 0; i < n; i++) if (Math.min(hs[i], hs[(i + 1) % n]) < g0 - 0.36) under.push(i);
      const nv = (n + under.length) * 4, pos = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = [], vt = (wallTop - g0) / (floorH * 8);
      for (let i = 0; i < n; i++) {
        const [e1, n1] = ring[i], [e2, n2] = ring[(i + 1) % n], q = i * 4, y = under.includes(i) ? g0 : g0 - 0.4, u0 = us[i * 2], u1 = us[i * 2 + 1], up = street && !(street[i] && bays[i] && hyp(e2 - e1, n2 - n1) > 2.2) ? 1 / 8 : 0, vb = (y - g0) / (floorH * 8) + up;
        pos.set([-e1, y, n1, -e2, y, n2, -e1, wallTop, n1, -e2, wallTop, n2], q * 3);
        uv.set([u0, vb, u1, vb, u0, vt + up, u1, vt + up], q * 2);
        idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); // outward: the x axis is mirrored
      }
      under.forEach((i, k) => {
        const [e1, n1] = ring[i], [e2, n2] = ring[(i + 1) % n], q = (n + k) * 4, u = hyp(e2 - e1, n2 - n1) / (colW * 8);
        pos.set([-e1, Math.min(hs[i] - 0.4, g0), n1, -e2, Math.min(hs[(i + 1) % n] - 0.4, g0), n2, -e1, g0, n1, -e2, g0, n2], q * 3);
        uv.set([0, 0.505, u, 0.505, 0, 0.53, u, 0.53], q * 2);   // (plain wall from the texture)
        idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
      });
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      wg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      wg.setIndex(idx); fastNormals(wg);
      if (fac >= KF) {
        // (the base in cement, or laterite blocks' red, or a darker coat of the walls' paint)
        shade(wg, tone); const b = hr(), c = b < 0.4 ? [118, 114, 106] : b < 0.62 ? [122, 70, 50] : tone.map((q) => Math.round(q * 0.55)), a = wg.attributes.color.array;
        for (let k = n * 12; k < a.length; k++) a[k] = c[k % 3];
      }
      push(fac, wg);
      if (!tiled && !home) {
        // the parapet's inner face, in plain wall from the texture
        const ip = [], iu = [], ii = [];
        let u2 = 0;
        for (let i = 0; i < n; i++) {
          const [e1, n1] = ring[i], [e2, n2] = ring[(i + 1) % n], L = hyp(e2 - e1, n2 - n1), q = i * 4;
          ip.push(-e1, top, n1, -e2, top, n2, -e1, wallTop, n1, -e2, wallTop, n2);
          iu.push(u2 / (colW * 8), 0.505, (u2 + L) / (colW * 8), 0.505, u2 / (colW * 8), 0.53, (u2 + L) / (colW * 8), 0.53);
          u2 += L;
          ii.push(q, q + 2, q + 1, q + 1, q + 2, q + 3);
        }
        const pg = new THREE.BufferGeometry();
        pg.setAttribute('position', new THREE.Float32BufferAttribute(ip, 3));
        pg.setAttribute('uv', new THREE.Float32BufferAttribute(iu, 2));
        pg.setIndex(ii); fastNormals(pg); if (fac >= KF) shade(pg, tone);
        push(fac, pg);
      }
      // a concrete sunshade (chajja) over every window, exactly where the texture paints it: 2.58-2.69 m above
      // each floor, the window's width plus a hand each side, 0.55 m deep; drawn near the camera only
      if (kind !== 5 && kind < 6 && opts.ledges && !home) {
        for (let i = 0; i < n; i++) {
          const nb = bays[i];
          if (!nb) continue;
          const [e1, n1] = ring[i], [e2, n2] = ring[(i + 1) % n], L = hyp(e2 - e1, n2 - n1);
          const ue = (e2 - e1) / L, un = (n2 - n1) / L, oe = un * 0.55, on = -ue * 0.55; // outward (ring is CCW in e/n)
          const bw = L / nb, hw = 0.3 * bw, LC = ledges[Math.min(7, Math.max(0, Math.floor(e1 / 250))) + 8 * Math.min(7, Math.max(0, Math.floor(n1 / 250)))];
          for (let f = shop && street[i] ? 1 : 0; f < Math.min(floors, 8); f++) {
            const y = g0 + f * floorH + 2.69;
            for (let j = 0; j < nb; j++) {
              const c = (j + 0.5) * bw;
              const A = LC.room(7), q = LC.n; LC.n = q + 7;
              A[q] = e1 + ue * (c - hw); A[q + 1] = n1 + un * (c - hw); A[q + 2] = e1 + ue * (c + hw); A[q + 3] = n1 + un * (c + hw); A[q + 4] = oe; A[q + 5] = on; A[q + 6] = y;
            }
          }
        }
      }
      // roof
      const hip = home && farRoof(home, top); if (hip) { fastNormals(hip); const a = hr(), w = 0.72 + hr() * 0.2; home.tile = home.style === 'malabar' ? [0x5c3222, 0x67392a][a < 0.5 ? 0 : 1] : [0x7e4632, 0x864a34, 0x743e2d, 0x7b4a38][Math.floor(a * 4)]; shade(hip, (home.style === 'malabar' ? [0.62, 0.58, 0.55] : [0.9, 0.82, 0.78]).map((q) => Math.round(255 * q * w))); roofsTile.push(hip); }
      const contour = ring.map(([e, nn]) => new THREE.Vector2(-e, nn));
      const tris = THREE.ShapeUtils.triangulateShape(contour, []);
      if (hip) ; else if (tiled && !home) {
        // hip roof: eaves ring, ridge ring pulled in toward the centre and raised; tile courses run along the
        // eaves (u: metres round the eaves, v: metres up the slope)
        const rise = Math.min(2.6, 0.9 + Math.sqrt(area) * 0.12) + over, k = 0.42, ov = own ? 0.7 : 0.45;
        const rp = [], ri = [], ru = [];
        const eaves = ring.map(([e, nn]) => { const de = e - ce, dn = nn - cn, l = hyp(de, dn) || 1; return [e + de / l * ov, nn + dn / l * ov]; });
        let per = 0;
        for (let i = 0; i <= n; i++) {
          const [e, nn] = eaves[i % n], re = ce + (ring[i % n][0] - ce) * k, rn = cn + (ring[i % n][1] - cn) * k;
          if (i) per += hyp(e - eaves[i - 1][0], nn - eaves[i - 1][1]);
          const slope = hyp(hyp(e - re, nn - rn), rise + 0.15);
          rp.push(-e, top - 0.15 + over, nn, -re, top + rise, rn);
          ru.push(per / 3.2, 0, per / 3.2, slope / 2.4);
        }
        for (let i = 0; i < n; i++) { const a = i * 2, b2 = (i + 1) * 2, c2 = a + 1, d2 = b2 + 1; ri.push(a, c2, b2, b2, c2, d2); }
        for (const t of tris) ri.push(t[0] * 2 + 1, t[2] * 2 + 1, t[1] * 2 + 1);
        const rg = new THREE.BufferGeometry();
        rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
        rg.setAttribute('uv', new THREE.Float32BufferAttribute(ru, 2));
        rg.setIndex(ri); faceUp(rg); fastNormals(rg);
        // (new red tiles, sun-bleached ones, old ones gone dark, some mossy)
        const a = hr(), w = 0.72 + hr() * 0.28, T = a < 0.3 ? [1, 0.93, 0.88] : a < 0.6 ? [0.94, 0.95, 0.94] : a < 0.85 ? [0.74, 0.7, 0.7] : [0.68, 0.78, 0.6];
        shade(rg, T.map((q) => Math.round(255 * q * w)));
        roofsTile.push(rg);
      } else {
        // flat concrete terrace; most homes keep a black water tank up there
        if (house && rnd() < 0.55 && opts.tankGeo) {
          tanks.push(opts.tankGeo.clone().translate(-ce + (rnd() - 0.5) * 2, top, cn + (rnd() - 0.5) * 2));
        }
        const rp = []; ring.forEach(([e, nn]) => rp.push(-e, top, nn));
        const ri = []; for (const t of tris) ri.push(t[0], t[2], t[1]);
        const rg = new THREE.BufferGeometry();
        rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
        rg.setIndex(ri); faceUp(rg); fastNormals(rg);
        roofsFlat.push(rg);
      }
      // collider: the footprint's oriented box (principal axes)
      let bldBox = null; const nSol = this.colliders.length, flIn = g0 + (shop ? 0.14 : 0.05);
      if (area > 12) {
        // a rectangle-ish footprint gets its oriented box; an L, a wedge or a curved terrace gets a thin solid
        // slab along each wall instead (its box would cover the yard and the road beside it)
        const box = this._obb(ring, top), fill = area / (4 * box.hx * box.hz / 0.9216);
        // (the real churches, temples, mosques, schools and hospitals: where people are off to. life/Life.js)
        if (kind >= 6 && kind <= 10) (this.landmarks ||= []).push({ cx: box.cx, cz: box.cz, hx: box.hx, hz: box.hz, cos: box.cos, sin: box.sin, angle: box.angle, h: box.h, bld: { kind } });
        if (fill > 0.86 && ring.length <= 6) {
          // a plain box of a building can be walked into: Interiors builds its ground floor on demand
          if (kind !== 5 && kind < 6 && area > 24 && !place) {
            // (the floor at the door's own level: at the highest ground inside it, it was up to a metre over the step)
            const fl = g0 + (shop ? 0.14 : 0.05);
            const ceil = Math.min(fl + 3.0, top - 0.12);
            if (ceil - fl > 2.45) box.bld = { floor: fl, ceil, kind, house, shop, E0: this.E0, N0: this.N0, seed: (bi * 2654435761 ^ this.tx * 97 ^ this.tz * 31) >>> 0 };
          }
          this.colliders.push(box); if (box.bld) bldBox = box;
        }
        else for (let i = 0; i < n; i++) {
          const [e1, n1] = ring[i], [e2, n2] = ring[(i + 1) % n], L = hyp(e2 - e1, n2 - n1);
          if (L < 0.3) continue;
          const ue = (e2 - e1) / L, un = (n2 - n1) / L, me = (e1 + e2) / 2 - un * 0.3, mn = (n1 + n2) / 2 + ue * 0.3; // 0.3 m inside
          const ang = Math.atan2(-ue, un);
          this.colliders.push({ cx: -(this.E0 + me), cz: this.N0 + mn, hx: 0.3, hz: L / 2 + 0.15, cos: Math.cos(ang), sin: Math.sin(ang), angle: ang, h: top, kind: 'building', minX: Infinity, maxX: 0, minZ: 0, maxZ: 0, _q: 0 });
        }
      }
      return { home, block, ring, n, base, g0, top, wallTop, H, area, house, tiled, shop, street, hs, kind, ce, cn, floorH, floors, bays, box: bldBox, place, stand, mall, bi, cols: place && this.colliders.slice(nCol), sol: shop ? this.colliders.slice(nSol) : null, fl: flIn, ceil: Math.min(flIn + 3.0, top - 0.12) };
    };
    const finish = (B) => {
      const { ring, n, g0, wallTop, kind } = B;
      const says = this.sta?.named.get(B.bi); if (says !== undefined) { const [ml, en] = standWords(says); this.sta.wall(B, ml, { ml, board: ['#f0b71e', '#1d1a14', '#8a1f1c'] }, en, 2); }
      B.baz = this.baz?.by.get(B.bi)?.f ? this.baz : null; if (this.baz && B.home && this.baz.near(B.ce, B.cn).d < 30) (this.baz.homes ||= []).push([Math.round(-(this.E0 + B.ce)), Math.round(this.N0 + B.cn), Math.round(this.baz.near(B.ce, B.cn).d)]); if (B.place) placed.push(B); if (B.mall) this.sta?.wall(B, B.mall.name, boardOf('cinema'), nameOn('cinema', B.mall.name), true); if (B.stand) this.sta.raise(B.stand, B, bulbs, pre, hidden);
      if (opts.details === 'shops') { if (B.shop) this._details(D, B, rnd); } else if (opts.details ?? opts.ledges) { this._details(D, B, rnd); if (B.house && !B.shop && B.area <= 650) plots.push(B); if (B.home || B.block) homes.push(B); }
      if (B.baz) { const c = Math.min(3, Math.max(0, Math.floor(B.ce / 500))) + 4 * Math.min(3, Math.max(0, Math.floor(B.cn / 500))); B.baz.dress(B.bi, B, D, c, B.boards || [], roofsTile); }
      // festival lights: strings of bulbs along the eaves (and a second row lower down on the bigger ones) of every
      // church (warm white), temple (orange and yellow chains) and mosque (green and white), lit after dark
      if (kind >= 6 && kind <= 8 && opts.festive !== false) {
        const PAL = kind === 6 ? [[1, 0.9, 0.7]] : kind === 7 ? [[1, 0.55, 0.12], [1, 0.85, 0.2], [1, 0.3, 0.1]] : [[0.25, 1, 0.35], [1, 1, 0.9]];
        const rows = [wallTop + 0.08, ...(wallTop - g0 > 6 ? [g0 + (wallTop - g0) * 0.55] : [])];
        for (const [ri, y] of rows.entries()) for (let i = 0; i < n; i++) {
          const [e1, n1] = ring[i], [e2, n2] = ring[(i + 1) % n], L = hyp(e2 - e1, n2 - n1);
          if (L < 0.5) continue;
          const ue = (e2 - e1) / L, un = (n2 - n1) / L, oe = un * 0.25, on = -ue * 0.25;   // a hand's width out from the wall
          for (let d = 0; d < L; d += 0.55) {
            const sag = ri ? 0 : Math.sin((d / L) * Math.PI) * Math.min(0.35, L * 0.02);   // the string droops between the corners
            bulbs.p.push(-(e1 + ue * d + oe), y - sag, n1 + un * d + on);
            const c = PAL[Math.floor(d / 0.55) % PAL.length]; bulbs.c.push(...c);
          }
        }
      }
    };
    const plots = [], placed = [], homes = [];
    yield* this.bxSteps(() => { if (!this._due()) return false; this._ys = performance.now(); return true; });   // (the outlines, for doors and garden walls)
    for (let bi = 0; bi < N; bi++) {
      if (this._due()) { yield 'tile:buildings+main'; this._ys = performance.now(); }
      const B = hidden[bi] ? null : shell(bi);
      if (!B) continue;
      if (this._due()) { yield 'tile:buildings+main'; this._ys = performance.now(); }
      finish(B);
    }
    // (the garden walls last, when it's known where every door and shop front is: one ran straight across a shop's)
    for (const B of placed) { const was = this.entrances?.length || 0; addEntrance(this, B, C, B.cols, TILE); if ((this.entrances?.length || 0) === was) this.sta?.wall(B, B.place.name, boardOf(B.place.kind), nameOn(B.place.kind, B.place.name)); }   // (no room for a way in: its name on the wall, at least)
    for (const B of plots) { if (this._due()) { yield 'tile:buildings+main'; this._ys = performance.now(); } this._compound(D, B, rnd); }
    // (the homes' plans, now that it's known where their doors and gates are)
    const villas = [], plans = []; for (const B of homes) { if (this._due()) { yield 'tile:buildings+homes'; this._ys = performance.now(); } if (B.block && !B.porch) B.porch = frameOf(B); const Q = B.porch; if (!Q) continue; const V = planOf(this, B), x = -(this.E0 + Q.e), z = this.N0 + Q.n; villas.push(new Home({ tile: this, o: packPlan(V, plans), at: { e: Q.e, n: Q.n, ue: Q.ue, un: Q.un, y: B.g0 }, ox: x, oz: z, ...(B.block || B.home.odd ? { x: x - Q.ue * (V.w[0] + V.w[1]) / 2 - Q.un * (V.z[0] + V.z[1]) / 2, z: z + Q.un * (V.w[0] + V.w[1]) / 2 - Q.ue * (V.z[0] + V.z[1]) / 2 } : { x: x + Q.un * 4, z: z + Q.ue * 4 }), r: Math.max(V.w[1] - V.w[0], V.z[1] - V.z[0]) / 2, box: B.box, plain: B.block ? null : Q.plain })); if (B.home?.parked && !this._wayOut(B)) { const c = B.home.parked.col; if (c) { c.h = -1e9; c.hx = c.hz = 0; } B.home.parked = null; } if (B.home?.parked) { const K = B.home.parked, [e, n] = [Q.e + Q.un * K.z + Q.ue * K.s, Q.n - Q.ue * K.z + Q.un * K.s], out = Math.atan2(-Q.un, -Q.ue); (this.parkedCars ||= []).push({ col: K.col, type: K.type, color: K.color, x: -(this.E0 + e), z: this.N0 + n, rot: K.back ? out : out + Math.PI, out, way: B.home.gate || 0 }); } }
    this._wayM = null; this.plans = Float32Array.from(plans); this.villas = villas;   // (both at once, when all is there: this goes on over many pictures, and a house asked for its plan in between had none)
    yield 'tile:bmerge';
    const out = [];
    // (merged in batches of ~40k vertices, a pause between: one merge of a whole tile's walls of a kind took a tenth of
    // a second, the game stalling with it)
    const batches = (geos) => { const B = [[]]; let nv = 0; for (const g of geos) { const c = g.attributes.position.count; if (nv + c > 40000 && B[B.length - 1].length) { B.push([]); nv = 0; } B[B.length - 1].push(g); nv += c; } return B; };
    const due = () => { if (!this._due()) return false; this._ys = performance.now(); return true; };
    for (const [fac, geos] of byMat) for (const part of batches(geos)) { if (this._due()) { yield 'tile:bmerge+'; this._ys = performance.now(); } const g = yield* mergeSteps(part, due); if (g) { const m = new THREE.Mesh(g, M.facades[fac] || M.facades[6]); m.castShadow = !!opts.shadows; m.receiveShadow = true; out.push(m); } }
    const strip = (gs) => gs.map((g) => { for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); return g; });
    for (const part of roofsTile.length ? batches(roofsTile) : []) { if (this._due()) { yield 'tile:bmerge+'; this._ys = performance.now(); } const g = yield* mergeSteps(part, due); if (g) { const m = new THREE.Mesh(g, M.klRoofTile); m.castShadow = !!opts.shadows; m.name = 'roofsTile'; out.push(m); } }
    // ledges in 250 m chunks, drawn near the camera only. A chunk keeps its sunshades as 7 numbers each; the world makes
    // its mesh (8 corners, 3 quads: top, front, underside) when the camera comes within reach and lets it go again
    // after (all of them made up front: a quarter of a gigabyte for the tiles round the player, nearly all never drawn)
    for (let c = 0; c < 64; c++) {
      const L = ledges[c];
      if (!L.length) continue;
      const m = new THREE.Mesh(new THREE.BufferGeometry(), M.klLedge || M.klRoofFlat); m.name = 'ledges'; m.castShadow = !!opts.shadows; m.receiveShadow = true;
      m.userData.cc = [(c % 8) * 250 + 125, Math.floor(c / 8) * 250 + 125]; m.userData.ledge = L.done(); m.visible = false;
      out.push(m); ledges[c] = null;
    }
    // (the flat roofs and the tanks merged in steps too: a town's, at once, took up to 50 ms)
    if (roofsFlat.length) { if (this._due()) { yield 'tile:bmerge+'; this._ys = performance.now(); } const g = yield* mergeSteps(strip(roofsFlat), due); if (g) out.push(new THREE.Mesh(g, M.klRoofFlat)); }
    if (tanks.length) { if (this._due()) { yield 'tile:bmerge+'; this._ys = performance.now(); } const g = yield* mergeSteps(tanks, due); if (g) out.push(new THREE.Mesh(g, M.klTank)); }
    if (this.sta?.pumps.length) this.sta.raisePumps(bulbs, pre, hidden);
    if (this.sta && this.prk.sites.length) { yield 'tile:depots'; yield* depots(this.sta, this.prk.sites, pre, hidden, standWords, () => { if (!this._due()) return false; this._ys = performance.now(); return true; }); }   // (the towns' large bus stands: places/Depot.js)
    if (M.worship) out.push(...trusses(this, M.worship.paint, opts.shadows));   // (steel bridges: places/Truss.js)
    if (M.worship && this.lig.all.length) out.push(...this.lig.build(M.worship.paint, opts.shadows)); if (M.worship && this.sig.all.length) out.push(...this.sig.build(M.worship.paint, opts.shadows)); if (M.worship && this.frt.all.length) { yield 'tile:fort'; out.push(...this.frt.build(M.worship.paint, opts.shadows, M.klKerb)); }
    if (this.fal?.all.length) { yield 'tile:falls'; out.push(...this.fal.build(M, { shadows: opts.shadows, low: (opts.palms ?? 1) < 0.7 })); }   // (a waterfall: places/Falls.js)
    if (M.worship) { yield 'tile:parks'; out.push(...(yield* this.prk.build(M.worship.paint, opts.shadows, bulbs, () => { if (!this._due()) return false; this._ys = performance.now(); return true; }))); }   // (places/Parks.js)
    if (this.lan) { yield 'tile:lanes'; out.push(...this.lan.build({ paint: M.worship.paint, yard: M.klYard }, opts.shadows)); }
    if (bulbs.p.length && M.klFestive) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(bulbs.p, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(bulbs.c, 3));
      const pts = new THREE.Points(g, M.klFestive); pts.name = 'festive'; pts.renderOrder = 2; out.push(pts);
    }
    if (this.wor) { yield 'tile:worship+'; out.push(...this.wor.build(M.worship, opts.shadows)); }
    if (this.baz) { yield 'tile:bazaar'; out.push(...this.baz.build(M, opts.shadows)); }
    if (this.side && M.worship) { yield 'tile:wayside'; out.push(...(yield* this.side.build(M, opts.shadows))); }
    if (this.sta?.all.length || this.sta?.signs.length) { yield 'tile:stands'; out.push(...(yield* this.sta.build({ paint: M.worship.paint, yard: M.klYard }, opts.shadows, () => { if (!this._due()) return false; this._ys = performance.now(); return true; }))); }
    yield 'tile:bdetail';
    if (opts.details ?? opts.ledges) out.push(...(yield* this._detailMeshes(D, M, opts)));
    return out;
  }

  // Building details, near the camera only: split AC units on the walls of shops and flats, PVC downpipes off the
  // terraces, balconies on two-storey houses, the compound wall round a house plot with its gate toward the road
  // (walls are solid), and a soft dark skirt where every wall meets the ground.
  _details(D, B, rnd) {
    const { ring, n, base, g0, top, wallTop, area, house, tiled, shop, street, hs, ce, cn, floorH, floors, bays } = B;
    const ch = (e, nn) => Math.min(3, Math.max(0, Math.floor(e / 500))) + 4 * Math.min(3, Math.max(0, Math.floor(nn / 500)));
    const C0 = ch(ce, cn);
    const m4 = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3();
    // a prop standing on edge i at fraction t, `out` metres off the wall, facing outward
    const place = (list, i, t, y, out, sx = 1, sy = 1) => {
      const [e1, n1] = ring[i], [e2, n2] = ring[(i + 1) % n], L = hyp(e2 - e1, n2 - n1), ue = (e2 - e1) / L, un = (n2 - n1) / L;
      const e = e1 + (e2 - e1) * t + un * out, nn = n1 + (n2 - n1) * t - ue * out;
      Z.set(-un, 0, -ue); X.crossVectors(Y, Z);
      m4.makeBasis(X.multiplyScalar(sx), Y.clone().multiplyScalar(sy), Z).setPosition(-e, y, nn);
      list.push([m4.clone(), C0]);
    };
    const edges = []; for (let i = 0; i < n; i++) { const [e1, n1] = ring[i], [e2, n2] = ring[(i + 1) % n]; edges.push([i, hyp(e2 - e1, n2 - n1)]); }
    // AC units (flats, shops, offices; the odd better-off house), on the pier between two windows
    if (!B.home) if ((!house && rnd() < 0.6) || (house && floors >= 2 && rnd() < 0.2)) {
      const k = 1 + Math.floor(rnd() * Math.min(4, floors));
      for (let j = 0; j < k; j++) {
        const i = Math.floor(rnd() * n), nb = bays[i];
        if (nb < 2) continue;
        const f = shop ? 1 + Math.floor(rnd() * Math.max(1, floors - 1)) : Math.floor(rnd() * floors);
        if (f >= floors) continue;
        place(D.props.ac, i, (1 + Math.floor(rnd() * (nb - 1))) / nb, g0 + f * floorH + 1.2, 0.2);
      }
    }
    // downpipe from the terrace at a corner
    if (!tiled && !B.home && rnd() < 0.6) {
      const [i, L] = edges[Math.floor(rnd() * n)];
      if (L > 1.5) place(D.props.pipe, i, 0.3 / L, base, 0.08, 1, wallTop - base);
    }
    // balcony on the long side of a two-storey house
    if (house && !B.home && floors >= 2 && rnd() < 0.55) {
      const [i, L] = edges.reduce((a, b) => (b[1] > a[1] ? b : a)), nb = bays[i];
      if (L > 4 && nb) { const j = Math.floor(nb / 2); place(D.props.balc, i, (j + 0.5) / nb, g0 + floorH - 0.05, 0, Math.min(3.6, (L / nb) * 0.95)); }
    }
    // ground contact: a dark skirt round the footprint, fading out over ~1.2 m
    {
      const A = D.ao[C0];
      for (let i = 0; i < n; i++) {
        const [e1, n1] = ring[i], [e2, n2] = ring[(i + 1) % n], L = hyp(e2 - e1, n2 - n1);
        if (L < 0.3) continue;
        const oe = (n2 - n1) / L * 1.2, on = -(e2 - e1) / L * 1.2;
        const y1 = this.heightAt(e1, n1) + 0.05, y2 = this.heightAt(e2, n2) + 0.05, y3 = this.heightAt(e2 + oe, n2 + on) + 0.05, y4 = this.heightAt(e1 + oe, n1 + on) + 0.05;
        // (the wall's foot a b, dark; c d out from it, clear: a c b, a d c)
        const xc = -(e2 + oe), zc = n2 + on, xd = -(e1 + oe), zd = n1 + on;
        A.p.push3(-e1, y1, n1); A.p.push3(xc, y3, zc); A.p.push3(-e2, y2, n2); A.p.push3(-e1, y1, n1); A.p.push3(xd, y4, zd); A.p.push3(xc, y3, zc);
        const T = A.c.room(24), o = A.c.n; T.fill(0, o, o + 24); T[o + 3] = T[o + 11] = T[o + 15] = 0.42; A.c.n = o + 24;
      }
    }
    addPorch(this, D, B, C, TILE);   // (its door, and what is before it)
    // each shop's own front and board, over the facade's painted ones, on the sides toward a road
    if (shop) {
      let h = Math.imul(Math.round(ce * 7) ^ Math.round(cn * 13), 0x9e3779b1) >>> 0; const R = () => ((h = (Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0) / 4294967296);
      const next = (two) => (two ? (D.nb[1] = (D.nb[1] + 27) % TWO) : (D.nb[0] = (D.nb[0] + 45) % ONE));
      const list = (B.boards = []); if (B.box?.bld) B.box.bld.shops = list; const real = this.sells, used = (this._sold ||= new Set());   // (what's sold where: the map's own shops)
      for (const [i, L] of edges) if (L > 2.2 && bays[i] && street[i]) { const [e1, n1] = ring[i], [e2, n2] = ring[(i + 1) % n]; for (let a = 0, k = Math.max(1, Math.round(L / 7)); a < k; a++) { const f = (a + 0.5) / k; layPorch(this, { e: e1 + (e2 - e1) * f, n: n1 + (n2 - n1) * f, ue: (e2 - e1) / L, un: (n2 - n1) / L, hw: L / k / 2, d: 1.6, y: -1e9, sw: 0, sl: 0, slope: 0, rise: 0, way: 4.5, wide: L / k / 2 }); } }   // (room to walk up to it)
      const turnAt = (i) => { const [a, b] = ring[(i + n - 1) % n], [c, d] = ring[i], [e, f] = ring[(i + 1) % n], l = hyp(c - a, d - b) * hyp(e - c, f - d) || 1, q = ((c - a) * (e - c) + (d - b) * (f - d)) / l; return q > -0.5 && q < 0.64; }; let before = -2, zero = -1;   // (a corner, and not a bend in the wall)
      for (const [i, L] of edges) {
        const k0 = list.length, corner = L > 2.2 && bays[i] && street[i] ? { a: before === i - 1 && k0 && turnAt(i) ? list[k0 - 1][2] : -1, b: i === n - 1 && zero >= 0 && turnAt(0) ? list[zero][2] : -1 } : null;
        if (L > 2.2 && bays[i] && street[i]) addShops(D.boards[C0], ...ring[i], ...ring[(i + 1) % n], bays[i], g0, floorH, next, R, Math.min(hs[i], hs[(i + 1) % n]) - 0.15, list, (t) => { const [e1, n1] = ring[i], [e2, n2] = ring[(i + 1) % n]; return this.heightAt(e1 + (e2 - e1) * t + (n2 - n1) / L * 0.8, n1 + (n2 - n1) * t - (e2 - e1) / L * 0.8); }, real && ((t, w) => { const [e1, n1] = ring[i], [e2, n2] = ring[(i + 1) % n]; return takeShop(real, used, e1 + (e2 - e1) * t - (n2 - n1) / L * 3, n1 + (n2 - n1) * t + (e2 - e1) / L * 3, Math.max(6.5, w * 0.7)); }), corner);
        if (list.length > k0) { before = i; if (i === 0) zero = k0; }
      }
      // (each of them a shop to look and walk into: world/StreetShops.js)
      if (B.ceil - B.fl > 2.4) { const of = { ring, sol: B.sol || [], floor: B.fl, ceil: B.ceil, seed: (B.bi * 2654435761 ^ this.tx * 97 ^ this.tz * 31) >>> 0, all: [] }; for (const [e, q, i, wide, shut, from, count, ue, un, pw] of list) { const S = { t: this, of, floor: of.floor, e, n: q, x: -(this.E0 + e), z: this.N0 + q, nx: -un, nz: -ue, i, wide, shut: !!shut, from, count, chunk: C0, pw, key: `${Math.round(wide * 100)}:${i}:${Math.round(e * 10)}:${Math.round(q * 10)}` }; of.all.push(S); (this.shopList ||= []).push(S); } shopSteps(this, D, of.all, C, TILE); }
    }
    // shopfronts on the sides facing a road: a sloping awning per bay, a projecting sign, and the clutter out
    // front (crates of produce, plastic chairs, a scooter or two parked on the footpath)
    if (shop && !B.stand) for (const [i, L] of edges) {
      if (L < 3.5 || !bays[i]) continue;
      const [e1, n1] = ring[i], [e2, n2] = ring[(i + 1) % n], ue = (e2 - e1) / L, un = (n2 - n1) / L;
      if (!this.nearRoad((e1 + e2) / 2 + un * 7, (n1 + n2) / 2 - ue * 7, 7, 9)) continue;
      const nbays = bays[i] || 1, bw = L / nbays, yb = g0;
      for (let b = 0; b < nbays; b++) {
        const t = (b + 0.5) / nbays;
        // the shop's board is from 2.34 m up: the awning hangs just under it, never over its name
        // (not out over the carriageway, where it would hang at a car's roof; and clear of the ground in front, a street
        // higher than the shop floor included)
        if (rnd() < 0.7) {
          const ae = e1 + (e2 - e1) * t + un * 1.4, an = n1 + (n2 - n1) * t - ue * 1.4;
          if (!this.onRoad(ae, an, 0.3, -1, 9)) {
            const front = Math.max(this.heightAt(ae, an), this.roadSurface?.(ae, an, yb + 3) ?? -Infinity);
            const tr = rnd(); if (front < yb + 0.15 && !B.baz) { place(D.props.awning, i, t, yb + 2.2, 0, bw * 0.96); D.tint.awning.push(tr); }
          }
        }
        if (b > 0 && floors >= 2 && rnd() < 0.3 && !B.baz && this.heightAt(e1 + (e2 - e1) * b / nbays + un, n1 + (n2 - n1) * b / nbays - ue) < yb + 0.7) place(D.props['sign' + Math.floor(rnd() * 8)], i, b / nbays, yb + 3.55, 0);
        const r = rnd();
        const fe = e1 + (e2 - e1) * t + un * 1.2, fn = n1 + (n2 - n1) * t - ue * 1.2;
        if (r < 0.4 && (this.onRoad(fe, fn, 0.4, -1, 9) || porchY(this, fe, fn, 1e4) > -1e4)) continue;   // (nor on the steps up to the shop)
        if (r < 0.25) place(D.props.crate, i, t + (rnd() < 0.5 ? -1 : 1) * Math.max(0.2, 0.5 - 0.42 / bw) / nbays, this.heightAt(e1 + (e2 - e1) * t + un, n1 + (n2 - n1) * t - ue) + 0.01, 0.9 + rnd() * 0.5);
        else if (r < 0.4) { const u = t + (rnd() - 0.5) * 0.5 / nbays, y = this.heightAt(e1 + (e2 - e1) * t + un, n1 + (n2 - n1) * t - ue) + 0.01, o = 1.2 + rnd() * 0.6; place(D.props.chair, i, u, y, o); const yw = Math.atan2(-un, -ue); for (const [a, k] of CHAIRS) { const e = e1 + (e2 - e1) * u + un * o - ue * a, q = n1 + (n2 - n1) * u - ue * o - un * a; (this.seatList ||= []).push({ x: -(this.E0 + e), z: this.N0 + q, y: y + 0.41, yaw: yw + k }); } }
        else if (r < 0.48) {
          // scooters park nose-in to the shop, at right angles to the wall
          const e = e1 + (e2 - e1) * t + un * 2.4, nn = n1 + (n2 - n1) * t - ue * 2.4;
          if (!this.onRoad(e, nn, 0.5, -1, 9) && !(porchY(this, e, nn, 1e4) > -1e4)) {
            Z.set(-un, 0, -ue); X.crossVectors(Y, Z);
            m4.makeBasis(X, Y, Z).setPosition(-e, this.heightAt(e, nn) + 0.15, nn);
            D.props.scooter.push([m4.clone(), C0]); D.tint.scooter.push(rnd());
          }
        }
      }
    }
  }

  // can the car in this house's car porch get out to the road: no other plot's wall, house or pole before its gate. (Where there is one the porch stands empty: nobody's car got in there either)
  _wayOut(B) {
    const C = B.home.car, Q = B.porch; if (!C || !Q) return false; const M = this._wayM ||= (() => { const m = new Map(); for (const c of this.colliders) if ((c.kind === 'barrier' && !c.porch && !(c.gate && c.hx < 0.1)) || c.kind === 'pole') { const r = Math.max(c.hx, c.hz), a0 = Math.floor((c.cx - r) / 16), a1 = Math.floor((c.cx + r) / 16), b0 = Math.floor((c.cz - r) / 16), b1 = Math.floor((c.cz + r) / 16); for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) { const k = a * 65536 + b, l = m.get(k); if (l) l.push(c); else m.set(k, [c]); } } return m; })();
    const far = (B.home.gate || 7) + 1.5; for (let q = 1; q <= far; q += 0.3) for (let s = C.a + 0.6; s <= C.b - 0.55; s += 0.4) { const e = Q.e + Q.un * q + Q.ue * s, n = Q.n - Q.ue * q + Q.un * s; if (q > 1.5 && this.inBuilding(e, n, 0.05)) return false; const x = -(this.E0 + e), z = this.N0 + n; for (const c of M.get(Math.floor(x / 16) * 65536 + Math.floor(z / 16)) || []) { const dx = x - c.cx, dz = z - c.cz; if (Math.abs(dx * c.cos - dz * c.sin) < c.hx && Math.abs(dx * c.sin + dz * c.cos) < c.hz) return false; } }
    return true;
  }

  _compound(D, B, rnd) {
    const { ring, area, ce, cn, shop, house } = B, C0 = Math.min(3, Math.max(0, Math.floor(ce / 500))) + 4 * Math.min(3, Math.max(0, Math.floor(cn / 500)));
    // Compound wall round the house plot. Kerala homes nearly all stand in a walled compound: a 1.2-1.8 m wall of
    // plastered brick or laterite along the plot line, pillars and a steel gate to the road, the house set back
    // ~3 m (the building rules' front yard). The plot is the house's own rectangle grown by a yard on each side
    // (a deeper one toward the road); where it would run onto a road the wall steps back to the road edge,
    // neighbouring plots share a wall, and it is solid.
    if (!house || area > 650 || shop || rnd() > 0.92) return; if (this.prk?.open(-(this.E0 + ce), this.N0 + cn)) return;   // (a house in a park or on a bus stand's ground has no garden of its own)
    let sxx = 0, syy = 0, sxy = 0;
    for (const [e, nn] of ring) { const a = e - ce, b = nn - cn; sxx += a * a; syy += b * b; sxy += a * b; }
    const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), ux = Math.cos(th), uy = Math.sin(th);
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [e, nn] of ring) { const a = (e - ce) * ux + (nn - cn) * uy, b = -(e - ce) * uy + (nn - cn) * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const W2 = (a, b) => [ce + ux * a - uy * b, cn + uy * a + ux * b];
    // which side faces the nearest road (that is the front, with the gate)
    const sides = [[a1, 0, 1, 0], [a0, 0, -1, 0], [0, b1, 0, 1], [0, b0, 0, -1]];
    let front = -1, fd = Infinity;
    sides.forEach(([sa, sb, da, db], k) => { for (let d = 2; d <= 16; d += 2) { const p = W2(sa + da * d, sb + db * d); if (this.onRoad(p[0], p[1], 0.5, -1, 9)) { if (d < fd) { fd = d; front = k; } break; } } });
    const yard = [1.4 + rnd() * 1.2, 1.4 + rnd() * 1.2, 1.6 + rnd() * 1.4, 1.6 + rnd() * 1.4].map((m, k) => (k === front ? 3 + rnd() * 3 : m));
    // (the front is the side its door is on: the gate straight before the door, and room for its porch and steps)
    // (a house with a car porch: a gate wide enough for the car, in line with it. It was a gate for people before the door, and no car could ever have come in or out)
    let doorAt = null; const car = (B.porch && B.home?.car) || null, HG = car ? 1.95 : 1.45;
    if (B.porch) {
      const Q = B.porch, oa = Q.un * ux - Q.ue * uy, ob = -Q.un * uy - Q.ue * ux, k = sides.reduce((m, s, i) => (s[2] * oa + s[3] * ob > sides[m][2] * oa + sides[m][3] * ob ? i : m), 0), deep = front >= 0 ? yard[front] : 4;
      if (front >= 0 && k !== front) yard[front] = 2;
      front = k; doorAt = [(Q.e - ce) * ux + (Q.n - cn) * uy, -(Q.e - ce) * uy + (Q.n - cn) * ux];
      const [sa, sb, da, db] = sides[k], in0 = (sa - doorAt[0]) * da + (sb - doorAt[1]) * db;   // (how far in from the plot's side the door's wall is)
      yard[k] = Math.max(deep, Q.out + 1.5 - in0, car ? car.z + 1.6 - in0 : 0);
      if (car) { const at = (s) => { const e = Q.e + Q.ue * s - ce, n = Q.n + Q.un * s - cn; return [e * ux + n * uy, -e * uy + n * ux]; }; for (const s of [car.a - 0.75, car.b + 0.75]) { const [a, b] = at(s); yard[0] = Math.max(yard[0], a - a1); yard[1] = Math.max(yard[1], a0 - a); yard[2] = Math.max(yard[2], b - b1); yard[3] = Math.max(yard[3], b0 - b); } doorAt = at((car.a + car.b) / 2); }   /* (the plot takes in all of the car porch) */
    }
    const A0 = a0 - yard[1], A1 = a1 + yard[0], B0 = b0 - yard[3], B1 = b1 + yard[2];
    const corners = [[A1, B0], [A1, B1], [A0, B1], [A0, B0]];      // sides: +a, +b, -a, -b
    const sideOf = [0, 2, 1, 3];                                  // corner edge i -> index in `sides`
    const hm = B.home, laterite = rnd() < (hm ? (hm.style === 'trad' ? 0.45 : 0.12) : 0.35), j = 0.85 + rnd() * 0.2;
    const top0 = hm && !laterite ? [16, 8, 0].map((q) => ((hm.wall >> q & 255) / 255) ** 2.2 * 0.78) : laterite ? [0.24 * j, 0.09 * j, 0.045 * j] : [0.36 * j, 0.35 * j, 0.32 * j], low = laterite ? [0.12, 0.05, 0.03] : [0.08, 0.09, 0.05];
    const W = D.walls[C0], HW = 1.25 + rnd() * 0.4, T = 0.1;
    if (!D.wallCells) D.wallCells = new Map();   // (whose wall stands there: a neighbour's is shared)
    const cell = (e, nn) => Math.round(e * 2) * 100003 + Math.round(nn * 2);
    // (x0, x1: how much further it goes at each end - at the plot's corners half its thickness, into the other wall)
    const piece = (a, b, x0 = 0, x1 = 0) => {
      let de = b[0] - a[0], dn = b[1] - a[1], L = hyp(de, dn);
      if (L < 0.5) return;
      // (never across the way to a church, a temple or a mosque, nor over a pitch or a landing on the river: up to it, and on beyond it)
      { const no = (u) => { const x = -(this.E0 + a[0] + de * u), z = this.N0 + a[1] + dn * u; return !!(this.wor?.all.length && this.wor.keep(x, z) || this.sta?.all.length && this.sta.at(x, z) || this.lan?.near(-x - this.E0, z - this.N0, 0.3) || this.gro?.near.length && this.gro.at(x, z, 0.6) || this.prk?.near(-x - this.E0, z - this.N0, 0.4) || this.prk?.within(x, z)); }, k = Math.max(2, Math.ceil(L / 0.8)); let hit = 0; for (let q = 0; q <= k; q++) if (no(q / k)) hit++; if (hit > k) return; if (hit) { if (L < 1.4) return; const m = [a[0] + de / 2, a[1] + dn / 2]; piece(a, m, x0, 0); piece(m, b, 0, x1); return; } }
      if (x0 || x1) { a = [a[0] - de / L * x0, a[1] - dn / L * x0]; b = [b[0] + de / L * x1, b[1] + dn / L * x1]; de = b[0] - a[0]; dn = b[1] - a[1]; L = hyp(de, dn); }
      const ne = -dn / L * T, nn = de / L * T, ya = this.heightAt(a[0], a[1]) - 0.1, yb = this.heightAt(b[0], b[1]) - 0.1;
      // (each face p1 p2 p3 p4, two triangles; the first two corners in c1, the others in c2)
      const at = (p, o, y, col) => { W.p.push3(-(p[0] + ne * o), y, p[1] + nn * o); W.c.push3(col[0], col[1], col[2]); };
      for (let o = 1; o >= -1; o -= 2) { at(a, o, ya, low); at(b, o, yb, low); at(b, o, yb + HW, top0); at(a, o, ya, low); at(b, o, yb + HW, top0); at(a, o, ya + HW, top0); }
      at(a, 1, ya + HW, top0); at(b, 1, yb + HW, top0); at(b, -1, yb + HW, top0); at(a, 1, ya + HW, top0); at(b, -1, yb + HW, top0); at(a, -1, ya + HW, top0);
      const ang = Math.atan2(-de / L, dn / L);
      this.colliders.push({ cx: -(this.E0 + (a[0] + b[0]) / 2), cz: this.N0 + (a[1] + b[1]) / 2, hx: 0.15, hz: L / 2, cos: Math.cos(ang), sin: Math.sin(ang), angle: ang, h: Math.max(ya, yb) + HW, kind: 'barrier', minX: Infinity, maxX: 0, minZ: 0, maxZ: 0, _q: 0 });
    };
    const blocked = (e, nn) => { if (e < 0.5 || nn < 0.5 || e > TILE - 0.5 || nn > TILE - 0.5) return true; const c = this.classAt(e, nn); return c === C.building || c === C.water || c === C.sea; };
    for (let i = 0; i < 4; i++) {
      const [pa, pb] = corners[i], [qa, qb] = corners[(i + 1) % 4], L = hyp(qa - pa, qb - pb), isFront = sideOf[i] === front;
      const gate = isFront && L > 5 ? (doorAt ? Math.max(HG + 0.45, Math.min(L - HG - 0.45, ((doorAt[0] - pa) * (qa - pa) + (doorAt[1] - pb) * (qb - pb)) / L)) : L / 2) : -1;
      let run = null, last = null, kRun = 0, r0 = 0, r1 = 0;
      const P = [], end = () => { if (run && last !== run) P.push([run, last, r0, r1]); run = null; };
      // (to the corner itself: the last step fell short of it, up to a metre, and the plot's corners stood open)
      const nd = Math.max(1, Math.ceil(L - 0.05));
      // (and right up to the gate's pillars: it stopped at the last whole step, a gap of up to a metre beside each)
      const at = Array.from({ length: nd + 1 }, (_, q) => (q / nd) * L); if (gate >= 0) { at.push(gate - HG, gate + HG); at.sort((a, b) => a - b); }
      for (const d of at) {
        const t = d / L;
        let a = pa + (qa - pa) * t, b = pb + (qb - pb) * t, pe = ce + ux * a - uy * b, pn = cn + uy * a + ux * b, k = 0;
        // onto a road: step back toward the house until it is off the carriageway (the wall runs along the road edge)
        for (; k < 16 && this.onRoad(pe, pn, 0.7, -1, 9); k++) { a *= 0.93; b *= 0.93; pe = ce + ux * a - uy * b; pn = cn + uy * a + ux * b; }
        // (a piece is drawn straight from its first point to its last: where the step back changes, the points are
        // no longer in line, so the piece ends there; a straight run would cut across the road)
        const step = run && k !== kRun ? last : null, r = r1;
        if (step) end();
        kRun = k;
        const inHouse = a > a0 - 0.6 && a < a1 + 0.6 && b > b0 - 0.6 && b < b1 + 0.6;
        const own = D.wallCells.get(cell(pe, pn)), shared = own !== undefined && own !== B;
        // (and clear of a junction's corners: the corner plot's wall is set back there, so a car turning into the
        // side road has room to swing round)
        const ok = !inHouse && !shared && !inPorch(this, pe, pn, 0.15) && !inPorch(this, pe, pn, 0, true, B.porch?.P) && !blocked(pe, pn) && !this.inBuilding(pe, pn, 0.12) && !this.onRoad(pe, pn, 0.7, -1, 9) && !(gate >= 0 && Math.abs(d - gate) < HG - 0.01) && !this._nearJunction?.(pe, pn, 3, 3);
        if (ok) { if (own === undefined) D.wallCells.set(cell(pe, pn), B); last = [pe, pn]; r1 = d;
          // (joined up over the step, if that keeps off the road: stood as separate slabs with a metre's gap between)
          if (step && ![0.25, 0.5, 0.75].some((f) => this.onRoad(step[0] + (pe - step[0]) * f, step[1] + (pn - step[1]) * f, 0.6, -1, 9))) P.push([step, last, r, d]);
          if (!run) { run = last; r0 = d; } }
        else end();
      }
      end();
      // (a length of under 1.6 m by itself, neither at a corner nor by the gate, isn't built: a slab standing in the grass)
      for (let k = 0; k < P.length;) {
        let m = k; while (m + 1 < P.length && P[m + 1][2] - P[m][3] < 1.3) m++;
        const s0 = P[k][2], s1 = P[m][3], by = s0 < 0.1 || s1 > L - 0.1 || (gate >= 0 && Math.min(Math.abs(s0 - gate), Math.abs(s1 - gate)) < HG + 1.35);
        if (by || s1 - s0 >= 1.6) for (let q = k; q <= m; q++) piece(P[q][0], P[q][1], P[q][2] < 0.1 ? T : 0, P[q][3] > L - 0.1 ? T : 0);
        k = m + 1;
      }
      if (gate >= 0) {
        const t = gate / L, ga = pa + (qa - pa) * t, gb = pb + (qb - pb) * t;
        let k = 1, g = W2(ga, gb);
        const de = (qa - pa) * ux - (qb - pb) * uy, dn = (qa - pa) * uy + (qb - pb) * ux, l = hyp(de, dn) || 1, ue = de / l, un = dn / l;
        // (both its ends off the road, not only its middle: where a lane runs by at a slant, one end stood 0.6 m out in it)
        const inRoad = (g) => [0, HG + 0.15, -HG - 0.15].some((q) => this.onRoad(g[0] + ue * q, g[1] + un * q, 0.4, -1, 9));
        for (let s2 = 0; s2 < 16 && inRoad(g); s2++) { k *= 0.93; g = W2(ga * k, gb * k); }
        if (!blocked(...g) && !inRoad(g) && !this._nearJunction?.(g[0], g[1], 3, 3)) {
          const Q = B.porch, way = Q ? (g[0] - Q.e) * Q.un - (g[1] - Q.n) * Q.ue : 9;
          if (Q?.P) { Q.P.way = Math.min(8, way + 2.5); if (car) Q.P.drive = { a: car.a - 0.2, b: car.b + 0.2, z1: Math.min(way + 6, 16) }; }   // (no tree in the way in)
          if (B.home?.yard && way > 2) { B.home.yard.z1 = Math.min(way - 0.25, 13); if (Q?.P?.yard) Q.P.yard.z1 = B.home.yard.z1; B.home.gate = way; }
          const vz = car ? Math.max(car.z + 0.75, Math.min(way - 0.8, car.z + 1.6)) : 0; addGate(this, D, g, ue, un, Q?.r ?? 0.9, C0, car ? way - car.z - 0.1 : Q ? way - Q.out : 9, car && { via: [Q.e + Q.un * vz, Q.n - Q.ue * vz] });
        }
      }
    }
  }

  *_detailMeshes(D, M, opts) {
    const out = [], cc = (c) => [(c % 4) * 500 + 250, Math.floor(c / 4) * 500 + 250];
    const geo = { ac: opts.acGeo, pipe: opts.pipeGeo, balc: opts.balconyGeo, post: opts.porchGeo?.post, gate: opts.porchGeo?.gate, gate2: opts.porchGeo?.gate2, awning: opts.awningGeo, ...opts.signGeo, crate: opts.crateGeo, chair: opts.chairGeo, scooter: opts.scooterGeo };
    // awnings in faded tarpaulin blues, greens, reds and tin; scooters in the usual paints
    const GATE = [0x1e1f21, 0x2a2b2d, 0x38393b, 0x1e1f21, 0x5a5148, 0xb8b4aa, 0x24322a];
    const PAL = { post: [0xffffff, 0xfaf5ea, 0xf2ebdc], gate: GATE, gate2: [0x8a5228, 0x7a4420, 0x9a6234, 0x6a3a1c, 0x4a4c4e, 0x8a5228], awning: [0x2d5f8a, 0x2f7a4a, 0x9a3a2a, 0x8a8e94, 0xc89a2a, 0x3a4a9a, 0x8a8e94], scooter: [0xe8e8e8, 0x1a1a1a, 0x8a1a1a, 0x2a3a6a, 0x9a9a9a, 0x5a6a5a], sign: [0xc81e1e, 0x1e5ac8, 0xe8c020, 0x1e8a3a, 0xe8e8e8, 0xd85a1a] };
    const col = new THREE.Color();
    this.scooterSpots = D.props.scooter.map(([m, c], i) => [m, c, D.tint.scooter[i]]);
    // (each kind's places in the tile's 16 squares, 15 numbers a thing: NearProps draws those round the camera)
    const near = this.near = {};
    for (const [k, list] of Object.entries(D.props)) {
      if (!geo[k] || (k === 'scooter' && opts.realScooter)) continue;
      const n = new Uint32Array(16); for (const q of list) n[q[1]]++;
      const L = near[k] = Array.from(n, (m) => m ? new Float32Array(m * 15) : null), P = PAL[k]; n.fill(0);
      for (let i = 0; i < list.length; i++) {
        if (!(i & 255) && this._due()) { yield 'tile:bdetail+'; this._ys = performance.now(); }
        const [m, c] = list[i], e = m.elements, A = L[c], o = 15 * n[c]++;
        for (let j = 0; j < 4; j++) { A[o + j * 3] = e[j * 4]; A[o + j * 3 + 1] = e[j * 4 + 1]; A[o + j * 3 + 2] = e[j * 4 + 2]; }
        if (P && D.tint[k]) col.set(P[Math.floor(D.tint[k][i] * P.length)]); else col.setRGB(1, 1, 1);
        A[o + 12] = col.r; A[o + 13] = col.g; A[o + 14] = col.b;
      }
    }
    for (const k of ['door', 'slab', 'flat', 'tiled']) near[k] = D.porch.map((S) => S[k].n ? S[k].done() : null);
    // (the walls' normals as bytes; the shadow marks, unlit, with none)
    const mk = (A, mat, name, far, cols = 3, normals = false) => {
      if (!A.p.length) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(A.p.done(), 3));
      g.setAttribute('color', byteColors(A.c.done(), cols));
      if (normals) byteNormals(g);
      const m = new THREE.Mesh(g, mat); m.name = name; m.userData.far = far; return m;
    };
    for (const [c, A] of D.walls.entries()) {
      if (this._due()) { yield 'tile:bdetail+'; this._ys = performance.now(); }
      const m = mk(A, M.klKerb, 'compound', 190, 3, true); if (m) { m.userData.cc = cc(c); m.castShadow = !!opts.shadows; m.receiveShadow = true; out.push(m); }
    }
    if (M.klBoards) for (const [c, A] of D.boards.entries()) {
      if (!A.p.length) continue;
      if (this._due()) { yield 'tile:bdetail+'; this._ys = performance.now(); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(A.p.done(), 3)); g.setAttribute('uv', new THREE.BufferAttribute(A.u.done(), 2));
      g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(A.n.done()), 3, true));
      g.setAttribute('aOpen', new THREE.BufferAttribute(new Uint8Array(g.attributes.position.count), 1, true)); g.setAttribute('aShut', new THREE.BufferAttribute(new Uint8Array(g.attributes.position.count * 2), 2, true));   // (the shop itself instead of its picture; how far its shutter is down, and which shutter: life/Hours.js)
      const m = new THREE.Mesh(g, M.klBoards); m.name = 'boards'; (this.boardsAt ||= [])[c] = m; m.userData.far = 220; m.userData.cc = cc(c); m.receiveShadow = true; out.push(m);
    }
    if (M.klAO) for (const [c, A] of D.ao.entries()) {
      if (this._due()) { yield 'tile:bdetail+'; this._ys = performance.now(); }
      const m = mk(A, M.klAO, 'ao', 150, 4); if (m) { m.userData.cc = cc(c); m.renderOrder = 1; out.push(m); }
    }
    return out;
  }

  _obb(ring, top) {
    let ce = 0, cn = 0; for (const [e, n] of ring) { ce += e; cn += n; } ce /= ring.length; cn /= ring.length;
    let sxx = 0, syy = 0, sxy = 0;
    for (const [e, n] of ring) { const a = e - ce, b = n - cn; sxx += a * a; syy += b * b; sxy += a * b; }
    const th = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    const ux = Math.cos(th), uy = Math.sin(th);
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [e, n] of ring) { const a = (e - ce) * ux + (n - cn) * uy, b = -(e - ce) * uy + (n - cn) * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const mA = (a0 + a1) / 2, mB = (b0 + b1) / 2;
    const cE = ce + ux * mA - uy * mB, cN = cn + uy * mA + ux * mB;
    // to game space: x = -E, z = N. Axis u (e,n) = (ux, uy) -> (x, z) = (-ux, uy)
    const gx = -(this.E0 + cE), gz = this.N0 + cN;
    const ax = -ux, az = uy;            // game-space direction of the 'a' axis
    const ang = Math.atan2(ax, az);     // collider frame: local z along 'a'
    return { cx: gx, cz: gz, hx: Math.max(0.5, (b1 - b0) / 2 * 0.96), hz: Math.max(0.5, (a1 - a0) / 2 * 0.96), cos: Math.cos(ang), sin: Math.sin(ang), angle: ang, h: top, kind: 'building', minX: Infinity, maxX: 0, minZ: 0, maxZ: 0, _q: 0 };
  }

  // ------------------------------------------------------------------------------------------ coconut palms
  _palms(opts) {
    const geo = opts.palmGeo;
    if (!geo || !(opts.palms > 0)) return null;
    const P = [];
    let s = (this.tx * 97 + this.tz * 131071) >>> 0;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const DENS = { [C.land]: 0.28, [C.grove]: 0.85, [C.town]: 0.32, [C.religious]: 0.3, [C.grass]: 0.12, [C.paddy]: 0.015, [C.scrub]: 0.1, [C.sand]: 0.35, [C.wetland]: 0.2, [C.commercial]: 0.05 };
    const step = 15, max = Math.round(1400 * opts.palms);
    for (let n = step / 2; n < TILE && P.length < max; n += step) for (let e = step / 2; e < TILE && P.length < max; e += step) {
      const je = e + (rnd() - 0.5) * step * 0.9, jn = n + (rnd() - 0.5) * step * 0.9;
      const c = this.classAt(je, jn), p = DENS[c] || 0;
      if (rnd() > p) continue;
      const h = this.heightAt(je, jn);
      if (h > 900) continue; // no coconut palms high in the Ghats
      P.push([je, jn, h]);
    }
    if (!P.length) return null;
    const im = new THREE.InstancedMesh(geo, opts.palmMat, P.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), lean = new THREE.Quaternion(), ax = new THREE.Vector3();
    P.forEach(([e, n, h], i) => {
      q.setFromAxisAngle(up, rnd() * 6.283);
      ax.set(rnd() - 0.5, 0, rnd() - 0.5).normalize(); lean.setFromAxisAngle(ax, rnd() * 0.16); q.premultiply(lean); // palms lean
      sc.setScalar(0.8 + rnd() * 0.5);
      ps.set(-e, h - 0.1, n);
      im.setMatrixAt(i, m4.compose(ps, q, sc));
    });
    im.computeBoundingSphere();
    im.name = 'palms';
    im.castShadow = !!opts.shadows;
    return im;
  }

  dispose() {
    this.rails?.drop();
    this.group?.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      if (o.geometry && o.name !== 'treesFar' && o.name !== 'palmsFar' && o.name !== 'detail_scooterReal') o.geometry.dispose();
      if (o.material && o.name === 'terrain') { o.material.map?.dispose(); o.material.dispose(); }
    });
    this.group?.removeFromParent();
    // (the canals' mask too: a 1024 x 1024 texture a tile with any waterway, left on the GPU for every tile let go)
    this.canalMask?.dispose(); this.canalMask = null; this.wor?.dispose(); this.side?.dispose(); this.sta?.dispose(); this.lan?.site?.dispose(); this.gro?.dispose(); this.riv?.dispose(); this.frt = this.lig = this.sig = this.prk = this.fal = null;
    this.cls = null; this.visCanvas = null; this.trees = null; this._rg = null; this._rd = null; this._overC = null; this._deckC = null; this._kinC = null; this._bg = null; this.bumps = [];
    // (and nothing big stays with it: somebody's home knows its house, the house its porch, the porch this tile, and with it every wall and roof of the four square kilometres stayed in memory: 450 MB after a round of three towns)
    this.group?.clear(); this.group = null; for (const k of ['near', 'plans', '_porch', '_pv', '_hPre', 'h0', '_endsBy', '_cnG', '_rsOn', '_gr', '_wpolys', '_moved', '_bx', 'data', 'terrain', 'lampPoolOf', '_edgeShared']) this[k] = null;
    for (const k of ['villas', 'gateways', 'gates', 'parkedCars', 'lampHeads', 'scooterSpots', 'scooterMeshes', 'teaShops', 'entrances', 'landmarks', 'busStops', 'crossings', 'names', 'poi', 'roads', 'lampList', 'lanes', 'shopList', 'seatList', 'boardsAt']) if (this[k]) this[k] = []; for (const k of ['_vw', '_valley', '_sg', '_cn', '_med', '_medG', '_isl', 'sells']) this[k] = null; this.gone = true;   /* (the roads: 5 MB a tile of what's drawn and driven on, with everybody whose home was there) */
  }
}
