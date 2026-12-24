// The minds' server (server/mind.js) against a stand-in for the API: what's sent, what's let through, the limits, what
// happens when the key is refused, the API is down or there's no key. No browser, no key, nothing spent.
//   node tools/dev/mind.mjs
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { mock } from './mindmock.mjs';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0; const t = (name, ok, more = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + JSON.stringify(more)}`); };
async function server(port, env) {
  const E = { ...process.env, PORT: port, HOME: '/nonexistent', ...env }; for (const k of ['ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_PROFILE', 'HTTPS_PROXY', 'HTTP_PROXY', 'NODE_USE_ENV_PROXY', ...(env.ANTHROPIC_API_KEY ? [] : ['ANTHROPIC_API_KEY'])]) delete E[k];
  const p = spawn('node', ['server.js', '--no-https'], { cwd: ROOT, env: E, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${port}/api/health`); break; } catch { await sleep(100); } }
  const say = async (body, h = {}) => { const r = await fetch(`http://localhost:${port}/api/mind/talk`, { method: 'POST', headers: { 'content-type': 'application/json', origin: `http://localhost:${port}`, ...h }, body: typeof body === 'string' ? body : JSON.stringify(body) }); return [r.status, await r.json().catch(() => null)]; };
  return { say, on: async () => (await fetch(`http://localhost:${port}/api/mind`)).json(), stop: () => p.kill() };
}
const M = await mock(4610), key = { ANTHROPIC_API_KEY: 'test', ANTHROPIC_BASE_URL: 'http://localhost:4610' };
let A = await server(4611, key);
t('it is on with a key', (await A.on()).on === true);
let [c, r] = await A.say({ who: 'leena', say: 'സുഖമാണോ?', done: ['kl_prologue', 'made_up'], trust: 40, notes: ['Drives well'], history: [{ you: 'ഹായ്', ml: 'ആ, ഡ്രൈവർ.' }], hour: 21.5, rain: 0.6, heat: true });
t('an answer in Malayalam', c === 200 && /[\u0d00-\u0d7f]/.test(r.ml) && r.en && r.suggest.length === 3, [c, r]);
let q = M.calls.at(-1), sys = q.system.map((s) => s.text).join('\n'), last = q.messages.at(-1).content.map((x) => x.text).join('\n');
t('who she is, and what has happened', /Leena/.test(sys) && /Kayal Job/.test(sys) && !/made_up/.test(sys), sys.slice(0, 200));
t('how things stand is in the last turn, not in what is cached', /21:30/.test(last) && /raining/.test(last) && /sirens/.test(last) && /Drives well/.test(last) && !/21:30/.test(sys), last);
t('the talk so far', q.messages.length === 3 && q.messages[1].role === 'assistant');
t('nothing the API would refuse', M.bad.length === 0, M.bad);
t('both halves of what stays the same are cached', q.system.every((s) => s.cache_control?.type === 'ephemeral'));
await A.say({ who: 'babu', scene: 'photo_babu', say: 'ഉണ്ണി എവിടെ?', done: [] }); q = M.calls.at(-1); t('a story talk tells what may come out', /forty days/.test(q.system[1].text) && /THIS TALK/.test(q.system[1].text));
await A.say({ who: 'leena', scene: 'photo_babu', say: 'x' }); t('one cannot be asked for another\'s secret', !/THIS TALK/.test(M.calls.at(-1).system[1].text));
M.say = () => ({ told: ['unni', 'nonsense'] }); [c, r] = await A.say({ who: 'babu', scene: 'photo_babu', say: 'y' }); t('only what the talk holds can have been told', r.told.join() === 'unni', r.told);
M.say = () => ({ ml: '<img src=x onerror=alert(1)> ശരി' }); [c, r] = await A.say({ who: 'babu', say: 'y' }); t('no markup gets through', c === 200 && !/[<>]/.test(r.ml), r);
M.say = () => ({ ml: 'English only' }); [c] = await A.say({ who: 'babu', say: 'y' }); t('not Malayalam: no answer', c === 502, c);
M.say = null; M.stop = 'refusal'; [c] = await A.say({ who: 'babu', say: 'y' }); t('the model declines: no answer', c === 502, c); M.stop = null;
[c, r] = await A.say({ who: 'street', street: { name: 'Sreeja', age: 9, sex: 'f', job: 'nurse', temper: 0.9 }, say: 'hello' }); q = M.calls.at(-1); t('a stranger is somebody, and grown up', c === 200 && /Sreeja, a woman of 18, nurse/.test(q.system[1].text), q.system[1].text.slice(0, 120));
t('an unknown name is refused', (await A.say({ who: 'nobody', say: 'x' }))[0] === 400); t('another site is refused', (await A.say({ who: 'babu' }, { origin: 'http://evil.example' }))[0] === 403);
t('nonsense is refused', (await A.say('{'))[0] === 400); t('too much is refused', (await A.say({ who: 'babu', say: 'x'.repeat(40000) }))[0] === 413);
let n = 0; for (let i = 0; i < 20; i++) if ((await A.say({ who: 'babu', say: 'z' }))[0] === 429) n++; t('so many a minute and no more', n >= 9, n); A.stop();
A = await server(4615, { ...key, RENDER: 'true' }); let two = 0; for (let i = 0; i < 24; i++) if ((await A.say({ who: 'babu', say: 'z' }, { 'x-forwarded-for': `10.0.0.${i % 2}, 1.1.1.1` }))[0] === 200) two++; t('behind a proxy each player has their own share', two === 24, two); A.stop();
A = await server(4616, key); two = 0; for (let i = 0; i < 24; i++) if ((await A.say({ who: 'babu', say: 'z' }, { 'x-forwarded-for': `10.0.0.${i}` }))[0] === 200) two++; t('and not behind one, nobody gets more by saying so', two === 14, two); A.stop();
M.status = 401; A = await server(4612, key); t('a refused key: off, once and for all', (await A.say({ who: 'babu', say: 'x' }))[0] === 503 && (await A.on()).on === false); const k = M.calls.length; await A.say({ who: 'babu', say: 'x' }); t('and not asked again', M.calls.length === k); A.stop();
M.status = 500; A = await server(4613, key); t('the API in trouble: a rest', (await A.say({ who: 'babu', say: 'x' }))[0] === 502 && (await A.on()).why === 'resting'); A.stop(); M.close();
A = await server(4614, {}); r = await A.on(); t('no key: off, and says why', r.on === false && r.why === 'no key', r); t('and nothing is sent', (await A.say({ who: 'babu', say: 'x' }))[0] === 503); A.stop();
console.log(fails ? `${fails} failed` : 'all well'); process.exit(fails ? 1 : 0);
