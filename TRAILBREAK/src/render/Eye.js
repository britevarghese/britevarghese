// How wide an eye opens where little light comes, for 'low' graphics, which has no picture of its own to measure (from 'medium' up render/Post.js meters
// each frame): told by what is known without asking the graphics card, the crowns overhead, the cloud before the sun, how low it stands, and
// whether one looks out from a cab. It costs a few look-ups a frame.
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** How much wider: 1 in the open at noon to 1.4. shade: how much of the sky the trees shut out (0 to 1); sun: the share of it that gets through the cloud; el: how high it stands (degrees). At night as it is. */
export function eyeFor({ shade = 0, cab = false, sun = 1, el = 45 } = {}) {
  const dim = 0.9 * clamp(shade) + 0.5 * (1 - clamp(sun)) + 0.4 * (1 - ease(5, 28, el)) + (cab ? 0.25 : 0);
  return 1 + 0.4 * (1 - Math.exp(-1.6 * dim)) * ease(-3, 6, el);
}

/** The shade of the trees along the way one looks: at the eye and a few places before it, the nearer the more. at(x, z): 0 to 1; dir: the way, level. */
export function shadeAhead(at, x, z, dx, dz) { let s = 0, w = 0; for (const [d, k] of [[0, 1], [8, 1], [18, 0.8], [32, 0.5]]) { s += k * at(x + dx * d, z + dz * d); w += k; } return s / w; }
