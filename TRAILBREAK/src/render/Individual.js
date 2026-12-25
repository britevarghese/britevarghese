// One of a kind: a person made from one of the models (render/DriverAssets.js) and who they are (game/Looks.js genes). Their
// face is moulded (nose, jaw, chin, cheeks, brow, lips, ears) about the marks tools/people.mjs left on it, their body fuller
// or leaner about its bones; their skin, hair, eyes and clothes take their own colours in the shader, by the maps of what is
// what beside the roughness; a beard grows where one would; and what they wear on their head, neck, face and back is cut to
// fit them as they are. The pictures are the model's: a new face costs a few geometries, not a new set of textures.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const V3 = THREE.Vector3, clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const LUMA = [0.2126, 0.7152, 0.0722], luma = (c) => c[0] * LUMA[0] + c[1] * LUMA[1] + c[2] * LUMA[2];
const lin = (hex) => { const c = new THREE.Color(`#${hex}`); return [c.r, c.g, c.b]; };

// ---------------------------------------------------------------- colours
/** Skin from the lightest (0) to the darkest (1), linear: melanin takes the blue first, the red last. */
const TONES = [[0, [0.74, 0.4, 0.29]], [0.25, [0.62, 0.3, 0.19]], [0.5, [0.43, 0.185, 0.098]], [0.75, [0.25, 0.1, 0.052]], [1, [0.12, 0.048, 0.027]]];
export function tone(t) {
  let i = 0; while (i < TONES.length - 2 && t > TONES[i + 1][0]) i++;
  const [a, A] = TONES[i], [b, B] = TONES[i + 1], k = clamp((t - a) / (b - a)); return A.map((x, j) => x + (B[j] - x) * k);
}
/** Which of those a skin is. */
export function toneOf(c) { let best = 0, d = 1e9; for (let t = 0; t <= 1; t += 0.02) { const e = Math.abs(Math.log(luma(tone(t)) / Math.max(luma(c), 1e-3))); if (e < d) { d = e; best = t; } } return best; }

const SAME = () => new THREE.Matrix3();
/**
 * The matrix that takes cloth (or hair) whose colour is `mean` to `to`: its light and shade as they were, about the new
 * colour, and `keep` of its own pattern's colours. No further from as light as it was than `far` times.
 */
export function dye(mean, to, keep = 0.55, far = 4) {
  const L = Math.max(luma(mean), 0.012); let T = [...to]; const k = clamp(luma(T) / L, 1 / 6, far) / (luma(T) / L); T = T.map((x) => x * k);
  // to * (L(c) / L) + keep * (c - mean * L(c) / L)
  const m = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) m.push((T[r] - keep * mean[r]) * LUMA[c] / L + (r === c ? keep : 0));
  return new THREE.Matrix3().set(...m);
}

/** What the shader is told of someone: nothing changed (a driver, as they came), or g's own colours. about: their model's (tools/people.mjs). */
export function colours(about, g = null) {
  const u = { uUp: { value: SAME() }, uDown: { value: SAME() }, uHair: { value: SAME() }, uCap: { value: SAME() }, uSkin: { value: new V3(1, 1, 1) }, uBeard: { value: new THREE.Vector4(0, 0, 0, 0) }, uBeardC: { value: new V3(0.02, 0.015, 0.01) }, uIris: { value: new THREE.Vector4(0, 0, 0, 0) }, uMouth: { value: new THREE.Vector4(...(about.mouth || [0.5, 0.5, 0.05, 0.03])) }, uGlove: { value: new THREE.Vector4(0, 0, 0, 0) }, uBrows: { value: new THREE.Vector4(...(about.brows || [0.1, 0.4, 0.02, 0])) }, uBrowC: { value: new V3(1, 1, 1) }, uGrey: { value: new THREE.Vector4(0.3, 0.29, 0.28, 0) }, uCards: { value: SAME() }, uLight: { value: new V3(9, 9, 9) } };
  if (!g) { u.uBrows.value.x = 1e-4; return u; }
  u.uBrows.value.w = luma(about.skin);
  // (a face is painted in the light of its own skin: not far lighter than it came, or its shades are grey)
  const own = toneOf(about.skin), to = tone(clamp(g.skin, own - 0.1, 1)), was = tone(own); u.uSkin.value.set(...to.map((x, i) => clamp(x / was[i], 0.12, 1.7)));
  const grey = [0.33, 0.32, 0.305], hair = lin(g.hair).map((x, i) => x + (grey[i] - x) * g.grey), scalp = about.scalp && luma(about.scalp) > 0.001 ? about.scalp : about.hair || [0.05, 0.03, 0.02];
  u.uHair.value = dye(scalp, hair, 0.12, 14); u.uCards.value = dye(about.hair && luma(about.hair) > 0.001 ? about.hair : scalp, hair, 0.12, 14);
  // (as light as a hair of that colour gets, and no lighter: what is half skin on the map is not to shine)
  { const L = Math.max(luma(hair), 0.012); u.uLight.value.set(L * 1.6 + 0.015, L * 2.6 + 0.03, about.cap && g.cap ? Math.max(luma(lin(g.cap)) * 2, 0.05) : 9); }
  if (g.up) u.uUp.value = dye(about.up, lin(g.up)); if (about.robe) u.uDown.value = u.uUp.value; else if (g.down) u.uDown.value = dye(about.down, lin(g.down), 0.4);
  if (g.cap && about.cap) u.uCap.value = dye(about.cap, lin(g.cap), 0.35, 8);
  // (brows go grey last of all; a beard hair by hair)
  const dark = lin(g.hair); { const L = smooth(0.06, 0.3, luma(dark)), brown = [0.085, 0.052, 0.03]; u.uBrowC.value.set(...dark.map((x, i) => { const c = x + (brown[i] - x) * 0.75 * L; return (c + (0.16 - c) * g.grey * 0.45) * 0.75; })); }
  const b = g.beard; u.uBeard.value.set(b.full, b.tash, b.len, b.chin ? 1 : 0); u.uBeardC.value.set(...dark.map((x) => x * (b.len > 0.2 ? 0.8 : 0.45))); u.uGrey.value.w = Math.min(0.92, g.grey * 0.95);
  const e = lin(g.eyes); u.uIris.value.set(e[0], e[1], e[2], 1);
  if (g.wears.gloves) u.uGlove.value.set(...lin(g.wears.gloves), 1);
  return u;
}

const PARS = `
  uniform mat3 uUp; uniform mat3 uDown; uniform mat3 uHair; uniform mat3 uCap; uniform mat3 uCards; uniform vec3 uSkin; uniform vec4 uBeard; uniform vec3 uBeardC; uniform vec4 uIris; uniform vec4 uMouth; uniform vec4 uGlove; uniform vec3 uLight; uniform vec4 uBrows; uniform vec3 uBrowC; uniform vec4 uGrey;
  float gSkin = 0.0;
  vec3 noLighter( vec3 c, float l ) { c = max( c, 0.0 ); return c * min( 1.0, l / max( dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ), 1e-4 ) ); }
  // (hair dyed far from its own colour: its shades drawn in, or it is streaks)
  vec3 within( vec3 c, float lo, float hi ) { c = max( c, 0.0 ) + 1e-5; float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ), t = min( l, hi ); t = t < lo ? mix( t, lo, 0.82 ) : t; return c * t / l; }
  float hashP( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
  float noiseP( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( hashP( i ), hashP( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hashP( i + vec2( 0.0, 1.0 ) ), hashP( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }
  // light goes a little way into skin and comes out red: the edge of the shade is soft on it, the redder the further round
  vec3 skinLight( float nl, vec3 irradiance, vec3 light ) { vec3 w = vec3( 0.26, 0.10, 0.05 ), s = clamp( ( nl + w ) / ( 1.0 + w ), 0.0, 1.0 ); return mix( irradiance, s * sqrt( s ) * light * vec3( 1.0, 0.98, 0.97 ), gSkin ); }
`;
const BODY = `#include <map_fragment>
  { vec4 k = texture2D( roughnessMap, vRoughnessMapUv ); vec3 c = diffuseColor.rgb; float up = smoothstep( 0.84, 0.93, k.b ), veil = smoothstep( 0.62, 0.7, k.b ) * ( 1.0 - up ), down = smoothstep( 0.22, 0.45, k.b ) * ( 1.0 - up - veil ), bare = k.r;
    vec3 worn = mix( mix( c, max( uDown * c, 0.0 ), down ), max( uUp * c, 0.0 ), up ); worn = mix( worn, noLighter( uCap * c, uLight.z ), veil );
    c = mix( worn, c * uSkin, bare );
    float g = uGlove.w * vHand; c = mix( c, uGlove.rgb * ( 0.35 + 0.65 * clamp( dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) / 0.3, 0.0, 1.6 ) ) * ( 0.85 + 0.3 * noiseP( vMapUv * 420.0 ) ), g );
    gSkin = bare * ( 1.0 - g ); diffuseColor.rgb = c; }`;
const HEAD = `#include <map_fragment>
  float eyeK = smoothstep( 0.4, 0.9, vFace.w );
  { vec4 k = texture2D( roughnessMap, vRoughnessMapUv ); vec3 c = diffuseColor.rgb; float hair = k.r * ( 1.0 - eyeK ), cap = k.b * ( 1.0 - eyeK );
    vec3 s = c * mix( uSkin, vec3( 1.0 ), eyeK );
    // the beard: short hairs each its own shade, thin at the edges
    vec2 hv = vec2( vMapUv.x + vMapUv.y * 0.12 * sign( vMapUv.x - uMouth.x ), vMapUv.y ); float n = noiseP( hv * vec2( 640.0, 150.0 ) ) * 0.62 + noiseP( hv * vec2( 1250.0, 310.0 ) + 5.0 ) * 0.38, lay2;
    // (a moustache: from under the nose out past the corners of the mouth, thicker in the middle, parted there, its ends down;
    // one on the chin: below the lip and round it)
    vec2 q = ( vMapUv - uMouth.xy ) / uMouth.z; q.y = -q.y * uMouth.z / uMouth.w; float ax = abs( q.x ), mid = 0.36 - 0.30 * ax * ax, half2 = 0.36 * ( 1.0 - 0.45 * ax ), tash = smoothstep( 1.0, 0.55, abs( q.y - mid ) / half2 ) * smoothstep( 1.42, 1.12, ax ) * ( 0.72 + 0.28 * smoothstep( 0.0, 0.10, ax ) );
    float chin = smoothstep( 1.25, 0.8, length( vec2( q.x / 0.95, ( q.y + 2.3 ) / 1.45 ) ) ) * vFace.y;
    lay2 = max( uBeard.x * mix( vFace.y, chin, uBeard.w ), uBeard.y * tash );
    // (thick on the chin and under the lip, thinning up the cheeks to single hairs: never an edge)
    float patchy = noiseP( vMapUv * 90.0 ) * 0.5 + noiseP( vMapUv * 210.0 + 3.0 ) * 0.5, grown = smoothstep( 0.22, 0.98, lay2 * 0.92 + ( patchy - 0.5 ) * 0.34 + ( n - 0.5 ) * mix( 0.8, 0.55, uBeard.z ) ) * step( 0.02, lay2 ) * mix( 0.24, 0.94, smoothstep( 0.0, 0.3, uBeard.z ) );
    float one = noiseP( hv * vec2( 560.0, 95.0 ) + 7.0 ) * 0.6 + noiseP( hv * vec2( 60.0, 60.0 ) + 11.0 ) * 0.4; vec3 strand = mix( uBeardC, uGrey.rgb * ( 0.62 + 0.38 * smoothstep( 0.0, 0.25, uBeard.z ) ), smoothstep( uGrey.w + 0.3, uGrey.w - 0.3, one * 0.86 + 0.07 ) );
    s = mix( s, strand * ( 0.38 + 1.15 * n ) + 0.014 * smoothstep( 0.55, 0.95, one ) + s * 0.07, grown * ( 1.0 - eyeK ) );
    // the brows: hairs over skin, as dark as they were painted
    vec2 bq = vec2( abs( vMapUv.x - uMouth.x ) / uBrows.x, ( vMapUv.y - uBrows.y ) / uBrows.z ); float brow = smoothstep( 1.75, 1.45, bq.x ) * smoothstep( 1.05, 0.85, abs( bq.y ) ), lum = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
    s = mix( s, mix( uBrowC * ( 0.6 + 0.8 * n ), c * uSkin, 0.12 ), hair * brow * smoothstep( 0.8, 0.42, lum / uBrows.w ) * 0.92 ); hair *= 1.0 - brow;
    // (an ear is skin, for all that lies in its folds)
    hair *= mix( 1.0, smoothstep( 0.5, 0.2, lum / uBrows.w ), vFace.z );
    // (cropped close, it is hairs over a scalp, not a colour laid on)
    s = mix( s, uLight.x > 8.0 ? uHair * c : within( uHair * c, uLight.x * 0.3 - 0.006, uLight.x ) * ( 0.62 + 0.76 * n ), smoothstep( 0.12, 0.8, hair ) ); s = mix( s, noLighter( uCap * c, uLight.z ), cap );
    // the iris in its own colour, darker at its rim
    float r = length( vMapUv - vec2( 0.2637, 0.9320 ) ) / 0.0178, iris = eyeK * uIris.w * smoothstep( 1.06, 0.94, r ) * smoothstep( 0.30, 0.42, r );
    s = mix( s, uIris.rgb * mix( 3.2, 1.7, smoothstep( 0.03, 0.16, dot( uIris.rgb, vec3( 0.333 ) ) ) ) * smoothstep( 0.0, 0.55, dot( c, vec3( 0.333 ) ) * 2.6 ) + max( c - 0.32, 0.0 ), iris );
    gSkin = ( 1.0 - hair ) * ( 1.0 - cap ) * ( 1.0 - eyeK ) * ( 1.0 - 0.7 * grown ); diffuseColor.rgb = s; }`;
const CARDS = `#include <map_fragment>
  diffuseColor.rgb = uLight.y > 8.0 ? diffuseColor.rgb : within( uCards * diffuseColor.rgb, uLight.y * 0.2 - 0.008, uLight.y );`;

/**
 * A person's material (kind: 'look' their body, 'Head', 'hair') made to take their colours (u: colours) and the light as skin
 * does. more(s): what else is done to its shader (render/Face.js shaded).
 */
export function personal(m, kind, u, more = null, key = '') {
  const c = m.clone(); c.userData = { ...m.userData, kind, u };
  if (kind === 'Head' || kind === 'look') { c.normalScale = m.normalScale?.clone() || new THREE.Vector2(1, 1); }
  c.customProgramCacheKey = () => `person ${kind} ${key}`;
  c.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    const attr = kind === 'Head' ? 'attribute vec4 _face; varying vec4 vFace;' : 'attribute float hand; varying float vHand;', set = kind === 'Head' ? 'vFace = _face;' : 'vHand = hand;';
    if (kind !== 'hair') s.vertexShader = `${attr}\n${s.vertexShader}`.replace('#include <uv_vertex>', `#include <uv_vertex>\n ${set}`);
    s.fragmentShader = `${kind === 'Head' ? 'varying vec4 vFace;' : kind === 'look' ? 'varying float vHand;' : ''}\n${s.fragmentShader}`
      .replace('#include <common>', `#include <common>\n${PARS}`)
      .replace('#include <map_fragment>', kind === 'Head' ? HEAD : kind === 'look' ? BODY : CARDS)
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert(', 'reflectedLight.directDiffuse += skinLight( dot( geometryNormal, directLight.direction ), irradiance, directLight.color ) * BRDF_Lambert('));
    if (kind === 'Head') s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix( roughnessFactor, 0.06, eyeK );');
    if (kind === 'look') s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix( roughnessFactor, 0.72, uGlove.w * vHand );');
    more?.(s);
  };
  return c;
}

/** Made ready to be dressed, once, as a model comes in: which of its corners are the hands. */
export function prepare(man) {
  let about = null; const S = {};
  man.traverse((o) => {
    if (o.userData?.about) about = o.userData.about;
    if (!o.isSkinnedMesh) return;
    S[o.material.name] = o;
    if (o.material.name !== 'look') return;
    const g = o.geometry, J = g.attributes.skinIndex, W = g.attributes.skinWeight, on = o.skeleton.bones.map((b) => /Hand/.test(b.name)), h = new Uint8Array(J.count);
    for (let i = 0; i < J.count; i++) { let k = 0; for (let j = 0; j < 4; j++) if (on[J.getComponent(i, j)]) k += W.getComponent(i, j); h[i] = Math.round(255 * smooth(0.35, 0.75, k)); }
    g.setAttribute('hand', new THREE.BufferAttribute(h, 1, true));
  });
  return about && { about, parts: S };
}

// ---------------------------------------------------------------- shapes
/** A skinned mesh's corners as the person stands (m, one after another), and how to put them back. */
function standing(o) {
  const P = o.geometry.attributes.position, n = P.count, a = new Float32Array(n * 3), v = new V3(), at = (x, y, z) => o.applyBoneTransform(0, v.set(x, y, z)).applyMatrix4(o.matrixWorld).clone();
  // (every bone is as it was bound: one matrix does for all of them)
  const O = at(0, 0, 0), X = at(1, 0, 0).sub(O), Y = at(0, 1, 0).sub(O), Z = at(0, 0, 1).sub(O), M = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(O), I = M.clone().invert();
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); a[i * 3] = v.x; a[i * 3 + 1] = v.y; a[i * 3 + 2] = v.z; }
  return { a, n, back() { const b = new Float32Array(n * 3); for (let i = 0; i < n; i++) { v.fromArray(a, i * 3).applyMatrix4(I); b[i * 3] = v.x; b[i * 3 + 1] = v.y; b[i * 3 + 2] = v.z; } return new THREE.BufferAttribute(b, 3); } };
}
const own = (o) => { const g = new THREE.BufferGeometry(), s = o.geometry; for (const [k, a] of Object.entries(s.attributes)) g.setAttribute(k, a); g.setIndex(s.index); g.morphAttributes = s.morphAttributes; g.morphTargetsRelative = s.morphTargetsRelative; g.userData = { ...s.userData, cached: true, own: true }; return g; };

/** Someone's face moulded: moves the corner a[i..i+2] (m); F: the model's marks, f: genes' face; ear: how much of an ear it is. */
function moulder(F, f, neck, girth) {
  const E = F.eye, half = (k, s = 0) => Math.exp(-(k * k) / (s * s)), out = Math.max(0, girth), lipY = (F.lip[1] + F.under[1]) / 2, wide = F.corner[0];
  const near = (x, y, z, c, r, ry = r, rz = r) => Math.exp(-(((x - c[0]) / r) ** 2 + ((y - c[1]) / ry) ** 2 + ((z - c[2]) / rz) ** 2));
  return (a, i, ear = 0) => {
    let x = a[i], y = a[i + 1], z = a[i + 2]; const sd = x < 0 ? -1 : 1, X = Math.abs(x), head = smooth(neck + 0.015, neck + 0.075, y); if (head <= 0 && y < neck - 0.05) return;
    // the nose: how wide, how far out, its bridge, its tip up or down
    const wing = near(X, y, z, [0.013, F.nose[1] - 0.006, F.nose[2] - 0.016], 0.0125, 0.013, 0.02), tip = near(X, y, z, [0, F.nose[1], F.nose[2]], 0.017, 0.016, 0.02), ridge = near(X, y, z, [0, (E[1] + F.nose[1]) / 2 + 0.006, F.nose[2] - 0.011], 0.011, 0.02, 0.02);
    x += sd * (0.0034 * f.nose + 0.0012 * out * 5) * wing; z += 0.0042 * f.tip * tip + 0.0036 * f.bridge * ridge; y -= 0.0028 * f.bridge * tip;
    // the jaw, the chin, the cheeks (fuller as they are heavier), the brow
    const low = smooth(F.lip[1] + 0.03, F.under[1] - 0.02, y) * head; x *= 1 + (0.05 * f.jaw + 0.35 * out) * low;
    const chin = near(X, y, z, [0, F.under[1] - 0.027, F.under[2] - 0.008], 0.026, 0.024, 0.04) * head; y -= 0.0055 * f.chin * chin; z += (0.0042 * f.chin) * chin;
    const cheek = near(X, y, z, [F.cheek[0] + 0.006, F.cheek[1] - 0.012, F.cheek[2] - 0.014], 0.026, 0.03, 0.036), full = 0.0042 * f.cheeks + 0.02 * out; x += sd * 0.75 * full * cheek; z += 0.55 * full * cheek;
    z += 0.0032 * f.brow * half(y - F.brow[1] + 0.002, 0.0085) * smooth(0.062, 0.03, X) * smooth(F.brow[2] - 0.05, F.brow[2] - 0.025, z);
    // under the chin and the neck
    const jowl = near(X, y, z, [0.018, F.under[1] - 0.052, F.under[2] - 0.05], 0.05, 0.028, 0.05); y -= 0.05 * out * jowl; x *= 1 + 0.32 * out * smooth(neck + 0.09, neck + 0.02, y) * smooth(neck - 0.06, neck, y);
    // the lips and the mouth
    const lips = Math.exp(-((X / (wide * 1.05)) ** 4) - ((y - lipY) / 0.0125) ** 2 - ((z - F.lip[2]) / 0.026) ** 2); y += (y - lipY) * 0.3 * f.lips * lips; z += 0.0018 * f.lips * lips;
    x *= 1 + 0.07 * f.mouth * Math.exp(-((X / 0.034) ** 2) - ((y - lipY) / 0.02) ** 2 - ((z - F.lip[2]) / 0.03) ** 2);
    x += sd * 0.0052 * f.ears * ear;
    // the whole head: narrower or broader, longer or shorter below the eyes
    x *= 1 + 0.024 * f.width * head; if (y < E[1]) y = E[1] + (y - E[1]) * (1 + 0.026 * f.length * smooth(neck, neck + 0.07, y));
    a[i] = x; a[i + 1] = y; a[i + 2] = z;
  };
}

/** The body fuller (or leaner) by `girth` about its bones: the belly most, the chest and the seat, the limbs half as much. */
function fatten(o, S, at, girth, woman) {
  const J = o.geometry.attributes.skinIndex, W = o.geometry.attributes.skinWeight, a = S.a, names = o.skeleton.bones.map((b) => b.name);
  const LIMB = { LeftArm: ['LeftArm', 'LeftForeArm', 0.55], LeftForeArm: ['LeftForeArm', 'LeftHand', 0.4], LeftUpLeg: ['LeftUpLeg', 'LeftLeg', 0.55], LeftLeg: ['LeftLeg', 'LeftFoot', 0.35] };
  for (const k of Object.keys(LIMB)) LIMB[k.replace('Left', 'Right')] = [LIMB[k][0].replace('Left', 'Right'), LIMB[k][1].replace('Left', 'Right'), LIMB[k][2]];
  const limb = names.map((n) => LIMB[n] && { p: at[LIMB[n][0]], d: at[LIMB[n][1]].clone().sub(at[LIMB[n][0]]), k: LIMB[n][2] }), trunk = names.map((n) => /^(Hips|Spine\d?|LeftShoulder|RightShoulder|Neck)$/.test(n));
  const waist = (at.Hips.y + at.Spine2.y) / 2 + 0.02, up = at.Spine2.y, z0 = at.Spine.z + 0.015, v = new V3(), c = new V3();
  for (let i = 0; i < S.n; i++) {
    v.fromArray(a, i * 3); let dx = 0, dy = 0, dz = 0;
    for (let j = 0; j < 4; j++) {
      const w = W.getComponent(i, j); if (w <= 0) continue; const b = J.getComponent(i, j);
      if (trunk[b]) {
        const belly = Math.exp(-(((v.y - waist) / 0.15) ** 2)), seat = Math.exp(-(((v.y - at.Hips.y + 0.02) / 0.13) ** 2)), chest = Math.exp(-(((v.y - up) / 0.16) ** 2)), front = v.z > z0 ? 1 : 0.35;
        const k = girth * (0.95 * belly + (woman ? 0.95 : 0.6) * seat + 0.5 * chest); dx += w * v.x * k * 0.85; dz += w * (v.z - z0) * k * (front * (1.25 * belly + 0.5) + (v.z < z0 ? 0.5 * seat : 0));
        if (girth > 0.18 && v.z > z0) dy -= w * 0.05 * (girth - 0.18) * belly;
      } else if (limb[b]) { const L = limb[b], t = clamp(c.copy(v).sub(L.p).dot(L.d) / L.d.lengthSq()); c.copy(L.p).addScaledVector(L.d, t); dx += w * (v.x - c.x) * girth * L.k; dy += w * (v.y - c.y) * girth * L.k; dz += w * (v.z - c.z) * girth * L.k; }
    }
    a[i * 3] += dx; a[i * 3 + 1] += dy; a[i * 3 + 2] += dz;
  }
}

// ---------------------------------------------------------------- what they wear
let knit = null, WEAR = null;
/** One material for all of it (its colours on its corners), with the thread of the cloth. */
function wear() {
  if (WEAR) return WEAR;
  const N = 64, d = new Uint8Array(N * N * 4), h = (x, y) => { const u = ((x % 16) + 16) % 16 / 16, v = ((y + (u < 0.5 ? u : 1 - u) * 12) % 8 + 8) % 8 / 8; return Math.sin(Math.PI * Math.min(1, Math.abs(u - 0.5) * 2.2)) * 0.6 + 0.4 * Math.sin(Math.PI * v); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = h(x + 1, y) - h(x - 1, y), dy = h(x, y + 1) - h(x, y - 1), l = Math.hypot(dx, dy, 1.6), o = (y * N + x) * 4; d[o] = 127.5 - 127.5 * dx / l; d[o + 1] = 127.5 - 127.5 * dy / l; d[o + 2] = 127.5 + 127.5 * 1.6 / l; d[o + 3] = 255; }
  knit = new THREE.DataTexture(d, N, N); knit.wrapS = knit.wrapT = THREE.RepeatWrapping; knit.magFilter = THREE.LinearFilter; knit.minFilter = THREE.LinearMipmapLinearFilter; knit.generateMipmaps = true; knit.anisotropy = 4; knit.needsUpdate = true;
  WEAR = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, normalMap: knit, side: THREE.DoubleSide }); WEAR.name = 'worn'; WEAR.userData.shared = true;
  return WEAR;
}

/** Shapes put together, each in its colour, into one: add(positions, uvs, triangles, colour, thread (how strong the weave shows)). */
class Cloth {
  constructor() { this.p = []; this.uv = []; this.c = []; this.i = []; }
  add(p, uv, tri, col, weave = 1) { const b = this.p.length / 3, n = p.length / 3; this.p.push(...p); for (let k = 0; k < n; k++) { this.uv.push(uv[k * 2] * weave, uv[k * 2 + 1] * weave); const s = col.length > 3 ? col[k + 3] : 1; this.c.push(col[0] * s, col[1] * s, col[2] * s); } for (const t of tri) this.i.push(t + b); return this; }
  geo(g, col, weave = 0.0) { const P = g.attributes.position; return this.add(Array.from(P.array), Array.from({ length: P.count * 2 }, (_, k) => (weave ? g.attributes.uv.array[k] : 0)), g.index ? Array.from(g.index.array) : Array.from({ length: P.count }, (_, k) => k), col, weave || 1); }
  mesh(origin) {
    if (!this.i.length) return null;
    const g = new THREE.BufferGeometry(), a = new Float32Array(this.p); for (let k = 0; k < a.length; k += 3) { a[k] -= origin.x; a[k + 1] -= origin.y; a[k + 2] -= origin.z; }
    g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 3)); g.setIndex(this.i); g.computeVertexNormals(); g.userData.cached = true;
    const m = new THREE.Mesh(g, wear()); m.frustumCulled = false; m.receiveShadow = true; return m;
  }
}

/** A band of cloth wound along closed points: folded lengthways, thick and thin, `fat` m about its middle. */
function band(pts, n, fat, seed) {
  const C = new THREE.CatmullRomCurve3(pts, true), m = 18, p = [], uv = [], tri = [], mid = pts.reduce((a, q) => a.add(q), new V3()).divideScalar(pts.length), o = new V3();
  for (let i = 0; i <= n; i++) { const t = i / n, c = C.getPointAt(t % 1); o.copy(c).sub(mid).setY(0).normalize(); for (let j = 0; j <= m; j++) { const a = j / m * Math.PI * 2, r = fat * (1 + 0.16 * Math.sin(a * 5 + t * 14 + seed * 2) + 0.1 * Math.sin(a * 3 - t * 25 + seed)); p.push(c.x + o.x * Math.cos(a) * r * 0.72, c.y + Math.sin(a) * r * 1.22, c.z + o.z * Math.cos(a) * r * 0.72); uv.push(t * 6, j / m); if (i && j) { const q = i * (m + 1) + j, w = q - m - 1; tri.push(w - 1, q - 1, q, w - 1, q, w); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(tri); return g;
}

/** A stuffed block, half as wide, high and deep as told; round: 1 an egg, 0 a box. */
function block(w, h, d, round) {
  const g = new THREE.SphereGeometry(1, 18, 12), P = g.attributes.position, f = (x) => Math.sign(x) * Math.abs(x) ** round;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), c = Math.hypot(x, z) || 1e-6; P.setXYZ(i, f(x / c) * f(c) * w, f(y) * h, f(z / c) * f(c) * d); }
  return g;
}

/** A flat strap along a curve: half as wide as `wide`, `thick` m, lying against what it goes round (mid: the middle of that). */
function strap(C, n, wide, thick, mid) {
  const p = [], uv = [], tri = [], o = new V3(), t = new V3(), w = new V3();
  for (let i = 0; i <= n; i++) { const c = C.getPointAt(i / n); C.getTangentAt(i / n, t); o.copy(c).sub(mid); o.x *= 0.35; o.addScaledVector(t, -o.dot(t)).normalize(); w.crossVectors(t, o).normalize(); for (const [k, [a, b]] of [[-1, 0], [-0.8, 1], [0.8, 1], [1, 0], [-1, 0]].entries()) { p.push(c.x + w.x * a * wide + o.x * b * thick, c.y + w.y * a * wide + o.y * b * thick, c.z + w.z * a * wide + o.z * b * thick); uv.push(i / n * 6, k / 4); if (i && k) { const q = i * 5 + k, v = q - 5; tri.push(v - 1, q - 1, q, v - 1, q, v); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(tri); g.computeVertexNormals(); return g;
}

/**
 * How big their skull is: a function of the way out from its middle C (a unit vector), m. pts: the corners of the head (one after
 * another) over the rim.
 */
function skull(pts, C) {
  const D = []; for (let i = 0; i < pts.length; i += 3) { const x = pts[i] - C.x, y = pts[i + 1] - C.y, z = pts[i + 2] - C.z, l = Math.hypot(x, y, z); if (l > 0.03) D.push(x / l, y / l, z / l, l); }
  return (d) => { let far = 0, sum = 0, all = 0; for (let i = 0; i < D.length; i += 4) { const c = d.x * D[i] + d.y * D[i + 1] + d.z * D[i + 2]; if (c < 0.93) continue; const w = ((c - 0.93) / 0.07) ** 3; sum += w * D[i + 3]; all += w; far = Math.max(far, c > 0.985 ? D[i + 3] : 0); } return all ? Math.max(sum / all, far * 0.985) : 0.1; };
}

const TURN = 40, ROWS = 12;
/**
 * A hat's shell over a skull (size: skull), from its rim (rim(a): how high it is at `a`, 0 ahead) to the top; thick(a, t): how far it
 * stands off (t: 0 the rim, 1 the top); hang(a): how far it comes down below the rim. Into cloth K, in colour col (shade(a, t)).
 */
function shell(K, C, size, rim, thick, col, { shade = () => 1, hang = null, weave = 9 } = {}) {
  const p = [], uv = [], c = [...col], tri = [], d = new V3(), rows = ROWS + (hang ? 3 : 0);
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= TURN; i++) {
    const a = i / TURN * Math.PI * 2, below = hang ? Math.max(0, 3 - j) / 3 : 0, t = Math.max(0, j - (hang ? 3 : 0)) / ROWS, y0 = rim(a) - C.y;
    // (from the rim's way out to straight up)
    const r0 = 0.1, e0 = Math.atan2(y0, r0), e = e0 + (Math.PI / 2 - e0) * t;
    d.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); const r = size(d) + thick(a, t);
    const drop = hang ? hang(a) * below : 0; p.push(C.x + d.x * r * (1 + 0.06 * (hang ? below : 0)), C.y + d.y * r - drop, C.z + d.z * r * (1 + 0.04 * (hang ? below : 0))); uv.push(i / TURN * 5, (j / rows) * 1.6); c.push(shade(a, t) * (1 - 0.12 * below));
    if (j && i) { const q = j * (TURN + 1) + i, w = q - TURN - 1; tri.push(w - 1, w, q, w - 1, q, q - 1); }
  }
  K.add(p, uv, tri, c, weave);
}

/** What is on someone's head, face, neck and back, cut to them: { head, neck, back } (meshes or null), and how high the hat's rim is. */
function outfit(g, F, P, at) {
  const W = g.wears, H = new Cloth(), N = new Cloth(), B = new Cloth(), dark = [0.018, 0.018, 0.02]; let rim = null, press = null;
  const E = F.eye, body = P.body, head = P.head;
  if (W.head) {
    const col = lin(W.headColour), k = W.head, top = []; let zb = 0, zf = 0; for (let i = 0; i < head.length; i += 3) { if (Math.abs(head[i + 1] - E[1] - 0.03) < 0.02 && Math.abs(head[i]) < 0.03) { zb = Math.min(zb, head[i + 2]); zf = Math.max(zf, head[i + 2]); } }
    const C = new V3(0, E[1] + 0.03, (zb + zf) / 2 - 0.004), R = { beanie: [0.034, -0.012], trapper: [0.04, -0.008], cap: [0.043, 0.004], brim: [0.043, 0.006], turban: [0.03, 0.0], headcloth: [0.05, -0.05] }[k];
    // (the rim: over the brow ahead, lower behind, over the ears between)
    rim = (a) => E[1] + R[0] + (R[1] - R[0]) * (0.5 - 0.5 * Math.cos(a)) ** 0.85; for (let i = 0; i < head.length; i += 3) if (head[i + 1] > E[1] - 0.03 && Math.abs(head[i]) < 0.082) top.push(head[i], head[i + 1], head[i + 2]);
    // (big hair is pressed down under a hat: the hat goes by the skull)
    for (let i = 0; i < top.length; i += 3) { const x = top[i] - C.x, y = top[i + 1] - C.y, z = top[i + 2] - C.z, l = Math.hypot(x, y, z), k = Math.min(1, (0.116 + 0.006 * Math.abs(z) / (l || 1)) / (l || 1)); top[i] = C.x + x * k; top[i + 1] = C.y + y * k; top[i + 2] = C.z + z * k; }
    const size = skull(top, C), w = (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
    { const d = new V3(); press = (a, i) => { d.set(a[i] - C.x, a[i + 1] - C.y, a[i + 2] - C.z); const l = d.length() || 1; if (a[i + 1] < rim(Math.atan2(d.x, d.z)) + 0.004) return; const r = size(d.divideScalar(l)) - 0.003; if (l > r) { a[i] = C.x + d.x * r; a[i + 1] = C.y + d.y * r; a[i + 2] = C.z + d.z * r; } }; }
    if (k === 'beanie') shell(H, C, size, rim, (a, t) => (t < 0.27 ? 0.0115 : 0.008 + 0.006 * smooth(0.3, 0.75, t) + 0.006 * smooth(1.2, 3, w(a)) * smooth(0.3, 0.7, t)), col, { shade: (a, t) => (t < 0.27 ? 1.12 : t < 0.35 ? 0.72 : 1) * (0.94 + 0.06 * Math.cos(a * 30)) });
    else if (k === 'trapper') {
      const fur = [0.24, 0.17, 0.1]; shell(H, C, size, rim, (a, t) => 0.012 + 0.005 * smooth(0.2, 0.7, t), col, { weave: 0 });
      shell(H, C, size, (a) => rim(a) - 0.002, (a, t) => (t < 0.42 ? 0.012 + 0.015 * smooth(1.5, 0.9, w(a)) * Math.sin(Math.PI * clamp(t / 0.42)) ** 0.5 : 0), fur, { weave: 0, shade: (a, t) => (0.75 + 0.5 * ((Math.sin(a * 41) + Math.sin(a * 73 + t * 50)) * 0.25 + 0.5)) });
      shell(H, C, size, (a) => rim(a) + 0.02, (a, t) => (t < 0.3 ? 0.019 : 0), fur, { weave: 0, hang: (a) => 0.095 * smooth(0.98, 1.2, w(a)) * smooth(2.35, 2.05, w(a)) + 0.012, shade: (a, t) => 0.8 + 0.35 * (Math.sin(a * 61) * 0.5 + 0.5) });
    } else if (k === 'headcloth') {
      shell(H, C, size, rim, (a, t) => 0.011 + 0.004 * Math.sin(a * 7 + t * 5) + 0.012 * smooth(1.4, 3, w(a)) * (1 - t), col, { hang: (a) => 0.17 * smooth(1.25, 2.1, w(a)), shade: (a, t) => 0.88 + 0.16 * Math.sin(a * 9 + t * 6), weave: 16 });
    } else if (k === 'turban') shell(H, C, size, rim, (a, t) => 0.009 + 0.022 * Math.sin(Math.PI * clamp(t * 0.9 + 0.14)) ** 1.1 * 0.8 + 0.004 * Math.sin(t * 30 + Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * 2.6), col, { shade: (a, t) => 0.84 + 0.22 * Math.sin(t * 30 + Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * 2.6), weave: 14 });
    else {
      // (a cap's crown sits close and has a peak; a hat's stands up, its top pinched, its brim all round)
      const hat = k === 'brim'; shell(H, C, size, rim, (a, t) => (hat ? 0.007 + 0.021 * smooth(0.15, 0.6, t) - 0.016 * smooth(0.75, 1, t) * (0.4 + 0.6 * Math.cos(a) ** 2) : 0.006 + 0.004 * smooth(0.3, 0.8, t)), col, { weave: hat ? 0 : 6, shade: (a, t) => (hat && t < 0.2 ? 0.45 : 1) });
      const p = [], uv = [], c = [...col], tri = [], n = hat ? 40 : 16, m = 5, d = new V3();
      for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
        const a = hat ? i / n * Math.PI * 2 : (i / n - 0.5) * 2.0, y = rim(a), e = Math.atan2(y - C.y, 0.1); d.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); const r = size(d) + 0.006, q = j / m, X = C.x + d.x * r, Z = C.z + d.z * r;
        if (hat) { const o = 0.074 * q; p.push(X + Math.sin(a) * o, y + 0.004 - 0.012 * q * Math.cos(a) ** 2 + 0.03 * (Math.abs(Math.sin(a)) ** 3) * q * q, Z + Math.cos(a) * o); } else { const o = 0.072 * q * Math.sqrt(Math.max(0, 1 - (a / 1.12) ** 2)); p.push(X * (1 - 0.05 * q), y + 0.003 - 0.016 * q - 0.26 * X * X * 10 * q * 0.35, Z + o); }
        uv.push(0, 0); c.push(hat ? 0.95 : 0.86);
        if (j && i) { const q2 = j * (n + 1) + i, w2 = q2 - n - 1; tri.push(w2 - 1, q2, w2, w2 - 1, q2 - 1, q2); }
      }
      H.add(p, uv, tri, c);
    }
  }
  if (W.glasses) {
    const sun = W.glasses === 2, z = Math.max(F.brow[2], E[2] + 0.02) + 0.008, x = Math.abs(at.LeftEye.x), y = E[1] - 0.002, frame = sun ? dark : [0.05, 0.035, 0.025];
    // (each a rounded square, sagging a little at its outer corner)
    const loop = Array.from({ length: 26 }, (_, i) => { const t = i / 26 * Math.PI * 2, c = Math.cos(t), q = Math.sin(t), e = sun ? 0.62 : 0.72; return [Math.sign(c) * Math.abs(c) ** e * (sun ? 0.0262 : 0.0238), Math.sign(q) * Math.abs(q) ** e * (sun ? 0.0195 : 0.0168) - (sun ? 0.0035 : 0.001)]; });
    for (const s of [-1, 1]) {
      const pts = loop.map(([a, b]) => new V3(s * (x + 0.0025) + a, y + b * (1 + 0.12 * Math.sign(-b) * a * s / 0.024), z - 0.16 * a * s)); H.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 40, sun ? 0.0017 : 0.0012, 5, true), frame);
      if (sun) { const p = [s * (x + 0.0025), y - 0.0035, z], uv = [0, 0], tri = []; for (const [i, q] of pts.entries()) { p.push(q.x, q.y, q.z - 0.0006); uv.push(0, 0); tri.push(0, i + 1, (i + 1) % pts.length + 1); } H.add(p, uv, tri, [0.006, 0.007, 0.008]); }
      const a = new V3(s * (x + 0.0265), y + 0.006, z - 0.0045), b = new V3(s * (0.0765 + 0.0018 * g.face.width), y + 0.006, E[2] - 0.082), l = a.distanceTo(b), t = new THREE.CylinderGeometry(0.0012, 0.0014, l, 5); t.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), b.clone().sub(a).normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); H.geo(t, frame);
    }
    H.geo(new THREE.CylinderGeometry(0.0014, 0.0014, 2 * x - 0.042, 5).rotateZ(Math.PI / 2).translate(0, y + 0.004, z + 0.0035), frame);
  }
  // how far out the body goes at (x, y), ahead (1) or behind (-1)
  const skin = (x, y, sd) => { let z = -9 * sd; for (let i = 0; i < body.length; i += 3) if (Math.abs(body[i] - x) < 0.035 && Math.abs(body[i + 1] - y) < 0.03 && (body[i + 2] - z) * sd > 0) z = body[i + 2]; return z === -9 * sd ? 0.1 * sd : z; };
  if (W.scarf) {
    const col = lin(W.scarf), wool = g.country === 's' || g.country === 'h', fat = wool ? 0.027 : 0.016, y = at.Neck.y + (wool ? 0.012 : -0.002); let rx = 0, rf = -9, rb = 9;
    for (let i = 0; i < head.length; i += 3) if (Math.abs(head[i + 1] - y - 0.02) < 0.02) { rx = Math.max(rx, Math.abs(head[i])); rf = Math.max(rf, head[i + 2]); rb = Math.min(rb, head[i + 2]); }
    rx = clamp(rx, 0.055, 0.085); rf = clamp(rf, 0.03, 0.09); rb = clamp(rb, -0.09, -0.04); const z0 = (rf + rb) / 2, rz = (rf - rb) / 2;
    for (const [n, dy, o] of wool ? [[0, 0, 0.012], [1, 0.034, 0.004]] : [[0, 0, 0.012]]) { const pts = Array.from({ length: 22 }, (_, i) => { const a = i / 22 * Math.PI * 2; return new V3(Math.sin(a) * (rx + o + fat * 0.7), y + dy - 0.02 * Math.cos(a) + 0.006 * Math.sin(a * 3 + n * 2), z0 + Math.cos(a) * (rz + o + fat * 0.6)); }); N.geo(band(pts, 52, fat, n), col, wool ? 10 : 16); }
    if (wool) { const x = 0.045, p0 = new V3(x, y - 0.01, z0 + rz + 0.03), L = 0.27, q = [0, 0.33, 0.66, 1].map((t) => { const yy = p0.y - L * t; return new V3(x + 0.012 * t, yy, Math.max(skin(x, yy, 1), t < 0.2 ? p0.z : 0) + 0.014); }), tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q), 14, 0.024, 8, false); const A = tube.attributes.position; for (let i = 0; i < A.count; i++) { const cz = skin(A.getX(i), A.getY(i), 1); void cz; A.setX(i, x + (A.getX(i) - x) * 1.5); } N.geo(tube, col, 14); }
  }
  if (W.pack) {
    const col = lin(W.pack), y1 = at.Neck.y - 0.055, y0 = y1 - 0.44, zb = Math.min(skin(0, y1 - 0.1, -1), skin(0.08, y1 - 0.12, -1), skin(0, y0 + 0.12, -1)), y = (y0 + y1) / 2, web = [0.03, 0.03, 0.032];
    // (a sack, its lid down over it, a pocket behind and one at each side; a mat rolled on top; two straps with their buckles)
    B.geo(block(0.148, 0.225, 0.088, 0.42).translate(0, y, zb - 0.082), col, 10); B.geo(block(0.156, 0.046, 0.1, 0.5).translate(0, y1 - 0.012, zb - 0.088), col.map((q) => q * 0.82), 10);
    B.geo(block(0.1, 0.092, 0.034, 0.45).translate(0, y0 + 0.13, zb - 0.182), col.map((q) => q * 0.86), 10); for (const s of [-1, 1]) B.geo(block(0.03, 0.082, 0.06, 0.5).translate(s * 0.162, y0 + 0.105, zb - 0.08), col.map((q) => q * 0.74), 10);
    B.geo(new THREE.CylinderGeometry(0.046, 0.046, 0.36, 14).rotateZ(Math.PI / 2).translate(0, y1 + 0.062, zb - 0.085), [0.13, 0.15, 0.11], 8); for (const s of [-1, 1]) { B.geo(new THREE.TorusGeometry(0.0475, 0.004, 5, 16).scale(1, 1, 2.6).rotateY(Math.PI / 2).translate(s * 0.1, y1 + 0.062, zb - 0.085), web); B.geo(block(0.011, 0.11, 0.004, 0.3).translate(s * 0.062, y1 - 0.12, zb - 0.172), web); B.geo(block(0.017, 0.012, 0.006, 0.3).translate(s * 0.062, y1 - 0.14, zb - 0.177), [0.2, 0.2, 0.2]); }
    // (the straps: over the shoulders just as those go, down the chest and back under the arms)
    for (const s of [-1, 1]) {
      const x = 0.088, cy = y1 - 0.09, cz = (skin(s * x, cy, 1) + skin(s * x, cy, -1)) / 2, rim = []; for (let i = 0; i < body.length; i += 3) if (Math.abs(body[i] - s * x) < 0.034 && body[i + 1] > cy - 0.06) rim.push(Math.atan2(body[i + 1] - cy, body[i + 2] - cz), Math.hypot(body[i + 1] - cy, body[i + 2] - cz));
      const out = (a) => { let r = 0, all = 0; for (let i = 0; i < rim.length; i += 2) { const w = Math.max(0, 1 - Math.abs(rim[i] - a) / 0.32) ** 2 * rim[i + 1] ** 3; r += w * rim[i + 1]; all += w; } return all ? r / all : 0.1; }, pts = [];
      for (let k = 0; k <= 6; k++) { const a = Math.PI * (0.94 - 0.9 * k / 6), r = out(a) + 0.007; pts.push(new V3(s * (x - 0.006 + 0.012 * k / 6), cy + Math.sin(a) * r, cz + Math.cos(a) * r)); }
      for (const [a, d] of [[0.106, 0.16], [0.125, 0.25]]) pts.push(new V3(s * a, y1 - d, skin(s * a, y1 - d, 1) + 0.005)); pts.push(new V3(s * 0.158, y0 + 0.11, cz + 0.02), new V3(s * 0.13, y0 + 0.07, zb - 0.01));
      B.geo(strap(new THREE.CatmullRomCurve3(pts), 40, 0.021, 0.0045, new V3(0, cy, cz)), col.map((q) => q * 0.62), 14);
    }
  }
  return { head: H.mesh(at.Head), neck: N.mesh(at.Spine2), back: B.mesh(at.Spine2), rim, press };
}

/**
 * Someone made: { man (a scene to clone, theirs alone), u (their colours), hatTop (m: how high what is on their head goes, standing), dispose }.
 * base: their model, prepared; g: who they are (game/Looks.js genes).
 */
export function individual(base, g) {
  const man = SkeletonUtils.clone(base.man); man.updateMatrixWorld(true);
  const about = base.about, F = about.face, u = colours(about, g), at = {}, B = {}, S = {}, made = [];
  man.traverse((o) => { if (o.isBone) { B[o.name] = o; at[o.name] = new V3().setFromMatrixPosition(o.matrixWorld); } if (o.isSkinnedMesh) S[o.material.name] = o; });
  const mould = moulder(F, g.face, at.Neck.y, g.girth), P = {};
  for (const [k, o] of Object.entries(S)) {
    const T = standing(o), ear = o.geometry.attributes._face; if (k === 'Head') P.stand = T; o.geometry = own(o); made.push(o.geometry);
    if (k === 'look') fatten(o, T, at, g.girth, g.woman);
    else for (let i = 0; i < T.n; i++) mould(T.a, i * 3, ear ? ear.getZ(i) : 0);
    // (a longer beard stands off the face)
    if (k === 'Head' && g.beard.len > 0.25) { const N = o.geometry.attributes.normal, b = g.beard; for (let i = 0; i < T.n; i++) { const m = Math.max(b.full * ear.getY(i) * (b.chin ? smooth(0.35, 0.8, ear.getY(i)) : 1), b.tash * ear.getX(i) * 0.75); if (m > 0.05) { const d = 0.0075 * b.len * smooth(0.1, 0.8, m); T.a[i * 3] += N.getX(i) * d; T.a[i * 3 + 1] += N.getY(i) * d - 0.004 * b.len * m * (T.a[i * 3 + 1] < F.under[1] - 0.01 ? 1 : 0); T.a[i * 3 + 2] += N.getZ(i) * d; } } }
    o.geometry.setAttribute('position', T.back());
    if (k === 'look') P.body = T.a; if (k === 'Head') P.head = T.a; if (k === 'hair') P.hair = T.a;
  }
  // (a helmet left off; and the mesh visor, that is drawn with the lashes, up out of the way: nobody could see who they are)
  if (g.bareHead && S.hat) { S.hat.parent.remove(S.hat); delete S.hat; }
  if (S.hair && g.model === 'sawyer') { const I = S.hair.geometry.index.array, a = P.hair, keep = []; for (let t = 0; t < I.length; t += 3) if ([0, 1, 2].every((k) => Math.abs(a[I[t + k] * 3]) < 0.062 && Math.abs(a[I[t + k] * 3 + 1] - F.eye[1]) < 0.022 && a[I[t + k] * 3 + 2] < F.eye[2] + 0.032)) keep.push(I[t], I[t + 1], I[t + 2]); S.hair.geometry.setIndex(keep); }
  const worn = outfit(g, F, P, at);
  if (worn.press && P.stand) { for (let i = 0; i < P.head.length; i += 3) worn.press(P.head, i); S.Head.geometry.setAttribute('position', P.stand.back()); }
  // (hair that would come through the hat: gone)
  if (worn.rim && S.hair) {
    const I = S.hair.geometry.index.array, a = P.hair, keep = []; let zb = 0, zf = 0; for (let i = 2; i < P.head.length; i += 3) { zb = Math.min(zb, P.head[i]); zf = Math.max(zf, P.head[i]); }
    for (let t = 0; t < I.length; t += 3) { const [p, q, r] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], x = (a[p] + a[q] + a[r]) / 3, y = (a[p + 1] + a[q + 1] + a[r + 1]) / 3, z = (a[p + 2] + a[q + 2] + a[r + 2]) / 3 - (zb + zf) / 2; if (y < worn.rim(Math.atan2(x, z)) - 0.004) keep.push(I[t], I[t + 1], I[t + 2]); }
    S.hair.geometry.setIndex(keep);
  }
  let hatTop = 0;
  for (const [m, b, k] of [[worn.head, 'Head', 'hat'], [worn.neck, 'Spine2', 'scarf'], [worn.back, 'Spine2', 'pack']]) { if (!m) continue; m.name = k; B[b].add(m); made.push(m.geometry); if (k === 'hat') { m.geometry.computeBoundingBox(); hatTop = m.geometry.boundingBox.max.y + at.Head.y; } }
  for (const [k, o] of Object.entries(S)) if (k === 'look' || k === 'Head' || k === 'hair') { o.material = personal(o.material, k, u); if (k === 'Head') o.material.normalScale.multiplyScalar(0.8 + 1.1 * smooth(0.4, 1, g.age)); if (k === 'look') o.material.normalScale.multiplyScalar(1.1); made.push(o.material); } else if (k === 'hat' && g.up) { o.material = o.material.clone(); made.push(o.material); }
  return { man, u, hatTop, dispose() { for (const q of made) { q.userData?.shaded?.dispose(); q.dispose(); } } };
}
