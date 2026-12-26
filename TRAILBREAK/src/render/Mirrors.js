// A car's mirrors: the rear-view mirror and the door mirrors show what is behind. On the player's own car each is a flat
// glass whose picture a camera draws: from where the eye looking at it (the camera's, whichever view) would be reflected
// behind the glass, through the glass's own rectangle (an off-axis frustum fitted to it, so the whole picture lands on
// the glass, and its near plane on the glass: nothing behind the mirror shows in it). The glass is the shape of the car's
// own, point by point (tools/mirrorglass.cjs), and bowed a little, as real ones are: it shows a width of road and not a
// slit of it. The pictures are small and drawn one mirror a frame in turn (a mirror's view changes slowly), and only for a
// glass big enough on the screen to show it. On low graphics too: there each is drawn into a corner of the screen before the
// frame is and copied from it, so the shaders are the ones the frame itself is drawn with (into a picture of its own every
// one of them would have to be built a second time, on the road: a freeze of seconds on Windows).
// A glass too small for that (a car seen from farther off), or on another player's car, is polished
// metal giving back the world's reflections (the sky's, or the probe's round the player's car, render/Probe.js): a
// mirror seen from a few metres off, not a dark pane.
import * as THREE from 'three';

const _e = new THREE.Vector3(), _c = new THREE.Vector3(), _n = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3();
const _pa = new THREE.Vector3(), _pb = new THREE.Vector3(), _pc = new THREE.Vector3(), _m = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0), _size = new THREE.Vector2(), _view = new THREE.Vector4();
/** How tall on the screen (px) a glass must look for its picture to be drawn. */
const PICTURE_PX = 22;
let GLASS = null;
/** The polished glass every mirror shows while it has no picture drawn (shared). */
/** How a picture copied off the screen is shown: as it was there (toned and in the screen's own colours already). */
const COPIED = { vertexShader: 'varying vec2 vUv;\n#include <common>\n#include <logdepthbuf_pars_vertex>\nvoid main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);\n#include <logdepthbuf_vertex>\n}', fragmentShader: 'uniform sampler2D map; varying vec2 vUv;\n#include <logdepthbuf_pars_fragment>\nvoid main() {\n#include <logdepthbuf_fragment>\ngl_FragColor = vec4(texture2D(map, vUv).rgb * vec3(0.92, 0.93, 0.94), 1.0); }' };
const glass = () => (GLASS ||= new THREE.MeshStandardMaterial({ color: 0xc4c7ca, metalness: 1, roughness: 0.05, envMapIntensity: 1.1 }));

export class Mirror {
  /** w, h: the glass's size (m); res: its picture's [width, height] in pixels (none: polished glass only); round: a
   * round glass, w across. rim: points on the glass's own rim (in the frame aim() places it in): its shape, w and h then its
   * extent; bow: how round it is bowed (its radius, m; none: flat); past: its picture starts this far behind it (m: a door
   * mirror's a hand's breadth, or the model's own glass, standing a little askew of the one the picture is for, comes out before it and covers
   * half of it; the rear-view mirror's past the car's tail, seats and all). */
  constructor(w, h, res, round = false, { rim = null, bow = 0, past = 0 } = {}) {
    this.w = w; this.h = h; this.rim = rim; this.bow = bow; this.past = past; this.res = res;
    this.rt = res ? new THREE.WebGLRenderTarget(res[0], res[1], { type: THREE.HalfFloatType, samples: 4 }) : null;
    this.cam = new THREE.PerspectiveCamera();
    // (seen from behind the glass, the camera's left is the glass's right: the picture goes on turned round)
    const g = round ? new THREE.CircleGeometry(w / 2, 28).scale(1, h / w, 1) : new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
    this.pic = this.rt ? new THREE.MeshBasicMaterial({ color: 0xd2d4d6, map: this.rt.texture }) : null;
    this.mesh = new THREE.Mesh(g, glass());
    // (no way back to this from the mesh, in its userData say: three.js copies that as JSON when a model is cloned, as
    // the showroom's floor does for the car's reflection, and a way round back to the mesh stopped it there)
    this.at = -1;                        // (when its picture was last drawn, in Mirrors' frames; -1 while it shows none)
  }

  /** The picture as copied off the screen (low graphics): its texture and what shows it. */
  get copied() {
    if (this._copied || !this.res) return this._copied;
    const t = new THREE.FramebufferTexture(this.res[0], this.res[1]); t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
    return (this._copied = new THREE.ShaderMaterial({ ...COPIED, uniforms: { map: { value: t } }, toneMapped: false, fog: false }));
  }

  /** Show its picture (copied: the one off the screen), or the polished glass (the one it had: the probe gives the player's car's a copy of its own). */
  show(pic, copied = false) {
    const m = this.mesh, to = pic && (copied ? this.copied : this.pic), own = m.material === this.pic || m.material === this._copied;
    if (to && m.material !== to) { if (!own) this.plain = m.material; m.material = to; }
    if (!pic) { this.at = -1; if (own && m.material) m.material = this.plain || glass(); }
  }

  /** How tall the glass looks from a camera on a screen h px high (px): 0 if the camera sees its back, or it is off the
   * screen. */
  seen(camera, h) {
    const W = this.mesh.matrixWorld;
    _c.setFromMatrixPosition(W); _n.setFromMatrixColumn(W, 2).normalize();
    const to = _e.copy(camera.position).sub(_c), d = to.length();
    if (to.dot(_n) <= 0.01 * d || d < 0.05) return 0;
    _x.copy(_c).project(camera);
    const px = Math.max(this.w, this.h) / d / Math.tan(camera.fov * Math.PI / 360) * h / 2, mx = 1 + px / h * 2;
    return _x.z < 1 && Math.abs(_x.x) < mx && Math.abs(_x.y) < mx ? px : 0;
  }

  /**
   * Place it in its parent's frame: the glass's middle at c, facing between the eye and the way it should look
   * (`look`: the direction it shows, from the glass), as a driver sets a mirror.
   */
  aim(c, eye, look) {
    const toEye = _e.subVectors(eye, c).normalize(), n = _n.copy(look).normalize().add(toEye).normalize();
    _x.crossVectors(UP, n).normalize(); _y.crossVectors(n, _x);
    this.mesh.position.copy(c).addScaledVector(n, 0.012);
    this.mesh.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, n));
    if (this.rim) this.shape(eye);
  }

  /**
   * The glass in its own shape: the rim's points where the model has them, each showing what the driver sees through it of
   * the plane the picture is drawn for (the one the driver set the mirror to: the model's own glass faces where its maker left it).
   */
  shape(eye) {
    const m = this.mesh, back = m.quaternion.clone().invert(), E = new THREE.Vector3(), P = this.rim.map((p) => new THREE.Vector3(...p));
    const on = (p) => { const k = E.z / (E.z - p.z); return [E.x + (p.x - E.x) * k, E.y + (p.y - E.y) * k]; };
    let L, S;
    // (the plane's middle moved to where the glass's is, as the driver sees it)
    for (let i = 0; i < 2; i++) {
      E.copy(eye).sub(m.position).applyQuaternion(back); L = P.map((p) => p.clone().sub(m.position).applyQuaternion(back)); S = L.map(on);
      const lo = [0, 1].map((k) => Math.min(...S.map((p) => p[k]))), hi = [0, 1].map((k) => Math.max(...S.map((p) => p[k])));
      this.w = hi[0] - lo[0]; this.h = hi[1] - lo[1];
      if (i === 0) m.position.add(new THREE.Vector3((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, 0).applyQuaternion(m.quaternion));
    }
    const mid = L.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(L.length), all = [mid, ...L], uv = all.flatMap((p) => { const [x, y] = on(p); return [0.5 - x / this.w, 0.5 + y / this.h]; }), n = L.length;
    // (turned to face the driver, whichever way round the rim was given)
    let turn = 0; for (let i = 0; i < n; i++) { const a = S[i], b = S[(i + 1) % n]; turn += a[0] * b[1] - b[0] * a[1]; }
    const ix = []; for (let i = 0; i < n; i++) { const a = 1 + i, b = 1 + (i + 1) % n; ix.push(0, turn > 0 ? a : b, turn > 0 ? b : a); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(all.flatMap((p) => p.toArray()), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    m.geometry.dispose(); m.geometry = g;
  }

  /** Draw its picture for an eye at (world) eyePos; copied: in a corner of the screen, and copied from there; far: how far it shows (m). */
  draw(renderer, scene, eyePos, copied = false, far = 800) {
    if (!this.rt) return false;
    const m = this.mesh;
    m.updateWorldMatrix(true, false);
    const W = m.matrixWorld;
    _c.setFromMatrixPosition(W);
    _x.setFromMatrixColumn(W, 0).normalize(); _y.setFromMatrixColumn(W, 1).normalize(); _n.setFromMatrixColumn(W, 2).normalize();
    const d0 = _e.copy(eyePos).sub(_c).dot(_n);
    if (d0 <= 0.01) return false;                                       // (the eye behind the glass: it shows nothing)
    // the eye reflected behind the glass, and the glass's corners as it sees them (its left is the glass's right)
    const pe = _e.copy(eyePos).addScaledVector(_n, -2 * d0);
    // (a bowed glass has it nearer behind it, and shows the wider for that: 1 / image = 1 / eye + 2 / radius)
    if (this.bow > 0) { const d = pe.distanceTo(_c); pe.sub(_c).multiplyScalar(1 / (1 + 2 * d / this.bow)).add(_c); }
    const hw = this.w / 2, hh = this.h / 2;
    _pa.copy(_c).addScaledVector(_x, hw).addScaledVector(_y, -hh);
    _pb.copy(_c).addScaledVector(_x, -hw).addScaledVector(_y, -hh);
    _pc.copy(_c).addScaledVector(_x, hw).addScaledVector(_y, hh);
    const vr = _x.clone().negate(), vu = _y, vn = _n.clone().negate();      // (vn: from the glass toward that eye)
    const va = _pa.sub(pe), vb = _pb.sub(pe), vc = _pc.sub(pe);
    const d = -va.dot(vn), near = Math.max(0.01, d) + this.past, k = near / d;
    const cam = this.cam;
    cam.position.copy(pe);
    cam.quaternion.setFromRotationMatrix(_m.makeBasis(vr, vu, vn));
    cam.updateMatrixWorld(true);
    cam.projectionMatrix.makePerspective(vr.dot(va) * k, vr.dot(vb) * k, vu.dot(vc) * k, vu.dot(va) * k, near, far, cam.coordinateSystem, cam._reversedDepth = renderer.capabilities.reversedDepthBuffer);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    const target = renderer.getRenderTarget(), shadows = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    m.visible = false;
    if (copied) {
      const pr = renderer.getPixelRatio(), W2 = this.res[0], H2 = this.res[1], tex = this.copied.uniforms.map.value;
      renderer.setRenderTarget(null);
      renderer.getViewport(_view);
      renderer.setViewport(0, 0, W2 / pr, H2 / pr); renderer.setScissor(0, 0, W2 / pr, H2 / pr); renderer.setScissorTest(true);
      renderer.clear();
      renderer.render(scene, cam);
      renderer.copyFramebufferToTexture(tex);
      renderer.setScissorTest(false); renderer.setViewport(_view);
    } else {
      renderer.setRenderTarget(this.rt);
      renderer.clear();
      renderer.render(scene, cam);
    }
    renderer.setRenderTarget(target);
    renderer.shadowMap.autoUpdate = shadows;
    m.visible = true;
    return true;
  }

  dispose() { this.rt?.dispose(); this.mesh.geometry.dispose(); this.pic?.dispose(); if (this._copied) { this._copied.uniforms.map.value.dispose(); this._copied.dispose(); } }
}

/** A car's mirrors, their pictures drawn in turn: one a frame (every frame on high graphics, every other on medium). */
export class Mirrors {
  constructor(list) { this.list = list; this.k = 0; this.t = 0; this.want = []; }

  /**
   * For a camera (the eye looking at them): the glasses big enough on the screen get their pictures, the rest polished
   * glass. every: draw a picture each `every` frames (0: none, polished glass only); hide: things left out of the
   * pictures while they are drawn (the grass: too small to see in them); around(on): called before (true) and after
   * (false) a picture is drawn (the trees as their cards in it). copied: drawn on the screen and copied (low graphics); far:
   * how far they show (m); car(part): the player's own car made ready for a picture ('none': not in it, the rear-view mirror's;
   * 'flank': its outside, a door mirror's), and as it was again (null).
   */
  update(renderer, scene, camera, every = 1, hide = [], around = null, { copied = false, far = 800, car = null } = {}) {
    if (!this.list.length) return;
    this.t++;
    const h = renderer.getDrawingBufferSize(_size).y, want = this.want;
    want.length = 0;
    // (where they and the eye are now: as the last frame left them they were half a metre behind the driver at 110 km/h, out of
    // sight, and showed nothing but when the car stood)
    camera.updateMatrixWorld();
    for (const m of this.list) {
      m.mesh.updateWorldMatrix(true, false);
      if (every > 0 && (m.px = m.seen(camera, h)) >= PICTURE_PX) want.push(m);
      else m.show(false);
    }
    if (!want.length) return;
    // (one come into view with no picture yet is drawn at once, so none shows the glass and then its picture; then one
    // a frame in turn)
    // (one drawn on the screen's corner needs the room there)
    if (copied) { const s = renderer.getDrawingBufferSize(_size); if (want.some((m) => m.res[0] > s.x || m.res[1] > s.y)) { for (const m of want) m.show(false); return; } }
    // (a change of graphics: the picture of the other kind is an old one)
    if (copied !== this.copied) { this.copied = copied; for (const m of this.list) m.at = -1; }
    let draw = want.filter((m) => m.at < 0);
    // (the largest on the screen every other time: it is the one looked at; the others in turn)
    if (!draw.length && this.t % every === 0) {
      const k = this.k++, first = want.reduce((a, m) => (m.px > a.px ? m : a), want[0]), rest = want.filter((m) => m !== first);
      draw = [k % 2 === 0 || !rest.length ? first : rest[(k >> 1) % rest.length]];
    }
    if (!draw.length) return;
    const was = hide.map((o) => o.visible);
    hide.forEach((o) => { o.visible = false; });
    around?.(true);
    for (const m of draw) {
      car?.(m.past > 0 ? 'none' : 'flank');
      if (m.draw(renderer, scene, camera.position, copied, far)) { m.at = this.t; m.show(true, copied); } else m.show(false);
    }
    car?.(null); around?.(false);
    hide.forEach((o, i) => { o.visible = was[i]; });
  }

  dispose() { for (const m of this.list) { m.mesh.removeFromParent(); m.dispose(); } this.list = []; }
}
