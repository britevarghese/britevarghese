// The WebGPU renderer's share of the look. Its materials are node graphs (TSL): the shader text the WebGL materials
// are extended with (onBeforeCompile) never reaches it, so what those add is written again here as nodes - the cloud
// dome, the grass field's fade and wind, ambient occlusion. The sums are the WebGL ones (Environment._cloudDome,
// GrassField, AOPass): change one, change the other. Loaded only when the game runs on WebGPU.
import * as THREE from 'three';
import { MeshBasicNodeMaterial, MeshLambertNodeMaterial } from 'three/webgpu';
import {
  Fn, Loop, select, uv, vec2, vec3, vec4, float, int, uniform, texture, rtt, getViewPosition, screenCoordinate, floor,
  positionWorld, positionLocal, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, modelViewMatrix, modelWorldMatrix,
  attribute, normalize, cross, dot, abs, max, min, mix, clamp, smoothstep, exp, pow, sqrt, sin, cos, fract, length, distance,
} from 'three/tsl';

// ---------------------------------------------------------------------------------------------- the cloud dome
// (uniforms: the same names and values Environment._updateClouds writes)
export function cloudDome(noise) {
  const U = {
    uOff: uniform(new THREE.Vector2()), uCover: uniform(0.15), uSunDir: uniform(new THREE.Vector3(0, 1, 0)),
    uLit: uniform(new THREE.Color()), uShade: uniform(new THREE.Color()), uHor: uniform(new THREE.Color()), uGlow: uniform(new THREE.Color()),
  };
  const mat = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide });
  mat.fog = false;
  const RE = 60000, CH = 1400;
  const d = normalize(positionWorld.sub(cameraPosition));
  const t = sqrt(d.y.mul(d.y).mul(RE * RE).add(2 * RE * CH + CH * CH)).sub(d.y.mul(RE));   // metres along the ray to the layer
  const p = d.xz.mul(t).div(16000).add(U.uOff);
  const N = (q) => texture(noise, q).r.mul(0.6).add(texture(noise, q.mul(3.7).add(0.37)).g.mul(0.28)).add(texture(noise, q.mul(13.1).add(0.71)).r.mul(0.12));
  const bank = texture(noise, p.mul(0.23).add(0.11)).b;
  const thr = mix(float(0.68), float(0.24), clamp(U.uCover.add(bank.sub(0.5).mul(0.7).mul(U.uCover.oneMinus())), 0, 1));
  const n = N(p);
  const dens = smoothstep(thr, thr.add(0.12), n);
  const sd = U.uSunDir.xz.div(max(length(U.uSunDir.xz), 0.001));
  const sunward = clamp(n.sub(N(p.add(sd.mul(0.012)))).mul(6), -1, 1);
  const core = smoothstep(thr.add(0.05), thr.add(0.36), n);
  let col = mix(U.uShade, U.uLit, clamp(core.mul(U.uCover.mul(0.3).add(0.6)).oneMinus().add(sunward.mul(0.32)), 0, 1.1));
  col = col.add(U.uGlow.mul(pow(max(dot(d, U.uSunDir), 0), 10)).mul(core.mul(0.85).oneMinus()));
  col = mix(col, U.uHor, exp(t.div(-15000)).oneMinus().mul(0.85));
  mat.colorNode = col;
  mat.opacityNode = dens.mul(smoothstep(0.003, 0.05, d.y));
  // (at the far plane: hills stand in front of it)
  mat.vertexNode = Fn(() => { const c = cameraProjectionMatrix.mul(modelViewMatrix).mul(vec4(positionLocal, 1)); return vec4(c.xy, c.w, c.w); })();
  return { mat, U };
}

// ---------------------------------------------------------------------------------------------- the grass field
// The tufts' material: gone toward the square's edge, leaning with the wind, lit from both sides as the ground is.
// aRoot (an instanced attribute GrassField fills): each tuft's root in the mesh's space - a node material is handed
// the vertex with the instance's matrix already applied, so what the tuft shrinks toward has to be told.
export function grassMaterial(map) {
  const U = { uCam: uniform(new THREE.Vector3()), uR: uniform(30), uT: uniform(0) };
  const mat = new MeshLambertNodeMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide });
  const root = attribute('aRoot', 'vec3');
  const rw = modelWorldMatrix.mul(vec4(root, 1)).xyz;
  const fade = smoothstep(U.uR.mul(0.7), U.uR, distance(rw.xz, U.uCam.xz)).oneMinus();
  const w = sin(U.uT.mul(1.6).add(rw.x.mul(0.61)).add(rw.z.mul(0.83))).add(sin(U.uT.mul(2.9).add(rw.x.mul(1.7)).sub(rw.z.mul(1.3))).mul(0.5));
  mat.positionNode = root.add(positionLocal.sub(root).add(vec3(0.035, 0, 0.022).mul(w).mul(uv().y)).mul(fade));
  mat.normalNode = cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz;   // (straight up, whichever face of a card is seen)
  return { mat, U };
}

// ---------------------------------------------------------------------------------------------- ambient occlusion
// Depth only, as AOPass: the obscurance over a spiral of taps at a fraction of the resolution, a depth-aware blur each
// way, and what the picture is multiplied by (`factor`, a vec3: the dark takes the sky's tint). update(): each frame.
export function ambientOcclusion(scenePass, camera, { taps = 12, scale = 0.5, radius = 1.9, intensity = 2.4, strength = 0.85 } = {}) {
  const depth = scenePass.getTextureNode('depth');
  const projInv = uniform(camera.projectionMatrixInverse);
  const uTexel = uniform(new THREE.Vector2(1 / 640, 1 / 360)), uProj = uniform(400), uFull = uniform(new THREE.Vector2(1280, 720));
  // (the depth texel a uv falls in, by its centre: see AOPass's texelAt)
  const texelAt = (q) => floor(q.mul(uFull).add(0.25)).add(0.5).div(uFull);
  const viewPos = (q) => { const c = texelAt(q); return getViewPosition(c, depth.sample(c).r, projInv); };
  const R2 = radius * radius;
  const ao = Fn(() => {
    const q = uv(), c0 = texelAt(q);
    const d = depth.sample(c0).r;
    const p = getViewPosition(c0, d, projInv);
    const dist = p.z.negate();
    // (not on what's right at the lens: a cockpit round the driver's eye is all within the radius)
    const fade = smoothstep(70, 190, dist).oneMinus().mul(smoothstep(0.5, 2.2, dist));
    // the normal from the neighbours on the nearer side each way (uv's v runs down the screen on WebGPU)
    const ex = vec2(uTexel.x, 0), ey = vec2(0, uTexel.y);
    const pr = viewPos(q.add(ex)), pl = viewPos(q.sub(ex)), pu = viewPos(q.sub(ey)), pd = viewPos(q.add(ey));
    const dx = select(abs(pr.z.sub(p.z)).lessThan(abs(p.z.sub(pl.z))), pr.sub(p), p.sub(pl));
    const dy = select(abs(pu.z.sub(p.z)).lessThan(abs(p.z.sub(pd.z))), pu.sub(p), p.sub(pd));
    const thin = dist.mul(0.06).add(0.15);
    const n = normalize(cross(dx, dy));
    const r0 = float(radius).mul(uProj).div(max(dist, 0.01));
    const rPx = min(r0, float(0.18).div(uTexel.y));
    const rot = fract(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715))).mul(52.9829189)).mul(6.2831853);
    const bias = dist.mul(0.0025).add(0.015);
    const sum = float(0).toVar();
    Loop(taps, ({ i }) => {
      const a = float(i).add(0.5).div(taps), ang = a.mul(6.2831853 * 3).add(rot);
      const v = viewPos(q.add(vec2(cos(ang), sin(ang)).mul(a).mul(rPx).mul(uTexel))).sub(p);
      const vv = dot(v, v), f = max(float(R2).sub(vv), 0);
      sum.addAssign(f.mul(f).mul(f).mul(max(dot(v, n).sub(bias).div(vv.add(0.01)), 0)));
    });
    const occ = max(float(0.22), sum.mul(intensity * 5 / (R2 * R2 * R2 * taps)).oneMinus());
    // the sky, out of range, a hair-line (no surface beside it to take a normal from), too small on screen to matter
    const skip = d.greaterThanEqual(0.99999).or(fade.lessThanEqual(0)).or(abs(dx.z).greaterThan(thin)).or(abs(dy.z).greaterThan(thin)).or(r0.lessThan(1.5));
    return vec4(select(skip, float(1), mix(float(1), occ, fade)), 0, 0, 1);
  });
  const viewZ = (q) => viewPos(q).z.negate();
  const blur = (src, dir) => Fn(() => {
    const q = uv(), z = viewZ(q);
    const sum = float(0).toVar(), wsum = float(0).toVar();
    Loop({ start: int(-4), end: int(5), type: 'int', condition: '<' }, ({ i }) => {
      const fi = float(i), s = q.add(dir.mul(fi));
      const w = exp(fi.mul(fi).div(-10)).mul(max(abs(viewZ(s).sub(z)).div(z.mul(0.04).add(0.12)).oneMinus(), 0));
      sum.addAssign(src.sample(s).r.mul(w)); wsum.addAssign(w);
    });
    const v = select(wsum.greaterThan(0), sum.div(max(wsum, 0.0001)), src.sample(q).r);
    return vec4(select(depth.sample(texelAt(q)).r.greaterThanEqual(0.99999), float(1), v), 0, 0, 1);
  })();
  const opt = { resolutionScale: scale };
  const a = rtt(ao(), null, null, opt);
  const b = rtt(blur(a, vec2(uTexel.x, 0)), null, null, opt);
  const c = rtt(blur(b, vec2(0, uTexel.y)), null, null, opt);
  // (occluded light isn't black: what's left is the sky's and the ground's bounce, so the dark takes a tint)
  const factor = mix(vec3(1), mix(vec3(0.03, 0.04, 0.07), vec3(1), c.r), strength);
  const size = new THREE.Vector2();
  return {
    factor, targets: [a, b, c],
    update(renderer) {
      renderer.getDrawingBufferSize(size);
      const w = Math.max(2, Math.floor(size.x * scale)), h = Math.max(2, Math.floor(size.y * scale));
      uTexel.value.set(1 / w, 1 / h); uFull.value.copy(size);
      uProj.value = h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));   // pixels a metre covers a metre away
    },
    dispose() { for (const t of [a, b, c]) t.renderTarget?.dispose(); },
  };
}
