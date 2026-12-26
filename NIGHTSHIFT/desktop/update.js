// A newer VETTA, when there is one: found among this game's own releases, fetched, made sure of and put in over the old one, from inside the game (Settings > Game > Updates).
// Nothing is sent but the question itself: no name, no account, nothing about the player or the PC. It goes by a way of its own, not the page's, which reaches nothing outside
// still. What comes back is trusted for nothing it says: only a file by the right name, of this repository's, whose size and SHA-256 are those the release gives, is ever run.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const REPO = 'britevarghese/britevarghese', LIST = `https://api.github.com/repos/${REPO}/releases?per_page=100`, HOSTS = new Set(['github.com', 'objects.githubusercontent.com', 'release-assets.githubusercontent.com']);
const nums = (v) => /^\d+\.\d+\.\d+$/.test(v) ? v.split('.').map(Number) : null;
const newer = (a, b) => { const x = nums(a), y = nums(b); if (!x || !y) return false; for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };

/** The newest release of the game for Windows that's newer than `have`: { version, url, size, sha, notes, page }, or null. */
function newest(list, have) {
  let best = null; for (const r of Array.isArray(list) ? list : []) {
    const m = /^vetta-windows-(\d+\.\d+\.\d+)$/.exec(r?.tag_name || ''); if (!m || r.draft || r.prerelease || !newer(m[1], best?.version || have)) continue; const v = m[1], a = (r.assets || []).find((q) => q.name === `VETTA-Setup-${v}.exe` && q.state !== 'starter'); if (!a) continue;
    const sha = /^sha256:([0-9a-f]{64})$/.exec(a.digest || '')?.[1] || /SHA-256: `([0-9a-f]{64})`/.exec(r.body || '')?.[1], url = `https://github.com/${REPO}/releases/download/${r.tag_name}/${a.name}`; if (!sha || a.browser_download_url !== url || !(a.size > 1e6 && a.size < 4e9)) continue;
    const notes = (/### New in [^\n]*\n([\s\S]*?)(?=\n### |$)/.exec((r.body || '').replace(/\r/g, ''))?.[1] || '').trim().split('\n').filter((l) => /^\s*-\s/.test(l)).slice(0, 14).map((l) => l.replace(/^\s*-\s+/, '').replace(/\*\*|``?/g, '').slice(0, 300)); best = { version: v, url, size: a.size, sha, notes };
  } return best;
}

class Updates {
  /** fetch: one that reaches the internet; dir: where to put it; have: the version that's running; tell: called with each new state; run: starts the installer. */
  constructor({ fetch, dir, have, tell = () => {}, run }) { Object.assign(this, { fetch, dir, have, tell, run }); this.state = { at: 'idle', have }; this.found = null; }
  _is(s) { this.state = { have: this.have, ...s }; this.tell(this.state); return this.state; }
  _what() { const f = this.found; return f ? { version: f.version, size: f.size, notes: f.notes } : {}; }

  async check() {
    if (['checking', 'fetching', 'installing'].includes(this.state.at)) return this.state; this._is({ at: 'checking' });
    try {
      const stop = AbortSignal.timeout(20000), r = await this.fetch(LIST, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'VETTA-updater' }, signal: stop, credentials: 'omit', cache: 'no-store' });
      if (!r.ok) return this._is({ at: 'failed', why: r.status === 403 || r.status === 429 ? 'busy' : 'server' }); this.found = newest(await r.json(), this.have); if (!this.found) return this._is({ at: 'newest' });
      return this._is({ at: await this._good() ? 'ready' : 'found', ...this._what() });
    } catch { return this._is({ at: 'failed', why: 'offline' }); }
  }
  get file() { return path.join(this.dir, `VETTA-Setup-${this.found.version}.exe`); }
  async _good() { try { const s = fs.statSync(this.file); if (s.size !== this.found.size) return false; const h = crypto.createHash('sha256'); for await (const b of fs.createReadStream(this.file)) h.update(b); return h.digest('hex') === this.found.sha; } catch { return false; } }

  async get() {
    if (!this.found || ['fetching', 'installing'].includes(this.state.at)) return this.state; if (this.state.at === 'ready') return this.state; const F = this.found, part = this.file + '.part'; let out = null; this.stop = new AbortController(); this._is({ at: 'fetching', ...this._what(), done: 0 });
    try {
      fs.mkdirSync(this.dir, { recursive: true }); for (const f of fs.readdirSync(this.dir)) if (/^VETTA-Setup-[\d.]+\.exe(\.part)?$/.test(f)) fs.rmSync(path.join(this.dir, f), { force: true });
      try { const s = fs.statfsSync(this.dir); if (s.bavail * s.bsize < F.size * 4) return this._is({ at: 'failed', why: 'space', ...this._what() }); } catch { /* (not told: tried all the same) */ }
      const r = await this.fetch(F.url, { headers: { 'User-Agent': 'VETTA-updater' }, signal: this.stop.signal, credentials: 'omit' }); if (!r.ok || !r.body) throw new Error('server'); if (r.url && !HOSTS.has(new URL(r.url).hostname)) throw new Error('elsewhere');
      const h = crypto.createHash('sha256'); let n = 0, last = 0; out = fs.openSync(part, 'w'); for await (const b of r.body) { n += b.length; if (n > F.size) throw new Error('wrong'); h.update(b); fs.writeSync(out, b); if (n - last > F.size / 200) { last = n; this._is({ at: 'fetching', ...this._what(), done: n / F.size }); } }
      fs.closeSync(out); out = null; if (n !== F.size || h.digest('hex') !== F.sha) throw new Error('wrong'); fs.renameSync(part, this.file); return this._is({ at: 'ready', ...this._what() });
    } catch (e) { if (out !== null) try { fs.closeSync(out); } catch { /* gone */ } fs.rmSync(part, { force: true }); return this._is({ at: this.stop.signal.aborted ? 'found' : 'failed', why: e.message === 'wrong' || e.message === 'elsewhere' ? 'wrong' : e.code === 'ENOSPC' ? 'space' : 'offline', ...this._what() }); }
  }
  cancel() { this.stop?.abort(); }
  /** Over the old one, and the game again after it. Made sure of once more first: it has lain on the disk. */
  async install() { if (this.state.at !== 'ready') return this.state; this._is({ at: 'installing', ...this._what() }); if (!(await this._good())) return this._is({ at: 'found', ...this._what() }); try { this.run(this.file); return this.state; } catch { return this._is({ at: 'failed', why: 'run', ...this._what() }); } }
  /** What's left of the last one, once it's in. */
  tidy() { try { for (const f of fs.readdirSync(this.dir)) { const m = /^VETTA-Setup-(\d+\.\d+\.\d+)\.exe(\.part)?$/.exec(f); if (m && (m[2] || !newer(m[1], this.have))) fs.rmSync(path.join(this.dir, f), { force: true }); } } catch { /* nothing there */ } }
}
module.exports = { Updates, newest, newer };
