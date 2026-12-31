// Headlamps in haze and rain for Low, which has no pass over the picture to work the light in the air out (AirPass.js): before each lamp a soft veil turned to the camera, brightest at the glass, thinner outward,
// nothing at its edges, nothing down at the road. All of them one draw. Whose lamps, and how much there is in the air to be lit: AirView.js. (They were cones: seen from the front their sides cut into the road in
// hard lines, long grey wedges before every car, on the clearest night. In clear air a beam isn't seen, only what it falls on.)
import * as THREE from 'three';
const MAX = 6, LONG = 15, WIDE = 1.5;
export class BeamCones {
  constructor(scene) {
    const g = this.geo = new THREE.InstancedBufferGeometry(), c = new THREE.PlaneGeometry(2, 1, 6, 8).translate(0, 0.5, 0); g.index = c.index; g.setAttribute('position', c.attributes.position); g.setAttribute('aP', (this.P = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage))); g.setAttribute('aD', (this.D = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage))); g.instanceCount = 0;
    const m = this.mat = new THREE.ShaderMaterial({ name: 'beamCones', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, uniforms: { uK: { value: 0 } },
      vertexShader: `attribute vec4 aP; attribute vec3 aD; varying float vT, vS, vK, vH, vD;
        void main() { vec3 f = normalize(aD), o = (modelMatrix * vec4(aP.xyz, 1.0)).xyz + f * position.y * ${LONG.toFixed(1)}, to = cameraPosition - o, w = cross(f, normalize(to)); float l = length(w); vT = position.y; vS = position.x; vec3 q = o + w / max(l, 1e-3) * position.x * (0.1 + ${WIDE.toFixed(1)} * position.y); vH = q.y - (aP.y - 0.68); vK = aP.w * smoothstep(0.03, 0.3, l); vec4 mv = viewMatrix * vec4(q, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uK; varying float vT, vS, vK, vH, vD;
        void main() { float a = exp(-vS * vS * 5.0) * (1.0 - vS * vS) * pow(1.0 - vT, 1.8) / (1.0 + vT * 5.0) * smoothstep(0.0, 0.55, vH) * smoothstep(0.8, 4.0, vD); gl_FragColor = vec4(vec3(1.0, 0.93, 0.8) * a * vK * uK, 1.0); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.name = 'beamCones'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.visible = false; scene.add(this.mesh);
  }
  // v: AirView's air: lamps (x, y, z, dx, dy, dz, k each), n of them, beam: how much the air shows
  update(v, on) {
    const thick = (v.beam || 0) - 0.02, n = on && thick > 0 ? Math.min(MAX, v.n) : 0; if (!(this.mesh.visible = n > 0)) return; const L = v.lamps, P = this.P.array, D = this.D.array, ox = Math.round(L[0]), oz = Math.round(L[2]); this.mesh.position.set(ox, 0, oz); this.mesh.updateMatrixWorld();
    for (let i = 0; i < n; i++) { const q = i * 7; P[i * 4] = L[q] - ox; P[i * 4 + 1] = L[q + 1]; P[i * 4 + 2] = L[q + 2] - oz; P[i * 4 + 3] = L[q + 6]; D[i * 3] = L[q + 3]; D[i * 3 + 1] = L[q + 4]; D[i * 3 + 2] = L[q + 5]; }
    this.geo.instanceCount = n; this.P.needsUpdate = this.D.needsUpdate = true; this.mat.uniforms.uK.value = Math.min(0.5, thick * 4.5);
  }
}
