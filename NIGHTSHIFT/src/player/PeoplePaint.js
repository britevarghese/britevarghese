// The slow part of making a person (People.js): their face and figure worked into the pieces' vertices, and the pictures
// of their face and clothes painted hair by hair and thread by thread. Runs in a worker (see the end), so the game never
// waits for it; on a browser without one, in the page.
import { rng, clamp } from '../core/util.js';

const WORKER = typeof self !== 'undefined' && typeof document === 'undefined';
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1);   // (b may be below a)
  return t * t * (3 - 2 * t); };

// --------------------------------------------------------------------------------------------- their face and figure
const G2 = (v) => { const q = v * v; return q > 12 ? 0 : Math.exp(-q); };
// moves the vertices of a piece (in the skeleton's space) to this person's face and figure. All pieces go through the
// same two functions of the place, so the shirt stays on the chest and the hair on the head
function shape(P, rig, src, nor, out) {
  const F = P.face, f = rig.f, u = rig.u, [ex, ey, ez] = rig.eye;
  const g = P.girth, belly = P.belly, wide = P.broad, man = P.sex === 'm', photo = P.photo || P.rig === 'woman', kid = P.child ? clamp((17 - P.child) / 11, 0.2, 1) : 0;
  for (let i = 0; i < src.length; i += 3) {
    let x = src[i] - ex, y = src[i + 1], z = src[i + 2];
    const X = x / f, Y = (y - ey) / f, Z = (z - ez) / f, A = Math.abs(X), sg = Math.sign(X);
    let dx = 0, dy = 0, dz = 0;
    if (Y > -5.4) {
      const w = smooth(-5.4, -4.2, Y), fr = smooth(-3.2, -0.8, Z);
      // the skull: wider or narrower, higher, deeper
      dx += X * 0.045 * F.headW * w; dy += Math.max(0, Y) * 0.06 * F.headH; dz += (Z + 2.4) * 0.03 * F.headD * w;
      // jaw and cheeks (fuller faces on heavier people)
      const jw = smooth(0.7, 2, A) * G2((Y + 3) / 1.25), ck = G2((A - 1.9) / 0.95) * G2((Y + 1.6 - F.cheekY * 0.3) / 1.05) * fr;
      dx += sg * (0.26 * F.jaw + 0.14 * g) * jw + sg * (0.16 * F.cheek + 0.12 * g) * ck;
      dz += (0.16 * F.cheek + 0.08 * g) * ck;
      // chin
      const ch = G2(X / 1.35) * G2((Y + 3.7) / 0.85) * fr; dy -= 0.3 * F.chinY * ch; dz += 0.26 * F.chinZ * ch;
      // nose: width at the nostrils, length, how far it stands out, the bridge
      const nw = G2(X / 0.85) * G2((Y + 1.3) / 0.6) * fr; dx += X * 0.26 * F.noseW * nw; dy -= 0.17 * F.noseL * nw; dz += 0.24 * F.noseP * nw;
      dz += 0.16 * F.bridge * G2(X / 0.42) * G2((Y + 0.45) / 0.55) * fr;
      // mouth and lips
      const mo = G2(X / 1.3) * G2((Y + 2.25) / 0.5) * fr; dx += X * 0.15 * F.mouthW * mo; dz += 0.1 * F.lips * mo;
      // the eyelids: how open the eyes are
      const ld = G2((A - 1) / 0.62) * fr; { const up = ld * G2((Y - 0.3) / 0.24); dy -= ((photo ? (man ? 0.03 : 0.12) : man ? 0.2 : 0.27) + 0.08 * F.eyeY) * up; dz += 0.04 * up; } dy += (photo ? 0.02 : man ? 0.06 : 0.1) * ld * G2((Y + 0.3) / 0.2);
      // brow
      dz += 0.15 * F.brow * G2((Y - 0.8) / 0.45) * G2(X / 2) * fr;
      // a child's: the lower face short and round, a button of a nose, full cheeks, big eyes under a high smooth forehead; less so each year
      if (kid) {
        const lo = smooth(-5.2, -3.8, Y) * smooth(-2.6, -0.6, Z), ee = G2((A - 1) / 0.78) * G2(Y / 0.62) * fr;
        dy += Math.max(0, -Y - 0.35) * 0.17 * kid * lo; dx -= sg * 0.34 * kid * jw; dx += sg * 0.13 * kid * ck; dz += 0.2 * kid * ck; dx -= X * 0.24 * kid * nw; dz -= 0.46 * kid * G2(X / 0.75) * G2((Y + 1.05) / 0.62) * fr; dx -= X * 0.12 * kid * mo;
        dx += sg * (A - 1) * 0.22 * kid * ee; dy += Y * 0.3 * kid * ee; dz -= 0.16 * kid * G2((Y - 0.8) / 0.5) * G2(X / 2) * fr; dz += 0.14 * kid * G2((Y - 2.1) / 0.9) * G2(X / 2.2) * fr;
      }
    }
    x += dx * f; y += dy * f; z += dz * f;
    if (Y < -3.9) {
      const b = 1 - smooth(-5.6, -3.9, Y), yy = src[i + 1] / u, xx = Math.abs(src[i] / u), zz = src[i + 2] / u;
      // all over: a little thicker or thinner (not the hands and feet)
      const lim = (1 - smooth(0.36, 0.5, xx)) * smooth(0.1, 0.35, yy), k = (man ? 0.013 : 0.012) * g * lim * b * u;
      x += nor[i] * k; z += nor[i + 2] * k;
      // the belly, and hips with it
      const mid = smooth(0.86, 1.04, yy) * (1 - smooth(1.16, 1.36, yy)) * (1 - smooth(0.17, 0.27, xx));
      z += belly * 0.075 * mid * smooth(-0.04, 0.09, zz) * u; x += Math.sign(src[i]) * belly * 0.022 * mid * smooth(0.03, 0.12, xx) * u;
      // shoulders
      x += Math.sign(src[i]) * wide * 0.009 * smooth(0.06, 0.18, xx) * smooth(1.15, 1.4, yy) * (1 - smooth(0.24, 0.4, xx)) * u;
    }
    out[i] = x + ex; out[i + 1] = y; out[i + 2] = z;
  }
  return out;
}

// ------------------------------------------------------------------------------------------------------- painting
export const canvas = (w, h = w) => { if (WORKER) return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const css = (h, a = 1) => `rgba(${(h >> 16) & 255},${(h >> 8) & 255},${h & 255},${a})`;
export const mixHex = (a, b, k) => { let o = 0; for (const s of [16, 8, 0]) { const p = (a >> s) & 255, q = (b >> s) & 255; o |= Math.round(p + (q - p) * k) << s; } return o; };
export const REF = [206, 150, 120];                       // (the cheeks of the neutral skin pictures)
export const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };

// The face, in the 512 x 512 layout the head models share: the neutral skin, then what grows on it and what's put on it
function paintFace(P, pic, size) {
  const c = canvas(size), g = c.getContext('2d'), R = rng(P.skinR), k = size / 512, W = 512;
  g.scale(k, k);
  if (pic) g.drawImage(pic, 0, 0, W, W); else { g.fillStyle = `rgb(${REF})`; g.fillRect(0, 0, W, W); }
  // (the skin's tone is put on by the material, over the whole picture: what isn't skin is painted that much lighter)
  const un = (h, a = 1) => { const o = [16, 8, 0].map((s, i) => Math.min(255, Math.round(((h >> s) & 255) * REF[i] / Math.max(30, P.tone[i])))); return `rgba(${o},${a})`; };
  const hairC = mixHex(P.hairCol, 0xc9c7c4, P.grey * 0.9), old = smooth(42, 72, P.age), cx = 255.5;
  // unevenness: a few darker and lighter patches, freckles and moles
  for (let i = 0; i < 26; i++) { const x = R() * W, y = 90 + R() * 260, r = 14 + R() * 40, q = g.createRadialGradient(x, y, 0, x, y, r), dark = R() < 0.6; q.addColorStop(0, dark ? 'rgba(92,40,24,0.07)' : 'rgba(255,226,196,0.06)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0, n = R() * 5; i < n; i++) { g.fillStyle = `rgba(48,24,16,${0.3 + R() * 0.4})`; g.beginPath(); g.arc(cx + (R() - 0.5) * 190, 150 + R() * 150, 0.8 + R() * 1.1, 0, 7); g.fill(); }
  // under the eyes, a little darker; lines with age: forehead, beside the eyes, nose to mouth
  const ln = (pts, w, a) => { g.strokeStyle = `rgba(70,30,20,${a})`; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(pts[0], pts[1]); g.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]); g.stroke(); };
  for (const s of [1, -1]) {
    const X = (d) => cx + s * d;
    ln([X(26), 171, X(48), 180, X(70), 170], 7, 0.05 + 0.1 * old + R() * 0.05);
    if (P.age > 34) ln([X(27), 214, X(44), 228, X(50), 252], 2.6, 0.08 + 0.26 * old);
    if (P.age > 42) for (let i = 0; i < 3; i++) ln([X(82), 156 + i * 5, X(90), 156 + i * 7, X(100), 152 + i * 10], 1.4, 0.24 * old);
  }
  if (P.age > 38) for (let i = 0; i < 3; i++) { const y = 108 - i * 12 + R() * 3; ln([cx - 62 - R() * 12, y + 3, cx, y - 5 - R() * 4, cx + 62 + R() * 12, y + 3], 1.6, 0.3 * old + 0.03); }
  // lips
  if (P.lip) { g.fillStyle = `rgba(150,30,44,${P.lip})`; g.beginPath(); g.ellipse(cx, 249, 38, 11, 0, 0, 7); g.globalAlpha = 0.5; g.fill(); g.globalAlpha = 1; }
  const hs = (x, y, a, l, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5 - l * 0.05, x + Math.cos(a + 0.12) * l, y + Math.sin(a + 0.12) * l); g.stroke(); };
  g.lineCap = 'round';
  // the scalp under the hair, or cropped hair
  if (P.hair !== 'bald' || P.recede < 0.95) {
    const up = P.hair === 'bald' || P.hair === 'crop' ? P.recede * 60 : 0, bald = P.hair === 'bald';
    const L = [[255.5, 90 - up], [190, 91 - up * 1.1], [166, 100 - up * 0.9], [154, 118 - up * 0.5], [148, 136], [143, 160], [138, 178], [131, 160], [119, 132], [100, 146], [90, 184], [60, 204], [0, 210]];
    for (const [grow, a] of [[7, 0.18], [3, 0.3], [-1, 0.4], [-5, bald ? 0.1 : P.hair === 'crop' ? 0.45 : 0.75]]) {
      g.fillStyle = un(hairC, a * (bald ? 0.35 : 1));
      for (const s of [1, -1]) { g.beginPath(); g.moveTo(cx, -5); for (const [x, y] of L) g.lineTo(cx + s * (cx - x), y + grow); g.lineTo(cx + s * cx, -5); g.closePath(); g.fill(); }
    }
  }
  // eyebrows: two sheaves of hairs each
  const B = P.brows, bw = (P.sex === 'm' ? 7.5 : 4.2) * B.w, len = 56 * B.len, bc = mixHex(P.hairCol, 0xc9c7c4, P.grey * 0.55 * (P.age > 55 ? 1.2 : 0.4));
  for (const s of [1, -1]) for (let i = 0; i < 150; i++) {
    const t = i / 150, x = cx + s * (15 + B.gap * 3 + t * len), arch = Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5) * (7 + B.arch * 7) - Math.max(0, t - 0.62) * (14 + B.arch * 16);
    const h = bw * (0.75 + 0.45 * Math.sin(Math.min(1, t * 1.7) * Math.PI * 0.62)) * (1 - Math.max(0, t - 0.55) * 1.7);
    g.strokeStyle = un(bc, 0.34 + R() * 0.3);
    hs(x, 149 - arch + B.tilt * 2 * (0.5 - t) + (R() - 0.5) * h, s > 0 ? -0.55 + t * 0.8 + R() * 0.3 : Math.PI + 0.55 - t * 0.8 - R() * 0.3, 5 + R() * 3, 0.9);
  }
  // moustache and beard, hair by hair
  if (P.beard !== 'none') {
    const M = { thin: [4.5, 38, 0], thick: [10, 46, 5], chevron: [12, 42, 10], full: [9, 46, 12], short: [7, 44, 10], goatee: [7, 40, 16], stubble: [7, 44, 10] }[P.beard], light = P.beard === 'stubble' ? 0.24 : P.beard === 'short' ? 0.62 : 1;
    const hc = (v) => mixHex(mixHex(P.hairCol, 0x2a1a12, 0.3), 0xd8d6d2, clamp(P.grey * 1.05 + (v - 0.5) * 0.5 * P.grey, 0, 1));
    // a shade under the hairs so skin doesn't show between them
    const soft = (path, a) => { for (const [lw, al] of [[7, 0.25], [3, 0.35]]) { g.strokeStyle = g.fillStyle = un(hc(0.5), a * al); g.lineWidth = lw; g.lineJoin = 'round'; g.beginPath(); path(); g.fill(); g.stroke(); } };
    const [mh, ml, droop] = M;
    const top = (d) => 224.5 + (d / 44) ** 2 * 6 - (d < 8 ? (8 - d) * -0.35 : 0), bot = (d) => top(d) + mh * (1 - 0.35 * (d / ml) ** 2) + (d > ml * 0.6 ? (d - ml * 0.6) / (ml * 0.4) * droop : 0);
    soft(() => { g.moveTo(cx - ml, bot(ml)); for (let d = -ml; d <= ml; d += 3) g.lineTo(cx + d, top(Math.abs(d))); for (let d = ml; d >= -ml; d -= 3) g.lineTo(cx + d, bot(Math.abs(d))); g.closePath(); }, light);
    for (let i = 0, n = 420 * (0.5 + light / 2); i < n; i++) { const s = R() < 0.5 ? 1 : -1, d = R() * ml, y = top(d) + R() * (bot(d) - top(d)); g.strokeStyle = un(hc(R()), (0.3 + R() * 0.4) * light); const an = 0.95 - d / ml * 0.45; hs(cx + s * d, y, s > 0 ? an : Math.PI - an, light < 0.5 ? 2 : 5 + R() * 4, 0.9); }
    if (['full', 'short', 'stubble', 'goatee'].includes(P.beard)) {
      const goat = P.beard === 'goatee', hi = 175 + R() * 14;
      const inside = (x, y) => { const X = Math.abs(x - cx), o = (X / 124) ** 2 + ((y - 190) / 119) ** 2, inn = (X / 100) ** 2 + ((y - hi) / 86) ** 2; if (goat) return X < 34 && y > 264 && y < 304 && (X / 34) ** 2 + ((y - 282) / 24) ** 2 < 1; return y > 172 && o < 1 && inn > 1; };
      if (!goat) soft(() => { for (let t = 0; t <= 40; t++) { const an = Math.PI * (t / 40); g.lineTo(cx + Math.cos(an) * 121, 190 + Math.sin(an) * 114); } for (let t = 40; t >= 0; t--) { const an = Math.PI * (t / 40); g.lineTo(cx + Math.cos(an) * 104, hi + 3 + Math.sin(an) * 89); } g.closePath(); }, light * 0.9);
      else soft(() => { g.ellipse(cx, 282, 29, 19, 0, 0, 7); }, light);
      const n = (goat ? 420 : 1700) * (light < 0.5 ? 0.9 : 1);
      for (let i = 0; i < n; i++) { const x = cx + (R() - 0.5) * (goat ? 74 : 256), y = 170 + R() * 142; if (!inside(x, y)) continue; g.strokeStyle = un(hc(R()), (0.26 + R() * 0.4) * light); const an = Math.PI / 2 - (x - cx) / 128 * 0.5; hs(x, y, an, light < 0.5 ? 1.6 : 4 + R() * 4, 0.95); }
      // joined at the corners of the mouth
      if (P.beard !== 'stubble') for (const s of [1, -1]) for (let i = 0; i < 90; i++) { g.strokeStyle = un(hc(R()), 0.5 * light); hs(cx + s * (44 + R() * 8), 240 + R() * 34, Math.PI / 2, 5, 0.95); }
    }
  }
  // sandal paste on the forehead; a bindi
  if (P.mark === 'sandal') { g.strokeStyle = un(0xe6cf98, 0.8); g.lineWidth = 5 + R() * 2; g.beginPath(); g.moveTo(cx - 15, 122); g.lineTo(cx + 15, 121 + R() * 2); g.stroke(); if (R() < 0.5) { g.fillStyle = un(0xa01c24, 0.9); g.beginPath(); g.arc(cx, 130, 2.6, 0, 7); g.fill(); } }
  if (P.mark === 'bindi') { g.fillStyle = un(P.bindi, 0.95); g.beginPath(); g.arc(cx, 137, 2.4 + R() * 1.6, 0, 7); g.fill(); }
  return c;
}

// A photographed face made this one's: the hair and beard going grey, lines with the years, moles, a moustache on a bare
// lip, sandal paste or a bindi. (The pictures stand on their heads: the chin above, the crown below. Measured on 512 points)
function paintPhoto(P, pic, size) {
  const c = canvas(size), g = c.getContext('2d', { willReadFrequently: true }), R = rng(P.skinR), k = size / 512, cx = 256;
  g.drawImage(pic, 0, 0, size, size);
  const old = smooth(40, 70, P.age), ref = P.ref || REF, un = (h, a = 1) => `rgba(${[16, 8, 0].map((s, i) => Math.min(255, Math.round(((h >> s) & 255) * ref[i] / Math.max(30, P.tone[i]))))},${a})`;
  // a woman's: no hair before her ears nor under them (it was for the loose cut that lay over it: tied back, it was a beard)
  if (P.sex === 'f') {
    const D = g.getImageData(0, 0, size, size), d = D.data;
    for (let j = 0, i = 0; j < size; j++) for (let q = 0; q < size; q++, i += 4) {
      const x = Math.abs(q / k - cx), y = j / k; if (y < 200 || y > 334 || x < 70 || x > 164) continue; const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
      const w = smooth(200, 216, y) * smooth(70, 84, x) * Math.max((1 - smooth(110, 122, x)) * (1 - smooth(306, 334, y)), (1 - smooth(150, 164, x)) * (1 - smooth(238, 254, y))) * (1 - smooth(95, 165, l)); if (w > 0.02) for (let e = 0; e < 3; e++) d[i + e] += (ref[e] * 0.86 - d[i + e]) * w;
    }
    g.putImageData(D, 0, 0);
  }
  // a child's: no shadow of a beard, no lines from the nose, and lips of no colour but their own
  if (P.child) {
    const D = g.getImageData(0, 0, size, size), d = D.data, L = ref[0] * 0.3 + ref[1] * 0.59 + ref[2] * 0.11;
    for (let j = 0, i = 0; j < size; j++) for (let q = 0; q < size; q++, i += 4) {
      const x = Math.abs(q / k - cx), y = j / k; if (y < 120 || y > 330 || x > 175) continue; const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11, lip = 1 - smooth(0.75, 1.35, (x / 42) ** 2 + ((y - 248) / 17) ** 2);
      const sk = (1 - lip) * (1 - smooth(292, 318, y)) * (1 - smooth(130, 170, x)) * (1 - (1 - smooth(0.6, 1.5, (x / 26) ** 2 + ((y - 283) / 12) ** 2))) * smooth(0, 0.3, 1 - l / L) * 0.72;
      for (let e = 0; e < 3; e++) d[i + e] += (ref[e] * (0.93 + 0.07 * l / L) - d[i + e]) * sk;
      if (lip > 0.01) { const v = 0.62 * l + 0.38 * L * 0.86, to = [v * 1.22, v * 0.88, v * 0.82]; for (let e = 0; e < 3; e++) d[i + e] += (Math.min(255, to[e]) - d[i + e]) * lip * 0.85; }
    }
    g.putImageData(D, 0, 0); P = { ...P, lip: 0 };
  }
  // greying, hair by hair: what's dark and not an eye, a nostril or the lips
  // (and black where it's not: some of the photographs' hair is a washed-out grey, on a man of twenty)
  {
    const blk = Math.max(0, 1 - P.grey * 2.4) * 0.8, hc = [(P.hairCol >> 16) & 255, (P.hairCol >> 8) & 255, P.hairCol & 255];
    const D = g.getImageData(0, 0, size, size), d = D.data, to = [0, 1, 2].map((i) => Math.min(255, [196, 193, 190][i] * ref[i] / Math.max(30, P.tone[i]))), row = new Float32Array(size); for (let i = 0; i < size; i++) row[i] = R();
    const out = (x, y, X, Y, rx, ry) => { const q = ((x - X) / rx) ** 2 + ((y - Y) / ry) ** 2; return q < 0.7 ? 0 : q < 1.2 ? (q - 0.7) / 0.5 : 1; };
    for (let j = 0, i = 0; j < size; j++) for (let q = 0; q < size; q++, i += 4) {
      const r = d[i], l = r * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11, dark = 1 - smooth(52, 104, l + Math.max(0, r - d[i + 2] - 40) * 0.5); if (dark < 0.02) continue;
      const x = q / k, y = j / k, X = Math.abs(x - cx); if (y > 452 + Math.min(x, 512 - x) * 0.75) continue;   // (the inside of the mouth, in the corners - not the crown beside it: grey hair had a dark patch there)
      const m = dark * out(X, y, 136, 288, 30, 48) * out(X, y, 43, 340, 33, 24) * out(X, y, 0, 248, 40, 13) * out(X, y, 0, 283, 22, 10) * (y > 358 && y < 392 && X < 90 ? 0.55 : 1); if (m < 0.02) continue;
      if (blk > 0.02 && (y > 262 || l < 60)) { const w = m * blk, k2 = 0.35 + l / 95; for (let e = 0; e < 3; e++) d[i + e] += (Math.min(255, hc[e] * ref[e] / Math.max(30, P.tone[e]) * k2) - d[i + e]) * w; }
      if (P.grey < 0.04) continue; const w = Math.min(1, m * P.grey * (0.72 + 0.5 * row[(q * 7 + j) % size]) * (y < 262 ? 1.12 : 1)), s = 0.55 + l / 150; for (let e = 0; e < 3; e++) d[i + e] += (Math.min(255, to[e] * s) - d[i + e]) * w * 0.86;
    }
    g.putImageData(D, 0, 0);
  }
  // under a woman's hair the scalp's the colour of it (a parting that shows, not a bare patch)
  if (P.sex === 'f') {
    const D = g.getImageData(0, 0, size, size), d = D.data, h = mixHex(P.hairCol, 0xc9c7c4, P.grey * 0.9), to = [16, 8, 0].map((s, i) => Math.min(255, ((h >> s) & 255) * ref[i] / Math.max(30, P.tone[i]) + 8));
    for (let j = 0, i = 0; j < size; j++) for (let q = 0; q < size; q++, i += 4) { const x = Math.abs(q / k - cx), y = j / k; if (y < 222 || (x < 150 && y < 318) || y > 452 + (256 - x) * 0.75) continue; const o = (x / 112) ** 2 + ((y - 318) / 122) ** 2; if (o < 1 || ((x - 136) / 30) ** 2 + ((y - 288) / 48) ** 2 < 1) continue; const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11, w = Math.min(1, (o - 1) * 5) * (1 - smooth(118, 158, l)) * smooth(222, 246, y) * Math.max(smooth(150, 164, x), smooth(318, 338, y)), n = 0.66 + 0.2 * Math.min(1.4, l / 62); if (w > 0.02) for (let e = 0; e < 3; e++) d[i + e] += (Math.min(255, to[e] * n) - d[i + e]) * w * 0.92; }
    g.putImageData(D, 0, 0);
  }
  g.scale(k, k); g.lineCap = 'round';
  // patches, moles
  for (let i = 0; i < 18; i++) { const x = 90 + R() * 332, y = 130 + R() * 280, r = 14 + R() * 38, q = g.createRadialGradient(x, y, 0, x, y, r), dk = R() < 0.6; q.addColorStop(0, dk ? 'rgba(84,38,22,0.07)' : 'rgba(255,226,196,0.05)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0, n = R() * 4; i < n; i++) { g.fillStyle = `rgba(40,20,14,${0.35 + R() * 0.35})`; g.beginPath(); g.arc(cx + (R() - 0.5) * 150, 210 + R() * 180, 0.7 + R() * 0.9, 0, 7); g.fill(); }
  // the years: across the forehead, from the nose past the mouth, by the eyes and under them
  const ln = (p, w, a) => { g.strokeStyle = `rgba(58,24,14,${a})`; g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[2], p[3], p[4], p[5]); g.stroke(); };
  if (P.age > 38) for (let i = 0; i < 3; i++) { const y = 398 + i * 10 + R() * 3; ln([cx - 48 - R() * 12, y - 3, cx, y + 4, cx + 48 + R() * 12, y - 3], 1.5, 0.06 + 0.24 * old); }
  for (const s of [1, -1]) { const X = (d) => cx + s * d; if (P.age > 34) ln([X(24), 278, X(42), 268, X(50), 244], 2.4, 0.05 + 0.22 * old); if (P.age > 42) { ln([X(24), 322, X(44), 314, X(64), 322], 5, 0.12 * old); for (let i = 0; i < 3; i++) ln([X(74), 336 - i * 5, X(82), 336 - i * 7, X(91), 340 - i * 10], 1.3, 0.22 * old); } }
  // the moustache
  if (P.beard === 'thick' || P.beard === 'chevron') {
    const ch = P.beard === 'chevron', hc = (v) => mixHex(mixHex(P.hairCol, 0x2a1a12, 0.3), 0xd8d6d2, clamp(P.grey * 1.05 + (v - 0.5) * 0.5 * P.grey, 0, 1)), W = ch ? 41 : 37, H = ch ? 13 : 9;
    const top = (d) => 273 - (d / W) ** 2 * 7, bot = (d) => top(d) - H * (1 - 0.3 * (d / W) ** 2) - (d > W * 0.62 ? (d - W * 0.62) * (ch ? 0.62 : 0.25) : 0);
    g.fillStyle = un(hc(0.5), 0.5); g.beginPath(); for (let d = -W; d <= W; d += 3) g.lineTo(cx + d, top(Math.abs(d))); for (let d = W; d >= -W; d -= 3) g.lineTo(cx + d, bot(Math.abs(d))); g.closePath(); g.fill();
    for (let i = 0; i < 460; i++) { const s = R() < 0.5 ? 1 : -1, d = R() * W, y = top(d) + R() * (bot(d) - top(d)), an = -1.05 + d / W * 0.5; g.strokeStyle = un(hc(R()), 0.35 + R() * 0.4); g.lineWidth = 0.9; g.beginPath(); g.moveTo(cx + s * d, y); g.lineTo(cx + s * (d + Math.cos(an) * 5), y + Math.sin(an) * 5); g.stroke(); }
  }
  if (P.lip) { g.fillStyle = `rgba(150,30,44,${P.lip * 0.35})`; g.beginPath(); g.ellipse(cx, 248, 33, 9, 0, 0, 7); g.fill(); }
  if (P.mark === 'sandal') { g.strokeStyle = un(0xe6cf98, 0.85); g.lineWidth = 5 + R() * 2; g.beginPath(); g.moveTo(cx - 14, 396); g.lineTo(cx + 14, 396); g.stroke(); if (R() < 0.5) { g.fillStyle = un(0xa01c24, 0.9); g.beginPath(); g.arc(cx, 388, 2.6, 0, 7); g.fill(); } }
  if (P.mark === 'bindi') { g.fillStyle = un(P.bindi, 0.95); g.beginPath(); g.arc(cx, 380, 2.4 + R() * 1.6, 0, 7); g.fill(); }
  return c;
}

// a cloth's pattern over a rectangle of the picture; s: how many picture pixels a centimetre of cloth takes
function pattern(g, R, T, x0, y0, w, h, s, turn = false) {
  const { pat, c, c2, k = 0.5 } = T, dark = mixHex(c, 0x0c0c12, 0.42), light = mixHex(c, 0xffffff, 0.45), lum = ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11;
  const alt = Math.abs(lum - 128) < 30 ? (k < 0.5 ? dark : light) : lum > 128 ? (k < 0.6 ? dark : c2) : (k < 0.6 ? light : c2);
  g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
  const lines = (step, width, col, a, across) => { g.fillStyle = css(col, a); if (across !== turn) for (let y = y0; y < y0 + h; y += step) g.fillRect(x0, y, w, width); else for (let x = x0; x < x0 + w; x += step) g.fillRect(x, y0, width, h); };
  if (pat === 'stripe') { const st = (1.6 + k * 3.4) * s; lines(st, Math.max(1, st * (0.12 + (k * 7 % 1) * 0.3)), alt, 0.8, false); if (k > 0.55) { g.translate(turn ? 0 : st / 2, turn ? st / 2 : 0); lines(st, Math.max(1, st * 0.08), c2, 0.7, false); } } else if (pat === 'fine') lines(Math.max(3, 0.8 * s), 1, alt, 0.42, false);
  else if (pat === 'check') { const st = (1.5 + k * 2.2) * s; for (const a of [true, false]) { lines(st, Math.max(1, st * 0.16), alt, 0.6, a); } if ((k * 5) % 1 > 0.5) for (const a of [true, false]) { g.save(); g.translate(a !== turn ? 0 : st / 2, a !== turn ? st / 2 : 0); lines(st, 1, c2, 0.7, a); g.restore(); } } else if (pat === 'bigcheck') { const st = (4 + k * 4) * s; for (const a of [true, false]) { lines(st, st * 0.46, alt, 0.42, a); g.save(); g.translate(a !== turn ? 0 : st * 0.72, a !== turn ? st * 0.72 : 0); lines(st, Math.max(1, st * 0.05), c2, 0.8, a); g.restore(); } } else if (pat === 'dots' || pat === 'print') {
    const st = (1.5 + k * 2.6) * s, r = st * (0.13 + (k * 3 % 1) * 0.12); g.fillStyle = css(pat === 'print' ? alt : k > 0.5 ? c2 : light, 0.85);
    for (let j = 0, y = y0; y < y0 + h; y += st * 0.86, j++) for (let x = x0 + (j & 1) * st / 2; x < x0 + w; x += st) { g.beginPath(); if (pat === 'print' && k > 0.4) { g.ellipse(x, y, r * 1.5, r * 0.6, (j & 1) ? 0.8 : -0.8, 0, 7); } else g.arc(x, y, r, 0, 7); g.fill(); }
  } else if (pat === 'flowers') {
    const st = (4 + k * 5) * s; const leaf = mixHex(c, k > 0.5 ? 0x2a5a30 : 0x101010, 0.55);
    for (let i = 0, n = (w * h) / (st * st) * 1.5; i < n; i++) { const x = x0 + R() * w, y = y0 + R() * h, r = st * (0.13 + R() * 0.12), a0 = R() * 6; g.fillStyle = css(leaf, 0.7); g.beginPath(); g.ellipse(x + r * 1.3, y + r, r * 0.9, r * 0.35, a0, 0, 7); g.fill(); g.fillStyle = css(R() < 0.6 ? c2 : light, 0.9); for (let q = 0; q < 5; q++) { const a = a0 + q * 1.257; g.beginPath(); g.arc(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.46, 0, 7); g.fill(); } g.fillStyle = css(mixHex(c2, 0xf0d060, 0.6), 0.9); g.beginPath(); g.arc(x, y, r * 0.3, 0, 7); g.fill(); }
  } else if (pat === 'buta') { const st = (4.5 + k * 4) * s; g.fillStyle = css(c2, 0.9); for (let j = 0, y = y0; y < y0 + h; y += st * 0.8, j++) for (let x = x0 + (j & 1) * st / 2; x < x0 + w; x += st) { g.beginPath(); g.ellipse(x, y, st * 0.1, st * 0.16, 0.3, 0, 7); g.fill(); g.beginPath(); g.arc(x + st * 0.07, y - st * 0.15, st * 0.05, 0, 7); g.fill(); } } else if (pat === 'lungi') { const st = (5 + k * 5) * s; for (const a of [true, false]) { lines(st, st * 0.3, dark, 0.55, a); g.save(); g.translate(a !== turn ? 0 : st * 0.5, a !== turn ? st * 0.5 : 0); lines(st, Math.max(1, st * 0.07), c2, 0.8, a); g.translate(a !== turn ? 0 : st * 0.14, a !== turn ? st * 0.14 : 0); lines(st, Math.max(1, st * 0.04), c2, 0.7, a); g.restore(); } }
  g.restore();
}

// a shirt, a kurta: the colour and its pattern, with the cloth's own folds and seams over it
function paintTop(P, pic, size) {
  const c = canvas(size), g = c.getContext('2d'), R = rng(P.skinR ^ 77);
  g.fillStyle = css(P.top.c); g.fillRect(0, 0, size, size);
  pattern(g, R, P.top, 0, 0, size, size, size / 512 * (P.top.ppc || 2.9));
  if (pic) { g.globalCompositeOperation = 'multiply'; g.drawImage(pic, 0, 0, size, size); }
  return c;
}
// a saree: the body of it, the border along the hem and both edges of the pallu, the pallu's worked end, the blouse
function paintSaree(P, size) {
  const c = canvas(size), g = c.getContext('2d'), R = rng(P.skinR ^ 99), T = P.top, k = size; const kas = T.pat === 'kasavu';
  g.fillStyle = css(T.c); g.fillRect(0, 0, k, k);
  // (what's under the outer turn, seen as it swings out: the same cloth)
  for (const [x, y, w, h] of [[0, 0, 0.32, 0.44], [0.345, 0.22, 0.275, 0.25], [0.32, 0.47, 0.24, 0.28], [0.68, 0.03, 0.305, 0.44]]) pattern(g, R, T, x * k, y * k, w * k, h * k, k / 512 * 2.2);
  pattern(g, R, T, 0.56 * k, 0.47 * k, 0.44 * k, 0.53 * k, k / 512 * 2.2); pattern(g, R, T, 0, 0.75 * k, 0.55 * k, 0.25 * k, k / 512 * 1.35);
  const zari = (x, y, w, h, across) => { g.fillStyle = css(T.c2); g.fillRect(x * k, y * k, w * k, h * k); g.fillStyle = css(mixHex(T.c2, 0x2a1a08, 0.45), 0.7); const n = 40; for (let i = 0; i < n; i++) if (across) g.fillRect((x + w * i / n) * k, (y + h * 0.3) * k, w / n * k * 0.4, h * 0.4 * k); else g.fillRect((x + w * 0.3) * k, (y + h * i / n) * k, w * 0.4 * k, h / n * k * 0.4); };
  const bw = kas ? 0.03 + T.k * 0.03 : 0.018 + T.k * 0.03;
  zari(0.57, 0.474, 0.43, bw, true); if (kas && T.c3 !== T.c) { g.fillStyle = css(T.c3); g.fillRect(0.57 * k, (0.474 + bw) * k, 0.43 * k, 0.008 * k); }
  // the pallu: along both edges, round the slanted front corner
  g.strokeStyle = css(T.c2); g.lineJoin = 'round';
  const edge = (w, L) => { g.lineWidth = w * k; g.beginPath(); for (const l of L) l.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * k, y * k)); g.stroke(); };
  edge(bw * 1.7, [[[0.54, 0.762], [0.25, 0.766], [0.17, 0.808]], [[0.54, 0.952], [0.225, 0.95], [0.175, 1.007]]]);
  // (narrow round the corner that's tucked in behind the knee: as wide as the rest it showed in rags through the turn over it)
  edge(Math.min(0.018, bw * 0.7), [[[0.17, 0.808], [0.002, 0.89], [0.175, 1.004]]]);
  const e = 0.05 + T.k * 0.05; for (let u = 0.535, i = 0; u > 0.535 - e; u -= 0.014, i++) { g.fillStyle = css(i % 3 === 1 && !kas ? mixHex(T.c, 0x101010, 0.35) : T.c2); g.fillRect((u - (i ? 0.007 : 0.012)) * k, 0.76 * k, (i ? 0.007 : 0.014) * k, 0.2 * k); }
  // the blouse
  g.fillStyle = css(T.c3); for (const [x, y, w, h] of [[0.455, 0.015, 0.24, 0.215], [0.036, 0.468, 0.13, 0.2], [0.152, 0.442, 0.192, 0.125], [0.14, 0.63, 0.19, 0.13]]) g.fillRect(x * k, y * k, w * k, h * k);
  // (one sleeve lies close by the pallu's corner, the part that comes round behind the knee: only its own shape)
  g.beginPath(); [[0.008, 0.66], [0.137, 0.66], [0.137, 0.8], [0.095, 0.815], [0.07, 0.845], [0.058, 0.852], [0.02, 0.85], [0.008, 0.78]].forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * k, y * k)); g.closePath(); g.fill();
  // (thread: a faint unevenness, so plain silk isn't flat plastic)
  g.globalAlpha = 0.05; for (let i = 0; i < 260; i++) { g.fillStyle = i & 1 ? '#000' : '#fff'; if (i % 3) g.fillRect(0, R() * k, k, 1); else g.fillRect(R() * k, 0, 1, k); } g.globalAlpha = 1;
  return c;
}
// a mundu or a lungi, wrapped (across: round the waist, starting at the front; down: waist to hem): white or cream with
// its coloured border along the hem and down the loose end, or checks
function paintLower(P, size) {
  const c = canvas(size), g = c.getContext('2d'), R = rng(P.skinR ^ 55), T = P.low, k = size;
  // (the picture is a metre of cloth each way, from the waist down)
  g.fillStyle = css(T.c); g.fillRect(0, 0, k, k);
  if (T.pat === 'lungi') pattern(g, R, T, 0, 0, k, k, k / 100);
  else {
    const w = 0.012 + T.k * 0.026, h = T.fold ? 0.48 : 0.89; g.fillStyle = css(T.c2);
    g.fillRect(0, (h - 0.008 - w) * k, k, w * k); if (T.k > 0.5) g.fillRect(0, (h - 0.018 - w * 1.5) * k, k, w * 0.25 * k); if (T.fold) g.fillRect(0, 0.13 * k, k, w * 0.7 * k);
    g.fillRect(0.965 * k, 0, 0.012 * k, k); g.fillRect(0.983 * k, 0, 0.004 * k, k);
  }
  drape(g, R, k, T.pat === 'lungi' ? 0.16 : 0.13, 13);
  return c;
}
// the skirt of a kurta, or a shirt hanging out: its pattern on, a border at the hem on some
function paintSkirt(P, size) {
  const s = size / 2, c = canvas(s), g = c.getContext('2d'), R = rng(P.skinR ^ 33), T = P.top;
  g.fillStyle = css(T.c); g.fillRect(0, 0, s, s); pattern(g, R, T, 0, 0, s, s, s / 100);
  const h = T.fall || P.sex === 'f' && !T.fall ? T.fall || 1.09 - (T.len < 0.35 ? 0.55 : T.len < 0.75 ? 0.46 : 0.37) : P.photo && T.kind === 'plain' ? 0.53 : 0.23;
  if (P.sex === 'f' && T.k > 0.35) { g.fillStyle = css(T.c2); const w = 0.012 + T.k * 0.03; g.fillRect(0, (h - 0.006 - w) * s, s, w * s); }
  g.fillStyle = 'rgba(0,0,0,0.14)'; g.fillRect(0, (h - 0.016) * s, s, 0.004 * s);
  g.globalCompositeOperation = 'multiply'; g.fillStyle = '#dcdcdc'; g.fillRect(0, 0, s, s); g.globalCompositeOperation = 'source-over';   // (as light as the shirt above it, whose cloth picture is that grey)
  drape(g, R, s, 0.1, 9);
  return c;
}
// soft upright folds of shade and light
function drape(g, R, k, a, n) {
  for (let i = 0; i < n * 2; i++) { const x = (i / (n * 2) + (R() - 0.5) * 0.05) * k, w = (0.015 + R() * 0.03) * k, q = g.createLinearGradient(x - w, 0, x + w, 0), v = i & 1 ? '255,255,255' : '20,16,24', al = a * (0.5 + R() * 0.7); q.addColorStop(0, `rgba(${v},0)`); q.addColorStop(0.5, `rgba(${v},${al})`); q.addColorStop(1, `rgba(${v},0)`); g.fillStyle = q; g.fillRect(x - w, 0, w * 2, k); }
}
// a foot in a sandal (People.js, sandals): in the left half the foot from above - its heel at the top, its toes at the bottom, the
// big toe to the left - then the colour of the sole, then that of the straps
function paintSandal(P) {
  const c = canvas(128), g = c.getContext('2d'), rubber = P.skinR % 5 === 0, sole = rubber ? 0xcfcabb : mixHex(P.shoes, 0x0a0808, 0.5), strap = rubber ? 0x24468f : P.shoes, skin = (Math.round(P.tone[0] * 0.963) << 16) | (Math.round(P.tone[1] * 0.953) << 8) | Math.round(P.tone[2] * 0.944);   // (the legs' colour: People.js, flat)
  g.fillStyle = css(skin); g.fillRect(0, 0, 64, 128);
  // (darker and redder at its edges and towards the toes, as feet are)
  let q = g.createLinearGradient(0, 0, 64, 0); for (const [a, b] of [[0, 0.3], [0.22, 0], [0.78, 0], [1, 0.3]]) q.addColorStop(a, `rgba(70,26,16,${b})`); g.fillStyle = q; g.fillRect(0, 0, 64, 128);
  q = g.createLinearGradient(0, 84, 0, 128); q.addColorStop(0, 'rgba(90,30,20,0)'); q.addColorStop(1, 'rgba(90,30,20,0.22)'); g.fillStyle = q; g.fillRect(0, 84, 64, 44);
  // the toes: the gaps between them, and their nails
  const T = [0, 18, 31, 43, 54, 64];
  g.fillStyle = 'rgba(40,14,8,0.62)'; for (let i = 1; i < 5; i++) g.fillRect(T[i] - 1, 100, 2, 28);
  g.fillStyle = 'rgba(255,226,212,0.3)'; for (let i = 0; i < 5; i++) { const w = (T[i + 1] - T[i]) * 0.5; g.fillRect((T[i] + T[i + 1]) / 2 - w / 2, i ? 116 : 113, w, i ? 6 : 9); }
  g.fillStyle = css(sole); g.fillRect(64, 0, 32, 128); g.fillStyle = css(strap); g.fillRect(96, 0, 32, 128);
  return c;
}

// everything of a person's own: want { pics: { name: how }, geos: { key: [positions, normals] } } -> the same names, done
const PAINT = { face: (P, pic, size) => ((P.photo || P.rig === 'woman') && pic ? paintPhoto : paintFace)(P, pic, size), top: (P, pic, size) => paintTop(P, pic, size), saree: (P, pic, size) => paintSaree(P, size), low: (P, pic, size) => paintLower(P, size), skirt: (P, pic, size) => paintSkirt(P, size), foot: (P) => paintSandal(P) };
export function make(P, rig, want, pic, size) {
  const pics = {}, geos = {};
  for (const [name, base] of Object.entries(want.pics)) pics[name] = PAINT[name](P, pic?.[base], size);
  for (const [key, [pos, nor]] of Object.entries(want.geos)) geos[key] = shape(P, rig, pos, nor, new Float32Array(pos.length));
  return { pics, geos };
}

if (WORKER) {
  const parts = new Map(); let pic = {};
  self.onmessage = ({ data: d }) => {
    if (d.pic) { pic = d.pic; return; }
    if (d.part) { parts.set(d.part, [d.pos, d.nor]); return; }
    const geos = {}; for (const k of d.geos) geos[k] = parts.get(k);
    try {
      const r = make(d.P, d.rig, { pics: d.pics, geos }, pic, d.size), move = [];
      for (const k in r.pics) move.push(r.pics[k] = r.pics[k].transferToImageBitmap());
      for (const k in r.geos) move.push(r.geos[k].buffer);
      self.postMessage({ id: d.id, ...r }, move);
    } catch (e) { self.postMessage({ id: d.id, error: String(e?.message || e) }); }
  };
}
