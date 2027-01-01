// The game's own log, for putting faults right: what was done (which action, where, what came of it), every picture that came late and what the time went on, every error, and whatever looks wrong to the game itself
// (Watch.js), with a small picture of it. F8 marks "something's wrong here", with a full picture. It stays on this computer: the installed game writes it to Documents/VETTA/logs, in a browser it's saved with a button
// in the settings. Nothing that's typed or said is in it, and nothing is sent anywhere. Read with tools/dev/readlog.mjs.
import { bus } from './EventBus.js';
import { Watch } from './Watch.js';

const KEEP = 12000, DULL = new Set(['toast', 'hud', 'audio', 'tick']), r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;
const plain = (d, deep = 0) => { if (d === null || d === undefined) return undefined; if (typeof d === 'number') return Number.isFinite(d) ? r2(d) : String(d); if (typeof d === 'string') return d.slice(0, 80); if (typeof d === 'boolean') return d; if (deep > 1 || typeof d !== 'object') return undefined; if (Array.isArray(d)) return d.slice(0, 4).map((q) => plain(q, deep + 1)); const o = {}; let n = 0; for (const k of Object.keys(d)) { if (n > 7) break; const v = d[k]; if (v && typeof v === 'object' && !Array.isArray(v)) { const t = v.carId || v.type || v.id || v.who?.name || v.name; if (typeof t === 'string') { o[k] = t; n++; } continue; } const q = plain(v, deep + 1); if (q !== undefined) { o[k] = q; n++; } } return n ? o : undefined; };

export class GameLog {
  constructor(game) {
    this.g = game; this.app = window.vettaDesktop?.log || null; this.L = []; this.out = []; this.parts = {}; this.ms = []; this.work = 0; this.draw = 0; this.nD = 0; this.at = performance.now(); this.t10 = this.at; this.flushT = this.at; this.slowT = []; this.pics = 0; this.want = null; this.nEv = new Map(); this.watch = new Watch(this);
    const e0 = console.error.bind(console); console.error = (...a) => { e0(...a); try { this.fault(a.map((q) => (q instanceof Error ? `${q.message} ${(q.stack || '').split('\n').slice(1, 3).join(' ')}` : typeof q === 'string' ? q : '')).join(' ')); } catch { /* the log is no reason for a fault of its own */ } };
    addEventListener('error', (e) => this.fault(`${e.message} ${e.filename?.split('/').pop() || ''}:${e.lineno || ''}`)); addEventListener('unhandledrejection', (e) => this.fault(`promise: ${e.reason?.message || e.reason}`));
    const emit = bus.emit.bind(bus); bus.emit = (name, data) => { if (this.on && !DULL.has(name)) this._event(name, data); return emit(name, data); };
    addEventListener('keydown', (e) => { if (e.code === 'F8' && !e.repeat) { e.preventDefault(); this.mark(); } }); addEventListener('pagehide', () => this.flush(true));
  }
  get on() { return this.g.settings?.gameplay?.log !== false; }
  get now() { return performance.now(); }
  // where one is, short
  _where() { const g = this.g, f = g.focusState, v = g.onFoot?.active ? 'foot' : g.player?.carId; return f ? { x: r1(f.x), z: r1(f.z), y: r1(f.y || 0), in: v, kmh: Math.round(Math.hypot(f.vx || 0, f.vz || 0) * 3.6) } : {}; }
  put(k, o = {}) { if (!this.on) return; const q = { t: r2(this.now / 1000), k, ...o }; this.L.push(q); if (this.L.length > KEEP) this.L.splice(0, 2000); this.out.push(q); }
  _event(name, data) { const n = this.now, E = this.nEv.get(name) || { t: n, n: 0 }; if (n - E.t > 10000) { E.t = n; E.n = 0; } E.n++; this.nEv.set(name, E); if (E.n <= 4) this.put('event', { name, ...(E.n === 4 ? { more: 1 } : {}), d: plain(data) }); }
  fault(text) { const s = String(text).slice(0, 400); if (!s.trim()) return; const F = (this.faults ||= new Map()), n = (F.get(s) || 0) + 1; F.set(s, n); if (n < 4 || n % 100 === 0) this.put('error', { s, n, ...this._where() }); }
  /** something that looks wrong: kind, what; with a small picture, not more than one in 15 s */
  bug(kind, o = {}) { const B = (this.bugs ||= new Map()), q = `${kind}|${o.key || ''}`, l = B.get(q) || -1e9; if (this.now - l < 45000) return; B.set(q, this.now); const { key, ...rest } = o; void key; const e = { kind, ...rest, ...this._where(), mode: this.g.state.mode }; if (this.now - (this.picT ?? -1e9) > 15000 && this.pics < 80) { this.picT = this.now; e.pic = ++this.pics; this.want = { id: e.pic, w: 480 }; } this.put('bug', e); }
  /** F8: the player says so */
  mark() { const g = this.g; if (!this.on) return; const id = ++this.pics; this.want = { id, w: 1280 }; this.put('mark', { pic: id, ...this._where(), mode: g.state.mode, prompt: g.hud?.prompt?.classList.contains('hidden') ? '' : g.hud?.prompt?.textContent, hour: r1(g.env?.hour ?? g.env?.state?.hour ?? 0), rain: r2(g.env?.state?.rain || 0), about: this.watch.about() }); g.ui?.toast(`Noted, with a picture (${id}). Go on playing.`, '', 2.5); }

  // ---- once a picture
  /** the start of it: the time since the last one, and what's been pressed */
  begin(dt) {
    const n = this.now, g = this.g, m = g.state.mode; if (!this.told) this._first(); if (m !== this.mode) { this.put('mode', { from: this.mode, to: m, ...(m === 'paused' && g.talk?.open_ ? { talking: 1 } : {}) }); this.mode = m; this.skip = 3; }
    const ms = dt * 1000; this.last = ms; if (document.hidden || ms > 4000) this.skip = 3; if (this.skip > 0) this.skip--; else if (m === 'drive' || m === 'cutscene') { this.ms.push(ms); this._late(ms); } this.workWas = this.work; this.parts = {}; this.at = n; this.p0 = n; if (g.world) g.world.stepLog = [];
    if (n - this.t10 > 10000) this._tenth(n); if (n - this.flushT > 2500) { this.flushT = n; this.flush(); } this.watch.look(n);
  }
  keys(pressed) { for (const a of pressed) { if (a === 'up' || a === 'down' || a === 'leftNav' || a === 'rightNav' || a === 'tabPrev' || a === 'tabNext' || a === 'confirm' || a === 'back') continue; const g = this.g, pr = g.hud?.prompt, s = pr && !pr.classList.contains('hidden') ? pr.textContent.slice(0, 70) : undefined; this.put('key', { a, prompt: s, ...this._where() }); this.watch.pressed(a, s); } }
  /** so much since the last lap went on `name` */
  lap(name) { const n = this.now; this.parts[name] = (this.parts[name] || 0) + n - this.at; this.at = n; }
  /** the picture's drawn: its copy, if one's wanted (taken in the same breath: after it the canvas is empty) */
  drawn(canvas) {
    const W = this.want; if (!W || !canvas?.width) return; this.want = null; const w = Math.min(W.w, canvas.width), h = Math.round(canvas.height * w / canvas.width);
    createImageBitmap(canvas, { resizeWidth: w, resizeHeight: h, resizeQuality: 'medium' }).then((b) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(b, 0, 0); b.close?.(); c.toBlob((q) => { if (!q) return; const r = new FileReader(); r.onload = () => this.put('pic', { id: W.id, w, h, jpg: String(r.result).split(',')[1] }); r.readAsDataURL(q); }, 'image/jpeg', W.w > 600 ? 0.82 : 0.68); }).catch(() => {});
  }
  end() { this.work = this.now - this.p0; const I = this.g.rm?.renderer?.info; if (!I) return; this.calls = I.render?.calls; this.tris = I.render?.triangles; const a = I.programs?.length || 0, b = I.memory?.textures || 0, c = I.memory?.geometries || 0; this.made = [a - (this.a ?? a), b - (this.b ?? b), c - (this.c ?? c)]; this.a = a; this.b = b; this.c = c; }

  // the last picture came late: what of
  _late(ms) {
    const M = this.med || 20; if (ms < 45 || ms < M * 1.9) return; const n = this.now; this.slowT = this.slowT.filter((t) => n - t < 1000); if (this.slowT.length >= 3) return; this.slowT.push(n);
    const P = Object.entries(this.parts).filter(([, v]) => v > 2).sort((a, b) => b[1] - a[1]).slice(0, 7), W = (this.g.world?.stepLog || []).filter((q) => q[1] > 4).sort((a, b) => b[1] - a[1]).map((q) => `${q[0]} ${Math.round(q[1])}`); this.put('slow', { ms: Math.round(ms), work: Math.round(this.work), of: Object.fromEntries(P.map(([k, v]) => [k, Math.round(v)])), ...(this.made?.some((q) => q > 0) ? { made: this.made } : {}), ...(W?.length ? { world: W.slice(0, 4) } : {}), ...(this.g.onFoot?.inter?.st ? { doing: `${this.g.onFoot.inter.st.mode}/${this.g.onFoot.inter.st.phase || ''}` } : {}), ...this._where() });
  }
  _tenth(n) {
    const A = this.ms.sort((a, b) => a - b), g = this.g; this.t10 = n; this.ms = []; if (A.length < 4) return; const at = (q) => r1(A[Math.min(A.length - 1, Math.floor(A.length * q))]), m = (this.med = at(0.5)); const H = performance.memory;
    this.put('pace', { fps: Math.round(1000 * A.length / A.reduce((a, b) => a + b, 0)), med: m, p95: at(0.95), worst: Math.round(A.at(-1)), late: A.filter((q) => q > 50).length, work: r1(this.work), calls: this.calls, tris: this.tris, level: g.quality?.level, sharp: r2(g.rm?.dynScale || 1), cars: g.traffic?.cars.length, people: g.peds?.peds.length, mb: H ? Math.round(H.usedJSHeapSize / 1e6) : undefined, hour: r1(g.env?.hour ?? 0), rain: r2(g.env?.state?.rain || 0), ...this._where() });
  }
  _first() { const g = this.g, R = g.rm?.renderer; if (!R) return; this.told = true; let gpu = ''; try { const gl = R.getContext?.(), x = gl?.getExtension('WEBGL_debug_renderer_info'); gpu = gl?.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''; } catch { /* never mind */ } this.put('start', { at: new Date().toISOString(), version: window.vettaDesktop?.version || 'browser', gpu: String(gpu).slice(0, 120), cores: navigator.hardwareConcurrency, gb: navigator.deviceMemory, screen: `${screen.width}x${screen.height}@${devicePixelRatio}`, backend: g.rm.backend, graphics: plain(g.settings.graphics), level: g.quality?.level }); }

  flush(all = false) { if (!this.out.length) return; const s = this.out.map((q) => JSON.stringify(q)).join('\n') + '\n'; if (this.app) this.app.write(s); this.out = []; void all; }
  /** all there is of this time, as one file */
  text() { return this.L.map((q) => JSON.stringify(q)).join('\n') + '\n'; }
  save() { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([this.text()], { type: 'application/x-ndjson' })); a.href = u; a.download = `vetta-log-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.jsonl`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
}
