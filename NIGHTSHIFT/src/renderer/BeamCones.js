// Headlamps in haze and rain for Low, which has no pass over the picture to work the light in the air out (AirPass.js): a soft cone before each lamp, brightest at the glass, thinner outward, and thin at its rim where
// one looks through less of it. All of them one draw. Whose lamps, and how much there is in the air to be lit: AirView.js.
import * as THREE from 'three';
const MAX = 6, LONG = 17, WIDE = 3.1;
export class BeamCones {
  constructor(scene) {
    const g = this.geo = new THREE.InstancedBufferGeometry(), c = new THREE.CylinderGeometry(1, 0.03, 1, 20, 6, true).translate(0, 0.5, 0); g.index = c.index; g.setAttribute('position', c.attributes.position); g.setAttribute('normal', c.attributes.normal); g.setAttribute('aP', (this.P = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage))); g.setAttribute('aD', (this.D = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage))); g.instanceCount = 0;
    const m = this.mat = new THREE.ShaderMaterial({ name: 'beamCones', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, uniforms: { uK: { value: 0 } },
      vertexShader: `attribute vec4 aP; attribute vec3 aD; varying float vT, vK; varying vec3 vN, vV;
        void main() { vec3 f = normalize(aD), r = normalize(cross(vec3(0.0, 1.0, 0.0), f)), u = cross(f, r); vT = position.y; vK = aP.w; vec3 q = (r * position.x + u * position.z) * ${WIDE.toFixed(1)} + f * position.y * ${LONG.toFixed(1)}; vec3 n = r * normal.x + u * normal.z; vec4 mv = viewMatrix * vec4((modelMatrix * vec4(aP.xyz + q, 1.0)).xyz, 1.0); vN = normalize(mat3(viewMatrix) * n); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uK; varying float vT, vK; varying vec3 vN, vV;
        void main() { float d = length(vV), e = abs(dot(normalize(vN), vV / d)), a = pow(e, 1.7) * pow(1.0 - vT, 2.2) * smoothstep(0.0, 0.02, vT) * smoothstep(1.0, 5.0, d); gl_FragColor = vec4(vec3(1.0, 0.93, 0.8) * a * vK * uK, 1.0); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.name = 'beamCones'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.visible = false; scene.add(this.mesh);
  }
  // v: AirView's air: lamps (x, y, z, dx, dy, dz, k each), n of them, beam: how much the air shows
  update(v, on) {
    const n = on ? Math.min(MAX, v.n) : 0; if (!(this.mesh.visible = n > 0 && v.beam > 0)) return; const L = v.lamps, P = this.P.array, D = this.D.array, ox = Math.round(L[0]), oz = Math.round(L[2]); this.mesh.position.set(ox, 0, oz); this.mesh.updateMatrixWorld();
    for (let i = 0; i < n; i++) { const q = i * 7; P[i * 4] = L[q] - ox; P[i * 4 + 1] = L[q + 1]; P[i * 4 + 2] = L[q + 2] - oz; P[i * 4 + 3] = L[q + 6]; D[i * 3] = L[q + 3]; D[i * 3 + 1] = L[q + 4]; D[i * 3 + 2] = L[q + 5]; }
    this.geo.instanceCount = n; this.P.needsUpdate = this.D.needsUpdate = true; this.mat.uniforms.uK.value = Math.min(0.5, 0.06 + v.beam * 3.2);
  }
}
