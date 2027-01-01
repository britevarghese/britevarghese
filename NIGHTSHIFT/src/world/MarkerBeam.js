// The light column over a marker (a mission, a garage, a race, a business), as GTA draws one: brightest at its foot and
// fading away up into the sky, and fading out as the camera comes near, so a car pulled up on the marker never sits
// inside a coloured tube (a mission's column filled the whole view yellow). The ring on the ground stays.
import * as THREE from 'three';

// (off in a scene: the film's shots of the town had the light columns of every shop and mission standing in them)
export const markers = { off: false, night: 0 };
let _fade = null;
const _p = new THREE.Vector3(), _c = new THREE.Vector3();
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// a vertical alpha gradient over the column's height (a cylinder's uv.y runs 0 at its foot to 1 at its top)
function fadeTex() {
  if (_fade) return _fade;
  const c = document.createElement('canvas'); c.width = 1; c.height = 64;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 64);
  gr.addColorStop(0, '#000'); gr.addColorStop(0.5, '#262626'); gr.addColorStop(0.85, '#a0a0a0'); gr.addColorStop(1, '#fff');
  g.fillStyle = gr; g.fillRect(0, 0, 1, 64);
  return (_fade = new THREE.CanvasTexture(c));
}

/**
 * A marker's light column: geo an open cylinder standing on y = 0. Seen from closer than `near` metres (across the
 * ground) it is gone, from `far` and beyond at full `opacity`.
 */
export function markerBeam(geo, color, opacity, { near = 9, far = 32 } = {}) {
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, alphaMap: fadeTex(), blending: THREE.AdditiveBlending, depthWrite: false, forceSinglePass: true, side: THREE.DoubleSide, toneMapped: false });
  const m = new THREE.Mesh(geo, mat);
  m.name = 'marker_beam';
  m.onBeforeRender = (renderer, scene, cam) => {
    _p.setFromMatrixPosition(m.matrixWorld); _c.setFromMatrixPosition(cam.matrixWorld);
    mat.opacity = markers.off ? 0 : opacity * (0.45 + 0.55 * markers.night) * smooth(near, far, Math.hypot(_c.x - _p.x, _c.z - _p.z));   // (by day, before a bright wall or the sky, a column of glare)
  };
  return m;
}

// The ring on the ground under it: one thin line, a little glow inside it (it was a slab of colour half a metre to a metre and
// a half wide: a race's start had a whole junction painted blue)
let _ring = null;
function ringTex() {
  if (_ring) return _ring; const c = document.createElement('canvas'), n = c.width = c.height = 256, g = c.getContext('2d'), h = n / 2; g.fillStyle = '#000'; g.fillRect(0, 0, n, n);
  const gr = g.createRadialGradient(h, h, 0, h, h, h); for (const [at, v] of [[0, 0], [0.72, 0], [0.9, 14], [0.918, 34], [0.925, 230], [0.94, 230], [0.947, 34], [1, 0]]) gr.addColorStop(at, `rgb(${v},${v},${v})`); g.fillStyle = gr; g.fillRect(0, 0, n, n); _ring = new THREE.CanvasTexture(c); _ring.anisotropy = 8; return _ring;
}
/** r: how far out its line is (metres). */
export function markerRing(r, color, opacity = 0.75) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.15 * r, 2.15 * r).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, alphaMap: ringTex(), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.name = 'marker_ring'; m.onBeforeRender = () => { if (markers.off) { m.userData.o ??= m.material.opacity; m.material.opacity = 0; } else if (m.userData.o !== undefined) { if (m.material.opacity === 0) m.material.opacity = m.userData.o; m.userData.o = undefined; } }; return m;
}
