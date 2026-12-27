// The graphics level a session starts at (the game then holds 60 frames a second: core/Game.js perf steps it down when
// the machine can't keep up, and back up when it runs smoothly again).
//
// Every session used to start at the player's chosen level, 'high' unless they picked another, and a machine that
// couldn't draw it spent the first half minute finding that out, stuttering through two steps down, just when the
// open world is loading as well: every time the game was started. Now a session starts where the last one settled on
// this machine (settings.autoStart), and the very first by the graphics card's name: one known to be slow starts lower
// and steps up if it runs smoothly, so the start is smooth either way. A player who picks a level themselves gets it,
// always.

export const LEVELS = ['low', 'medium', 'high', 'ultra', 'max'];
/** As a player reads it. */
export const levelName = (q) => (q === 'max' ? 'Maximum' : q);
/** Whether a level draws all that `least` does. */
export const atLeast = (level, least) => LEVELS.indexOf(level) >= LEVELS.indexOf(least);

/** A graphics card's own name, out of what WebGL calls it: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x2504) Direct3D11 vs_5_0 ps_5_0, D3D11)' is NVIDIA GeForce RTX 3060. */
export function cardName(gpu = '') {
  const g = String(gpu), m = /^ANGLE \(([^,]+), (.*), [^,]*\)$/.exec(g);
  const name = (m ? m[2] : g).replace(/^ANGLE Metal Renderer: /, '').replace(/\s*\(0x[0-9a-f]+\)/gi, '').replace(/\((TM|R)\)/gi, '').replace(/\s+(Direct3D|OpenGL|vs_).*$/i, '').replace(/^Vulkan [\d.]+ \((.*)\)$/i, '$1');
  return name.replace(/\s+/g, ' ').trim();
}

const SOFTWARE = /swiftshader|llvmpipe|software|basic render|softpipe/i;
/** Graphics built into the processor (Arc cards, though Intel's, are cards of their own). */
const BUILT_IN = /intel(?!.*\barc\b)|radeon(\s*\(tm\))?\s+(graphics|vega \d+ graphics|\d{3}m)\b|vega \d+ graphics/i;

/** A card strong enough to start at 'ultra' where the player has not picked a level (the others go up to it if they hold 'high' with room): the middle of the last few years' ranges and up. */
export function strongCard(gpu = '') {
  const g = String(gpu);
  return /\bRTX\s?(20[78]0|[345]0[6-9]0|A[4-6]000)\b/i.test(g) || /\bRX\s?(6[7-9]\d\d|7[6-9]\d\d|9\d\d\d)\b/i.test(g) || /apple m\d+ (max|ultra)/i.test(g);
}

const NVIDIA = 0x10de, AMD = 0x1002, INTEL = 0x8086;
/**
 * What draws the game, and what to do when it isn't the PC's best: gpu, WebGL's name for the card; cards, the PC's own
 * ([{ vendor, active }], the Windows app's: none in a browser). { gpu, name, kind: 'software' | 'built-in' | 'card', advice:
 * a line for the player, or '' }.
 */
export function cardAdvice(gpu = '', cards = []) {
  const name = cardName(gpu), g = String(gpu);
  if (SOFTWARE.test(g)) return { gpu: g, name, kind: 'software', advice: 'The processor is drawing the game, not a graphics card: it will be slow. Install your graphics card\'s newest driver, and turn on hardware acceleration in the browser if you play in one.' };
  if (!BUILT_IN.test(g)) return { gpu: g, name, kind: 'card', advice: '' };
  // (a second maker's chip beside the built-in one is the faster of the two)
  const other = cards.find((c) => c.vendor === NVIDIA || (c.vendor === AMD && cards.some((q) => q.vendor === INTEL)));
  const makes = other?.vendor === NVIDIA ? 'an NVIDIA' : 'an AMD';
  return { gpu: g, name, kind: 'built-in', advice: other ? `This PC also has ${makes} graphics card, which is faster. In Windows' graphics settings set TRAILBREAK to High performance, then start it again.` : '' };
}

/**
 * The level to start at the first time, from the graphics card's name (WebGL's unmasked renderer) and whether it is a
 * phone or tablet: 'low' for a software renderer or an old integrated chip, 'medium' for integrated graphics, phones and
 * small laptop cards (and anything unknown: it steps up in a quarter of a minute if the machine has more), 'high' for a
 * card made for games.
 */
export function guessLevel(gpu = '', touch = false) {
  const g = String(gpu);
  if (/swiftshader|llvmpipe|software|basic render|softpipe/i.test(g)) return 'low';
  if (touch) return 'medium';
  if (/nvidia|geforce|quadro|rtx/i.test(g)) return /\bMX\s?\d|\bGT\s?\d{3}|\b[1-9]\d{2}M[X]?\b|quadro (k|p)?\d{3}\b/i.test(g) ? 'medium' : 'high';
  if (/\barc\b/i.test(g)) return 'high';
  if (/intel/i.test(g)) return /iris|uhd|xe\b/i.test(g) ? 'medium' : 'low';
  if (/apple m\d|apple gpu/i.test(g)) return 'high';
  if (/radeon|amd|ati /i.test(g)) return /\bRX\s?\d|radeon pro|firepro|\bW\d{4}/i.test(g) ? 'high' : 'medium';
  return 'medium';
}

/**
 * The level the game goes up to where the player has not picked one: all there is ('max') on a strong graphics card, 'ultra' on
 * the others made for games, 'high' on graphics built into the processor. Whether the card holds it is seen, not guessed (verdict).
 */
export const ownLevel = (gpu = '', touch = false) => (touch || guessLevel(gpu) !== 'high' ? 'high' : strongCard(gpu) ? 'max' : 'ultra');

/**
 * Whether a card that holds 'ultra' smoothly has the room for 'max', about twice the work: gpu, its ms a frame now (null: not
 * told, then it is tried and seen); budget, the ms there are; extra: how many steps finer 'ultra' is drawn (finer), which 'max' starts without.
 */
export const roomForMax = (gpu, budget, extra = 0) => gpu === null || gpu / 1.44 ** extra < budget * 0.42;

/**
 * What the last few seconds say of the graphics level: 'slow' (too much for this machine), 'fast' (it holds, with room for
 * more) or 'well' (leave it). fps: frames a second drawn; hz: what the screen shows; gpu: ms the graphics card takes over a
 * frame (null: the browser doesn't say); draw: ms the processor takes to hand it one; coming: maps still coming in.
 *
 * A slow spell counts against the graphics only where they are what is slow. The processor busy with something else (a map
 * being put together, another program) used to take a strong card down to 'medium', which did nothing for the frames; and a
 * screen that shows 48 or 50 a second was taken for a machine that couldn't draw 60.
 */
export function verdict({ fps, hz = 60, gpu = null, draw = 0, coming = false }) {
  const full = Math.min(60, hz || 60), budget = 1000 / full;
  if (fps < full * 0.87) {
    if (draw > budget * 0.5 || (gpu !== null && gpu > budget * 0.7)) return 'slow';
    return gpu === null && !coming ? 'slow' : 'well';
  }
  return fps >= full * 0.965 && (gpu === null || gpu < budget * 0.55) ? 'fast' : 'well';
}

/** How much finer than the screen 'ultra' may be drawn: step n of the way, its pixels a side for one of the screen's (dpr), at most for so many pixels (w x h) in all. */
export function finer(dpr, n, w = 1920, h = 1080) {
  const base = dpr < 1.5 ? dpr * 1.25 : Math.min(dpr, 2), most = Math.max(2, dpr), fit = Math.sqrt(MOST_PIXELS / (w * h));
  return Math.max(Math.min(base, most), Math.min(base * 1.2 ** n, most, fit));
}
const MOST_PIXELS = 13e6;                                  // (a 4K screen's, and half as many again)

/**
 * 'low' has no level below it: how many steps coarser than the screen it is drawn (n now, up to `most`; render/Renderer.js
 * COARSE), a step at a time, for a card that is too slow even so, and finer again once it has the room. Only where the card
 * is what is slow (verdict's own measure): fewer pixels do nothing for a processor. The first step for a smooth 60, the others
 * only under 40 a second: a picture that coarse is worth it only where the game would stutter. p: what it remembers between
 * its looks, some seconds apart; clock: s.
 */
export function coarseStep(p, { n, most, says, gpu = null, draw = 0, fps = 60, hz = 60, clock = 0 }) {
  const budget = 1000 / Math.min(60, hz || 60), card = gpu === null ? draw < budget * 0.5 : gpu > budget * 0.7;
  p.low = says === 'slow' && card && (n < 1 || fps < 40) ? (p.low || 0) + 1 : 0;
  p.back = says === 'fast' ? (p.back || 0) + 1 : 0;
  if (p.low >= 2 && n < most) {
    if (clock - (p.finerAt ?? -1e9) < 40) p.coarseStuck = true;         // (it couldn't hold the finer one: not tried again)
    p.low = p.back = 0; return n + 1;
  }
  if (p.back >= 4 && n > 0 && !p.coarseStuck) { p.finerAt = clock; p.low = p.back = 0; return n - 1; }
  return n;
}

/**
 * Where this session starts: null for the chosen level itself (the player picked one, or the machine holds it), else the
 * lower level to start at. settings: { quality, autoQuality, autoStart ('' once it held the chosen level) }.
 */
export function startLevel(settings, gpu = '', touch = false) {
  if (settings.autoQuality === false) return null;
  const chosen = LEVELS.indexOf(settings.quality || 'high');
  // (it held all there was, when that was 'ultra': 'max' is gone up to from there, not started at)
  if (settings.autoStart === '' && settings.quality === 'max' && settings.autoTop !== 'max') return 'ultra';
  const at = settings.autoStart === undefined ? (!touch && strongCard(gpu) ? 'ultra' : guessLevel(gpu, touch)) : settings.autoStart;
  const i = LEVELS.indexOf(at);
  return i >= 0 && i < chosen ? LEVELS[i] : null;
}

/**
 * The level to start at after the graphics card was reset under the game (render/Renderer.js watchContext; at: when, ms;
 * now): one down from what it would be for the next ten minutes' starts, whoever picked it, so it does not go round and
 * round. Null: as it would be.
 */
export function afterReset(level, at, now = Date.now()) {
  const i = LEVELS.indexOf(level);
  return at > 0 && now - at < 600e3 && now >= at && i > 0 ? LEVELS[i - 1] : null;
}

/** Sessions after a step up that didn't hold before the game tries one again (a machine that can't isn't made to stutter for it every time). */
export const HOLD_SESSIONS = 4;

/**
 * The game's level changed by itself (level; stuck: it stepped up and couldn't hold it): what to keep for the next
 * session, into settings.
 */
export function rememberLevel(settings, level, stuck = false) {
  settings.autoStart = level === (settings.quality || 'high') ? '' : level;
  if (settings.autoStart === '') settings.autoTop = level;
  if (stuck) settings.autoHold = HOLD_SESSIONS;
}

/**
 * What a graphics level draws with that a material's shader is compiled for (three.js keeps a program for each state a
 * material is drawn in): post, the frame drawn into post-processing's target and not onto the screen (the tone curve
 * is then the last pass's, not each material's own). 'medium' and all above it draw so, 'low' doesn't: between 'low'
 * and the others every shader is another one, and among the others none is. has: whether the browser can draw into
 * post-processing's targets at all (where it can't, every level draws onto the screen).
 */
export function drawnWith(level, { post = true } = {}) {
  return { post: post && level !== 'low' };
}

/**
 * Changes of the graphics level, each made once the level's shaders are ready: warm(level) compiles them in the
 * background (a promise), the game drawn as it was meanwhile; then apply() draws the new level. Made at once, the next
 * frame compiled every shader over again for the new level, the game stood still for it. The last change asked for is
 * the one made: one still waiting on its shaders when another is asked is dropped.
 */
export class LevelSwitch {
  constructor(warm, apply) {
    this.warm = warm; this.apply = apply;
    this.asked = 0;
    this.to = null;            // the level being changed to, while its shaders compile (what joins the scene meanwhile is compiled for it too)
  }

  /**
   * To `level`, from the level `drawn` now. set(): the change itself (the settings', or the game's own step), made
   * with it. Resolves true once drawn, false if another change was asked for meanwhile.
   */
  change(level, drawn, set) {
    const id = ++this.asked;
    const make = () => {
      if (id !== this.asked) return false;
      this.to = null;
      set?.();
      this.apply();
      return true;
    };
    if (level === drawn) return Promise.resolve(make());
    this.to = level;
    return Promise.resolve().then(() => this.warm(level)).catch(() => {}).then(make);
  }
}
