// The shops along a town's streets: every one has a name of its own and sells what its board says. 192 painted boards
// (128 a shopfront wide, 64 twice that), handed out in turn along a tile, so the same one isn't met again for a good
// hundred shops, and 24 painted fronts (what's on the shelves by trade, or its shutter down). All on one picture. They
// stand in front of the facades' own painted ground floor (two sorts of it for every town), near the camera.
import * as THREE from 'three';
import { rng } from '../core/util.js';

const NAMES = ['Malabar', 'Sree Krishna', 'Al Ameen', 'New Kerala', 'Royal', 'City', 'Star', 'Famous', 'Ayyappa', 'St. Mary\'s', 'Bismillah', 'Lakshmi', 'Ganesh', 'Durga', 'Noor', 'Hilal', 'Central', 'Modern',
  'Ocean', 'Beach', 'Green Leaf', 'Golden', 'Silver', 'Pearl', 'Lucky', 'Friends', 'Brothers', 'Family', 'Metro', 'Classic', 'Sangam', 'Udaya', 'Swathi', 'Nila', 'Arakkal', 'Kolathiri', 'Thejas', 'Prabha',
  'Vijaya', 'Saraswathi', 'Amrutha', 'Sagar', 'Anand', 'Jyothi', 'Deepam', 'Chithra', 'Haritha', 'Grand', 'Palm', 'Monsoon', 'Ponnu', 'Sree Rama', 'Holy Cross', 'Madeena', 'Crescent', 'Little Flower', 'Lotus', 'Everest',
  'Paradise', 'Safa', 'Marhaba', 'Highway', 'Riverside', 'Junction', 'Old Town', 'Hill View', 'Kairali', 'Navarang', 'Rainbow', 'Moonlight', 'Sunrise', 'Vismaya'];
// what they sell: English, Malayalam, a line under it, the boards' usual colours (background, writing)
const R0 = ['#c8202a', '#fff'], B0 = ['#1d4e9e', '#fff'], Y0 = ['#f2c12e', '#a01414'], G0 = ['#1f7a42', '#fff'], W0 = ['#f2f2ee', '#b01818'], P0 = ['#7a1f6a', '#ffe9a8'], O0 = ['#e06a1a', '#fff'], K0 = ['#1c1c1e', '#f0c040'], T0 = ['#0f6f78', '#fff'], M0 = ['#7a1420', '#f4d890'], S0 = ['#dfe9f2', '#1d3a7a'], C0 = ['#f6e7c8', '#5a2a12'];
const TYPES = [
  ['Stores', 'സ്റ്റോഴ്സ്', 'Provisions & Grocery', [R0, G0, Y0]], ['Bakery', 'ബേക്കറി', 'Cakes · Snacks · Cool Bar', [O0, R0, C0]], ['Medicals', 'മെഡിക്കൽസ്', 'Chemists & Druggists', [G0, W0, S0]], ['Textiles', 'ടെക്സ്റ്റൈൽസ്', 'Sarees · Suitings · Readymades', [P0, M0, B0]],
  ['Hotel', 'ഹോട്ടൽ', 'Meals Ready · Biriyani', [R0, Y0, O0]], ['Jewellery', 'ജ്വല്ലറി', '916 Gold & Silver', [M0, K0, P0]], ['Mobiles', 'മൊബൈൽസ്', 'Sales · Service · Recharge', [B0, K0, T0]], ['Hardwares', 'ഹാർഡ്‌വെയർ', 'Paints · Pipes · Fittings', [Y0, B0, S0]],
  ['Tea Stall', 'ചായക്കട', 'Tea · Coffee · Snacks', [G0, C0, W0]], ['Agencies', '', 'Wholesale Dealers', [B0, S0, W0]], ['Fancy', 'ഫാൻസി', 'Gifts · Toys · Bangles', [P0, O0, T0]], ['Traders', '', 'Rice & Spices', [G0, C0, R0]],
  ['Vegetables', 'പച്ചക്കറി', 'Fresh Every Morning', [G0, Y0]], ['Tailors', 'ടെയ്‌ലേഴ്സ്', 'Ladies & Gents', [S0, K0, M0]], ['Studio', 'സ്റ്റുഡിയോ', 'Photos · Video · Albums', [K0, T0, B0]], ['Electricals', '', 'Wiring · Fans · Lights', [Y0, B0, R0]],
  ['Footwear', '', 'Chappals & Shoes', [O0, B0, K0]], ['Cool Bar', '', 'Juice · Sharbat · Shakes', [T0, O0, G0]], ['Book Stall', '', 'School Books & Stationery', [B0, W0, S0]], ['Furniture', '', 'Teak & Rosewood', [M0, C0, K0]],
  ['Opticals', '', 'Eye Testing Free', [S0, T0, W0]], ['Tyres', '', 'Puncture · Alignment', [K0, Y0, R0]], ['Auto Spares', '', 'All Makes', [B0, Y0, K0]], ['Travels', '', 'Tickets · Visa · Tours', [T0, B0, W0]],
  ['Chips', 'ചിപ്സ്', 'Banana Chips · Halwa', [Y0, C0, O0]], ['Restaurant', 'റെസ്റ്റോറന്റ്', 'Family Room Upstairs', [M0, R0, G0]], ['Saloon', '', 'A/C · Gents Only', [B0, R0, W0]], ['Umbrella Mart', 'കുട', 'Repairs While You Wait', [K0, S0, B0]],
  ['Fish Stall', 'മീൻ', 'Today\'s Catch', [T0, B0, S0]], ['Printers', '', 'Wedding Cards · Notices', [P0, S0, W0]], ['Computers', '', 'Repairs · Printouts', [S0, K0, B0]], ['Handlooms', 'കൈത്തറി', 'Kannur Bedsheets', [M0, C0, P0]],
];
// the front each of them has (FRONTS), in the same order
const FRONT_OF = ['stores', 'bakery', 'medical', 'cloth', 'hotel', 'gold', 'mobile', 'hardware', 'tea', 'office', 'fancy', 'sacks', 'veg', 'tailor', 'studio', 'electric', 'shoes', 'bakery', 'books', 'wood', 'studio', 'tyres', 'hardware', 'office', 'tea', 'hotel', 'saloon', 'fancy', 'fish', 'office', 'mobile', 'cloth'];
const ONE = 128, TWO = 64, PX = 64, W = 2048, H = 4096;   // (boards: 16 rows of 8, then 16 rows of 4 twice as wide; below them the fronts, 4 a row)
const FW = 512, FH = 336, tradeOf = (i) => (i * 13 + Math.floor(i / 32)) % TYPES.length;
export const FRONTS = ['stores', 'bakery', 'medical', 'cloth', 'hotel', 'gold', 'mobile', 'hardware', 'tea', 'office', 'fancy', 'sacks', 'veg', 'tailor', 'studio', 'electric', 'shoes', 'books', 'wood', 'tyres', 'saloon', 'fish', 'shut0', 'shut1'];
const SWATCH = ['#d9d2c2', '#c9c4b8', '#e6dcc4', '#b9c8cc', '#cfd8c0', '#d8bfae', '#c4b6cc', '#a8b4a8', '#8f8a80', '#7d786f', '#a59c8c', '#b5533c'];   // (pillars and steps: paint, then concrete and red oxide)
const uvBox = (x, y, w, h) => [(x + 1.5) / W, 1 - (y + h - 1.5) / H, (x + w - 1.5) / W, 1 - (y + 1.5) / H];
// where board k is on the picture, and front f: [u0, v0, u1, v1]
const boardUV = (k, two) => uvBox((k % (two ? 4 : 8)) * (two ? 512 : 256), ((two ? 16 : 0) + Math.floor(k / (two ? 4 : 8))) * PX, two ? 512 : 256, PX);
const frontUV = (f) => uvBox((f % 4) * FW, 2048 + Math.floor(f / 4) * FH, FW, FH);
const swatchUV = (i) => { const b = uvBox(i * 64 + 16, 2048 + 6 * FH + 6, 32, 20); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };

// ---------------------------------------------------------------------------------------------------- painting
// a shop front, 512 x 336 for 3.2 x 2.35 m: what one sees standing in the street
function paintFront(c, kind, x, y, R) {
  const w = FW, h = FH, pick = (L) => L[Math.floor(R() * L.length)], box = (X, Y, a, b, f) => { c.fillStyle = f; c.fillRect(x + X, y + Y, a, b); };
  const GOODS = ['#c8322a', '#2a62b0', '#e2b02a', '#2f8a4a', '#e8e4d8', '#8a4a22', '#d86a24', '#6a2f7a', '#1f8a90', '#f0d8a0', '#b01850', '#f4f4f0'];
  if (kind.startsWith('shut')) {
    // the shutter down: ribs, a painted number, rust along the bottom, its two locks
    const f = kind === 'shut0' ? [126, 134, 140] : [74, 104, 128];
    for (let k = 0; k < h; k += 8) { const g = c.createLinearGradient(0, y + k, 0, y + k + 8); g.addColorStop(0, `rgb(${f.map((q) => q + 26)})`); g.addColorStop(0.55, `rgb(${f})`); g.addColorStop(1, `rgb(${f.map((q) => q - 42)})`); c.fillStyle = g; c.fillRect(x, y + k, w, 8); }
    for (let k = 0; k < 60; k++) box(R() * w, R() * h, 1 + R() * 3, 10 + R() * 60, `rgba(60,40,25,${R() * 0.12})`);
    c.fillStyle = 'rgba(245,240,225,0.75)'; c.font = 'bold 34px Arial'; c.textAlign = 'center'; c.fillText(kind === 'shut0' ? 'NO PARKING' : 'TO-LET', x + w / 2, y + h * 0.52);
    const g = c.createLinearGradient(0, y + h - 50, 0, y + h); g.addColorStop(0, 'rgba(110,60,30,0)'); g.addColorStop(1, 'rgba(90,50,28,0.55)'); c.fillStyle = g; c.fillRect(x, y + h - 50, w, 50);
    for (const q of [0.12, 0.84]) { box(w * q, h - 26, 20, 12, '#2a2a2a'); box(w * q + 5, h - 34, 10, 9, '#8a8a80'); }
    box(0, 0, w, 14, 'rgba(0,0,0,0.45)'); return;
  }
  // the room: back wall lit by a tube light, side walls, floor
  const wall = { gold: '#7a1420', medical: '#e8f0ee', studio: '#dfe3ea', wood: '#c8a878', saloon: '#cfe0ea', hotel: '#e8dcb8', tea: '#6f9a86', tyres: '#8a8578', fish: '#a8c8d0', office: '#e4e4dc' }[kind] || pick(['#d8d2bc', '#c8d6c8', '#d8c8b0', '#c4d0dc']);
  box(0, 0, w, h, wall);
  let g = c.createRadialGradient(x + w / 2, y + 60, 30, x + w / 2, y + 130, 330); g.addColorStop(0, 'rgba(255,255,235,0.28)'); g.addColorStop(0.5, 'rgba(0,0,0,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0.62)'); c.fillStyle = g; c.fillRect(x, y, w, h);
  for (const s of [0, 1]) { c.fillStyle = 'rgba(0,0,0,0.34)'; c.beginPath(); c.moveTo(x + s * w, y); c.lineTo(x + (s ? w - 46 : 46), y + 26); c.lineTo(x + (s ? w - 46 : 46), y + h - 56); c.lineTo(x + s * w, y + h); c.fill(); }
  c.fillStyle = '#6e6658'; c.beginPath(); c.moveTo(x, y + h); c.lineTo(x + 46, y + h - 56); c.lineTo(x + w - 46, y + h - 56); c.lineTo(x + w, y + h); c.fill();
  box(w / 2 - 80, 22, 160, 5, '#fffff0'); box(w / 2 - 88, 19, 176, 3, '#9a9a90');
  const shade = (X, Y, a, b) => { const q = c.createLinearGradient(x + X, 0, x + X + a, 0); q.addColorStop(0, 'rgba(255,255,255,0.22)'); q.addColorStop(0.4, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,0.38)'); c.fillStyle = q; c.fillRect(x + X, y + Y, a, b); };
  // shelves from X to X + a, one every `st` down from Y, each filled by item(X, bottom, room) -> how wide it was
  const shelves = (X, Y, a, n, st, item, plank = '#7a5a38') => { for (let k = 0; k < n; k++) { const b = Y + (k + 1) * st; box(X, b - st + 4, a, st - 4, 'rgba(20,14,8,0.42)'); for (let q = X + 3; q < X + a - 8;) q += item(q, b, st - 8, X + a - 4 - q); box(X, b, a, 5, plank); box(X, b + 5, a, 4, 'rgba(0,0,0,0.35)'); } };
  const pack = (X, b, r) => { const a = 12 + R() * 16, t = r * (0.6 + R() * 0.36), f = pick(GOODS); box(X, b - t, a, t, f); box(X + 2, b - t * 0.7, a - 4, t * 0.26, pick(['#fff', '#f2d23a', '#222'])); shade(X, b - t, a, t); return a + 1 + (R() < 0.12 ? 9 : 0); };
  const jar = (X, b, r) => { const a = 20 + R() * 5, t = r * 0.86, f = pick(['#d89a3a', '#c8622a', '#e8d8a8', '#a83a2a', '#6a8a3a', '#f0b8c0']); box(X, b - t, a, t, 'rgba(230,240,240,0.55)'); box(X + 2, b - t * 0.76, a - 4, t * 0.74, f); for (let q = 0; q < 14; q++) box(X + 3 + R() * (a - 8), b - t * 0.74 + R() * t * 0.66, 3, 3, `rgba(${R() < 0.5 ? '255,255,255' : '60,20,0'},0.25)`); box(X + 1, b - t - 3, a - 2, 6, pick(['#c82a2a', '#2a62b0', '#e2b02a'])); shade(X, b - t, a, t); return a + 4; };
  const bottle = (X, b, r) => { const a = 10 + R() * 3, t = r * 0.92, f = pick(['#d8641a', '#3a1a10', '#2f8a4a', '#e8e8f0', '#c81e2a', '#e8c020']); box(X, b - t * 0.7, a, t * 0.7, f); box(X + a * 0.3, b - t, a * 0.4, t * 0.32, f); box(X, b - t * 0.5, a, t * 0.22, '#f4f4f0'); shade(X, b - t * 0.7, a, t * 0.7); return a + 3; };
  const fold = (X, b, r) => { const a = 34 + R() * 8; let t = 0; while (t < r * 0.86) { const q = 6 + R() * 4, f = pick(GOODS); box(X, b - t - q, a, q, f); box(X, b - t - q, a, 1.5, 'rgba(255,255,255,0.35)'); box(X, b - t - 1.5, a, 1.5, 'rgba(0,0,0,0.4)'); t += q; } shade(X, b - t, a, t); return a + 4; };
  const book = (X, b, r) => { const a = 5 + R() * 9, t = r * (0.7 + R() * 0.28); box(X, b - t, a, t, pick(GOODS)); box(X + 1, b - t * 0.8, a - 2, 3, 'rgba(255,240,200,0.7)'); shade(X, b - t, a, t); return a + 0.5; };
  const carton = (X, b, r) => { const a = 34 + R() * 26, t = r * (0.8 + R() * 0.16); box(X, b - t, a, t, pick(['#b88a52', '#a87a44', '#c89a62', '#e8e4d8'])); box(X + a * 0.45, b - t, 5, t, 'rgba(230,210,160,0.8)'); box(X + 6, b - t * 0.6, a * 0.3, t * 0.25, pick(GOODS)); shade(X, b - t, a, t); return a + 2; };
  const shoe = (X, b) => { const f = pick(['#1c1a18', '#5a3420', '#c8a070', '#8a1c2a', '#e8e4dc', '#2a3a6a']); c.fillStyle = f; c.beginPath(); c.ellipse(x + X + 16, y + b - 7, 16, 7, 0, 0, 7); c.fill(); box(X + 1, b - 17, 13, 12, f); box(X, b - 3, 32, 3, '#e8e0d0'); return 40; };
  // a counter across the front: glass with goods in it, or wood
  const counter = (X, a, t, glass, item) => { const Y = h - t; box(X, Y, a, t, glass ? 'rgba(24,28,30,0.72)' : pick(['#7a4a26', '#8a6238', '#5a6a72'])); if (glass) { for (let k = 0; k < 2; k++) { const b = Y + 10 + (k + 1) * (t * 0.32); for (let q = X + 8; q < X + a - 24;) q += item(q, b, t * 0.27, X + a - 10 - q); box(X, b, a, 2, 'rgba(210,230,235,0.7)'); } const q = c.createLinearGradient(x + X, y + Y, x + X + a * 0.6, y + Y + t); q.addColorStop(0, 'rgba(255,255,255,0.32)'); q.addColorStop(0.35, 'rgba(255,255,255,0.05)'); q.addColorStop(0.5, 'rgba(255,255,255,0.18)'); q.addColorStop(0.6, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(x + X, y + Y, a, t * 0.72); box(X, Y + t * 0.74, a, t * 0.26, '#6a4a30'); } else for (let k = 0; k < 6; k++) box(X + (k + 0.5) * a / 6, Y + 8, 2, t - 8, 'rgba(0,0,0,0.3)'); box(X - 4, Y - 6, a + 8, 8, glass ? '#c8ccd0' : '#c09a68'); box(X, Y + 2, a, 5, 'rgba(0,0,0,0.4)'); };
  const hang = (X, Y, n, f) => { for (let k = 0; k < n; k++) f(X + k * (w - 2 * X) / Math.max(1, n - 1), Y + R() * 6); };
  const strip = (X, Y) => { for (let k = 0; k < 6; k++) { box(X - 9, Y + k * 15, 18, 14, pick(GOODS)); box(X - 6, Y + k * 15 + 4, 12, 4, 'rgba(255,255,255,0.7)'); shade(X - 9, Y + k * 15, 18, 14); } };
  const garment = (X, Y, a, t) => { const f = pick(GOODS); c.fillStyle = f; c.beginPath(); c.moveTo(x + X - a * 0.28, y + Y); c.lineTo(x + X + a * 0.28, y + Y); c.lineTo(x + X + a * 0.5, y + Y + t * 0.25); c.lineTo(x + X + a * 0.36, y + Y + t * 0.32); c.lineTo(x + X + a * 0.36, y + Y + t); c.lineTo(x + X - a * 0.36, y + Y + t); c.lineTo(x + X - a * 0.36, y + Y + t * 0.32); c.lineTo(x + X - a * 0.5, y + Y + t * 0.25); c.fill(); shade(X - a * 0.36, Y, a * 0.72, t); };
  const saree = (X, Y, a, t) => { const f = pick(GOODS), b = pick(['#d8b040', '#e8d8a0', '#b01850']); box(X, Y, a, t, f); box(X, Y + t - 16, a, 16, b); for (let k = 0; k < a; k += 7) box(X + k, Y, 2.5, t, 'rgba(0,0,0,0.18)'); shade(X, Y, a, t); };
  const heap = (X, Y, a, t, cols, r) => { box(X, Y + 6, a, t - 6, '#6f5236'); for (let k = 0; k < a * 1.1; k++) { const px = X + 5 + R() * (a - 10), py = Y - 8 + R() * (t * 0.7) + Math.abs(px - X - a / 2) * 0.08; c.fillStyle = pick(cols); c.beginPath(); c.arc(x + px, y + py, r * (0.8 + R() * 0.4), 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,0.28)'; c.beginPath(); c.arc(x + px - r * 0.3, y + py - r * 0.3, r * 0.3, 0, 7); c.fill(); } box(X, Y + t * 0.72, a, t * 0.28, '#8a6a48'); box(X, Y + t * 0.72, a, 2, 'rgba(255,255,255,0.3)'); };
  const sack = (X, Y, a, t, f) => { c.fillStyle = '#c8b288'; c.beginPath(); c.moveTo(x + X + 4, y + Y); c.lineTo(x + X + a - 4, y + Y); c.quadraticCurveTo(x + X + a + 8, y + Y + t * 0.6, x + X + a - 2, y + Y + t); c.lineTo(x + X + 2, y + Y + t); c.quadraticCurveTo(x + X - 8, y + Y + t * 0.6, x + X + 4, y + Y); c.fill(); shade(X - 4, Y, a + 8, t); c.fillStyle = f; c.beginPath(); c.ellipse(x + X + a / 2, y + Y, a / 2 - 2, 9, 0, 0, 7); c.fill(); c.strokeStyle = '#a89468'; c.lineWidth = 4; c.stroke(); };
  const poster = (X, Y, a, t) => { box(X, Y, a, t, pick(GOODS)); box(X + 4, Y + 4, a - 8, t * 0.5, pick(['#cfe4f0', '#f4e0b0', '#e8c8d0'])); for (let k = 0; k < 3; k++) box(X + 6, Y + t * 0.62 + k * t * 0.12, (a - 12) * (0.5 + R() * 0.5), 3, 'rgba(255,255,255,0.85)'); };
  const glassDoor = () => { box(w * 0.36, 40, 8, h - 40, '#b8bcc0'); box(w * 0.66, 40, 8, h - 40, '#b8bcc0'); box(0, 36, w, 7, '#b8bcc0'); box(w * 0.63, h * 0.52, 5, 50, '#e8e8e8'); const q = c.createLinearGradient(x, y, x + w, y + h); q.addColorStop(0, 'rgba(200,225,240,0.36)'); q.addColorStop(0.3, 'rgba(200,225,240,0.06)'); q.addColorStop(0.46, 'rgba(255,255,255,0.22)'); q.addColorStop(0.56, 'rgba(200,225,240,0.04)'); q.addColorStop(1, 'rgba(200,225,240,0.2)'); c.fillStyle = q; c.fillRect(x, y + 40, w, h - 40); };
  const bananas = (X, Y) => { box(X - 1.5, Y - 30, 3, 34, '#4a3a1a'); for (let k = 0; k < 4; k++) for (let q = -3; q <= 3; q++) { c.strokeStyle = pick(['#e8c020', '#d8b018', '#b8c030']); c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.arc(x + X + q * 6, y + Y + k * 17, 12, 0.5 + q * 0.12, 1.9 + q * 0.12); c.stroke(); } };
  switch (kind) {
    case 'stores': shelves(50, 34, w - 100, 4, 50, (X, b, r) => (R() < 0.35 ? jar(X, b, r) : pack(X, b, r))); hang(70, 12, 7, strip); counter(30, w * 0.6, 88, false); for (let k = 0; k < 6; k++) jar(44 + k * 44, h - 94, 42); sack(w - 172, h - 62, 62, 60, '#f0ead8'); sack(w - 98, h - 58, 62, 58, '#c8622a'); break;
    case 'bakery': shelves(50, 34, w - 100, 3, 54, (X, b, r) => (R() < 0.6 ? jar(X, b, r) : pack(X, b, r)), '#c8a878'); counter(20, w - 150, 124, true, (X, b, r) => { const f = pick(['#f4e8d8', '#8a4a22', '#e8b0b8', '#d89a3a', '#f0d060']); box(X, b - r * 0.7, 30, r * 0.7, f); box(X, b - r * 0.7, 30, 4, '#fff'); box(X + 12, b - r * 0.7 - 5, 6, 6, '#c81e2a'); return 38; }); box(w - 116, h - 190, 92, 188, '#d02028'); box(w - 108, h - 150, 76, 140, '#20282c'); for (let k = 0; k < 4; k++) for (let q = w - 104; q < w - 42;) q += bottle(q, h - 118 + k * 34, 30); break;
    case 'medical': shelves(48, 34, w - 96, 6, 33, (X, b, r) => { const a = 8 + R() * 12, t = r * 0.86; box(X, b - t, a, t, pick(['#fff', '#e8f0f8', '#f0e8d8', '#cfe4f0', '#f4d8d8'])); box(X, b - t * 0.6, a, 4, pick(['#c8322a', '#2a62b0', '#2f8a4a', '#e06a1a'])); return a + 1; }, '#dfe4e4'); counter(20, w - 40, 104, true, pack); box(w / 2 - 9, 52, 18, 54, '#1f9a50'); box(w / 2 - 27, 70, 54, 18, '#1f9a50'); break;
    case 'cloth': shelves(48, 34, w - 96, 4, 46, fold, '#a87a4a'); for (const X of [6, 58, w - 112, w - 60]) saree(X, 14, 50, 226 + R() * 30); counter(130, w - 260, 74, false); for (let k = 0; k < 4; k++) fold(150 + k * 54, h - 80, 30); break;
    case 'hotel': box(0, h * 0.44, w, h * 0.4, 'rgba(120,60,30,0.28)'); poster(70, 48, 70, 84); poster(w - 150, 50, 84, 60); for (let k = 0; k < 3; k++) { const X = 54 + k * 142; box(X, h - 92, 118, 9, '#c8b48a'); box(X + 8, h - 83, 7, 74, '#3a3632'); box(X + 102, h - 83, 7, 74, '#3a3632'); for (const q of [-4, 96]) { box(X + q, h - 118, 25, 50, pick(['#a82a24', '#2a5a9a', '#8a5a30'])); box(X + q + 2, h - 66, 5, 58, '#444'); box(X + q + 18, h - 66, 5, 58, '#444'); } for (let q = 0; q < 3; q++) { box(X + 24 + q * 24, h - 106, 9, 14, 'rgba(230,240,245,0.8)'); } } break;
    case 'gold': for (let k = 0; k < 5; k++) { const X = 74 + k * 90; c.fillStyle = '#2a0810'; c.beginPath(); c.moveTo(x + X - 26, y + 190); c.quadraticCurveTo(x + X - 24, y + 100, x + X, y + 82); c.quadraticCurveTo(x + X + 24, y + 100, x + X + 26, y + 190); c.fill(); c.strokeStyle = '#f0c850'; for (let q = 0; q < 4; q++) { c.lineWidth = 3.5 - q * 0.4; c.beginPath(); c.arc(x + X, y + 96 + q * 5, 13 + q * 5, 0.25, 2.9); c.stroke(); } } counter(20, w - 40, 112, true, (X, b, r) => { box(X, b - r * 0.5, 34, r * 0.5, '#8a1424'); for (let q = 0; q < 5; q++) box(X + 4 + q * 6, b - r * 0.4, 3, 5, '#f8d870'); return 42; }); glassDoor(); break;
    case 'mobile': for (let k = 0; k < 7; k++) poster(52 + k * 60, 40, 52, 78); shelves(48, 122, w - 96, 2, 44, (X, b, r) => { box(X, b - r * 0.9, 19, r * 0.9, '#16181c'); box(X + 2, b - r * 0.84, 15, r * 0.76, pick(['#3a7ac8', '#8a4ac8', '#e0a040', '#40b0a0'])); return 26; }, '#e0e4e8'); counter(20, w - 40, 104, true, (X, b, r) => { box(X, b - r * 0.8, 15, r * 0.8, '#101216'); box(X + 1.5, b - r * 0.74, 12, r * 0.64, '#6a90b8'); return 22; }); break;
    case 'hardware': shelves(48, 34, w - 96, 3, 50, (X, b, r) => { const a = 26 + R() * 6, t = r * 0.86; box(X, b - t, a, t, '#d8d8d8'); box(X, b - t * 0.8, a, t * 0.55, pick(GOODS)); shade(X, b - t, a, t); return a + 3; }); for (let k = 0; k < 9; k++) { box(w - 74 + k * 6, 60 + R() * 20, 4.5, h, pick(['#c8ccd0', '#8a8e92', '#d8d0c0'])); } hang(80, 10, 5, (X, Y) => { box(X - 2, Y, 4, 30, '#7a4a26'); box(X - 11, Y + 28, 22, 26, '#4a4e52'); }); counter(30, w * 0.5, 84, false); for (let k = 0; k < 6; k++) for (let q = 0; q < 3 - Math.floor(k / 2); q++) { const X = w * 0.56 + k * 22; if (X < w - 100) { box(X, h - 34 - q * 31, 25, 30, '#e8e8e4'); box(X, h - 28 - q * 31, 25, 17, pick(GOODS)); shade(X, h - 34 - q * 31, 25, 30); } } break;
    case 'tea': shelves(48, 34, w - 96, 2, 50, jar); bananas(76, 60); bananas(w - 82, 58); counter(24, w - 48, 104, false); box(w * 0.4, h - 186, 54, 82, '#c8a048'); shade(w * 0.4, h - 186, 54, 82); box(w * 0.4 + 14, h - 204, 26, 20, '#a88030'); box(w * 0.4 + 50, h - 134, 14, 6, '#8a6a28'); for (let k = 0; k < 7; k++) { box(60 + k * 17, h - 128, 11, 18, 'rgba(220,235,235,0.75)'); box(61 + k * 17, h - 122, 9, 12, '#9a5f34'); } for (let k = 0; k < 4; k++) jar(w * 0.58 + k * 42, h - 110, 50); break;
    case 'office': for (let k = 0; k < 4; k++) poster(60 + k * 104, 48, 82, 104); box(80, h - 92, w - 160, 14, '#8a6238'); box(90, h - 78, w - 180, 74, '#6a4a2a'); box(w * 0.44, h - 138, 62, 44, '#1a1c20'); box(w * 0.44 + 4, h - 134, 54, 36, '#4a7ab0'); glassDoor(); break;
    case 'fancy': shelves(48, 34, w - 96, 4, 48, (X, b, r) => { if (R() < 0.4) { c.strokeStyle = pick(GOODS); for (let q = 0; q < 5; q++) { c.lineWidth = 2.5; c.beginPath(); c.arc(x + X + 13, y + b - r * 0.45, r * 0.42 - q * 1.2, 0, 7); c.stroke(); c.strokeStyle = pick(GOODS); } return 30; } return pack(X, b, r); }, '#d8a0b0'); hang(60, 8, 9, (X, Y) => { c.fillStyle = pick(GOODS); c.beginPath(); c.arc(x + X, y + Y + 26, 14, 0, 7); c.fill(); shade(X - 14, Y + 12, 28, 28); box(X - 1, Y, 2, 14, '#ddd'); }); counter(20, w - 40, 88, true, pack); break;
    case 'sacks': shelves(48, 34, w - 96, 2, 54, carton); for (let k = 0; k < 6; k++) sack(24 + k * 80, h - 150, 64, 70, pick(['#f0ead8', '#d8a048', '#a83a1a', '#6a4a2a', '#e8d090'])); for (let k = 0; k < 6; k++) sack(18 + k * 82, h - 78, 68, 76, pick(['#f0ead8', '#d8a048', '#a83a1a', '#3a2a1a', '#e8d090', '#8a9a4a'])); break;
    case 'veg': bananas(70, 48); bananas(140, 44); bananas(w - 80, 50); shelves(170, 34, w - 330, 2, 46, carton); { const V = [[['#c8281e', '#d8402a'], 7], [['#3f8a34', '#5aa040'], 6], [['#e8801a', '#d8701a'], 6], [['#7a3a8a', '#5a2a6a'], 8], [['#c8b070', '#b89a58'], 7], [['#a8303a', '#8a2430'], 6], [['#d8d060', '#a8c040'], 7], [['#2f6a2a', '#4a8a3a'], 5]]; for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) heap(14 + k * 122, h - 158 + r * 78, 118, 78, ...V[r * 4 + k]); } break;
    case 'tailor': for (let k = 0; k < 7; k++) garment(74 + k * 61, 36, 64, 104); box(60, 32, w - 120, 4, '#9a9a90'); shelves(50, 150, 150, 1, 44, fold); box(210, h - 96, 170, 10, '#8a6238'); box(222, h - 86, 6, 80, '#2a2a2a'); box(362, h - 86, 6, 80, '#2a2a2a'); box(262, h - 146, 74, 16, '#15171a'); box(262, h - 146, 18, 50, '#15171a'); box(324, h - 146, 12, 32, '#15171a'); box(256, h - 104, 90, 8, '#1c1e22'); box(268, h - 142, 40, 4, '#d8b040'); break;
    case 'studio': for (let r = 0; r < 2; r++) for (let k = 0; k < 6; k++) { const X = 54 + k * 70, Y = 46 + r * 78; box(X, Y, 58, 68, '#5a3a20'); box(X + 4, Y + 4, 50, 60, pick(['#cfd8e4', '#e8d8c0', '#d8c0c8', '#c0d4c8'])); c.fillStyle = pick(['#6a4a34', '#8a5f42', '#4a3426']); c.beginPath(); c.arc(x + X + 29, y + Y + 28, 9, 0, 7); c.fill(); box(X + 15, Y + 38, 28, 26, pick(GOODS)); } counter(20, w - 40, 92, true, pack); glassDoor(); break;
    case 'electric': hang(76, 10, 4, (X, Y) => { box(X - 1.5, Y, 3, 24, '#ccc'); box(X - 11, Y + 24, 22, 11, '#e8e0d0'); for (const s of [-1, 1]) box(X + (s < 0 ? -52 : 10), Y + 28, 42, 5, '#a88a60'); }); hang(56, 10, 8, (X, Y) => { box(X - 0.5, Y, 1, 60, '#222'); c.fillStyle = '#fff4c0'; c.beginPath(); c.arc(x + X, y + Y + 66, 8, 0, 7); c.fill(); }); shelves(48, 92, w - 96, 3, 42, (X, b, r) => (R() < 0.5 ? carton(X, b, r) : pack(X, b, r))); counter(20, w * 0.62, 84, false); for (let k = 0; k < 4; k++) { c.strokeStyle = pick(['#c8281e', '#1a1a1a', '#e2b02a', '#2a62b0']); c.lineWidth = 13; c.beginPath(); c.arc(x + w * 0.7 + k * 34, y + h - 34 - (k % 2) * 22, 19, 0, 7); c.stroke(); } break;
    case 'shoes': shelves(40, 26, w - 80, 7, 35, shoe, '#c8b088'); hang(60, 4, 8, (X, Y) => { box(X - 5, Y, 10, 34, pick(['#2a3a6a', '#8a1c2a', '#1c1a18', '#c8a070'])); }); box(60, h - 40, 130, 34, '#6a2a30'); box(250, h - 40, 130, 34, '#6a2a30'); break;
    case 'books': shelves(40, 28, w - 80, 5, 43, book, '#8a6238'); counter(24, w - 48, 70, false); for (let k = 0; k < 8; k++) { const X = 40 + k * 54; for (let q = 0; q < 4; q++) box(X, h - 82 - q * 6, 40, 5, pick(GOODS)); } break;
    case 'wood': for (let k = 0; k < 3; k++) { const X = 60 + k * 138; box(X, 48, 108, 150, pick(['#6a3a1c', '#7a4a26', '#5a3018'])); box(X + 8, 56, 42, 134, 'rgba(255,200,140,0.12)'); box(X + 58, 56, 42, 134, 'rgba(255,200,140,0.12)'); box(X + 48, 112, 3, 16, '#d8b040'); box(X + 57, 112, 3, 16, '#d8b040'); shade(X, 48, 108, 150); } for (let k = 0; k < 3; k++) { const X = 34 + k * 156; box(X, h - 116, 100, 60, '#7a4422'); box(X + 8, h - 108, 84, 36, pick(['#8a2a2a', '#c8a050', '#2a4a6a'])); box(X, h - 60, 100, 18, '#8a5028'); box(X, h - 42, 9, 38, '#5a3018'); box(X + 91, h - 42, 9, 38, '#5a3018'); shade(X, h - 116, 100, 60); } break;
    case 'tyres': for (let k = 0; k < 6; k++) for (let q = 0; q < 6 - (k % 3); q++) { const X = 26 + k * 78, Y = h - 24 - q * 23; c.fillStyle = '#17181a'; c.beginPath(); c.ellipse(x + X + 34, y + Y + 10, 36, 12, 0, 0, 7); c.fill(); c.strokeStyle = '#3a3c40'; c.lineWidth = 2; c.stroke(); for (let t = 0; t < 9; t++) box(X + 2 + t * 7.6, Y + 8, 2, 11, '#2c2e32'); } for (let k = 0; k < 4; k++) { c.strokeStyle = '#1a1b1e'; c.lineWidth = 15; c.beginPath(); c.arc(x + 90 + k * 110, y + 72, 32, 0, 7); c.stroke(); c.strokeStyle = '#4a4c50'; c.lineWidth = 1.5; c.beginPath(); c.arc(x + 90 + k * 110, y + 72, 37, 0, 7); c.stroke(); } break;
    case 'saloon': for (let k = 0; k < 3; k++) { const X = 64 + k * 134; box(X, 52, 104, 104, '#8a6238'); g = c.createLinearGradient(x + X, y + 58, x + X + 96, y + 150); g.addColorStop(0, '#dfeaf0'); g.addColorStop(0.5, '#9ab4c0'); g.addColorStop(1, '#c8dae0'); c.fillStyle = g; c.fillRect(x + X + 6, y + 58, 92, 92); for (let q = X + 6; q < X + 90;) q += bottle(q, 172, 22); box(X, 172, 104, 6, '#e8e4dc'); box(X + 26, h - 128, 52, 66, pick(['#8a1c22', '#1c1c20'])); box(X + 16, h - 72, 72, 18, '#8a1c22'); box(X + 47, h - 54, 10, 40, '#a8acb0'); box(X + 26, h - 16, 52, 8, '#7a7e82'); shade(X + 26, h - 128, 52, 66); } break;
    case 'fish': box(0, h * 0.4, w, h * 0.6, 'rgba(220,235,240,0.5)'); for (let k = 0; k < 14; k++) box(k * 38, h * 0.4, 1.5, h * 0.4, 'rgba(60,90,100,0.4)'); for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) { const X = 18 + k * 162, Y = h - 150 + r * 74; box(X, Y, 152, 62, '#d8e4e8'); box(X, Y + 50, 152, 14, '#5a8a9a'); for (let q = 0; q < 26; q++) { const px = x + X + 14 + R() * 124, py = y + Y + 8 + R() * 36, a = R() * 0.8 - 0.4, l = r ? 15 : 24; c.fillStyle = pick(r ? ['#a8b8c4', '#8a9aa8', '#c8d0d4'] : ['#7a8a98', '#d8746a', '#b8c4cc']); c.beginPath(); c.ellipse(px, py, l, l * 0.26, a, 0, 7); c.fill(); c.beginPath(); c.moveTo(px + Math.cos(a) * l, py + Math.sin(a) * l); c.lineTo(px + Math.cos(a) * l * 1.4, py + Math.sin(a) * l * 1.4 - 5); c.lineTo(px + Math.cos(a) * l * 1.4, py + Math.sin(a) * l * 1.4 + 5); c.fill(); } } box(w / 2 - 34, 60, 68, 48, '#d8d8d4'); box(w / 2 - 44, 106, 88, 8, '#8a8e92'); break;
    default:
  }
  // the shade under the board and at the sides
  g = c.createLinearGradient(0, y, 0, y + 70); g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x, y, w, 70);
}
function paintBoard(c, i, R) {
  const FONTS = ['Arial', '"Arial Black",Arial', 'Georgia,serif', '"Trebuchet MS",Arial', 'Impact,"Arial Narrow",Arial', 'Verdana,Arial'], MAL = '"Nirmala UI","Noto Sans Malayalam",Kartika,Arial,sans-serif', pick = (L) => L[Math.floor(R() * L.length)];
  const two = i >= ONE, k = two ? i - ONE : i, col = k % (two ? 4 : 8), row = (two ? 16 : 0) + Math.floor(k / (two ? 4 : 8)), w = two ? 512 : 256, x = col * w, y = row * PX, h = PX;
  // (a name and a trade met together once only)
  const [en, ml, line, cols] = TYPES[tradeOf(i)], name = nameOf(i), [bg, fg] = pick(cols), style = Math.floor(R() * 5);
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.fillStyle = bg; c.fillRect(x, y, w, h);
  const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(255,255,255,0.14)'); g.addColorStop(1, 'rgba(0,0,0,0.2)'); c.fillStyle = g; c.fillRect(x, y, w, h);
  let l = x + 8, r = x + w - 8;
  if (style === 1) { c.strokeStyle = fg; c.lineWidth = 2; c.strokeRect(x + 5, y + 5, w - 10, h - 10); l += 6; r -= 6; }
  // (a maker's panel at the end of the board, as a tea or paint company pays for)
  if (style === 2 || (two && style === 3)) { const p = two ? 76 : 40; c.fillStyle = pick(['#f2c12e', '#c8202a', '#1d4e9e', '#fff', '#1f7a42']); c.fillRect(x + w - p, y, p, h); c.fillStyle = pick(['#c8202a', '#222', '#0f6f78']); c.beginPath(); c.arc(x + w - p / 2, y + h / 2, 13, 0, 7); c.fill(); r = x + w - p - 6; if (two) { c.fillStyle = pick(['#f2c12e', '#1d4e9e']); c.fillRect(x, y, 10, h); l = x + 18; } }
  if (style === 4) { c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(x, y + h - 19, w, 19); }
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const mx = (l + r) / 2, mw = r - l, write = (t, px, yy, font, fill) => { c.font = `bold ${px}px ${font}`; if (style === 0 || style === 3) { c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillText(t, mx + 1.5, yy + 1.5, mw); } c.fillStyle = fill; c.fillText(t, mx, yy, mw); };
  const f = pick(FONTS), caps = R() < 0.6, T = (t) => (caps ? t.toUpperCase() : t);
  if (two) {
    write(ml && R() < 0.5 ? `${T(name)}  ${ml}` : T(`${name} ${en}`), 33, y + 25, ml ? `${f},${MAL}` : f, fg);
    write(line, 14, y + 52, 'Arial', style === 4 ? '#fff' : fg);
  } else if (ml && R() < 0.45) { write(ml, 27, y + 22, MAL, fg); write(T(`${name} ${en}`), 16, y + 50, f, style === 4 ? '#fff' : fg); } else { write(T(name), 27, y + 21, f, fg); write(T(en), 19, y + 48, f, style === 4 ? '#fff' : fg); }
  // weather: streaks down from the top edge, rust at a corner
  for (let q = 0; q < (two ? 9 : 5); q++) { c.fillStyle = `rgba(40,30,20,${0.04 + R() * 0.09})`; c.fillRect(x + R() * w, y, 1 + R() * 4, h * (0.3 + R() * 0.7)); }
  if (R() < 0.4) { c.fillStyle = 'rgba(110,60,25,0.35)'; const s = 4 + R() * 9; c.beginPath(); c.moveTo(x, y + h); c.lineTo(x + s * 1.6, y + h); c.lineTo(x, y + h - s); c.fill(); }
  c.restore();
}
// what board i says: { name, type, front }
export const nameOf = (i) => NAMES[(i * 29 + Math.floor(i / NAMES.length) * 11) % NAMES.length];
export const shopOf = (i) => ({ name: nameOf(i), type: TYPES[tradeOf(i)][0], front: FRONT_OF[tradeOf(i)] });
let _tex = null;
// the picture, and what of it is lit after dark (the shops' rooms, one board in two; never a shutter): { map, glow }
export function shopTextures(small = false) {
  if (_tex) return _tex;
  const S = small ? 0.5 : 1, cv = document.createElement('canvas'); cv.width = W * S; cv.height = H * S;
  const c = cv.getContext('2d'), R = rng(4471); c.scale(S, S);
  for (let i = 0; i < ONE + TWO; i++) paintBoard(c, i, R);
  FRONTS.forEach((k, f) => { const x = (f % 4) * FW, y = 2048 + Math.floor(f / 4) * FH; c.save(); c.beginPath(); c.rect(x, y, FW, FH); c.clip(); paintFront(c, k, x, y, R); c.restore(); });
  SWATCH.forEach((q, i) => { c.fillStyle = q; c.fillRect(i * 64, 2048 + 6 * FH, 64, 32); });
  const e = document.createElement('canvas'); e.width = W / 4; e.height = H / 4; const ec = e.getContext('2d'); ec.drawImage(cv, 0, 0, e.width, e.height); ec.scale(0.25, 0.25);
  ec.fillStyle = 'rgba(0,0,0,0.9)';
  for (let i = 0; i < ONE + TWO; i++) if ((i * 7) % 5 < 2) { const two = i >= ONE, k = two ? i - ONE : i, w = two ? 512 : 256; ec.fillRect((k % (two ? 4 : 8)) * w, ((two ? 16 : 0) + Math.floor(k / (two ? 4 : 8))) * PX, w, PX); }
  ec.fillStyle = '#000'; FRONTS.forEach((k, f) => { if (k.startsWith('shut')) ec.fillRect((f % 4) * FW, 2048 + Math.floor(f / 4) * FH, FW, FH); }); ec.fillRect(0, 2048 + 6 * FH, W, 64);
  const mk = (q) => { const t = new THREE.CanvasTexture(q); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  return (_tex = { map: mk(cv), glow: mk(e) });
}

// The fronts as the shops really are inside: pictures of the rooms themselves (tools/dev/shopfronts.mjs takes them: world/Interiors.js builds one of each trade), drawn over the painted ones. Each has two halves:
// what's seen across the room, and along its side wall, the street to the left. Seen from too far off for the room itself (world/StreetShops.js), so nothing changes as one comes nearer but its depth
export async function realFronts(m, url = '/assets/world/shops/fronts.webp') {
  const U = m.userData.fronts; if (!U || !_tex) return; const img = await new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = url; }); if (!img) return;
  const cv = _tex.map.image, S = cv.width / W, c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingQuality = 'high'; for (let f = 0; f < FRONTS.length - 2; f++) { const x = f % 4, y = Math.floor(f / 4), sw = img.width / 4, sh = img.height / 6; c.drawImage(img, x * sw, y * sh, sw, sh, x * FW * S, (2048 + y * FH) * S, FW * S, FH * S); } _tex.map.needsUpdate = true; U.uReal.value = 1;
}

// A shop seen into from the street, though its front is one flat picture: where the eye's ray meets the back wall, a side, the floor or the ceiling of a room 2.3 m deep behind
// it, and what's painted there. The picture stands on the back wall and along the sides; a tiled floor, a ceiling. Shutters stay flat. (WebGL)
export function deepFronts(m) {
  const U = (m.userData.fronts = { uReal: { value: 0 }, uRoom: { value: 1 } }); m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vFr;\nattribute float aOpen; attribute vec2 aShut; varying float vOpen; varying vec2 vShut;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vOpen = aOpen; vShut = aShut;\n{ vec3 fn = normalize(normalMatrix * objectNormal), fu = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); vFr = vec3(dot(mvPosition.xyz, cross(fu, fn)), dot(mvPosition.xyz, fu), -dot(mvPosition.xyz, fn)); }');
    sh.fragmentShader = 'varying vec3 vFr; varying float vOpen; varying vec2 vShut; uniform float uReal, uRoom;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
  vec2 sC = vec2(vMapUv.x * 4.0, ((1.0 - vMapUv.y) * ${H}.0 - 2048.0) / ${FH}.0); bool sDown = vShut.x > 0.002 && sC.y > 0.0 && sC.y < 6.0 && fract(sC.y) < vShut.x; vec3 sTint = vec3(1.0);   /* (the shutter, this far down) */
  if (!sDown && vOpen > 0.004 && vOpen >= fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;   /* (open: the shop itself is behind it) */
  vec2 fUv = vMapUv, fDx = dFdx(vMapUv), fDy = dFdy(vMapUv); float fShade = 1.0, fReal = 0.0; vec4 fFlat = vec4(0.0);
  { vec2 c = vec2(vMapUv.x * 4.0, ((1.0 - vMapUv.y) * ${H}.0 - 2048.0) / ${FH}.0);
    if (sDown) { vec2 q = vec2(fract(c.x), fract(c.y) + 1.0 - vShut.x); float h = floor(vShut.y * 255.0 + 0.5), k = mod(h, 6.0); if (h < 215.0 && abs(q.y - 0.5) < 0.085) q.y -= 0.16667;   /* (words on a few only) */
      sTint = k < 1.0 ? vec3(1.0) : k < 2.0 ? vec3(0.62, 0.86, 0.68) : k < 3.0 ? vec3(1.12, 0.66, 0.5) : k < 4.0 ? vec3(1.2, 1.12, 0.92) : k < 5.0 ? vec3(0.7, 0.74, 0.78) : vec3(0.95, 0.88, 0.7);
      fUv = vec2(((h > 128.0 ? 1.0 : 0.0) + 2.0 + clamp(q.x, 0.012, 0.988)) / 4.0, 1.0 - ((5.0 + clamp(q.y, 0.012, 0.988)) * ${FH}.0 + 2048.0) / ${H}.0); if (vShut.x < 0.995 && q.y > 0.965) fShade = 0.3; }   /* (its slats, coming down with it, a bar along the foot) */
    else if (c.y > 0.0 && c.y < 6.0) { vec2 ce = floor(c), q = fract(c); q.y = 1.0 - q.y;
      if (ce.y * 4.0 + ce.x < ${FRONTS.length - 2}.5 - 1.0) { const vec3 B = vec3(3.2, 2.35, 2.3); vec3 d = normalize(vFr); d.z = max(d.z, 0.03); d.x = abs(d.x) < 1e-4 ? 1e-4 : d.x; d.y = abs(d.y) < 1e-4 ? 1e-4 : d.y; fReal = uReal;
        vec2 p = q * B.xy; float tx = ((d.x > 0.0 ? B.x : 0.0) - p.x) / d.x, ty = ((d.y > 0.0 ? B.y : 0.0) - p.y) / d.y, tz = B.z / d.z, t = min(tz, min(tx, ty)); vec3 h = vec3(p, 0.0) + d * t; float in01 = h.z / B.z;
        if (t == tz) { q = h.xy / B.xy; fShade = mix(0.88, 1.0, fReal); q.x = clamp(q.x, 0.012, 0.988) * mix(1.0, 0.5, fReal); }
        else if (t == tx) { q = vec2(fReal > 0.5 ? 0.5 + 0.5 * clamp(in01, 0.012, 0.988) : d.x > 0.0 ? in01 : 1.0 - in01, h.y / B.y); fShade = mix(0.8 - 0.16 * in01, 1.0, fReal); }
        else if (d.y < 0.0) { vec2 g = abs(fract(vec2(h.x, h.z) / 0.6) - 0.5); float w = clamp(length(fwidth(vec2(h.x, h.z))) * 2.0, 0.0, 1.0); fFlat = vec4(vec3(0.5, 0.46, 0.41) * mix(1.0, 0.8, smoothstep(0.478, 0.49, max(g.x, g.y)) * (1.0 - w)) * (0.95 - 0.3 * in01), 1.0); }
        else fFlat = vec4(vec3(0.6, 0.58, 0.53) * (0.8 - 0.25 * in01), 1.0);
        fShade *= 0.75 + 0.25 * smoothstep(0.0, 0.5, h.y) * smoothstep(0.0, 0.35, B.y - h.y);
        q = clamp(q, 0.012, 0.988); fUv = vec2((ce.x + q.x) / 4.0, 1.0 - ((ce.y + 1.0 - q.y) * ${FH}.0 + 2048.0) / ${H}.0); } } }
  vec4 sampledDiffuseColor = textureGrad(map, fUv, fDx, fDy); if (fFlat.a > 0.0) sampledDiffuseColor.rgb = fFlat.rgb; sampledDiffuseColor.rgb *= fShade * sTint; vec3 fRoom = sampledDiffuseColor.rgb * uRoom; if (fReal > 0.5) sampledDiffuseColor.rgb = vec3(0.0); diffuseColor *= sampledDiffuseColor;`)
      .replace('#include <emissivemap_fragment>', 'vec4 emissiveColor = textureGrad(emissiveMap, fUv, fDx, fDy); if (fFlat.a > 0.0) emissiveColor.rgb = fFlat.rgb * step(0.02, dot(emissiveColor.rgb, vec3(1.0))); totalEmissiveRadiance = fReal > 0.5 ? fRoom : totalEmissiveRadiance * emissiveColor.rgb * fShade;');
  }; m.customProgramCacheKey = () => 'klDeepFronts5'; return m;
}

// ---------------------------------------------------------------------------------------------------- building
// The shops along one wall: from corner (e1, n1) to (e2, n2) (the street to the right of that way), `bays` of them, the
// floor at g0, its storey fh high: a front in each bay between pillars, its board over it, a step along the foot of it.
// next(two): the next board's number. Into A: { p, n, u } (loose triangles). low: the lowest ground along it; list: gets where each shop's
// middle is, which board it has (shopOf) and how wide it is, for its room
export function addShops(A, e1, n1, e2, n2, bays, g0, fh, next, R, low = g0, list = null, ground = null, real = null, corner = null) {
  const L = Math.hypot(e2 - e1, n2 - n1) || 1, ox = -(n2 - n1) / L, oz = -(e2 - e1) / L, bw = L / bays, tx = -(e2 - e1) / L, tz = (n2 - n1) / L;
  const X0 = -e1, Z0 = n1, yb = g0 + fh * 0.755, y1 = g0 + fh * 0.998, paint = swatchUV(Math.floor(R() * 8)), step = swatchUV(8 + Math.floor(R() * 4));
  const vert = (a, y, d, nx, ny, nz, u, v) => { A.p.push3(X0 + tx * a + ox * d, y, Z0 + tz * a + oz * d); A.n.push3(nx * 127, ny * 127, nz * 127); A.u.push2(u, v); };
  // a panel facing the street, `d` out from the wall, a0..a1 along it, y0..y1 up; uv: [u0, v0, u1, v1] or one colour [u, v]
  const face = (a0, a1, y0, yt, d, uv) => { const [u0, v0, u1 = u0, v1 = v0] = uv; for (const [a, y, u, v] of [[a0, y0, u0, v0], [a1, y0, u1, v0], [a1, yt, u1, v1], [a0, y0, u0, v0], [a1, yt, u1, v1], [a0, yt, u0, v1]]) vert(a, y, d, ox, 0, oz, u, v); };
  const end = (a, y0, yt, d, s, uv) => { const q = s > 0 ? [[d, y0], [0, y0], [0, yt], [d, y0], [0, yt], [d, yt]] : [[0, y0], [d, y0], [d, yt], [0, y0], [d, yt], [0, yt]]; for (const [k, y] of q) vert(a, y, k, tx * s, 0, tz * s, uv[0], uv[1]); };
  const flat = (a0, a1, y, d, s, uv) => { const q = s > 0 ? [[a0, d], [a1, d], [a1, 0], [a0, d], [a1, 0], [a0, 0]] : [[a0, 0], [a1, 0], [a1, d], [a0, 0], [a1, d], [a0, d]]; for (const [a, k] of q) vert(a, y, k, 0, s, 0, uv[0], uv[1]); };
  const box = (a0, a1, y0, yt, d, uv, up, low) => { face(a0, a1, y0, yt, d, uv); end(a0, y0, yt, d, -1, uv); end(a1, y0, yt, d, 1, uv); if (up) flat(a0, a1, yt, d, 1, uv); if (low) flat(a0, a1, y0, d, -1, uv); };
  const pw = Math.min(0.13, bw * 0.05), hs = 0.14;
  box(0, L, Math.min(g0 - 0.3, low), g0 + hs, 0.34, step, true, false);   // (down to the ground where the street falls away)
  for (let b = 0; b <= bays; b++) box(Math.max(0, b * bw - pw), Math.min(L, b * bw + pw), g0 + hs, yb + 0.02, 0.13, paint, false, false);
  // (where the hill comes up against the wall there's no shop, only plastered wall: they stood in the ground to their boards)
  const sunk = (b) => !!ground && b < bays && ground((b + 0.5) / bays) > g0 + 0.7;
  for (let b = 0; b < bays;) {
    if (sunk(b)) { const a0 = Math.max(0, b * bw - 0.02), a1 = Math.min(L, (b + 1) * bw + 0.02); face(a0, a1, g0, y1, 0.15, paint); end(a0, g0, y1, 0.15, -1, paint); end(a1, g0, y1, 0.15, 1, paint); flat(a0, a1, y1, 0.15, 1, paint); b++; continue; }
    const as = !corner ? -1 : b === 0 && corner.a >= 0 ? corner.a : corner.b >= 0 && (b === bays - 1 || b === bays - 2 && corner.b >= ONE) ? corner.b : -1, can = bays - b > 1 && bw < 4.4 && !sunk(b + 1), two = can && (as >= 0 ? as >= ONE && R() < 2 : R() < 0.38), s = two ? 2 : 1, own = as >= 0 ? FRONTS.indexOf(FRONT_OF[tradeOf(as)]) : real ? real((b + s / 2) / bays, bw * s) : -1, kb = own >= 0 ? boardOf(own, two) : -1, k = as >= 0 && as >= ONE === two ? (two ? as - ONE : as) : kb >= 0 ? kb : next(two),   /* (as: the shop round the corner, whose other side this is) */ uv = boardUV(k, two), trade = FRONTS.indexOf(FRONT_OF[tradeOf(two ? k + ONE : k)]), shut = R() < (kb >= 0 ? 0.03 : 0.08);
    const a0 = b * bw + 0.03, a1 = (b + s) * bw - 0.03, edge = [uv[0] + 0.002, uv[1] + 0.0012];
    face(a0, a1, yb, y1, 0.16, uv); end(a0, yb, y1, 0.16, -1, edge); end(a1, yb, y1, 0.16, 1, edge); flat(a0, a1, yb, 0.16, -1, edge); flat(a0, a1, y1, 0.16, 1, edge);
    /* (from which point on its painted front lies, how many points, and its wall's way: where the shop itself shows instead, world/StreetShops.js) */
    if (list) { const m = (b + s / 2) / bays; list.push([e1 + (e2 - e1) * m, n1 + (n2 - n1) * m, two ? k + ONE : k, s * bw, shut ? 1 : 0, A.p.n / 3, s * 6, (e2 - e1) / L, (n2 - n1) / L, pw]); }
    for (let q = 0; q < s; q++) face((b + q) * bw + pw, (b + q + 1) * bw - pw, g0 + hs, yb + 0.02, 0.03, frontUV(shut ? FRONTS.length - 1 - Math.floor(R() * 2) : trade));
    b += s;
  }
}
export { ONE, TWO };
/** where board k is on the picture (ONE and more: a wide one) */
export const boardAt = (k) => (k >= ONE ? boardUV(k - ONE, true) : boardUV(k, false));
// a board of a shop that sells what front f (FRONTS) shows, one after another: for the shops the map knows (RealPlaces.js)
const BY = new Map(), turn = new Map();
export function boardOf(f, two) { const q = f * 2 + (two ? 1 : 0); let L = BY.get(q); if (!L) { L = []; for (let k = 0; k < (two ? TWO : ONE); k++) if (FRONT_OF[tradeOf(two ? k + ONE : k)] === FRONTS[f]) L.push(k); BY.set(q, L); } if (!L.length) return -1; const i = (turn.get(q) || 0) + 1; turn.set(q, i); return L[(i * 5) % L.length]; }

// The boards that stick out from the wall between two shops, to be read along the street: eight of them, a picture and a word on either side, on two
// brackets from the wall. (They were blank squares of colour that hung in the air.) { geo: [8], mat }
const BLADES = [['#0f7a3c', '#fff', 'cross', 'മെഡിക്കൽസ്', 'MEDICALS'], ['#f2c12e', '#8a1a1a', 'cup', 'ചായക്കട', 'TEA · SNACKS'], ['#1d4e9e', '#fff', 'phone', 'മൊബൈൽ', 'MOBILES'], ['#8a1a2a', '#f6dc8a', 'ring', 'ജ്വല്ലറി', '916 GOLD'],
  ['#fff8ea', '#1f3a8a', 'page', 'ഫോട്ടോസ്റ്റാറ്റ്', 'XEROX · DTP'], ['#d8531e', '#fff', 'plate', 'ഹോട്ടൽ', 'MEALS READY'], ['#5a2a7a', '#fff', 'shirt', 'തയ്യൽക്കട', 'TAILORS'], ['#0f6f78', '#fff', 'loaf', 'ബേക്കറി', 'BAKERY']];
let _blades = null;
export function bladeSigns(small = false) {
  if (_blades) return _blades; const N = small ? 128 : 256, cv = document.createElement('canvas'); cv.width = N * 4; cv.height = N * 2; const c = cv.getContext('2d'); c.scale(N / 256, N / 256);
  BLADES.forEach(([bg, fg, pic, ml, en], i) => {
    const x = (i % 4) * 256, y = (i >> 2) * 256, X = x + 128; c.fillStyle = '#3a3c40'; c.fillRect(x, y, 256, 256); c.fillStyle = bg; c.fillRect(x + 9, y + 9, 238, 238); c.strokeStyle = fg; c.globalAlpha = 0.55; c.lineWidth = 3; c.strokeRect(x + 17, y + 17, 222, 222); c.globalAlpha = 1;
    c.fillStyle = fg; c.strokeStyle = fg; c.lineWidth = 9; c.lineCap = c.lineJoin = 'round'; const B = () => c.beginPath();
    if (pic === 'cross') { c.fillRect(X - 14, y + 34, 28, 88); c.fillRect(X - 44, y + 64, 88, 28); }
    else if (pic === 'cup') { B(); c.moveTo(X - 36, y + 62); c.lineTo(X + 30, y + 62); c.lineTo(X + 20, y + 118); c.lineTo(X - 26, y + 118); c.closePath(); c.fill(); B(); c.arc(X + 34, y + 84, 15, -1.4, 1.6); c.stroke(); c.lineWidth = 5; for (const k of [-16, 4]) { B(); c.moveTo(X + k, y + 52); c.quadraticCurveTo(X + k + 9, y + 43, X + k, y + 33); c.stroke(); } }
    else if (pic === 'phone') { c.fillRect(X - 26, y + 32, 52, 92); c.fillStyle = bg; c.fillRect(X - 20, y + 42, 40, 64); B(); c.arc(X, y + 115, 4, 0, 7); c.fill(); }
    else if (pic === 'ring') { B(); c.arc(X, y + 88, 32, 0, 7); c.stroke(); B(); c.moveTo(X - 16, y + 46); c.lineTo(X, y + 28); c.lineTo(X + 16, y + 46); c.lineTo(X, y + 60); c.closePath(); c.fill(); }
    else if (pic === 'page') { c.lineWidth = 6; c.strokeRect(X - 32, y + 34, 64, 86); for (let k = 0; k < 4; k++) c.fillRect(X - 20, y + 50 + k * 16, k === 3 ? 24 : 40, 6); }
    else if (pic === 'plate') { B(); c.arc(X, y + 78, 36, 0, 7); c.fill(); c.fillStyle = bg; B(); c.arc(X, y + 78, 25, 0, 7); c.fill(); c.fillStyle = fg; B(); c.arc(X, y + 78, 14, 0, 7); c.fill(); c.fillRect(X - 62, y + 40, 6, 78); c.fillRect(X + 56, y + 40, 6, 78); }
    else if (pic === 'shirt') { B(); c.moveTo(X - 18, y + 36); c.lineTo(X + 18, y + 36); c.lineTo(X + 54, y + 60); c.lineTo(X + 38, y + 80); c.lineTo(X + 28, y + 73); c.lineTo(X + 28, y + 122); c.lineTo(X - 28, y + 122); c.lineTo(X - 28, y + 73); c.lineTo(X - 38, y + 80); c.lineTo(X - 54, y + 60); c.closePath(); c.fill(); }
    else { B(); c.ellipse(X, y + 82, 54, 32, 0, 0, 7); c.fill(); c.strokeStyle = bg; c.lineWidth = 6; for (const k of [-24, 0, 24]) { B(); c.moveTo(X + k - 8, y + 66); c.lineTo(X + k + 8, y + 96); c.stroke(); } }
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 42px "Nirmala UI","Noto Sans Malayalam",Kartika,Arial,sans-serif'; c.fillText(ml, X, y + 164, 206); c.font = 'bold 28px Arial'; c.fillText(en, X, y + 210, 206);
    c.fillStyle = 'rgba(40,30,20,0.12)'; for (let k = 0; k < 5; k++) c.fillRect(x + 20 + ((k * 97 + i * 31) % 210), y + 12, 2 + k % 3, 90 + ((k * 53) % 130));
  });
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const geo = BLADES.map((_, i) => {
    const P = [], T = [], M = [], u0 = (i % 4) / 4, v0 = 1 - ((i >> 2) + 1) / 2, put = (g, cell) => { g = g.toNonIndexed(); const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) { T.push(u0 + (cell ? uv.getX(k) : 0.015) * 0.25, v0 + (cell ? uv.getY(k) : 0.5) * 0.5); } P.push(...g.attributes.position.array); M.push(...g.attributes.normal.array); };
    put(new THREE.BoxGeometry(0.1, 0.8, 0.8).translate(0, 0, 0.6), false); for (const s of [1, -1]) put(new THREE.PlaneGeometry(0.8, 0.8).rotateY(s * Math.PI / 2).translate(s * 0.0515, 0, 0.6), true);
    for (const y of [0.27, -0.27]) put(new THREE.BoxGeometry(0.035, 0.035, 0.3).translate(0, y, 0.1), false); put(new THREE.BoxGeometry(0.09, 0.72, 0.02).translate(0, 0, 0.01), false);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(M, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); return g;
  });
  return (_blades = { geo, mat: new THREE.MeshStandardMaterial({ name: 'klBlades', map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.5, envMapIntensity: 0.4 }) });
}
