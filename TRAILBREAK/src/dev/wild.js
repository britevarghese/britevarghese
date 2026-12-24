// The animals on a bare floor, to look at (public/wild.html): window.show([[kind, state, x, z, yaw, scale, level, tint], ...], camera).
import * as THREE from 'three';
import { WildView } from '../render/WildView.js';
import { REST } from '../game/wild/Body.js';

const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; document.querySelector('#app').append(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xaab6b0); const cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.05, 200);
scene.add(new THREE.HemisphereLight(0xcfe0f0, 0x5a4a38, 1.5)); const sun = new THREE.DirectionalLight(0xfff0dc, 3); sun.position.set(6, 12, 5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, far: 40 }); scene.add(sun);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8c7a5c, roughness: 1 })); floor.receiveShadow = true; scene.add(floor);
const view = new WildView(scene), M = new Float32Array(384);
window.show = async (list, { at = [0, 0.8, 0], from = [5, 1.8, 0], fov = 30 } = {}) => {
  await view.load([...new Set(list.map((q) => q[0]))]); view.begin();
  for (const [kind, state, x = 0, z = 0, yaw = 0, k = 1, level = 0, tint = [1, 1, 1, 0]] of list) { const s = { ...REST, ...state, trunk: { ...REST.trunk, ...(state.trunk || {}) } }; view.rig(kind).pose(s, M); view.add(kind, M, x, 0, z, yaw, k, level, tint); }
  view.end(); cam.fov = fov; cam.updateProjectionMatrix(); cam.position.set(...from); cam.lookAt(...at); r.render(scene, cam); return r.info.render.triangles;
};
window.view = view; window.__ready = true;
