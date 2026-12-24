// A stand-in for the language model's API, for the tests: takes what the game's server sends it, checks it's what the API
// takes, and answers as somebody in the game might. Costs nothing, needs no key.
//   import { mock } from './mindmock.mjs'; const M = await mock(PORT, { say: (request) => ({...} | null) });
//   start the server with ANTHROPIC_BASE_URL=http://localhost:PORT ANTHROPIC_API_KEY=test
import http from 'node:http';
const ok = (c, why, bad) => { if (!c) bad.push(why); };
export function mock(port, { say = null, status = 200, delay = 0 } = {}) {
  const S = { calls: [], bad: [], status, delay, say };
  const srv = http.createServer((req, res) => {
    let body = ''; req.on('data', (d) => { body += d; }); req.on('end', async () => {
      const q = JSON.parse(body || '{}'), bad = []; S.calls.push(q);
      ok(req.method === 'POST' && req.url.startsWith('/v1/messages'), `asked for ${req.url}`, bad); ok(q.model, 'no model', bad); ok(q.max_tokens > 1000, 'max_tokens', bad);
      ok(!('temperature' in q) && !('thinking' in q && q.thinking?.type === 'disabled') && !q.tool_choice, 'a parameter the model refuses', bad);
      ok(q.messages?.[0]?.role === 'user' && q.messages.at(-1).role === 'user', 'turns', bad); ok(q.messages?.every((m) => (typeof m.content === 'string' ? m.content.trim() : m.content.length)), 'an empty turn', bad);
      ok(q.output_config?.format?.type === 'json_schema', 'no schema', bad); ok(/server-side-fallback-2026-07-01/.test(req.headers['anthropic-beta'] || ''), 'no fallback header', bad);
      S.bad.push(...bad); if (S.delay) await new Promise((r) => setTimeout(r, S.delay));
      if (S.status !== 200) { res.writeHead(S.status, { 'content-type': 'application/json' }); res.end(JSON.stringify({ type: 'error', error: { type: 'mock', message: 'mock' } })); return; }
      const last = q.messages.at(-1).content, you = Array.isArray(last) ? last.at(-1).text : last;
      const r = { thought: 'The driver again.', ml: `ശരി, കേട്ടു. (${q.messages.length})`, en: `Right, I heard you. (${q.messages.length})`, mood: 'calm', gesture: 'nod', trust: 1, remember: '', told: [], leave: false,
        suggest: [{ ml: 'സുഖമാണോ?', en: 'Are you well?' }, { ml: 'ആരാ അത് ചെയ്തത്?', en: 'Who did it?' }, { ml: 'വെറുതെ പറയല്ലേ.', en: 'Come off it.' }], ...(S.say?.(q, you) || {}) };
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ id: 'msg_mock', type: 'message', role: 'assistant', model: q.model, content: [{ type: 'text', text: JSON.stringify(r) }], stop_reason: S.stop || 'end_turn', stop_sequence: null, usage: { input_tokens: 100, output_tokens: 50, cache_read_input_tokens: 0 } }));
    });
  });
  return new Promise((r) => srv.listen(port, () => r(Object.assign(S, { close: () => srv.close() }))));
}
