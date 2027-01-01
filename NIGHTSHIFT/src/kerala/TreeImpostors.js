// Trees at a distance as pictures of the real ones. The tree models (the coconut palm, the broadleaf, the banana) are
// only drawn close to the camera: they are thousands of triangles each. Past that stood hand-made plants of green
// cards, and further off green lumps - and that is most of the trees in any view. Now each kind is photographed as the
// game loads, from eight sides, into an atlas (its colour, and which way its leaves face), and from there out to the
// haze a tree is one upright picture turned to the camera: the side nearest to where it is seen from, dissolving into
// the next as you go round it, lit by the sun of the moment through the leaves' own directions. Two triangles a tree.
import * as THREE from 'three';

const VIEWS = 8;
// the noise both sides of a change-over are cut by, so each pixel is one or the other (never half of both)
export const DITHER = `float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }`;

// the crown's own shade: leaves deep inside it see little of the sky. (centre, and half its size; 0 at the middle)
export const CROWN_AO = `float crownAO(vec3 p, vec3 c, vec3 e) { float d = length((p - c) / e); return mix(0.42, 1.0, smoothstep(0.25, 0.95, d)) * mix(0.78, 1.0, smoothstep(-0.9, 0.5, (p.y - c.y) / e.y)); }`;
// How leaves take the light: thin and waxy, they shine less than a wall does (the sun's sheen on a palm's fronds came
// out chalk white), and the sun behind one comes through it yellow-green (the fronds away from the sun were black).
// Put after three's own sums; lf: 0 (bark) to 1 (leaf)
export const LEAF_SHEEN = '#include <lights_physical_fragment>\n material.specularColor *= 0.3; material.specularColorBlended *= 0.3; material.specularF90 = 0.35;';
export const LEAF_LIGHT = `#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS > 0
    { float thru = max(0.0, dot(-normal, directLight.direction)), graze = 1.0 - abs(dot(normal, directLight.direction)), glow = pow(clamp(dot(-geometryViewDir, directLight.direction), 0.0, 1.0), 4.0);   /* (looked at against the sun a leaf glows) */
      reflectedLight.directDiffuse += lf * directLight.color * RECIPROCAL_PI * (0.62 * thru + 0.16 * graze + 0.75 * glow) * diffuseColor.rgb * vec3(1.25, 1.35, 0.5); }
  #endif
  reflectedLight.indirectDiffuse *= 1.0 + 0.35 * lf;`;

const bakeMat = (mode, src, crown) => new THREE.ShaderMaterial({
  side: THREE.DoubleSide, toneMapped: false,
  defines: { ...(src.map ? { MAP: '' } : {}), ...(src.vertexColors ? { VCOL: '' } : {}), MODE: mode },
  uniforms: { map: { value: src.map || null }, col: { value: src.color || new THREE.Color(1, 1, 1) }, cut: { value: src.map ? src.alphaTest || 0 : 0 }, leaf: { value: src.alphaTest > 0 ? 1 : 0 }, cc: { value: crown.c }, ce: { value: crown.e } },
  vertexShader: `varying vec2 vUv; varying vec3 vP, vN;
    #ifdef VCOL
      attribute vec3 color; varying vec3 vC;
    #endif
    void main() { vUv = uv; vP = position; vN = normal;
    #ifdef VCOL
      vC = color;
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D map; uniform vec3 col, cc, ce; uniform float cut, leaf; varying vec2 vUv; varying vec3 vP, vN;
    #ifdef VCOL
      varying vec3 vC;
    #endif
    ${CROWN_AO}
    void main() {
      vec4 t = vec4(1.0);
      #ifdef MAP
        t = texture2D(map, vUv);
      #endif
      if (t.a < cut) discard;
      vec3 c = t.rgb * col;
      #ifdef VCOL
        c *= vC;
      #endif
      #if MODE == 0
        c *= leaf > 0.5 ? crownAO(vP, cc, ce) : 0.85;
        gl_FragColor = vec4(sqrt(max(c, 0.0)), 1.0);
      #else
        vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
        if (leaf > 0.5) n = normalize(mix(n, normalize((vP - cc) / ce + vec3(0.0, 0.25, 0.0)), 0.75));
        gl_FragColor = vec4(n * 0.5 + 0.5, 1.0);
      #endif
    }`,
});

// a model's crown (its leaves' box) and its whole size
export function measure(parts) {
  const all = new THREE.Box3(), crown = new THREE.Box3();
  for (const p of parts) { p.geometry.computeBoundingBox(); all.union(p.geometry.boundingBox); if (p.material.alphaTest > 0) crown.union(p.geometry.boundingBox); }
  const k = crown.isEmpty() ? all : crown;
  return { all, crown: { c: k.getCenter(new THREE.Vector3()), e: k.getSize(new THREE.Vector3()).multiplyScalar(0.5).max(new THREE.Vector3(0.2, 0.2, 0.2)) } };
}

export class TreeImpostors {
  // U: the trees' shared uniforms (uCam, uM, uR, uFar); size: pixels a picture
  constructor(U, size = 256) { this.U = U; this.size = size; this.rows = []; this.mats = {}; }

  // kinds: [{ key, parts: [{ geometry, material }] }], each a row of the atlas
  bake(renderer, kinds) {
    const S = this.size, W = S * VIEWS, H = S * kinds.length;
    const rt = (type) => { const t = new THREE.WebGLRenderTarget(W, H, { samples: 4, type, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); t.texture.anisotropy = 4; return t; };
    this.colour?.dispose(); this.normal?.dispose();
    this.colour = rt(THREE.UnsignedByteType); this.normal = rt(THREE.UnsignedByteType); this.H = kinds.length;
    const target = renderer.getRenderTarget(), auto = renderer.autoClear, cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha();
    const sm = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false;
    renderer.autoClear = false;
    const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    for (const [mode, t] of [[0, this.colour], [1, this.normal]]) {
      renderer.setRenderTarget(t);
      // (what lies between the leaves is leaf-coloured, only transparent: it is what the smaller copies mix in at an edge)
      if (mode) renderer.setClearColor(new THREE.Color(0.5, 0.75, 0.5), 0); else renderer.setClearColor(new THREE.Color(0.3, 0.36, 0.2), 0);
      t.viewport.set(0, 0, W, H); t.scissorTest = false; renderer.clear();
      kinds.forEach((K, row) => {
        const M = measure(K.parts), b = M.all;
        // (the picture's width: the furthest any part is from the stem, whichever side it is seen from)
        let r = 0; for (const p of K.parts) { const P = p.geometry.attributes.position; for (let i = 0; i < P.count; i += 3) r = Math.max(r, P.getX(i) ** 2 + P.getZ(i) ** 2); }
        r = Math.sqrt(r) * 1.02; const y0 = Math.min(0, b.min.y), y1 = b.max.y * 1.01;
        if (!mode) this.rows[row] = { key: K.key, r, y0, y1, row };
        const mats = [], g = new THREE.Group();
        for (const p of K.parts) { const m = bakeMat(mode, p.material, M.crown); mats.push(m); g.add(new THREE.Mesh(p.geometry, m)); }
        g.traverse((o) => { o.frustumCulled = false; }); scene.add(g);
        const h = (y1 - y0) / 2; cam.left = -r; cam.right = r; cam.top = h; cam.bottom = -h; cam.updateProjectionMatrix();
        for (let v = 0; v < VIEWS; v++) {
          const a = v / VIEWS * Math.PI * 2;
          cam.position.set(Math.sin(a) * 40, (y0 + y1) / 2, Math.cos(a) * 40); cam.lookAt(0, (y0 + y1) / 2, 0); cam.updateMatrixWorld();
          t.viewport.set(v * S, row * S, S, S);
          if (row === kinds.length - 1 && v === VIEWS - 1) t.texture.generateMipmaps = true;
          renderer.setRenderTarget(t); renderer.render(scene, cam);
        }
        scene.remove(g); for (const m of mats) m.dispose();
      });
      t.viewport.set(0, 0, W, H);
    }
    renderer.setRenderTarget(target); renderer.autoClear = auto; renderer.setClearColor(cc, ca); renderer.shadowMap.enabled = sm;
    this.ready = true;
  }

  // the picture's card for a kind: x across (-1..1 of its width), y up it, and its row in the atlas
  geometry(key) {
    const R = this.rows.find((q) => q.key === key); if (!R) return null;
    if (R.geo) return R.geo;
    const g = R.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-R.r, R.y0, 0, R.r, R.y0, 0, R.r, R.y1, 0, -R.r, R.y1, 0], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setAttribute('aRow', new THREE.Float32BufferAttribute([R.row, R.row, R.row, R.row], 1));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, (R.y0 + R.y1) / 2, 0), Math.hypot(R.r, (R.y1 - R.y0) / 2) * 1.2);
    return g;
  }

  // 'mid': from the real model out to uR (each plant); 'far': beyond, to uFar (a tile's share of them)
  material(mode) {
    if (this.mats[mode]) return this.mats[mode];
    const m = this.mats[mode] = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1, metalness: 0 });   // (as the models are lit, the sky's light included)
    const U = this.U, self = this;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uCam: U.uCam, uM: U.uM, uR: U.uR, uFar: U.uFar, tCol: { get value() { return self.colour?.texture; } }, tNor: { get value() { return self.normal?.texture; } }, uRows: { get value() { return self.H; } }, uCell: { value: self.size } });
      sh.vertexShader = `uniform vec3 uCam; uniform float uM, uR, uFar; attribute float aRow; varying vec2 vI; varying float vRow, vView, vNear, vFarK; varying vec2 vYaw;\n` + sh.vertexShader
        .replace('#include <project_vertex>', `
          mat4 iM = modelMatrix * instanceMatrix;
          vec3 ip = iM[3].xyz; float dd = distance(ip.xz, uCam.xz);
          vec3 to = cameraPosition - ip; float tl = max(length(to.xz), 0.01); vec2 td = to.xz / tl;
          vec3 ax = iM[0].xyz; float sx = length(ax), sy = length(iM[1].xyz);
          vYaw = vec2(ax.x, -ax.z) / max(length(ax.xz), 1e-4);                       // (cos, sin) of its turn
          vec2 lo = vec2(td.x * vYaw.x - td.y * vYaw.y, td.x * vYaw.y + td.y * vYaw.x);   // the camera's side of it, in its own frame
          vView = atan(lo.x, lo.y) / 6.2831853 * ${VIEWS}.0 + ${VIEWS}.0;
          vI = uv; vRow = aRow;
          vNear = ${mode === 'mid' ? '(dd - uM) / 9.0 + 0.5' : '(dd - uR) / 30.0 + 0.5'}; vFarK = ${mode === 'mid' ? '(uR - dd) / 30.0 + 0.5' : '1.0'};
          vec3 wp = ip + vec3(td.y, 0.0, -td.x) * (position.x * sx) + vec3(iM[1].xyz) * position.y;
          ${mode === 'mid' ? 'if (dd < uM - 6.0 || dd > uR + 16.0) wp = ip;' : 'if (dd < uR - 16.0 || dd > uFar) wp = ip;'}
          vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
          gl_Position = projectionMatrix * mvPosition;`)
        .replace('#include <worldpos_vertex>', '#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0\n vec4 worldPosition = vec4(wp, 1.0);\n#endif');
      sh.fragmentShader = `uniform sampler2D tCol, tNor; uniform float uRows, uCell; varying vec2 vI; varying float vRow, vView, vNear, vFarK; varying vec2 vYaw;\n${DITHER}\nvec2 gCell;\n` + sh.fragmentShader
        .replace('#include <map_fragment>', `
          float dn = ign(gl_FragCoord.xy);
          if (vNear < dn || vFarK < 1.0 - dn) discard;
          { float v0 = floor(vView), f = vView - v0; float k = f > 0.35 + 0.3 * fract(dn * 7.13) ? v0 + 1.0 : v0; k = mod(k, ${VIEWS}.0);
            gCell = (vec2(k, vRow) + clamp(vI, 0.004, 0.996)) / vec2(${VIEWS}.0, uRows); }
          vec2 ts = vI * uCell; vec2 gx = dFdx(ts), gy = dFdy(ts);
          vec4 tc = textureGrad(tCol, gCell, dFdx(vI) / vec2(${VIEWS}.0, uRows), dFdy(vI) / vec2(${VIEWS}.0, uRows));
          // (its smaller copies thin out as they average: made up for, or a palm's crown is gone at 200 m)
          float ml = max(0.0, 0.5 * log2(max(max(dot(gx, gx), dot(gy, gy)), 1e-8))); tc.a *= 1.0 + ml * 0.34;
          if (tc.a < 0.45) discard;
          diffuseColor.rgb *= tc.rgb * tc.rgb;`)
        .replace('#include <normal_fragment_begin>', `
          vec3 nm = textureGrad(tNor, gCell, dFdx(vI) / vec2(${VIEWS}.0, uRows), dFdy(vI) / vec2(${VIEWS}.0, uRows)).xyz * 2.0 - 1.0;
          vec3 nw = vec3(nm.x * vYaw.x + nm.z * vYaw.y, nm.y, -nm.x * vYaw.y + nm.z * vYaw.x);
          vec3 normal = normalize((viewMatrix * vec4(nw + vec3(0.0, 1e-4, 0.0), 0.0)).xyz); vec3 nonPerturbedNormal = normal; float faceDirection = 1.0;`)
        .replace('#include <alphatest_fragment>', '')
        .replace('#include <lights_physical_fragment>', LEAF_SHEEN)
        .replace('#include <lights_fragment_end>', 'float lf = smoothstep(-0.01, 0.02, diffuseColor.g - diffuseColor.r);\n' + LEAF_LIGHT);
    };
    m.customProgramCacheKey = () => 'klImpostor' + mode;
    return m;
  }

  dispose() { this.colour?.dispose(); this.normal?.dispose(); for (const m of Object.values(this.mats)) m.dispose(); }
}
