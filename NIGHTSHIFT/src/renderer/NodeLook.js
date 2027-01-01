// The WebGPU renderer's share of the look. Its materials are node graphs (TSL): the shader text the WebGL materials
// are extended with (onBeforeCompile) never reaches it, so what those add is written again here as nodes - the cloud
// dome, the grass field's fade and wind, ambient occlusion. The sums are the WebGL ones (Environment._cloudDome,
// GrassField, AOPass): change one, change the other. Loaded only when the game runs on WebGPU.
import * as THREE from 'three';
import { MeshBasicNodeMaterial, MeshLambertNodeMaterial } from 'three/webgpu';
import {
  Fn, Loop, select, uv, vec2, vec3, vec4, float, int, uniform, texture, rtt, getViewPosition, screenCoordinate, floor,
  positionWorld, positionLocal, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, modelViewMatrix, modelWorldMatrix, fog as fogTSL,
  normalView, normalViewGeometry, attribute, diffuseColor, materialColor, positionGeometry, normalize, cross, dot, abs, max, min, mix, clamp, smoothstep, exp, pow, sqrt, sin, cos, fract, length, distance, mod, varying, fwidth, reflect, normalWorldGeometry,
} from 'three/tsl';

// The air (Haze.js): bright toward a low sun, thinner higher up, mist on the low ground. AIR: its numbers; fog: the scene's, for its colour and thickness
export function hazeFog(AIR, F) {
  const u = (get, v) => uniform(v).onFrameUpdate(get), col = uniform(F.color), den = u(() => F.density, 0), sun = uniform(new THREE.Vector3()).onFrameUpdate(({ }, self) => self.value.set(AIR.sun[0], AIR.sun[1], AIR.sun[2])), dir = uniform(new THREE.Vector3(0, 1, 0)).onFrameUpdate(({ }, self) => self.value.set(AIR.dir[0], AIR.dir[1], AIR.dir[2]));
  const my = u(() => AIR.mist[0], 0), md = u(() => Math.max(1, AIR.mist[1]), 12), mk = u(() => AIR.mist[2], 0), w = positionWorld.sub(cameraPosition), D = max(length(w), 0.01), rise = (h) => select(abs(h).lessThan(0.01), float(1), exp(h.negate()).oneMinus().div(h));
  const f = den.mul(D).mul(rise(clamp(w.y.div(900), -1, 6))), od = f.mul(0.35).add(f.mul(f).mul(0.6)).add(mk.mul(exp(clamp(cameraPosition.y.sub(my).div(md), -1.5, 20).negate())).mul(rise(clamp(w.y.div(md), -8, 30))).mul(max(D.sub(14), 0)));
  const c = dot(w, dir).div(D), q = max(float(1.5776).sub(c.mul(1.52)), 0.02), ph = min(c.mul(c).add(1).mul(0.01956).div(q.mul(sqrt(q))), 1.1);
  return fogTSL(col.add(sun.mul(ph)), exp(od.negate()).oneMinus());
}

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
  const U = { uCam: uniform(new THREE.Vector3()), uR: uniform(30), uT: uniform(0), uLamp: uniform(0) };
  const mat = new MeshLambertNodeMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide });
  const own = attribute('aRoot', 'vec4'), root = own.xyz;   // (its root, and its share of the street lamps' light)
  const rw = modelWorldMatrix.mul(vec4(root, 1)).xyz;
  const fade = smoothstep(U.uR.mul(0.7), U.uR, distance(rw.xz, U.uCam.xz)).oneMinus();
  const w = sin(U.uT.mul(1.6).add(rw.x.mul(0.61)).add(rw.z.mul(0.83))).add(sin(U.uT.mul(2.9).add(rw.x.mul(1.7)).sub(rw.z.mul(1.3))).mul(0.5));
  mat.positionNode = root.add(positionLocal.sub(root).add(vec3(0.035, 0, 0.022).mul(w).mul(uv().y)).mul(fade));
  mat.normalNode = cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz;   // (straight up, whichever face of a card is seen)
  mat.emissiveNode = diffuseColor.rgb.mul(vec3(2.6, 1.45, 0.55)).mul(varying(own.w.mul(uv().y.mul(0.55).add(0.45)))).mul(U.uLamp);
  return { mat, U };
}

// ---------------------------------------------------------------------------------------------- headlights on the ground
// A spotlight that skims a surface: lit a little more than a matt one by the book, its bumps only making it lighter or
// darker, never black (RendererManager's lights_fragment_begin has the same sums and the why). Cls: three's SpotLightNode.
export function skimmingSpots(Cls) {
  const P = Cls?.prototype; if (!P?.setupDirect || P._skims) return;
  const own = P.setupDirect; P._skims = true;
  P.setupDirect = function (builder) {
    const r = own.call(this, builder); if (!r?.lightDirection) return r;
    const L = r.lightDirection, N = normalView, g = normalViewGeometry, n0 = g.mul(select(dot(g, N).lessThan(0), float(-1), float(1)));
    const s0 = dot(n0, L), bent = normalize(L.add(n0.mul(smoothstep(0, 0.5, s0).oneMinus().mul(0.25))));
    const k = max(dot(N, L).add(0.2), 0).div(1.2).mul(smoothstep(-0.06, 0.03, s0)).div(max(dot(N, bent), 0.02));
    return { ...r, lightColor: r.lightColor.mul(k), lightDirection: bent };
  };
}

// ---------------------------------------------------------------------------------------------- Kerala's trees
// Which of a tree's versions is drawn where (KeralaTrees: the real model within uM of the camera, the generated plant
// to uR, the distant copy to uFar): cut by the pixel's own distance, at the same rings as the WebGL shaders' (they cut
// a whole tree at a time by its root). Without it every version was drawn, one inside the other. Put on the material as
// it is: the renderer takes the nodes over when it makes its own of it. crown: a real model's leaves, darker inside it.
export function treeSwap(m, U, mode, crown = null) {
  const R = (k) => uniform(0).onFrameUpdate(() => U[k].value), dd = distance(positionWorld.xz, uniform(U.uCam.value).xz);
  const inside = (k) => dd.lessThan(R(k)), out = (k) => dd.greaterThanEqual(R(k));
  m.maskNode = mode === 'model' ? inside('uM') : mode === 'mid' ? out('uM').and(inside('uR')) : mode === 'near' ? inside('uR') : out('uR').and(inside('uFar'));
  if (crown) {
    const c = vec3(crown.c.x, crown.c.y, crown.c.z), e = vec3(crown.e.x, crown.e.y, crown.e.z), q = positionGeometry.sub(c).div(e);
    m.colorNode = materialColor.mul(mix(float(0.42), float(1), smoothstep(0.25, 0.95, length(q))).mul(mix(float(0.78), float(1), smoothstep(-0.9, 0.5, q.y))));
  }
  m.needsUpdate = true;
  return m;
}

// ---------------------------------------------------------------------------------------------- Kerala's ground and water
// The ground (KeralaTile._terrain): the canals cut out of it, blades and clumps up close, patches further off, the earth
// where the grass has worn through; tea at its average colour (the hedges' rows are the WebGL shader's only).
export function terrainLook(m, detail, canal) {
  const wp = positionWorld, D = (q) => texture(detail, q).rgb;
  // (the fine patterns by the tile's own coordinates: see Materials.keralaRoadMaterial's vFine)
  const fine = varying(positionLocal.xz.add(mod(modelWorldMatrix.element(3).xz, 8000)));
  const dA = D(fine.div(2.4)), dB = D(wp.zx.div(11).add(0.31)), dC = D(wp.xz.div(71).add(0.17)), base = texture(m.map, uv());
  if (canal) m.maskNode = texture(canal, uv()).r.lessThanEqual(0.5);
  const green = clamp(base.g.sub(max(base.r, base.b)).mul(9), 0, 1);
  let c = base.rgb.mul(mix(float(1), dA.r.mul(0.92).add(0.42), mix(float(0.4), float(1), green))).mul(dB.g.mul(0.4).add(0.74));
  c = mix(c, vec3(dot(c, vec3(0.3, 0.55, 0.15))), green.mul(0.16));
  const nk = smoothstep(9, 48, distance(wp, cameraPosition)).oneMinus(), dN = D(fine.yx.div(6.1).add(0.53));
  const cl = smoothstep(0.37, 0.63, D(fine.div(2.3).add(0.21)).g.mul(0.6).add(dN.g.mul(0.4))), bl = clamp(dN.r.sub(0.5).mul(1.5).add(0.5), 0, 1);
  const sw = mix(vec3(0.42, 0.4, 0.17), vec3(0.96, 0.9, 0.48), cl).mul(bl.mul(1.1).add(0.35));
  c = c.mul(mix(vec3(1), mix(vec3(bl.mul(0.5).add(0.72)), sw, green), nk)).mul(mix(vec3(1), vec3(0.86, 0.84, 0.6), green));
  c = c.mul(mix(vec3(1), mix(vec3(1.16, 1.06, 0.8), vec3(0.8, 0.95, 0.88), smoothstep(0.3, 0.7, dC.b.mul(0.6).add(dB.b.mul(0.4)))), max(green, 0.3)));
  c = mix(c, vec3(0.2, 0.115, 0.07).mul(dA.r.mul(0.6).add(0.7)), smoothstep(0.56, 0.74, dC.g.mul(0.55).add(dB.r.mul(0.45))).mul(green).mul(0.6));
  // a steep slope: washed-out red earth, and where it's steeper still the rock, in blocks, with moss (KeralaTile's klTerrain3 has the same, and the why)
  const nW = normalWorldGeometry, up = nW.y, wf = abs(nW.xz).add(1e-4).pow(3).toVar(), w1 = wf.x.div(wf.x.add(wf.y)), w2 = w1.oneMinus(), side = (a, b, o, by) => D(wp.zy.add(by).div(vec2(a, b)).add(o)).mul(w1).add(D(wp.xy.add(by).div(vec2(a, b)).add(o)).mul(w2));
  const rb = side(47, 29, 0.4, vec2(0)), by = rb.rg.sub(0.5).mul(9), rk = side(11.3, 6.1, 0, by), rf = side(2.3, 1.7, 0, vec2(0)), run = smoothstep(0.46, 0.55, dB.g.mul(0.8).add(dC.g.mul(0.2)));
  const earth = mix(vec3(0.15, 0.072, 0.04), vec3(0.3, 0.17, 0.1), dA.r.mul(0.6).add(dB.g.mul(0.5))), stone = mix(vec3(0.185, 0.176, 0.158).mul(rk.g.mul(1.05).add(0.3)).mul(rf.r.mul(0.8).add(0.55)).mul(rb.g.mul(0.9).add(0.55)), vec3(0.062, 0.095, 0.03).mul(rf.r.mul(1.1).add(0.5)), smoothstep(0.45, 0.58, rk.b.mul(0.35).add(rf.g.mul(0.3)).add(rb.b.mul(0.35))));
  c = mix(c, earth, smoothstep(0.74, 0.92, up).oneMinus().mul(run).mul(0.8)); c = mix(c, stone, smoothstep(0.66, 0.82, up).oneMinus().mul(max(smoothstep(0.4, 0.52, rk.g), smoothstep(0.58, 0.72, up).oneMinus())).mul(0.94));
  m.colorNode = mix(c, vec3(0.075, 0.13, 0.027), clamp(base.a.oneMinus().mul(2.2).sub(0.05), 0, 1));
  return m;
}

// The live water (KeralaWorld.waterMaterial): the same trains of waves, their height, slope and colour. u: its uniforms;
// W: the waves [dir x, dir z, k, speed, height]
export function waterLook(m, u, W) {
  const lp = positionWorld.xz.sub(uniform(u.uOrigin.value)), ph = W.map((_, i) => uniform(0).onFrameUpdate(() => u.uPh.value[i]));
  const at = (w, i, q) => dot(vec2(w[0], w[1]), q).mul(w[2]).add(ph[i]);
  const H = (q) => W.reduce((s, w, i) => s.add(sin(at(w, i, q)).mul(w[4])), float(0));
  const rip = (q) => texture(u.uRip.value, q).xy.sub(0.5), wB = rip(lp.div(97).add(uniform(u.uR2.value))), wA = rip(lp.div(6.1).add(uniform(u.uR0.value))), wC = rip(vec2(lp.y, lp.x.negate()).div(13.7).add(uniform(u.uR1.value))), lw = lp.add(wB.mul(14));
  const fw = length(fwidth(lp)), S = W.reduce((s, w, i) => s.add(vec2(w[0], w[1]).mul(cos(at(w, i, lw)).mul(w[4] * w[2]).mul(smoothstep(0.5, 2.4, fw.mul(w[2])).oneMinus()))), vec2(0)).mul(1.5).add(wA.add(vec2(wC.y.negate(), wC.x)).mul(smoothstep(-0.12, 0.2, wB.x).mul(0.5).add(0.16)));
  const q0 = modelWorldMatrix.mul(vec4(positionLocal, 1)).xz.sub(uniform(u.uOrigin.value));
  m.positionNode = positionLocal.add(vec3(0, 1, 0).mul(H(q0).mul(0.6)));
  m.normalNode = normalize(cameraViewMatrix.mul(vec4(normalize(vec3(S.x.negate(), 1, S.y.negate())), 0)).xyz);
  const wN = normalize(vec3(S.x.negate(), 1, S.y.negate())), wV = normalize(cameraPosition.sub(positionWorld)), wR = reflect(wV.negate(), wN);
  const F = pow(clamp(dot(wN, wV), 0.09, 1).oneMinus(), 5).mul(0.85).add(0.02);
  const up = smoothstep(4, 16, positionWorld.y);
  m.colorNode = mix(mix(materialColor.rgb, vec3(0.034, 0.05, 0.024), up), mix(vec3(0.16, 0.42, 0.4), vec3(0.058, 0.08, 0.042), up), clamp(H(lp).mul(5).add(0.3), 0, 1).mul(0.45)).mul(F.oneMinus());
  // (what it mirrors: the sky, not the surroundings painted for the cars)
  m.emissiveNode = mix(mix(uniform(u.uHorA.value), uniform(u.uHorS.value), smoothstep(-0.6, 0.55, dot(wR.xz.div(max(length(wR.xz), 1e-3)), uniform(u.uSun.value)))), uniform(u.uTop.value), pow(smoothstep(0, 0.5, abs(wR.y).add(0.06)), 0.8)).mul(F);
  m.envNode = mix(uniform(u.uHorA.value), uniform(u.uTop.value), 0.5).mul(0.6);
  return m;
}

// The rooms of a building (Interiors.litMaterial): the light baked in their corners (attribute `light`: the day's share, the
// lamps' share), what each thing is made of from the stack of pictures (stuff: RoomTex.js; attribute `kind`: which)
export function roomLook(m, stuff) {
  const L = attribute('light', 'vec2'), U = m.userData.u, day = uniform(1).onRenderUpdate(() => U.uDay.value), lamp = uniform(1).onRenderUpdate(() => U.uLamp.value), col = attribute('color', 'vec3');
  m.vertexColors = false;   // (taken here: over a packet's label it doesn't go)
  let c; if (stuff) { const t = texture(stuff, uv()).depth(int(varying(attribute('kind', 'float')).add(0.5))); c = mix(t.rgb, t.rgb.mul(col), t.a); } else c = m.map ? texture(m.map, uv()).rgb.mul(col) : col;
  m.colorNode = c.mul(L.x.mul(day).add(L.y.mul(lamp))); return m;
}

// traffic's number plates (Plates.js): each instance its own part of the texture
export function plateLook(m) {
  const a = attribute('aPlate', 'vec4'), t = texture(m.map, uv().mul(a.zw).add(a.xy));
  m.colorNode = t; m.emissiveNode = t.rgb.mul(uniform(0).onRenderUpdate(() => m.emissiveIntensity));
  return m;
}

// traffic's plain parts (TrafficRenderer.plainMaterial): metalness and roughness from the corners
export function plainLook(m) { const a = attribute('aMR', 'vec2'); m.metalnessNode = a.x; m.roughnessNode = a.y; return m; }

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
  const tint = uniform(new THREE.Vector3(0.03, 0.04, 0.07)), str = uniform(strength);
  const factor = mix(vec3(1), mix(tint, vec3(1), c.r), str);
  const size = new THREE.Vector2();
  return {
    factor, targets: [a, b, c],
    indoor(on) { tint.value.set(...(on ? [0.45, 0.4, 0.35] : [0.03, 0.04, 0.07])); str.value = on ? 0.6 : strength; },   // (AOPass.indoor)
    update(renderer) {
      renderer.getDrawingBufferSize(size);
      const w = Math.max(2, Math.floor(size.x * scale)), h = Math.max(2, Math.floor(size.y * scale));
      uTexel.value.set(1 / w, 1 / h); uFull.value.copy(size);
      uProj.value = h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));   // pixels a metre covers a metre away
    },
    dispose() { for (const t of [a, b, c]) t.renderTarget?.dispose(); },
  };
}

// Kerala's houses (VillaMaterial.js), each surface in its colour and shine: planks and courses of tile by their joints, glass dark or lit, the lamp by the door on what's near it. The finer grain is WebGL's
export function villaLook(m, u) {
  const c0 = attribute('aC', 'vec4').rgb, c = c0.mul(c0), D = attribute('aD', 'vec4'), k = floor(D.x.add(0.5)), p = D.y.div(255), q = attribute('aQ', 'vec2').div(1000), is = (n) => abs(k.sub(n)).lessThan(0.5), glow = uniform(0).onFrameUpdate(() => u.uGlow.value), night = uniform(0).onFrameUpdate(() => u.uNight.value), wet = uniform(0).onFrameUpdate(() => u.uWet.value);
  const line = (x, w) => smoothstep(w, w + 0.06, min(fract(x), fract(x).oneMinus())), r1 = fract(p.mul(7.31).add(D.z.mul(0.137))), fold = sin(q.x.mul(95)).mul(0.5).add(0.5), cur = smoothstep(0.24, 0.26, min(q.x, q.x.oneMinus())).oneMinus();
  const tile = c.mul(mix(float(0.45), float(1), line(q.y.div(0.31), 0.04))).mul(mix(float(0.75), float(1), line(q.x.div(0.24), 0.04))), wood = c.mul(mix(float(0.5), float(1), line(q.y.div(0.13), 0.03))), stone = c.mul(mix(float(0.45), float(0.8), line(q.y.div(0.085), 0.08))), paver = c.mul(mix(float(0.55), float(1), line(q.y.div(0.15), 0.03))).mul(wet.mul(-0.4).add(1)), glass = mix(vec3(0.03, 0.026, 0.022), vec3(0.6, 0.55, 0.45).mul(fold.mul(0.4).add(0.34)), cur);
  m.colorNode = select(is(2), tile, select(is(14), wood, select(is(11), wood, select(is(4), stone, select(is(5), paver, select(is(3), glass, c))))));
  m.roughnessNode = select(is(3), float(0.08), select(is(7), float(0.36), select(is(1), float(0.5), select(is(6), float(0.35), float(0.86))))); m.metalnessNode = select(is(6), float(0.7), float(0));
  const L = attribute('aL', 'vec4'), d = L.xyz.sub(positionGeometry.div(1000)), near = L.w.mul(glow).mul(4.2).div(dot(d, d).add(0.55)), lit = select(r1.greaterThan(night.mul(-0.58).add(1)), glow, float(0));
  m.emissiveNode = select(is(10), c.mul(glow.mul(5).add(0.02)), select(is(3), vec3(1, 0.62, 0.28).mul(lit).mul(0.85), c.mul(vec3(1, 0.63, 0.32)).mul(near))); return m;
}
