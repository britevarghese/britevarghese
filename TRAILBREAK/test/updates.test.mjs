// The Windows app's updates (desktop/updates.js, src/ui/Updates.js), on a stand-in for electron-updater and its clock.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';
import { updateWords, showUpdates } from '../src/ui/Updates.js';
const { Updates, plain, RETRY, AGAIN, STALLED } = createRequire(import.meta.url)('../desktop/updates.js');

/** A clock moved by hand: `go(ms)` runs what falls due on the way. */
function clock() {
  let now = 0, n = 0; const due = new Map();
  return {
    setTimeout: (f, ms) => { due.set(++n, { f, at: now + ms }); return { n, unref() {} }; }, clearTimeout: (t) => { if (t) due.delete(t.n); },
    async go(ms) { const end = now + ms; for (;;) { const [k, t] = [...due].filter(([, d]) => d.at <= end).sort((a, b) => a[1].at - b[1].at)[0] || []; if (!t) break; now = t.at; due.delete(k); t.f(); await null; await null; await null; } now = end; },
  };
}
/** An updater whose answers are set: 'none', 'new' (it downloads, by events), or an Error. */
class Stub extends EventEmitter {
  constructor(answer) { super(); this.answer = answer; this.looks = 0; this.installs = []; this.cancelled = 0; }
  async checkForUpdates() {
    this.looks++;
    if (this.answer instanceof Error) { this.emit('error', this.answer); throw this.answer; }
    if (this.answer === 'none') { this.emit('update-not-available', { version: '0.1.55' }); return { isUpdateAvailable: false }; }
    this.emit('update-available', { version: '0.1.56' });
    return { isUpdateAvailable: true, cancellationToken: { cancel: () => { this.cancelled++; } }, downloadPromise: new Promise((_, no) => { this.fail = (e) => { this.emit('error', e); no(e); }; }) };
  }
  install(silent, run) { this.installs.push([silent, run]); return true; }
}
const make = (answer, more = {}) => { const updater = new Stub(answer), timers = clock(), seen = []; return { updater, timers, seen, u: new Updates({ updater, version: '0.1.55', timers, changed: (s) => seen.push(s.status), ...more }) }; };

test('an update is found, downloaded with its progress told, and installed once', async () => {
  const { u, updater, seen } = make('new');
  await u.check(); assert.equal(u.state.status, 'downloading'); assert.ok(u.busy);
  updater.emit('download-progress', { percent: 43.2, transferred: 56e6, total: 130e6, bytesPerSecond: 2e6 });
  assert.equal(Math.round(u.state.percent), 43); assert.match(updateWords(u.state).text, /43%, 53 MB of 124 MB, less than a minute left/);
  assert.ok(!u.install()); updater.emit('update-downloaded', { version: '0.1.56' });
  assert.equal(u.state.status, 'ready'); assert.ok(!u.busy); await u.check(); assert.equal(updater.looks, 1);
  assert.ok(u.install({ run: true })); assert.ok(!u.install({ run: true })); assert.deepEqual(updater.installs, [[false, true]]);
  assert.deepEqual([...new Set(seen)], ['checking', 'downloading', 'ready', 'installing']);
});

test('no internet yet: it tries again within minutes, not hours, and every hour once it has looked', async () => {
  const { u, updater, timers } = make(new Error('net::ERR_INTERNET_DISCONNECTED'));
  await u.check(); assert.equal(u.state.status, 'failed'); assert.match(u.state.why, /internet connection/); assert.equal(u.failures, 1);
  await timers.go(RETRY[0]); assert.equal(updater.looks, 2); await timers.go(RETRY[1]); assert.equal(updater.looks, 3);
  updater.answer = 'none'; await timers.go(RETRY[2]); assert.equal(u.state.status, 'newest'); assert.equal(u.failures, 0);
  const n = updater.looks; await timers.go(AGAIN - 1); assert.equal(updater.looks, n); await timers.go(1); assert.equal(updater.looks, n + 1);
});

test('a download that breaks off, or stops moving, is tried again', async () => {
  const { u, updater, timers } = make('new');
  await u.check(); updater.fail(new Error('read ECONNRESET')); await null; assert.equal(u.state.status, 'failed'); assert.equal(u.failures, 1);
  await timers.go(RETRY[0]); assert.equal(u.state.status, 'downloading');
  await timers.go(STALLED - 1); updater.emit('download-progress', { percent: 1 }); await timers.go(STALLED - 1); assert.equal(u.state.status, 'downloading');
  await timers.go(1); assert.equal(u.state.status, 'failed'); assert.equal(updater.cancelled, 1); assert.equal(u.failures, 2);
  await timers.go(RETRY[1]); assert.equal(u.state.status, 'downloading');
});

test('a copy for everyone installs with no window of its own, and says that Windows asks for an administrator', async () => {
  const { u, updater } = make('new', { admin: true });
  await u.check(); updater.emit('update-downloaded', { version: '0.1.56' });
  assert.match(updateWords(u.state).text, /administrator/); u.install({ run: true }); assert.deepEqual(updater.installs, [[true, true]]);
});

test('what went wrong is said in words', () => {
  assert.match(plain(Object.assign(new Error('write'), { code: 'ENOSPC' })), /disk is full/);
  assert.match(plain(new Error('sha512 checksum mismatch, expected x, got y')), /damaged/);
  assert.match(plain(new Error('HttpError: 503 Service Unavailable')), /busy/);
  assert.match(plain(new Error('getaddrinfo ENOTFOUND github.com')), /internet/);
  assert.equal(plain(new Error('odd\nsecond line')), 'odd');
  for (const status of ['idle', 'checking', 'newest', 'downloading', 'ready', 'installing', 'failed', 'off']) { const w = updateWords({ version: '0.1.55', next: '0.1.56', status, percent: 0, done: 0, total: 0, speed: 0, why: 'x' }); assert.match(w.line, /0\.1\.55/); assert.ok(!w.act || w.do); }
  assert.equal(showUpdates(undefined, {}), null); assert.equal(showUpdates({ inviteBase: null }, {}), null);
});
