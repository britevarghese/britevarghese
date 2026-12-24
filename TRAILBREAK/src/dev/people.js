// The people, to look at up close (public/people.html): window.row([who, ...], { view, gap, mood, act, t, light }): drivers' ids or looks
// (game/Looks.js), side by side: 'full' on their feet, 'bust' their faces.
import * as THREE from 'three';
import { Figure } from '../render/People.js';
import { loadDriverAssets } from '../render/DriverAssets.js';
import { someone, genes, dice, MODELS } from '../game/Looks.js';

const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; document.body.append(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8fa0a6); const cam = new THREE.PerspectiveCamera(20, innerWidth / innerHeight, 0.05, 200), P = new THREE.PMREMGenerator(r);
// (a sky, a horizon and the ground, for eyes to shine with)
{ const E = new THREE.Scene(), c = document.createElement('canvas'); c.width = 4; c.height = 128; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, '#7fa6cf'); q.addColorStop(0.48, '#dfe8ec'); q.addColorStop(0.52, '#8b8066'); q.addColorStop(1, '#4d4432'); g.fillStyle = q; g.fillRect(0, 0, 4, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; E.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide }))); scene.environment = P.fromScene(E, 0.02).texture; scene.environmentIntensity = 0.45; }
scene.add(new THREE.HemisphereLight(0xcfe0f0, 0x6a5a48, 1.1)); const sun = new THREE.DirectionalLight(0xfff0dc, 3.1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.01; scene.add(sun, sun.target);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x77705f, roughness: 1 })); floor.receiveShadow = true; scene.add(floor);
let on = [];
window.row = async (who, { view = 'full', gap = null, act = 'stand', at = 0.5, face = null, light = [2.2, 3.2, 3.6], turn = 0.25, stance = 0.1, per = 99, speed = 0, gait = 0, from = null, fov = null } = {}) => {
  for (const f of on) { scene.remove(f.group); f.dispose(); } on = []; const bust = view === 'bust', g = gap ?? (bust ? 0.42 : 0.86), n = Math.min(per, who.length), rows = Math.ceil(who.length / n), t0 = performance.now(); let made = 0;
  for (const [i, w] of who.entries()) {
    const t = performance.now(), A = await loadDriverAssets(w), f = new Figure(A); made += performance.now() - t; f.pose({ turn: 0, look: 0, sway: 0.6 * (i % 2 ? 1 : -1), wave: 0, breath: 0, lid: 0, act, at, seat: 0, aim: 0 }, gait, speed, stance, at, 0, 10); { const F = Array.isArray(face) ? face[i % face.length] : face; if (F) for (const o of f.meshes) if (o.morphTargetInfluences) for (const [k, j] of Object.entries(o.morphTargetDictionary)) o.morphTargetInfluences[j] = F[k] || 0; }
    f.group.position.set((i % n - (n - 1) / 2) * g, bust ? -A.build.tall * 0 : 0, -Math.floor(i / n) * (bust ? 0 : 2.2)); f.group.rotation.y = turn; if (bust) f.group.position.y = -(A.build.tall - (A.build.crown || 0) + 0.06) - Math.floor(i / n) * 0.46; f.shadow(true); scene.add(f.group); on.push(f);
  }
  floor.visible = !bust; const h = bust ? 0.46 * rows : 2.05, W = n * g; sun.position.set(...light); Object.assign(sun.shadow.camera, { left: -W * 0.7, right: W * 0.7, top: 3, bottom: -3, near: 0.1, far: 30 }); sun.shadow.camera.updateProjectionMatrix();
  cam.fov = fov || 20; cam.updateProjectionMatrix(); const d = Math.max(h, W / cam.aspect) / 2 / Math.tan(cam.fov * Math.PI / 360) * 1.02, y = bust ? -0.23 * (rows - 1) : 0.92; if (from) { cam.position.set(...from.slice(0, 3)); cam.lookAt(...from.slice(3)); } else { cam.position.set(0, y + (bust ? 0 : 0.35), d); cam.lookAt(0, y, 0); } r.toneMappingExposure = 1.0;
  r.render(scene, cam); r.render(scene, cam); return { tris: r.info.render.triangles, calls: r.info.render.calls, programs: r.info.programs.length, made: +(made / who.length).toFixed(1), all: Math.round(performance.now() - t0) };
};
window.some = (map, n, job = null, seed = 'a') => { const d = dice(seed), J = ['ranger', 'mechanic', 'seller', 'traveller', 'villager', 'villager', 'sawyer'], not = new Set(), names = new Set(), out = []; for (let i = 0; i < n; i++) { const s = someone(map, job || J[i % J.length], null, d(), not, names); not.add(s.look.split('-')[0]); names.add(s.called); out.push(s); } return out; };
Object.assign(window, { genes, MODELS, scene, cam, r, THREE }); window.__ready = true;
