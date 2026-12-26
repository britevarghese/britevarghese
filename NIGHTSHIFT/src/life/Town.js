// Who lives where. Every house in Kerala has its family, made from the house itself: the same people in it, with the same names, ages,
// faces, work and worries, whenever you come by, today or in a month. Nothing of this is stored; what's stored is what happens to them
// (Memory.js). How families are made up follows Kannur: about six in ten Hindu, three Muslim, one Christian; one or two children;
// grandparents at home in every third house; a father or a son in the Gulf in every eighth.
export const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
export const dice = (seed) => { let s = (seed >>> 0) || 1; const R = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; R.pick = (L) => L[Math.floor(R() * L.length)]; R.int = (a, b) => a + Math.floor(R() * (b - a + 1)); return R; };

// names, by whose they are: men, women, boys, girls
const L = (s) => s.split(' ');
export const NAMES = {
  h: { m: L('Rajeev Suresh Biju Shaji Anil Manoj Vinod Pradeep Raghavan Gopalan Narayanan Kannan Damodaran Sreejith Akhil Arjun'), f: L('Sreeja Bindu Latha Sindhu Deepa Anju Asha Rekha Geetha Beena Mini Sheela Leela Kamala Saroja Devaki Lakshmi Parvathi Meera Divya'), b: L('Nandu Adithyan Abhinav Devan Karthik Vishnu'), g: L('Nandana Anagha Malu Devika Sivani Gouri') },
  m: { m: L('Haris Nazeer Rafeeq Ashraf Shameer Jamal'), f: L('Fathima Ayisha Naseema Shahina Ramla Safiya Khadeeja Nafeesa Hafsa Shabna Rahmath Jameela Sumayya Asma'), b: L('Rayan Ameen Sinan Zayan Nihal'), g: L('Hiba Nida Liya Riya Minha') },
  c: { m: L('Joy Thomas Sunny Babu Kunjumon'), f: L('Mary Annamma Lissy Jincy'), b: L('Alan Ebin Noel Jerin'), g: L('Anna Rose Elsa Maria') },
};
// the children's, in Malayalam (the others': Folk.js)
export const KIDS_ML = Object.fromEntries('Nandu നന്ദു,Adithyan ആദിത്യൻ,Abhinav അഭിനവ്,Devan ദേവൻ,Karthik കാർത്തിക്,Vishnu വിഷ്ണു,Nandana നന്ദന,Anagha അനഘ,Malu മാളു,Devika ദേവിക,Sivani ശിവാനി,Gouri ഗൗരി,Rayan റയാൻ,Ameen അമീൻ,Sinan സിനാൻ,Zayan സയാൻ,Nihal നിഹാൽ,Hiba ഹിബ,Nida നിദ,Liya ലിയ,Riya റിയ,Minha മിൻഹ,Alan അലൻ,Ebin എബിൻ,Noel നോയൽ,Jerin ജെറിൻ,Anna അന്ന,Rose റോസ്,Elsa എൽസ,Maria മരിയ'.split(',').map((q) => q.split(' ')));

// work: hours (0 to 24; a night's shift runs past them), the days off (0 Sunday), where: at a shop, an office, a school, a hospital, out
// and about, driving; and how many of a hundred do it
const WORK = {
  m: [['auto driver', 7, 20, [], 'drive', 12], ['fisherman', 3.5, 9.5, [5], 'sea', 7], ['mason', 8, 17, [0], 'site', 9], ['weaver', 8.5, 17, [0], 'office', 5], ['electrician', 9, 18, [0], 'site', 5], ['bus conductor', 6, 19, [], 'drive', 5], ['tailor', 9.5, 19.5, [0], 'shop', 5], ['carpenter', 8.5, 17.5, [0], 'site', 6], ['coconut climber', 7, 13, [0], 'site', 4], ['cook', 6, 16, [], 'shop', 5], ['postman', 9.5, 16.5, [0], 'site', 2], ['painter', 8.5, 17, [0], 'site', 5], ['lorry driver', 5, 19, [0], 'drive', 4], ['clerk at the bank', 9.7, 17.2, [0], 'office', 5], ['school teacher', 9.2, 16.2, [0, 6], 'school', 6], ['farmer', 6, 11.5, [], 'site', 6], ['plumber', 9, 17.5, [0], 'site', 4], ['goldsmith', 10, 19, [0], 'shop', 2], ['pharmacist', 9, 20, [0], 'shop', 3], ['mechanic', 9, 19, [0], 'shop', 5]],
  f: [['nurse', 7.5, 15.5, [3], 'hospital', 8], ['school teacher', 9.2, 16.2, [0, 6], 'school', 10], ['tailor', 9.5, 17.5, [0], 'shop', 7], ['weaver', 8.5, 16.5, [0], 'office', 6], ['clerk at the bank', 9.7, 17.2, [0], 'office', 6], ['doctor', 9, 16, [0], 'hospital', 2], ['shopkeeper', 9, 19, [0], 'shop', 6], ['cook', 6.5, 14.5, [0], 'shop', 5], ['civil engineer', 9.5, 17.5, [0, 6], 'office', 2], ['lawyer', 9.7, 17, [0, 6], 'office', 2], ['farmer', 6.5, 11, [], 'site', 5], ['pharmacist', 9, 18, [0], 'shop', 3], ['health worker', 9, 15, [0], 'site', 5], ['accountant', 9.5, 17.5, [0], 'office', 4], ['baker', 6, 14, [0], 'shop', 2], ['software engineer', 9.5, 18.5, [0, 6], 'office', 2], ['postwoman', 9.5, 16.5, [0], 'site', 1]],
};
export const HOURS = Object.fromEntries([...WORK.m, ...WORK.f, ['stall', 6.2, 21, [], 'shop']].map((w) => [w[0], { from: w[1], to: w[2], off: w[3], at: w[4] }]));
const jobFor = (R, sex) => { const W = WORK[sex]; let k = R() * W.reduce((a, w) => a + w[5], 0); for (const w of W) if ((k -= w[5]) <= 0) return w[0]; return W[0][0]; };

// The family of a house. id: the house's own (its place on the map), so always the same one
export function family(id) {
  const seed = hash(id), R = dice(seed), k = R(), faith = k < 0.6 ? 'h' : k < 0.89 ? 'm' : 'c', H = { id, seed, faith, people: [], gulf: false }, used = new Set();
  const name = (sex, age) => { const N = NAMES[faith][age < 18 ? (sex === 'm' ? 'b' : 'g') : sex]; let n = R.pick(N); for (let i = 0; i < 8 && used.has(n); i++) n = R.pick(N); used.add(n); return n; };
  const add = (role, sex, age, more = {}) => { const p = { id: `${id}#${H.people.length}`, home: H, role, sex, age, name: name(sex, age), seed: hash(`${id}#${H.people.length}!`) & 0x3fffffff, job: null, ...more }; H.people.push(p); return p; };
  const work = (sex, age, least = 0) => (age < 23 ? 'student' : age > 63 ? 'retired' : R() < least ? jobFor(R, sex) : null), t = R();
  const kids = (n, mother) => { let a = Math.max(3, Math.min(17, mother - 25 - R.int(0, 4))); for (let i = 0; i < n; i++) { if (a < 3) break; add('child', R() < 0.51 ? 'm' : 'f', a, { job: a >= 4 ? 'school' : null }); a -= R.int(2, 4); } };
  const old = (from) => { const g = from + R.int(25, 31); if (R() < 0.62) add('grandfather', 'm', Math.min(88, g + R.int(1, 5)), { job: 'retired' }); if (R() < 0.8) add('grandmother', 'f', Math.min(86, g), { job: 'retired' }); };
  if (t < 0.42) { const a = R.int(31, 46), dad = add('father', 'm', a + R.int(2, 6)), mum = add('mother', 'f', a); dad.job = jobFor(R, 'm'); mum.job = R() < 0.42 ? jobFor(R, 'f') : 'home'; kids(R() < 0.6 ? 2 : 1, a); }
  else if (t < 0.6) { const a = R.int(30, 44), dad = add('father', 'm', a + R.int(2, 6)), mum = add('mother', 'f', a); dad.job = jobFor(R, 'm'); mum.job = R() < 0.35 ? jobFor(R, 'f') : 'home'; kids(R() < 0.55 ? 2 : 1, a); old(a); }
  else if (t < 0.72) { const a = R.int(28, 42), mum = add('mother', 'f', a); mum.job = R() < 0.25 ? jobFor(R, 'f') : 'home'; H.gulf = true; kids(R() < 0.6 ? 2 : 1, a); old(a); }
  else if (t < 0.83) { const a = R.int(62, 78); add('grandfather', 'm', a + R.int(1, 6), { job: 'retired' }); add('grandmother', 'f', a, { job: 'retired' }); H.away = true; }
  else if (t < 0.9) { const a = R.int(24, 30), he = add('husband', 'm', a + R.int(1, 5)), she = add('wife', 'f', a); he.job = jobFor(R, 'm'); she.job = R() < 0.55 ? jobFor(R, 'f') : 'home'; }
  else if (t < 0.96) { const a = R.int(48, 60), dad = add('father', 'm', a + R.int(2, 5)), mum = add('mother', 'f', a), c = R.int(19, 26); dad.job = work('m', dad.age, 0.9) || 'retired'; mum.job = 'home'; const s = R() < 0.5 ? 'm' : 'f', kid = add(s === 'm' ? 'son' : 'daughter', s, c); kid.job = c < 23 ? 'student' : jobFor(R, s); }
  else { const n = R.int(2, 4); for (let i = 0; i < n; i++) { const p = add('mate', 'm', R.int(21, 33)); p.job = p.age < 23 ? 'student' : jobFor(R, 'm'); } }
  for (const p of H.people) { const r = dice(p.seed ^ 0x51ab); p.early = (r() - 0.5) * 0.7; p.pious = r(); p.temper = r(); p.tea = p.sex === 'm' && p.age > 24 && r() < 0.62; p.friend = r.int(0, 5); }
  H.kids = H.people.filter((p) => p.role === 'child'); H.pupils = H.kids.filter((p) => p.job === 'school'); H.small = H.pupils.filter((p) => p.age < 12);
  // who takes the little ones to school, and who fetches them
  const can = H.people.filter((p) => p.age >= 18 && p.age < 80), free = can.filter((p) => p.job === 'home' || p.job === 'retired'); H.takes = H.small.length ? (free[0] || can.find((p) => p.sex === 'f') || can[0] || null) : null;
  // who cooks: the woman of the house, or whoever's at home
  H.cook = can.filter((p) => p.sex === 'f').sort((a, b) => (b.job === 'home') - (a.job === 'home') || a.age - b.age)[0] || can[0] || null;
  return H;
}
