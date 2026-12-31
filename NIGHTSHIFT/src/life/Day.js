// How a day goes, for each person: up, prayers, breakfast to make, the children to school, work, the market, tea with friends, homework,
// supper, bed - by who they are, what day it is and what's going on in the house just now. Worked out from the person and the day
// alone, so that it's the same whenever it's asked, and what they say of their day is what they do.
import { HOURS, dice, hash } from './Town.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const HOLY = { h: 'temple', m: 'mosque', c: 'church' };

// What's going on in a house: something that lasts some days and moves on - an exam and its result, a wedding, a fever, a letter from
// the Gulf. Every house has its own round of them. -> { what, day (how far on), of (how long), who }
const GOING = [
  ['exam', 6, (H) => H.pupils.some((p) => p.age > 9) || H.people.some((p) => p.job === 'student')], ['fever', 4, (H) => H.kids.length > 0], ['wedding', 9, (H) => H.people.some((p) => p.age > 19)], ['guests', 3, () => true], ['roof', 5, () => true],
  ['gulf', 7, (H) => H.gulf || H.away], ['newjob', 7, (H) => H.people.some((p) => p.job && !['home', 'retired', 'school', 'student'].includes(p.job))], ['well', 4, () => true], ['birthday', 3, (H) => H.kids.length > 0], ['hospital', 5, (H) => H.people.some((p) => p.age > 62)], ['cow', 6, (H) => H.seed % 5 === 0], ['paint', 6, () => true], ['none', 5, () => true],
];
// A day off work that isn't in the week's plan: ill (some days running, as a rule), a wedding, somebody of the family in hospital, or just things to see to. One day in fifteen or so, for whoever works; -> what, or null
export function leave(p, day) {
  if (!p.job || ['home', 'retired', 'school', 'student', 'stall'].includes(p.job)) return null; const s = p.seed ^ 0x6b43, k = Math.floor((day + (s % 13)) / 13), B = dice(s ^ Math.imul(k + 5, 0x9e3779b1)), at = day + (s % 13) - k * 13; if (B() < 0.3) { const a = Math.floor(B() * 11), n = 1 + Math.floor(B() * 2.4); if (at >= a && at < a + n) return at === a ? 'ill1' : 'ill'; } const R = dice(s ^ Math.imul(day + 1, 0x85ebca6b)), u = R(); return u < 0.012 ? 'wedding' : u < 0.02 ? 'bystander' : u < 0.045 ? 'own' : null;
}
export function going(H, day) {
  if (H._go?.day === day) return H._go; const cycle = GOING.filter((g) => g[2](H)), R = dice(H.seed ^ 0x77e1), order = cycle.map((g) => [R(), g]).sort((a, b) => a[0] - b[0]).map((q) => q[1]), all = order.reduce((s, g) => s + g[1], 0); let d = (day + (H.seed % all)) % all; if (d < 0) d += all;
  for (const g of order) { if (d < g[1]) { const kids = H.kids, olds = H.people.filter((p) => p.age > 62), r = dice(H.seed ^ hash(g[0])); const who = g[0] === 'exam' ? H.pupils.find((p) => p.age > 9) || H.people.find((p) => p.job === 'student') : g[0] === 'fever' || g[0] === 'birthday' ? kids[Math.floor(r() * kids.length)] : g[0] === 'hospital' ? olds[Math.floor(r() * olds.length)] : null; return (H._go = { day, what: g[0], at: d, of: g[1], who }); } d -= g[1]; }
  return (H._go = { day, what: 'none', at: 0, of: 1, who: null });
}

// A day: [{ a, b (hours), do, at, with }...], whole and in order. at: home, work, school, tea, fish, veg, ration, temple..., friend, hospital, ground
export function plan(p, day) {
  if (p._plan?.day === day) return p._plan.L; const H = p.home, wd = ((day % 7) + 7) % 7, R = dice(p.seed ^ Math.imul(day + 1, 0x9e3779b1)), e = p.early, G = going(H, day), L = [], holy = HOLY[H.faith], W = HOURS[p.job], off0 = leave(p, day), works = W && !W.off.includes(wd) && !off0 && !(G.what === 'fever' && G.at < 2 && p === H.cook && R() < 0.7), sunday = wd === 0, schoolday = !sunday && wd !== 6 ? true : false;
  const put = (a, b, what, at = 'home', more = {}) => { if (b - a > 0.03) L.push({ a, b, do: what, at, ...more }); }, j = (k = 0.15) => (R() - 0.5) * 2 * k;
  const ill = G.what === 'fever' && G.who === p && G.at < 3;
  if (p.role === 'child') {
    if (p.age < 4 || ill) { put(7.2 + j(), 8, ill ? 'ill' : 'breakfast'); put(8, 12.8, ill ? 'ill' : 'play'); put(12.8, 13.3, 'lunch'); put(13.3, 15.5, 'nap'); put(15.5, 19.6, ill ? 'ill' : 'play'); put(19.6, 20.2, 'supper'); }
    else if (schoolday) {
      const go = 8.45 + (H.seed % 7) * 0.03, t = H.small.includes(p) ? H.takes : null;
      put(7 + j(0.1), 7.7, 'ready'); put(7.7, go, 'breakfast'); put(go, go + 0.6, 'toschool', 'school', { with: t?.id }); put(go + 0.6, 15.9, 'class', 'school'); put(15.9, 16.6, 'fromschool', 'home', { with: t?.id }); put(16.6, 17, 'snack'); put(17, 18.4, 'play', R() < 0.5 ? 'ground' : 'home'); put(18.4, 18.8, 'prayer'); put(18.8, 20.2, 'homework'); put(20.2, 20.8, 'supper');
    } else { put(8 + j(), 8.6, 'breakfast'); if (sunday && H.faith === 'c') put(9.4, 11.4, 'worship', holy); put(11.4, 12.8, 'play', R() < 0.6 ? 'ground' : 'home'); put(12.9, 13.5, 'lunch'); put(15.5, 18.2, 'play', 'ground'); put(18.8, 19.9, 'homework'); put(20.2, 20.8, 'supper'); }
    return done(p, day, L, p.age < 8 ? 20.9 : 21.7, 6.9);
  }
  if (off0 && W && !W.off.includes(wd)) { const s = off0; if (s === 'ill1') { put(8.6, 9.3, 'breakfast'); put(10, 12, 'doctor', 'hospital'); put(12.8, 13.3, 'lunch'); put(13.3, 19.8, 'ill'); put(20.1, 20.6, 'supper'); return done(p, day, L, 21, 8); } if (s === 'ill') { put(9, 9.5, 'breakfast'); put(9.5, 12.8, 'ill'); put(12.9, 13.4, 'lunch'); put(13.4, 17, 'nap'); put(17, 19.8, 'tv'); put(20.1, 20.6, 'supper'); return done(p, day, L, 21, 8.2); }
    if (s === 'wedding') { put(7.4, 8, 'breakfast'); put(9.6, 10.2, 'worship', holy); put(10.2, 14.6, 'wedding', holy); put(15, 16.6, 'nap'); } else if (s === 'bystander') { put(7.6, 8.1, 'breakfast'); put(8.6, 9.3, 'tohospital', 'hospital'); put(9.3, 17.2, 'bystand', 'hospital'); } else { put(9.8, 11.4, 'errand', 'shop'); put(12.9, 13.5, 'lunch'); put(16, 17.2, 'friends', 'friend'); } put(19, 20.1, 'tv'); put(20.2, 20.8, 'supper'); return done(p, day, L, 22.3, 6.4); }
  const mum = p === H.cook, takes = p === H.takes && schoolday && H.small.length && !H.small.every((k) => G.what === 'fever' && G.who === k && G.at < 3), up = clamp((mum ? 5.4 : p.age > 62 ? 5.2 : works ? Math.min(6.6, W.from - 1.6) : 6.9) + e * 0.6, 2, 8.5), go = 8.45 + (H.seed % 7) * 0.03;
  let t = up;
  if (p.pious > 0.45 || p.age > 60) { put(t, t + 0.35, 'prayer'); t += 0.35; if ((p.age > 58 || p.pious > 0.85) && holy !== 'church' && !(works && W.from < 8)) { put(t, t + 0.8, 'worship', holy); t += 0.8; } }
  if (mum) { put(t, Math.max(t + 0.8, 7.7), 'cookmorning'); t = Math.max(t + 0.8, 7.7); put(t, t + 0.4, 'tiffin'); t += 0.4; }
  else if (p.job === 'retired' && p.sex === 'm') { put(Math.max(t, 6.4), 7.5 + j(), 'tea', 'tea'); t = 7.5; put(t, 8.3, 'paper'); t = 8.3; }
  else if (p.tea && !(works && W.from < 7.5)) { put(Math.max(t, 6.8), 7.4, 'tea', 'tea'); t = 7.4; }
  // (off to work: the walk there, or to the bus)
  const off = works ? W.from - 0.55 : 99;
  if (takes && off > go + 0.7) { put(Math.max(t, go - 0.35), go, 'ready'); put(go, go + 0.6, 'toschool', 'school', { with: H.small[0].id }); t = go + 0.6; if (!works) { put(t, t + 0.7, 'market', R() < 0.5 ? 'fish' : 'veg'); t += 0.7; } }
  if (works) {
    const wk = W.at === 'school' ? 'school' : W.at === 'hospital' ? 'hospital' : 'work'; if (t < W.from - 0.55) put(Math.max(t, W.from - 1), W.from - 0.55, 'breakfast');
    put(W.from - 0.55, W.from, 'towork', wk, { bus: R() < 0.45 && W.at !== 'site' && W.at !== 'shop' }); put(W.from, W.to, 'work', wk); put(W.to, W.to + 0.55, 'fromwork', 'home', { bus: true }); t = W.to + 0.55;
    // (a tea on the way for some of them, in the middle of it)
    if (W.to - W.from > 7 && R() < 0.5) split(L, 'work', { a: 10.9 + j(0.3), b: 11.25 + j(0.1), do: 'teabreak', at: 'tea' }); if (W.to - W.from > 6 && W.from < 12 && W.to > 14.2) split(L, 'work', { a: 13, b: 13.55, do: 'lunch', at: wk });
    if (t < 15.5) { put(t, t + 0.6, 'lunch'); put(t + 0.6, t + 2, 'nap'); t += 2; }
  } else if (p.job === 'student') { if (schoolday || wd === 6) { put(8.1, 8.75, 'tocollege', 'bus'); put(8.75, 16.2, 'college', 'work'); put(16.2, 16.9, 'fromcollege', 'home', { bus: true }); t = 16.9; } else { put(9, 12.5, 'friends', 'friend'); t = 12.7; } put(Math.max(t, 17.1), 18.5, p.sex === 'm' ? 'football' : 'friends', p.sex === 'm' ? 'ground' : 'friend'); t = 18.5; }
  else {
    // at home: the house's work, and what it needs from outside
    if (sunday && holy === 'church') { put(9.3, 11.4, 'worship', holy); t = 11.4; } if (H.faith === 'm' && wd === 5 && p.sex === 'm') { put(12.2, 13.4, 'worship', holy); }
    if (mum || p.job === 'home') { if (!takes && t < 10) { put(9, 9.7, 'market', R() < 0.55 ? 'fish' : R() < 0.6 ? 'veg' : 'ration'); } { const out = R(); if (out < 0.4) { put(Math.max(t, 9.8), 10.4, 'sweep'); put(Math.max(t, 10.4), 11.3, out < 0.24 ? 'market' : 'errand', out < 0.12 ? 'ration' : 'shop'); } else put(Math.max(t, 9.8), 11.1, R() < 0.5 ? 'wash' : 'sweep'); } put(11.3, 12.9, 'cooklunch'); put(12.9, 13.5, 'lunch'); put(13.5, 15.2, R() < 0.5 ? 'nap' : 'serial'); t = 15.2; }
    else { put(Math.max(t, 9.5), 11.3, p.sex === 'm' ? (R() < 0.5 ? 'garden' : 'errand') : 'rest', p.sex === 'm' && R() < 0.5 ? 'ration' : 'home'); put(12.9, 13.5, 'lunch'); put(13.5, 15.4, 'nap'); t = 15.4; }
  }
  if (takes && t < 15.8) { put(15.5, 15.9, 'fetch', 'school'); put(15.9, 16.6, 'fromschool', 'home', { with: H.small[0].id }); t = 16.6; }
  if (G.what === 'hospital' && G.at < 3 && (G.who === p || p === H.takes || (p.job === 'home' && p === H.cook))) { cut(L, 10, 12.4); L.push({ a: 10, b: 12.4, do: G.who === p ? 'doctor' : 'tohospital', at: 'hospital' }); }
  // the evening
  if (t < 17.4) { if (p.tea || (p.job === 'retired' && p.sex === 'm')) put(Math.max(t, 16.8) + j(0.2), 17.9, 'tea', 'tea'); else if (!mum && p.sex === 'f' && R() < 0.4) put(Math.max(t, 16.8), 17.8, 'neighbour', 'friend'); else if (p.sex === 'f' && R() < 0.35) put(Math.max(t, 16.9), 17.7, 'market', 'veg'); t = Math.max(t, 17.9); }
  if (p.pious > 0.72 && t < 18.6 && holy !== 'church') { put(Math.max(t, 18.1), 19, 'worship', holy); t = 19; } else if (t < 18.6) { put(Math.max(t, 18.3), 18.8, 'prayer'); t = Math.max(t, 18.8); }
  if (mum) { put(Math.max(t, 18.9), 20.1, 'cookdinner'); t = 20.1; } else if (H.pupils.length && p.role !== 'grandmother' && R() < 0.5) { put(Math.max(t, 19), 20, 'teachkid'); t = 20; } else { put(Math.max(t, 19), 20.2, R() < 0.6 ? 'tv' : 'accounts'); t = 20.2; }
  put(Math.max(t, 20.2), Math.max(t, 20.2) + 0.6, 'supper'); t = Math.max(t, 20.2) + 0.6; const bed = p.age > 62 ? 21.3 : works && W.from < 7 ? 21.4 : 22.6 + e; put(t, bed, G.what === 'gulf' && R() < 0.6 ? 'videocall' : 'tv');
  return done(p, day, L, bed, up);
}
// something in the middle of something else
function split(L, what, q) { const i = L.findIndex((s) => s.do === what && s.a < q.a && s.b > q.b); if (i < 0) return; const s = L[i]; L.splice(i, 1, { ...s, b: q.a }, q, { ...s, a: q.b }); }
function cut(L, a, b) { for (let i = L.length - 1; i >= 0; i--) { const s = L[i]; if (s.b <= a || s.a >= b) continue; if (s.a < a && s.b > b) { L.splice(i, 1, { ...s, b: a }, { ...s, a: b }); } else if (s.a < a) s.b = a; else if (s.b > b) s.a = b; else L.splice(i, 1); } }
// in order, nothing twice at once, and asleep, or at home at this and that, in between
function done(p, day, L, bed, up) {
  L.sort((x, y) => x.a - y.a); const out = []; let t = 0; const idle = (a, b) => { if (b - a < 0.02) return; if (a < up) { out.push({ a, b: Math.min(b, up), do: 'sleep', at: 'home' }); a = Math.min(b, up); } if (b - a < 0.02) return; if (b > bed && a < bed) { out.push({ a, b: bed, do: 'rest', at: 'home' }); a = bed; } if (b - a < 0.02) return; out.push({ a, b, do: a >= bed ? 'sleep' : 'rest', at: 'home' }); };
  for (const s of L) { if (s.b <= t) continue; const a = Math.max(s.a, t); if (a > t) idle(t, a); out.push({ ...s, a }); t = s.b; } if (t < 24) idle(t, 24); p._plan = { day, L: out }; return out;
}
// what they're at, at this hour; what comes next that's something else; what they were last at
export const nowAt = (p, day, h) => { const L = plan(p, day); return L.find((s) => h >= s.a && h < s.b) || L[L.length - 1]; };
export const nextAt = (p, day, h) => { const L = plan(p, day), i = L.findIndex((s) => h >= s.a && h < s.b); return L.slice(i + 1).find((s) => s.do !== 'rest' && s.do !== L[i]?.do) || null; };
// things done out of doors, on the way to somewhere, where they can be met
export const OUT = new Set(['toschool', 'fromschool', 'fetch', 'towork', 'fromwork', 'tocollege', 'fromcollege', 'market', 'errand', 'worship', 'tea', 'teabreak', 'friends', 'football', 'neighbour', 'tohospital', 'doctor']);
