// A patrol car's dress (game/Pursuit.js): the car in the highway patrol's white and dark blue with its words down its sides (painted on by
// the paint's own shader, render/TruckModel.js paintMaterial POLICE), a bar of blue and red lamps on its roof and their glare.
import * as THREE from 'three';

let sheet = null, glow = null;
/** The side of a car, nose to tail: dark blue fore and aft, the doors white, a stripe, the words. */
function livery() {
  if (sheet) return sheet; const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#eef1f3'; x.fillRect(0, 0, 1024, 256); x.fillStyle = '#10224a'; x.beginPath(); x.moveTo(0, 0); x.lineTo(300, 0); x.lineTo(262, 256); x.lineTo(0, 256); x.fill(); x.beginPath(); x.moveTo(1024, 0); x.lineTo(780, 0); x.lineTo(742, 256); x.lineTo(1024, 256); x.fill();
  x.fillStyle = '#2e6fd6'; x.fillRect(262, 176, 500, 16); x.fillStyle = '#f0b429'; x.fillRect(260, 196, 498, 6); x.fillStyle = '#10224a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 104px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'; x.fillText('PATROL', 516, 104); x.font = '600 34px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'; x.fillText('CAPE MERIDIAN HIGHWAYS', 512, 156);
  sheet = new THREE.CanvasTexture(c); sheet.colorSpace = THREE.SRGBColorSpace; sheet.anisotropy = 8; return sheet;
}
function glareTexture() { if (glow) return glow; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.2, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); return (glow = new THREE.CanvasTexture(c)); }

/** A strip of spikes laid across a gap in a roadblock: a band a hand wide, its teeth up, yellow at its ends. */
export function spikeStrip() {
  const g = new THREE.Group(), n = 26, base = new THREE.Mesh(new THREE.BoxGeometry(1, 0.03, 0.36), new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.8 })), teeth = new THREE.InstancedMesh(new THREE.ConeGeometry(0.018, 0.075, 5), new THREE.MeshStandardMaterial({ color: 0xc9ced2, roughness: 0.3, metalness: 0.8 }), n * 3), M = new THREE.Matrix4();
  g.userData.lay = (len) => { base.scale.x = len; let i = 0; for (let r = 0; r < 3; r++) for (let k = 0; k < n; k++) teeth.setMatrixAt(i++, M.makeTranslation(-len / 2 + (k + 0.5 + 0.25 * (r % 2)) * len / n, 0.05, (r - 1) * 0.11)); teeth.instanceMatrix.needsUpdate = true; for (const [q, s] of [[a, -1], [b, 1]]) q.position.x = s * (len / 2 - 0.2); };
  const Y = new THREE.MeshStandardMaterial({ color: 0xf2c417, roughness: 0.6 }), a = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.42), Y), b = a.clone(); teeth.frustumCulled = false; for (const q of [base, a, b]) q.receiveShadow = true; g.add(base, teeth, a, b); g.visible = false; return g;
}
/** A model (render/TruckModel.js) dressed as a patrol car: its lamps in model.beacon { set(on, t, dark) }. */
export function dress(model, spec) {
  const h = spec.hull[0]; model.paint.color.set(0xffffff); model.uniforms.uLivery = { value: livery() }; model.uniforms.uLiveryBox = { value: new THREE.Vector4(h.h[2] + 0.1, 0.42, 1.12, spec.eye?.[2] ?? 0) }; model.paint.defines = { ...model.paint.defines, POLICE: '' }; model.paint.needsUpdate = true;
  const g = new THREE.Group(), y = spec.roofY + 0.055, z = (spec.eye?.[2] ?? 0) - 0.12, dark = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.5 }), lens = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.15, emissive: c, emissiveIntensity: 0 }), B = [lens(0x1846ff), lens(0xff1a14), lens(0xf2f6ff)];
  const box = (m, w, hh, d, x, yy) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), m); q.position.set(x, yy, z); q.castShadow = m === dark; g.add(q); return q; }; box(dark, 1.12, 0.035, 0.27, 0, y - 0.03); for (const s of [-1, 1]) { box(s > 0 ? B[0] : B[1], 0.42, 0.085, 0.24, s * 0.33, y + 0.03); box(dark, 0.05, 0.07, 0.1, s * 0.46, y - 0.06); } box(B[2], 0.2, 0.07, 0.22, 0, y + 0.025);
  const S = [0x3a66ff, 0xff3326].map((c, i) => { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: glareTexture(), color: c, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); q.position.set(i ? -0.36 : 0.36, y + 0.06, z); q.scale.setScalar(0.01); g.add(q); return q; }); model.body.add(g);
  model.beacon = { group: g, set(on, t, night) {
    // (three quick flashes one side, three the other)
    const a = t % 0.72, i = a < 0.36 ? 0 : 1, f = on && (a % 0.36) % 0.12 < 0.07 ? 1 : 0; B[0].emissiveIntensity = i === 0 ? 5 * f : 0; B[1].emissiveIntensity = i === 1 ? 5 * f : 0; B[2].emissiveIntensity = on && t % 0.5 < 0.06 ? 3 : 0; S.forEach((q, k) => { const v = k === i ? f : 0; q.visible = v > 0; q.scale.setScalar(1.1 + 1.7 * night); }); } };
  return model;
}
