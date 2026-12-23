#!/usr/bin/env python3
"""Trains the "mind" of the game's people: what they say to each other and to you, by who they are.

A small transformer that writes one word after another. It first reads who is talking (each one's age, sex, work and temper,
the hour, the rain, where they stand), then itself picks what to talk about and says both sides, with what the hands do. It
learns from conversations made out of talk.txt, a few hundred thousand of them, none from real people.

  python talk.py show [N]           N conversations from the script
  python talk.py train [--steps N]  -> out/talk.npz, out/talk.json (the words)
  python talk.py say [N]            N conversations from the trained model
  python talk.py check              how often it repeats, how often it goes off the script, what each age talks about
"""
import json, os, random, re, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.environ.get('BRAIN_OUT', os.path.join(HERE, 'out')); os.makedirs(OUT, exist_ok=True)

BANDS = 'yamo'; band = lambda age: 'y' if age < 28 else 'a' if age < 45 else 'm' if age < 63 else 'o'
JOBS = {'M': ['auto driver', 'fisherman', 'mason', 'weaver', 'electrician', 'bus conductor', 'tailor', 'carpenter', 'coconut climber', 'cook', 'postman', 'painter', 'lorry driver', 'clerk at the bank', 'school teacher', 'farmer', 'plumber', 'goldsmith', 'pharmacist', 'mechanic'],
        'f': ['nurse', 'school teacher', 'tailor', 'weaver', 'clerk at the bank', 'doctor', 'shopkeeper', 'cook', 'civil engineer', 'lawyer', 'farmer', 'pharmacist', 'health worker', 'accountant', 'bus conductor', 'baker', 'software engineer', 'postwoman']}
KINDS = ['meet', 'tea', 'bus', 'watch', 'you']; TIMES = ['morning', 'day', 'evening', 'night']

# ------------------------------------------------------------------------------------------------ the script
def alts(s):
    out = []
    for a in s.split(' / '):
        a = a.strip(); m = re.match(r'\[([^\]]+)\]\s*', a); tags = m.group(1) if m else ''; out.append((tags, a[m.end():] if m else a))
    return out
def read():
    T, jobs, you, quick, cur = [], {}, {}, {}, None
    for ln in open(os.path.join(HERE, 'talk.txt')):
        ln = ln.rstrip('\n')
        if not ln.strip() or ln.startswith('#'): continue
        if ln.startswith('=='):
            h = [x.strip() for x in ln[2:].split('|')]; name = h[0]
            if name.startswith('job:'): cur = ('job', name[4:]); continue
            if name in ('you', 'quick'): cur = (name,); continue
            f = {}
            for x in h[1:]:
                for q in re.finditer(r'(\w+)=(\S+)', x): f[q.group(1)] = q.group(2).split(',')
            T.append(dict(name=name, A=f.get('A', list(BANDS)), B=f.get('B', list(BANDS)), kind=f.get('kind', ['meet', 'tea', 'bus']), time=f.get('time', TIMES), rain='rain' in f, w=float(f.get('w', ['1'])[0]), turns=[])); cur = ('topic',); continue
        if cur[0] == 'topic': T[-1]['turns'].append(alts(ln[2:]))
        elif cur[0] == 'job': jobs[cur[1]] = alts(ln[2:])
        else: k, rest = ln.split(' ', 1); (you if cur[0] == 'you' else quick)[k] = alts(rest)
    return T, jobs, you, quick
TOPICS, JOBTALK, YOU, QUICK = read()

def fits(tags, s, o, before=()):
    if not tags: return True
    m = re.search(r'@(\d)\.(\d+)', tags)
    if m:
        if str(before[int(m.group(1)) - 1]) not in m.group(2): return False
        tags = tags[:m.start()] + tags[m.end():]
    d = [c for c in tags if c.isdigit()]
    if d and str(before[-1]) not in d: return False
    tags = ''.join(c for c in tags if not c.isdigit())
    if tags.startswith('>'): return all(c == o['sex'] if c in 'fM' else c == o['b'] for c in tags[1:])
    ages = [c for c in tags if c in BANDS]; sx = [c for c in tags if c in 'fM']
    return (not ages or s['b'] in ages) and (not sx or s['sex'] in sx)
def choose(R, L, s, o, before=()):
    ok = [(i, t, a) for i, (t, a) in enumerate(L) if fits(t, s, o, before)]
    if not ok: return None
    i, _, a = R.choices(ok, [2 if t else 1 for _, t, _ in ok])[0]; return i + 1, a
def pick(R, L, s, o): c = choose(R, L, s, o); return c and c[1]
def call(R, s, o, V):
    """what s calls o: by age and closeness, as people do here"""
    if R.random() < (0.45 if o['b'] in 'mo' and s['b'] in 'ya' else 0.75): return ''
    k = 'call' + s['b'] + s['sex'] + str(id(s)); V[k] = V.get(k) or how(R, s, o); return V[k]
def how(R, s, o):
    gap = 'yamo'.index(o['b']) - 'yamo'.index(s['b']); f = o['sex'] == 'f'
    if o['b'] == 'o' and gap > 0: return R.choice([', aunty', ', chechi', ', ammachi']) if f else R.choice([', uncle', ', chetta'])
    if gap > 0: return ', chechi' if f else ', chetta'
    if gap < 0 and s['b'] in 'mo': return ', child' if R.random() < .4 else ', mole' if f else ', mone'
    if s['b'] == 'y' and not f and s['sex'] == 'M': return R.choice([', bro', ', da', ', machane'])
    return ''
def fill(R, a, s, o, V):
    a = re.sub(r'\{u\}', lambda m: call(R, s, o, V), a); a = re.sub(r'\{(job|jobyou)\}', lambda m: pick(R, JOBTALK[s['job']], s, o), a)
    a = re.sub(r'\(([^()]*\|[^()]*)\)', lambda m: ('man' if s['sex'] == 'M' else 'woman') if m.group(1) in ('man|body', 'man|person') else R.choice(m.group(1).split('|')), a)
    def var(m):
        k = m.group(1)
        if m.group(2): V[k.lower()] = R.choice(m.group(2)[1:].split('|'))
        v = V[k.lower()]; return v[0].upper() + v[1:] if k.isupper() else v
    return re.sub(r'<(\w)((?:\|?:?[^<>]*)?)>', var, a)
def one(R, age=None, sex=None):
    a = age if age is not None else R.choice([R.randint(18, 27), R.randint(28, 44), R.randint(45, 62), R.randint(63, 85)]); s = sex or ('M' if R.random() < .6 else 'f'); b = band(a)
    job = 'stall' if 27 <= a < 66 and R.random() < .05 else 'retired' if a > 63 else 'student' if a < 23 else R.choice(JOBS[s]); return dict(age=a, sex=s, b=b, job=job, temper=R.choices(['plain', 'rude', 'warm'], [.45, .16, .39])[0])
def scene(R): return dict(kind=R.choices(KINDS[:4], [.42, .26, .2, .12])[0], time=R.choice(TIMES), rain=R.random() < .2)
def usable(t, S, a, b): return S['kind'] in t['kind'] and S['time'] in t['time'] and (not t['rain'] or S['rain']) and a['b'] in t['A'] and b['b'] in t['B']
def talk(R, S=None, a=None, b=None):
    """(topic, [(who, line)...]) of two people, from the script"""
    S = S or scene(R); a, b = a or one(R), b or one(R)
    for _ in range(60):
        L = [t for t in TOPICS if usable(t, S, a, b)]; t = R.choices(L, [t['w'] * (4 if len(t['A']) < 4 and len(t['A']) + len(t['B']) < 6 else 1) for t in L])[0]; V, out, said = {}, [], []
        for i, L in enumerate(t['turns']):
            s, o = (a, b) if i % 2 == 0 else (b, a); l = choose(R, L, s, o, said)
            if l is None: break
            said.append(l[0]); out.append((i % 2, fill(R, l[1], s, o, V)))
        else: return S, a, b, t['name'], out
        if S['kind'] == 'watch': a = one(R); b = one(R)
    return talk(R)
ASK = ['hello', 'who', 'place', 'life', 'news', 'bye']
def toyou(R, p=None, S=None):
    """what someone answers the player, question by question"""
    S = S or scene(R); S = dict(S, kind='you', at=S['kind'] if S['kind'] in ('tea', 'bus') else 'meet'); p = p or one(R); out = []; o = dict(b='a', sex='M'); met = R.random() < .2; p = dict(p, met=met)
    for q in [x for x in ASK if x in ('hello', 'bye') or R.random() < .8]:
        rude = p['temper'] == 'rude'; keys = [q + ':rude'] if rude else [q]
        if q == 'hello' and not rude: keys = ['hello:met'] if met else ['hello:rain'] if S['rain'] else ['hello:' + S['at']] if S['at'] != 'meet' and R.random() < .6 else R.choice([['hello'], ['hello:' + S['time']]])
        out.append((q, fill(R, pick(R, YOU[keys[0]], p, o), p, o, {})))
    return S, p, out

# ------------------------------------------------------------------------------------------------ words
WORD = re.compile(r"\*\w+\*|@\w+|[A-Za-z]+(?:'[a-z]+)?|\d+|[.,!?]")
SPECIAL = ['<pad>', '<A>', '<B>', '<end>'] + [f'<{p}:{x}>' for p in 'AB' for x in ['y', 'a', 'm', 'o', 'f', 'M', 'plain', 'rude', 'warm']] + [f'<{k}>' for k in KINDS + TIMES + ['rain', 'dry', 'met', 'new']] + [f'<ask:{q}>' for q in ASK] + [f'<job:{j}>' for j in sorted(set(JOBS['M'] + JOBS['f'] + ['student', 'retired', 'stall']))] + [f'<t:{t["name"]}>' for t in TOPICS]
def words(line):
    """in small letters, a capital marked only where it isn't the start of a sentence"""
    W = WORD.findall(line); out = []; start = True
    for w in W:
        if w[0] == '*' or w[0] == '@': out.append(w); start = start and w[0] == '*'; continue
        if w in '.!?': out.append(w); start = True; continue
        if w == ',': out.append(w); continue
        out.append(w[0].lower() + w[1:] if start and w != 'I' and not w.startswith("I'") and w not in NAMES else w); start = False
    return out
NAMES = set('Thalassery Payyanur Iritty Kannur Monday Tuesday Wednesday Thursday Friday Saturday Sunday January May August June March Mathi Dubai Doha Muscat Sharjah Qatar Kochi Bangalore Kollam Coorg Mangalore Kozhikode Tamil Nadu Paithalmala Onam Vishu Eid Christmas Bullet Amma Gulf God Namaskaram EMI'.split())
def text(W):
    s = ''; start = True
    for w in W:
        if w[0] == '*': continue
        if w in '.,!?': s += w; start = start or w in '.!?'; continue
        s += (' ' if s else '') + (w[0].upper() + w[1:] if start and w[0] != '@' else w); start = False
    return s
def who(p, X): return [f'<{X}:{X2}>' for X2 in (p['b'], p['sex'], p['temper'])] + [f'<job:{p["job"]}>']
def enc_talk(S, a, b, topic, lines): return [f'<{S["kind"]}>', f'<{S["time"]}>', '<rain>' if S['rain'] else '<dry>'] + who(a, 'A') + who(b, 'B') + [f'<t:{topic}>'] + [q for i, l in lines for q in ['<A>' if i == 0 else '<B>'] + words(l)] + ['<end>']
def enc_you(S, p, lines): return ['<you>', f'<{S["at"]}>', f'<{S["time"]}>', '<rain>' if S['rain'] else '<dry>', '<met>' if p['met'] else '<new>'] + who(p, 'B') + [q for k, l in lines for q in [f'<ask:{k}>', '<B>'] + words(l)] + ['<end>']
CTX = 112
def vocab():
    V = {}; src = [a for t in TOPICS for L in t['turns'] for _, a in L] + [a for D in (JOBTALK, YOU, QUICK) for L in D.values() for _, a in L]; R = random.Random(1)
    for a in src:                                                            # (every word of every variant)
        a = re.sub(r'\{\w+\}', '', a)
        for part in [re.sub(r'<\w:([^<>]*)>', lambda m: ' . '.join(m.group(1).split('|')) , a), re.sub(r'<\w(:[^<>]*)?>', '', a)]:
            for w in words(re.sub(r'[()|]', ' ', part)): V[w] = V.get(w, 0) + 1
    for _ in range(30000):
        for w in enc_talk(*talk(R)): V[w] = V.get(w, 0) + 1
    for w in 'aunty chechi ammachi uncle chetta child mole mone bro da machane @me @town @near @name'.split(): V[w] = 1
    return SPECIAL + sorted(w for w in V if w not in set(SPECIAL))

# ------------------------------------------------------------------------------------------------ the model
D, H, LAY, FF = 128, 4, 3, 320
def build():
    global jax, jnp, np, optax
    import jax, jax.numpy as jnp, numpy as np, optax
def init(key, n):
    k = jax.random.split(key, 2 + LAY * 5); g = lambda i, a, b, s=1.: jax.random.normal(k[i], (a, b)) * s / b ** .5
    P = {'emb': jax.random.normal(k[0], (n, D)) * .05, 'pos': jax.random.normal(k[1], (CTX, D)) * .02, 'ln': jnp.ones(D)}
    for l in range(LAY): j = 2 + l * 5; P[f'{l}.qkv'] = g(j, D, 3 * D); P[f'{l}.out'] = g(j + 1, D, D, .4); P[f'{l}.up'] = g(j + 2, D, FF); P[f'{l}.down'] = g(j + 3, FF, D, .4); P[f'{l}.ln1'] = jnp.ones(D); P[f'{l}.ln2'] = jnp.ones(D)
    return P
rms = lambda x, g: x * g / jnp.sqrt((x * x).mean(-1, keepdims=True) + 1e-6)
def net(P, t, drop=None):
    n = t.shape[1]; x = P['emb'][t] * 4 + P['pos'][:n]; mask = jnp.tril(jnp.ones((n, n), bool))
    for l in range(LAY):
        q, k, v = jnp.split(rms(x, P[f'{l}.ln1']) @ P[f'{l}.qkv'], 3, -1); sp = lambda z: z.reshape(z.shape[0], n, H, D // H).transpose(0, 2, 1, 3)
        q, k, v = sp(q), sp(k), sp(v); a = (q @ k.transpose(0, 1, 3, 2)) / (D // H) ** .5; a = jax.nn.softmax(jnp.where(mask, a, -1e9), -1)
        y = (a @ v).transpose(0, 2, 1, 3).reshape(x.shape) @ P[f'{l}.out']
        x = x + y; x = x + jax.nn.relu(rms(x, P[f'{l}.ln2']) @ P[f'{l}.up']) @ P[f'{l}.down']
    return rms(x, P['ln']) @ P['emb'].T
def batch(R, V, B):
    X = np.zeros((B, CTX), np.int32); M = np.zeros((B, CTX), np.float32)
    for i in range(B):
        E = enc_you(*toyou(R)) if R.random() < .3 else enc_talk(*talk(R)); E = [V[w] for w in E][:CTX]; X[i, :len(E)] = E; j0 = 9 if E[0] == V['<you>'] else 11; M[i, j0:len(E)] = 1
    return X, M
def train(steps):
    build(); W = vocab(); V = {w: i for i, w in enumerate(W)}; P = init(jax.random.PRNGKey(0), len(W)); n = sum(int(np.prod(p.shape)) for p in P.values()); print(f'{len(W)} words, {n / 1e6:.2f} million numbers', flush=True)
    opt = optax.chain(optax.clip_by_global_norm(1.), optax.adamw(optax.warmup_cosine_decay_schedule(0, 3e-3, 200, steps, 1e-4), weight_decay=.01)); S = opt.init(P)
    def loss(P, X, M): lg = jax.nn.log_softmax(net(P, X[:, :-1])); return -(jnp.take_along_axis(lg, X[:, 1:, None], -1)[..., 0] * M[:, 1:]).sum() / M[:, 1:].sum()
    @jax.jit
    def up(P, S, X, M): l, g = jax.value_and_grad(loss)(P, X, M); u, S = opt.update(g, S, P); return optax.apply_updates(P, u), S, l
    R = random.Random(7); t = time.time(); m = []
    for i in range(steps):
        X, M = batch(R, V, 48); P, S, l = up(P, S, X, M); m.append(float(l))
        if (i + 1) % 250 == 0:
            print(f'talk {i + 1}/{steps} loss {np.mean(m[-250:]):.3f} {time.time() - t:.0f} s', flush=True); np.savez(os.path.join(OUT, 'talk.npz'), **{k: np.asarray(v, np.float32) for k, v in P.items()}); json.dump(W, open(os.path.join(OUT, 'talk.json'), 'w'))
def load():
    build(); W = json.load(open(os.path.join(OUT, 'talk.json'))); P = {k: jnp.asarray(v) for k, v in np.load(os.path.join(OUT, 'talk.npz')).items()}; return P, W, {w: i for i, w in enumerate(W)}
def write(P, W, V, heads, seed=0, temp=.75):
    """carries each head on to its end"""
    f = jax.jit(lambda t, i, k: (lambda lg: jnp.where((jax.nn.softmax(lg) < .02 * jax.nn.softmax(lg).max(-1, keepdims=True)), -1e9, lg))(net(P, t)[jnp.arange(t.shape[0]), i] / temp)); B = len(heads); t = np.zeros((B, CTX), np.int32); n = np.array([len(h) for h in heads])
    for i, h in enumerate(heads): t[i, :len(h)] = [V[w] for w in h]
    key = jax.random.PRNGKey(seed); done = np.zeros(B, bool)
    while not done.all() and n.max() < CTX:
        key, k = jax.random.split(key); lg = f(jnp.asarray(t), jnp.asarray(n - 1), k); w = np.asarray(jax.random.categorical(k, lg))
        for i in range(B):
            if done[i]: continue
            if n[i] >= CTX: done[i] = True; continue
            t[i, n[i]] = w[i]; n[i] += 1; done[i] = W[w[i]] == '<end>'
    return [[W[q] for q in t[i, :n[i]]] for i in range(B)]
def split(E):
    L = []
    for w in E:
        if w in ('<A>', '<B>'): L.append((w[1], []))
        elif w[0] == '<': continue
        elif L: L[-1][1].append(w)
    return L
def show(E): return ' '.join(w for w in E if w[0] == '<' and w not in ('<A>', '<B>', '<end>')) + '\n' + '\n'.join(f'   {a}: {" ".join(x for x in l if x[0] == "*")} {text(l)}' for a, l in split(E))
def heads(R, n, you=False):
    H = []
    for _ in range(n):
        if you: E = enc_you(*toyou(R)); H.append(E[:9])
        else: E = enc_talk(*talk(R)); H.append(E[:11])
    return H

if __name__ == '__main__':
    c = sys.argv[1] if len(sys.argv) > 1 else 'show'; n = int(sys.argv[2]) if len(sys.argv) > 2 and sys.argv[2].isdigit() else 8; R = random.Random(int(os.environ.get('SEED', 5)))
    if c == 'show':
        for _ in range(n): print(show(enc_talk(*talk(R))))
        for _ in range(3): print(show(enc_you(*toyou(R))))
        print(len(vocab()), 'words; longest', max(len(enc_talk(*talk(R))) for _ in range(5000)), max(len(enc_you(*toyou(R))) for _ in range(5000)))
    if c == 'train': train(int(sys.argv[sys.argv.index('--steps') + 1]) if '--steps' in sys.argv else 6000)
    if c == 'say':
        P, W, V = load()
        for E in write(P, W, V, heads(R, n) + heads(R, max(2, n // 3), True), int(os.environ.get('SEED', 5))): print(show(E))
    if c == 'check':
        P, W, V = load(); known = set(); seen = set()
        for _ in range(60000): S = talk(R); known.update(' '.join(words(l)) for _, l in S[4]); seen.add('|'.join(l for _, l in S[4]))
        G = write(P, W, V, heads(R, 400), 3); L = [' '.join(l) for E in G for _, l in split(E)]; new = [l for l in L if l not in known]
        print(f'{len(G)} conversations, {len(set(map(tuple, G)))} different, {100 * len(new) / len(L):.1f}% of the lines not in the script word for word; for example'); [print('   ', text(l.split())) for l in new[:25]]
        by = {}
        for E in G: by.setdefault(E[3][3], []).append(E[11][3:-1])
        for b in BANDS: T = by[b]; print(b, ', '.join(f'{t} {100 * T.count(t) // len(T)}%' for t in sorted(set(T), key=T.count, reverse=True)[:9]))
