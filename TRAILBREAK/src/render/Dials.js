// The instruments of a built cabin (render/Cockpit.js), drawn on a canvas and live: the revs, the speed, the gear, as the
// real car shows them (style.kind): 'twin' two dials and a little screen between them; 'tach' the rev counter big in the
// middle, the speed and two small dials beside it; 'five' five in a row, the rev counter the middle one; 'digital' a
// screen, the revs an arc over the speed; 'virtual' a screen that draws two dials with a map between. And the screens in
// the middle of the dash (screenPicture).
import * as THREE from 'three';

const W = 1024, H = 384;
export class Gauges {
  /** style: { kind, face, ring, fig, needle, lcd, accent, top (km/h, the speedometer's) }. */
  constructor(style, redline) {
    this.s = { kind: 'twin', face: '#0b0c0d', ring: '#5b6064', fig: '#eceff1', needle: '#ff4a1c', lcd: '#9fd3ff', accent: '#e0402a', top: 240, ...(typeof style === 'string' ? { kind: style } : style) };
    this.red = redline || 6000;
    this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H;
    this.texture = new THREE.CanvasTexture(this.canvas); this.texture.colorSpace = THREE.SRGBColorSpace; this.texture.anisotropy = 4;
    this.last = '';
    this.draw(0, 0, 'N');
  }

  /** rpm, km/h and the gear shown (redrawn only when they show differently). */
  draw(rpm, kmh, gear) {
    const key = `${Math.round(rpm / 40)}|${Math.round(kmh)}|${gear}`;
    if (key === this.last) return;
    this.last = key;
    const c = this.canvas.getContext('2d'), s = this.s, max = Math.ceil(this.red * 1.13 / 1000) * 1000;
    c.fillStyle = '#060708'; c.fillRect(0, 0, W, H);
    const dial = (x, y, R, o) => {
      const a0 = o.a0 ?? Math.PI * 0.75, a1 = o.a1 ?? Math.PI * 2.25, at = (v) => a0 + (a1 - a0) * Math.min(1.02, Math.max(0, v / o.max));
      const g = c.createRadialGradient(x, y - R * 0.3, R * 0.1, x, y, R); g.addColorStop(0, o.face2 || s.face2 || '#1a1d20'); g.addColorStop(1, s.face);
      c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill();
      c.lineWidth = R * 0.05; c.strokeStyle = s.ring; c.stroke(); c.lineWidth = R * 0.012; c.strokeStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.arc(x, y, R * 1.02, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
      if (o.red) { c.strokeStyle = '#d02a1a'; c.lineWidth = R * 0.06; c.beginPath(); c.arc(x, y, R * 0.88, at(o.red), a1); c.stroke(); }
      c.strokeStyle = c.fillStyle = s.fig; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `600 ${Math.round(R * (o.small ? 0.3 : 0.17))}px "Barlow Semi Condensed", sans-serif`;
      for (let v = 0; v <= o.max + 1e-6; v += o.step / (o.sub || 2)) {
        const a = at(v), big = Math.abs(v / o.step - Math.round(v / o.step)) < 1e-6;
        c.lineWidth = R * (big ? 0.028 : 0.014); c.beginPath(); c.moveTo(x + Math.cos(a) * R * 0.93, y + Math.sin(a) * R * 0.93); c.lineTo(x + Math.cos(a) * R * (big ? 0.8 : 0.86), y + Math.sin(a) * R * (big ? 0.8 : 0.86)); c.stroke();
        if (big && !o.small) c.fillText(String(Math.round(o.label ? o.label(v) : v)), x + Math.cos(a) * R * 0.65, y + Math.sin(a) * R * 0.65);
      }
      if (o.name) { c.font = `${Math.round(R * (o.small ? 0.24 : 0.1))}px "Barlow Semi Condensed", sans-serif`; c.fillStyle = 'rgba(230,235,238,0.7)'; c.fillText(o.name, x, y + R * (o.small ? 0.5 : 0.36)); }
      const a = at(o.val); c.strokeStyle = s.needle; c.lineCap = 'round'; c.lineWidth = R * (o.small ? 0.06 : 0.035); c.beginPath(); c.moveTo(x - Math.cos(a) * R * 0.14, y - Math.sin(a) * R * 0.14); c.lineTo(x + Math.cos(a) * R * 0.84, y + Math.sin(a) * R * 0.84); c.stroke();
      c.fillStyle = '#15181a'; c.beginPath(); c.arc(x, y, R * 0.12, 0, 7); c.fill(); c.lineCap = 'butt';
    };
    const text = (t, x, y, px, col = s.fig, bold = 700) => { c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `${bold} ${px}px "Barlow Semi Condensed", sans-serif`; c.fillText(t, x, y); };
    const rev = { max, step: 1000, val: rpm, label: (v) => v / 1000, red: this.red, name: 'rpm x1000' }, spd = { max: s.top, step: s.top > 260 ? 40 : 20, val: kmh, name: 'km/h' };
    const fuel = { max: 1, step: 0.5, val: 0.72, small: true, a0: Math.PI * 1.15, a1: Math.PI * 1.85, name: 'F' }, temp = { ...fuel, val: 0.46, name: 'C' };
    if (s.kind === 'digital') {
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0c1116'); g.addColorStop(1, '#040506'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      const n = 60, lit = Math.round(n * Math.min(1, rpm / max)), cx = W / 2, cy = H * 0.98, R = 330;
      for (let i = 0; i < n; i++) { const a = Math.PI * (1.04 + 0.92 * i / (n - 1)), hot = i / n * max > this.red; c.strokeStyle = i < lit ? (hot ? '#ff3020' : s.accent) : hot ? '#3a1512' : '#1d242a'; c.lineWidth = 11; c.beginPath(); c.moveTo(cx + Math.cos(a) * (R - 22), cy + Math.sin(a) * (R - 22)); c.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); c.stroke(); }
      text(String(Math.round(kmh)), cx, cy - 145, 150); text('km/h', cx, cy - 58, 32, '#8b969e', 500);
      text(gear, cx + 390, cy - 110, 110, s.accent); text(`${(rpm / 1000).toFixed(1)}`, cx - 390, cy - 120, 64, '#cfd6db'); text('rpm x1000', cx - 390, cy - 74, 26, '#7d8a93', 500);
    } else if (s.kind === 'virtual') {
      const g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#0a0d10'); g.addColorStop(0.5, '#1b242b'); g.addColorStop(1, '#0a0d10'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.strokeStyle = '#33424d'; c.lineWidth = 5; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(400 + i * 40, 0); c.bezierCurveTo(430 + i * 20, 140, 560 - i * 30, 220, 520 + i * 30, H); c.stroke(); }
      c.strokeStyle = s.accent; c.lineWidth = 9; c.beginPath(); c.moveTo(512, H); c.bezierCurveTo(505, 250, 560, 200, 540, 60); c.stroke();
      dial(190, H / 2 + 6, 165, { ...rev, name: '' }); dial(W - 190, H / 2 + 6, 165, { ...spd, name: '' });
      c.fillStyle = '#0a0d10'; for (const x of [190, W - 190]) { c.beginPath(); c.arc(x, H / 2 + 6, 74, 0, 7); c.fill(); }
      text(gear, 190, H / 2 + 6, 90, s.accent); text(String(Math.round(kmh)), W - 190, H / 2, 76); text('km/h', W - 190, H / 2 + 48, 22, '#8b969e', 500);
    } else if (s.kind === 'tach') {
      dial(W / 2, H / 2 + 8, 178, rev); dial(W / 2 - 330, H / 2 + 30, 136, spd); dial(W / 2 + 270, H / 2 + 52, 74, fuel); dial(W / 2 + 415, H / 2 + 62, 62, temp);
      text(gear, W / 2, H / 2 + 105, 52, s.lcd);
    } else if (s.kind === 'five') {
      dial(W / 2, H / 2 + 4, 182, rev); dial(W / 2 - 292, H / 2 + 20, 132, { ...temp, name: 'OIL', small: false, max: 150, step: 50, val: 90, a0: undefined, a1: undefined }); dial(W / 2 + 292, H / 2 + 20, 132, spd);
      dial(W / 2 - 462, H / 2 + 46, 66, fuel); dial(W / 2 + 462, H / 2 + 46, 66, { max: 12, step: 3, val: 10.3, small: true, a0: -Math.PI / 2, a1: Math.PI * 1.5, name: '' });
      text(gear, W / 2, H / 2 + 105, 50, s.lcd);
    } else {
      dial(208, H / 2 + 6, 174, rev); dial(W - 208, H / 2 + 6, 174, spd);
      c.fillStyle = '#0d1418'; c.strokeStyle = '#2b3338'; c.lineWidth = 4; c.beginPath(); c.roundRect(W / 2 - 112, 60, 224, 268, 14); c.fill(); c.stroke();
      text(gear, W / 2, 128, 100, s.lcd); text(String(Math.round(kmh)), W / 2, 224, 66, s.lcd); text('km/h', W / 2, 270, 26, s.lcd, 500);
      c.fillStyle = s.lcd; c.globalAlpha = 0.55; for (let i = 0; i < 8; i++) c.fillRect(W / 2 - 84 + i * 21, 298, 15, i < 6 ? 14 : 4); c.globalAlpha = 1;
    }
    this.texture.needsUpdate = true;
  }
}

const shown = new Map();
/** The picture on a screen in the middle of the dash: 'map', 'tiles', 'meters' (a sports car's gauges) or 'radio' (a display of figures). */
export function screenPicture(kind = 'tiles', accent = '#2f8fd8', ratio = 1.7) {
  const key = `${kind}|${accent}|${ratio}`;
  if (shown.has(key)) return shown.get(key);
  const h = 320, w = Math.round(h * ratio), cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = w; cv.height = h;
  const t = (s, x, y, px, col = '#eef2f5', al = 'left', b = 600) => { c.fillStyle = col; c.textAlign = al; c.textBaseline = 'middle'; c.font = `${b} ${px}px "Barlow Semi Condensed", sans-serif`; c.fillText(s, x, y); };
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#141b22'); g.addColorStop(1, '#07090c'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  if (kind === 'radio') {
    c.fillStyle = '#0c1a14'; c.fillRect(0, 0, w, h); t('98.3', w * 0.5, h * 0.42, h * 0.5, accent, 'center', 500); t('FM  ST', w * 0.12, h * 0.14, h * 0.13, accent); t('10:42', w * 0.9, h * 0.84, h * 0.2, accent, 'right', 500);
  } else if (kind === 'meters') {
    const names = ['BOOST', 'OIL T', 'WATER', 'EXH T', 'THRTL', 'G'], n = 3, bw = w / n, bh = h / 2;
    names.forEach((s, i) => { const x = (i % n + 0.5) * bw, y = (Math.floor(i / n) + 0.54) * bh, R = bh * 0.38; c.strokeStyle = '#39454e'; c.lineWidth = R * 0.16; c.beginPath(); c.arc(x, y, R, Math.PI * 0.8, Math.PI * 2.2); c.stroke(); c.strokeStyle = accent; c.beginPath(); c.arc(x, y, R, Math.PI * 0.8, Math.PI * (1.15 + 0.13 * i)); c.stroke(); t(s, x, y + R * 0.72, R * 0.36, '#cbd4da', 'center'); t(String([0.8, 92, 86, 540, 34, 0.2][i]), x, y, R * 0.52, '#fff', 'center'); });
  } else {
    const map = kind === 'map', mw = map ? w * 0.66 : 0;
    if (map) {
      c.save(); c.beginPath(); c.rect(0, 0, mw, h); c.clip(); c.fillStyle = '#1b2a24'; c.fillRect(0, 0, mw, h); c.fillStyle = '#16323f'; c.beginPath(); c.ellipse(mw * 0.2, h * 0.86, mw * 0.4, h * 0.24, -0.3, 0, 7); c.fill();
      c.strokeStyle = '#4b5a5f'; c.lineWidth = 7; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(-10, h * (0.1 + 0.2 * i)); c.bezierCurveTo(mw * 0.3, h * (0.25 * i - 0.1), mw * 0.6, h * (0.5 - 0.04 * i), mw + 10, h * (0.12 + 0.17 * i)); c.stroke(); }
      c.strokeStyle = accent; c.lineWidth = 11; c.beginPath(); c.moveTo(mw * 0.5, h); c.bezierCurveTo(mw * 0.48, h * 0.7, mw * 0.7, h * 0.5, mw * 0.62, 0); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(mw * 0.51, h * 0.66); c.lineTo(mw * 0.55, h * 0.78); c.lineTo(mw * 0.47, h * 0.78); c.fill(); c.restore();
    }
    t('10:42', w - 18, 26, 30, '#dfe6ea', 'right'); t('24°', map ? mw + 16 : 20, 26, 28, '#9fb0ba');
    const cols = map ? 1 : 4, rows = 2, x0 = map ? mw + 12 : 18, tw = (w - x0 - 14) / cols, th = (h - 62) / rows;
    for (let i = 0; i < cols * rows; i++) { const x = x0 + (i % cols) * tw, y = 52 + Math.floor(i / cols) * th; c.fillStyle = ['#1f2c37', '#24313b', '#1c2831'][i % 3]; c.beginPath(); c.roundRect(x, y, tw - 10, th - 10, 14); c.fill(); c.fillStyle = i === 0 ? accent : '#8fa3b0'; c.beginPath(); c.arc(x + tw * 0.46, y + th * 0.38, Math.min(tw, th) * 0.17, 0, 7); c.fill(); t(['Media', 'Phone', 'Off-road', 'Nav', 'Apps', 'Climate', 'Seats', 'Setup'][i], x + tw * 0.46, y + th * 0.74, Math.min(24, tw * 0.2), '#d5dde2', 'center', 500); }
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: 0xb8b8b8 }); m.userData.cached = true;
  shown.set(key, m);
  return m;
}
