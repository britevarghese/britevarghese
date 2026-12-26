// How the installed game keeps itself up to date, and what it tells the player about it (main.js shows it, the page's
// home and Esc menu too: src/ui/Updates.js).
//
// electron-updater looks for a newer release on GitHub and downloads it, only what changed where it can. A download that
// is cut off starts again from nothing, so the game, closed while one runs, stays (no window, an icon by the clock) until
// it is done (main.js finishInBackground). A look that fails is tried again in a minute, then two, five... (a laptop just
// opened has no Wi-Fi yet), and one that went well again every hour.
'use strict';

const MIN = 60e3;
/** How long after each failure in a row it tries again, and after a look that found nothing. */
const RETRY = [1, 2, 5, 15, 30].map((m) => m * MIN), AGAIN = 60 * MIN;
/** A download that has not moved for this long is given up and tried again. */
const STALLED = 3 * MIN;

/** What went wrong, in words for a player. */
function plain(e) {
  const t = `${e?.code || ''} ${e?.message || e || ''}`;
  if (/ENOSPC|no space|disk full/i.test(t)) return 'this PC\'s disk is full: the update needs about 2 GB free';
  if (/sha512|checksum/i.test(t)) return 'the download arrived damaged';
  if (/ENOTFOUND|EAI_AGAIN|ERR_(INTERNET_DISCONNECTED|NAME_NOT_RESOLVED|ADDRESS_UNREACHABLE|NETWORK|CONNECTION|TIMED_OUT|PROXY|TUNNEL)|ETIMEDOUT|ECONN|ENETUNREACH|EHOSTUNREACH|EPIPE|socket hang up|timed? ?out|stopped moving/i.test(t)) return 'the internet connection dropped, or something on this network blocks github.com';
  if (/ERR_CERT|certificate/i.test(t)) return 'this network or an antivirus is in the way of a safe connection to github.com';
  if (/\b(403|429|5\d\d)\b/.test(t)) return 'GitHub is busy';
  if (/EACCES|EPERM|EBUSY/i.test(t)) return 'Windows, or an antivirus, would not let the file be written';
  return String(e?.message || e || 'it did not say why').split('\n')[0].slice(0, 160);
}

class Updates {
  /**
   * @param updater electron-updater's autoUpdater
   * @param version the version running
   * @param admin whether this copy is where only an administrator may write (installed for everyone on the PC): Windows
   *   asks for one's Yes to change it
   * @param changed called with the state each time it changes
   */
  constructor({ updater, version, admin = false, changed = () => {}, timers = globalThis }) {
    this.updater = updater; this.changed = changed; this.timers = timers;
    /** What the page shows: status idle | checking | newest | downloading | ready | installing | failed. */
    this.state = { version, status: 'idle', next: null, percent: 0, done: 0, total: 0, speed: 0, why: '', admin };
    this.failures = 0; this.timer = null; this.stall = null; this.token = null;
    updater.autoDownload = true;
    updater.autoInstallOnAppQuit = false;   // (install() below: as the game closes, main.js)
    updater.on('update-available', (i) => { this.set({ status: 'downloading', next: i.version, percent: 0, done: 0, total: 0, speed: 0, why: '' }); this.watch(); });
    updater.on('update-not-available', () => this.rest('newest'));
    updater.on('download-progress', (p) => {
      if (this.state.status !== 'downloading') return;
      this.watch();
      this.set({ percent: Math.min(100, Math.max(0, p.percent || 0)), done: p.transferred || 0, total: p.total || 0, speed: p.bytesPerSecond || 0 });
    });
    updater.on('update-downloaded', (i) => { this.failures = 0; this.clear(); this.set({ status: 'ready', next: i.version, percent: 100, why: '' }); });
    updater.on('error', (e) => this.failed(e));
  }

  set(s) { Object.assign(this.state, s); this.changed(this.state); }
  clear() { for (const k of ['timer', 'stall']) { this.timers.clearTimeout(this[k]); this[k] = null; } }
  later(ms) { this.clear(); this.timer = this.timers.setTimeout(() => this.check(), ms); this.timer?.unref?.(); }
  rest(status) { this.failures = 0; this.set({ status, why: '' }); this.later(AGAIN); }

  /** A look or a download is under way. */
  get busy() { return this.state.status === 'checking' || this.state.status === 'downloading'; }

  /** The download moved: it is given up if it does not again. */
  watch() {
    this.timers.clearTimeout(this.stall);
    this.stall = this.timers.setTimeout(() => { const t = this.token; this.token = null; try { t?.cancel(); } catch { /* it had ended */ } this.failed(new Error('the download stopped moving')); }, STALLED);
    this.stall?.unref?.();
  }

  failed(e) {
    if (['failed', 'ready', 'newest'].includes(this.state.status)) return;   // (one failure is told of twice: the event and the promise)
    const wait = RETRY[Math.min(this.failures, RETRY.length - 1)];
    this.failures++;
    this.set({ status: 'failed', why: plain(e) });
    this.later(wait);
  }

  /** Look for a newer release now (and download it if there is one). Asked while it is looking already: that look's answer. */
  check() {
    if (this.looking) return this.looking;
    if (this.busy || ['ready', 'installing'].includes(this.state.status)) return Promise.resolve(this.state);
    const look = this.looking = this.look();
    return look.finally(() => { if (this.looking === look) this.looking = null; });
  }

  async look() {
    this.clear();
    this.set({ status: 'checking', why: '' });
    try {
      const r = await this.updater.checkForUpdates();
      this.token = r?.cancellationToken || null;
      r?.downloadPromise?.catch?.((e) => { if (this.state.status === 'downloading' && !/cancel/i.test(e?.message || '')) this.failed(e); });
      if (!r && this.state.status === 'checking') this.rest('newest');
    } catch (e) { this.failed(e); }
    return this.state;
  }

  /**
   * Install what has downloaded, as the game closes: with the installer's own window and its progress (a minute with
   * nothing to see, and the game was opened again half replaced), or silently. A copy for everyone only goes silently:
   * its installer, with a window, would put a second one in for this player alone.
   * @returns whether the installer was started
   */
  install({ run = false, silent = false } = {}) {
    if (this.state.status !== 'ready') return false;
    this.set({ status: 'installing' });
    return !!this.updater.install(silent || this.state.admin, run);
  }
}

module.exports = { Updates, plain, RETRY, AGAIN, STALLED };
