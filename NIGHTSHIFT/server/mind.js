'use strict';
// The minds of the people in the game: what one of them thinks and answers, from a language model (Claude), for whoever's
// playing on this server. Only here: the key stays on the server, the browser sends who is spoken to and what was said.
//
//   npm install @anthropic-ai/sdk          (an optional dependency: without it, or without a key, the game's own written
//   ANTHROPIC_API_KEY=... node server.js    lines are used and nothing is sent anywhere)
//
//   GET  /api/mind        -> { on, why }
//   POST /api/mind/talk   -> { ml, en, thought, mood, gesture, trust, remember, told, leave, suggest }
//
// config.json: "mind": { "enabled": true, "model": "...", "effort": "low", "perMinute": 14, "perDay": 1500 }
// (every answer costs the owner of the key a little: so many a minute for one address, so many a day for the server)

const os = require('os');
const fs = require('fs');
const path = require('path');
const { WORLD, CAST, PAST, LATER, CHOICES, SCENES } = require('./mind-cast');

const DEFAULTS = { enabled: true, model: 'claude-opus-5-6', effort: 'low', perMinute: 14, perDay: 1500 };
const MOODS = ['calm', 'warm', 'amused', 'wary', 'angry', 'sad', 'afraid', 'proud'];
const GESTURES = ['none', 'nod', 'shake', 'wave', 'namaste', 'point', 'laugh', 'annoyed', 'shock', 'phone'];
const EVENTS = {
  passed: 'You ring the driver, a little after the last job went well.', failed: 'You ring the driver, having heard that a job went wrong.',
  busted: 'You ring the driver, having heard that the police had them.', crash: 'You ring the driver: word is that they have been driving like a lunatic and somebody was knocked down.',
  long: 'You ring the driver just like that: you haven\'t heard from them for a while.', night: 'It is late, you can\'t sleep, and you ring the driver.',
};

const line = { type: 'object', additionalProperties: false, required: ['ml', 'en'], properties: { ml: { type: 'string' }, en: { type: 'string' } } };
const REPLY = {
  type: 'object', additionalProperties: false,
  required: ['thought', 'ml', 'en', 'mood', 'gesture', 'trust', 'remember', 'told', 'leave', 'suggest'],
  properties: {
    thought: { type: 'string', description: 'One line, in English: what goes through your head and what you decide. Never heard.' },
    ml: { type: 'string', description: 'What you say, in Malayalam script. One to three short sentences.' },
    en: { type: 'string', description: 'The same in natural English.' },
    mood: { type: 'string', enum: MOODS },
    gesture: { type: 'string', enum: GESTURES, description: 'What your hands or head do while you say it. Mostly none or nod.' },
    trust: { type: 'integer', enum: [-3, -2, -1, 0, 1, 2, 3], description: 'How this changed what you think of the driver. Mostly 0.' },
    remember: { type: 'string', description: 'One short fact about the driver worth remembering for months, in English. Mostly empty.' },
    told: { type: 'array', items: { type: 'string' }, description: 'Ids of the things under "what may come out now" that you have actually said in ml, this time. Else empty.' },
    leave: { type: 'boolean', description: 'True if you end the talk with this.' },
    suggest: { type: 'array', items: line, description: 'Exactly three different things the driver might say next: one kind, one that digs deeper, one cheeky or hard. Short, spoken.' },
  },
};

const cut = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const num = (v, a, b, d = 0) => (Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : d);

// is there anything to sign in with: a key or token, or a profile of the ant command's
function credentials() {
  if (process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || process.env.ANTHROPIC_PROFILE || process.env.ANTHROPIC_FEDERATION_RULE_ID) return true;
  try { return fs.readdirSync(path.join(os.homedir(), '.config', 'anthropic')).length > 0; } catch { return false; }
}

// someone out of the crowd, by what the game knows of them
function stranger(s) {
  const name = cut(s.name, 24) || 'someone', age = Math.round(num(s.age, 18, 95, 40)), sex = s.sex === 'f' ? 'a woman' : 'a man';
  const temper = num(s.temper, 0, 1, 0.5), chatty = num(s.chatty, 0, 1, 0.5), bold = num(s.bold, 0, 1, 0.5);
  const nature = [temper < 0.2 ? 'short with strangers' : temper > 0.7 ? 'quick to flare up, quick to forgive' : 'even-tempered', chatty > 0.6 ? 'loves to talk' : chatty < 0.25 ? 'says as little as possible' : 'talks when there is something to say', bold > 0.65 ? 'afraid of nobody' : bold < 0.3 ? 'careful, easily worried' : 'sensible'];
  return `You are ${name}, ${sex} of ${age}, ${cut(s.job, 40) || 'from around here'}, met by chance in ${cut(s.at, 40) || 'the street'}${s.town ? ` in ${cut(s.town, 40)}` : ''}. By nature: ${nature.join('; ')}.
You are not part of the crew's story and know nothing about it beyond what everyone has read: masked robbers took thirty-two lakhs from the Kayal bank. You have never met the driver, unless the notes say so. Before you answer, decide for yourself who you are in more detail - where you live, who waits for you at home, what this day has been like, one thing that worries you and one that pleases you - and stay that person. Speak as someone of your age, work and nature does in Kannur: a student, a fisherman, a grandmother, a bank clerk all talk differently.`;
}

function persona(id, b) {
  const c = CAST[id], done = b.done, flags = b.flags;
  const past = Object.keys(PAST).filter((k) => done.includes(k)).map((k) => `- ${PAST[k]}`);
  for (const [k, v] of Object.entries(flags)) { const f = CHOICES[`${k}:${v}`]; if (f && !f.not.includes(id)) past.push(`- ${f.say}`); }
  const now = (LATER[id] || []).filter(([k]) => done.includes(k)).pop();
  return `You are ${c.name}, ${c.age}, ${c.job}.
Life: ${c.who}
How you talk: ${c.voice}
What you want: ${c.wants}
What you hide: ${c.hides}
The others: ${c.ties}
${now ? `How things stand with you now, whatever is said above: ${now[1]}\n` : ''}
What has happened so far (you know of it what this person would know):
${past.length ? past.join('\n') : '- Nothing yet: the driver is new to you.'}`;
}

function scene(id) {
  const s = SCENES[id]; if (!s) return '';
  return `\n\nTHIS TALK\n${s.about}\nWhat may come out now (put its id in "told" when, and only when, you have said it in ml):\n${Object.entries(s.tells).map(([k, v]) => `- ${k}: ${v}`).join('\n')}`;
}

// what the browser sent, made safe: known ids, short strings, few of them
function clean(q) {
  const b = { mode: ['talk', 'call'].includes(q.mode) ? q.mode : 'talk' };
  b.who = Object.hasOwn(CAST, q.who) ? q.who : q.who === 'street' && q.street && typeof q.street === 'object' ? 'street' : null;
  if (!b.who) return null;
  b.street = b.who === 'street' ? q.street : null;
  b.scene = Object.hasOwn(SCENES, q.scene) && SCENES[q.scene].who === b.who ? q.scene : null;
  b.done = (Array.isArray(q.done) ? q.done : []).filter((k) => Object.hasOwn(PAST, k)).slice(0, 40);
  b.flags = {}; for (const [k, v] of Object.entries(q.flags && typeof q.flags === 'object' ? q.flags : {})) if (Object.hasOwn(CHOICES, `${k}:${v}`)) b.flags[k] = v;
  b.say = cut(q.say, 300); b.event = Object.hasOwn(EVENTS, q.event) ? q.event : null;
  b.trust = Math.round(num(q.trust, -100, 100));
  b.notes = (Array.isArray(q.notes) ? q.notes : []).slice(-14).map((n) => cut(n, 160)).filter(Boolean);
  b.history = (Array.isArray(q.history) ? q.history : []).slice(-14).map((h) => ({ you: cut(h?.you, 300), ml: cut(h?.ml, 400) }));
  b.hour = num(q.hour, 0, 24, 12); b.rain = num(q.rain, 0, 1); b.heat = !!q.heat; b.armed = !!q.armed; b.place = cut(q.place, 40);
  return b;
}

const feel = (t) => (t > 60 ? 'you would trust them with your life' : t > 30 ? 'you like and trust them' : t > 8 ? 'you are warming to them' : t > -8 ? 'you haven\'t made up your mind about them' : t > -30 ? 'you don\'t much trust them' : 'you want nothing to do with them');
const clock = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;

// the turns of the talk so far, and this one with how things stand: what changes from line to line goes last, so that all
// before it is read from the cache
function turns(b) {
  const M = [];
  for (const h of b.history) { M.push({ role: 'user', content: h.you || '(says nothing, waits)' }); M.push({ role: 'assistant', content: h.ml || '...' }); }
  const now = [`It is ${clock(b.hour)}${b.rain > 0.3 ? ', raining' : ''}${b.place ? `, at ${b.place}` : ''}.`, b.mode === 'call' ? 'You are on the phone.' : 'You are face to face.', `What you feel about the driver: ${feel(b.trust)}.`];
  if (b.heat) now.push('The police are after the driver at this very moment; you can hear the sirens.');
  if (b.armed) now.push('The driver has a gun in the hand.');
  if (b.notes.length) now.push(`What you remember about the driver: ${b.notes.join(' | ')}`);
  if (b.event) now.push(EVENTS[b.event]);
  const said = b.say || (b.event ? 'You speak first.' : b.history.length ? '(says nothing, waits)' : '(comes up to you)');
  M.push({ role: 'user', content: [{ type: 'text', text: `<now>\n${now.join('\n')}\n</now>` }, { type: 'text', text: said }] });
  return M;
}

// what came back, checked before it goes to anybody's screen
function checked(r, b) {
  const ml = cut(r.ml, 420), en = cut(r.en, 420);
  if (!/[\u0d00-\u0d7f]/.test(ml) || !en) return null;
  const tells = b.scene ? Object.keys(SCENES[b.scene].tells) : [];
  return {
    ml, en, thought: cut(r.thought, 240), mood: MOODS.includes(r.mood) ? r.mood : 'calm', gesture: GESTURES.includes(r.gesture) ? r.gesture : 'none',
    trust: Math.round(num(r.trust, -3, 3)), remember: cut(r.remember, 160), told: (Array.isArray(r.told) ? r.told : []).filter((k) => tells.includes(k)), leave: !!r.leave,
    suggest: (Array.isArray(r.suggest) ? r.suggest : []).slice(0, 3).map((s) => ({ ml: cut(s?.ml, 140), en: cut(s?.en, 140) })).filter((s) => s.ml),
  };
}

function createMind(conf = {}, log = () => {}) {
  const C = { ...DEFAULTS, ...conf };
  if (process.env.NIGHTSHIFT_MIND_MODEL) C.model = process.env.NIGHTSHIFT_MIND_MODEL;
  let client = null, Sdk = null, why = C.enabled === false ? 'off in config.json' : null, offTill = 0;
  const day = { at: '', n: 0, in: 0, out: 0, cached: 0 }, seen = new Map();
  const ready = why ? Promise.resolve() : (async () => {
    if (!credentials()) { why = 'no key'; return; }
    try { Sdk = (await import('@anthropic-ai/sdk')).default; client = new Sdk({ timeout: 25000, maxRetries: 1 }); } catch (e) { why = e?.code === 'ERR_MODULE_NOT_FOUND' ? 'the SDK is not installed (npm install @anthropic-ai/sdk)' : 'the SDK would not start'; }
  })();

  // so many a minute for one address, so many a day in all
  function allowed(ip) {
    const now = Date.now(), d = new Date().toISOString().slice(0, 10);
    if (day.at !== d) Object.assign(day, { at: d, n: 0, in: 0, out: 0, cached: 0 });
    if (day.n >= C.perDay) return 'enough for today';
    const L = (seen.get(ip) || []).filter((t) => now - t < 60000);
    if (L.length >= C.perMinute) return 'too fast';
    L.push(now); seen.set(ip, L); if (seen.size > 500) for (const [k, v] of seen) if (now - v[v.length - 1] > 60000) seen.delete(k);
    day.n++; return null;
  }

  async function answer(b) {
    const who = b.who === 'street' ? stranger(b.street) : persona(b.who, b) + scene(b.scene);
    const res = await client.beta.messages.create({
      model: C.model, max_tokens: 4000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      output_config: { effort: C.effort, format: { type: 'json_schema', schema: REPLY } },
      system: [{ type: 'text', text: WORLD, cache_control: { type: 'ephemeral' } }, { type: 'text', text: who, cache_control: { type: 'ephemeral' } }],
      messages: turns(b),
    });
    const u = res.usage || {}; day.in += u.input_tokens || 0; day.out += u.output_tokens || 0; day.cached += u.cache_read_input_tokens || 0;
    if (res.stop_reason !== 'end_turn') { log(`mind: no answer (${res.stop_reason})`); return null; }
    const text = res.content.filter((c) => c.type === 'text').map((c) => c.text).join('');
    try { return checked(JSON.parse(text), b); } catch { return null; }
  }

  const status = async () => { await ready; return { on: !why && Date.now() > offTill, why: why || (Date.now() > offTill ? null : 'resting') }; };

  // POST /api/mind/talk. -> [http status, body]
  async function talk(q, ip) {
    await ready;
    if (why) return [503, { ok: false, error: why }];
    if (Date.now() < offTill) return [503, { ok: false, error: 'resting' }];
    const b = clean(q || {}); if (!b) return [400, { ok: false, error: 'who?' }];
    const no = allowed(ip); if (no) return [429, { ok: false, error: no }];
    try {
      const r = await answer(b);
      return r ? [200, { ok: true, ...r }] : [502, { ok: false, error: 'no answer' }];
    } catch (e) {
      // (the message can hold what was asked: the kind and the status are enough for the log)
      if (e instanceof Sdk.AuthenticationError || e instanceof Sdk.PermissionDeniedError) { why = 'the key was refused'; log('mind: the API key was refused; the game goes on with its own lines'); return [503, { ok: false, error: why }]; }
      if (e instanceof Sdk.RateLimitError) { offTill = Date.now() + 20000; return [503, { ok: false, error: 'resting' }]; }
      if (e instanceof Sdk.APIConnectionError) { offTill = Date.now() + 15000; log('mind: the API could not be reached'); return [503, { ok: false, error: 'resting' }]; }
      if (e instanceof Sdk.APIError) { offTill = Date.now() + 10000; log(`mind: API error ${e.status}`); return [502, { ok: false, error: 'no answer' }]; }
      throw e;
    }
  }
  return { ready, status, talk, day, model: C.model };
}

module.exports = { createMind, clean, checked, turns, persona, stranger, REPLY };
