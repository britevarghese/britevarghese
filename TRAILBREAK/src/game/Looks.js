// Who the people about the place are to look at (pure: game/Folk.js gives everybody one, render/Individual.js makes it).
// There are 32 people to make them from (MODELS; public/assets/driver, never one of the drivers' to pick), and no two of
// those made from the same one are alike: from a number of their own each has their own height and build, their own nose,
// jaw, cheeks and brow, their skin and hair and what the years have done to it, a beard or none, their own clothes'
// colours, what they wear on their head, face, neck and hands, and their own way of walking and standing. What there is to
// draw from is by the country they live in and the work they do. All of it is in a short word, their look
// ("kurta-iv3k9": the model, the country, the job, the number), so everyone in a room sees the same person.

/** The people to make them from: their file; sex; how old (0 to 1) and how heavy they are as they come; what they have on their head; how dark they came (`dark`, where it is so: no lighter for wherever they live, their hair black), or that they are `fair`, and stay so. */
export const MODELS = {
  sawyer: { file: 'sawyer.glb?v=ec11bf49a5', age: 0.6, hat: 'helmet', beard: 1 }, foreman: { file: 'foreman.glb?v=bb1e9423e1', age: 0.75, hat: 'helmet' }, fitter: { file: 'fitter.glb?v=69668ffbc3', dark: 0.85, age: 0.35, hat: 'helmet' },
  dungarees: { file: 'dungarees.glb?v=03eef48a68', age: 0.15, hat: 'helmet' }, hivis: { file: 'hivis.glb?v=d3face65e2', dark: 0.45, age: 0.3, hat: 'helmet', keep: 'up' }, engineer: { file: 'engineer.glb?v=d01a134775', woman: 1, age: 0.25, hat: 'helmet', keep: 'up', fair: 1 },
  guard: { file: 'guard.glb?v=08268fa642', dark: 0.52, age: 0.45, hat: 'cap', beard: 1 }, warden: { file: 'warden.glb?v=43179a4e6b', age: 0.8, hat: 'cap' }, patrol: { file: 'patrol.glb?v=b06071412b', woman: 1, age: 0.25, hat: 'cap' },
  rescuer: { file: 'rescuer.glb?v=291387ecfa', woman: 1, age: 0.3 }, medic: { file: 'medic.glb?v=4e1a1c4e2c', age: 0.25 }, clerk: { file: 'clerk.glb?v=c2641feac7', age: 0.3 },
  teacher: { file: 'teacher.glb?v=37787c01a3', woman: 1, age: 0.55, glasses: 1 }, elder: { file: 'elder.glb?v=3ddc8bac57', age: 0.95 }, curls: { file: 'curls.glb?v=fc62dc01ce', dark: 0.55, age: 0.2, beard: 1, big: 1 },
  trader: { file: 'trader.glb?v=ae7b43926a', age: 0.3 }, ponytail: { file: 'ponytail.glb?v=d2d1fbdf29', age: 0.25 }, knit: { file: 'knit.glb?v=98dfded310', age: 0.65 }, uncle: { file: 'uncle.glb?v=8d468e3b24', age: 0.7 },
  kurta: { file: 'kurta.glb?v=3445955c64', dark: 0.47, age: 0.4, hat: 'cap', beard: 1 }, anorak: { file: 'anorak.glb?v=7b31319bcf', dark: 0.5, age: 0.25, hat: 'cap', beard: 1 }, hood: { file: 'hood.glb?v=3e8d6b08ee', dark: 0.9, age: 0.25, hat: 'hood' },
  sheikh: { file: 'sheikh.glb?v=2c663d04f5', dark: 0.4, age: 0.5, hat: 'cloth', beard: 1 }, hoodie: { file: 'hoodie.glb?v=c4248e7cd6', age: 0.2 }, keffiyeh: { file: 'keffiyeh.glb?v=a886904fc0', dark: 0.38, age: 0.3, hat: 'cloth', beard: 1 },
  aunt: { file: 'aunt.glb?v=d3c8880191', woman: 1, age: 0.6 }, hijab: { file: 'hijab.glb?v=168688a4e4', dark: 0.38, woman: 1, age: 0.4, hat: 'cloth' }, cardigan: { file: 'cardigan.glb?v=44cda12e3d', woman: 1, age: 0.4 },
  abaya: { file: 'abaya.glb?v=65603ad22e', dark: 0.35, woman: 1, age: 0.35, hat: 'cloth' }, bun: { file: 'bun.glb?v=b64414963e', dark: 0.38, woman: 1, age: 0.3 }, shawl: { file: 'shawl.glb?v=731b0e5fb9', woman: 1, age: 0.35 }, longhair: { file: 'longhair.glb?v=b1a6b4f8aa', woman: 1, age: 0.3 },
};

const words = (s) => s.split(' ');
// who lives where, and who does what there (the rest of them: anyone of that country)
const HARD = 'foreman fitter hivis engineer', HANDY = 'foreman fitter hivis';
const FAIR = words('8a6436 b08a50 a07a48 c09a5e 6e4a2a');
const COUNTRY = {
  // the coast, the ghats, the plateau, the rainforest
  i: { all: words('guard kurta clerk trader uncle anorak hijab bun cardigan aunt shawl longhair teacher elder curls hoodie knit hivis'), ranger: words('guard clerk trader uncle'), mechanic: words(`${HANDY} clerk trader`), sawyer: words(`${HANDY} sawyer trader`), seller: words('kurta uncle trader clerk bun aunt hijab'), picker: words('bun hijab aunt cardigan shawl longhair'),
    skin: [0.46, 0.84], hair: words('0c0a09 0f0c0a 14100d 1b130e'), eyes: words('2b1608 341c0a 241307'), beard: [0.2, 0.22, 0.44, 0.03, 0.11] },
  // the woods, the bogs, the fell and the red rock
  n: { all: words('elder curls trader ponytail knit uncle hood hoodie anorak teacher aunt cardigan bun shawl longhair clerk dungarees fitter'), ranger: words('warden patrol trader knit hoodie'), mechanic: words(`${HARD} dungarees hoodie`), sawyer: words(`sawyer ${HARD} dungarees`), seller: words('elder aunt teacher knit uncle cardigan'), traveller: words('curls ponytail hoodie anorak trader longhair shawl hood knit clerk bun'),
    skin: [0.02, 0.95], hair: words('0f0c0a 1d130c 2c1a0e 3d2716 5a3b20 8a6436 b08a50 6e2f14'), eyes: words('2b1608 45311a 3d4a2a 35506b 4f6b80 2b1608'), beard: [0.3, 0.32, 0.08, 0.1, 0.2] },
  // the ice and the snow
  s: { all: words('rescuer medic patrol anorak hood hoodie knit shawl cardigan teacher curls trader elder foreman sawyer'), ranger: words('rescuer medic patrol warden'), mechanic: words(`foreman fitter hoodie anorak`), sawyer: words('sawyer foreman fitter knit'), seller: words('teacher elder knit cardigan'),
    skin: [0.0, 0.6], hair: words('17100b 2c1a0e 3d2716 5a3b20 8a6436 c09a5e 7a3517'), eyes: words('35506b 4f6b80 3d4a2a 2b1608 45311a'), beard: [0.2, 0.28, 0.07, 0.08, 0.37] },
  // the sand
  d: { all: words('sheikh keffiyeh kurta abaya hijab trader curls hood clerk uncle guard hoodie'), ranger: words('guard keffiyeh trader sheikh'), mechanic: words('fitter hivis trader hoodie foreman'), sawyer: words('fitter hivis foreman'), seller: words('kurta keffiyeh sheikh hijab'),
    skin: [0.4, 0.78], hair: words('0c0a09 0f0c0a 17100b'), eyes: words('2b1608 341c0a 45311a'), beard: [0.12, 0.3, 0.14, 0.12, 0.32] },
};
// the high Himalaya; the mine (anyone who can stand the noise); the plains of East Africa
COUNTRY.h = { ...COUNTRY.s, all: words('anorak hood knit shawl longhair bun aunt elder uncle clerk trader hoodie medic rescuer kurta'), ranger: words('rescuer medic guard anorak'), mechanic: words('fitter hivis anorak hoodie clerk'), seller: words('aunt shawl bun elder uncle'), skin: [0.34, 0.62], hair: COUNTRY.i.hair, eyes: COUNTRY.i.eyes, beard: [0.5, 0.24, 0.12, 0.1, 0.04] };
COUNTRY.g = { ...COUNTRY.n, all: words('hivis foreman fitter engineer dungarees guard clerk trader medic patrol hoodie bun uncle'), ranger: words('guard warden patrol foreman') };
COUNTRY.a = { all: words('fitter hood curls hivis guard anorak clerk trader uncle elder teacher aunt bun longhair hoodie cardigan shawl'), ranger: words('guard anorak trader clerk patrol'), mechanic: words('fitter hivis hoodie trader'), sawyer: words('fitter hivis foreman'), seller: words('uncle elder aunt bun teacher clerk'),
  skin: [0.8, 1], hair: words('0a0808 0c0a09 100d0b'), eyes: words('2b1608 241307 1d0f06'), beard: [0.42, 0.3, 0.1, 0.12, 0.06] };
// (the wet hills of Black Monsoon: people from all over)
COUNTRY.m = { ...COUNTRY.i, all: [...COUNTRY.i.all, ...words('ponytail hood dungarees fitter')], skin: [0.15, 0.85], ranger: words('guard warden patrol trader') };
const LAND = { mudwater: 'n', timberfall: 'n', highfell: 'n', redledges: 'n', ashwood: 'n', taiga: 'n', pass: 'n', maw: 'm', redback: 'm', tailings: 'm', glasslake: 's', whitehorn: 's', sandsea: 'd', kettle: 'd', norbu: 'h', cinder: 'n', goliath: 'g', ngurumo: 'a', inchworm: 'n', meridian: 'n' };
/** Which country (a letter of COUNTRY) a map is. */
export const countryOf = (map) => LAND[map] || 'i';
// (the police of the highways: whoever looks it in a uniform)
COUNTRY.n.police = words('guard warden patrol');
const JOBS = { police: 'o', ranger: 'r', mechanic: 'm', sawyer: 'w', seller: 's', picker: 'p', traveller: 't', villager: 'v', walker: 'v', waiting: 'v' }, JOB = { o: 'police', r: 'ranger', m: 'mechanic', w: 'sawyer', s: 'seller', p: 'picker', t: 'traveller', v: 'villager' };

const NAMES = {
  i: [words('Anand Biju Chandran Dinesh Eknath Farhan Ganesh Hari Irfan Jayan Kiran Lakshman Mohan Naveen Omkar Prakash Rafiq Sanjay Tushar Unni Vijay Yusuf Suresh Manoj Rajan Balu Dev Nikhil Pradeep Shankar'), words('Asha Bhavna Chitra Deepa Fatima Gauri Hema Indu Jaya Kavya Lata Meera Nisha Padma Rekha Sarita Tara Uma Vidya Yamini Zainab Leela Maya Radha')],
  n: [words('Aidan Barrett Callum Dale Ewan Finn Grant Hank Ivan Jesse Knox Lucas Mason Nolan Owen Pete Quinn Rory Seth Travis Vern Wade Zach Angus Boyd Clint Dwight Emmett'), words('Abby Bonnie Carla Dana Erin Fiona Greta Hazel Iris Joan Kate Lena Molly Nora Opal Paige Ruth Sadie Tess Vera Willa June')],
  s: [words('Aksel Bjorn Colby Dag Einar Fedor Gunnar Halvor Ivar Jonas Knut Leif Magnus Nils Olav Pavel Rune Sven Tor Ulf Viktor Yuri Anders Stig'), words('Astrid Berit Dagny Elin Frida Gerda Helga Ingrid Katya Liv Maren Nadia Olga Ragna Signe Tove Ylva Siri')],
  d: [words('Adil Bashir Dawud Faisal Hamid Idris Jamal Khalid Latif Malik Nasser Omar Qasim Rashid Salim Tariq Walid Yasin Zayd Harun'), words('Amina Basma Dalia Farah Hanan Jamila Khadija Layla Mariam Noor Rania Salma Yasmin Zahra')],
};
NAMES.h = [words('Tenzin Dorje Karma Sonam Tashi Lobsang Jigme Rinchen Namgyal Stanzin Phuntsok Wangchuk Rigzin Gyatso Norbu Thinley Kunga Choden'), words('Dolma Pema Yangchen Lhamo Tsering Diskit Padma Chuskit Deskyong Nyima Dechen Sangmo Yudron Kesang')];
NAMES.g = NAMES.n;
NAMES.a = [words('Juma Baraka Hamisi Daudi Lemayan Kipchoge Otieno Mwangi Saitoti Ole Kamau Jabari Simba Tumaini Musa Lekan Koinet Wekesa Barasa Omondi'), words('Amani Neema Zawadi Rehema Nasieku Wanjiru Akinyi Naserian Imani Subira Halima Njeri Atieno Furaha Makena Resiato')];
NAMES.m = [[...NAMES.i[0].slice(0, 16), ...NAMES.n[0].slice(0, 12)], [...NAMES.i[1].slice(0, 12), ...NAMES.n[1].slice(0, 10)]];

/** Numbers of one's own (0..1, one after another), from a word. */
export function dice(word) {
  let h = 2166136261; for (let i = 0; i < word.length; i++) { h ^= word.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/**
 * Someone for a place: { look, called }. map: whose; job; woman (true, false, or null: either); r (0..1): the place's own number;
 * not: the models already about it; names: those already called something on that map.
 */
export function someone(map, job, woman, r, not = new Set(), names = new Set()) {
  const c = countryOf(map), C = COUNTRY[c], of = (C[job] || C.all), sex = (k) => woman === null || !!MODELS[k].woman === woman;
  const pool = [of.filter(sex), of, C.all.filter(sex), C.all].filter((l) => l.length), start = Math.floor(r * 7919);
  let model = null;
  for (const l of pool) { for (let j = 0; j < l.length && !model; j++) { const k = l[(start + j) % l.length]; if (!not.has(k)) model = k; } if (model) break; }
  model ||= pool[0][start % pool[0].length];
  const look = `${model}-${c}${JOBS[job] || 'v'}${Math.floor(r * 1e6).toString(36)}`, L = NAMES[c][MODELS[model].woman ? 1 : 0], at = Math.floor(r * 104729);
  let called = L[at % L.length]; for (let j = 0; j < L.length; j++) if (!names.has(L[(at + j) % L.length])) { called = L[(at + j) % L.length]; break; }
  return { look, called };
}

/** Whether a word is somebody's look, and whose model that is. */
export const isLook = (w) => typeof w === 'string' && /^[a-z]{3,10}-[a-z]{2}[0-9a-z]{1,6}$/.test(w) && Object.hasOwn(MODELS, w.split('-')[0]) && !!COUNTRY[w.split('-')[1][0]];
export const modelOf = (look) => look.split('-')[0];

// what they wear above and below, by the country (hex), the uniforms, and what is on their heads and necks
const CLOTHES = {
  i: [words('d8cdb4 b9c4cc 9fb4a4 c98f4f a8483a 3f5f78 e0d6c6 6b7f52 8b5d7a c4a03c 2f4a44 b86f52'), words('3a3f47 5a4a3a 7a6a52 2b2f36 d9d0bf 4b4038 39465a')],
  n: [words('4a5a3c 6b3a2e 39485a 7a5a34 50504c 8a7a5c 2f3d34 5d2f38 a4562e 3c4f5c b09a72 28303a'), words('2f3947 3b3a36 5c4d38 24272c 4b5340 6b5d48')],
  s: [words('8f3029 a85a30 2f5876 3d6b52 8a6d34 5a3a5e 2b3440 7d2f3a 356a78 6e4a30'), words('23272e 2f3a48 3a3630 1d2024 463c34')],
  d: [words('d9c9a6 c2ab82 e6dfd0 9c7f58 7f8a86 b98f5a a9a08c 6d5a44 cfc3ae'), words('b8a684 6d5c46 8f8064 4a4238 d8ccb2')],
};
CLOTHES.m = CLOTHES.i;
CLOTHES.h = [words('7c2a26 9a4a22 b8862c 2f4a66 5a2f4a 3d5a48 a83a34 6a4a34 28344a'), CLOTHES.s[1]];
CLOTHES.g = [words('d8641e c8b42a 39485a 2f3d5a 50504c d8641e 7a5a34 34506a'), words('2f3947 26303c 3b3a36 24272c')];
CLOTHES.a = [words('b8322a c4462e 2f5a8a d9a62e 8a6a3c 4a6a3c 7a3a6a e0d2b0 a8582a 3a6a6a'), words('6b5d48 4a4238 2f3947 7a6a52 8a7a5c')];
const UNIFORM = { r: words('6f6a44 5b6440 7a6a48 4d5a4a 8a7b55'), rs: words('b03a26 bf6428 9c2f2a 2d5f8e 2f6a56') };
/** The police's shirt, trousers and cap. */
const FORCE = words('2c3f66 1b2130 1a2338');
const WARM = words('8c2f2a 2f4f6b 3f5a3c c79136 5a5048 e2ddd2 6a3a5a 26282c 3b7d86 b55a2c'), CLOTH = words('e8dcc2 c96b2c b23a34 f0ece2 d9a62e 7d3b4a 4a6a58 d7c39a 9c5a2e'), BRIM = words('6b5636 4a4030 8a744c 5a5a44 3a3128');

/**
 * All there is to know of a look: how tall (a factor), how heavy (`girth`: how much further out than they came, 0.2 a fifth), how old;
 * face: -1..1 each; skin (0 the lightest to 1 the darkest); hair, eyes: hex; grey (0..1); beard { full, tash, len } (0..1); up, down, cap:
 * hex or null (as they came); wears: { head, headColour, scarf, gloves, glasses, pack } ; gait: how they go about it; mood (-1..1).
 */
export function genes(look) {
  const [model, code] = look.split('-'), M = MODELS[model], c = code[0], j = code[1], C = COUNTRY[c], r = dice(look), pick = (l) => l[Math.floor(r() * l.length)], N = () => (r() + r() + r() + r() - 2) * 1.15;
  const face = {}; for (const k of ['nose', 'bridge', 'tip', 'jaw', 'chin', 'cheeks', 'brow', 'lips', 'mouth', 'width', 'length', 'ears', 'lids']) face[k] = Math.max(-1.6, Math.min(1.6, N() * 1.25));
  const age = Math.max(0, Math.min(1, M.age + N() * 0.22)), woman = !!M.woman, warm = c === 's' || c === 'h';
  const heavy = r(), girth = Math.max(-0.07, (heavy > 0.84 ? 0.2 + 0.2 * r() : 0.02 + N() * 0.07) + 0.1 * (age - 0.4));
  // (dark skin, dark hair and eyes, as mostly goes together)
  const skin = Math.max(M.dark ? M.dark - 0.08 : 0, C.skin[0] + (C.skin[1] - C.skin[0]) * r()), dark = !M.fair && (M.dark || skin > 0.4);
  const g = {
    model, country: c, job: JOB[j], woman, age, tall: 1 + N() * 0.045 - (age > 0.8 ? 0.015 : 0), girth, face,
    skin: M.fair ? skin * 0.35 : skin, hair: pick(dark ? COUNTRY.i.hair : M.fair ? FAIR : C.hair), eyes: pick(dark ? COUNTRY.i.eyes : C.eyes), grey: Math.max(0, Math.min(1, (age - 0.52 + 0.24 * r()) * 2.2)),
  };
  // the beard: none, stubble, a moustache, one on the chin, a full one (those who came with one keep it, some grown longer)
  let q = r(); const B = C.beard, k = woman ? 0 : B.findIndex((p) => (q -= p) < 0), len = r(), more = r();
  g.beard = woman ? { full: 0, tash: 0, len: 0 } : M.beard ? { full: more > 0.66 ? 0.7 : 0, tash: more > 0.3 ? 0.9 : 0, len: 0.4 + 0.5 * len } : [{ full: 0, tash: 0, len: 0 }, { full: 0.42, tash: 0.42, len: 0.05 }, { full: 0.12, tash: 1, len: 0.5 + 0.5 * len }, { full: 0.25, tash: 0.85, len: 0.35, chin: 1 }, { full: 1, tash: 1, len: 0.35 + 0.65 * len }][Math.max(0, k)];
  // the clothes
  const U = CLOTHES[c], as = r(), own = [r(), r()], a = pick(U[0]), b = pick(U[1]), uni = pick(j === 'r' && warm ? UNIFORM.rs : UNIFORM.r);
  g.up = M.keep === 'up' ? null : j === 'o' ? FORCE[0] : j === 'r' ? uni : as < 0.16 ? null : a; g.down = j === 'o' ? FORCE[1] : own[1] < 0.2 ? null : b; g.cap = j === 'o' ? FORCE[2] : j === 'r' ? uni : own[0] < 0.25 ? null : pick(warm ? WARM : c === 'd' || M.hat === 'cloth' ? CLOTH : BRIM);
  // what is on their heads, faces, necks and hands
  const h = r(), w = (g.wears = { head: null, scarf: null, gloves: null, glasses: 0, pack: null }), wool = pick(WARM), cloth = pick(CLOTH), felt = pick(BRIM), working = j === 'm' || j === 'w';
  g.bareHead = M.hat === 'helmet' && (j === 'm' ? r() < 0.75 : j === 'w' ? r() < (model === 'sawyer' ? 0.7 : 0.25) : r() < 0.9);           // (a helmet left off)
  if ((!M.hat || g.bareHead)) {
    if (warm) w.head = h < 0.62 ? 'beanie' : h < 0.86 ? 'trapper' : null;
    else if (c === 'd') w.head = woman ? 'headcloth' : h < 0.62 ? 'turban' : h < 0.75 ? 'brim' : h < 0.86 ? 'cap' : null;
    else if (c === 'i' || c === 'm') w.head = woman ? (j === 'p' || h < 0.25 ? 'headcloth' : null) : j === 'r' ? (h < 0.6 ? 'brim' : 'cap') : h < 0.17 ? 'turban' : h < 0.34 ? 'cap' : null;
    else w.head = j === 'r' ? (h < 0.7 ? 'brim' : 'cap') : woman ? (h < 0.14 ? 'beanie' : h < 0.24 ? 'cap' : null) : h < 0.24 ? 'cap' : h < 0.4 ? 'beanie' : h < 0.5 ? 'brim' : null;
    w.headColour = w.head === 'beanie' || w.head === 'trapper' ? wool : w.head === 'turban' || w.head === 'headcloth' ? cloth : j === 'r' ? uni : felt;
  }
  const n = [r(), r(), r(), r()], veil = M.hat === 'cloth' || M.hat === 'hood';
  if (j !== 'o' && !veil && n[0] < (warm ? 0.7 : c === 'd' ? 0.4 : woman ? 0.22 : 0.08)) w.scarf = warm ? pick(WARM) : pick(CLOTH);
  if (n[1] < (warm ? 0.9 : working ? 0.35 : 0)) w.gloves = warm ? pick(words('1d1f23 3a2c20 5a2a24 2b3a4a')) : '8a6b3e';
  if (!M.glasses && n[2] < 0.14 + 0.22 * age) w.glasses = 1; else if (!M.glasses && n[2] > (c === 'd' || warm ? 0.76 : 0.92) && j !== 's') w.glasses = 2;           // (2: dark ones)
  if (j === 't' && n[3] < 0.55 && !veil) w.pack = pick(words('3f4a35 7a3b28 2d3d52 5a4a34 26292d'));
  // how they carry themselves
  g.gait = { stride: 0.99 + N() * 0.06 - 0.07 * Math.max(0, age - 0.6) - 0.12 * Math.max(0, girth), pace: 1.04 - 0.24 * Math.max(0, age - 0.5) + N() * 0.1 - 0.25 * Math.max(0, girth), stoop: Math.max(-0.05, 0.02 + N() * 0.035 + 0.17 * Math.max(0, age - 0.6)), arms: 0.85 + N() * 0.35, hips: (woman ? 1.5 : 0.8) + N() * 0.3, bounce: 1 + N() * 0.5, wide: 1 + 0.9 * Math.max(0, girth) + N() * 0.12, out: 0.5 + r(), chin: N() * 0.06 };
  g.mood = Math.max(-1, Math.min(1, 0.12 + N() * 0.5));
  return g;
}
