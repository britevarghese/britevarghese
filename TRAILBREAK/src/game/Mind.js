// The mind of the people about the place: a small language model of the game's own (a transformer, 1.5 million weights,
// taught by tools/mind: corpus.py is all it has ever heard). Told a moment of someone's day, word by word, it thinks of
// what they do next, what about, and what they say, a word at a time, each drawn from the odds it gives every word it
// knows. Pure arithmetic: no graphics card, no network, nothing leaves the machine. It runs in a worker of its own
// (game/mindWorker.js); the tests run it here.

/** The model, named by its content: the server lets the browser keep it for good. */
export const MIND_FILE = '/assets/mind/folk.bin?v=141b0511f8';

const WAYS = ['cruise', 'push', 'ease', 'low', 'wade', 'yield', 'horn', 'back', 'park', 'home'];

/** The names of its true places, by map: what the blanks in its words stand for (FORD, HILL, BOG, SPOT, HOME); land: the kind of country. */
export const PLACES = {
  mudwater: { land: 'mud', FORD: ['Widow Ford', 'Camp Ford'], HILL: ['Tower Knoll'], BOG: ['Blackwater Bog', 'the Pudding', 'Axle Eater', 'Old Hungry'], SPOT: ['the Old Mill', 'River Landing', 'the Drowned Wood'], HOME: 'Mudwater Camp' },
  timberfall: { land: 'wood', FORD: ['Creek Crossing', 'South Fork'], HILL: ['Baldy'], BOG: ['Skidder Sump', 'the Slash Pit'], SPOT: ['High Landing', 'the Cutover'], HOME: 'Timberfall Camp' },
  redledges: { land: 'rock', HILL: ['Dune Crest', 'West Butte', 'the High Shelf'], BOG: ['Red Gumbo'], SPOT: ['the Bowl', 'the Fins', 'the Narrows'], HOME: 'Red Ledges Camp' },
  highfell: { land: 'cold', HILL: ['the summit', 'East Top'], BOG: ['Black Hag', 'the Sponge', 'Gate Moss'], SPOT: ['the Tarn', 'the Shelf', 'Fell Gate'], HOME: 'the Fell Hut' },
  maw: { land: 'mud', FORD: ['East Ford'], HILL: ['Breaker Hill'], BOG: ['the Maw', 'the Throat', 'Third Sinker', 'Boot Thief', 'the Gullet'], SPOT: ['the Corduroy', 'Hungry Mile', 'the Fellers\' Hut'], HOME: 'Last Dry Camp' },
  redback: { land: 'mud', FORD: ['Red Ford'], HILL: ['Rope Hill', 'the Grease Pole', 'Redback Top'], BOG: ['Elephant Wallow', 'the Bull', 'the Trough'], SPOT: ['the Seven Gullies', 'the Slip', 'Drag End'], HOME: 'Redback Camp' },
  tailings: { land: 'mud', HILL: ['the Highwall', 'the Overlook', 'Spoil Ridge'], BOG: ['the Slurry', 'No Crust', 'Dumper\'s Grave'], SPOT: ['the Flooded Cut', 'the pit', 'the old adit'], HOME: 'Pithead Camp' },
  glasslake: { land: 'cold', HILL: ['Frostbite'], BOG: ['the Overflow'], SPOT: ['the Ice Road', 'the Buckle', 'the Ring', 'the Trapper\'s'], HOME: 'Icehouse Landing' },
  whitehorn: { land: 'cold', HILL: ['Whitehorn Top', 'the East Horn', 'the Blue Wall'], BOG: ['the Powder Bowl'], SPOT: ['the glacier', 'Avalanche Alley', 'the Col'], HOME: 'Whitehorn Hut' },
  sandsea: { land: 'rock', HILL: ['the Anvil', 'the Crest Line'], BOG: ['the Fesh Fesh', 'the Bowls'], SPOT: ['the Old Well', 'the corridor', 'the South Dunes'], HOME: 'Last Well' },
  kettle: { land: 'rock', HILL: ['the Camel Steps', 'the North Pass'], BOG: ['the Thin Crust', 'the Brine Hole'], SPOT: ['the Mile', 'the wadi', 'the Hamada'], HOME: 'Kettle Station' },
  kaadu: { land: 'tea', FORD: ['the Top Ford', 'the Lower Ford'], HILL: ['Tiger Rock', 'the East Hills'], BOG: ['the Tusker\'s Bath', 'the Footprints'], SPOT: ['Elephant Pool', 'the White Bank', 'the Old Fig', 'the bamboo'], HOME: 'the Forest Lodge' },
  norbu: { land: 'cold', FORD: ['the Nala'], HILL: ['Norbu La', 'the Cairn Steps', 'the Loops'], BOG: ['the First Slide', 'the Second Slide'], SPOT: ['the Balcony', 'the Frozen Lake', 'the gompa', 'the tea house'], HOME: 'Norbu Tea House' },
  cinder: { land: 'rock', HILL: ['the Rim', 'Little Sister', 'the Ash Slide'], BOG: ['the Black Sands'], SPOT: ['the Rift', 'Steam Valley', 'the hot springs', 'the Clinkers'], HOME: 'Cinderback Station' },
  slackwater: { land: 'mud', FORD: ["Boatman's Ford"], HILL: ['the bund', 'the Tiger Watch'], BOG: ['the Mudlark', 'Tiger Hole'], SPOT: ['the village', 'the Spit Light', 'Oyster Bar', 'the Flats'], HOME: 'Slackwater Landing' },
  goliath: { land: 'rock', HILL: ['Tip Head', 'the East Tip', 'the Old Ramp'], BOG: ['the Sump'], SPOT: ['the shovel', 'the crusher', 'Bench Six', 'the haul road'], HOME: 'the Site Office' },
  ngurumo: { land: 'rock', FORD: ['the Crossing'], HILL: ['Simba Kopje', 'the Escarpment'], BOG: ['Black Cotton', 'the Fever Wallow'], SPOT: ['the waterhole', 'the Korongo', 'the baobabs', 'the Hide'], HOME: 'Ngurumo Camp' },
  inchworm: { land: 'rock', FORD: ['the creek'], HILL: ['the headwall', 'the big dome'], BOG: ['the Notch'], SPOT: ['the Green Line', 'the Red Line', 'the slickrock', 'the climbers\' hut'], HOME: 'Inchworm Camp' },
  meridian: { land: 'coast', HILL: ['Summit View', 'the Observatory'], BOG: ['the lake shore'], SPOT: ['Bay Bridge', 'the lighthouse', 'the Flats', 'Halden Arch', 'the Long Straight Diner'], HOME: 'Port Meridian' },
  taiga: { land: 'wood', FORD: ['Bearwood Ford', 'Deep Ford'], HILL: ['Lookout Hill'], BOG: ['Blackwater Bog', 'the Mud Pit'], SPOT: ['the Log Landing', 'the Boulder Field'], HOME: 'Bearwood' },
  ashwood: { land: 'wood', FORD: ['Summit Ford', 'East Ford'], HILL: ['Corrie Summit', 'North Spire'], BOG: ['Cattail Bog'], SPOT: ['Mirror Lake', 'the Alder Mine', 'the Rock Garden'], HOME: 'Ashwood' },
  canyon: { land: 'rock', FORD: ['the Lal Shallows'], HILL: ['the Rim Lookout', 'the Chimneys'], BOG: ['the Mud Flats'], SPOT: ['Hidden Pool', 'Red Pool'], HOME: 'Lalghati' },
  pass: { land: 'cold', HILL: ['Cairn Ridge'], BOG: ['the Pass Hut Slough'], SPOT: ['Ashwood Pass'], HOME: 'the Pass Hut' },
  glen: { land: 'wood', HILL: ['Glen Head', 'Koyna Gap'], BOG: ['Koyna Slough'], SPOT: ['Koyna Dam'], HOME: 'Koyna' },
  kerala: { land: 'tea', FORD: ['Kadavu Ford'], HILL: ['Kurinji Top', 'Tower Hill'], BOG: ['Paddy Bottom'], SPOT: ['Thoovanam Pool', 'the tea factory', 'Anapara Rock'], HOME: 'Ponmala' },
  ghat: { land: 'tea', HILL: ['Ghat Top'], BOG: ['Kundalika Mire'], SPOT: ['Kundalika Bank'], HOME: 'the Ghat Dhaba' },
  forest: { land: 'tea', HILL: ['Cairn Saddle'], BOG: ['Jungle Wallow'], SPOT: ['the temple', 'Bhor Quarry'], HOME: 'Bhimashankar' },
  coast: { land: 'coast', HILL: ['the North Headland', 'the plateau'], BOG: ['Kashid Bog'], SPOT: ['Kashid Beach', 'the Ghat Viewpoint', 'Rocky Point'], HOME: 'Kashid' },
  korlai: { land: 'coast', FORD: ['Korlai Creek'], HILL: ['the fort'], BOG: ['the Korlai Mudflat'], SPOT: ['the lighthouse', 'Revdanda Beach'], HOME: 'Korlai' },
  borli: { land: 'town', HILL: ['Borli Ridge'], BOG: ['Borli Wallow'], SPOT: ['Supegaon Lake'], HOME: 'Borli' },
  tableland: { land: 'town', HILL: ['Table Land'], BOG: ['Table Land Mire'], SPOT: ['Devkund Gap'], HOME: 'Devkund' },
  windfarm: { land: 'town', HILL: ['Chalkewadi Ridge', 'West Ridge'], BOG: ['the Chalkewadi Sump'], SPOT: ['the turbines'], HOME: 'Chalkewadi' },
  deccan: { land: 'town', FORD: ['Kundalika Bend'], HILL: ['the Tamhini Viewpoint'], BOG: ['Black Cotton Flat'], SPOT: ['Shivsagar Lake', 'the mustard fields', 'the square'], HOME: 'Shivapur' },
};
// (a map without a river has no ford: that word is kept from them there)
const ANYWHERE = { land: 'wood', HILL: ['the hill'], BOG: ['the bog'], SPOT: ['the old road'], HOME: 'camp' };
export const placeOf = (id) => ({ ...ANYWHERE, ...PLACES[id] });
export const BLANKS = ['FORD', 'HILL', 'BOG', 'SPOT', 'HOME'];

const PROPER = new Set(['i', 'monday', 'tuesday', 'friday', 'sunday', 'june', 'march', 'may', 'steve', 'bruno', 'arjun', 'freya', 'tomas', 'amara', 'kenji', 'walter', 'nina', 'marcus', 'zoe', 'ravi']);
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/** The model's words as they are said: the blanks filled (place: placeOf; other: a name; rand: 0..1), sentences begun and spaced as they are written. */
export function spoken(words, place, other, rand = Math.random) {
  const named = {}; let out = '', start = true;
  words.forEach((w, i) => {
    if (/^[.,!?:]$/.test(w)) { out += w; if (w !== ',' && w !== ':') start = true; return; }
    let t = w;
    if (w === 'OTHER') t = cap(other || 'friend');
    else if (/^[A-Z]+$/.test(w)) t = named[w] ||= Array.isArray(place[w]) ? place[w][Math.floor(rand() * place[w].length)] : place[w] || w.toLowerCase();
    else if (PROPER.has(w) && !(w === 'may' && words[i - 1] !== 'in') && !(w === 'march' && !/^(in|remember)$/.test(words[i - 1] || ''))) t = cap(w);
    else if (w === 'bear' && words[i - 1] === 'dog') t = 'Bear';
    out += (out ? ' ' : '') + (start ? cap(t) : t); start = false;
  });
  return out;
}

/** The parts of a moment, in the order it was taught them. */
export function prompt(m) {
  const out = ['<go>', m.me, m.job, '@' + m.land, '@' + m.time, '@' + m.sky, '@' + m.truck, '@' + m.rig, '@' + m.dirt, '@' + m.dmg, '@' + m.with, '#' + m.last, '@turn' + (m.turn || 0)];
  if (m.ahead) out.push('@wheel', '@' + m.ahead, '@' + m.going);           // (at the wheel: what is ahead, and how it goes)
  if (m.heard) out.push('<heard>', '%' + m.heard.about, ...m.heard.words);
  return [...out, '<do>'];
}

export class Mind {
  /** data: folk.bin (an ArrayBuffer; tools/mind/export.py). */
  constructor(data) {
    const v = new DataView(data), n = v.getUint32(4, true);
    if (new TextDecoder().decode(new Uint8Array(data, 0, 4)) !== 'MIND') throw new Error('not a mind');
    const H = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 8, n))), W = {};
    for (const [name, kind, shape, at] of H.parts) {
      const from = 8 + n + at;
      if (kind === 'f') { W[name] = new Float32Array(data.slice(from, from + 4 * shape[0])); continue; }
      const [rows, cols] = shape, scale = new Float32Array(data.slice(from, from + 4 * rows)), q = new Int8Array(data, from + 4 * rows, rows * cols), a = new Float32Array(rows * cols);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) a[r * cols + c] = q[r * cols + c] * scale[r];
      W[name] = a;
    }
    this.words = H.words; this.index = new Map(H.words.map((w, i) => [w, i]));
    this.ctx = H.ctx; this.d = H.d; this.heads = H.heads; this.W = W;
    this.blocks = Array.from({ length: H.layers }, (_, l) => {
      const g = (k) => W[`blocks.${l}.${k}`];
      return { n1: [g('n1.weight'), g('n1.bias')], n2: [g('n2.weight'), g('n2.bias')], qkv: [g('qkv.weight'), g('qkv.bias')], out: [g('out.weight'), g('out.bias')], up: [g('up.weight'), g('up.bias')], down: [turned(g('down.weight'), H.d, 4 * H.d), g('down.bias')], K: new Float32Array(H.ctx * H.d), V: new Float32Array(H.ctx * H.d) };
    });
    // (what there is to do on one's feet, and at the wheel)
    const ways = new Set(WAYS); this.acts = H.words.flatMap((w, i) => (w[0] === '#' && !ways.has(w.slice(1)) ? [i] : [])); this.ways = H.words.flatMap((w, i) => (w[0] === '#' && ways.has(w.slice(1)) ? [i] : [])); this.abouts = H.words.flatMap((w, i) => (w[0] === '%' ? [i] : []));
    this.said = H.words.flatMap((w, i) => (/^[<@#%]/.test(w) && w !== '<end>' ? [] : [i]));
    this.odds = new Float32Array(H.words.length);
  }

  /** One word more, at place `at`: what it makes of it all so far (d numbers). */
  step(id, at) {
    const { d, heads, W } = this, hd = d / heads, x = new Float32Array(d), y = (this._y ||= new Float32Array(d)), z = (this._z ||= new Float32Array(3 * d)), s = (this._s ||= new Float32Array(d)), u = (this._u ||= new Float32Array(4 * d));
    for (let i = 0; i < d; i++) x[i] = W['word.weight'][id * d + i] + W['place.weight'][at * d + i];
    for (const b of this.blocks) {
      norm(x, b.n1, y); times(b.qkv, y, z);
      b.K.set(z.subarray(d, 2 * d), at * d); b.V.set(z.subarray(2 * d, 3 * d), at * d);
      s.fill(0);
      for (let h = 0; h < heads; h++) {
        // (how much each word before bears on this one)
        const o = h * hd, w = []; let top = -Infinity, sum = 0;
        for (let t = 0; t <= at; t++) { let a = 0; for (let i = 0; i < hd; i++) a += z[o + i] * b.K[t * d + o + i]; w[t] = a /= Math.sqrt(hd); if (a > top) top = a; }
        for (let t = 0; t <= at; t++) sum += w[t] = Math.exp(w[t] - top);
        for (let t = 0; t <= at; t++) { const a = w[t] / sum; for (let i = 0; i < hd; i++) s[o + i] += a * b.V[t * d + o + i]; }
      }
      times(b.out, s, y); for (let i = 0; i < d; i++) x[i] += y[i];
      norm(x, b.n2, y); times(b.up, y, u);
      const [D, D0] = b.down;
      for (let i = 0; i < d; i++) x[i] += D0[i];
      for (let j = 0; j < 4 * d; j++) { const a = u[j]; if (a > 0) for (let i = 0, k = j * d; i < d; i++) x[i] += a * D[k + i]; }
    }
    return x;
  }

  /** The odds (unscaled) of some words coming next. */
  next(x, among) {
    const { d, W, odds } = this, y = this._y;
    norm(x, [W['norm.weight'], W['norm.bias']], y);
    for (const w of among) { let a = 0; for (let i = 0, k = w * d; i < d; i++) a += y[i] * W['word.weight'][k + i]; odds[w] = a; }
    return odds;
  }

  /** One of `among`, drawn by the odds: warm: how freely (0 the likeliest always); bar(w): not that one. */
  draw(x, among, warm, rand, bar, lean) {
    const odds = this.next(x, among); let top = -Infinity, sum = 0;
    const ok = bar ? among.filter((w) => !bar(w)) : among;
    for (const w of ok) top = Math.max(top, odds[w]);
    // (nothing far less likely than the best: that is where nonsense comes from)
    const p = ok.map((w) => { const a = odds[w] - top + (lean ? Math.log(lean[this.words[w]] || 1) : 0); return a < -4.6 ? 0 : Math.exp(a / Math.max(0.01, warm)); });
    for (const a of p) sum += a;
    let r = rand() * sum;
    for (let i = 0; i < ok.length; i++) if ((r -= p[i]) <= 0 && p[i]) return ok[i];
    return ok[p.indexOf(Math.max(...p))];
  }

  /**
   * What someone does next: { act, about, words } (words: none for 'nothing'). m: the moment, as tools/mind/corpus.py has
   * them ({ me, job, land, time, sky, truck, rig, dirt, dmg, with, last, turn, heard: { about, words } }); can: the acts
   * there are to do there (all, left out); done: what there is no need to speak of again; without: words not to use (the
   * blanks this map has nothing for); hush: nothing said aloud; warm: how freely it thinks; lean: acts and topics they are
   * that many times likelier to take than they would be ({ '#drive': 4, '%weather': 2.5 }).
   */
  think(m, { can = null, done = [], without = [], hush = false, warm = 0.8, lean = null, rand = Math.random } = {}) {
    let x, at = 0;
    const unknown = [], take = (w) => { const i = this.index.get(w); if (i === undefined) { unknown.push(w); return; } x = this.step(i, at++); };
    const said = prompt(m); for (const w of said.slice(0, this.ctx - 26)) if (w !== '<do>') take(w);
    take('<do>');
    const act = this.draw(x, m.ahead ? this.ways : this.acts, 1, rand, can && ((w) => !can.includes(this.words[w].slice(1))), lean); x = this.step(act, at++);
    const none = this.index.get('%nothing'), about = hush ? none : this.draw(x, this.abouts, 1, rand, done.length ? (w) => done.includes(this.words[w].slice(1)) : null, lean), words = [];
    if (about !== none) {
      x = this.step(about, at++);
      const end = this.index.get('<end>'), no = new Set([...without, ...(m.with === 'friend' ? [] : ['OTHER'])].map((w) => this.index.get(w)));
      while (at < this.ctx && words.length < 24) {
        const w = this.draw(x, this.said, warm, rand, (k) => no.has(k) || stuck(words, this.words[k]));
        if (w === end) break;
        words.push(this.words[w]); x = this.step(w, at++);
      }
    }
    return { act: this.words[act].slice(1), about: this.words[about].slice(1), words };
  }
}

/** Whether a word more would be a stutter: the third of the same in a row, or in a line. */
const stuck = (said, w) => { if (/^[.,!?:]$/.test(w)) return false; const n = said.length; return (said[n - 1] === w && !/^(hm|la)$/.test(w)) || (said[n - 2] === w && said[n - 4] === w && !/^(hm|la)$/.test(w)); };

function norm(x, [w, b], out) {
  const n = x.length; let m = 0, v = 0;
  for (let i = 0; i < n; i++) m += x[i]; m /= n;
  for (let i = 0; i < n; i++) v += (x[i] - m) ** 2;
  const k = 1 / Math.sqrt(v / n + 1e-5);
  for (let i = 0; i < n; i++) out[i] = (x[i] - m) * k * w[i] + b[i];
}
function times([w, b], x, out) { const n = x.length; for (let r = 0, k = 0; r < out.length; r++) { let a = b[r]; for (let i = 0; i < n; i++, k++) a += w[k] * x[i]; out[r] = a; } }
function turned(w, rows, cols) { const o = new Float32Array(w.length); for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) o[c * rows + r] = w[r * cols + c]; return o; }
