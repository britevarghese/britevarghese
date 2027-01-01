// No class keeps something under the name of one of its own methods: the method is gone from then on ("is not a function"). It happened twice: V, the voice chat's key,
// did nothing but an error in every room (ui/VoicePanel.js key), and the garage's cars went black (ui/GaragePreview.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const SRC = new URL('../src/', import.meta.url);
/** The source without its comments, strings and patterns (each as long as it was, blank), so that its braces can be counted. */
function bare(s) {
  let out = '', i = 0; const deep = []; const blank = (t) => t.replace(/[^\n]/g, ' ');
  while (i < s.length) {
    const c = s[i], two = s.slice(i, i + 2); let m;
    if (two === '//') { const e = s.indexOf('\n', i); const j = e < 0 ? s.length : e; out += blank(s.slice(i, j)); i = j; } else if (two === '/*') { const j = s.indexOf('*/', i) + 2; out += blank(s.slice(i, j)); i = j; }
    else if (c === "'" || c === '"') { let j = i + 1; while (s[j] !== c) j += s[j] === '\\' ? 2 : 1; out += blank(s.slice(i, j + 1)); i = j + 1; }
    else if (c === '`' || (c === '}' && deep.at(-1) === 0)) { if (c === '}') deep.pop(); let j = i + 1; while (j < s.length && s[j] !== '`' && s.slice(j, j + 2) !== '${') j += s[j] === '\\' ? 2 : 1; out += blank(s.slice(i, j)); if (s[j] === '`') { out += ' '; i = j + 1; } else { out += '  '; deep.push(0); i = j + 2; } }
    else if (c === '/' && /(^|[=(,:;!&|?{}\[\n>]|return|=>)\s*$/.test(out.slice(-40)) && (m = /^\/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n[])+\/[a-z]*/.exec(s.slice(i, i + 600)))) { out += blank(m[0]); i += m[0].length; }
    else { if (deep.length && c === '{') deep[deep.length - 1]++; if (deep.length && c === '}') deep[deep.length - 1]--; out += c; i++; }
  }
  return out;
}
/** [class, name] of everything kept under a method's name. */
export function clashes(src) {
  const s = bare(src), bad = [];
  for (const m of s.matchAll(/\bclass\s+([A-Za-z_$][\w$]*)[^{]*\{/g)) {
    let d = 1, i = m.index + m[0].length; const at = i, top = []; for (; i < s.length && d; i++) { if (s[i] === '{') { if (d === 1) top.push(i); d++; } else if (s[i] === '}') d--; }
    const body = s.slice(at, i - 1), methods = new Set(); for (const t of top) { const head = /(?:^|[;}\n])\s*(?:async\s+)?\*?\s*([A-Za-z_$][\w$]*)\s*\((?:[^(){}]|\([^()]*\)|\{[^{}]*\})*\)\s*$/.exec(s.slice(Math.max(at, t - 600), t)); if (head && !/^(if|for|while|switch|catch|function|constructor)$/.test(head[1])) methods.add(head[1]); }
    for (const k of new Set([...body.matchAll(/\bthis\.([A-Za-z_$][\w$]*)\s*(?:\|\||&&|\?\?|[-+*/])?=(?![=>])/g)].map((x) => x[1]))) if (methods.has(k) && !body.includes(`this.${k} = this.${k}.bind(`)) bad.push([m[1], k]);
  }
  return bad;
}

test('nothing kept under the name of a method, in any class of the game', () => {
  assert.deepEqual(clashes('class A { key() { return `${1}}`; } /* { */ b() { this.key = "}"; } }'), [['A', 'key']]); assert.deepEqual(clashes('class A { key() {} b() { if (this.key === 1) this.keys = /[{]/; } } class B { c() { this.key = 1; } }'), []);
  const all = [], walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const u = new URL(e.name + (e.isDirectory() ? '/' : ''), d); if (e.isDirectory()) walk(u); else if (e.name.endsWith('.js')) for (const [c, k] of clashes(fs.readFileSync(u, 'utf8'))) all.push(`${u.href.split('/src/')[1]}: ${c}.${k}`); } };
  walk(SRC); assert.deepEqual(all, []);
});
