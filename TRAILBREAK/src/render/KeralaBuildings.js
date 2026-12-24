// Kerala's buildings: whitewashed and pastel walls under steep roofs of red Mangalore tiles with deep eaves, laterite
// block walls, corrugated sheet sheds, a hill estate's tea factory with its rows of windows, roof vents and chimney.
// Each builder takes a Builder (render/Builder.js) and a landmark { x, y, z, yaw, ... } and returns the group.
import * as THREE from 'three';
import { MAT, paint } from './Builder.js';
import { photo } from './Photos.js';

const std = (color, roughness = 0.85, metalness = 0, { side } = {}) => paint(color, roughness, metalness, side);
const wash = (color, worn = 0.75, foot = 0.85) => photo('plaster', { color, worn, foot, moss: 0.3 });
export const KMAT = {
  // painted plaster: limewash and the pastels, a year or two of monsoon on them
  wash: wash(0xe4ddca), cream: wash(0xdcc894), sky: wash(0xa9c4c6), pink: wash(0xd2a593), lemon: wash(0xdac77e), white: wash(0xe9e4d6, 0.5, 0.5),
  teal: wash(0x6fb0a6), saffron: wash(0xd98f52), lilac: wash(0xb3a3cc), rose: wash(0xcf8a94), leafgreen: wash(0x9dbb84), clay: wash(0xc7a27c, 0.9, 1), iron: std(0x5a3422, 0.9, 0.3),
  tarp: std(0x2f62a8, 0.6, 0, { side: THREE.DoubleSide }),
  plinth: photo('concrete', { color: 0x6a625a, foot: 1, moss: 0.6, worn: 1 }), concrete: photo('concrete', { color: 0x98938a, foot: 0.8, worn: 1, moss: 0.5 }), floor: photo('plaster', { color: 0x7e3220, foot: 0, worn: 0.3, rough: 0.5, relief: 0.4 }),
  tile: photo('tiles', { gain: 1.25, foot: 0, moss: 0.35, side: THREE.DoubleSide }), tileOld: photo('tiles', { gain: 1.2, color: 0xa89080, foot: 0, moss: 0.85, worn: 1, side: THREE.DoubleSide }),
  laterite: photo('laterite', { scale: 0.62, color: 0xa05a3c, foot: 0.7, moss: 0.5 }), brick: photo('brick', { foot: 0.6, moss: 0.4 }),
  wood: photo('log', { gain: 1.8, color: 0xb08058, lay: 'grain', foot: 0.2 }), rafters: photo('log', { gain: 1.6, color: 0x8a684c, lay: 'grain', foot: 0 }), boards: photo('planks', { gain: 1.6, color: 0xc09070, foot: 0.3 }),
  green: photo('planks', { gain: 1.5, color: 0x4c8a62, lay: 'grain', foot: 0, relief: 0.7 }), blue: photo('planks', { gain: 1.4, color: 0x5c8cc0, lay: 'grain', foot: 0.2, relief: 0.7 }), blueWall: photo('planks', { gain: 3.2, color: 0x5488b4, foot: 0.6 }),
  dark: std(0x161412, 1), sheet: photo('sheet', { color: 0x8b9496, foot: 0, metal: 0.4, rough: 0.8, worn: 0.8 }), sheetGreen: photo('sheet', { color: 0x3a6148, foot: 0, metal: 0.2, moss: 0.3 }), sheetBlue: photo('sheet', { color: 0x4b6b84, foot: 0.5, metal: 0.2 }),
  rust: photo('rust', { foot: 0, metal: 0.2, moss: 0.25, color: 0xc8aa98 }),
  banana: std(0xb8a02c, 0.6), leaf: std(0x3f6a24, 0.7), yellow: std(0xd9a62a, 0.7), red: std(0xb03222, 0.6), cloth: std(0xa86a3a, 0.95), black: std(0x121316, 0.5), glassy: std(0xc8d4cc, 0.12, 0.1),
};

const LEAF = { leaf: KMAT.wood, casing: KMAT.wood, light: false };

/** Iron bars across a window, inside its frame (every house here has them). */
function bars(B, w, h, x, y) { const n = Math.round(w / 0.13); for (let i = 1; i < n; i++) B.box(MAT.iron, 0.012, h, 0.012, x - w / 2 + w * i / n, y, 0.032); }

/** A window in a wall's frame: wood, barred, a rain ledge of concrete over it, and its slatted shutters folded back if it has them. */
function openWindow(B, w, h, x, y, glass, shutter = null) {
  B.window(w, h, x, y, { glass, casing: KMAT.wood, sash: KMAT.wood, bars: [2, 1], sill: KMAT.concrete, cased: 0.075 }); bars(B, w, h, x, y);
  B.box(KMAT.concrete, w + 0.5, 0.07, 0.42, x, y + h / 2 + 0.2, 0.2);
  if (shutter) for (const s of [-1, 1]) {
    const cx = x + s * (w / 2 + 0.33); for (const e of [-1, 1]) { B.box(shutter, 0.05, h + 0.06, 0.035, cx + e * 0.2, y, 0.03); B.box(shutter, 0.4, 0.06, 0.035, cx, y + e * h / 2, 0.03); }
    for (let k = 0; k < 9; k++) B.box(shutter, 0.36, h / 9 + 0.012, 0.012, cx, y - h / 2 + h * (k + 0.5) / 9, 0.026, 0, 0.42, 0, B.roll() * 0.1);
  }
}

/** Walls of a w x d room, h tall, with a door on the front (+z) and windows; back: windows there too. */
function room(B, w, d, h, wall, { door = true, windows = 2, sideWindows = 1, shutter = KMAT.green, glass = MAT.roomDark, base = 0.45 } = {}) {
  B.box(wall, w, h, d, 0, h / 2, 0);
  // (a band round the foot of the wall in a darker wash, where the rain splashes)
  B.box(KMAT.plinth, w + 0.03, base + 0.32, d + 0.03, 0, (base + 0.32) / 2, 0);
  B.on(0, 0, d / 2, 0, () => {
    if (door) { for (const s of [-1, 1]) B.door(0.5, 2.05, s * 0.25, base, { ...LEAF, cased: 0.0 }); for (const s of [-1, 1]) B.box(KMAT.wood, 0.1, 2.15, 0.12, s * 0.55, base + 1.07, 0.05); B.box(KMAT.wood, 1.3, 0.12, 0.13, 0, base + 2.12, 0.05); B.box(KMAT.concrete, 1.5, 0.06, 0.35, 0, base + 0.02, 0.16); }
    for (let i = 0; i < windows; i++) {
      const x = (i - (windows - 1) / 2) * (w / (windows + 1)) * 1.6 + (windows === 1 ? w / 4 : 0);
      if (!door || Math.abs(x) >= 1) openWindow(B, 0.9, 1.05, x, base + 1.4, glass, shutter);
    }
  });
  for (let i = 0; i < sideWindows; i++) for (const s of [-1, 1]) B.on(s * w / 2, 0, 0, s * Math.PI / 2, () => openWindow(B, 0.9, 1.0, (i - (sideWindows - 1) / 2) * 2.4, base + 1.4, glass));
}

/** A verandah along the front: a raised floor of red oxide, a step up to it, pillars on their bases, the beam they carry. */
function verandah(B, w, z, depth, pillars, pillarMat = KMAT.wash, h = 0.4, top = 2.95) {
  B.box(KMAT.plinth, w + 0.06, h + 0.3, depth + 0.03, 0, h / 2 - 0.17, z + depth / 2); B.box(KMAT.floor, w + 0.1, 0.05, depth + 0.06, 0, h - 0.02, z + depth / 2);
  B.box(KMAT.plinth, 1.7, h / 2, 0.36, 0, h / 4, z + depth + 0.18); B.box(KMAT.floor, 1.74, 0.035, 0.4, 0, h / 2, z + depth + 0.18);
  for (let i = 0; i < pillars; i++) {
    const x = (i / (pillars - 1) - 0.5) * (w - 0.4), at = z + depth - 0.22, H = top - h;
    B.box(pillarMat, 0.42, 0.4, 0.42, x, h + 0.2, at); B.cyl(pillarMat, 0.125, 0.15, H - 0.7, x, h + 0.4 + (H - 0.7) / 2, at, 12); B.box(pillarMat, 0.36, 0.1, 0.36, x, top - 0.25, at); B.box(pillarMat, 0.44, 0.08, 0.44, x, top - 0.16, at);
  }
  B.box(KMAT.wood, w + 0.1, 0.16, 0.18, 0, top - 0.04, z + depth - 0.22);
}

function signTexture(text, bg = '#1f5a36', fg = '#f4efe2', w = 1024, h = 160) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  x.strokeStyle = fg; x.lineWidth = 8; x.strokeRect(10, 10, w - 20, h - 20);
  x.fillStyle = fg; x.font = 'bold 62px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const fit = Math.min(1, (w - 70) / x.measureText(text).width);         // (a long name drawn smaller, inside the frame)
  x.font = `bold ${Math.floor(62 * fit)}px sans-serif`;
  x.fillText(text, w / 2, h / 2 + 3);
  // (sun-bleached and rain-streaked, a little rust at its nails)
  for (let i = 0; i < 90; i++) { const a = Math.random(); x.fillStyle = a > 0.5 ? `rgba(255,250,235,${0.02 + a * 0.05})` : `rgba(20,14,8,${0.02 + a * 0.08})`; x.fillRect(Math.random() * w, Math.random() * h * 0.6, 1 + Math.random() * 5, h * (0.2 + Math.random() * 0.8)); }
  for (const [u, v] of [[24, 24], [w - 24, 24], [24, h - 24], [w - 24, h - 24]]) { const g = x.createRadialGradient(u, v, 1, u, v + 6, 16); g.addColorStop(0, 'rgba(70,30,12,0.9)'); g.addColorStop(1, 'rgba(110,50,20,0)'); x.fillStyle = g; x.fillRect(u - 16, v - 12, 32, 40); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
// (a board painted once for all that say the same: every chai stall's is one picture, and one draw)
const SIGNS = new Map();
function sign(g, text, w, h, x, y, z, ry = 0, bg, fg) {
  const key = `${text}|${bg}|${fg}`;
  if (!SIGNS.has(key)) { const m = new THREE.MeshStandardMaterial({ map: signTexture(text, bg, fg), roughness: 0.7 }); m.userData.ends = true; SIGNS.set(key, m); }
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.03).toNonIndexed(), SIGNS.get(key));
  m.position.set(x, y, z); m.rotation.y = ry;
  g.add(m);
  return m;
}

const WALLS = [KMAT.wash, KMAT.cream, KMAT.sky, KMAT.pink, KMAT.lemon], BRIGHT = [KMAT.teal, KMAT.saffron, KMAT.cream, KMAT.lilac, KMAT.wash, KMAT.rose, KMAT.lemon, KMAT.leafgreen];
const pick = (L, n) => Math.abs(Math.round(L.x * 13 + L.z * 7)) % n;
// whether someone's home tonight (three houses in four), on its own numbers: not tied to the house's colours
const home = (L) => (Math.abs(Math.round(L.x * 5 + L.z * 11)) % 4 ? MAT.roomLit : MAT.roomDark);

// what a shop is called over its door, and in what colours
const SHOPS = [['KIRANA & GENERAL STORES', '#b3261e', '#fff3d6'], ['MEDICAL · CHEMIST', '#0f6b3c', '#f4fff4'], ['BAKERY · SWEETS', '#d98a12', '#3a1405'], ['TAILORS & CLOTH', '#5b2a86', '#fdeffd'], ['MOBILE · RECHARGE', '#1257a5', '#ffffff'], ['HOTEL · TEA · MEALS', '#8c1d18', '#ffe9b0'], ['HARDWARE & PAINTS', '#1d4e63', '#f7f3da'], ['CYCLE REPAIR', '#23252b', '#ffd23c']];

/** What stands about a house by its own numbers: a tank of water, a dish, pots. y, z: where the roof's edge is. */
function about(B, L) {
  if (pick(L, 4) === 1) { B.box(KMAT.laterite, 1.2, 1.6, 1.2, -4.9, 0.8, -2.2); tank(B, -4.9, 1.6, -2.2); B.pole(MAT.steel, 0.02, 0.02, [-4.4, 1.7, -2.2], [-4.02, 1.7, -2.2], 6); }
  if (pick(L, 3) === 1) for (const x of [-2.6, 2.6]) pot(B, x, 0.41, 4.6);
}
function tank(B, x, y, z) { B.cyl(KMAT.black, 0.5, 0.52, 1.0, x, y + 0.5, z, 16); B.cyl(KMAT.black, 0.2, 0.42, 0.18, x, y + 1.08, z, 16); for (const q of [0.25, 0.5, 0.75]) B.cyl(KMAT.black, 0.525, 0.525, 0.03, x, y + q, z, 16); }
function dish(B, x, y, z) { B.put(KMAT.dish, new THREE.SphereGeometry(0.45, 14, 5, 0, Math.PI * 2, 0, 0.7), x, y + 0.55, z - 0.3, 0.5, -0.9); B.pole(MAT.steel, 0.02, 0.02, [x, y, z], [x, y + 0.9, z - 0.2], 6); }

const HOUSES = {
  // pastel walls, a red tiled hip roof, a sit-out verandah at the front
  tiled(B, L) {
    const wall = WALLS[pick(L, WALLS.length)], tiles = pick(L, 3) ? KMAT.tile : KMAT.tileOld;
    room(B, 8, 6, 3.0, wall, { windows: 2, sideWindows: 1, shutter: pick(L, 2) ? KMAT.blue : KMAT.green, glass: home(L) });
    verandah(B, 6, 3, 2.0, 3, wall, 0.4, 2.85);
    B.on(0, 0, 0, 0, () => B.hip(8, 7.2, 3.0, 2.2, { cover: tiles, trim: KMAT.wood, timber: KMAT.rafters, over: 0.8, every: 1.6 }));
    B.slope(tiles, 6.8, 0.07, 0, 3.02, 4.2, 2.74, 5.5); B.box(KMAT.wood, 6.8, 0.12, 0.04, 0, 2.72, 5.5);
    B.on(0, 0, 3, 0, () => B.lantern(0.9, 2.3));
    about(B, L); if (pick(L, 5) === 2) dish(B, 3.6, 3.0, 3.6);
    return B.build(L);
  },
  // an old one: bare laterite blocks, or mud washed with lime over them, under a low gable of mossed tiles, its verandah's
  // roof carried down on round wooden posts, a thinnai to sit on along the wall
  hut(B, L) {
    const bare = pick(L, 2), wall = bare ? KMAT.laterite : KMAT.clay;
    room(B, 7.6, 5.6, 2.55, wall, { windows: 2, sideWindows: 1, shutter: null, glass: home(L), base: 0.4 });
    B.on(0, 0, 0, Math.PI / 2, () => B.gable(5.6, 7.6, 2.55, 1.75, { cover: KMAT.tileOld, timber: KMAT.rafters, wall, over: 0.5, front: 0.55, back: 0.55, thick: 0.08, every: 1.3, trim: KMAT.wood }));
    B.box(KMAT.plinth, 6.1, 0.66, 2.06, 0, 0.07, 4.0); B.box(KMAT.floor, 6.14, 0.05, 2.1, 0, 0.38, 4.0); B.box(KMAT.plinth, 1.5, 0.2, 0.36, 0, 0.1, 5.2);
    B.slope(KMAT.tileOld, 7.4, 0.08, 0, 2.62, 2.7, 2.18, 5.5); B.box(KMAT.wood, 7.4, 0.12, 0.05, 0, 2.16, 5.5); B.cyl(KMAT.wood, 0.06, 0.06, 6.6, 0, 2.2, 4.85, 8, 0, Math.PI / 2);
    for (const x of [-2.85, -0.95, 0.95, 2.85]) { B.box(KMAT.concrete, 0.26, 0.16, 0.26, x, 0.46, 4.85); B.cyl(KMAT.wood, 0.055, 0.07, 1.7, x, 1.35, 4.85, 10); }
    B.box(KMAT.plinth, 2.1, 0.42, 0.5, 1.95, 0.6, 3.15);
    B.on(0, 0, 2.8, 0, () => B.lantern(-0.9, 2.0));
    about(B, L);
    return B.build(L);
  },
  // two storeys of concrete in a bright wash: slabs with a drip to them, a balcony over the verandah, a parapet, the
  // tank and the rods of the storey they mean to add some year
  flat(B, L) {
    const wall = BRIGHT[pick(L, BRIGHT.length)], band = pick(L, 2) ? KMAT.white : KMAT.concrete, lit = home(L);
    room(B, 8, 6, 3.1, wall, { windows: 2, sideWindows: 1, shutter: null, glass: lit });
    B.box(KMAT.concrete, 9.0, 0.16, 6.9, 0, 3.16, 0); B.box(wall, 8, 2.9, 6, 0, 4.68, 0); B.box(band, 8.06, 0.14, 6.06, 0, 3.34, 0);
    verandah(B, 6, 3, 2.0, 2, band, 0.4, 3.12); B.box(KMAT.concrete, 6.6, 0.16, 2.3, 0, 3.16, 4.15);
    // (the balcony: its door, its rail)
    B.on(0, 0, 3, 0, () => { B.door(0.9, 2.05, -1.2, 3.26, { ...LEAF, glass: lit, cased: 0.09 }); openWindow(B, 1.3, 1.1, 1.3, 4.75, lit); B.lantern(-0.4, 5.1); B.lantern(1.1, 2.55); });
    B.railing(MAT.steel, [-3.2, 3.24, 5.2], [3.2, 3.24, 5.2], 0.95, { posts: 4, gap: 0.14, bar: 0.016, top: [0.05, 0.04] }); for (const s of [-1, 1]) B.railing(MAT.steel, [s * 3.2, 3.24, 3.05], [s * 3.2, 3.24, 5.2], 0.95, { posts: 1, gap: 0.14, bar: 0.016, top: [0.05, 0.04] });
    for (const s of [-1, 1]) B.on(s * 4, 0, 0, s * Math.PI / 2, () => { for (const x of [-1.3, 1.3]) openWindow(B, 0.9, 1.1, x, 4.7, lit); });
    B.box(KMAT.concrete, 8.8, 0.16, 6.8, 0, 6.2, 0); for (const s of [-1, 1]) { B.box(wall, 8.4, 0.75, 0.14, 0, 6.65, s * 3.13); B.box(wall, 0.14, 0.75, 6.4, s * 4.13, 6.65, 0); B.box(band, 8.5, 0.07, 0.24, 0, 7.05, s * 3.13); B.box(band, 0.24, 0.07, 6.5, s * 4.13, 7.05, 0); }
    B.box(wall, 2.2, 2.0, 2.2, 2.6, 7.2, -1.8); B.box(KMAT.concrete, 2.6, 0.12, 2.6, 2.6, 8.26, -1.8); tank(B, 2.6, 8.32, -1.8);
    for (const [x, z] of [[-3.95, -2.95], [-3.95, 2.95], [3.95, 2.95]]) for (let i = 0; i < 4; i++) B.pole(KMAT.iron, 0.008, 0.008, [x + (i % 2) * 0.12, 6.9, z + (i >> 1) * 0.12], [x + (i % 2) * 0.12 + B.roll(i) * 0.05, 7.85, z + (i >> 1) * 0.12], 4);
    if (pick(L, 3)) dish(B, -2.9, 7.05, 3.13); B.pole(MAT.steel, 0.035, 0.035, [-4.06, 0.2, -2.6], [-4.06, 6.6, -2.6], 7, 0);
    return B.build(L);
  },
  // a shop on the street: one bay open on its shelves and counter, its other shutter down, a painted board over both, a
  // tarpaulin out over the step; whoever keeps it lives above, or behind
  shop(B, L) {
    const wall = BRIGHT[pick(L, BRIGHT.length)], [name, bg, fg] = SHOPS[pick(L, SHOPS.length)], up = pick(L, 3) !== 0, lit = home(L), H = up ? 6.2 : 3.2;
    B.box(wall, 8, H - 0.1, 0.24, 0, (H - 0.1) / 2, -2.88); for (const s of [-1, 1]) B.box(wall, 0.24, H - 0.1, 6, s * 3.88, (H - 0.1) / 2, 0);
    B.box(wall, 0.5, 3.1, 0.24, 0, 1.55, 2.88); for (const s of [-1, 1]) B.box(wall, 0.5, 3.1, 0.24, s * 3.75, 1.55, 2.88); B.box(wall, 8, 0.6, 0.24, 0, 2.85, 2.88); B.box(wall, 0.18, 3.1, 5.6, 0.1, 1.55, 0);
    B.box(KMAT.plinth, 8.03, 0.7, 6.03, 0, 0.05, 0); B.box(KMAT.floor, 7.6, 0.03, 5.6, 0, 0.415, 0);
    B.box(KMAT.sheet, 3.2, 2.2, 0.05, 1.87, 1.5, 2.86); for (let i = 0; i < 15; i++) B.box(MAT.steel, 3.2, 0.03, 0.03, 1.87, 0.5 + i * 0.145, 2.9); B.box(MAT.steel, 0.2, 0.05, 0.06, 1.87, 0.6, 2.93);
    // inside the open bay: shelves up the back of it and down its side, the counter, jars on it, a strip light
    const m = [KMAT.red, KMAT.yellow, KMAT.leaf, KMAT.white, MAT.brass, KMAT.sheetBlue, KMAT.cloth];
    for (let k = 0; k < 4; k++) { const y = 0.85 + k * 0.46; B.box(KMAT.wood, 3.3, 0.03, 0.34, -1.9, y, 0.4); for (let i = 0; i < 13; i++) { const r = B.roll(i + k * 13), h = 0.16 + 0.2 * Math.abs(B.roll(i)); if (r > 0.85) continue; B.box(m[Math.floor(Math.abs(r) * 6.99)], 0.17 + 0.05 * r, h, 0.2, -3.4 + i * 0.25, y + 0.015 + h / 2, 0.42, r * 0.15); } }
    B.box(wall, 3.5, 2.6, 0.1, -1.9, 1.7, 0.18); for (let k = 0; k < 4; k++) { const y = 0.85 + k * 0.46; B.box(KMAT.wood, 0.3, 0.03, 1.9, -3.58, y, 1.55); for (let i = 0; i < 7; i++) { const r = B.roll(i + k * 5), h = 0.14 + 0.18 * Math.abs(B.roll(i)); B.box(m[Math.floor(Math.abs(r) * 6.99)], 0.18, h, 0.18, -3.56, y + 0.015 + h / 2, 0.75 + i * 0.26, r * 0.2); } }
    B.box(KMAT.blueWall, 2.5, 0.85, 0.5, -1.55, 0.85, 2.35); B.box(KMAT.wood, 2.6, 0.05, 0.6, -1.55, 1.3, 2.35); for (let i = 0; i < 6; i++) { B.cyl(KMAT.glassy, 0.08, 0.08, 0.22, -2.6 + i * 0.22, 1.43, 2.4, 12); B.cyl(m[i], 0.083, 0.083, 0.04, -2.6 + i * 0.22, 1.56, 2.4, 12); B.cyl(m[(i * 3 + 1) % 7], 0.07, 0.07, 0.14, -2.6 + i * 0.22, 1.39, 2.4, 10); }
    B.cyl(MAT.tube, 0.02, 0.02, 1.2, -1.9, 2.75, 1.6, 8, 0, Math.PI / 2); B.glow('tube', -1.8, 2.2, 2.6);
    // the step in front, the tarpaulin on its poles
    B.box(KMAT.plinth, 7.9, 0.7, 1.9, 0, 0.05, 3.95); B.box(KMAT.floor, 7.94, 0.04, 1.94, 0, 0.39, 3.95); B.box(KMAT.plinth, 1.8, 0.2, 0.36, -1.6, 0.1, 5.08);
    B.slope(pick(L, 2) ? KMAT.tarp : KMAT.sheetBlue, 7.6, 0.02, 0, 2.62, 3.0, 2.3, 5.1); for (const x of [-3.7, 3.7]) B.pole(MAT.steel, 0.022, 0.022, [x, 0.4, 4.85], [x, 2.34, 4.85], 6);
    if (up) {
      B.box(KMAT.concrete, 8.8, 0.16, 6.8, 0, 3.2, 0); B.box(wall, 8, 2.9, 0.24, 0, 4.72, 2.88); B.box(KMAT.concrete, 8.7, 0.16, 6.7, 0, 6.2, 0);
      B.on(0, 0, 3, 0, () => { for (const x of [-2.4, 0, 2.4]) openWindow(B, 1.0, 1.15, x, 4.95, lit); }); for (const s of [-1, 1]) { B.box(wall, 8.3, 0.6, 0.14, 0, 6.55, s * 3.08); B.box(wall, 0.14, 0.6, 6.3, s * 4.08, 6.55, 0); }
      tank(B, 2.6, 6.28, -1.6);
    } else { B.box(KMAT.concrete, 8.7, 0.16, 6.7, 0, 3.22, 0); for (const s of [-1, 1]) { B.box(wall, 8.3, 0.5, 0.14, 0, 3.5, s * 3.08); B.box(wall, 0.14, 0.5, 6.3, s * 4.08, 3.5, 0); } tank(B, 2.4, 3.3, -1.4); }
    const g = B.build(L); sign(g, name, 7.4, 0.62, 0, up ? 3.72 : 3.58, 3.18, 0, bg, fg); return g;
  },
};

export const KERALA_BUILD = {
  // the forest station: whitewashed, a red tiled hip roof, a deep verandah, the department's green board
  station(B, L) {
    room(B, 10, 7, 3.2, KMAT.wash, { windows: 3, sideWindows: 2, glass: MAT.roomLit });            // (staffed day and night)
    verandah(B, 10, 3.5, 2.6, 5);
    B.on(0, 0, 1.3, 0, () => B.hip(10, 9.6, 3.2, 2.5, { cover: KMAT.tile, timber: KMAT.rafters, trim: KMAT.wood, over: 0.9 }));
    B.on(0, 0, 3.5, 0, () => { for (const x of [-0.95, 0.95]) B.lantern(x, 2.55); B.box(KMAT.boards, 1.1, 0.8, 0.04, 2.0, 1.95, 0.03); for (const [x, y, w, h] of [[1.75, 2.08, 0.24, 0.34], [2.1, 2.1, 0.26, 0.2], [2.12, 1.78, 0.3, 0.24], [1.76, 1.72, 0.2, 0.16]]) B.box(KMAT.white, w, h, 0.005, x, y, 0.054, 0, 0, B.roll() * 0.05); });
    const g = B.build(L);
    sign(g, (L.sign || 'Forest Station').toUpperCase(), 6.2, 0.8, 0, 3.72, 3.5 + 2.6 + 0.92, 0);
    return g;
  },
  // the workshop: laterite block walls, a rusty sheet roof, its blue sheet doors slid open on the day's work
  garage(B, L) {
    B.box(KMAT.plinth, 7.6, 0.5, 7.6, 0, -0.19, 0.6);
    B.box(KMAT.laterite, 7.4, 3.6, 0.3, 0, 1.8, -3.1); for (const s of [-1, 1]) { B.box(KMAT.laterite, 0.3, 3.6, 6.2, s * 3.55, 1.8, 0); B.box(KMAT.laterite, 1.2, 3.6, 0.3, s * 3.0, 1.8, 3.1); }
    B.box(KMAT.concrete, 7.4, 0.26, 0.34, 0, 3.02, 3.1); B.box(KMAT.laterite, 7.4, 0.5, 0.3, 0, 3.38, 3.1);
    B.on(0, 0, 0, Math.PI / 2, () => B.gable(6.6, 7.4, 3.6, 1.05, { cover: KMAT.rust, timber: KMAT.rafters, wall: KMAT.sheet, over: 0.5, front: 0.45, back: 0.45, thick: 0.04, every: 1.4, trim: KMAT.wood }));
    // (two leaves of blue sheet on a steel frame, hung on a rail: one slid aside, one half shut)
    for (const [x, z] of [[-2.55, 3.36], [2.3, 3.36]]) { B.box(KMAT.sheetBlue, 2.3, 2.85, 0.03, x, 1.5, z); for (const y of [0.14, 1.5, 2.86]) B.box(MAT.steel, 2.3, 0.06, 0.05, x, y, z + 0.03); for (const s of [-1, 1]) B.box(MAT.steel, 0.05, 2.8, 0.05, x + s * 1.13, 1.5, z + 0.03); for (const s of [-0.7, 0.7]) B.box(MAT.iron, 0.06, 0.2, 0.05, x + s, 2.98, z); }
    B.box(MAT.steel, 7.6, 0.08, 0.08, 0, 3.06, 3.36);
    // inside: the bench and its tools, shelves, oil tins, tyres
    B.box(KMAT.wood, 4.4, 0.08, 0.7, -0.7, 0.92, -2.55); for (const x of [-2.8, -0.7, 1.4]) for (const z of [-2.85, -2.25]) B.box(KMAT.wood, 0.09, 0.88, 0.09, x, 0.48, z); B.box(KMAT.boards, 3.4, 0.95, 0.03, -0.7, 1.85, -2.93);
    for (let i = 0; i < 13; i++) { const x = -2.15 + i * 0.24, l = 0.16 + 0.22 * Math.abs(B.roll(i)), y = 2.2 - l / 2; B.box(i % 3 ? MAT.steel : KMAT.red, 0.03, l, 0.015, x, y, -2.9); B.box(MAT.steel, 0.075, 0.05, 0.02, x, y + (i % 2 ? 1 : -1) * l / 2, -2.9); }
    for (let k = 0; k < 3; k++) { B.box(KMAT.wood, 0.36, 0.035, 2.4, -3.2, 0.9 + k * 0.55, -0.6); for (let i = 0; i < 8; i++) { const r = B.roll(i + k * 8), m = [KMAT.red, KMAT.yellow, KMAT.black, MAT.steel, KMAT.leaf][Math.floor(Math.abs(r) * 4.99)], h = 0.14 + 0.14 * Math.abs(B.roll(i + 2)); if (r < 0.7) B.cyl(m, 0.07, 0.07, h, -3.18, 0.92 + k * 0.55 + h / 2, -1.6 + i * 0.28, 10); } }
    for (let i = 0; i < 5; i++) B.put(MAT.rubber, new THREE.TorusGeometry(0.29, 0.115, 8, 20), 2.95, 0.17 + i * 0.225, -2.5 + B.roll(i) * 0.03, 0, Math.PI / 2); for (let i = 0; i < 3; i++) B.put(MAT.rubber, new THREE.TorusGeometry(0.29, 0.115, 8, 20), 2.95, 0.17 + i * 0.225, -1.75 + B.roll(i) * 0.03, 0, Math.PI / 2);
    for (const x of [-1.5, 1.5]) { B.box(KMAT.white, 0.14, 0.05, 1.4, x, 3.3, -0.4); B.cyl(MAT.tube, 0.02, 0.02, 1.3, x, 3.25, -0.4, 8, Math.PI / 2); B.glow('tube', x * 0.4, 2.3, 0.3); }
    B.on(3.7, 0, 0, Math.PI / 2, () => openWindow(B, 1.0, 0.8, 0, 2.0, MAT.roomBare));
    const g = B.build(L);
    sign(g, 'WORKSHOP', 3.2, 0.46, 0, 3.4, 3.42, 0, '#d9a62a', '#1b1b1b');
    return g;
  },
  // the tea factory: three storeys of cream walls and rows of windows, a long sheet roof with vents along its ridge,
  // a loading bay, a tall brick chimney for the driers
  teafactory(B, L) {
    const w = 26, d = 12, h = 10.5;
    B.box(KMAT.cream, w, h, d, 0, h / 2, 0); B.box(KMAT.plinth, w + 0.1, 0.9, d + 0.1, 0, 0.45, 0);
    for (const s of [-1, 1]) B.on(0, 0, s * d / 2, s > 0 ? 0 : Math.PI, () => {
      for (let f = 0; f < 3; f++) for (let i = 0; i < 11; i++) { const x = (i - 5) * 2.3; if (s > 0 && !f && Math.abs(x + 6) < 1.9) continue; B.window(1.3, 1.5, x, 1.95 + f * 3.3, { glass: MAT.roomLit, casing: KMAT.white, bars: [3, 3], sill: KMAT.concrete }); }
      for (let i = 0; i <= 11; i++) B.box(KMAT.cream, 0.34, h, 0.12, (i - 5.5) * 2.3, h / 2, 0.05);
    });
    for (const s of [-1, 1]) B.on(s * w / 2, 0, 0, s * Math.PI / 2, () => { for (let f = 0; f < 3; f++) for (let i = 0; i < 4; i++) B.window(1.2, 1.5, (i - 1.5) * 2.6, 1.95 + f * 3.3, { glass: MAT.roomLit, casing: KMAT.white, bars: [3, 3], sill: KMAT.concrete }); });
    for (let f = 0; f < 3; f++) B.box(KMAT.green, w + 0.3, 0.2, d + 0.3, 0, 3.3 * (f + 1) - 0.1, 0);
    B.on(0, 0, 0, Math.PI / 2, () => B.gable(d, w, h + 0.1, 3.2, { cover: KMAT.sheetGreen, timber: KMAT.rafters, wall: KMAT.cream, over: 0.7, front: 0.6, back: 0.6, thick: 0.05, every: 2, trim: KMAT.green }));
    for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 4; B.box(KMAT.sheetGreen, 1.6, 1.1, 1.6, x, h + 3.65, 0); for (const s of [-1, 1]) for (let k = 0; k < 5; k++) B.box(KMAT.white, 1.4, 0.1, 0.03, x, h + 3.45 + k * 0.14, s * 0.82, 0, s * 0.5); B.box(KMAT.sheet, 2.1, 0.06, 2.1, x, h + 4.3, 0); }
    // the loading bay: a platform and a canopy, chests of tea on it
    B.box(KMAT.concrete, 9, 1.1, 3, -6, 0.55, d / 2 + 1.5); for (let i = 0; i < 4; i++) B.box(MAT.rubber, 0.3, 0.7, 0.14, -9.6 + i * 2.4, 0.65, d / 2 + 3.06);
    B.box(KMAT.sheetBlue, 3.2, 2.8, 0.06, -6, 2.5, d / 2 + 0.03); for (const s of [-1, 1]) B.box(MAT.steel, 0.1, 2.9, 0.12, -6 + s * 1.65, 2.55, d / 2 + 0.06); B.box(MAT.steel, 3.5, 0.22, 0.24, -6, 4.0, d / 2 + 0.12);
    B.slope(KMAT.sheet, 10, 0.05, -6, 4.75, d / 2, 4.35, d / 2 + 3.6); for (const x of [-10.6, -6, -1.4]) { B.cyl(MAT.steel, 0.07, 0.07, 3.3, x, 2.7, d / 2 + 2.9, 10); B.beam(MAT.steel, 0.08, 0.12, [x, 4.68, d / 2], [x, 4.32, d / 2 + 3.5]); }
    for (const [x, z, y] of [[-9.3, 1.0, 0], [-8.6, 1.05, 0], [-9.0, 1.0, 1], [-3.1, 1.0, 0], [-3.1, 1.7, 0], [-2.4, 1.1, 0], [-2.8, 1.2, 1]]) { B.box(KMAT.boards, 0.6, 0.6, 0.6, x, 1.4 + y * 0.6, d / 2 + z, B.roll() * 0.15); for (const e of [-0.28, 0.28]) B.box(MAT.steel, 0.62, 0.03, 0.62, x, 1.4 + y * 0.6 + e, d / 2 + z, 0); }
    // the chimney: brick, banded with iron, a lightning rod
    B.cyl(KMAT.brick, 0.75, 0.98, 22, w / 2 + 2.2, 11, -2, 20); B.cyl(KMAT.brick, 0.92, 0.8, 0.7, w / 2 + 2.2, 21.8, -2, 20); for (let y = 5; y < 21; y += 4) B.cyl(MAT.iron, 0.99 - y * 0.0103, 1.0 - y * 0.0103, 0.1, w / 2 + 2.2, y, -2, 20);
    B.box(KMAT.brick, 2.4, 2.4, 2.4, w / 2 + 2.2, 1.2, -2); B.box(KMAT.concrete, 2.6, 0.14, 2.6, w / 2 + 2.2, 2.45, -2); B.pole(MAT.iron, 0.015, 0.015, [w / 2 + 2.9, 21.5, -2], [w / 2 + 2.9, 24, -2], 4);
    const g = B.build(L);
    sign(g, 'PONMALA TEA FACTORY', 11, 1.1, 4, h - 0.45, d / 2 + 0.2, 0);
    return g;
  },
  // the estate manager's bungalow: white, a steep tiled roof, a chimney, a verandah
  bungalow(B, L) {
    room(B, 11, 8, 3.4, KMAT.wash, { windows: 4, sideWindows: 2, shutter: KMAT.green, glass: MAT.roomLit, base: 0.55 });
    verandah(B, 11, 4, 2.8, 6, KMAT.white, 0.5, 3.15);
    B.on(0, 0, 1.4, 0, () => B.hip(11, 10.8, 3.4, 3.4, { cover: KMAT.tileOld, timber: KMAT.rafters, trim: KMAT.white, over: 0.8 }));
    B.box(KMAT.brick, 0.95, 3.4, 0.95, -3.4, 5.4, -1.6); B.box(KMAT.concrete, 1.15, 0.12, 1.15, -3.4, 7.1, -1.6); for (const x of [-3.6, -3.2]) B.cyl(KMAT.laterite, 0.1, 0.12, 0.35, x, 7.3, -1.6, 10);
    B.on(0, 0, 4, 0, () => { for (const x of [-0.95, 0.95]) B.lantern(x, 2.6); });
    for (const x of [-4.6, -2.4, 2.4, 4.6]) pot(B, x, 0.52, 6.3);
    return B.build(L);
  },
  // a village house, one of four (world/Yards.js houseKind), all on the same ground with their verandah in front
  house(B, L, kind = 'tiled') { return HOUSES[kind](B, L); },
  // the chai stall: a tin-roofed kiosk, its counter open: the boiler, glasses, jars of biscuits, snacks strung up; a
  // bench and a bunch of bananas hung up
  chaistall(B, L) {
    B.box(KMAT.plinth, 4.0, 0.34, 3.3, 0, -0.1, 0);
    B.box(KMAT.blueWall, 3.6, 2.3, 0.06, 0, 1.2, -1.4); for (const s of [-1, 1]) { B.box(KMAT.blueWall, 0.06, 2.3, 2.8, s * 1.8, 1.2, 0); for (const z of [-1.4, 1.4]) B.box(KMAT.wood, 0.1, 2.5, 0.1, s * 1.77, 1.3, z); }
    B.box(KMAT.blueWall, 3.6, 0.92, 0.05, 0, 0.5, 1.4); B.box(KMAT.wood, 3.75, 0.06, 0.66, 0, 1.0, 1.24); B.box(KMAT.wood, 3.6, 0.1, 0.08, 0, 2.42, 1.4);
    // (its flap propped up over the counter, the sheet roof on its poles)
    B.slope(KMAT.sheetBlue, 3.5, 0.03, 0, 2.36, 1.45, 2.12, 2.5); for (const x of [-1.65, 1.65]) B.pole(KMAT.wood, 0.018, 0.018, [x, 1.05, 1.5], [x, 2.14, 2.4], 5);
    B.slope(KMAT.rust, 4.6, 0.04, 0, 2.78, -1.95, 2.55, 2.0); for (const x of [-1.6, 0, 1.6]) B.beam(KMAT.wood, 0.06, 0.08, [x, 2.7, -1.9], [x, 2.48, 1.95]);
    // the boiler on its burner, the milk pan, glasses upside down on a tray, the jars
    B.cyl(MAT.brass, 0.17, 0.17, 0.42, -1.15, 1.32, 1.12, 18); B.cyl(MAT.brass, 0.05, 0.17, 0.12, -1.15, 1.59, 1.12, 18); B.cyl(MAT.brass, 0.03, 0.03, 0.08, -1.15, 1.68, 1.12, 8); B.pole(MAT.brass, 0.012, 0.012, [-1.15, 1.18, 1.28], [-1.15, 1.16, 1.4], 6); B.cyl(MAT.iron, 0.2, 0.22, 0.09, -1.15, 1.08, 1.12, 14);
    B.cyl(MAT.steel, 0.15, 0.12, 0.13, -0.68, 1.11, 1.15, 16); B.box(MAT.steel, 0.44, 0.012, 0.3, -0.2, 1.04, 1.28); for (let i = 0; i < 8; i++) B.cyl(KMAT.glassy, 0.026, 0.034, 0.085, -0.35 + (i % 4) * 0.095, 1.09, 1.22 + Math.floor(i / 4) * 0.12, 8);
    for (let i = 0; i < 5; i++) { const x = 0.35 + i * 0.24; B.cyl(KMAT.glassy, 0.085, 0.085, 0.24, x, 1.15, 1.3, 14); B.cyl([KMAT.red, KMAT.yellow, KMAT.red, KMAT.leaf, KMAT.yellow][i], 0.088, 0.088, 0.04, x, 1.29, 1.3, 14); B.cyl([KMAT.cloth, KMAT.banana, KMAT.wood, KMAT.cloth, KMAT.red][i], 0.076, 0.076, 0.15, x, 1.11, 1.3, 10); }
    // shelves behind: packets and bottles; snacks in strips from the beam; the bananas
    for (const y of [1.25, 1.65, 2.05]) { B.box(KMAT.wood, 3.4, 0.03, 0.26, 0, y, -1.24); for (let i = 0; i < 15; i++) { const r = B.roll(i + y * 7), h = 0.13 + 0.12 * Math.abs(B.roll(i + 1)); if (r > 0.75) continue; const m = [KMAT.red, KMAT.yellow, KMAT.leaf, KMAT.white, MAT.brass, KMAT.sheetBlue][Math.floor(Math.abs(r) * 5.99)]; B.box(m, 0.13 + 0.05 * r, h, 0.09, -1.58 + i * 0.225, y + 0.015 + h / 2, -1.2, r * 0.2); } }
    for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) B.box([KMAT.red, KMAT.yellow, KMAT.leaf][(i + (k > 6 ? 1 : 0)) % 3], 0.075, 0.085, 0.012, 0.55 + i * 0.1, 2.32 - k * 0.09, 1.42, B.roll() * 0.4, 0, B.roll() * 0.08);
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.07 + 0.05 * Math.sin(i * 0.4), y = 2.22 - i * 0.019; const g = new THREE.TorusGeometry(0.085, 0.019, 5, 6, 1.5); B.put(KMAT.banana, g, -1.5 + Math.cos(a) * r, y - 0.06, 1.62 + Math.sin(a) * r, a, 0.3, 0.6); } B.pole(KMAT.leaf, 0.014, 0.02, [-1.5, 2.42, 1.6], [-1.5, 1.7, 1.62], 6);
    // the bench out in front, a bulb over the counter
    B.box(KMAT.wood, 2.4, 0.06, 0.42, 0, 0.46, 3.0); for (const x of [-1, 1]) { for (const z of [2.86, 3.14]) B.box(KMAT.wood, 0.07, 0.45, 0.07, x, 0.22, z); B.box(KMAT.wood, 0.05, 0.05, 0.3, x, 0.15, 3.0); }
    B.pole(MAT.iron, 0.004, 0.004, [0, 2.6, 1.1], [0, 2.2, 1.1], 4); B.put(MAT.lamp, new THREE.SphereGeometry(0.05, 10, 8), 0, 2.16, 1.1); B.glow('bulb', 0, 2.0, 1.75); B.cyl(MAT.iron, 0.02, 0.02, 0.05, 0, 2.22, 1.1, 6);
    const g = B.build(L);
    sign(g, 'CHAI · KAAPI', 2.6, 0.42, 0, 2.66, 2.06, 0, '#c8321e', '#f9e9c0');
    return g;
  },
  // the bus shelter: a slab roof on four posts over a bench, painted, its route board
  busstop(B, L) {
    B.box(KMAT.plinth, 4.6, 0.3, 2.4, 0, -0.06, 0);
    for (const [x, z] of [[-1.8, -0.8], [1.8, -0.8], [-1.8, 0.8], [1.8, 0.8]]) { B.box(KMAT.lemon, 0.2, 2.5, 0.2, x, 1.25, z); B.box(KMAT.floor, 0.21, 0.6, 0.21, x, 0.38, z); }
    B.box(KMAT.concrete, 4.6, 0.14, 2.4, 0, 2.55, 0, 0, -0.06); B.box(KMAT.floor, 3.6, 0.09, 0.5, 0, 0.47, -0.5); for (const x of [-1.5, 0, 1.5]) B.box(KMAT.concrete, 0.14, 0.4, 0.4, x, 0.24, -0.5);
    B.box(KMAT.lemon, 3.6, 1.3, 0.12, 0, 0.72, -0.85); B.box(KMAT.concrete, 3.7, 0.07, 0.2, 0, 1.4, -0.85);
    const g = B.build(L); sign(g, 'BUS STOP', 1.6, 0.26, 0, 2.36, 0.93, 0, '#1d4f86'); return g;
  },
  // laterite blocks cut from the quarry, stacked to dry
  laterite(B, L) {
    for (let y = 0; y < 5; y++) for (let i = 0; i < 6 - (y >> 1); i++) for (let j = 0; j < 3; j++) {
      B.box(KMAT.laterite, 0.4, 0.2, 0.25, (i - 2.5) * 0.43 + (y % 2) * 0.1 + B.roll(i) * 0.02, 0.1 + y * 0.21, (j - 1) * 0.28 + B.roll(j) * 0.015, B.roll() * 0.06, 0, 0, B.roll(4) * 0.2);
    }
    return B.build(L);
  },
  // the viewpoint: a pavilion of four pillars under a tiled pyramid, a parapet round its platform
  lookout(B, L) {
    B.box(KMAT.plinth, 6.1, 0.7, 6.1, 0, 0.12, 0); B.box(KMAT.floor, 6.14, 0.05, 6.14, 0, 0.48, 0);
    for (const [x, z] of [[-2.4, -2.4], [2.4, -2.4], [2.4, 2.4], [-2.4, 2.4]]) { B.box(KMAT.wash, 0.44, 0.5, 0.44, x, 0.72, z); B.cyl(KMAT.wash, 0.14, 0.17, 2.0, x, 1.95, z, 14); B.box(KMAT.wash, 0.4, 0.16, 0.4, x, 2.98, z); }
    for (const s of [-1, 1]) { B.box(KMAT.wood, 5.3, 0.16, 0.16, 0, 3.08, s * 2.4); B.box(KMAT.wood, 0.16, 0.16, 5.3, s * 2.4, 3.08, 0); }
    B.hip(5.2, 5.2, 3.2, 1.8, { cover: KMAT.tile, timber: KMAT.rafters, trim: KMAT.wood, over: 0.55 });
    for (const s of [-1, 1]) { B.box(KMAT.wash, 6, 0.75, 0.18, 0, 0.88, s * 2.9); B.box(KMAT.concrete, 6.1, 0.07, 0.28, 0, 1.28, s * 2.9); B.box(KMAT.wash, 0.18, 0.75, 6, s * 2.9, 0.88, 0); B.box(KMAT.concrete, 0.28, 0.07, 6.1, s * 2.9, 1.28, 0); }
    B.box(KMAT.wood, 2.2, 0.06, 0.42, 0, 0.95, -1.9); for (const x of [-0.9, 0.9]) B.box(KMAT.concrete, 0.2, 0.44, 0.38, x, 0.72, -1.9);
    return B.build(L);
  },
};
KMAT.dish = std(0xc9ccca, 0.5, 0.2, { side: THREE.DoubleSide });

/** A clay pot with a plant in it. */
function pot(B, x, y, z) {
  B.cyl(KMAT.laterite, 0.17, 0.11, 0.26, x, y + 0.13, z, 12); B.cyl(KMAT.laterite, 0.185, 0.185, 0.04, x, y + 0.26, z, 12);
  for (let i = 0; i < 9; i++) { const g = new THREE.PlaneGeometry(0.09, 0.42, 1, 3), P = g.attributes.position; for (let k = 0; k < P.count; k++) { const v = P.getY(k) / 0.42 + 0.5; P.setX(k, P.getX(k) * (1.1 - v)); P.setZ(k, v * v * 0.24); P.setY(k, v * 0.42); } g.computeVertexNormals(); B.put(KMAT.leafy, g, x, y + 0.24, z, i * 2.4 + B.roll() * 0.3, B.roll(1) * 0.2); }
}
KMAT.leafy = std(0x3c6a26, 0.75, 0, { side: THREE.DoubleSide });
