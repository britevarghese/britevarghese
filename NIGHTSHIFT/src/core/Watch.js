// What looks wrong to the game itself, twice a second while one plays, for the log (GameLog.js): vehicles inside each other, people in each other, in a car or in the air, a foot held up, oneself in the ground or stuck fast,
// a key that did nothing, a menu nobody asked for, traffic that stands and stands. Looked for only near by, and told once.
const hyp = Math.hypot, r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;
/** how deep one box on the ground is in another (x, z, yaw, w, l): the least way out; 0 if they're apart */
export function deep(a, c) { let m = 9; for (const q of [a, c]) for (const t of [q.yaw, q.yaw + Math.PI / 2]) { const nx = Math.sin(t), nz = Math.cos(t), h = (o) => Math.abs(Math.sin(o.yaw) * nx + Math.cos(o.yaw) * nz) * o.l / 2 + Math.abs(Math.cos(o.yaw) * nx - Math.sin(o.yaw) * nz) * o.w / 2, d = h(a) + h(c) - Math.abs((a.x - c.x) * nx + (a.z - c.z) * nz); if (d <= 0) return 0; m = Math.min(m, d); } return m; }

export class Watch {
  constructor(log) { this.log = log; this.g = log.g; this.t = 0; this.seen = new Map(); this.ask = null; }

  // every vehicle near by, as a box
  vehicles(R = 60) {
    const g = this.g, f = g.focusState, L = [], own = new Set((g.incidents?.runs || []).map((r) => r.c)), put = (ref, k, x, z, yaw, w, l, v) => { if (hyp(x - f.x, z - f.z) < R) L.push({ ref, k, x, z, yaw, w, l, v }); }, veh = (v, k) => { if (!v || v.gone) return; const s = v.physics?.s || v.state, P = v.physics?.p || v.p; put(v, k, s.x, s.z, s.yaw, P.width || 1.8, P.length || 4.4, hyp(s.vx || 0, s.vz || 0)); };
    for (const c of g.traffic?.cars || []) if (c.state !== 'hoisted' && c.state !== 'gone' && !own.has(c) && !c.taken) put(c, `${c.type}${c.state === 'drive' ? '' : `(${c.state})`}`, c.x, c.z, c.yaw, c.spec?.w || 1.8, c.spec?.l || 4.4, c.state === 'drive' ? c.v || 0 : 0);
    for (const q of g.incidents?.list || []) for (const r of q.responders) veh(r.v, r.kind); for (const r of g.incidents?.runs || []) veh(r.v, `${r.kind}<`); for (const u of g.police?.units || []) veh(u.vehicle, 'police'); veh(g.player, 'you'); for (const v of g.onFoot?.parked || []) if (v !== g.player && g.onFoot.taking?.v !== v) veh(v, 'parked'); return L;
  }
  // (it has to look so for a while: n looks running)
  _for(key, n) { const q = this.seen.get(key) || { n: 0, at: 0 }; q.n = this.tick - q.at <= 1 ? q.n + 1 : 1; q.at = this.tick; this.seen.set(key, q); return q.n === n; }

  look(now) {
    const g = this.g; if (now - this.t < 500 || g.state.mode !== 'drive') { if (g.state.mode === 'paused' && this.was === 'drive' && g.talk?.open_) this.log.bug('pause menu over the talk box'); this.was = g.state.mode; return; } this.was = 'drive'; this.t = now; this.tick = (this.tick || 0) + 1; if (this.seen.size > 400) this.seen.clear();
    try { this._vehicles(); this._people(); this._you(); this._answer(now); } catch (e) { if (!this.broke) { this.broke = true; this.log.fault(`watch: ${e.message}`); } }
  }
  _vehicles() {
    const V = (this.V = this.vehicles()), B = this.log; for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) { const a = V[i], c = V[j]; if (hyp(a.x - c.x, a.z - c.z) > (a.l + c.l) / 2 + 0.5) continue; const d = deep(a, c); if (d < 0.28) continue; const k = [a.k, c.k].sort().join(' + '); if (this._for(`v${id(a.ref)}-${id(c.ref)}`, 3)) B.bug('vehicles in each other', { key: k, who: k, deep: r2(d), at: [r1(a.x), r1(a.z)], speed: [r1(a.v), r1(c.v)], accident: (this.g.incidents?.list || []).some((q) => hyp(q.x - a.x, q.z - a.z) < 50) || undefined }); }
    for (const c of this.g.traffic?.cars || []) if (c.state === 'drive' && c.v < 0.3 && c.stuckT > 45 && hyp(c.x - this.g.focusState.x, c.z - this.g.focusState.z) < 90 && this._for(`s${id(c)}`, 2)) B.bug('a car stands and stands', { key: c.why || '', who: c.type, why: c.why, of: c.whyCar?.type, secs: Math.round(c.stuckT), at: [r1(c.x), r1(c.z)] });
  }
  _people() {
    const g = this.g, f = g.focusState, B = this.log, P = (g.peds?.peds || []).filter((p) => p.human && !p.hid && !p.down && !p.board && !p.rideOf && hyp(p.x - f.x, p.z - f.z) < 25), W = g.world;
    for (let i = 0; i < P.length; i++) { const p = P[i], q = p.human.group?.position; if (!q) continue;
      if (p.fy === undefined && !p.stand?.sit) { const y = W.layout?.footY ? W.layout.footY(q.x, q.z, q.y) : W.groundHeight?.(q.x, q.z, q.y + 0.5); if (Number.isFinite(y) && Math.abs(q.y - y) > 0.45 && this._for(`a${id(p)}`, 3)) B.bug(q.y > y ? 'somebody in the air' : 'somebody in the ground', { who: p.who?.name, by: r2(q.y - y), stand: p.stand?.kind, at: [r1(p.x), r1(p.z)] }); }
      for (const v of this.V) { const dx = p.x - v.x, dz = p.z - v.z; if (dx * dx + dz * dz > 50) continue; const s = Math.sin(v.yaw), c = Math.cos(v.yaw); if (Math.abs(dx * c - dz * s) < v.w / 2 - 0.2 && Math.abs(dx * s + dz * c) < v.l / 2 - 0.2 && this._for(`c${id(p)}-${id(v.ref)}`, 3)) B.bug('somebody inside a vehicle', { key: v.k, who: p.who?.name, stand: p.stand?.kind, vehicle: v.k, at: [r1(p.x), r1(p.z)] }); }
      for (let j = i + 1; j < P.length; j++) { const o = P[j]; if (Math.abs((o.fy ?? 0) - (p.fy ?? 0)) < 0.6 && hyp(o.x - p.x, o.z - p.z) < 0.2 && this._for(`p${id(p)}-${id(o)}`, 4)) B.bug('two people in each other', { who: `${p.who?.name} + ${o.who?.name}`, stand: [p.stand?.kind, o.stand?.kind], at: [r1(p.x), r1(p.z)] }); } }
  }
  _you() {
    const g = this.g, of = g.onFoot, B = this.log, s = g.focusState, ic = g.input.controls; if (!Number.isFinite(s.x + s.z + (s.y || 0))) { B.bug('your place is not a number', {}); return; }
    if (of?.active && !of.inter?.busy && !of.seq && !g.interiors?.active) {
      const D = of.human?.fd, st = of.state; if (D && st.speed < 0.3 && !of.climb && Math.max(Math.abs(D[0]), Math.abs(D[1])) > 0.22 && Math.abs(D[0] - D[1]) > 0.2 && this._for('foot', 2)) B.bug('a foot held up', { feet: D.map(r2), on: this._near(st.x, st.z), climb: !!of.climb });
      const y = g.world.groundHeight?.(st.x, st.z, st.y + 0.5); if (Number.isFinite(y) && st.y < y - 0.6 && !of.boat?.on && this._for('under', 3)) B.bug('you are in the ground', { by: r2(y - st.y) });
      if (Math.max(Math.abs(ic.throttle || 0), Math.abs(ic.steer || 0), Math.abs(ic.brake || 0)) > 0.6 && st.speed < 0.2 && this._for('stuck', 6)) B.bug('stuck on foot', { by: this._near(st.x, st.z) });
    } else if (!of?.active && g.player && (ic.throttle || 0) > 0.6 && !(ic.handbrake > 0.3) && hyp(s.vx || 0, s.vz || 0) < 0.4 && this._for('fast', 8)) B.bug('the car does not move', { car: g.player.carId, by: this._near(s.x, s.z), damage: r2(g.player.state.damage || 0), up: g.player.state.roll !== undefined ? r2(g.player.state.roll) : undefined });
  }
  // the solid things round a place: what they are, how high
  _near(x, z) { const g = this.g, y = g.focusState.y || 0, L = []; try { for (const c of g.world.collision?.query(x - 1.2, z - 1.2, x + 1.2, z + 1.2, []) || []) if (!c.off) L.push(`${c.kind || '?'} ${r1((c.h ?? 0) - y)}`); } catch { /* none */ } for (const v of this.V || []) if (hyp(v.x - x, v.z - z) < v.l / 2 + 1.5 && v.k !== 'you') L.push(v.k); return [...new Set(L)].slice(0, 6); }
  // a key with a word on the screen for it: has anything come of it?
  pressed(a, prompt) { if (!prompt || (a !== 'event' && a !== 'enter') || this.ask) return; this.ask = { a, prompt, t: this.log.now, is: this._is() }; }
  _is() { const g = this.g, of = g.onFoot; return [g.state.mode, !!of?.active, !!of?.seq, of?.inter?.st?.mode, !!g.talk?.open_, !!g.interiors?.active, g.story?.active?.step, !!of?.sit, g.hud?.prompt?.textContent, document.querySelectorAll('.toast').length, Math.round(g.save?.data?.cash ?? g.save?.data?.money ?? 0)].join('|'); }
  _answer(now) { const A = this.ask; if (!A) return; if (this._is() !== A.is) { this.ask = null; return; } if (now - A.t > 1100) { this.ask = null; this.log.bug('a key did nothing', { key: A.prompt.slice(0, 20), press: A.a, prompt: A.prompt }); } }
  /** what's round one, for a mark */
  about() { try { const f = this.g.focusState, d = (q) => r1(hyp(q.x - f.x, q.z - f.z)); return { vehicles: this.vehicles(30).sort((a, b) => d(a) - d(b)).slice(0, 10).map((v) => `${v.k} ${d(v)} m ${r1(v.v)} m/s`), people: (this.g.peds?.peds || []).filter((p) => d(p) < 20 && !p.hid).slice(0, 10).map((p) => `${p.who?.name || '?'} ${d(p)} m ${p.down ? 'down' : p.stand?.kind || (p.stand ? 'stands' : 'walks')}${p.chat ? ' talks' : ''}${p.umb ? ' umbrella' : ''}`), solid: this._near(f.x, f.z), story: this.g.story?.active?.id, accidents: (this.g.incidents?.list || []).map((q) => `${d(q)} m: ${q.responders.map((r) => r.kind + (r.arrived ? '' : '>')).join(',')}`) }; } catch (e) { return { failed: e.message }; } }
}
const IDS = new WeakMap(); let next = 1; const id = (o) => { if (!o || typeof o !== 'object') return 0; let n = IDS.get(o); if (!n) IDS.set(o, (n = next++)); return n; };
