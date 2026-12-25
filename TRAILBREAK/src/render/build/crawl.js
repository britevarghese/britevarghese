// The rock-crawling valley's boards (world/maps/inchworm.js): at the foot of each painted line, what it is called, in its
// own colour, how hard it is out of ten, and what to have on the truck.
import * as THREE from 'three';
import { Builder, paint } from '../Builder.js';
import { photo } from '../Photos.js';

const post = photo('bark', { gain: 1.2, lay: 'grain', color: 0x9c8064, foot: 0.5 }), wood = photo('boards', { gain: 1.4, color: 0x8a6c4c, foot: 0.2 }), stone = photo('stone', { color: 0xb0aca4, foot: 0.3 });
const SAYS = { 'Cedar Loop': ['1', 'ANY TRUCK', 'find out what yours does'], 'Green Line': ['3', 'ANY TRUCK, LOW RANGE', 'easy slabs, dry or not at all'], 'Blue Line': ['4', 'GOOD CLEARANCE', 'up the creek, boulder to boulder'], Slickrock: ['5', 'REAR LOCKER', 'bare stone, tilted'], 'Red Line': ['7', 'LOCKERS, 33 INCH TYRES', 'ledges, with a drop beside them'], 'Black Line': ['8', 'LOCKERS, 35 INCH, A WINCH', 'the Notch'], Inchworm: ['10', 'BUILT TRUCKS ONLY', 'four hundred metres. allow an hour'] };
export const CRAWL_BUILD = {
  linesign(L, world) {
    const B = new Builder(), hex = world.map.lines?.[L.line] ?? 0xffffff, m = paint(hex, 0.75); for (const s of [-1, 1]) { B.pole(post, 0.075, 0.065, [s * 0.82, -0.5, 0], [s * 0.82, 2.35, 0], 9); for (let k = 0; k < 5; k++) { const a = k * 1.26 + s; B.put(stone, (() => { const g = new THREE.DodecahedronGeometry(0.17 + 0.05 * B.roll(k + s * 9), 0); delete g.parameters; return g; })(), s * 0.82 + Math.cos(a) * 0.24, 0.05, Math.sin(a) * 0.24, a); } }
    B.box(wood, 1.78, 1.12, 0.05, 0, 1.68, 0.05); B.box(m, 1.9, 0.09, 0.09, 0, 2.28, 0.05); B.box(m, 1.9, 0.09, 0.09, 0, 1.08, 0.05); const g = B.build(L);
    const c = document.createElement('canvas'); c.width = 680; c.height = 430; const x = c.getContext('2d'), css = `#${hex.toString(16).padStart(6, '0')}`, [n, need, say] = SAYS[L.line] || ['', '', '']; x.fillStyle = '#3a2c1e'; x.fillRect(0, 0, 680, 430); for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(${i % 2 ? '255,220,170' : '0,0,0'},0.05)`; x.fillRect(0, i * 7.3, 680, 3); }
    x.fillStyle = css; x.strokeStyle = '#efe6d2'; x.lineWidth = 7; x.beginPath(); x.arc(110, 128, 74, 0, 7); x.fill(); x.stroke(); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = hex === 0xe8e4d8 || hex === 0xe0a020 ? '#1b1610' : '#fff'; x.font = 'bold 84px Georgia, serif'; x.fillText(n, 110, 134);
    x.fillStyle = '#f3e8cc'; x.textAlign = 'left'; const fit = (t, px, w) => { x.font = `bold ${px}px Georgia, serif`; const k = Math.min(1, w / x.measureText(t).width); x.font = `bold ${Math.floor(px * k)}px Georgia, serif`; }; fit((L.line || '').toUpperCase(), 72, 440); x.fillText((L.line || '').toUpperCase(), 212, 130); x.textAlign = 'center'; fit(need, 44, 620); x.fillText(need, 340, 270); x.font = 'italic 34px Georgia, serif'; x.fillStyle = '#d8c8a4'; x.fillText(say, 340, 352);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const f = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.075), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 })); f.position.set(0, 1.68, 0.082); g.add(f); return g;
  },
};
