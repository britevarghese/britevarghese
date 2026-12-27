// What the player does well and gets done, in the game: the skills as they happen (game/Skills.js), the speed cameras (game/cameras.js) and the logbook
// (game/Logbook.js) told of everything, and what is new said, sounded and paid.
import { Skills, SKILLS, skillPay } from '../game/Skills.js';
import { Logbook, recordText, BADGES } from '../game/Logbook.js';
import { Cameras, starsFor, STAR_PAY } from '../game/cameras.js';
import { CameraPosts } from '../render/CameraPosts.js';

const RECORD = { jump: 'Longest jump', drift: 'Longest drift', tilt: 'Longest on two wheels', climb: 'Steepest climb', ford: 'Deepest ford', close: 'Closest pass', speed: 'Top speed', bank: 'Best run of skills' };
export const recordName = (k) => RECORD[k] || k;
const stars = (n) => '★★★'.slice(0, n) + '☆☆☆'.slice(n);

export class Feats {
  constructor(game) {
    this.g = game; const C = game.career, d = C ? (C.d.book ||= {}) : {}; const fresh = !d.count; this.book = new Logbook(d); this.skills = new Skills(); this.cams = new Cameras(); this.posts = new CameraPosts(game.scene, game.world); this.m = 0; this.t = 0; this.savedT = 0; this.peak = 0;
    this.posts.onHit = () => game.audio.breakSound?.('metal', 1);
    // (a driver from before there was a book: what the career knows of them)
    if (fresh && C) { const n = Object.values(C.d.best || {}).filter((b) => b?.medal === 'gold').length; if (n) d.count.gold = n; if (C.d.trails?.length) d.count.trail = C.d.trails.length; this.book.badges(); }
    if (C) C.d.cameras ||= {}; this.kept = C ? C.d.cameras : {};
    const el = this.el = document.createElement('div'); el.id = 'skill'; el.className = 'hidden'; el.innerHTML = '<b></b><span></span><i></i>'; document.getElementById('hud')?.append(el);
    for (const r of game.world.regions || []) this.map(r);
  }

  /** A map has come in: its cameras. */
  map(r) { this.cams.add(r.id, r.cx, r.cz); this.posts.add(this.cams.list); }
  /** How many stars of how many there are, on the maps that are in. */
  get tally() { let have = 0; for (const c of this.cams.list) have += this.kept[c.key]?.stars || 0; return { have, of: this.cams.list.length * 3 }; }

  where() { const g = this.g, p = g.vehicle.pos; return { truck: g.truckId, map: g.world.regionDefAt?.(p.x, p.z)?.map.name || g.world.map.name }; }

  update(dt) {
    const g = this.g, v = g.vehicle, kmh = v.vel.length() * 3.6, held = g.events?.hold || g.building; this.t += dt;
    // how far, on what (its middle: the ground under most of its wheels)
    const s = Math.hypot(v.vel.x, v.vel.z); if (s > 0.8 && !held) this.m += s * dt; this.secs = (this.secs || 0) + dt;
    if ((this.dueT = (this.dueT ?? 1) - dt) <= 0) {
      this.dueT = 1; const n = {}; let surf = null; for (const w of v.wheels) if (w.contact) { const k = w.surf.name; n[k] = (n[k] || 0) + 1; if (!surf || n[k] > n[surf]) surf = k; }
      const said = this.book.drive(this.m, { truck: g.truckId, world: g.world.map.id, surf, night: !!g.renderer.night, secs: this.secs }); this.m = 0; this.secs = 0; this.say(said);
      if (this.t - this.savedT > 20) { this.savedT = this.t; g.career?.save(); }
    }
    // the top speed, told once it is over
    if (v.up.y > 0.7 && v.wheels.some((w) => w.contact)) this.peak = Math.max(this.peak, kmh); if (this.peak > 60 && kmh < this.peak - 12) { const best = this.book.d.best.speed?.v || 0; if (this.peak > best + 1) this.say(this.book.mark('speed', this.peak, this.where())); this.peak = 0; }
    if (!held) for (const e of this.skills.update(dt, v, g.highways?.alone ? g.highways.traffic?.cars : null)) this.skill(e); if (this.cardT > 0 && (this.cardT -= dt) <= 0) this.el.classList.add('hidden');
    const hit = this.cams.update(v.pos, v.vel); if (hit) this.camera(hit); this.hintCamera(dt);
    this.posts.update(dt, g.renderer.camera, [{ x: v.pos.x, z: v.pos.z, vx: v.vel.x, vz: v.vel.z }]);
  }

  /** One of them, going on or done: on the card, and in the book. */
  skill(e) {
    if (e.kind === 'lost') { if (e.points > 60) this.card('Crashed', `${e.points} points gone`, 'lost', 1.6); return; }
    if (e.kind === 'bank') { const pay = skillPay(e.points); this.card(`+${e.points}`, e.chain > 1 ? `${e.chain} in a row` : 'Skill points', 'bank', 2); if (pay >= 10) this.g.career?.add(pay, 'Skills'); this.say(this.book.mark('bank', e.points, this.where()).filter((x) => !x.record)); return; }
    this.card(`${SKILLS[e.kind].name} ${e.text}`, `+${e.points}${e.chain > 1 ? `  ×${e.chain}` : ''}`, e.now ? 'now' : '', e.now ? 0.5 : 2.2); if (!e.now) this.say(this.book.mark(e.kind, e.value, this.where()));
  }
  card(big, small, how, secs) { const el = this.el, [b, s] = el.children; if (this.cardNow && how === 'now' && this.cardT > 0.9 && this.cardNow !== 'now') return; if (b.textContent !== big) b.textContent = big; if (s.textContent !== small) s.textContent = small; el.dataset.how = how; el.classList.remove('hidden'); this.cardT = secs; this.cardNow = how; }

  camera({ cam, kmh }) {
    const g = this.g, n = starsFor(cam, kmh), was = this.kept[cam.key] || { v: 0, stars: 0 }; if (kmh < 15) return; this.posts.flash(cam); g.audio.beep?.(n ? 1180 + 160 * n : 520, 0.12, 0.09); const best = kmh > was.v, more = n > was.stars; let pay = 0; if (more) for (let i = was.stars + 1; i <= n; i++) pay += STAR_PAY[i];
    if (best) this.kept[cam.key] = { v: Math.round(kmh), stars: Math.max(n, was.stars) }; if (pay) g.career?.add(pay, `Speed camera: ${cam.on}`); g.hud.toast(`${stars(n)}  ${Math.round(kmh)} km/h past the camera${best && was.v ? ` (was ${was.v})` : ''}${n < 3 ? ` · ${n + 1} star${n ? 's' : ''} at ${cam.stars[n]}` : ''}`, more, 4);
    if (n >= 2 && was.stars < 2) this.say(this.book.did('trap2')); if (n >= 3 && was.stars < 3) this.say(this.book.did('trap3')); if (best) g.career?.save();
  }
  /** Coming up on one, on its way: what it asks for (once each time). */
  hintCamera() {
    const N = this.cams.near, g = this.g; if (!N || g.events?.racing) { this.told = null; return; } if (N.cam === this.told || N.d > 190 || N.d < 45 || g.vehicle.vel.length() < 5) return; const dx = N.cam.wx - g.vehicle.pos.x, dz = N.cam.wz - g.vehicle.pos.z; if ((dx * g.vehicle.fwd.x + dz * g.vehicle.fwd.z) / N.d < 0.72) return;
    this.told = N.cam; const K = this.kept[N.cam.key], n = K?.stars || 0; if (n < 3) g.hud.hint(`Speed camera ahead: ${stars(n)}  ${N.cam.stars[n]} km/h for the next star`, 3);
  }

  did(what, by) { this.say(this.book.did(what, by)); }

  /** What the book has to say, said: a record, a badge, one of the day's three done, all of them. */
  say(list) {
    const g = this.g; for (const e of list || []) {
      if (e.record) { if (e.record !== 'bank') g.hud.toast(`${recordName(e.record)}: ${recordText(e.record, e.v)}, your best yet`, false, 4); }
      else if (e.badge) { g.hud.badge?.(e); g.audio.chirp?.(); } else if (e.challenge) { g.career?.add(e.pay, `Today's challenge: ${e.challenge}`); g.hud.toast(`Challenge done: ${e.challenge} · $${e.pay.toLocaleString('en-US')}`, true, 5); g.audio.beep?.(1568, 0.3, 0.09); }
      else if (e.all) { g.career?.add(e.pay, 'All of today\'s challenges'); g.hud.toast(`All three of today's challenges: $${e.pay.toLocaleString('en-US')} more. New ones tomorrow`, true, 7); }
    }
    if (list?.length) g.career?.save();
  }
  static badge(id) { return BADGES.find((b) => b.id === id); }
}
