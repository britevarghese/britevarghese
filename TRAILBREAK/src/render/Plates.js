// Number plates. In the desert (Sunhammer) every car carries the Emirates' own: Dubai's, a letter and up to five figures with
// the city's name in Arabic over it in English, or Abu Dhabi's, its category in white on a red field, the country's name and
// the emirate's beside it; the long plate (52 x 11 cm; Dubai's 55) or the short one (33.5 x 15.5) as the car has room for,
// where tools/plates.cjs found the flattest place on its front and its back (plateMounts.js). The number is reckoned from
// whose car it is (game/plateOf.js), so everybody sees the same one on it. Drawn from outlines (plateGlyphs.js): no font to load.
import * as THREE from 'three';
import { GLYPHS, NAMES } from './plateGlyphs.js';
import { MOUNTS } from './plateMounts.js';
import { plateSize } from '../game/plateOf.js';

const CAP = 700;                                     // a capital's height in its outline (1000 to the em)
/** A plate's picture on a canvas's context, k pixels to the mm. */
export function drawPlate(c, plate, short, k) {
  const [W, H] = plateSize(plate, short).map((v) => v * 1000), RED = '#c8102e', INK = '#101113';
  const wide = (t, h, sx = 1) => [...t].reduce((a, ch) => a + (ch === ' ' ? 180 : GLYPHS[ch][0]), 0) * h / CAP * sx;
  const put = (path, x, y, sx, sy) => { c.save(); c.translate(x, y); c.scale(sx, sy); c.fill(new Path2D(path)); c.restore(); };
  /** Words h mm high in w mm at most, the baseline at y: from x (a: 0), about it (0.5) or up to it (1). */
  const text = (t, x, y, h, col, { a = 0, w = Infinity, sx = 1 } = {}) => {
    const q = Math.min(sx, sx * w / wide(t, h, sx)); let at = x - wide(t, h, q) * a; c.fillStyle = col;
    for (const ch of t) { if (ch === ' ') { at += 180 * h / CAP * q; continue; } put(GLYPHS[ch][1], at, y, h / CAP * q, h / CAP); if (ch === '0' && h > 30) { c.save(); c.strokeStyle = col === INK ? '#f4f5f2' : RED; c.lineWidth = h * 0.035; c.beginPath(); c.moveTo(at + h * 0.36 * q, y - h * 0.72); c.lineTo(at + h * 0.62 * q, y - h * 0.9); c.stroke(); c.restore(); } at += GLYPHS[ch][0] * h / CAP * q; }
  };
  /** An Arabic name w mm wide, its baseline at y. */
  const name = (id, x, y, w, col, a = 0, most = 0.036) => { const [adv, path] = NAMES[id], s = Math.min(w / adv, most); c.fillStyle = col; put(path, x - adv * s * a, y, s, s); };
  c.save(); c.scale(k, k); c.fillStyle = '#17181a'; c.fillRect(0, 0, W, H);
  c.beginPath(); c.roundRect(1.2, 1.2, W - 2.4, H - 2.4, 8); c.fillStyle = INK; c.fill(); c.beginPath(); c.roundRect(3.6, 3.6, W - 7.2, H - 7.2, 6); c.fillStyle = '#f4f5f2'; c.fill(); c.save(); c.clip();
  if (plate.emirate === 'abudhabi') {
    c.fillStyle = RED;
    if (short) {
      c.fillRect(0, 0, W, 60); c.fillStyle = INK; c.fillRect(0, 60, W, 2.4);
      text(plate.code, W / 2, 54, 44, '#fff', { a: 0.5, w: 72, sx: 1.15 }); name('abudhabi', 60, 32, 86, '#fff', 0.5, 0.0235); text('A.D', 60, 54, 15, '#fff', { a: 0.5 }); name('emirates', W - 60, 32, 86, '#fff', 0.5, 0.0235); text('U.A.E', W - 60, 54, 15, '#fff', { a: 0.5 });
      text(plate.number, W / 2, 138, 64, INK, { a: 0.5, w: 292, sx: 1.4 });
    } else {
      c.fillRect(0, 0, 104, H); text(plate.code, 54, 82, 56, '#fff', { a: 0.5, w: 86, sx: 1.15 });
      name('emirates', 172, 34, 104, INK, 0.5, 0.026); name('abudhabi', 172, 62, 104, INK, 0.5, 0.026); text('U.A.E A.D', 172, 97, 17, INK, { a: 0.5, w: 108 });
      text(plate.number, 371, 87, 65, INK, { a: 0.5, w: 262, sx: 1.25 });
    }
  } else if (short) {
    text(plate.code, 58, 62, 48, INK, { a: 0.5, w: 84, sx: 1.1 }); name('dubai', W - 98, 32, 120, INK, 0.5, 0.034); text('DUBAI', W - 98, 66, 17, INK, { a: 0.5, sx: 1.25 });
    text(plate.number, W / 2, 142, 66, INK, { a: 0.5, w: 292, sx: 1.4 });
  } else {
    text(plate.code, 62, 87, 65, INK, { a: 0.5, w: 92, sx: 1.1 }); name('dubai', 172, 46, 92, INK, 0.5, 0.04); text('DUBAI', 172, 92, 21, INK, { a: 0.5, sx: 1.2 });
    text(plate.number, 386, 87, 65, INK, { a: 0.5, w: 284, sx: 1.3 });
  }
  c.restore(); c.restore();
}

function picture(plate, short) {
  const [w, h] = plateSize(plate, short), k = short ? 1.9 : 1.86, cv = document.createElement('canvas'); cv.width = Math.round(w * 1000 * k); cv.height = Math.round(h * 1000 * k);
  drawPlate(cv.getContext('2d'), plate, short, k);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/**
 * The plates a model came with (its maker's own: MOUNTS.own) off a car: every triangle whole inside one of their boxes is
 * left out of that car's copy of the mesh; the shapes every car of the kind shares stay as they are.
 */
export function dropOwnPlates(id, body) {
  const own = MOUNTS[id]?.own; if (!own) return;
  body.traverse((o) => {
    const g = o.geometry; if (!o.isMesh || o.userData.role === undefined || !g?.index) return;
    if (g.userData.unplated === undefined) {
      // (a box's last word: only in the material so named, where the plate has a frame to leave on)
      const boxes = own.filter((q) => !q[6] || (o.material.name || '').split(':')[1] === q[6]);
      const P = g.attributes.position, I = g.index, keep = [], inside = (i, b) => { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); return x > b[0] && y > b[1] && z > b[2] && x < b[3] && y < b[4] && z < b[5]; };
      for (let t = 0; t < I.count; t += 3) { const a = I.getX(t), b = I.getX(t + 1), c = I.getX(t + 2); if (!boxes.some((q) => inside(a, q) && inside(b, q) && inside(c, q))) keep.push(a, b, c); }
      let h = null; if (keep.length < I.count) { h = new THREE.BufferGeometry(); for (const [k, v] of Object.entries(g.attributes)) h.setAttribute(k, v); h.setIndex(new THREE.BufferAttribute(P.count > 65535 ? new Uint32Array(keep) : new Uint16Array(keep), 1)); h.boundingSphere = g.boundingSphere; h.userData = { cached: true, unplated: null }; }
      g.userData.unplated = h;
    }
    if (g.userData.unplated) o.geometry = g.userData.unplated;
  });
}

/**
 * A car's two plates: a group for its body, in the design frame (+z ahead). finish(material): the material as the car's own
 * parts are drawn (with the mud it picks up).
 */
export function makePlates(id, plate, finish = (m) => m) {
  const M = MOUNTS[id], g = new THREE.Group(); if (!M || !plate) return g;
  const pics = new Map(), pic = (short) => { if (!pics.has(short)) pics.set(short, picture(plate, short)); return pics.get(short); };
  const back = finish(new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.7 }));
  for (const [at, way] of [[M.front, 1], [M.rear, -1]]) {
    if (!at) continue;
    const [x, y, z, tilt = 0, short = 0, gap = 0] = at, [w, h] = plateSize(plate, !!short), one = new THREE.Group();
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), finish(new THREE.MeshStandardMaterial({ map: pic(!!short), roughness: 0.75, metalness: 0 }))), holder = new THREE.Mesh(new THREE.BoxGeometry(w + 0.008, h + 0.008, 0.012), back);
    face.position.z = 0.0068; holder.receiveShadow = face.receiveShadow = true; one.add(face, holder);
    // (where the car's face falls back behind it, the block it is bolted to)
    if (gap > 0.012) { const deep = Math.min(0.09, gap + 0.02), block = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, h * 0.55, deep), back); block.position.z = -0.006 - deep / 2; one.add(block); }
    // (tilt: how far its face leans back from upright; behind, it faces the other way)
    one.position.set(x, y, z); one.rotation.set(-tilt * way, way > 0 ? 0 : Math.PI, 0); g.add(one);
  }
  g.userData.plate = plate; g.userData.dispose = () => { for (const t of pics.values()) t.dispose(); back.dispose(); g.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); };
  return g;
}
