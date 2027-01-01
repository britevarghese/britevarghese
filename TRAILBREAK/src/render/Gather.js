// The reckoning of render/Lighter.js, without three.js, so that it can run in a worker (render/lighterWorker.js) as well as on the page.
//
// A shape here is { at, faces, rest: [[name, points]], index }, where the points of each kind are { array, size, count, normal (whole numbers standing for -1 to 1), step, from }.

/** The i-th point's k-th number of some points, as three.js reads it. */
const SCALE = new Map([[Int8Array, 127], [Uint8Array, 255], [Uint8ClampedArray, 255], [Int16Array, 32767], [Uint16Array, 65535], [Int32Array, 2147483647], [Uint32Array, 4294967295]]);
export function reader({ array, size, normal = false, step = size, from = 0 }) {
  const by = normal && SCALE.get(array.constructor); return by ? (i, k) => Math.max(array[i * step + from + k] / by, -1) : (i, k) => array[i * step + from + k];
}

const SLICE = 30000;                                       // points or triangles between turns (some 5 ms)
/** A shape with its points gathered in cubes `cell` m wide: { at, faces, rest: [[name, size, numbers]], index }; null if that would hardly make it lighter. Worked a slice at a time. */
export function* gather(shape, cell) {
  const P = reader(shape.at), N = shape.faces && reader(shape.faces), n = shape.at.count, ix = shape.index, T = Math.floor((ix ? ix.length : n) / 3);
  // each point: its cube, and in it, those that face the same way together (so an edge stays an edge)
  const cubes = new Map(), faces = new Map(), cube = new Uint32Array(n), face = new Uint32Array(n), mid = [], nor = [], from = [], of = [];
  for (let i = 0; i < n; i++) {
    if (i && i % SLICE === 0) yield;
    const x = P(i, 0), y = P(i, 1), z = P(i, 2), key = (Math.floor(x / cell) + 1024) + (Math.floor(y / cell) + 1024) * 2048 + (Math.floor(z / cell) + 1024) * 4194304;
    let c = cubes.get(key); if (c === undefined) { c = cubes.size; cubes.set(key, c); mid.push(0, 0, 0, 0); }
    cube[i] = c; mid[c * 4] += x; mid[c * 4 + 1] += y; mid[c * 4 + 2] += z; mid[c * 4 + 3]++;
    let way = 0, a = 0, b = 0, d = 0;
    if (N) { a = N(i, 0); b = N(i, 1); d = N(i, 2); const u = Math.abs(a), v = Math.abs(b), w = Math.abs(d); way = u >= v && u >= w ? (a > 0 ? 1 : 2) : v >= w ? (b > 0 ? 3 : 4) : d > 0 ? 5 : 6; }
    const k = c * 8 + way; let f = faces.get(k); if (f === undefined) { f = faces.size; faces.set(k, f); nor.push(0, 0, 0); from.push(i); of.push(c); }
    face[i] = f; nor[f * 3] += a; nor[f * 3 + 1] += b; nor[f * 3 + 2] += d;
  }
  // the triangles that still are ones, each once
  const out = [], seen = new Set(), m = faces.size;
  for (let t = 0; t < T; t++) {
    if (t % SLICE === 0) yield;
    const i = ix ? ix[t * 3] : t * 3, j = ix ? ix[t * 3 + 1] : t * 3 + 1, k = ix ? ix[t * 3 + 2] : t * 3 + 2;
    if (cube[i] === cube[j] || cube[j] === cube[k] || cube[i] === cube[k]) continue;
    let a = face[i], b = face[j], c = face[k]; while (a > b || a > c) { const q = a; a = b; b = c; c = q; }
    const key = m < 200000 ? (a * m + b) * m + c : `${a},${b},${c}`; if (seen.has(key)) continue;
    seen.add(key); out.push(a, b, c);
  }
  if (out.length / 3 > T * 0.75 || !out.length) return null;
  const at = new Float32Array(m * 3), to = N && new Float32Array(m * 3);
  for (let f = 0; f < m; f++) {
    const c = of[f] * 4, i = from[f], q = mid[c + 3]; at[f * 3] = mid[c] / q; at[f * 3 + 1] = mid[c + 1] / q; at[f * 3 + 2] = mid[c + 2] / q;
    if (to) { const l = Math.hypot(nor[f * 3], nor[f * 3 + 1], nor[f * 3 + 2]); for (let k = 0; k < 3; k++) to[f * 3 + k] = l > 1e-6 ? nor[f * 3 + k] / l : N(i, k); }
  }
  // (its colours, its places on the pictures and the like: each point's as one of those it was made of had them)
  const rest = shape.rest.map(([name, A]) => { const R = reader(A), a = new Float32Array(m * A.size); for (let f = 0; f < m; f++) for (let q = 0; q < A.size; q++) a[f * A.size + q] = R(from[f], q); return [name, A.size, a]; });
  return { at, faces: to, rest, index: m > 65535 ? new Uint32Array(out) : new Uint16Array(out) };
}

/** What was gathered, as a shape to gather again. */
export const again = (s) => ({ at: { array: s.at, size: 3, count: s.at.length / 3 }, faces: s.faces && { array: s.faces, size: 3, count: s.faces.length / 3 }, rest: s.rest.map(([k, size, array]) => [k, { array, size, count: array.length / size }]), index: s.index });

/** The same whole, for several sizes of cube, each made of the last one that came to something. */
export function gatherAll(shape, cells) {
  let S = shape; return cells.map((cell) => { const work = gather(S, cell); let s; do s = work.next(); while (!s.done); if (s.value) S = again(s.value); return s.value; });
}
