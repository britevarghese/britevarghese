// What people remember. Each person in Kerala has their own page in your save: how far they trust you, what you told them, what they've
// said to you already, and what has happened between you - when, and what. A family shares what matters: knock somebody down and
// their mother knows. Little things fade; what hurt or helped stays. The least worth keeping goes when there are too many pages.
const MOST = 500, EACH = 10;
// how much a thing weighs, and in how many days half of it is forgotten
export const WEIGH = { hit: [40, 60], ran: [55, 90], shot: [80, 200], robbed: [45, 60], threat: [25, 20], gun: [18, 8], crash: [12, 6], helped: [30, 60], paid: [18, 20], lift: [25, 30], talk: [6, 6], rude: [16, 14], sorry: [10, 15], told: [14, 60] };

export class Memory {
  constructor(save) { this.save = save; }
  get D() { const d = this.save.data; return (d.folk ||= {}); }
  // somebody's page: { trust, talks, said, know, ev, day }. `make` false: null if they've none
  of(id, make = true) { const D = this.D; let w = D[id]; if (!w) { if (!make) return null; w = D[id] = { trust: 0, talks: 0, said: {}, know: {}, ev: [] }; } w.said ||= {}; w.know ||= {}; w.ev ||= []; return w; }
  // something happened to them, or in front of them. x: with what, or whom
  note(id, k, day, hour, x = null) {
    const w = this.of(id), last = w.ev[w.ev.length - 1]; w.day = day;   // (w.last is the mind's own: when you last spoke, by the clock on the wall)
    if (last && last[0] === k && last[1] === day && Math.abs(last[2] - hour) < 0.5) { last[3] = (last[3] || 1) + 1; return w; }
    w.ev.push([k, day, Math.round(hour * 10) / 10, 1, ...(x ? [x] : [])]); if (w.ev.length > EACH) { let i = 0, low = 1e9; w.ev.forEach((e, j) => { const v = this.worth(e, day); if (v < low) { low = v; i = j; } }); w.ev.splice(i, 1); }
    const by = { hit: -25, ran: -35, shot: -60, robbed: -35, threat: -15, gun: -6, crash: -4, helped: 15, paid: 8, lift: 10, rude: -6, sorry: 5 }[k]; if (by) w.trust = Math.max(-100, Math.min(100, (w.trust || 0) + by)); return w;
  }
  worth(e, day) { const W = WEIGH[e[0]] || [5, 5]; return W[0] * Math.min(3, e[3] || 1) * 2 ** (-(day - e[1]) / W[1]); }
  // what comes to mind first when they see you: their own, or else the family's; null: nothing much
  mind(id, home, day) {
    let best = null, v = 5; for (const [who, k] of [[id, 1], [home && `@${home}`, 0.8]]) { const w = who && this.of(who, false); if (!w) continue; for (const e of w.ev || []) { if (e[0] === 'talk') continue; const q = this.worth(e, day) * k; if (q > v) { v = q; best = { k: e[0], days: day - e[1], n: e[3] || 1, x: e[4], own: who === id }; } } } return best;
  }
  // too many pages: the least worth keeping go (not a friend's, nor of somebody you've hurt)
  tidy(day) {
    const D = this.D, ids = Object.keys(D); if (ids.length <= MOST) return 0; const v = (w) => Math.abs(w.trust || 0) * 0.6 + Math.min(40, (w.talks || 0) * 6) + (w.know?.name ? 25 : 0) + (w.ev || []).reduce((s, e) => s + this.worth(e, day), 0) - Math.max(0, day - (w.day ?? day)) * 0.5;
    const drop = ids.map((id) => [v(D[id]), id]).sort((a, b) => a[0] - b[0]).slice(0, ids.length - MOST + 40); for (const [, id] of drop) delete D[id]; return drop.length;
  }
}
