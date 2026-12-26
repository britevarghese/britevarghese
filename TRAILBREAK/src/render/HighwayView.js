// What stands along a highway map's roads (world/Highway.js lays it out; render/WorldView.js): crash barriers on their posts, the
// concrete parapets, the long bridge's deck on its piers with its two towers and their stays, the arch over the gorge, the
// tunnel under its earth and the galleries on their columns, the lamps (and their light on the road after dark), the
// gantries and the chevron boards. Made in lengths of a few hundred metres, each drawn only from as near as it is seen.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder, MAT } from './Builder.js';
import { photo } from './Photos.js';
import { LightPools } from './LightPools.js';
import { BERM, BERM_TOP } from '../world/Highway.js';

const CELL = 420, FAR = { fine: 420, plain: 2600, lamp: 1500, sign: 900 };
const std = (color, roughness, metalness) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const zinc = std(0xb4babd, 0.42, 0.6), post = std(0x83898d, 0.55, 0.5), white = std(0xe4e6e4, 0.5, 0.1);
const concrete = photo('concrete', { color: 0x9b978f, foot: 0, moss: 0.05, worn: 0.5 }), dark = photo('concrete', { color: 0x6f6d69, foot: 0, worn: 0.7 });
let tar = null, turf = null;
/** A ground picture laid flat on what it covers: v and u in metres. */
function groundPicture(file, size, color, rough) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough }), t = new THREE.TextureLoader().load(new URL(`assets/ground/${file}`, document.baseURI).href);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(1 / size, 1 / size); m.map = t; return m;
}

/** A shape carried along a line: verts and faces gathered for one material. */
class Sweep {
  constructor() { this.P = []; this.N = []; this.U = []; this.I = []; }
  /**
   * profile: [[o, y], ...] (o m to the left of the line, y over it), each length of it a flat face looking to its right hand
   * going along the profile; pts: [[x, y, z, tx, tz]]; back: seen from both sides.
   */
  add(profile, pts, { back = false } = {}) {
    const { P, N, U, I } = this; let v = 0;
    for (let q = 1; q < profile.length; q++) {
      const [o0, y0] = profile[q - 1], [o1, y1] = profile[q], l = Math.hypot(o1 - o0, y1 - y0) || 1, no = (y1 - y0) / l, ny = -(o1 - o0) / l, b = P.length / 3; let s = 0;
      pts.forEach((p, i) => {
        if (i) s += Math.hypot(p[0] - pts[i - 1][0], p[2] - pts[i - 1][2]);
        const lx = p[4], lz = -p[3];
        P.push(p[0] + lx * o0, p[1] + y0, p[2] + lz * o0, p[0] + lx * o1, p[1] + y1, p[2] + lz * o1); N.push(lx * no, ny, lz * no, lx * no, ny, lz * no); U.push(v, s, v + l, s);
        if (i) { const a = b + (i - 1) * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); if (back) I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      });
      v += l;
    }
  }
  get empty() { return !this.I.length; }
  geometry() {
    const g = new THREE.BufferGeometry(), n = this.P.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2));
    // (what a photographed surface reads: render/Photos.js)
    g.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(n), 1)); const h = new Float32Array(n); for (let i = 0; i < n; i++) h[i] = 200; g.setAttribute('aH', new THREE.BufferAttribute(h, 1));
    g.setIndex(this.I); g.computeBoundingSphere(); return g;
  }
}
/** Its picture's scale put into a sweep's uv (metres) for a photographed material. */
const hung = (g, m) => { const P = m.userData.photo; if (P) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / P.size, u.getY(i) / P.size); } return g; };
/** The way a line of [x, y, z] runs, put on each of its points. */
const withWay = (pts) => pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [p[0], p[1], p[2], (b[0] - a[0]) / l, (b[2] - a[2]) / l]; });

// the barrier's rail in section: two ridges and the valley between them, 31 cm deep, its middle 60 cm up
const W = [[0.0, 0.44], [0.075, 0.48], [0.075, 0.54], [0.0, 0.6], [0.075, 0.66], [0.075, 0.72], [0.0, 0.76]];

function boardTexture(lines, w, h, { ground = '#0d5a3c', ink = '#f3f6f2' } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = ground; x.fillRect(0, 0, w, h);
  x.strokeStyle = ink; x.lineWidth = 7; x.beginPath(); x.roundRect(12, 12, w - 24, h - 24, 22); x.stroke(); x.fillStyle = ink; x.textBaseline = 'middle';
  const each = (h - 40) / lines.length;
  lines.forEach(([name, more, way], i) => {
    const y = 20 + each * (i + 0.5), left = way === 'left', a = left ? 82 : w - 82; if (i) { x.fillRect(34, 20 + each * i - 2, w - 68, 4); }
    x.save(); x.translate(a, y); x.rotate(way === 'up' ? 0 : left ? -Math.PI / 2 : Math.PI / 2); x.beginPath(); for (const [px, py] of [[0, -46], [32, -10], [12, -10], [12, 44], [-12, 44], [-12, -10], [-32, -10]]) x.lineTo(px, py); x.closePath(); x.fill(); x.restore();
    const room = w - 210, at = left ? 160 : 46; x.textAlign = 'left'; x.font = '700 76px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'; const f = Math.min(1, room / x.measureText(name).width); x.font = `700 ${Math.floor(76 * f)}px "Barlow Condensed", "Arial Narrow", Arial, sans-serif`;
    x.fillText(name, at, more ? y - 24 : y + 3); if (more) { x.font = '500 46px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'; x.fillText(more, at, y + 38); }
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function chevronTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 160; const x = c.getContext('2d'); x.fillStyle = '#f2c417'; x.fillRect(0, 0, 128, 160); x.fillStyle = '#16171a'; x.beginPath(); for (const [a, b] of [[24, 14], [62, 14], [108, 80], [62, 146], [24, 146], [68, 80]]) x.lineTo(a, b); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export class HighwayView {
  static async create(world, parent, tick) { const v = new HighwayView(world, parent, { later: true }); let t0 = performance.now(); while (!v.steps.next().done) if (performance.now() - t0 > 6) { await tick(); t0 = performance.now(); } return v; }
  constructor(world, parent, { later = false } = {}) {
    this.world = world; this.group = new THREE.Group(); this.group.name = 'highway'; parent.add(this.group); this.parts = []; this.steps = this.build(); if (!later) while (!this.steps.next().done);
  }

  /** What is drawn from as near as `far` m (and no nearer than `near`: a plainer one of a fine one). */
  part(object, far, near = 0) { const b = new THREE.Box3().setFromObject(object); this.parts.push({ object, b, far, near }); this.group.add(object); return object; }
  mesh(g, m, { cast = true, receive = true } = {}) { const q = new THREE.Mesh(g, m); q.castShadow = cast; q.receiveShadow = receive; return q; }

  *build() {
    const G = this.world.highway; tar ||= groundPicture('clean_asphalt_c.webp', 4, 0xffffff, 0.92); turf ||= groundPicture('grass004_c.webp', 2.6, 0xc9cdb8, 1);
    // the photographed materials' pictures asked for, by a piece of each (Builder.put)
    { const B = new Builder(); B.box(concrete, 1, 1, 1, 0, 0, 0); B.box(dark, 1, 1, 1, 0, 0, 0); }
    yield* this.rails(G); for (const V of G.viaducts) { yield; this.bridge(V); } for (const T of G.tubes) { yield; this.tube(T); } yield; this.lamps(G.lamps); yield; this.signs(G.signs); yield; this.standing(G.signs.filter((s) => s.kind === 'chevron'));
  }

  // ---- the barriers, in lengths by cell
  *rails(G) {
    const cells = new Map(), cellAt = (p) => { const k = `${Math.floor(p[0] / CELL)},${Math.floor(p[2] / CELL)}`; if (!cells.has(k)) cells.set(k, { fine: new Sweep(), plain: new Sweep(), wall: new Sweep(), fence: new Sweep(), posts: [] }); return cells.get(k); };
    for (const R of G.rails) {
      const pts = withWay(R.pts), side = R.side; let i = 0;
      while (i < pts.length - 1) {
        const c = cellAt(pts[i]); let j = i + 1; while (j < pts.length - 1 && cellAt(pts[j]) === c) j++;
        const run = pts.slice(i, j + 1); // (its face looks at the road: toward -side)
        const face = (prof) => (side > 0 ? prof.map(([o, y]) => [-o, y]) : [...prof].reverse());
        if (R.kind === 'beam') { c.fine.add(face(W), run, { back: true }); c.plain.add(face([[0.04, 0.44], [0.04, 0.76]]), run, { back: true }); run.forEach((p, q) => { if (q < run.length - 1 || j === pts.length - 1) c.posts.push([p[0], p[1], p[2], Math.atan2(p[3], p[4]), side]); }); }
        else if (R.kind === 'parapet') { c.wall.add(face([[0.26, -0.5], [0.26, 0.08], [0.1, 0.34], [0.06, 1.02], [-0.14, 1.02], [-0.2, -0.5]]), run); }
        else c.fence.add([[0.14, -0.6], [0.14, 1.05], [-0.14, 1.05], [-0.14, -0.6]].map(([o, y]) => [-o, y]), run, { back: true });
        i = j;
      }
      yield;
    }
    const pg = new THREE.BoxGeometry(0.1, 1.5, 0.15); pg.translate(0, 0.02, 0); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3();
    for (const c of cells.values()) {
      if (!c.fine.empty) {
        this.part(this.mesh(c.fine.geometry(), zinc), FAR.fine); this.part(this.mesh(c.plain.geometry(), zinc, { cast: false }), FAR.plain, FAR.fine);
        const im = new THREE.InstancedMesh(pg, post, c.posts.length); c.posts.forEach(([x, y, z, yaw, side], i) => { const lx = Math.cos(yaw), lz = -Math.sin(yaw); im.setMatrixAt(i, M.compose(at.set(x + lx * side * 0.1, y, z + lz * side * 0.1), Q.setFromAxisAngle(up, yaw), one)); }); im.computeBoundingSphere(); im.castShadow = true; this.part(im, FAR.fine);
      }
      if (!c.wall.empty) this.part(this.mesh(hung(c.wall.geometry(), concrete), concrete), FAR.plain); if (!c.fence.empty) this.part(this.mesh(hung(c.fence.geometry(), concrete), concrete), FAR.plain); yield;
    }
  }

  // ---- a bridge: its deck, and what carries it
  bridge(V) {
    const pts = withWay(V.pts.map(([x, z, y]) => [x, y, z])), h = V.half, S = new Sweep(), C = new Sweep(), world = this.world;
    S.add([[h, 0], [-h, 0]], pts); this.part(this.mesh(S.geometry(), tar), FAR.plain * 2);
    // (a box girder: the deck's edges thin, its belly narrower)
    C.add([[-h, 0], [-h, -0.55], [-h * 0.5, -1.0], [-h * 0.42, -2.9], [h * 0.42, -2.9], [h * 0.5, -1.0], [h, -0.55], [h, 0]].reverse(), pts); this.part(this.mesh(hung(C.geometry(), concrete), concrete), FAR.plain * 2);
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2])); const L = cum.at(-1);
    const at = (s) => { let i = 1; while (i < pts.length - 1 && cum[i] < s) i++; const t = Math.max(0, Math.min(1, (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1))), a = pts[i - 1], b = pts[i]; return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, z: a[2] + (b[2] - a[2]) * t, yaw: Math.atan2(b[3], b[4]) }; };
    const B = new Builder(), bed = (x, z) => world.terrain(x, z), put = (s, fn) => { const p = at(s); B.on(p.x, p.y, p.z, p.yaw, () => fn(p)); };
    if (L < 500) {
      // an arch from side to side of the gorge under it, columns from it up to the deck
      const s0 = 12, s1 = L - 12, n = 30, foot = Math.min(58, 0.36 * L), y = (s) => { const t = (s - s0) / (s1 - s0) * 2 - 1; return -3.6 - foot * t * t; }, base = at(L / 2).y;
      for (const o of [-h * 0.55, h * 0.55]) for (let i = 0; i < n; i++) { const a = s0 + (s1 - s0) * i / n, b = s0 + (s1 - s0) * (i + 1) / n, p = at(a), q = at(b), side = (r) => [r.x + Math.cos(r.yaw) * o, r.z - Math.sin(r.yaw) * o], [ax, az] = side(p), [bx, bz] = side(q); B.beam(concrete, 1.7, 2.3, [ax, base + y(a), az], [bx, base + y(b), bz], 0); }
      for (let s = s0 + 4; s < s1 - 3; s += 13) { const top = base + y(s); put(s, (p) => { const len = p.y - 2.8 - top; if (len > 1) for (const o of [-h * 0.55, h * 0.55]) B.box(concrete, 1.0, len, 0.8, o, -2.8 - len / 2, 0); if (Math.abs(s - L / 2) > 12) B.box(concrete, h * 1.1, 0.9, 0.7, 0, top - p.y + 0.2, 0); }); }
    } else {
      const towers = [L * 0.3, L * 0.7], H = 74, legs = h + 1.5;
      for (const s of towers) put(s, (p) => {
        const deep = p.y - bed(p.x, p.z) + 4;
        for (const o of [-1, 1]) { B.beam(concrete, 3.4, 4.6, [o * (legs + 1.2), -deep, 0], [o * legs, 14, 0], 0); B.beam(concrete, 3.0, 4.0, [o * legs, 12, 0], [o * 2.6, H, 0], 0); }
        B.box(concrete, legs * 2 + 1, 3.4, 4.0, 0, -4.9, 0); B.box(concrete, legs * 1.34, 2.6, 3.0, 0, H * 0.46, 0); B.box(concrete, 7.6, 9, 4.2, 0, H + 1, 0); B.box(dark, legs * 2 + 10, 5, 15, 0, -deep + 3, 0);
        B.cyl(MAT.lamp, 0.35, 0.35, 0.5, 0, H + 6, 0, 10);
      });
      // the stays, a fan of them from each tower's head down to the deck's edges
      // (from far off a line each: a round stay thinner than a dot of the picture is a row of specks)
      const stays = new Builder(), wires = [];
      for (const s of towers) { const T = at(s), far = L * 0.2; for (const dir of [-1, 1]) for (let i = 1; i <= 13; i++) { const q = at(s + dir * far * (0.09 + 0.91 * i / 13)), top = T.y + H - 13 + i * 0.95; for (const o of [-1, 1]) { const a = [T.x + Math.cos(T.yaw) * o * 2.6, top, T.z - Math.sin(T.yaw) * o * 2.6], b = [q.x + Math.cos(q.yaw) * o * (h - 0.05), q.y + 0.5, q.z - Math.sin(q.yaw) * o * (h - 0.05)]; stays.pole(white, 0.085, 0.085, a, b, 6, 0); wires.push(...a, ...b); } } }
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)); this.group.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xb9bdbe }))); this.part(stays.build({ x: 0, y: 0, z: 0 }), 200);
      // the plain piers toward the shores
      for (let s = 34; s < L - 20; s += 45) if (towers.every((t) => Math.abs(t - s) > L * 0.13)) put(s, (p) => { const deep = p.y - bed(p.x, p.z) + 3; if (deep < 6) return; B.box(concrete, h * 1.5, 1.6, 2.6, 0, -3.7, 0); for (const o of [-1, 1]) B.cyl(concrete, 1.0, 1.25, deep - 4.4, o * h * 0.46, -4.4 - (deep - 4.4) / 2, 0, 14); });
    }
    this.part(B.build({ x: 0, y: 0, z: 0 }), FAR.plain * 2);
  }

  // ---- a tunnel, its cutting roofed and earthed over; or a gallery, open on the side the ground falls away
  tube(T) {
    const pts = T.pts, h = T.half, B = new Builder(), lights = [], ends = [pts[0], pts.at(-1)], world = this.world;
    if (T.kind === 'tunnel') {
      const arc = []; for (let i = 0; i <= 14; i++) { const a = Math.PI * i / 14; arc.push([-Math.cos(a) * h, 2.6 + 4.1 * Math.sin(a) ** 0.8]); } const inside = [[-h, -0.4], ...arc, [h, -0.4]];
      const S = new Sweep(); S.add(inside.slice().reverse().map(([o, y]) => [o, y]), pts); const g = S.geometry(); this.part(this.mesh(hung(g, dark), dark, { cast: false }), FAR.plain);
      // the earth over it, down to the ground either side
      const prof = [-1, -0.8, -0.55, -0.3, 0, 0.3, 0.55, 0.8, 1], E = new Sweep(), lines = prof.map((q) => pts.map((p) => { const o = q * (h + BERM), x = p[0] + p[4] * o, z = p[2] - p[3] * o, k = Math.min(1, (1 - Math.abs(q)) / 0.62), top = p[1] + BERM_TOP; return [x, Math.abs(q) === 1 ? world.terrain(x, z) - 0.3 : Math.max(world.terrain(x, z) + 0.05, top * k * k * (3 - 2 * k) + world.terrain(x, z) * (1 - k * k * (3 - 2 * k))), z]; }));
      const b = 0; lines.forEach((l) => l.forEach((p) => { E.P.push(...p); E.N.push(0, 1, 0); E.U.push(p[0], p[2]); })); const n = pts.length; for (let a = 0; a < prof.length - 1; a++) for (let i = 0; i < n - 1; i++) { const q = b + a * n + i; E.I.push(q, q + 1, q + n, q + 1, q + n + 1, q + n); }
      const e = E.geometry(); e.computeVertexNormals(); if (e.attributes.normal.getY(0) < 0) { const I = e.index; for (let i = 0; i < I.count; i += 3) { const s = I.getX(i); I.setX(i, I.getX(i + 1)); I.setX(i + 1, s); } e.computeVertexNormals(); } this.part(this.mesh(e, turf), FAR.plain);
      // its faces: the shape of the earth less the mouth, and a ring round the mouth
      ends.forEach((p, k) => {
        const out = new THREE.Shape(), face = lines.map((l) => l[k ? l.length - 1 : 0]); out.moveTo(-(h + BERM), face[0][1] - p[1] - 1); face.forEach((f, i) => out.lineTo(prof[i] * (h + BERM), f[1] - p[1] + 0.7)); out.lineTo(h + BERM, face.at(-1)[1] - p[1] - 1); out.lineTo(h, -1); out.lineTo(-h, -1);
        const s = new THREE.Shape(); face.forEach((f, i) => (i ? s.lineTo(prof[i] * (h + BERM), f[1] - p[1] + 0.7) : s.moveTo(prof[i] * (h + BERM), f[1] - p[1] + 0.7))); s.lineTo(h + BERM, face.at(-1)[1] - p[1] - 1.5); s.lineTo(h, -1.5); for (const [o, y] of [...arc].reverse()) s.lineTo(o, y); s.lineTo(-h, -1.5); s.lineTo(-(h + BERM), face[0][1] - p[1] - 1.5);
        const fg = new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: false }); delete fg.parameters; const yaw = Math.atan2(p[3], p[4]), rim = 0.55;
        // (its frame's x is to the left of the way it runs)
        B.on(p[0], p[1], p[2], yaw, () => { B.put(concrete, fg, 0, 0, k ? -0.1 : -0.5); for (let i = 1; i < arc.length; i++) B.beam(white, rim, 1.0, [arc[i - 1][0] * 1.02, arc[i - 1][1] + 0.2, k ? 0.5 : -0.5], [arc[i][0] * 1.02, arc[i][1] + 0.2, k ? 0.5 : -0.5], 0); });
      });
      for (let i = 2; i < pts.length - 1; i += 2) { const p = pts[i]; for (const o of [-2.6, 2.6]) lights.push([p[0] + p[4] * o, p[1] + 6.28, p[2] - p[3] * o, Math.atan2(p[3], p[4])]); }
    } else {
      const o = T.open, wall = -o, S = new Sweep(), H = 6.4, prof = [[wall * h, -0.5], [wall * h, H], [o * (h + 1.2), H - 0.5]];
      S.add(o > 0 ? prof.map((q) => q).reverse() : prof, pts); this.part(this.mesh(hung(S.geometry(), dark), dark, { cast: false }), FAR.plain);
      const R = new Sweep(), top = [[wall * (h + 1.6), 4.2], [wall * (h + 0.6), H + 1.1], [o * (h + 1.9), H + 0.25], [o * (h + 1.9), H - 0.55], [o * (h + 1.2), H - 0.5]]; R.add(o > 0 ? top.slice().reverse().map((q) => q) : top, pts, { back: true }); this.part(this.mesh(hung(R.geometry(), concrete), concrete), FAR.plain);
      const P = new Sweep(), curb = [[o * (h - 0.18), -0.4], [o * (h - 0.18), 1.02], [o * (h + 0.3), 1.02], [o * (h + 0.3), -3]]; P.add(o > 0 ? curb.slice().reverse() : curb, pts, { back: true }); this.part(this.mesh(hung(P.geometry(), concrete), concrete), FAR.plain);
      for (let i = 0; i < pts.length; i += 2) { const p = pts[i]; B.on(p[0], p[1], p[2], Math.atan2(p[3], p[4]), () => { B.box(concrete, 0.7, H + 2, 0.55, o * (h + 0.55), (H - 2) / 2 + 0.2, 0); B.beam(concrete, 0.5, 0.75, [wall * h, H - 0.4, 0], [o * (h + 1.1), H - 0.8, 0], 0); }); }
      for (const p of ends) B.on(p[0], p[1], p[2], Math.atan2(p[3], p[4]), () => { B.box(concrete, 1.8, H + 2, 0.8, wall * (h + 0.75), H / 2, 0); });
      for (let i = 2; i < pts.length - 1; i += 4) { const p = pts[i]; lights.push([p[0] + p[4] * wall * (h - 1.6), p[1] + H - 0.95, p[2] - p[3] * wall * (h - 1.6), Math.atan2(p[3], p[4])]); }
    }
    for (const [x, y, z, yaw] of lights) B.on(x, y, z, yaw, () => { B.box(MAT.steel, 0.34, 0.1, 1.7, 0, 0.06, 0); B.box(MAT.tube, 0.24, 0.05, 1.6, 0, 0, 0); });
    const g = B.build({ x: 0, y: 0, z: 0 }); this.part(g, FAR.plain);
  }

  // ---- the lamps: a tapering pole, an arm out over the road, a flat head
  lamps(list) {
    if (!list.length) return; const H = 10, B = new Builder(); B.cyl(post, 0.07, 0.12, H, 0, H / 2, 0, 8); B.beam(post, 0.09, 0.09, [0, H - 0.1, 0], [0, H + 0.35, 2.2], 0); B.box(post, 0.34, 0.09, 0.95, 0, H + 0.42, 2.5); const pole = new THREE.Group(); pole.add(...B.build({ x: 0, y: 0, z: 0 }).children);
    const head = new THREE.BoxGeometry(0.28, 0.04, 0.8); head.translate(0, H + 0.36, 2.5); const geos = pole.children.map((m) => [m.geometry, m.material]); geos.push([head, MAT.lamp]);
    const by = new Map(); for (const [g, m] of geos) { if (!by.has(m)) by.set(m, []); const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k); by.get(m).push(q); }
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    for (const [m, gs] of by) { const im = new THREE.InstancedMesh(mergeGeometries(gs), m, list.length); list.forEach(([x, y, z, yaw], i) => im.setMatrixAt(i, M.compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(up, yaw), one))); im.castShadow = m === post; im.computeBoundingSphere(); im.computeBoundingBox(); this.group.add(im); }
    this.light = new LightPools(list.map(([x, y, z, yaw]) => ({ x: x + Math.sin(yaw) * 2.5, y, z: z + Math.cos(yaw) * 2.5, r: 15, h: H + 0.2 })), { map: this.world.map, terrain: (x, z) => this.world.roadTop(x, z) }, this.group);
  }

  // ---- the signs
  signs(list) {
    for (const s of list) {
      if (s.kind !== 'gantry') continue; const B = new Builder(), h = s.half, y = 6.1;
      for (const o of [-1, 1]) { B.cyl(post, 0.17, 0.2, y + 2.6, o * h, (y + 2.6) / 2 - 0.4, 0, 10); B.box(concrete, 0.9, 0.7, 0.9, o * h, 0.1, 0); }
      for (const [dy, dz] of [[0.35, -0.35], [0.35, 0.35], [1.75, -0.35], [1.75, 0.35]]) B.beam(post, 0.1, 0.1, [-h, y + dy, dz], [h, y + dy, dz], 0);
      for (let i = 0, n = Math.round(h * 2 / 1.4); i < n; i++) { const a = -h + i * 2 * h / n, b = a + 2 * h / n; for (const dz of [-0.35, 0.35]) B.beam(post, 0.05, 0.05, [a, y + (i % 2 ? 0.35 : 1.75), dz], [b, y + (i % 2 ? 1.75 : 0.35), dz], 0); }
      const g = B.build(s), w = 6.4, t = 3.2, board = new THREE.Mesh(new THREE.BoxGeometry(w, t, 0.08), [post, post, post, post, post, new THREE.MeshStandardMaterial({ map: boardTexture(s.text, 1024, 512), roughness: 0.55 })]);
      // (read by those who come the way it looks along: its face toward them; over the lanes on their right)
      board.position.set(-h * 0.42, y + 1.05, -0.5); board.castShadow = true; g.add(board); this.part(g, FAR.sign * 1.6);
    }
  }
  standing(list) {
    if (!list.length) return; const m = new THREE.MeshStandardMaterial({ map: chevronTexture(), roughness: 0.55, side: THREE.DoubleSide }), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), im2 = (g, mat, L) => { if (!L.length) return; const im = new THREE.InstancedMesh(g, mat, L.length); L.forEach((s, i) => im.setMatrixAt(i, M.compose(new THREE.Vector3(s.x, s.y, s.z), Q.setFromAxisAngle(up, s.yaw), one))); im.castShadow = true; im.computeBoundingSphere(); this.group.add(im); };
    const board = (flip) => { const g = new THREE.PlaneGeometry(0.62, 0.78); g.translate(0, 1.35, 0.05); if (flip) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i)); } return g; };
    im2(board(true), m, list.filter((s) => s.left)); im2(board(false), m, list.filter((s) => !s.left)); const p = new THREE.CylinderGeometry(0.035, 0.035, 1.7, 6); p.translate(0, 0.75, 0); im2(p, post, list);
  }

  /** Each part drawn only from as near as it is seen. */
  update(at) {
    // (the lamps' light on the ground: only once they are lit)
    if (this.light) { const lit = MAT.lamp.emissiveIntensity > 0.05; this.light.sheet.visible = lit; this.light.glare.visible = lit; }
    for (const p of this.parts) { const d = p.b.distanceToPoint(at); p.object.visible = d < p.far && d >= p.near; } }
}
