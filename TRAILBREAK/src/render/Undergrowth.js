// The undergrowth: bushes and ferns between the trunks and along the tracks' verges, heather on the moors, and reeds
// standing at the edges of still water and out into its shallows. Without it a wood was a lawn with trunks on it.
//
// Each kind is one small model (a bush: sprigs of leaves set round a dome on its stems; a fern: a rosette of fronds that
// arch out and droop; reeds: crossed cards of stems, some with their brown heads), painted and shaped here, not a file.
// They are placed by 8 m chunk (world/Plants.js) from the ground as it is drawn (render/Terrain.js): how thick the trees stand over it,
// how far off the nearest track is, how deep the water; in clumps, as they grow. map.under says how thick each kind is
// on a map. Drawn only near the camera (each to a distance of its own, as the grass is), swaying in the wind, and
// pressed flat by the wheels: a truck drives through them.
//
// A rainforest has more: plants of a few great leaves on stalks, waxy, a light green against the sun and bright with water after
// rain; palms too young for a trunk; red-hearted rosettes; and vines, hanging in strings out of the big trees.
import * as THREE from 'three';
import { plantsIn, CHUNK, PER, KINDS } from '../world/Plants.js';
import { TRACK_UNIFORMS, TRACK_GLSL } from './TrackMap.js';
import { lookOver } from './View.js';
import { BELLY_GLSL } from './Belly.js';
import { WEATHER_UNIFORMS } from './Weather.js';

/** How far out (m) they are drawn, by graphics level, and what share of them. */
const RANGE = { max: 150, ultra: 110, high: 80, medium: 52, low: 32 }, SHARE = { max: 1, ultra: 1, high: 1, medium: 0.8, low: 0.55 };
/** The most of each kind there can be. */
const CAP = { bush: 4200, thicket: 1800, fern: 4200, reed: 3600, broad: 2600, palm: 700, brom: 500, vine: 3000 };
/** Seen further off than the rest, by this much: what is tall, and what hangs over everything. */
const FARTHER = { palm: 1.5, vine: 1.7 };
/** Each kind's own: how far it gives to the wind, how waxy its leaves are, whether it hangs. */
const OWN = { reed: [0.1, 0, 0], fern: [0.05, 0.1, 0], broad: [0.045, 1, 0], palm: [0.035, 0.45, 0], brom: [0.01, 0.8, 0], vine: [0.02, 0.3, 1] };
const CASTS = 40;                                              // m out to which they cast shadows
const BUILD = 1.5;                                             // ms a frame at most making chunks (the rest the next)
const random = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

// ---------------------------------------------------------------- their pictures
/** One leaf, its stalk at (x, y), pointing along a: the light half and the dark one, and the rib between them. */
function leaf(g, x, y, a, len, wid, light, dark, rib) {
  g.save(); g.translate(x, y); g.rotate(a);
  for (const [side, fill] of [[1, light], [-1, dark]]) {
    g.fillStyle = fill; g.beginPath(); g.moveTo(0, 0);
    g.bezierCurveTo(len * 0.25, side * wid, len * 0.7, side * wid * 0.85, len, 0); g.closePath(); g.fill();
  }
  g.strokeStyle = rib; g.lineWidth = Math.max(0.8, wid * 0.12); g.beginPath(); g.moveTo(0, 0); g.lineTo(len * 0.94, 0); g.stroke();
  g.restore();
}

/** The rainforest's, under those: a great leaf (and a strip of its stalk down the left), a palm's frond, hanging vines, and a strap of a rosette. */
function jungle(g, S, R) {
  const at = (k) => { g.save(); g.beginPath(); g.rect(k * S + 3, S + 3, S - 6, S - 6); g.clip(); g.translate(k * S, S); };
  // the leaf: a heart on its stalk, slit in from its edge between the ribs, as the big ones of the forest floor are
  at(0); g.fillStyle = 'rgb(96,118,58)'; g.fillRect(4, 0, 18, S); {
    const x = S * 0.53, y0 = S * 0.9, L = S * 0.85, W = S * 0.43, edge = (t) => W * Math.pow(Math.sin(Math.PI * Math.min(1, 0.13 + 0.87 * t) ** 0.82), 0.72), heart = () => { g.beginPath(); g.moveTo(x, y0 - L * 0.13); for (const q of [1, -1]) { const P = []; for (let k = 0; k <= 30; k++) { const t = k / 30; P.push([x + q * edge(t), y0 + 26 * (1 - t) ** 3 - L * t]); } if (q < 0) P.reverse(); for (const p of P) g.lineTo(...p); } g.closePath(); };
    const G = g.createLinearGradient(x - W, 0, x + W, 0); G.addColorStop(0, 'rgb(64,98,38)'); G.addColorStop(0.49, 'rgb(84,122,46)'); G.addColorStop(0.51, 'rgb(74,110,42)'); G.addColorStop(1, 'rgb(96,134,54)'); heart(); g.fillStyle = G; g.fill();
    g.save(); heart(); g.clip(); for (const q of [1, -1]) for (let k = 1; k < 9; k++) { const t = k / 9.4, y = y0 - L * (t - 0.06), ex = x + q * W * 1.05, ey = y - L * 0.2 + 30 * (1 - t); g.fillStyle = 'rgba(40,66,24,0.34)'; g.beginPath(); g.moveTo(x, y + 9); g.quadraticCurveTo(x + q * W * 0.5, y - 6, ex, ey + 22); g.lineTo(ex, ey + 2); g.quadraticCurveTo(x + q * W * 0.5, y - 24, x, y); g.fill(); g.strokeStyle = 'rgb(140,164,92)'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + q * W * 0.5, y - 20, ex, ey); g.stroke(); } g.restore();
    g.strokeStyle = 'rgb(154,174,104)'; g.lineWidth = 9; g.beginPath(); g.moveTo(x, S); g.lineTo(x, y0 - L * 0.95); g.stroke();
    g.globalCompositeOperation = 'destination-out'; for (const q of [1, -1]) for (let k = 2; k < 8; k++) { if (R() < 0.25) continue; const t = (k + 0.5) / 9.4, y = y0 - L * (t - 0.02), d = 0.42 + 0.2 * R(), ex = x + q * W * 1.1, ey = y - L * 0.19 + 26 * (1 - t); g.beginPath(); g.moveTo(x + q * W * d, y - 14 - 30 * d * 0.6); g.lineTo(ex, ey - 9); g.lineTo(ex, ey + 11); g.fill(); } g.globalCompositeOperation = 'source-over';
  } g.restore();
  // the frond: narrow leaflets off a rib, folded up from it and hanging at their ends, thickest in the middle
  at(1); { const x = S / 2; for (let k = 0; k < 40; k++) { const t = k / 39, y = S - 20 - t * (S - 62), len = S * 0.47 * Math.pow(Math.sin(Math.PI * (0.1 + 0.86 * t)), 0.55) * (0.9 + 0.16 * R()); for (const q of [1, -1]) { const a = 0.28 + 0.75 * t + 0.1 * R(), m = 0.8 + 0.36 * R(), dir = q > 0 ? -a : Math.PI + a; leaf(g, x, y, dir, len, 5.6, `rgb(${92 * m | 0},${126 * m | 0},${48 * m | 0})`, `rgb(${70 * m | 0},${102 * m | 0},${38 * m | 0})`, `rgb(${120 * m | 0},${146 * m | 0},${70 * m | 0})`); } } g.strokeStyle = 'rgb(132,140,70)'; g.lineWidth = 7; g.beginPath(); g.moveTo(x, S); g.lineTo(x, 30); g.stroke(); } g.restore();
  // the vines: strings from top to bottom (their ends at the same places, so that one length of them goes on into the next, turned over), bare ones and leafy ones
  at(2); for (let k = 0; k < 7; k++) {
    const x0 = 40 + (k + 0.2 + 0.6 * R()) * (S - 80) / 7, bare = k % 3 === 1, w = 9 + 12 * R(), f = Math.PI * (1 + Math.floor(R() * 2)), X = (y) => x0 + w * Math.sin(f * y / S) ** 2 * (k % 2 ? 1 : -1);
    g.strokeStyle = bare ? 'rgb(92,76,52)' : 'rgb(84,88,46)'; g.lineWidth = bare ? 6.5 : 4; g.beginPath(); for (let y = 0; y <= S; y += 8) g.lineTo(X(y), y); g.stroke(); if (bare) continue;
    for (let y = 8; y < S - 6; y += 13 + 9 * R()) { const m = 0.78 + 0.42 * R(), q = R() < 0.5 ? 1 : -1, l = 32 + 26 * R(); leaf(g, X(y), y, Math.PI / 2 - q * (0.5 + 0.7 * R()), l, l * 0.42, `rgb(${98 * m | 0},${134 * m | 0},${52 * m | 0})`, `rgb(${74 * m | 0},${108 * m | 0},${40 * m | 0})`, `rgb(${128 * m | 0},${152 * m | 0},${78 * m | 0})`); }
  } g.restore();
  // the strap: red at the heart of its rosette, green out to a point
  at(3); { const x = S / 2, G = g.createLinearGradient(0, S, 0, 0); G.addColorStop(0, 'rgb(150,26,22)'); G.addColorStop(0.42, 'rgb(196,44,28)'); G.addColorStop(0.62, 'rgb(142,92,40)'); G.addColorStop(0.78, 'rgb(84,116,44)'); G.addColorStop(1, 'rgb(74,104,40)'); g.fillStyle = G; g.beginPath(); g.moveTo(x - S * 0.22, S); g.bezierCurveTo(x - S * 0.3, S * 0.5, x - S * 0.2, S * 0.25, x, 8); g.bezierCurveTo(x + S * 0.2, S * 0.25, x + S * 0.3, S * 0.5, x + S * 0.22, S); g.fill(); g.strokeStyle = 'rgba(255,220,170,0.25)'; g.lineWidth = 8; g.beginPath(); g.moveTo(x, S); g.lineTo(x, 40); g.stroke(); } g.restore();
}

/** Sprigs, a frond and reeds, side by side (each a square), in their own colours. */
function picture() {
  const S = 512, c = document.createElement('canvas'); c.width = S * 4; c.height = S * 2;
  const g = c.getContext('2d'), R = random(77);
  g.lineCap = 'round';
  // two sprigs: a twig, side twigs off it, leaves down both sides of each and one at its tip
  for (let v = 0; v < 2; v++) {
    const ox = v * S, leaves = [], twig = (x, y, a, len, w, depth) => {
      const n = Math.max(3, Math.round(len / 26)); let px = x, py = y, b = a;
      for (let k = 1; k <= n; k++) {
        b += (R() - 0.5) * 0.22;
        const nx = px + Math.cos(b) * len / n, ny = py + Math.sin(b) * len / n;
        g.strokeStyle = `rgb(${84 + R() * 20},${66 + R() * 14},${44 + R() * 10})`; g.lineWidth = w * (1 - 0.6 * k / n);
        g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke();
        const side = k % 2 ? 1 : -1;
        if (depth < 1 && k < n) twig(nx, ny, b + side * (0.55 + R() * 0.45), len * (0.52 - 0.22 * k / n) * (0.8 + R() * 0.5), w * 0.55, depth + 1);
        if (depth > 0 || k > 1) for (const q of [1, -1]) if (R() < 0.92) leaves.push([nx, ny, b + q * (0.6 + R() * 0.7), 24 + R() * 20]);
        px = nx; py = ny;
      }
      leaves.push([px, py, b, 30 + R() * 16]);
    };
    g.save(); g.beginPath(); g.rect(ox + 4, 4, S - 8, S - 8); g.clip();
    for (const a of [-0.42, 0, 0.42]) twig(ox + S / 2 + a * 30, S - 4, -Math.PI / 2 + a + (R() - 0.5) * 0.1, S * (0.8 - Math.abs(a) * 0.3), 7, 0);
    leaves.sort(() => R() - 0.5);
    for (const [x, y, a, len] of leaves) {
      const k = 0.72 + R() * 0.45, w = R(), col = (m) => `rgb(${(92 + 40 * w) * k * m | 0},${(118 + 14 * w) * k * m | 0},${(52 + 8 * w) * k * m | 0})`;
      leaf(g, x, y, a, len * (v ? 1.15 : 0.95), len * (v ? 0.24 : 0.36), col(1.12), col(0.86), col(1.32));
    }
    g.restore();
  }
  // a fern's frond, its root at the bottom: leaflets down both sides, longest a third of the way up, each cut into lobes
  {
    const ox = 2 * S + S / 2;
    g.strokeStyle = 'rgb(112,104,52)'; g.lineWidth = 7; g.beginPath(); g.moveTo(ox, S); g.lineTo(ox, 14); g.stroke();
    for (let k = 0; k < 30; k++) {
      const t = k / 29, y = S - 40 - t * (S - 56), len = S * 0.45 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * (1 - Math.pow(1 - t, 1.25)))), 0.8) * (0.94 + R() * 0.1) + 6;
      for (const side of [1, -1]) {
        // (each leaflet whole along its rib, its edge cut into lobes: lobes alone, with the sky between them, broke up
        // into dots close to)
        const a = side * (0.28 + 0.2 * t), n = Math.max(4, Math.round(len / 13)), dir = side > 0 ? -a : Math.PI + Math.abs(a), m = 0.84 + 0.22 * R() + 0.16 * t;
        const light = `rgb(${98 * m | 0},${128 * m | 0},${52 * m | 0})`, dark = `rgb(${78 * m | 0},${106 * m | 0},${42 * m | 0})`;
        for (let j = 0; j < n; j++) {
          const u = (j + 0.6) / n, x = ox + Math.cos(dir) * len * u, yy = y + Math.sin(dir) * len * u, l = (15 - 10 * u) * (0.9 + R() * 0.25) + 2;
          for (const q of [1, -1]) leaf(g, x, yy, dir + q * 0.95, l, l * 0.42, light, dark, dark);
        }
        leaf(g, ox, y, dir, len * 1.04, 9.5 - 3 * t, light, dark, `rgb(${116 * m | 0},${140 * m | 0},${66 * m | 0})`);
      }
    }
  }
  // reeds: tall narrow blades, last year's among them straw, and a few stems with their brown heads
  {
    const ox = 3 * S, blades = [];
    for (let k = 0; k < 46; k++) blades.push([ox + 30 + R() * (S - 60), 0.5 + 0.48 * Math.pow(R(), 0.6), 4 + R() * 4.5, (R() - 0.5) * 0.5, R() < 0.3]);
    blades.sort((a, b) => b[1] - a[1]);
    for (const [x, h, w, lean, dry] of blades) {
      const H = h * (S - 8), tx = Math.min(ox + S - 6, Math.max(ox + 6, x + lean * H * 0.42)), mx = x + lean * H * 0.08, k = 0.78 + R() * 0.4, gr = g.createLinearGradient(0, S, 0, S - H);
      gr.addColorStop(0, dry ? `rgb(${120 * k | 0},${100 * k | 0},${62 * k | 0})` : `rgb(${86 * k | 0},${92 * k | 0},${48 * k | 0})`);
      gr.addColorStop(1, dry ? `rgb(${186 * k | 0},${164 * k | 0},${108 * k | 0})` : `rgb(${120 * k | 0},${142 * k | 0},${66 * k | 0})`);
      g.fillStyle = gr; g.beginPath(); g.moveTo(x - w, S); g.quadraticCurveTo(mx - w * 0.8, S - H * 0.55, tx, S - H); g.quadraticCurveTo(mx + w * 0.8, S - H * 0.55, x + w, S); g.closePath(); g.fill();
    }
    for (let k = 0; k < 6; k++) {
      const x = ox + 60 + (k + R() * 0.7) * (S - 120) / 6, top = 14 + R() * 90, lean = (R() - 0.5) * 26;
      g.strokeStyle = 'rgb(128,130,72)'; g.lineWidth = 4.5; g.beginPath(); g.moveTo(x, S); g.lineTo(x + lean, top); g.stroke();
      g.strokeStyle = 'rgb(74,46,26)'; g.lineWidth = 15; g.beginPath(); g.moveTo(x + lean * 0.95, top + 26); g.lineTo(x + lean * 0.8, top + 82); g.stroke();
      g.strokeStyle = 'rgb(104,70,42)'; g.lineWidth = 4; g.beginPath(); g.moveTo(x + lean * 0.95 - 3, top + 28); g.lineTo(x + lean * 0.8 - 3, top + 80); g.stroke();
    }
  }
  jungle(g, S, R);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

// ---------------------------------------------------------------- their shapes (1 m tall, about 1 m across)
function shaper() {
  const pos = [], nor = [], uv = [], col = [], idx = [], P = new THREE.Vector3(), U = new THREE.Vector3(), V = new THREE.Vector3(), N = new THREE.Vector3();
  return {
    /** A card: its foot's middle, the way across it and the way up it (whole lengths), its picture, its light (foot, top). */
    card(at, across, up, cell, normal, lo, hi, flip = false) {
      const b = pos.length / 3;
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        P.copy(at).addScaledVector(across, u - 0.5).addScaledVector(up, v);
        pos.push(P.x, P.y, P.z); nor.push(normal.x, normal.y, normal.z); uv.push((cell + 0.01 + 0.98 * (flip ? 1 - u : u)) / 4, 0.5 + 0.004 + 0.494 * v);
        const s = v ? hi : lo; col.push(s, s, s);
      }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    },
    /** A frond: a strip along an arch, from the middle out to r, up to h and drooping to its tip. */
    frond(a, r, h, wid, cell, lo, hi) {
      const n = 4, b = pos.length / 3; U.set(-Math.sin(a), 0, Math.cos(a));
      for (let k = 0; k <= n; k++) {
        const t = k / n, y = h * (Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.62) / 0.93 - 0.28 * t * t), x = r * (0.12 * t + 0.88 * Math.pow(t, 1.25));
        V.set(Math.cos(a) * x, y, Math.sin(a) * x); N.set(Math.cos(a) * 0.35 * t, 1, Math.sin(a) * 0.35 * t).normalize();
        for (const q of [-0.5, 0.5]) {
          P.copy(V).addScaledVector(U, q * wid); P.y -= Math.abs(q) * wid * 0.16;
          pos.push(P.x, P.y, P.z); nor.push(N.x, N.y, N.z); uv.push((cell + 0.5 + q * 0.98) / 4, 0.5 + 0.004 + 0.494 * t); const s = lo + (hi - lo) * Math.min(1, t * 1.6); col.push(s, s, s);
        }
        if (k < n) { const c = b + k * 2; idx.push(c, c + 1, c + 3, c, c + 3, c + 2); }
      }
    },
    /** A strip of the lower row's pictures along points P (each: where, the way across it with its width, its normal, how far up the picture, how light); fold: how far its middle lies under its edges; u0, u1: which part of its picture across. */
    strip(P, cell, fold = 0, u0 = 0.02, u1 = 0.98) {
      const b = pos.length / 3, m = fold ? 3 : 2; P.forEach(([p, w, n, v, s], k) => {
        for (let i = 0; i < m; i++) { const q = i / (m - 1) - 0.5; pos.push(p.x + w.x * q - n.x * fold * (q ? 0 : 1), p.y + w.y * q - n.y * fold * (q ? 0 : 1), p.z + w.z * q - n.z * fold * (q ? 0 : 1)); nor.push(n.x - w.x * q * 0.7, n.y, n.z - w.z * q * 0.7); uv.push((cell + u0 + (u1 - u0) * (q + 0.5)) / 4, 0.003 + 0.492 * v); col.push(s, s, s); }
        if (k) for (let i = 0; i < m - 1; i++) { const a = b + (k - 1) * m + i; idx.push(a, a + 1, a + m + 1, a, a + m + 1, a + m); }
      });
    },
    done() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
      return g;
    },
  };
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

/** A bush: sprigs round a dome, each lit as the dome is there, dark low down and inside. tall: more upright, thinner. */
function bush(seed, tall) {
  const B = shaper(), R = random(seed), n = tall ? 17 : 21;
  for (let k = 0; k < n; k++) {
    const a = k * 2.39996 + R() * 0.5, up = (k + 0.5) / n, lift = tall ? 0.12 + 0.5 * up : 0.05 + 0.42 * up, out = (tall ? 0.2 : 0.3) * Math.sqrt(1 - up * up * 0.85);
    const dir = V3(Math.cos(a) * (1 - up * 0.75), (tall ? 0.8 : 0.42) + up * 0.9, Math.sin(a) * (1 - up * 0.75)).normalize();
    const len = (tall ? 0.52 : 0.48) * (0.85 + R() * 0.35), across = V3(-Math.sin(a), (R() - 0.5) * 0.5, Math.cos(a)).normalize().multiplyScalar(len * (tall ? 0.8 : 1.05));
    const n3 = V3(Math.cos(a) * (1 - up) * 0.9, 0.45 + up, Math.sin(a) * (1 - up) * 0.9).normalize();
    B.card(V3(Math.cos(a) * out * 0.55, lift * 0.9, Math.sin(a) * out * 0.55), across, dir.multiplyScalar(len), tall ? 1 : 0, n3, 0.32 + 0.3 * up, 0.72 + 0.34 * up, R() < 0.5);
  }
  return B.done();
}
function fern() {
  const B = shaper(), R = random(41), n = 10;
  for (let k = 0; k < n; k++) B.frond(k / n * Math.PI * 2 + (R() - 0.5) * 0.4, 0.62 * (0.8 + R() * 0.35), k % 3 ? 0.72 + R() * 0.2 : 0.95 + R() * 0.12, 0.34 + R() * 0.06, 2, 0.35, 1);
  return B.done();
}
function reed() {
  const B = shaper();
  for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3 + 0.3; B.card(V3(Math.sin(a) * 0.06, 0, Math.cos(a) * 0.06), V3(Math.cos(a), 0, -Math.sin(a)), V3(0, 1, 0), 3, V3(Math.sin(a) * 0.3, 0.9, Math.cos(a) * 0.3).normalize(), 0.5, 1.02, k === 1); }
  return B.done();
}

/** Great leaves on stalks: each stalk up and out, its leaf hanging on from the top of it, outward and down, folded along its rib. */
function broad() {
  const B = shaper(), R = random(67), n = 9;
  for (let k = 0; k < n; k++) {
    const a = k * 2.39996 + R() * 0.6, up = (k + 0.7) / n, out = V3(Math.cos(a), 0, Math.sin(a)), side = V3(-Math.sin(a), 0, Math.cos(a)), top = V3(0, 0.34 + 0.52 * up, 0).addScaledVector(out, 0.34 - 0.2 * up + 0.08 * R()), len = (0.56 - 0.12 * up) * (0.9 + 0.25 * R()), wid = len * 0.95, lit = 0.5 + 0.55 * up;
    B.strip([[V3(0, 0, 0), side.clone().multiplyScalar(0.024), out, 0.02, 0.35], [top.clone().multiplyScalar(0.55).addScaledVector(V3(0, 1, 0), 0.06), side.clone().multiplyScalar(0.02), out, 0.5, 0.6 * lit], [top, side.clone().multiplyScalar(0.016), out, 0.98, lit]], 0, 0, 0.012, 0.04);
    const P = []; for (let j = 0; j <= 4; j++) { const t = j / 4, dip = 0.1 + 0.62 * t * (0.75 + 0.5 * R() * 0.4), p = top.clone().addScaledVector(out, len * (t - 0.14) * (1 - 0.16 * t)); p.y += len * (0.14 * Math.sin(t * 2.2) - dip * t * 0.72); const slope = 0.5 + 0.9 * t, nn = V3(Math.cos(a) * slope * 0.55, 1, Math.sin(a) * slope * 0.55).normalize(); P.push([p, side.clone().multiplyScalar(wid), nn, t, lit * (0.86 + 0.2 * t)]); }
    B.strip(P, 0, wid * 0.13, 0.08, 0.985);
  }
  return B.done();
}
/** Arching strips out of one root: a young palm's fronds, a rosette's straps. */
function rosette(seed, n, cell, { rise, reach, wide, droop, fold, lo = 0.45, hi = 1.05 }) {
  const B = shaper(), R = random(seed); for (let k = 0; k < n; k++) {
    const a = k * 2.39996 + R() * 0.4, up = k / n, H = rise * (0.72 + 0.34 * up), D = reach * (1.05 - 0.45 * up) * (0.9 + 0.2 * R()), side = V3(-Math.sin(a), 0, Math.cos(a)), P = [];
    for (let j = 0; j <= 5; j++) { const t = j / 5, x = D * Math.pow(t, 1.15), y = H * (Math.sin(Math.min(1.9, t * 2.0)) - droop * t * t), n3 = V3(Math.cos(a) * (0.25 + 0.7 * t), 1, Math.sin(a) * (0.25 + 0.7 * t)).normalize(); P.push([V3(Math.cos(a) * x, y, Math.sin(a) * x), side.clone().multiplyScalar(wide), n3, t, lo + (hi - lo) * Math.min(1, 0.3 + t * 1.3) * (0.8 + 0.25 * up)]); }
    B.strip(P, cell, fold * wide);
  }
  return B.done();
}
/** Vines: down from 0 to -1, two strips across each other, their picture over and over, every second length turned over so that the strings go on. */
function vines() {
  const B = shaper(), N = 5; for (const [a, o] of [[0.2, 0], [1.75, 0.1]]) { const w = V3(Math.cos(a), 0, Math.sin(a)), n = V3(-Math.sin(a) * 0.9, 0.35, Math.cos(a) * 0.9).normalize(); for (let k = 0; k < N; k++) { const s = (t) => 0.62 + 0.4 * Math.min(1, t * 1.5); B.strip([0, 1].map((e) => { const t = (k + e) / N; return [V3(o, -t, o * 0.6), w.clone().multiplyScalar(1 - 0.35 * t * t), n, (k + e) % 2 ? 0 : 1, s(t)]; }), 2); } }
  return B.done();
}

let shared = null;                                             // (one picture and one set of shapes for every map)
const models = () => (shared ||= { map: picture(), shape: { bush: bush(19, false), thicket: bush(53, true), fern: fern(), reed: reed(), broad: broad(), palm: rosette(83, 9, 1, { rise: 0.86, reach: 0.74, wide: 0.27, droop: 0.4, fold: 0.22 }), brom: rosette(29, 14, 3, { rise: 0.95, reach: 0.55, wide: 0.13, droop: 0.28, fold: 0.2, lo: 0.7 }), vine: vines() } });

export class Undergrowth {
  /** world, terrain, scene: a map's, as render/Grass.js; grass: its uniforms shared (the wind, the wheels, the sun). */
  constructor(world, terrain, scene, grass) {
    this.world = world; this.terrain = terrain; this.under = world.map?.under || null;
    this.chunks = new Map(); this.at = null; this.range = RANGE.high; this.share = 1; this.meshes = {}; this.count = 0;
    this.group = new THREE.Group(); scene.add(this.group);
    if (!this.under) return;
    const { map, shape } = models(), U = grass.uniforms;
    this.uniforms = { uTime: U.uTime, uSunDirW: U.uSunDirW, uSunColor: U.uSunColor, uPush: U.uPush, uBody: U.uBody, uBelly: U.uBelly, uLean: U.uLean, uCentre: U.uCentre, uFar: { value: this.range }, uWet: WEATHER_UNIFORMS.uWet, uGust: WEATHER_UNIFORMS.uGust, ...TRACK_UNIFORMS };
    for (const k of KINDS) {
      if (!this.under[k === 'thicket' ? 'bush' : k] && !(k === 'bush' && this.under.heather)) continue;
      const m = this.meshes[k] = new THREE.InstancedMesh(shape[k], this.material(map, k), CAP[k]);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CAP[k] * 3), 3).setUsage(THREE.DynamicDrawUsage);
      m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = k !== 'reed' && k !== 'brom'; m.name = `undergrowth ${k}`;
      // (only the ones near by drawn into the shadow maps, twice each: the instances are in order of distance)
      m.userData.cast = 0;
      m.onBeforeShadow = () => { m.userData.all = m.count; m.count = Math.min(m.count, m.userData.cast); };
      m.onAfterShadow = () => { m.count = m.userData.all; };
      this.group.add(m);
    }
  }

  material(map, kind) {
    const mat = new THREE.MeshStandardMaterial({ map, alphaTest: 0.4, roughness: 0.78, metalness: 0, side: THREE.DoubleSide, vertexColors: true });
    mat.alphaToCoverage = true;
    mat.customProgramCacheKey = () => 'undergrowth';
    const U = this.uniforms, [sway, wax, hang] = OWN[kind] || [0.035, 0, 0], own = { uSway: { value: sway }, uWax: { value: wax }, uHang: { value: hang }, uFar: (this.fars ||= {})[kind] ||= { value: this.range * (FARTHER[kind] || 1) } };
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U, own);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
uniform float uTime;
uniform float uFar;
uniform float uSway;
uniform float uGust;
uniform float uHang;
uniform vec4 uPush[6];
${BELLY_GLSL}
uniform vec2 uCentre;
uniform highp sampler2D uTrkMap;
uniform vec4 uTrkWin;
uniform float uTrkSpan;
${TRACK_GLSL}
varying float vUp;
varying vec2 vHung;`)
        .replace('#include <project_vertex>', `
vec3 root = instanceMatrix[3].xyz;
float tall = length(instanceMatrix[1].xyz);
float own = fract(dot(root.xz, vec2(0.731, 1.317)));
// (each sinks into the ground at a distance of its own: no ring where they all end)
float dist = distance(cameraPosition.xz - uCentre, root.xz), last = uFar * mix(0.62, 1.0, own);
float there = 1.0 - smoothstep(last * 0.82, last, dist);
vUp = uHang > 0.5 ? 0.75 : position.y; vHung = vec2(uHang > 0.5 ? -position.y : 0.0, own);
vec3 mp = (instanceMatrix * vec4(transformed * vec3(mix(0.6, 1.0, there), there, mix(0.6, 1.0, there)), 1.0)).xyz;
float k2 = position.y * position.y * tall;
float gust = sin(uTime * 0.9 + root.x * 0.05 + root.z * 0.04) * 0.5 + 0.5; gust += uGust * 3.0 * smoothstep(-0.2, 1.0, sin(uTime * 0.55 + root.x * 0.021 + root.z * 0.017) + 0.5 * sin(uTime * 0.83 + root.z * 0.03));
mp.x += (sin(uTime * 1.7 + root.x * 0.37 + root.z * 0.21 + position.z * 2.0) * 0.6 + gust * 0.8) * uSway * k2;
mp.z += sin(uTime * 2.1 + root.z * 0.33 + root.x * 0.17 + position.x * 2.0) * 0.6 * uSway * k2;
// laid down where a tyre has been over it, and leaning away from the wheels going by
float flat_ = 0.0;
vec2 away = vec2(0.0);
if (dist < 45.0 && uHang < 0.5) {
  vec2 wp = root.xz + uCentre;
  if (wp.x > uTrkWin.x && wp.y > uTrkWin.y && wp.x < uTrkWin.z && wp.y < uTrkWin.w) {
    for (int i = 0; i < 5; i++) {
      vec2 o = i == 0 ? vec2(0.0) : 0.28 * vec2(i < 3 ? 1.0 : -1.0, i == 1 || i == 3 ? 1.0 : -1.0);
      vec4 tm = textureLod(uTrkMap, (wp + o) / uTrkSpan, 0.0);
      if (tm.r > 0.04) { float f = smoothstep(0.04, 0.3, tm.r); if (f > flat_) { flat_ = f; away = trkDir(tm) * max(0.15, trkClean(tm)); } }
    }
    flat_ *= 1.0 - smoothstep(35.0, 45.0, dist);
  }
  for (int i = 0; i < 6; i++) {
    vec4 q = uPush[i];
    if (q.z <= 0.0) continue;
    vec2 d = root.xz - q.xy; float l = length(d), f = 1.0 - smoothstep(q.z * 0.6, q.z * 2.4, l);
    if (f > 0.0) { mp.xz += d / max(l, 0.05) * f * 0.5 * position.y * tall; mp.y -= f * f * 0.35 * position.y * tall; }
  }
}
if (uHang < 0.5) {
mp.xz += away * flat_ * 0.55 * position.y * tall;
mp.y = mix(mp.y, root.y + 0.03 + 0.12 * position.y * tall, flat_ * 0.9);
mp.y = min(mp.y, max(bellyAt(root.xz, 0.35 * tall), root.y + 0.01));
}
vec4 mvPosition = viewMatrix * vec4(mp.x + uCentre.x, mp.y, mp.z + uCentre.y, 1.0);
gl_Position = projectionMatrix * mvPosition;`)
        .replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(mp.x + uCentre.x, mp.y, mp.z + uCentre.y, 1.0);');
      sh.fragmentShader = (`#define HARD_SHADE\n` + sh.fragmentShader)
        .replace('#include <common>', '#include <common>\nuniform vec3 uSunDirW;\nuniform vec3 uSunColor;\nuniform float uWax;\nuniform float uWet;\nvarying float vUp;\nvarying vec2 vHung;')
        // (each string of a vine as long as it has grown: all of them cut off at one height they were a fringe)
        .replace('#include <alphatest_fragment>', 'if (vHung.x > 0.55) { float s = fract(sin(floor(vMapUv.x * 29.0) * 12.9898 + vHung.y * 78.233) * 43758.5453); if (vHung.x > 0.58 + 0.42 * s) diffuseColor.a = 0.0; }\n#include <alphatest_fragment>')
        // (rain on them: a film of water, darker under it and bright with the sky)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, mix(0.5, 0.26, uWet), uWax); diffuseColor.rgb *= 1.0 - 0.14 * uWet;')
        // (both sides of a leaf lit as the plant is there, not flipped on the back)
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{
  // sunlight through the leaves when looking toward the sun
  vec3 sunV = normalize((viewMatrix * vec4(uSunDirW, 0.0)).xyz);
  float back = pow(max(0.0, dot(normalize(vViewPosition), sunV)), 3.0);
  reflectedLight.indirectDiffuse += diffuseColor.rgb * uSunColor * (back * 0.55 * vUp + uWax * vec3(0.16, 0.17, 0.05) * vUp);
  // (a great leaf is thin: what comes through it is yellower than what comes back off it)
  reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(1.3, 1.2, 0.45) * uSunColor * uWax * back * 0.5;
  // (leaves turned every way give back little of the sky: with a smooth card's sheen they stood frosted against the sun)
  float shine = uWax * (0.4 + 0.45 * uWet) + 0.12 * uWet * (1.0 - uWax); reflectedLight.indirectSpecular *= mix(0.18, 0.5, shine); reflectedLight.directSpecular *= mix(0.2, 0.9, shine);
}`);
    };
    return mat;
  }

  setQuality(q) { this.range = RANGE[q] || RANGE.high; this.share = SHARE[q] ?? 1; this.at = null; if (!this.uniforms) return; this.uniforms.uFar.value = this.range; for (const k of KINDS) if (this.meshes[k]) { this.fars[k].value = this.range * (FARTHER[k] || 1); this.meshes[k].castShadow = q !== 'low' && k !== 'reed' && k !== 'brom'; } }

  /** One chunk's plants (world/Plants.js plantsIn), kept. */
  chunk(cx, cz) {
    const key = cx * 65536 + cz, had = this.chunks.get(key);
    if (had) return had;
    const a = plantsIn(cx, cz, this.world, this.terrain, this.under);
    this.chunks.set(key, a);
    if (this.chunks.size > 1400) for (const q of this.chunks.keys()) { this.chunks.delete(q); if (this.chunks.size <= 1000) break; }
    return a;
  }

  /** Gather those round the camera (in the map's frame) that it may see, as it crosses into another chunk or turns. */
  update(camera) {
    if (!this.under) return;
    const c = camera.position, cx = Math.floor(c.x / CHUNK), cz = Math.floor(c.z / CHUNK), look = lookOver(camera, camera.getWorldDirection ? camera.getWorldDirection(this._dir ||= new THREE.Vector3()) : null), at = `${cx},${cz},${this.range},${look.sector}`;
    if (at === this.at) return;
    const M = KINDS.map((k) => this.meshes[k]), far = this.range * Math.max(...KINDS.map((k) => (this.meshes[k] ? FARTHER[k] || 1 : 1))), n = Math.ceil(far / CHUNK), counts = KINDS.map(() => 0), reach = KINDS.map((k) => this.range * (FARTHER[k] || 1) + CHUNK * 0.7);
    // (nearest first: past the most there can be, the far ones go; and only so long spent a frame on making them)
    if (this.ringFor !== n) { this.ringFor = n; this.ring = []; for (let k = -n; k <= n; k++) for (let i = -n; i <= n; i++) { const d = Math.hypot(i, k); if (d * CHUNK <= far + CHUNK * 0.7) this.ring.push([d, i, k]); } this.ring.sort((a, b) => a[0] - b[0]); }
    const first = !this.begun; this.begun = true;
    let all = true, t0 = performance.now(), late = false;
    const cast = KINDS.map(() => -1);
    for (const [d, i, k] of this.ring) {
      if (d * CHUNK > CASTS && cast[0] < 0) for (let q = 0; q < cast.length; q++) cast[q] = counts[q];
      if (d > 3 && look.hides((cx + i + 0.5) * CHUNK - c.x, (cz + k + 0.5) * CHUNK - c.z)) continue;
      const key = (cx + i) * 65536 + cz + k;
      if (!this.chunks.has(key)) { if (!first && (late ||= performance.now() - t0 > BUILD)) { all = false; continue; } }
      const a = this.chunk(cx + i, cz + k);
      for (let j = 0; j < a.length; j += PER) {
        const kind = a[j], m = M[kind];
        if (!m || d * CHUNK > reach[kind] || a[j + 7] > this.share || counts[kind] >= CAP[KINDS[kind]]) continue;
        const q = counts[kind]++, E = m.instanceMatrix.array, o = q * 16, h = a[j + 5], wd = a[j + 6], cs = Math.cos(a[j + 4]) * wd, sn = Math.sin(a[j + 4]) * wd;
        E[o] = cs; E[o + 1] = 0; E[o + 2] = -sn; E[o + 3] = 0; E[o + 4] = 0; E[o + 5] = h; E[o + 6] = 0; E[o + 7] = 0; E[o + 8] = sn; E[o + 9] = 0; E[o + 10] = cs; E[o + 11] = 0;
        E[o + 12] = a[j + 1]; E[o + 13] = a[j + 2]; E[o + 14] = a[j + 3]; E[o + 15] = 1;
        const C = m.instanceColor.array; C[q * 3] = a[j + 8]; C[q * 3 + 1] = a[j + 9]; C[q * 3 + 2] = a[j + 10];
      }
    }
    this.at = all ? at : null;
    this.count = 0;
    M.forEach((m, k) => {
      if (!m) return;
      m.count = counts[k]; this.count += counts[k]; m.userData.cast = cast[k] < 0 ? counts[k] : cast[k];
      m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, counts[k] * 16); m.instanceMatrix.needsUpdate = true;
      m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, counts[k] * 3); m.instanceColor.needsUpdate = true;
    });
  }
}
