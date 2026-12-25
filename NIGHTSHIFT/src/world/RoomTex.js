// What things in a room are made of: wood with its grain, cloth, plaster, glazed tiles, jute sacks, the printed fronts of
// packets, a handloom sheet, a calendar... One stack of small pictures (a texture array) the whole room draws with, so a
// room stays one draw call. Each picture says for every dot its own colour and how much of the thing's colour goes over
// it (alpha: 1 all of it - grain and folds; 0 none - a packet's label).
// And the shapes that aren't boxes: cushions, pots and lamps turned on a wheel, curtains in folds.
import * as THREE from 'three';

const N = 256;
// name: [layer, metres one picture covers ('fit': the whole of it on every face)]
export const KINDS = {
  plain: [0, 1], wood: [1, 0.9], cloth: [2, 0.42], plaster: [3, 2.2], metal: [4, 0.8], jute: [5, 'fit'], tile: [6, 0.6],
  pack0: [7, 'fit'], pack1: [8, 'fit'], pack2: [9, 'fit'], pack3: [10, 'fit'], pack4: [11, 'fit'], pack5: [12, 'fit'], pack6: [13, 'fit'], pack7: [14, 'fit'],
  fold: [15, 'fit'], calendar: [16, 'fit'], view: [17, 'fit'], couple: [18, 'fit'], sheet: [19, 0.9], spine: [20, 'fit'], rug: [21, 'fit'], med: [22, 'fit'], paper: [23, 'fit'], steel: [24, 'fit'], granite: [25, 0.5], mirror: [26, 'fit'], menu: [27, 'fit'], leaf: [28, 'fit'],
};
const LAYERS = 29, PACKS = 8;
const pickOf = (R) => (a) => a[Math.floor(R() * a.length) % a.length];

function pictures() {
  let s = 90210; const R = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296), pick = pickOf(R), out = new Uint8Array(N * N * 4 * LAYERS);
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c.getContext('2d', { willReadFrequently: true }); };
  const g = mk(), m = mk(), T = Math.PI * 2;
  const FONT = '"Nirmala UI","Noto Sans Malayalam","Manjari",Kartika,Arial,sans-serif';
  // draw(g, m): g the picture's own colours, m how much of the thing's colour goes over it (white: all)
  const layer = (name, draw) => {
    for (const q of [g, m]) { q.globalAlpha = 1; q.setTransform(1, 0, 0, 1, 0, 0); q.fillStyle = '#fff'; q.fillRect(0, 0, N, N); q.textAlign = 'center'; q.textBaseline = 'middle'; }
    draw();
    const a = g.getImageData(0, 0, N, N).data, b = m.getImageData(0, 0, N, N).data, o = KINDS[name][0] * N * N * 4;
    // (row 0 of the array is the picture's foot)
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, k = o + ((N - 1 - y) * N + x) * 4; out[k] = a[i]; out[k + 1] = a[i + 1]; out[k + 2] = a[i + 2]; out[k + 3] = b[i]; }
  };
  const own = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); m.fillStyle = '#000'; m.fillRect(x, y, w, h); };   // (a colour of its own)
  const text = (t, x, y, size, c, bold = true, w = N) => { for (const [q, f] of [[g, c], [m, '#000']]) { q.fillStyle = f; q.font = `${bold ? '700 ' : ''}${size}px ${FONT}`; q.fillText(t, x, y, w); } };
  const speckle = (n, dark, light, a) => { for (let i = 0; i < n; i++) { g.fillStyle = R() < 0.5 ? `rgba(${dark},${a * R()})` : `rgba(${light},${a * R()})`; g.fillRect(R() * N, R() * N, 1 + R() * 2, 1 + R() * 2); } };
  layer('plain', () => { speckle(900, '0,0,0', '255,255,255', 0.05); });
  layer('wood', () => {
    // (the grain runs up the picture; it repeats both ways)
    for (let x = 0; x < N; x++) { const v = 0.5 + 0.28 * Math.sin(T * (3 * x / N) + 1.3 * Math.sin(T * 2 * x / N)) + 0.2 * Math.sin(T * 11 * x / N) + 0.12 * (R() - 0.5); g.fillStyle = `rgba(20,8,0,${0.05 + 0.2 * Math.max(0, v)})`; g.fillRect(x, 0, 1, N); }
    for (let i = 0; i < 70; i++) { const x0 = R() * N, a = 2 + R() * 5, f = 1 + Math.floor(R() * 2), p = R() * T; g.strokeStyle = `rgba(${R() < 0.75 ? '18,6,0' : '255,220,170'},${0.06 + R() * 0.14})`; g.lineWidth = 0.6 + R() * 1.4; g.beginPath(); for (let y = -4; y <= N + 4; y += 6) { const x = x0 + a * Math.sin(T * f * y / N + p); if (y < 0) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 2; i++) { const x = 40 + R() * 170, y = 40 + R() * 170; for (let r = 11; r > 0; r -= 2) { g.strokeStyle = `rgba(15,5,0,${0.12 + (11 - r) * 0.02})`; g.beginPath(); g.ellipse(x, y, r * 0.6, r, 0, 0, T); g.stroke(); } }
  });
  layer('cloth', () => { for (let y = 0; y < N; y += 4) for (let x = 0; x < N; x += 4) { const o = ((x + y) / 4) & 1; g.fillStyle = `rgba(0,0,0,${(o ? 0.05 : 0.17) + R() * 0.07})`; g.fillRect(x, y, 4, 4); g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(x + (o ? 0 : 1), y + (o ? 1 : 0), 2, 1); } });
  layer('plaster', () => { for (let i = 0; i < 130; i++) { const x = R() * N, y = R() * N, r = 10 + R() * 40, a = 0.02 + R() * 0.028, c = R() < 0.6 ? '60,50,30' : '255,255,255'; for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2); } } speckle(1100, '50,40,30', '255,255,255', 0.045); });
  layer('metal', () => { for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${R() * 0.05})`; g.fillRect(0, R() * N, N, 1); } for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(70,40,20,${0.1 + R() * 0.2})`; g.fillRect(R() * N, R() * N, 1 + R() * 5, 1 + R() * 2); } });
  layer('jute', () => { for (let y = 0; y < N; y += 3) { g.fillStyle = `rgba(60,40,10,${0.08 + R() * 0.12})`; g.fillRect(0, y, N, 1); } for (let x = 0; x < N; x += 3) { g.fillStyle = `rgba(60,40,10,${0.06 + R() * 0.12})`; g.fillRect(x, 0, 1, N); } g.strokeStyle = '#a8322a'; g.lineWidth = 5; g.strokeRect(46, 62, 164, 124); m.strokeStyle = '#000'; m.lineWidth = 5; m.strokeRect(46, 62, 164, 124); text('കുത്തരി', N / 2, 102, 40, '#a8322a'); text('MATTA RICE', N / 2, 140, 21, '#2a3a6a'); text('50 kg', N / 2, 167, 20, '#2a3a6a'); });
  layer('tile', () => { for (const [x, y] of [[0, 0], [128, 0], [0, 128], [128, 128]]) { const q = g.createLinearGradient(x, y, x + 128, y + 128); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(1, `rgba(214,224,228,1)`); g.fillStyle = q; g.fillRect(x + 1, y + 1, 126, 126); g.fillStyle = 'rgba(110,116,118,0.55)'; g.fillRect(x, y, 128, 2); g.fillRect(x, y, 2, 128); } });
  // packets: the front's own print over whatever colour the packet is
  const W1 = ['സോപ്പ്', 'ചായപ്പൊടി', 'ബിസ്കറ്റ്', 'അരിപ്പൊടി', 'മഞ്ഞൾ', 'പപ്പടം', 'മുളക്', 'ഉപ്പ്'], W2 = ['MAYIL', 'NILA', 'SONA', 'AMMUS', 'THANKAM', 'CHITTU', 'MALABAR', 'KATHIR'];
  for (let k = 0; k < PACKS; k++) layer('pack' + k, () => {
    const hue = pick(['#fff6d8', '#ffffff', '#ffe9a8', '#fbe3d8', '#e8f4ff']), ink = pick(['#7a1410', '#123a78', '#14502c', '#3a1650', '#1c1c1c']), alt = pick(['#ffd23a', '#e8342a', '#2a8ad0', '#4ab04a', '#f08a2a']);
    const sh = g.createLinearGradient(0, 0, N, 0); sh.addColorStop(0, 'rgba(0,0,0,0.25)'); sh.addColorStop(0.15, 'rgba(255,255,255,0.1)'); sh.addColorStop(0.8, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.22)'); g.fillStyle = sh; g.fillRect(0, 0, N, N);
    const form = k % 4;
    if (form === 0) { for (const [q, c] of [[g, hue], [m, '#000']]) { q.fillStyle = c; q.beginPath(); q.ellipse(N / 2, 96, 104, 58, 0, 0, T); q.fill(); } own(alt, 0, 196, N, 26); }
    else if (form === 1) { own(hue, 0, 56, N, 84); own(alt, 0, 140, N, 12); own(alt, 0, 48, N, 8); }
    else if (form === 2) { for (const [q, c] of [[g, hue], [m, '#000']]) { q.fillStyle = c; q.beginPath(); q.moveTo(0, 30); q.lineTo(N, 74); q.lineTo(N, 150); q.lineTo(0, 118); q.fill(); } own(alt, 26, 176, 80, 56); }
    else { own(hue, 24, 28, 208, 104); for (const [q, c] of [[g, alt], [m, '#000']]) { q.fillStyle = c; q.beginPath(); q.arc(186, 188, 38, 0, T); q.fill(); } }
    text(W2[k], N / 2, 82, 46, ink, true, 190); text(W1[k], N / 2, 122, 30, ink, true, 190);
    // (what's in it, painted small; the price)
    const col = pick(['#d89040', '#7a3a1a', '#e8d090', '#c83020', '#4a8a3a']); for (let i = 0; i < 9; i++) { for (const [q, c] of [[g, col], [m, '#000']]) { q.globalAlpha = 0.9; q.fillStyle = c; q.beginPath(); q.ellipse(60 + (i % 3) * 22 + R() * 6, 176 + Math.floor(i / 3) * 18 + R() * 5, 11, 7, R() * 3, 0, T); q.fill(); q.globalAlpha = 1; } }
    text('₹' + (10 + k * 5), 204, 234, 20, form === 0 ? ink : '#ffffff');
  });
  layer('fold', () => { const q = g.createLinearGradient(0, 0, 0, N); q.addColorStop(0, 'rgba(255,255,255,0.12)'); q.addColorStop(1, 'rgba(0,0,0,0.3)'); g.fillStyle = q; g.fillRect(0, 0, N, N); for (let x = 6; x < N; x += 22) for (const [c, a] of [[g, '#d8b04a'], [m, '#000']]) { c.fillStyle = a; c.beginPath(); c.moveTo(x, 150); c.lineTo(x + 8, 120); c.lineTo(x + 16, 150); c.lineTo(x + 8, 180); c.fill(); } own('#d8b04a', 0, 96, N, 8); own('#d8b04a', 0, 196, N, 8); });
  layer('calendar', () => {
    own('#f8f6ee', 0, 0, N, N); own('#b8281e', 0, 0, N, 14);
    const q = g.createLinearGradient(0, 16, 0, 112); q.addColorStop(0, '#f0b058'); q.addColorStop(0.6, '#e88a58'); q.addColorStop(1, '#4a7a8a'); g.fillStyle = q; g.fillRect(10, 18, N - 20, 92);
    g.fillStyle = '#fff2c0'; g.beginPath(); g.arc(170, 62, 13, 0, T); g.fill(); g.fillStyle = '#1c3a34'; g.fillRect(10, 86, N - 20, 5); g.fillStyle = '#2a1a10'; g.beginPath(); g.moveTo(60, 92); g.quadraticCurveTo(100, 108, 146, 90); g.lineTo(136, 101); g.lineTo(72, 101); g.fill();
    for (const [x, h] of [[34, 46], [48, 34], [226, 50]]) { g.strokeStyle = '#1c2a20'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 90); g.quadraticCurveTo(x + 6, 90 - h / 2, x + 2, 90 - h); g.stroke(); g.lineWidth = 2; for (let k = 0; k < 7; k++) { const a = Math.PI + k * Math.PI / 6; g.beginPath(); g.moveTo(x + 2, 90 - h); g.quadraticCurveTo(x + 2 + Math.cos(a) * 9, 84 - h + Math.sin(a) * 6, x + 2 + Math.cos(a) * 16, 92 - h + Math.sin(a) * 6); g.stroke(); } }
    text('ധനു · DECEMBER', N / 2, 124, 17, '#8a1c14'); for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) { const d = r * 7 + c + 1; if (d < 32) text(String(d), 28 + c * 33, 148 + r * 22, 17, c === 0 ? '#c02a20' : '#1c1c1c'); }
  });
  layer('view', () => { const q = g.createLinearGradient(0, 0, 0, N); q.addColorStop(0, '#7ab0d8'); q.addColorStop(0.5, '#e8d8b0'); q.addColorStop(0.52, '#4a8a7a'); q.addColorStop(1, '#1c4a4a'); own('#000', 0, 0, N, N); g.fillStyle = q; g.fillRect(0, 0, N, N); g.fillStyle = '#2a4a2a'; for (let x = 0; x < N; x += 7) g.fillRect(x, 122 - R() * 26, 9, 30); g.fillStyle = '#5a3a20'; g.beginPath(); g.moveTo(70, 176); g.quadraticCurveTo(130, 204, 196, 172); g.lineTo(180, 190); g.lineTo(88, 192); g.fill(); g.fillStyle = '#a8844a'; g.beginPath(); g.ellipse(132, 172, 34, 17, 0, Math.PI, 0); g.fill(); });
  layer('couple', () => { own('#b8a48a', 0, 0, N, N); const q = g.createRadialGradient(N / 2, 110, 20, N / 2, 120, 190); q.addColorStop(0, '#d8c8a8'); q.addColorStop(1, '#6a5038'); g.fillStyle = q; g.fillRect(0, 0, N, N); for (const [x, y, k, dress] of [[92, 118, 1.05, '#f0ece0'], [166, 128, 0.95, '#8a1c2a']]) { g.fillStyle = dress; g.beginPath(); g.ellipse(x, y + 112 * k, 50 * k, 66 * k, 0, 0, T); g.fill(); g.fillStyle = '#14100c'; g.beginPath(); g.ellipse(x, y - 8 * k, 28 * k, 33 * k, 0, 0, T); g.fill(); g.fillStyle = '#8a5a3a'; g.fillRect(x - 9 * k, y + 18 * k, 18 * k, 26 * k); g.beginPath(); g.ellipse(x, y + 2 * k, 21 * k, 27 * k, 0, 0, T); g.fill(); } g.fillStyle = '#c83a2a'; g.beginPath(); g.arc(166, 116, 2.5, 0, T); g.fill(); });
  layer('sheet', () => { for (const [a, w, c] of [[0, 46, 0.16], [64, 14, 0.3], [96, 6, 0.4], [128, 46, 0.16], [192, 14, 0.3], [224, 6, 0.4]]) { g.fillStyle = `rgba(0,0,0,${c})`; g.fillRect(a, 0, w, N); g.fillRect(0, a, N, w); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(a + w + 3, 0, 3, N); g.fillRect(0, a + w + 3, N, 3); } });
  layer('spine', () => { own('#d8b85a', 0, 30, N, 8); own('#d8b85a', 0, 214, N, 8); for (const [q, c] of [[g, '#f0e8d0'], [m, '#000']]) { q.save(); q.translate(N / 2, N / 2); q.rotate(-Math.PI / 2); q.fillStyle = c; q.font = `700 90px ${FONT}`; q.fillText('കഥകൾ', 0, 0, 160); q.restore(); } });
  layer('rug', () => { const b = (i, c) => { for (const [q, k] of [[g, c], [m, '#000']]) { q.strokeStyle = k; q.lineWidth = 7; q.strokeRect(i, i, N - i * 2, N - i * 2); } }; b(12, '#e8d8a8'); b(26, '#2a1c18'); for (let k = 0; k < 5; k++) { const r = 92 - k * 18; for (const [q, c] of [[g, k % 2 ? '#e8d8a8' : '#3a2a4a'], [m, '#000']]) { q.fillStyle = c; q.beginPath(); q.moveTo(N / 2, N / 2 - r); q.lineTo(N / 2 + r, N / 2); q.lineTo(N / 2, N / 2 + r); q.lineTo(N / 2 - r, N / 2); q.fill(); } } speckle(7000, '0,0,0', '255,255,255', 0.2); });
  layer('med', () => { own('#f6f8f8', 0, 0, N, 150); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, 150, N, 3); text(pick(['PARACET', 'DOLOFIN', 'CETRIN']), N / 2, 62, 44, '#1c3a6a', true, 220); text('10 × 10 Tablets', N / 2, 110, 22, '#4a5a6a', false); for (const [q, c] of [[g, '#ffffff'], [m, '#000']]) { q.fillStyle = c; q.fillRect(30, 186, 60, 14); q.fillRect(53, 163, 14, 60); } });
  layer('paper', () => { own('#ece8da', 0, 0, N, N); own('#1c1c1c', 18, 16, 220, 5); text('മലബാർ വാർത്ത', N / 2, 44, 32, '#1c1c1c'); own('#1c1c1c', 18, 66, 220, 2); own('#9a968a', 20, 78, 100, 66); for (let y = 82; y < 240; y += 9) { own('#8a877c', 132, y, 90 + R() * 14, 3); if (y > 150) own('#8a877c', 20, y, 90 + R() * 12, 3); } });
  layer('steel', () => { const q = g.createLinearGradient(0, 0, N, 0); for (const [a, v] of [[0, 90], [0.12, 190], [0.24, 255], [0.34, 170], [0.5, 110], [0.66, 235], [0.8, 150], [1, 90]]) q.addColorStop(a, `rgb(${v},${v},${Math.min(255, v + 6)})`); g.fillStyle = q; g.fillRect(0, 0, N, N); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 30, N, 3); g.fillRect(0, 222, N, 3); });
  layer('mirror', () => { const q = g.createLinearGradient(0, 0, N, N); q.addColorStop(0, '#dfe8ec'); q.addColorStop(0.38, '#9fb0b8'); q.addColorStop(0.42, '#c8d6dc'); q.addColorStop(0.55, '#b0c0c8'); q.addColorStop(0.6, '#8a9aa2'); q.addColorStop(1, '#a8b8c0'); own('#000', 0, 0, N, N); g.fillStyle = q; g.fillRect(0, 0, N, N); });
  layer('menu', () => { own('#1c2420', 0, 0, N, N); text('ഇന്നത്തെ സ്പെഷ്യൽ', N / 2, 26, 25, '#f0d060'); [['ഊണ്', 60], ['ബിരിയാണി', 140], ['പൊറോട്ട', 12], ['മീൻ കറി', 50], ['ബീഫ് ഫ്രൈ', 110], ['ചായ', 12], ['പഴംപൊരി', 10]].forEach(([t, p], i) => { for (const q of [g, m]) q.textAlign = 'left'; text(t, 22, 62 + i * 28, 22, '#f2efe4', false, 150); for (const q of [g, m]) q.textAlign = 'right'; text('₹' + p, 236, 62 + i * 28, 22, '#f2efe4', false); for (const q of [g, m]) q.textAlign = 'center'; }); });
  // (a plantain leaf laid for a meal, from above)
  layer('leaf', () => { const q = g.createLinearGradient(0, 0, 0, N); q.addColorStop(0, '#4a9a3a'); q.addColorStop(0.5, '#6ab04a'); q.addColorStop(1, '#3f8a34'); own('#000', 0, 0, N, N); g.fillStyle = q; g.fillRect(0, 0, N, N); g.fillStyle = '#b8d880'; g.fillRect(0, 123, N, 9); g.strokeStyle = 'rgba(30,80,20,0.35)'; for (let x = 0; x < N; x += 7) { g.beginPath(); g.moveTo(x, 127); g.lineTo(x + 18, 0); g.moveTo(x, 127); g.lineTo(x + 18, N); g.stroke(); } });
  layer('granite', () => { speckle(9000, '0,0,0', '255,255,255', 0.5); });
  return out;
}

// what a colour is the colour of, for the things that don't say: the woods, the painted steels, the sacking
const WOODS = new Set(['#6b4428', '#7a5232', '#5a3a22', '#4a3020', '#5a3c26', '#7a5a3a', '#8a7458', '#6a4a2a', '#8a6a40', '#a07a4a', '#6a5034', '#5a3018', '#a5825a']);
const STEELS = new Set(['#8a8a84', '#7c8288', '#5a6a5a', '#7a8088', '#4a5a6a', '#8a7a68', '#a0a098', '#5a5a5a', '#e4e8e6']), SACKS = new Set(['#d8ccb0', '#d0c4a4', '#e0d4b8', '#cfc09a']), SHINY = new Set(['#c8ccd0', '#b8bcc0', '#9aa0a8', '#d4d6d8', '#b0b4b8', '#c0c4c8']);
export const kindOf = (c) => (typeof c !== 'string' ? c.kind || 'plain' : WOODS.has(c) ? 'wood' : STEELS.has(c) ? 'metal' : SACKS.has(c) ? 'jute' : SHINY.has(c) ? 'steel' : 'plain');

let _tex = null;
/** the stack of pictures: made the first time somebody walks into a building */
export function roomTexture() {
  if (_tex) return _tex;
  _tex = new THREE.DataArrayTexture(pictures(), N, N, LAYERS); _tex.format = THREE.RGBAFormat; _tex.type = THREE.UnsignedByteType; _tex.colorSpace = THREE.SRGBColorSpace; _tex.wrapS = _tex.wrapT = THREE.RepeatWrapping;
  _tex.magFilter = THREE.LinearFilter; _tex.minFilter = THREE.LinearMipmapLinearFilter; _tex.generateMipmaps = true; _tex.anisotropy = 4; _tex.needsUpdate = true;
  return _tex;
}

let _s = 1; const rnd = () => ((_s = (_s * 1664525 + 1013904223) >>> 0) / 4294967296);
/** (the same building, the same grain and the same packets on its shelves) */
export const seedRoom = (s) => { _s = (s || 1) >>> 0; };

/**
 * g (a shape about its own middle, before it's turned and put in its place) made of `kind`: each corner told which
 * picture it draws with, and where on it. Wood's grain runs along the longer way of each face.
 */
export function dress(g, kind = 'plain') {
  if (kind === 'pack') kind = 'pack' + Math.floor(rnd() * PACKS);
  const [layer, size] = KINDS[kind] || KINDS.plain, P = g.attributes.position, n = P.count, K = new Float32Array(n).fill(layer);
  g.setAttribute('kind', new THREE.BufferAttribute(K, 1));
  if (size === 'fit') { if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); return g; }
  const M = g.attributes.normal, U = new Float32Array(n * 2), ou = rnd(), ov = rnd(); g.computeBoundingBox(); const b = g.boundingBox, dx = b.max.x - b.min.x, dy = b.max.y - b.min.y, dz = b.max.z - b.min.z;
  for (let i = 0; i < n; i++) {
    const ax = Math.abs(M.getX(i)), ay = Math.abs(M.getY(i)), az = Math.abs(M.getZ(i)), x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    let u, v, du, dv; if (ay > ax && ay > az) { u = x; v = z; du = dx; dv = dz; } else if (ax > az) { u = z; v = y; du = dz; dv = dy; } else { u = x; v = y; du = dx; dv = dy; }
    if (kind === 'wood' && du > dv) { const t = u; u = v; v = t; }
    U[i * 2] = u / size + ou; U[i * 2 + 1] = v / size + ov;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); return g;
}

/** A cushion: a box w x h x d (about its middle) with its edges rounded by r. */
export function softBox(w, h, d, r = 0.06) {
  r = Math.min(r, w / 2, h / 2, d / 2); const S = [-1, -0.72, -0.3, 0.3, 0.72, 1], g = new THREE.BoxGeometry(2, 2, 2, 5, 5, 5), P = g.attributes.position, M = g.attributes.normal, H = [w / 2, h / 2, d / 2], v = [0, 0, 0];
  // (six rows of corners a side: two of them within the rounding at each end)
  for (let i = 0; i < P.count; i++) {
    for (let k = 0; k < 3; k++) { const t = S[Math.round((P.getComponent(i, k) + 1) * 2.5)], a = Math.abs(t); v[k] = Math.sign(t) * (a > 0.99 ? H[k] : a > 0.5 ? H[k] - r * 0.3 : H[k] - r); }
    let nx = 0, l = 0; const q = [0, 0, 0]; for (let k = 0; k < 3; k++) { const c = Math.max(-(H[k] - r), Math.min(H[k] - r, v[k])); q[k] = v[k] - c; v[k] = c; l += q[k] * q[k]; } l = Math.sqrt(l);
    if (l > 1e-6) { for (let k = 0; k < 3; k++) q[k] /= l; P.setXYZ(i, v[0] + q[0] * r, v[1] + q[1] * r, v[2] + q[2] * r); M.setXYZ(i, q[0], q[1], q[2]); } else P.setXYZ(i, v[0], v[1], v[2]);
  }
  return g;
}

// things turned on a wheel: [across, up] from the foot to the top, both 0..1 (across: of half the width)
const TURNED = {
  pot: [[0.55, 0], [0.85, 0.1], [1, 0.34], [0.92, 0.62], [0.62, 0.8], [0.56, 0.88], [0.72, 1]],
  vase: [[0.5, 0], [0.62, 0.05], [1, 0.4], [0.8, 0.66], [0.4, 0.82], [0.5, 1]],
  lamp: [[1, 0], [1, 0.03], [0.5, 0.07], [0.2, 0.12], [0.16, 0.3], [0.3, 0.34], [0.16, 0.38], [0.14, 0.66], [0.28, 0.7], [0.2, 0.74], [0.85, 0.79], [0.9, 0.83], [0.2, 0.84], [0.1, 0.9], [0.16, 0.94], [0, 1]],
  bowl: [[0.5, 0], [0.55, 0.12], [0.9, 0.6], [1, 1]],
  lid: [[1, 0], [0.96, 0.2], [0.6, 0.62], [0.2, 0.74], [0.22, 0.95], [0, 1]],
  gas: [[0.8, 0], [0.98, 0.06], [1, 0.12], [1, 0.72], [0.86, 0.84], [0.4, 0.9], [0.36, 1], [0, 1]],
};
export function turned(shape, w, h) { return new THREE.LatheGeometry((TURNED[shape] || TURNED.pot).map(([a, b]) => new THREE.Vector2(Math.max(0.0005, a * w / 2), (b - 0.5) * h)), 16); }

/** A pot plant's leaves, w across and h high (about the middle): long blades bending out and over, both their sides. */
export function leaves(w, h, n = 15) {
  const P = [], M = [], U = [], ix = [], K = 5;
  for (let q = 0; q < n; q++) {
    const a = q * 2.4 + rnd() * 0.5, up = 0.55 + rnd() * 0.45, out = (0.35 + rnd() * 0.65) * w / 2, wd = 0.018 + rnd() * 0.02, c = Math.cos(a), s = Math.sin(a), k0 = P.length / 3;
    for (let k = 0; k <= K; k++) { const t = k / K, r = 0.02 + out * t * t, y = h * up * (t * 1.35 - 0.42 * t * t * t) - h / 2, e = wd * Math.sin(Math.PI * Math.min(1, 0.18 + t * 0.82)) + 0.002; for (const z of [-1, 1]) { P.push(c * r - s * e * z, y, s * r + c * e * z); M.push(-c * 0.5 * t, 0.85, -s * 0.5 * t); U.push((z + 1) / 2, t); } }
    for (let k = 0; k < K; k++) { const i = k0 + k * 2; ix.push(i, i + 1, i + 2, i + 1, i + 3, i + 2, i, i + 2, i + 1, i + 1, i + 2, i + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(M, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(ix); return g;
}

/** A curtain w across and h high in folds (about its middle, both its sides), gathered at the top. */
export function drape(w, h, depth = 0.05) {
  const nx = Math.max(14, Math.round(w / 0.022)), g = new THREE.PlaneGeometry(w, h, nx, 4), P = g.attributes.position, folds = Math.max(3, Math.round(w / 0.1));
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), a = (x / w + 0.5) * folds * Math.PI * 2, k = 0.55 + 0.45 * (0.5 - y / h); P.setZ(i, Math.sin(a) * depth * 0.5 * k + Math.sin(a * 0.37 + 1) * depth * 0.2); }
  g.computeVertexNormals(); return g;
}
