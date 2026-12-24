// The trees, to look at up close (public/trees.html): window.row([names], { gap, h, from, look, sun, fov }): each as its model is drawn
// near by, h m tall, side by side, on grass, a truck's length of post beside them for size.
import * as THREE from 'three';
import { loadTrees, treeMaterial } from '../render/Vegetation.js';

const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; document.body.append(r.domElement);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 600), P = new THREE.PMREMGenerator(r);
{ const E = new THREE.Scene(), c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, '#4f86c6'); q.addColorStop(0.46, '#cfe0ea'); q.addColorStop(0.52, '#9aa58c'); q.addColorStop(1, '#4b5236'); g.fillStyle = q; g.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping; scene.background = t; E.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide }))); scene.environment = P.fromScene(E, 0.02).texture; scene.environmentIntensity = 0.75; }
const sun = new THREE.DirectionalLight(0xfff0dc, 3.6); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; scene.add(sun, sun.target);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x5a6a35, roughness: 1 })); floor.receiveShadow = true; scene.add(floor);
const U = { uTime: { value: 0 }, uSunDirW: { value: new THREE.Vector3() }, uSunColor: { value: new THREE.Color(3.6, 3.3, 2.9) }, uLod: { value: new THREE.Vector2() } };
let on = [];
window.row = async (names, { gap = 14, h = 14, from = null, look = null, light = [0.5, 0.8, 0.55], fov = 30, turn = 0.4 } = {}) => {
  for (const o of on) scene.remove(o); on = []; const T = await loadTrees({ kinds: [...new Set(names)] }); let tris = 0;
  for (const [i, n] of names.entries()) { const g = new THREE.Group(); for (const gr of T[n].groups) { const m = new THREE.Mesh(gr.geometry, treeMaterial(gr, U, T[n].radius)); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: gr.map, alphaTest: gr.kind === 'leaf' ? 0.35 : 0 }); g.add(m); tris += gr.geometry.index.count / 3; } const H = Array.isArray(h) ? h[i] : h; g.scale.setScalar(H); g.rotation.y = turn; g.position.x = (i - (names.length - 1) / 2) * gap; scene.add(g); on.push(g); }
  const W = names.length * gap, H = Math.max(...[].concat(h)); U.uSunDirW.value.set(...light).normalize(); sun.position.copy(U.uSunDirW.value).multiplyScalar(120); Object.assign(sun.shadow.camera, { left: -W * 0.75, right: W * 0.75, top: H * 1.2, bottom: -H, near: 1, far: 300 }); sun.shadow.camera.updateProjectionMatrix();
  cam.fov = fov; cam.updateProjectionMatrix(); const d = Math.max(H * 1.15, W / cam.aspect) / 2 / Math.tan(fov * Math.PI / 360); cam.position.set(...(from || [0, 1.8, d + 4])); cam.lookAt(...(look || [0, H * 0.5, 0])); r.toneMappingExposure = 0.9; r.render(scene, cam); r.render(scene, cam); return { tris };
};
Object.assign(window, { scene, cam, r, THREE }); window.__ready = true;
