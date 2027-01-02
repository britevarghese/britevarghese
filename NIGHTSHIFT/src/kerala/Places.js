// Hospitals, schools and police stations: the real ones, where the map has them and by the names they have there (OpenStreetMap). Each has a way in one can see from the road -
// a porch on pillars with its name over it in both languages, steps, wide doors - and rooms of its own behind them (world/PlaceRooms.js). One walks in as anywhere else.
import * as THREE from 'three';
import { layPorch } from './Porches.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const hyp = Math.hypot, inside = (R, e, n) => { let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) { const [xi, yi] = R[i], [xj, yj] = R[j]; if ((yi > n) !== (yj > n) && e < ((xj - xi) * (n - yi)) / (yj - yi) + xi) c = !c; } return c; };
// (names as people typed them into the map: 'payambalam police control room' stood on its board like that)
export const proper = (s) => (typeof s === 'string' ? s.replace(/(^|[\s(/-])([a-z])([a-z'’]*)/g, (m, a, b, c, i) => (i > 0 && /^(of|and|the|for|at|in|by|to|e|o)$/.test(b + c) ? m : a + b.toUpperCase() + c)) : s);
export const PLACE = { 6: 'hospital', 7: 'school', 8: 'police', 11: 'post', 12: 'office', 13: 'fire', 14: 'cinema', 16: 'library', 18: 'hall' };
const LOOK = {
  hospital: { ml: 'ആശുപത്രി', board: ['#f6f7f4', '#0f6b46', '#0f6b46'], pillar: 0xeef0ea, fascia: 0x2f8f6a, door: '#cfd8da', glass: true },
  school: { ml: 'വിദ്യാലയം', board: ['#f3d98a', '#5a1a14', '#7a2a1c'], pillar: 0xe9d9a8, fascia: 0x8a3a26, door: '#5a3a22', glass: false },
  police: { ml: 'പോലീസ് സ്റ്റേഷൻ', board: ['#14306e', '#ffffff', '#c8202a'], pillar: 0xf0ead8, fascia: 0x8a1f1c, door: '#23416f', glass: false },
  post: { ml: 'തപാൽ ഓഫീസ്', en: 'Post Office', board: ['#b3201c', '#ffffff', '#f2c12e'], pillar: 0xf0ead8, fascia: 0xa8241e, door: '#7a1f1a', glass: false, said: 'post' },
  office: { ml: 'സർക്കാർ കാര്യാലയം', en: 'Government Office', board: ['#f4f1e6', '#17324f', '#17324f'], pillar: 0xe8e2cf, fascia: 0x2f4f6a, door: '#4a3422', glass: false, said: 'office|panchay|bhavan|hall|court|department|registrar|treasury|agricult|electric|kseb|station|centre|center|mission|board|division|section|hospital|dispensary' },
  fire: { ml: 'അഗ്നിരക്ഷാ നിലയം', en: 'Fire and Rescue Station', board: ['#b3201c', '#ffffff', '#ffffff'], pillar: 0xf0ead8, fascia: 0xb3201c, door: '#8a1f1c', glass: false, said: 'fire' },
  cinema: { ml: 'സിനിമ · ഷോപ്പിംഗ്', en: 'Cinemas', board: ['#1c1c30', '#ffd95a', '#d8324a'], pillar: 0xd8d4cc, fascia: 0x8a2a3a, door: '#30343a', glass: true, said: 'mall|cinem|theat|complex|plaza|centre|center|tower|arcade|talkies|movies' },
  hall: { ml: 'ഓഡിറ്റോറിയം', en: 'Auditorium', board: ['#f3ead2', '#5a1a3a', '#5a1a3a'], pillar: 0xe9dfc6, fascia: 0x7a2f55, door: '#6a4022', glass: true, said: 'hall|auditorium|centre|center|convention|community|bhavan|samaj|club|mandapam|palace|conference' },
  library: { ml: 'വായനശാല', en: 'Library and Reading Room', board: ['#f6f2dc', '#1f5a34', '#1f5a34'], pillar: 0xe6e0c4, fascia: 0x3a6a3f, door: '#5a3a22', glass: false, said: 'librar|reading|grandha|vayana|club' },
};

/** What's written on one's board, in English: its name, and what it is where the name doesn't say. */
export function nameOn(kind, name, L = LOOK[kind]) { const said = new RegExp(kind === 'police' ? 'police' : kind === 'school' ? 'school|college|vidya|academy|madrasa' : 'hospital|clinic|health|medical|dispensary|care', 'i').test(name); return L.en ? (!name ? L.en : new RegExp(L.said, 'i').test(name) || /[\u0d00-\u0d7f]/.test(name) ? name : `${name} ${L.en}`) : name ? (said ? name : `${name} ${kind === 'police' ? 'Police Station' : kind === 'school' ? 'School' : 'Hospital'}`) : { police: 'Police Station', school: 'Government School', hospital: 'Hospital' }[kind]; }
export const boardOf = (kind) => LOOK[kind];

/** Which building of a tile each place on the map is: the one it stands in, else the nearest big enough within 45 m. -> Map(building's number, { kind, name }) */
export function placesOf(tile, pre, hidden) {
  const P = tile.poi || [], out = new Map(); for (const [k, e10, n10, nm] of P) {
    const kind = PLACE[k]; if (!kind) continue; const e = e10 / 10, n = n10 / 10; let best = -1, bd = k > 10 ? 9 : 45; for (let i = 0; i < pre.length; i++) { const b = pre[i]; if (hidden[i] || b.area < (k > 10 ? 30 : 60) || out.has(i) || tile.sta?.of.has(i) || tile.baz && !tile.baz.main && tile.baz.by.get(i)?.bi === i) continue; if (Math.abs(b.ce - e) > 90 || Math.abs(b.cn - n) > 90) continue; const d = inside(b.ring, e, n) ? -1 : hyp(b.ce - e, b.cn - n) - Math.sqrt(b.area) * 0.5; if (d < bd) { bd = d; best = i; } }
    if (best >= 0) out.set(best, { kind, name: (typeof nm === 'number' ? tile.names?.[nm] : nm) || '' });
  } return out;
}

/** The way in to one: on the side a road runs by, where there's ground to walk up to it. B as KeralaTile makes it; cols: its solid parts. Into tile.entrances. */
export function addEntrance(tile, B, C, cols, TILE) {
  const mine = new Set(cols), others = tile.colliders.filter((c) => c.kind === 'building' && !mine.has(c) && hyp(-c.cx - tile.E0 - B.ce, c.cz - tile.N0 - B.cn) < 45 + Math.sqrt(B.area) + Math.max(c.hx, c.hz)), taken = (e, q) => others.some((c) => { const dx = -(tile.E0 + e) - c.cx, dz = tile.N0 + q - c.cz; return Math.abs(dx * c.cos - dz * c.sin) < c.hx + 0.3 && Math.abs(dx * c.sin + dz * c.cos) < c.hz + 0.3; });
  const { ring, n, g0, top } = B, ok = (e, q) => e > 0.5 && q > 0.5 && e < TILE - 0.5 && q < TILE - 0.5; let best = null;
  for (let i = 0; i < n; i++) {
    const [e1, n1] = ring[i], [e2, n2] = ring[(i + 1) % n], L = hyp(e2 - e1, n2 - n1); if (L < 5) continue; const ue = (e2 - e1) / L, un = (n2 - n1) / L; for (const f of L > 14 ? [0.5, 0.3, 0.7] : [0.5]) {
      const c = L * f, e = e1 + ue * c, q = n1 + un * c; let clear = 0; for (let d = 0.8; d <= 9; d += 0.6) { if ([-2, 0, 2].some((s) => { const a = e + un * d + ue * s, b = q - ue * d + un * s; return !ok(a, b) || tile.classAt(a, b) === C.building || tile.classAt(a, b) === C.water || taken(a, b); })) break; clear = d; } if (clear < 2.4) continue;
      let dp = 2.7, ns = 0, g = 0; for (const t of [2.7, 2.1, 1.5]) { dp = t; g = Math.min(tile.heightAt(e + un * (t + 0.3), q - ue * (t + 0.3)), g0 + 0.3); ns = g0 - g < 0.14 ? 0 : Math.max(1, Math.ceil((g0 - g) / 0.17) - 1); if (t + ns * 0.3 + 0.7 < clear) break; } if (tile.heightAt(e + un * 2.6, q - ue * 2.6) > g0 + 0.3 || ns > 12) continue; const steep = Math.max(0, g0 - g - 0.7) * 22 + (dp + ns * 0.3 + 0.7 > clear ? 30 : 0); let road = 60; for (let d = 3; d < 60; d += 3) if (tile.onRoad(e + un * d, q - ue * d, 0.5, -1, 9)) { road = d; break; }
      // (how far one can go in, straight on, and to the sides of that)
      let deep = 0; for (let d = 0.6; d < 13; d += 0.4) { if (![-2.6, 0, 2.6].every((s) => inside(ring, e - un * d + ue * s, q + ue * d + un * s))) break; deep = d; } if (deep < 4) continue; let wide = 2.6; for (let s = 2.6; s < 8; s += 0.4) { if (![0.6, deep / 2, Math.min(deep, 10) - 0.3].every((d) => [-s, s].every((k) => inside(ring, e - un * d + ue * k, q + ue * d + un * k)))) break; wide = s; }
      if ([-2.46, 2.46].some((s) => [0.5, dp - 0.24].some((d) => tile.onRoad(e + un * d + ue * s, q - ue * d + un * s, 0.1, -1, 9)))) continue;   // (never with its posts out on the road itself)
      const onWay = [-2.46, 2.46].some((s) => [0.5, dp - 0.24].some((d) => tile.onRoad(e + un * d + ue * s, q - ue * d + un * s, 0.9, -1, 9))) ? 40 : 0;   // (its posts not on a lane or a drive that runs past the wall, if there's another place for it)
      const score = road - Math.min(L, 20) * 0.6 - Math.min(clear, 6) + (clear < 4 ? 12 : 0) + steep + onWay; if (!best || score < best.score) best = { score, i, L, c, ue, un, e, q, deep: Math.min(deep, 11), wide, drop: Math.max(0, g0 - g), dp, ns };
    }
  } if (!best) return null;
  const { ue, un, e, q, deep, wide, drop, dp, ns } = best, floor = g0 + 0.06, hz = deep / 2, sin = -un, cos = -ue, x = -(tile.E0 + e), z = tile.N0 + q, room = { cx: x - sin * hz, cz: z - cos * hz, hx: wide, hz, cos, sin, angle: Math.atan2(sin, cos), h: top, kind: 'building', bld: { floor, ceil: Math.min(floor + 3, top - 0.12), kind: 4, place: B.place, seed: (Math.round(e * 7) ^ Math.round(q * 13) * 2654435761) >>> 0 } }; if (room.bld.ceil - floor < 2.45) return null;
  // its walls as thin ones, with the gap (what's solid of it is one block, or a slab for each wall)
  const shell = [], slab = (e1, n1, e2, n2) => { const L = hyp(e2 - e1, n2 - n1); if (L < 0.1) return; const a = (e2 - e1) / L, b = (n2 - n1) / L, ang = Math.atan2(-a, b), me = (e1 + e2) / 2 - b * 0.08, mn = (n1 + n2) / 2 + a * 0.08; shell.push({ cx: -(tile.E0 + me), cz: tile.N0 + mn, hx: 0.08, hz: L / 2, cos: Math.cos(ang), sin: Math.sin(ang), angle: ang, h: top, kind: 'interior' }); }; const W = 1.15;
  for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; if (i !== best.i) slab(...a, ...b); else { slab(...a, e - ue * W, q - un * W); slab(e + ue * W, q + un * W, ...b); } }
  const E = { place: B.place, x, z, y: g0, cos, sin, angle: room.angle, drop, dp, ns, room, shell, skip: cols, key: `p${Math.round(x * 10)}:${Math.round(z * 10)}`, w: W * 2, door: LOOK[B.place.kind].door, glass: LOOK[B.place.kind].glass, h: 2.3 };
  // what one walks on before it, and what stands there
  const rise = ns ? drop / (ns + 1) : 0, sl = ns * 0.3, P = { e, n: q, ue, un, hw: 2.7, d: dp, y: g0 + 0.055, sw: 2.1, sl, slope: ns ? (drop - rise) / sl : 0, rise, way: dp + sl + 3, wide: 2.8 }; layPorch(tile, P); B.porch = { e, n: q, ue, un, out: dp + sl, r: 0.3, P };
  const ang = Math.atan2(-ue, un), solid = (o, s, hx, hz, t) => tile.colliders.push({ cx: -(tile.E0 + e + un * o + ue * s), cz: tile.N0 + q - ue * o + un * s, hx, hz, cos: Math.cos(ang), sin: Math.sin(ang), angle: ang, h: t, kind: 'barrier', porch: true, minX: Infinity, maxX: 0, minZ: 0, maxZ: 0, _q: 0 }); if (drop > 0.05) solid(dp / 2, 0, dp / 2, 2.7, P.y);
  for (const s of [-1, 1]) { solid(dp - 0.24, s * 2.46, 0.24, 0.24, g0 + 3); solid(dp / 2 - 0.1, s * 2.58, dp / 2 - 0.4, 0.06, g0 + 0.95); solid(0.42, s * (W + 0.62), 0.2, 0.2, g0 + 0.7); }
  (tile.entrances ||= []).push(E); return E;
}

function boardTexture(kind, name) {
  const L = LOOK[kind], c = document.createElement('canvas'); c.width = 1024; c.height = 176; const g = c.getContext('2d'), F = '"Anek","Nirmala UI","Noto Sans Malayalam",Arial,sans-serif'; g.fillStyle = L.board[0]; g.fillRect(0, 0, 1024, 176); g.fillStyle = L.board[2]; g.fillRect(0, 158, 1024, 18); if (kind === 'police') { g.fillStyle = '#c8202a'; g.fillRect(0, 0, 1024, 12); }
  g.fillStyle = L.board[1]; g.textAlign = 'center'; g.textBaseline = 'middle'; const en = nameOn(kind, name, L);
  let left = 512, w = 960; if (kind === 'hospital') { g.fillStyle = '#0f8a5a'; g.fillRect(62, 48, 26, 78); g.fillRect(36, 74, 78, 26); left = 565; w = 860; g.fillStyle = L.board[1]; } else if (kind === 'police') { g.strokeStyle = '#f0d060'; g.lineWidth = 6; g.beginPath(); g.moveTo(74, 36); g.lineTo(112, 52); g.quadraticCurveTo(110, 118, 74, 140); g.quadraticCurveTo(38, 118, 36, 52); g.closePath(); g.stroke(); g.fillStyle = '#f0d060'; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 11 : 25, a = i * Math.PI / 5 - Math.PI / 2; g.lineTo(74 + Math.cos(a) * r, 86 + Math.sin(a) * r); } g.fill(); left = 570; w = 850; g.fillStyle = L.board[1]; }
  g.font = `700 64px ${F}`; g.fillText(L.ml, left, 54, w); g.font = `600 52px ${F}`; g.fillText(en, left, 118, w); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** What's to be seen of them, for those near the camera: made as one comes near, let go of further off. */
export class PlaceFronts {
  constructor(scene, shadows) { this.scene = scene; this.shadows = shadows; this.on = new Map(); this.t = 0; this.mat = new THREE.MeshStandardMaterial({ name: 'klPlace', vertexColors: true, roughness: 0.85 }); this.glass = new THREE.MeshStandardMaterial({ name: 'klPlaceGlass', color: 0x18262a, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.55 }); }
  update(dt, cam, tiles, night = 0) {
    for (const F of this.on.values()) F.board.material.emissiveIntensity = night * 0.55; if ((this.t -= dt) > 0) return; this.t = 0.4; const p = cam.position, near = new Set(); let made = 0;
    for (const T of tiles) for (const E of T.entrances || []) { const d = hyp(E.x - p.x, E.z - p.z); if (d < 230) { near.add(E); if (!this.on.has(E) && d < 200 && !made++) this._make(E); } } for (const [E, F] of this.on) if (!near.has(E)) this._drop(E, F);
  }
  _drop(E, F) { this.scene.remove(F.group); F.group.traverse((o) => o.geometry?.dispose()); F.board.material.map.dispose(); F.board.material.dispose(); this.on.delete(E); E.front = null; }
  clear() { for (const [E, F] of [...this.on]) this._drop(E, F); }
  _make(E) {
    const L = LOOK[E.place.kind], G = [], D = [], put = (list, x, y, z, w, h, d, c) => { const g = new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = k.r; a[i * 3 + 1] = k.g; a[i * 3 + 2] = k.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); list.push(g); }, w = 5.4, dp = E.dp, H = 3.05, drop = E.drop;
    // (x along the wall, z out of it, 0 the floor inside) the platform with its steps, pillars on plinths, the slab and its painted edge
    put(G, 0, -drop - 0.5, dp / 2, w, drop + 0.5, dp, 0x9a9488); put(G, 0, -0.02, dp / 2, w + 0.06, 0.045, dp + 0.06, E.place.kind === 'hospital' ? 0xb9beb8 : 0x8a4a38); const ns = E.ns; for (let k = 1; k <= ns; k++) put(G, 0, -drop - 0.4, dp + k * 0.3 - 0.15, w - 1.2, drop + 0.4 - k * drop / (ns + 1), 0.3, k % 2 ? 0xa8a296 : 0x9c968a);
    for (const s of [-1, 1]) { put(G, s * (w / 2 - 0.24), 0, dp - 0.24, 0.46, 0.55, 0.46, L.fascia); put(G, s * (w / 2 - 0.24), 0.5, dp - 0.24, 0.32, H - 0.5, 0.32, L.pillar); put(G, s * (w / 2 - 0.24), H - 0.16, dp - 0.24, 0.46, 0.16, 0.46, L.pillar); put(G, s * (w / 2 - 0.12), 0, dp / 2 - 0.1, 0.05, 0.92, dp - 0.75, L.pillar); put(G, s * (w / 2 - 0.12), 0.9, dp / 2 - 0.1, 0.1, 0.05, dp - 0.75, 0x6a6f72); }
    put(G, 0, H, dp / 2, w + 0.3, 0.2, dp + 0.3, 0xf2efe6); put(G, 0, H - 0.06, dp + 0.13, w + 0.34, 0.36, 0.06, L.fascia); for (const s of [-1, 1]) put(G, s * (w / 2 + 0.14), H - 0.06, dp / 2, 0.06, 0.36, dp + 0.3, L.fascia);
    // the doors, shut (Interiors opens its own when one's near), in a frame
    const W = E.w, dw = W / 2 - 0.06; for (const s of [-1, 1]) { put(G, s * (W / 2 + 0.03), 0, 0.03, 0.1, 2.38, 0.14, L.glass ? 0x9aa2a6 : 0x4a3020); if (L.glass) { for (const [x, wd] of [[0.03, 0.06], [dw - 0.03, 0.06]]) put(D, s * x, 0.02, 0.05, wd, 2.24, 0.04, 0xb4bcc0); for (const y of [0.02, 1.0, 2.2]) put(D, s * dw / 2, y, 0.05, dw, 0.07, 0.04, 0xb4bcc0); } else { const c = new THREE.Color(L.door); put(D, s * dw / 2, 0.02, 0.05, dw - 0.01, 2.26, 0.045, c); c.multiplyScalar(0.78); for (const [y, h] of [[0.2, 0.62], [0.98, 0.42], [1.56, 0.56]]) put(D, s * dw / 2, y, 0.075, dw * 0.68, h, 0.02, c); } put(D, s * 0.1, 0.95, 0.1, 0.03, 0.26, 0.04, 0xd8c070); }
    put(G, 0, 2.3, 0.03, W + 0.16, 0.09, 0.14, L.glass ? 0x9aa2a6 : 0x4a3020);
    // what stands by it: a lamp in the ceiling; two pots; the station's notice board; a hospital's bench
    put(G, 0, H - 0.03, dp / 2, 0.9, 0.03, 0.12, 0xffffff); for (const s of [-1, 1]) { put(G, s * (W / 2 + 0.62), 0, 0.42, 0.34, 0.32, 0.34, 0xa85a34); for (let k = 0; k < 9; k++) { const g = new THREE.ConeGeometry(0.055, 0.62 + (k % 3) * 0.09, 4).translate(0, 0.33, 0).rotateZ(0.22 + (k % 4) * 0.13).rotateY(k * 2.4).translate(s * (W / 2 + 0.62), 0.3, 0.42), c = new THREE.Color([0x3f7a35, 0x2f6a30, 0x5a8f3c][k % 3]), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); G.push(g); } } if (E.place.kind !== 'school') { put(G, W / 2 + 1.12, 1.15, 0.05, 0.86, 0.62, 0.05, 0x3a2a1c); put(G, W / 2 + 1.12, 1.19, 0.075, 0.78, 0.54, 0.02, 0x2f5a3a); for (const [x, y] of [[-0.22, 0.27], [0.02, 0.3], [0.24, 0.24], [-0.1, 0.04], [0.16, 0.03]]) put(G, W / 2 + 1.12 + x, 1.2 + y, 0.09, 0.17, 0.22, 0.004, 0xf4f1e6); }
    const group = new THREE.Group(); group.position.set(E.x, E.y + 0.06, E.z); group.rotation.y = E.angle; const mesh = new THREE.Mesh(mergeGeometries(G, false), this.mat), door = new THREE.Mesh(mergeGeometries(D, false), this.mat); door.visible = !E.open; for (const m of [mesh, door]) { m.castShadow = this.shadows; m.receiveShadow = true; group.add(m); }
    if (L.glass) { const g = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, 2.2).translate(0, 1.12, 0.045), this.glass); door.add(g); }
    const tex = boardTexture(E.place.kind, E.place.name), board = new THREE.Mesh(new THREE.PlaneGeometry(4.9, 0.842).translate(0, H + 0.66, dp + 0.12), new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.6 })), back = []; put(back, 0, H + 0.2, dp + 0.08, 5, 0.92, 0.06, 0x55585a); for (const s of [-1.8, 1.8]) put(back, s, H + 0.1, dp - 0.1, 0.05, 0.9, 0.05, 0x55585a); const bm = new THREE.Mesh(mergeGeometries(back, false), this.mat); bm.castShadow = this.shadows; group.add(board, bm);
    group.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix(); }); group.updateMatrixWorld(true); this.scene.add(group); const F = { group, door, board }; E.front = F; this.on.set(E, F);
  }
}
