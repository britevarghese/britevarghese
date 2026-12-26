// Many of the car models are closed underneath by a flat floor, or have a few arms and an axle drawn on it that can't
// move: from below their suspension was hidden behind it, or drawn twice. Here the floor is opened around each axle, as a
// real car is open there: what a model has in that box is cut away, clean along its edges, and the hole lined with walls
// up from the cut and a roof, for the car's own suspension (render/Undercarriage.js) to hang in.
import * as THREE from 'three';
import { suspensionOf } from '../physics/Suspension.js';

// each car's bays: [ahead of the axle, behind it, how high (m over the ground)], front and rear; a third entry: boxes of
// the model's own arms and shafts further out, [x0, x1, y0, y1, half its length along the car] from the axle, taken out too
const BAYS = {
  cruiser: [[0.46, 0.46, 0.84], [0.55, 0.42, 0.7]], prado: [[0.46, 0.46, 0.84], [0.55, 0.42, 0.68]],
  shepherd: [[0.44, 0.46, 0.84], [0.46, 0.4, 0.72], [0.4, 0.78, 0.1, 0.56, 0.24]], roxx: [[0.4, 0.44, 0.8], [0.52, 0.4, 0.68], [0.4, 0.76, 0.1, 0.5, 0.2]],
  wrangler: [[0.46, 0.5, 0.88], [0.52, 0.42, 0.66]], thar: [[0.3, 0.46, 0.8], [0.52, 0.4, 0.66]], gclass: [[0.44, 0.6, 0.78], [0.62, 0.44, 0.64]],
  drover: [[0.42, 0.46, 0.84], [0.5, 0.4, 0.64], [0.4, 0.8, 0.1, 0.5, 0.2]], bruiser: [[0.46, 0.6, 0.84], [0.62, 0.44, 0.8]], trekker: [[0.36, 0.46, 0.84], [0.52, 0.42, 0.84]],
  hummerev: [[0.44, 0.5, 0.95], [0.5, 0.44, 0.9], [0.4, 0.86, 0.1, 1.2, 0.3]], cybertruck: [[0.44, 0.44, 0.95], [0.46, 0.44, 0.92], [0.45, 0.86, 0.1, 1.0, 0.3]], hauler: [[0.46, 0.46, 0.66], [0.5, 0.46, 0.66]],
  bronco: [null, null, [0.4, 0.86, 0.1, 0.62, 0.24]],
  m3e30: [[0.32, 0.36, 0.56], [0.42, 0.28, 0.5]], p930: [[0.3, 0.36, 0.56], [0.46, 0.26, 0.5]], r34: [[0.32, 0.36, 0.6], [0.4, 0.32, 0.52]], rx7: [[0.32, 0.34, 0.58], [0.38, 0.32, 0.54]], sti: [[0.3, 0.34, 0.6], [0.4, 0.3, 0.52]], supra: [[0.32, 0.36, 0.6], [0.4, 0.32, 0.54]],
  r35: [[0.36, 0.4, 0.62], [0.4, 0.34, 0.56]], nsx: [[0.3, 0.34, 0.5], [0.36, 0.36, 0.54]], c8: [[0.34, 0.36, 0.56], [0.52, 0.5, 0.62]],
  m4csl: [[0.34, 0.36, 0.6], [0.4, 0.34, 0.56]], amggt: [[0.32, 0.34, 0.56], [0.38, 0.32, 0.56]], huracan: [[0.32, 0.34, 0.54], [0.38, 0.36, 0.58]], r8: [[0.34, 0.34, 0.56], [0.4, 0.34, 0.58]], senna: [[0.32, 0.34, 0.54], [0.4, 0.34, 0.58]],
};
// the floor a model leaves open between its cabin and its back axle, and the bulkhead behind the seats: [half as wide, how high, from, to along the car]
const FLOORS = { c8: [0.64, 0.15, -0.88, -0.1], r8: [0.66, 0.15, -0.94, -0.42] };
const KEEP = new Set(['glass', 'screen', 'head', 'tail', 'reverse', 'amber', 'glow', 'head_l', 'head_r']);

/** Cuts a car's bays in its model's parts ([{ role, geometry }], in the design frame), and adds their lining. zs: its axles' places. */
export function openBays(id, parts, zs) {
  const B = BAYS[id], S = suspensionOf(id); if (!B || !S) return;
  const boxes = [], walls = [];
  for (const i of [0, 1]) {
    const w = S.axles[i].w, z = zs[i];
    if (B[i]) boxes.push({ x0: -w - 0.015, x1: w + 0.015, y0: 0, y1: B[i][2], z0: z - B[i][1], z1: z + B[i][0], line: true });
    if (B[2]) for (const s of [1, -1]) { const [a, b, c, d, l] = B[2]; boxes.push({ x0: s > 0 ? a : -b, x1: s > 0 ? b : -a, y0: c, y1: d, z0: z - l, z1: z + l }); }
  }
  for (const p of parts) if (!KEEP.has(p.role) && !p.steer) p.geometry = cut(p.geometry, boxes, walls);
  const pos = walls.slice();
  for (const b of boxes) if (b.line) quad(pos, [b.x0, b.y1, b.z0], [b.x1, b.y1, b.z0], [b.x1, b.y1, b.z1], [b.x0, b.y1, b.z1]);
  if (FLOORS[id]) { const [x, y, a, b] = FLOORS[id]; quad(pos, [-x, y, a], [x, y, a], [x, y, b], [-x, y, b]); quad(pos, [-x, y, a], [x, y, a], [x, 0.66, a], [-x, 0.66, a]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  g.setIndex([...Array(pos.length / 3).keys()]);
  parts.push({ role: 'bay', side: 0, geometry: g, material: (openBays.lining ||= new THREE.MeshStandardMaterial({ color: 0x101112, roughness: 0.92, side: THREE.DoubleSide })), doubleSided: true });
}
const quad = (o, a, b, c, d) => o.push(...a, ...b, ...c, ...a, ...c, ...d);

/** A geometry without what lies in the boxes; each edge it is cut along, on a lined box's side, runs a wall up to its roof. */
function cut(g, boxes, walls) {
  g.computeBoundingBox(); const bb = g.boundingBox, near = boxes.filter((b) => bb.max.x > b.x0 && bb.min.x < b.x1 && bb.max.y > b.y0 && bb.min.y < b.y1 && bb.max.z > b.z0 && bb.min.z < b.z1);
  if (!near.length) return g;
  const names = Object.keys(g.attributes), A = names.map((n) => g.attributes[n]), P = g.attributes.position, I = g.index, n = I ? I.count : P.count, keep = [], more = names.map(() => []); let last = P.count, touched = false;
  const at = names.indexOf('position'), size = A.map((a) => a.itemSize), read = (i) => A.map((a, k) => { const v = []; for (let j = 0; j < size[k]; j++) v.push(a.getComponent(i, j)); return v; });
  const blend = (a, b, t) => a.map((v, k) => v.map((x, j) => x + (b[k][j] - x) * t)), put = (v) => { v.forEach((q, k) => more[k].push(...q)); return last++; };
  // (each side of a box: the axis across it, where it is, and which way is out)
  const sides = (b) => [[0, b.x1, 1], [0, b.x0, -1], [2, b.z1, 1], [2, b.z0, -1], [1, b.y1, 1], [1, b.y0, -1]];
  const work = (poly, bs, whole) => {
    // (poly: corners, each its attributes; whole: the three corners' numbers while nothing has been cut)
    for (let q = 0; q < bs.length; q++) {
      const b = bs[q]; let lo = [9, 9, 9], hi = [-9, -9, -9]; for (const v of poly) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[at][k]); hi[k] = Math.max(hi[k], v[at][k]); }
      if (hi[0] <= b.x0 || lo[0] >= b.x1 || hi[1] <= b.y0 || lo[1] >= b.y1 || hi[2] <= b.z0 || lo[2] >= b.z1) continue;
      touched = true; const outs = []; let inn = poly;
      for (const [k, v0, s] of sides(b)) {
        const out = [], stay = [], edge = [];
        for (let i = 0; i < inn.length; i++) {
          const a = inn[i], c = inn[(i + 1) % inn.length], da = (a[at][k] - v0) * s, dc = (c[at][k] - v0) * s;
          if (da >= 0) out.push(a); if (da <= 0) stay.push(a);
          if ((da > 0 && dc < 0) || (da < 0 && dc > 0)) { const m = blend(a, c, da / (da - dc)); out.push(m); stay.push(m); edge.push(m[at]); }
        }
        if (out.length > 2) outs.push([out, k, edge]); inn = stay; if (inn.length < 3) break;
      }
      // (the walls: only along what was really cut inside the box)
      if (b.line && inn.length > 2) for (let i = 0; i < inn.length; i++) { const p = inn[i][at], r = inn[(i + 1) % inn.length][at]; for (const [k, v0] of sides(b).slice(0, 4)) if (Math.abs(p[k] - v0) < 1e-5 && Math.abs(r[k] - v0) < 1e-5 && Math.min(p[1], r[1]) < b.y1 - 0.01) quad(walls, p, r, [r[0], b.y1, r[2]], [p[0], b.y1, p[2]]); }
      for (const [o] of outs) work(o, bs.slice(q + 1), null);
      return;
    }
    if (whole) keep.push(...whole); else { const id = poly.map(put); for (let i = 1; i + 1 < id.length; i++) keep.push(id[0], id[i], id[i + 1]); }
  };
  for (let t = 0; t < n; t += 3) {
    const a = I ? I.getX(t) : t, b = I ? I.getX(t + 1) : t + 1, c = I ? I.getX(t + 2) : t + 2; let hit = false;
    for (const q of near) { const x = [P.getX(a), P.getX(b), P.getX(c)], y = [P.getY(a), P.getY(b), P.getY(c)], z = [P.getZ(a), P.getZ(b), P.getZ(c)]; if (Math.max(...x) > q.x0 && Math.min(...x) < q.x1 && Math.max(...y) > q.y0 && Math.min(...y) < q.y1 && Math.max(...z) > q.z0 && Math.min(...z) < q.z1) { hit = true; break; } }
    if (hit) work([read(a), read(b), read(c)], near, [a, b, c]); else keep.push(a, b, c);
  }
  if (!touched) return g;
  const h = new THREE.BufferGeometry(); names.forEach((nm, k) => { const a = A[k], old = new Float32Array(last * size[k]); for (let i = 0; i < P.count; i++) for (let j = 0; j < size[k]; j++) old[i * size[k] + j] = a.getComponent(i, j); old.set(more[k], P.count * size[k]); h.setAttribute(nm, new THREE.BufferAttribute(old, size[k])); });
  h.setIndex(keep); h.userData = { ...g.userData }; return h;
}
