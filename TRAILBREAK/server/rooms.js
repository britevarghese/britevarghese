'use strict';
const crypto = require('crypto');
/*
 * Private rooms for TRAILBREAK. Each group of friends drives in its own room, joined by a short code
 * (the shared link is https://host/?room=CODE). A room is created by the first player who asks for its code,
 * so a link keeps working after a server restart.
 *
 * Protocol (JSON text frames over /ws):
 *   client -> server  {t:'hello', name, room?, map?, quick?, truck?, paint?, seat?}
 *                       seat: the one this player had in that room (its welcome's), back after a lost connection: the same
 *                       id, damage and place in the race, the old connection let go of. A lost connection's seat is kept
 *                       SEAT_KEEP ms (room {t:'away', id, on:1}; back: {t:'away', id, on:0}); one closed properly is free at once
 *                       map: the map a new room is opened on (one who joins an open room drives its map)
 *                       quick: true (and no room): a quick match, into the fullest public room on that map with a
 *                       seat free, or a new public room (rooms opened by code stay private: only their link gets in)
 *   server -> client  {t:'welcome', id, room, map, public, tickRate, maxPlayers, players:[{id,name}], beacons:[id...], seat}
 *   client -> server  {t:'state', s:{p:[x,y,z], q:[x,y,z,w], v:[x,y,z], w:[x,y,z], wh:[[susp, spin, steer] x4],
 *                       rpm, thr, brk, lights, truck, cfg, paint, look?, driver, warp, winch, load, ts (when it was taken, server clock ms)}}
 *                       idle: 1 when the game is paused
 *                       cfg: the truck's build (garage parts), a short [0-9a-z] code; help: 1 when calling for a tow
 *                       load: a delivery's load on board, "<kind>:<count>" ("cement:8"), or '' (game/Jobs.js)
 *                       winch: null, or {to:'tree'|<player id>, a:[x,y,z] (tree: world anchor; player: point in
 *                       that truck's frame), f:[x,y,z] (our fairlead, our frame), len, ten}
 *   server -> clients {t:'snapshot', time, players:[{id, name, s}]}          (at tickRate, to the room)
 *   server -> client  {t:'correction', s}                                    (an update was rejected)
 *   client -> server  {t:'beacon', id}         -> room {t:'beacon', id, by}  (shared survey progress)
 *   client -> server  {t:'chat', text}         -> room {t:'chat', id, name, text}
 *   client -> server  {t:'layout', code}       -> room {t:'layout', id, name, code}   (the map builder's props, a share
 *                       code, src/game/Props.js; the room keeps the last one for whoever joins: welcome's layout). With
 *                       base (the rev of the layout it was made from: welcome's layoutRev, each layout's rev): taken only if
 *                       that is still the room's, and answered to its sender too; else the room's comes back, stale: 1, for
 *                       their changes to be made on it (src/game/Together.js), so that two building at once both keep theirs
 *   client -> server  {t:'had', beacons, broken}   what the room had, told to one made anew after a server restart
 *   client -> server  {t:'weather', w}         -> room {t:'weather', id, name, w}   ('clear' or 'rain': the same sky and
 *                       ground for everyone in the room; kept for whoever joins: welcome's weather)
 *   client -> server  {t:'brk', k, d, v}       -> room {t:'brk', k, d, v}    (a tree or a roadside thing knocked down:
 *                       its key, 't' + tree or 'o' + roadside thing (world/World.js), the way it went [dx, dz] and how
 *                       fast; the room keeps what is down for whoever joins: welcome's broken)
 *   client -> server  {t:'damage', d}          -> room {t:'damage', id, d}   (what is broken on that truck: glass, lamps,
 *                       flat tyres, steam, smoke, toe and the latest dents; kept for whoever joins later)
 *   client -> server  {t:'ping', time}         -> client {t:'pong', time, echo}
 *   the people of the world and their trucks (src/game/Shared.js): each camp of them is lived out on one player's
 *   machine, who tells the others; the server only says whose (welcome's folk: [[camp, id, free]...]; its presence
 *   says that this server does so):
 *   client -> server  {t:'folk', k:'take', c}  -> room {t:'folk', k:'own', c, id, free}   (one nobody has, or whose keeper
 *                       has gone too far off, or has not been heard from in a while; else its keeper's, to them alone)
 *   client -> server  {t:'folk', k:'drop', c}  -> room {t:'folk', k:'own', c, id, free:1} (still theirs till another takes it)
 *   client -> server  {t:'folk', k:'s', l:[[camp, people, rides, all]...]} -> everyone else driving {t:'folk', k:'s', by, l}
 *                       (their keeper's word: as it is but for its size and its strings)
 *   races (one at a time in a room; the clock is the server's, ms):
 *   client -> server  {t:'ev', k:'open', id}   -> room {t:'ev', k:'open', id, by, name, at, racers:[{id, name}]}
 *                       (at: when the countdown ends, RACE_LEAD from now; friends can join until then)
 *   client -> server  {t:'ev', k:'join'}       -> room {t:'ev', k:'join', id, pid, name, racers}
 *   client -> server  {t:'ev', k:'done', time} -> room {t:'ev', k:'done', id, pid, name, time}   (time null: gave up)
 *   server -> room    {t:'ev', k:'end', id, results:[{id, name, time}]}   (everyone done, gone, or out of time)
 *                       welcome carries race: {id, at, racers} while one is open or running
 *   voice chat (src/net/Voice.js): players who join the room's voice talk to each other directly (WebRTC), the server
 *   passing on their connection offers; where no direct link can be made, the audio comes through here instead:
 *   client -> server  {t:'voice', on, mic, mute} -> room {t:'voice', id, on, mic, mute}   (in the voice chat; has a
 *                       microphone; has muted it)
 *   client -> server  {t:'rtc', to, d}        -> that player {t:'rtc', from, d}   (an offer or answer, as it is)
 *   client -> server  binary [1, seq hi, seq lo, audio...] -> everyone else in voice [1, id hi, id lo, seq hi, seq lo, audio...]
 *                       (40 ms of 16 kHz speech, 4-bit ADPCM)
 *                       welcome's players carry voice: 1, mic and mute for those already in it
 *   server -> clients {t:'join', id, name} / {t:'leave', id, name}
 *   server -> client  {t:'error', msg}
 *
 * The server only sanity-checks: physics runs on each player's own machine. Speeds are clamped and
 * unannounced teleports are rejected.
 */

const MAX_SPEED = 70;          // m/s (250 km/h: far above any truck here)
const MAX_TELEPORT = 50;       // m between consecutive accepted updates without an announced warp
const MAX_COORD = 1e5;
const MAX_MSG_RATE = 60;       // truck states a second per client (more are old news, come in a burst after a stall: dropped)
const MAX_OTHER_RATE = 200;    // everything else (a finish, a chat line, a broken tree: never dropped for the states about it)
const MAX_VOICE_RATE = 40;     // relayed voice frames per second per client (25 when talking)
const MAX_VOICE_FRAME = 1400;  // bytes
const MAX_RTC = 16000;         // characters of a connection offer
const WARP_COOLDOWN = 400;     // ms between accepted teleports
const EMPTY_ROOM_TTL = 30 * 60 * 1000;
const MAX_ROOMS = 500;
const MAX_OPENED = 40, OPENED_IN = 10 * 60 * 1000;   // rooms one address may open, and in how long
const SEAT_KEEP = 60 * 1000;   // ms a player whose connection was lost keeps their seat
const SEAT_SPARE = 15 * 1000;  // ms after which it goes to somebody who finds the room full
const BACKED = 64 * 1024;      // bytes waiting for a player whose line is slow: no more positions till they are through
const BEACON_COUNT = 5000;     // beacon ids are 0..4999 (the open world's: its map's place in it times 100, and its own)
const MAX_BROKEN = 6000;       // trees and roadside things a room remembers as knocked down
const BREAK_RX = /^(?:[a-z]{1,10}:)?[to]\d{1,7}$/;   // (in the open world, with its map: 'kerala:t123')
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // no 0/O, 1/I
const CODE_RX = /^[A-HJ-NP-Z2-9]{4,8}$/;
const RACE_LEAD = 15000;       // ms from opening a race to the start: time for friends to join
const RACE_MAX = 27 * 60 * 1000;   // ms after the start a race is called (the events' own limits: 10 min, the longest 26¼)
const RACE_GONE = 30 * 1000, RACE_PAUSED = 60 * 1000, RACE_STILL = 6 * 60 * 1000;   // ms: a racer not heard from, paused, or parked so long is out
const EVENT_RX = /^[a-z][a-z0-9-]{1,47}$/;     // (a party mode's carries its map: 'elimination-mudwater')
const LAYOUT_RX = /^[A-Za-z0-9_-]{0,24000}$/;   // a layout's share code (base64url)
const MAP_RX = /^[a-z]{2,16}$/;
const DEFAULT_MAP = 'ashwood';
const CAMP_RX = /^[a-z]{2,16}:\d{1,2}$/;       // a camp of people: its map, and which of that map's
const MAX_CAMPS = 200, MAX_FOLK = 24000;       // camps a room keeps the keepers of; characters of a keeper's word
const FOLK_QUIET = 6000;       // ms: a keeper not heard from for so long can lose a camp to another

/** A truck's or a driver's name for the game's tables: plain letters and figures, and nothing every object has by itself ('constructor'). */
// (what a car wears over its paint: src/game/Stickers.js, whose form this is)
const LOOK = /^\d{1,2}-[0-9a-f]{6}-[0-9a-f]{6}-[0-3]-\d{0,3}-[A-Z0-9 .!&'-]{0,16}$/;
function cleanId(s, fallback) { return typeof s === 'string' && /^[a-z0-9]{1,16}$/.test(s) && !(s in {}) ? s : fallback; }
function isNum(n) { return typeof n === 'number' && Number.isFinite(n); }
function vec(a, n) { return Array.isArray(a) && a.length === n && a.every(isNum); }
function cleanStr(s, max, fallback) {
  if (typeof s !== 'string') return fallback;
  const out = s.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max);
  return out || fallback;
}
function round(n, k = 1000) { return Math.round(n * k) / k; }
function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }

/** What a keeper says of a camp, tidied: numbers, short strings and lists of them, so deep and no deeper; the rest null. */
function tidy(x, deep = 5) {
  if (isNum(x)) return Math.abs(x) < 1e14 ? x : 0;
  if (typeof x === 'string') return cleanStr(x, 140, '');
  return Array.isArray(x) && deep > 0 ? x.slice(0, 64).map((y) => tidy(y, deep - 1)) : null;
}

/** A sanitized damage summary (src/physics/Damage.js summary()), or null. */
function cleanDamage(d) {
  if (!d || typeof d !== 'object') return null;
  const n = (x, lo, hi) => (isNum(x) ? clamp(x, lo, hi) : lo);
  const dents = Array.isArray(d.d) ? d.d.slice(-16).filter((a) => vec(a, 8)).map((a) => a.map((c) => round(clamp(c, -6, 6)))) : [];
  return {
    v: Math.round(n(d.v, 0, 1e9)), n: Math.round(n(d.n, 0, 1e9)), g: round(n(d.g, 0, 2), 10), l: Math.round(n(d.l, 0, 3)),
    f: Math.round(n(d.f, 0, 15)), s: Math.round(n(d.s, 0, 2)), k: round(n(d.k, 0, 1), 10), t: round(n(d.t, -0.1, 0.1)), d: dents,
  };
}

function normalizeCode(code) {
  if (typeof code !== 'string') return null;
  const c = code.trim().toUpperCase();
  return CODE_RX.test(c) ? c : null;
}

function randomCode(len = 5, rand = Math.random) {
  let s = '';
  for (let i = 0; i < len; i++) s += CODE_ALPHABET[Math.floor(rand() * CODE_ALPHABET.length)];
  return s;
}

class Room {
  constructor(code, { tickRate = 20, maxPlayers = 4, log = () => {}, map = DEFAULT_MAP } = {}) {
    this.code = code;
    this.map = map;                // which map the room drives (the first player's pick)
    this.public = false;           // a quick-match room: anyone looking for a game may be put in it
    this.tickRate = tickRate;
    this.maxPlayers = maxPlayers;
    this.log = log;
    this.players = new Map();
    this.beacons = new Map();      // id -> name of the player who surveyed it
    this.race = null;              // { id, at, racers: Map(player id -> { name, time: undefined | null | s }) }
    this.layout = null;            // the map builder's props here (a share code), for whoever joins
    this.weather = null;           // 'clear' or 'rain', as the last player to change it left it
    this.camps = new Map();        // the people's camps: which -> { id: who lives them out (0: nobody), free, at: last heard }
    this.broken = new Set();       // what has been knocked down here (World keys), for whoever joins
    this.layoutRev = 0;            // how many times the layout has changed
    this.nextId = 1;
    this.madeAt = this.emptySince = Date.now();
    this.onEmpty = null;
  }

  get size() { return this.players.size; }

  /** Whether there is anything in it worth keeping for whoever comes back to it. */
  get worth() { return !!(this.beacons.size || this.broken.size || this.layout || this.race); }

  /** Who had this seat here, or null. */
  seated(seat) { if (typeof seat === 'string' && seat.length > 8) for (const p of this.players.values()) if (p.seat === seat) return p; return null; }

  /** A place in a full room: that of the player longest gone without a word. True if there was one. */
  makeRoom(now = Date.now()) {
    let old = null; for (const p of this.players.values()) if (p.away && now - p.away > SEAT_SPARE && (!old || p.away < old.away)) old = p;
    if (old) this.remove(old); return !!old;
  }

  /** was: the player whose seat it takes (seated). */
  add(player, was = null) {
    if (was) {
      // (the old connection, if the server hasn't noticed it is dead, let go of: it was 45 s before it did, the room full meanwhile or its ghost in the way)
      for (const k of ['id', 'seat', 's', 'dmg', 'lastWarp']) player[k] = was[k];
      if (player.s) player.s = { ...player.s, v: [0, 0, 0] };
      was.room = null; was.ws.terminate?.();
    } else { player.id = this.nextId++; player.seat = crypto.randomBytes(12).toString('hex'); }
    this.players.set(player.id, player);
    this.emptySince = 0;
    this.send(player, {
      t: 'welcome', id: player.id, seat: player.seat, room: this.code, map: this.map, public: this.public ? 1 : 0, tickRate: this.tickRate, maxPlayers: this.maxPlayers, time: Date.now(),
      players: [...this.players.values()].filter((p) => p !== player).map((p) => ({ id: p.id, name: p.name, ...(p.away ? { away: 1 } : {}), ...(p.dmg ? { dmg: p.dmg } : {}), ...(p.voice ? { voice: 1, mic: p.mic ? 1 : 0, mute: p.mute ? 1 : 0 } : {}) })),
      beacons: [...this.beacons.keys()],
      race: this.race ? { id: this.race.id, at: this.race.at, racers: this.racerList() } : null,
      folk: [...this.camps].filter(([, C]) => C.id).map(([c, C]) => [c, C.id, C.free ? 1 : 0]),
      layoutRev: this.layoutRev, ...(this.layout ? { layout: this.layout } : {}),
      ...(this.weather ? { weather: this.weather } : {}),
      ...(this.broken.size ? { broken: [...this.broken] } : {}),
    });
    this.broadcast(was ? { t: 'away', id: player.id, name: player.name, on: 0 } : { t: 'join', id: player.id, name: player.name }, player);
    this.log(`[room ${this.code}] ${player.name} (#${player.id}) ${was ? 'is back' : 'joined'}, ${this.size}/${this.maxPlayers}`);
  }

  /** A player's connection gone: closed properly, or lost (their seat kept a while). */
  lost(player, now = Date.now()) {
    if (this.players.get(player.id) !== player || player.away) return;
    player.away = now; player.voice = player.mic = false; player.driving = false;
    if (player.s) player.s = { ...player.s, v: [0, 0, 0], w: [0, 0, 0] };
    this.broadcast({ t: 'away', id: player.id, name: player.name, on: 1 });
    for (const C of this.camps.values()) if (C.id === player.id) C.free = true;
    this.log(`[room ${this.code}] ${player.name} (#${player.id}) lost the connection`);
  }

  remove(player) {
    if (this.players.get(player.id) !== player) return;
    this.players.delete(player.id);
    if (this.size === 0) this.emptySince = Date.now();
    this.broadcast({ t: 'leave', id: player.id, name: player.name });
    for (const [c, C] of this.camps) if (C.id === player.id) { this.camps.delete(c); this.broadcast({ t: 'folk', k: 'own', c, id: 0, free: 1 }); }
    const me = this.race?.racers.get(player.id);
    if (me && me.time === undefined) { me.time = null; this.checkRace(); }
    this.log(`[room ${this.code}] ${player.name} (#${player.id}) left, ${this.size}/${this.maxPlayers}`);
    if (this.size === 0) this.onEmpty?.();
  }

  handle(player, msg) {
    switch (msg.t) {
      case 'state': {
        player.driving = true;
        const s = this.validate(player, msg.s), now = Date.now();
        if (!s) return;
        player.s = s; player.lastUpdate = now;
        // (for a race: whether it is paused, and when it last got anywhere)
        player.pausedAt = msg.s.idle ? player.pausedAt || now : 0;
        const q = player.stillAt; if (!q || Math.hypot(q[0] - s.p[0], q[2] - s.p[2]) > 4) { player.stillAt = s.p; player.movedAt = now; }
        return;
      }
      case 'beacon': {
        const id = msg.id;
        if (!Number.isInteger(id) || id < 0 || id >= BEACON_COUNT || this.beacons.has(id)) return;
        if (Date.now() - (player.lastBeacon || 0) < 1000) return;              // (they stand kilometres apart)
        player.lastBeacon = Date.now();
        this.beacons.set(id, player.name);
        this.broadcast({ t: 'beacon', id, by: player.name });
        this.log(`[room ${this.code}] ${player.name} surveyed beacon ${id} (${this.beacons.size} found)`);
        return;
      }
      case 'damage': {
        const d = cleanDamage(msg.d);
        if (!d) return;
        player.dmg = d;
        this.broadcast({ t: 'damage', id: player.id, d }, player);
        return;
      }
      case 'brk': {
        const k = msg.k;
        if (typeof k !== 'string' || !BREAK_RX.test(k) || this.broken.has(k) || this.broken.size >= MAX_BROKEN) return;
        this.broken.add(k);
        const d = Array.isArray(msg.d) && msg.d.length === 2 && msg.d.every(isNum) ? msg.d.map((x) => Math.max(-1, Math.min(1, x))) : [0, 1];
        const v = isNum(msg.v) ? Math.max(0, Math.min(MAX_SPEED, msg.v)) : 0;
        this.broadcast({ t: 'brk', k, d, v }, player);
        return;
      }
      case 'chat': {
        const text = cleanStr(msg.text, 160, '');
        if (!text) return;
        const now = Date.now();
        if (now - (player.lastChat || 0) < 500) return;
        player.lastChat = now;
        this.broadcast({ t: 'chat', id: player.id, name: player.name, text });
        return;
      }
      case 'weather': {
        if (msg.w !== 'clear' && msg.w !== 'rain') return;
        const now = Date.now();
        if (now - (player.lastWeather || 0) < 1000) return;
        player.lastWeather = now;
        this.weather = msg.w;
        this.broadcast({ t: 'weather', id: player.id, name: player.name, w: msg.w });          // (to who changed it as well: of two at once, the last is everybody's)
        return;
      }
      case 'layout': {
        if (typeof msg.code !== 'string' || !LAYOUT_RX.test(msg.code)) return;
        const now = Date.now(), known = Number.isInteger(msg.base);
        if (known && msg.base !== this.layoutRev) { this.send(player, { t: 'layout', id: 0, name: '', code: this.layout || '', rev: this.layoutRev, stale: 1 }); return; }
        if (!known && now - (player.lastLayout || 0) < 300) return;
        player.lastLayout = now;
        this.layout = msg.code || null; this.layoutRev++;
        this.broadcast({ t: 'layout', id: player.id, name: player.name, code: msg.code, rev: this.layoutRev }, known ? null : player);
        return;
      }
      case 'had': {
        // (a server started again knows nothing of the room: whoever is back first tells it, while it is new)
        if (this.beacons.size || this.broken.size || Date.now() - this.madeAt > 120000) return;
        for (const id of Array.isArray(msg.beacons) ? msg.beacons.slice(0, 2000) : []) if (Number.isInteger(id) && id >= 0 && id < BEACON_COUNT) this.beacons.set(id, player.name);
        for (const k of Array.isArray(msg.broken) ? msg.broken.slice(0, MAX_BROKEN) : []) if (typeof k === 'string' && BREAK_RX.test(k)) this.broken.add(k);
        return;
      }
      case 'ping':
        this.send(player, { t: 'pong', time: Date.now(), echo: isNum(msg.time) ? msg.time : 0 });
        return;
      case 'voice':
        player.voice = !!msg.on; player.mic = player.voice && !!msg.mic; player.mute = player.mic && !!msg.mute;
        this.broadcast({ t: 'voice', id: player.id, on: player.voice ? 1 : 0, mic: player.mic ? 1 : 0, mute: player.mute ? 1 : 0 }, player);
        return;
      case 'rtc': {
        // a voice connection offer or answer, between two players in the voice chat
        const to = this.players.get(msg.to);
        if (!to || to === player || !player.voice || !to.voice || !msg.d || typeof msg.d !== 'object') return;
        if (JSON.stringify(msg.d).length > MAX_RTC) return;
        this.send(to, { t: 'rtc', from: player.id, d: msg.d });
        return;
      }
      case 'folk':
        this.folk(player, msg);
        return;
      case 'ev':
        this.event(player, msg);
        return;
      default:
    }
  }

  // ---- the people of the world: who lives out which camp of them
  folk(player, msg, now = Date.now()) {
    if (msg.k === 's') {
      // (only of camps that are theirs)
      const l = Array.isArray(msg.l) ? msg.l.slice(0, 16).filter((x) => Array.isArray(x) && this.camps.get(x[0])?.id === player.id) : [];
      if (!l.length || JSON.stringify(l).length > MAX_FOLK) return;
      for (const x of l) this.camps.get(x[0]).at = now;
      const data = JSON.stringify({ t: 'folk', k: 's', by: player.id, l: l.map((x) => tidy(x)) });
      for (const p of this.players.values()) if (p !== player && p.driving) p.ws.send(data);
      return;
    }
    const c = msg.c, C = this.camps.get(c);
    if (typeof c !== 'string' || !CAMP_RX.test(c)) return;
    if (msg.k === 'take') {
      if (C && C.id !== player.id && !C.free && now - C.at < FOLK_QUIET) { this.send(player, { t: 'folk', k: 'own', c, id: C.id, free: 0 }); return; }
      if (!C && this.camps.size >= MAX_CAMPS) return;
      this.camps.set(c, { id: player.id, free: false, at: now });
      this.broadcast({ t: 'folk', k: 'own', c, id: player.id, free: 0 });
    } else if (msg.k === 'drop' && C?.id === player.id) {
      C.free = true;
      this.broadcast({ t: 'folk', k: 'own', c, id: player.id, free: 1 });
    }
  }

  // ---- races
  racerList() { return [...this.race.racers].map(([id, r]) => ({ id, name: r.name })); }

  event(player, msg, now = Date.now()) {
    const r = this.race;
    if (msg.k === 'open') {
      if (r || typeof msg.id !== 'string' || !EVENT_RX.test(msg.id)) return;
      this.race = { id: msg.id, at: now + RACE_LEAD, racers: new Map([[player.id, { name: player.name, time: undefined }]]) };
      this.broadcast({ t: 'ev', k: 'open', id: msg.id, by: player.id, name: player.name, at: this.race.at, racers: this.racerList() });
      this.log(`[room ${this.code}] ${player.name} opened a race: ${msg.id}`);
    } else if (msg.k === 'join') {
      if (!r || now >= r.at || r.racers.has(player.id)) return;
      r.racers.set(player.id, { name: player.name, time: undefined });
      this.broadcast({ t: 'ev', k: 'join', id: r.id, pid: player.id, name: player.name, racers: this.racerList() });
    } else if (msg.k === 'done') {
      const me = r?.racers.get(player.id);
      if (!me || me.time !== undefined) return;
      // (no quicker than the clock here has run since the start, but for what a message may take)
      me.time = isNum(msg.time) && msg.time > 0 && msg.time < 3600 && now >= r.at ? round(Math.max(msg.time, (now - r.at) / 1000 - 5), 100) : null;
      this.broadcast({ t: 'ev', k: 'done', id: r.id, pid: player.id, name: player.name, time: me.time });
      this.checkRace(now);
    }
  }

  /** End the race once every racer is done (or gone), or it has run too long. */
  checkRace(now = Date.now()) {
    const r = this.race;
    if (!r) return;
    // whoever isn't driving any more is out: gone quiet, in the pause menu, or parked. One paused player used to hold the race
    // open for the rest of the room, and in Elimination to outlast it
    if (now > r.at + RACE_GONE) for (const [id, x] of r.racers) {
      if (x.time !== undefined) continue;
      const p = this.players.get(id), since = (t) => now - Math.max(t || 0, r.at);
      if (p && since(p.lastUpdate) < RACE_GONE && !(p.pausedAt && since(p.pausedAt) > RACE_PAUSED) && since(p.movedAt) < RACE_STILL) continue;
      x.time = null; this.broadcast({ t: 'ev', k: 'done', id: r.id, pid: id, name: x.name, time: null });
    }
    const all = [...r.racers.values()].every((x) => x.time !== undefined);
    if (!all && now < r.at + RACE_MAX) return;
    this.race = null;
    this.broadcast({ t: 'ev', k: 'end', id: r.id, results: [...r.racers].map(([id, x]) => ({ id, name: x.name, time: x.time ?? null })) });
  }

  /** A sanitized copy of a state update, or null when it is rejected. */
  validate(player, s) {
    if (!s || typeof s !== 'object') return null;
    if (!vec(s.p, 3) || s.p.some((c) => Math.abs(c) > MAX_COORD)) return null;
    let q = vec(s.q, 4) ? s.q.slice() : [0, 0, 0, 1];
    const ql = Math.hypot(q[0], q[1], q[2], q[3]);
    q = ql > 1e-6 ? q.map((c) => c / ql) : [0, 0, 0, 1];
    let v = vec(s.v, 3) ? s.v.slice() : [0, 0, 0];
    const speed = Math.hypot(v[0], v[1], v[2]);
    if (speed > MAX_SPEED) v = v.map((c) => (c / speed) * MAX_SPEED);
    const w = vec(s.w, 3) ? s.w.map((c) => clamp(c, -20, 20)) : [0, 0, 0];

    const prev = player.s;
    const warp = isNum(s.warp) ? s.warp | 0 : 0;
    if (prev) {
      const d = Math.hypot(s.p[0] - prev.p[0], s.p[1] - prev.p[1], s.p[2] - prev.p[2]);
      const now = Date.now();
      const announced = warp !== prev.warp && now - (player.lastWarp || 0) > WARP_COOLDOWN;
      if (d > MAX_TELEPORT && !announced) {
        this.send(player, { t: 'correction', s: prev });
        return null;
      }
      if (announced) player.lastWarp = now;
    }

    const wh = [];
    if (Array.isArray(s.wh)) {
      for (const x of s.wh.slice(0, 4)) {
        if (!vec(x, 3)) { wh.push([0, 0, 0]); continue; }
        wh.push([round(clamp(x[0], -2, 2)), round(x[1] % (Math.PI * 2), 100), round(clamp(x[2], -1, 1))]);
      }
    }
    while (wh.length < 4) wh.push([0, 0, 0]);

    let winch = null;
    const W = s.winch;
    if (W && typeof W === 'object' && vec(W.a, 3) && vec(W.f, 3) && isNum(W.len)) {
      const to = W.to === 'tree' ? 'tree' : (Number.isInteger(W.to) && this.players.has(W.to) && W.to !== player.id ? W.to : null);
      if (to !== null && W.a.every((c) => Math.abs(c) <= MAX_COORD) && W.f.every((c) => Math.abs(c) < 10)) {
        winch = { to, a: W.a.map((c) => round(c)), f: W.f.map((c) => round(c)), len: round(clamp(W.len, 0, 100)), ten: round(clamp(isNum(W.ten) ? W.ten : 0, 0, 1e6), 1), rate: round(clamp(isNum(W.rate) ? W.rate : 0, -5, 5)) };
      }
    }

    // (when its driver took it, on our clock: as they reckon it, kept within reason and in order)
    let ts = isNum(s.ts) && Math.abs(s.ts - Date.now()) < 30000 ? Math.round(s.ts * 10) / 10 : Date.now();
    if (prev && warp === prev.warp && ts <= prev.ts) ts = prev.ts + 0.1;
    return {
      ts,
      p: s.p.map((c) => round(c)),
      q: q.map((c) => round(c, 10000)),
      v: v.map((c) => round(c)),
      w: w.map((c) => round(c)),
      wh,
      rpm: isNum(s.rpm) ? Math.round(clamp(s.rpm, 0, 9000)) : 800,
      thr: isNum(s.thr) ? round(clamp(s.thr, 0, 1), 100) : 0,
      brk: s.brk ? 1 : 0,
      lights: s.lights ? 1 : 0,
      truck: cleanId(s.truck, prev ? prev.truck : 'ranger'),
      cfg: typeof s.cfg === 'string' && /^[0-9a-z]{1,24}$/.test(s.cfg) ? s.cfg : (prev ? prev.cfg : ''),
      help: s.help ? 1 : 0,
      paint: /^#[0-9a-fA-F]{6}$/.test(s.paint) ? s.paint : (prev ? prev.paint : '#b5532c'),
      ...(typeof s.look === 'string' && LOOK.test(s.look) ? { look: s.look } : {}),
      driver: cleanId(s.driver, ''),
      warp,
      winch,
      load: typeof s.load === 'string' && /^[a-z]{1,12}:[0-9]{1,2}$/.test(s.load) ? s.load : '',
    };
  }

  tick(now = Date.now()) {
    for (const p of [...this.players.values()]) if (p.away && now - p.away > SEAT_KEEP) this.remove(p);
    if (this.race) this.checkRace(now);
    if (this.size === 0) return;
    const players = [];
    for (const p of this.players.values()) if (p.s) players.push({ id: p.id, name: p.name, s: p.s });
    // only to those driving: one still loading the map (it joins first, then loads) has no use for them, and twenty a
    // second piled up for it to work through as it started
    const data = JSON.stringify({ t: 'snapshot', time: Date.now(), players });
    // (nor one whose line can't keep up: the newest will do when it has)
    for (const p of this.players.values()) if (p.driving && !(p.ws.waiting > BACKED)) p.ws.send(data);
  }

  /** A voice frame to relay (binary [1, seq hi, seq lo, audio...]): to everyone else in voice, with who said it. */
  voiceFrame(player, data) {
    if (!player.voice || !player.mic || data.length < 4 || data.length > MAX_VOICE_FRAME || data[0] !== 1) return;
    const out = Buffer.allocUnsafe(data.length + 2);
    out[0] = 1; out.writeUInt16BE(player.id & 0xffff, 1);
    data.copy(out, 3, 1);
    for (const p of this.players.values()) if (p !== player && p.voice) p.ws.send(out);
  }

  send(player, obj) { player.ws.send(JSON.stringify(obj)); }

  broadcast(obj, except = null) {
    const data = JSON.stringify(obj);
    for (const p of this.players.values()) if (p !== except) p.ws.send(data);
  }
}

class Lobby {
  constructor({ tickRate = 20, maxPlayers = 4, log = () => {}, rand = Math.random } = {}) {
    this.tickRate = clamp(tickRate | 0, 1, 60);
    this.maxPlayers = clamp(maxPlayers | 0, 1, 16);
    this.log = log;
    this.rand = rand;
    this.rooms = new Map();
    this.opened = new Map();       // address -> when it opened rooms, of late
    this.timer = null;
    this.sweepTimer = null;
  }

  start() {
    if (this.timer) return;
    this.timer = setInterval(() => { for (const r of this.rooms.values()) r.tick(); }, 1000 / this.tickRate);
    this.timer.unref?.();
    this.sweepTimer = setInterval(() => this.sweep(), 60 * 1000);
    this.sweepTimer.unref?.();
  }

  stop() {
    clearInterval(this.timer); clearInterval(this.sweepTimer);
    this.timer = this.sweepTimer = null;
  }

  /** Drop rooms that have been empty for a while (their beacon progress goes with them). */
  sweep(now = Date.now()) {
    for (const [code, r] of this.rooms) if (r.size === 0 && r.emptySince && now - r.emptySince > EMPTY_ROOM_TTL) this.rooms.delete(code);
    for (const [a, L] of this.opened) if (!L.some((t) => now - t < OPENED_IN)) this.opened.delete(a);
  }

  /** Whether an address may open another room (its first of many keeps the rest of the world out of them no longer). */
  mayOpen(who, now = Date.now()) {
    if (!who) return true;
    const L = (this.opened.get(who) || []).filter((t) => now - t < OPENED_IN); this.opened.set(who, L);
    if (L.length >= MAX_OPENED) return false;
    L.push(now); return true;
  }

  get playerCount() { let n = 0; for (const r of this.rooms.values()) n += r.size; return n; }

  newCode() {
    for (let i = 0; i < 100; i++) {
      const c = randomCode(5, this.rand);
      if (!this.rooms.has(c)) return c;
    }
    return randomCode(8, this.rand);
  }

  /** The room with a code, opened on `map` if it doesn't exist yet, or if nobody is in it (whoever comes back to an
   *  empty room opens it again, on their map: the beacons found and any race were the old map's). */
  room(code, map = DEFAULT_MAP, who = '') {
    let r = this.rooms.get(code);
    if (r && r.size === 0 && r.map !== map) { this.rooms.delete(code); r = null; }
    if (!r) {
      if (this.rooms.size >= MAX_ROOMS) { this.sweep(); if (this.rooms.size >= MAX_ROOMS) return null; }
      if (!this.mayOpen(who)) return null;
      r = new Room(code, { tickRate: this.tickRate, maxPlayers: this.maxPlayers, log: this.log, map });
      this.rooms.set(code, r);
      // (left with nothing in it to come back to, it is gone at once: opened again by its code as it was)
      const R = r; r.onEmpty = () => { if (!R.worth && this.rooms.get(code) === R) this.rooms.delete(code); };
    }
    return r;
  }

  /** A quick match on `map`: the fullest public room there with a seat free, or a new public one. */
  quickRoom(map = DEFAULT_MAP, who = '') {
    let best = null;
    for (const r of this.rooms.values()) {
      if (!r.public || r.map !== map || r.size === 0 || r.size >= r.maxPlayers) continue;
      if (!best || r.size > best.size) best = r;
    }
    if (best) return best;
    const r = this.room(this.newCode(), map, who);
    if (r) r.public = true;
    return r;
  }

  addConnection(ws) {
    const player = { id: 0, ws, name: null, room: null, s: null, lastUpdate: 0, msgWindowStart: Date.now(), msgCount: 0, stateCount: 0 };
    const from = String(ws.req?.headers?.['x-forwarded-for'] || '').split(',')[0].trim() || ws.remoteAddress || '', who = /^(::1|127\.|::ffff:127\.)/.test(from) ? '' : from;
    const send = (obj) => ws.send(JSON.stringify(obj));

    ws.on('message', (data, isBinary) => {
      const now = Date.now();
      if (isBinary) {
        // voice: its own budget (a talking player sends 25 frames a second besides the truck's state)
        if (now - (player.voiceWindow || 0) > 1000) { player.voiceWindow = now; player.voiceCount = 0; }
        if (++player.voiceCount <= MAX_VOICE_RATE && player.room) player.room.voiceFrame(player, data);
        return;
      }
      if (now - player.msgWindowStart > 1000) { player.msgWindowStart = now; player.msgCount = player.stateCount = 0; }
      if (typeof data === 'string' && data.startsWith('{"t":"state"') ? ++player.stateCount > MAX_MSG_RATE : ++player.msgCount > MAX_OTHER_RATE) return;
      let msg;
      try { msg = JSON.parse(data); } catch { return send({ t: 'error', msg: 'bad json' }); }
      if (!msg || typeof msg.t !== 'string') return;
      if (msg.t === 'state' && !player.room) return;

      if (msg.t === 'hello') {
        if (player.room) return;
        const asked = msg.room == null || msg.room === '' ? null : normalizeCode(msg.room);
        if (msg.room != null && msg.room !== '' && !asked) {
          send({ t: 'error', msg: 'That room code is not valid.' });
          return ws.close(1008, 'bad room code');
        }
        const map = typeof msg.map === 'string' && MAP_RX.test(msg.map) ? msg.map : DEFAULT_MAP;
        const room = msg.quick === true && !asked ? this.quickRoom(map, who) : this.room(asked || this.newCode(), map, who);
        const code = room?.code;
        if (!room) { send({ t: 'error', msg: 'The server is busy. Try again later.' }); return ws.close(1013, 'busy'); }
        const was = asked ? room.seated(msg.seat) : null;
        if (!was && room.size >= room.maxPlayers && !room.makeRoom()) {
          send({ t: 'error', msg: `Room ${code} is full (${room.maxPlayers} drivers).` });
          return ws.close(1013, 'room full');
        }
        player.name = cleanStr(msg.name, 20, 'Driver');
        player.room = room;
        room.add(player, was);
        return;
      }
      if (player.room) player.room.handle(player, msg);
    });

    // (1006: not closed but lost, a page left or a game shut says so)
    ws.on('close', (code) => { if (!player.room) return; if (code === 1006) player.room.lost(player); else player.room.remove(player); });
  }
}

module.exports = { Lobby, Room, normalizeCode, randomCode, MAX_SPEED, MAX_TELEPORT, BEACON_COUNT, RACE_LEAD, SEAT_KEEP };
