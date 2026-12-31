"""What do I do now? The will of the people in the street, learnt by living.

Thousands of people at once are on their way somewhere, each with a body (hungry, thirsty, tired, unwell), a mind (lonely, worried about being late), something to buy or not, little money or enough, in the heat or
the rain, and a character of their own: sociable or not, dutiful or easy-going, careful with money, young or old. Every three minutes they choose: go on, a tea, into the shop, a rest, a phone call, a chat with
somebody they know, give it up and go home, or hurry. What it does to them follows (a tea takes time and a few rupees and is good against thirst and loneliness; giving up is hard on the dutiful) and the network
learns from it what each kind of person, in each state, ends up glad of (deep Q-learning: nobody wrote the rules of who does what).

  nice python3 tools/brain/will.py        -> src/ai/WillNet.js, and what different people do in the same place, in a table (some minutes)
"""
import base64, json, os, numpy as np
R = np.random.default_rng(11); ACT = ['on', 'tea', 'shop', 'rest', 'phone', 'chat', 'home', 'hurry']; HID = (40, 32); N = 4096
F = ['hun', 'thi', 'tir', 'lon', 'ill', 'late', 'dist', 'buy', 'mon', 'rain', 'heat', 'age', 'soc', 'dil', 'thr', 'tea', 'shop', 'seat', 'pal', 'teatime', 'called']; NI = len(F)

def born(n):
    u = lambda a=0., b=1.: R.uniform(a, b, n); some = lambda p: (R.random(n) < p) * 1.0
    s = dict(hun=u() ** 1.4, thi=u() ** 1.2, tir=u() ** 1.4, lon=u(), ill=np.where(R.random(n) < 0.12, u(0.3, 1), 0.), dist=u(0.1, 1), buy=some(0.4), mon=u(), rain=some(0.18) * u(0.3, 1), heat=u() ** 1.5, age=u(), soc=u(), dil=u(), thr=u(), tea=some(0.4), shop=some(0.4), seat=some(0.35), pal=some(0.3), teatime=u(), called=np.zeros(n))
    s['late'] = np.clip(R.normal(0.15, 0.45, n), -1, 1); return s   # late: how much time there is to spare (below nought: late already)
X = lambda s: np.stack([s[f] for f in F], 1).astype(np.float32) * 2 - 1
def may(s): one = np.ones(len(s['hun']), bool); return np.stack([one, (s['tea'] > 0) & (s['mon'] > 0.05), (s['shop'] > 0) & (s['buy'] > 0) & (s['mon'] > 0.08), one, s['called'] < 1, s['pal'] > 0, one, s['age'] < 0.93], 1)

def live(s, a):
    """three minutes on, whatever they chose: the new state, how they feel about it, whether they're there"""
    n = len(a); q = {k: v.copy() for k, v in s.items()}; A = lambda k: (a == ACT.index(k)) * 1.0; tea, shop, rest, phone, chat, home, hurry = (A(k) for k in ACT[1:]); walk = 1 - tea - shop - rest - phone - chat - home; T = 1 + 2.6 * tea + 0.9 * shop + 0.6 * chat
    q['dist'] -= 0.075 * walk * (1 + 0.45 * hurry) * (1.1 - 0.35 * s['age']) * (1 - 0.3 * s['ill']); q['late'] = np.clip(s['late'] - 0.055 * T * (1 - walk) + 0.03 * hurry, -1, 1)
    q['hun'] += 0.012 * T - 0.35 * tea; q['thi'] += (0.015 + 0.03 * s['heat']) * T - 0.8 * tea - 0.15 * shop; q['tir'] += 0.02 * walk * (1 + s['age'] + 1.2 * hurry + s['heat'] * 0.6) - 0.2 * tea - 0.5 * rest * (0.7 + 0.5 * s['seat']) - 0.1 * phone; q['lon'] += 0.012 - 0.22 * tea * (0.3 + 0.7 * s['soc']) - 0.45 * phone - 0.75 * chat; q['ill'] = np.where(s['ill'] > 0, s['ill'] + 0.012 + 0.03 * hurry - 0.05 * rest, 0); q['mon'] -= 0.03 * tea + 0.08 * shop; q['buy'] = np.where(shop > 0, 0., s['buy']); q['called'] = np.where(phone > 0, 1., s['called'])
    for k in ('hun', 'thi', 'tir', 'lon', 'ill', 'mon'): q[k] = np.clip(q[k], 0, 1)
    # what's to hand further on is another matter
    for k, p in (('tea', 0.33), ('shop', 0.35), ('seat', 0.3), ('pal', 0.22)): q[k] = np.where(R.random(n) < 0.45, (R.random(n) < p) * 1.0, s[k])
    bad = 0.5 * q['hun'] ** 2 + 0.75 * q['thi'] ** 2 + 0.6 * q['tir'] ** 2 + 0.55 * q['lon'] ** 2 * (0.25 + s['soc']) + 1.3 * q['ill'] ** 2 + 0.5 * s['rain'] * (walk + chat + rest)
    r = -0.16 * bad * T - tea * (0.16 + 0.36 * s['thr'] * (1.15 - s['mon'])) + 0.24 * tea * s['teatime'] ** 2 - 0.02 * shop - 0.06 * rest - 0.11 * phone - 0.12 * chat * (1 - s['soc']) + 0.1 * chat * s['soc'] - 0.1 * hurry * (0.4 + s['age'])
    r -= 0.16 * np.clip(-q['late'], 0, 1) * (0.25 + s['dil']) * (1 - 0.5 * q['called'])
    there = q['dist'] <= 0; r -= there * (1.5 * np.clip(-q['late'], 0, 1) * (0.2 + s['dil']) * (1 - 0.35 * q['called']) + q['buy'] * 0.75); r += there * 0.25   # (home without the fish)
    r -= home * (0.55 + 1.5 * s['dil'] + 0.35 * q['buy'] - 2.3 * np.clip(s['ill'] - 0.25, 0, 1) - 0.5 * np.clip(s['tir'] - 0.75, 0, 1)); return q, r.astype(np.float32), there | (home > 0)

def init(): z = (NI, *HID, len(ACT)); return [[R.normal(0, 1 / np.sqrt(a), (b, a)).astype(np.float32), np.zeros(b, np.float32)] for a, b in zip(z, z[1:])]
def run(P, x):
    A = [x]
    for w, b in P[:-1]: A.append(np.tanh(A[-1] @ w.T + b))
    w, b = P[-1]; A.append(A[-1] @ w.T + b); return A
P = init(); Q = [[w.copy(), b.copy()] for w, b in P]; M = [[np.zeros_like(q) for q in l] for l in P]; V = [[np.zeros_like(q) for q in l] for l in P]; CAP = 400_000; B = 1024
mem = dict(x=np.zeros((CAP, NI), np.float32), a=np.zeros(CAP, np.int64), r=np.zeros(CAP, np.float32), y=np.zeros((CAP, NI), np.float32), m=np.zeros((CAP, len(ACT)), bool), d=np.zeros(CAP, bool)); at = full = 0; s = born(N); age = np.zeros(N); t = 0; TURNS = 900
for turn in range(TURNS):
    x, m = X(s), may(s); q = np.where(m, run(P, x)[-1], -1e9); a = q.argmax(1); eps = max(0.06, 1 - turn / 350); w = R.random(N) < eps; a[w] = (R.random((w.sum(), len(ACT))) * m[w]).argmax(1); s2, r, d = live(s, a); age += 1; i = (at + np.arange(N)) % CAP; mem['x'][i] = x; mem['a'][i] = a; mem['r'][i] = r; mem['y'][i] = X(s2); mem['m'][i] = may(s2); mem['d'][i] = d; at = (at + N) % CAP; full = min(CAP, full + N)
    over = d | (age > 45); f = born(int(over.sum()))
    for k in s2: s2[k][over] = f[k]
    age[over] = 0; s = s2
    for _ in range(14):
        t += 1; i = R.integers(0, full, B); nx = np.where(mem['m'][i], run(P, mem['y'][i])[-1], -1e9).argmax(1); best = run(Q, mem['y'][i])[-1][np.arange(B), nx]; to = mem['r'][i] + 0.94 * best * ~mem['d'][i]; A = run(P, mem['x'][i]); g = np.zeros((B, len(ACT)), np.float32); g[np.arange(B), mem['a'][i]] = np.clip(A[-1][np.arange(B), mem['a'][i]] - to, -1, 1) / B; G = []
        for l in range(len(P) - 1, -1, -1): w, b = P[l]; G.append([g.T @ A[l], g.sum(0)]); g = (g @ w) * (1 - A[l] ** 2) if l else None
        lr = 1.6e-3 * (1 - 0.9 * turn / TURNS)
        for l, gl in enumerate(reversed(G)):
            for k in range(2): M[l][k] = 0.9 * M[l][k] + 0.1 * gl[k]; V[l][k] = 0.999 * V[l][k] + 0.001 * gl[k] ** 2; P[l][k] -= (lr * (M[l][k] / (1 - 0.9 ** t)) / (np.sqrt(V[l][k] / (1 - 0.999 ** t)) + 1e-8)).astype(np.float32); Q[l][k] = Q[l][k] * 0.995 + P[l][k] * 0.005
    if turn % 150 == 149: print(f'{turn + 1} turns, {(turn + 1) * N / 1e6:.1f} million choices made', flush=True)

def worth(how, n=20000):
    global R
    R = np.random.default_rng(5); s = born(n); tot = np.zeros(n); on = np.ones(n, bool); k = 1.
    for _ in range(45): m = may(s); a = how(s, m); s, r, d = live(s, a); tot += r * on * k; k *= 0.94; on &= ~d
    return tot.mean()
net = lambda s, m: np.where(m, run(P, X(s))[-1], -1e9).argmax(1); print('how they feel about their way, on average: walking on whatever happens %.2f, as the dice fall %.2f, as they learnt %.2f' % (worth(lambda s, m: np.zeros(len(m), int)), worth(lambda s, m: (R.random(m.shape) * m).argmax(1)), worth(net)))
def ask(**k): s = dict(hun=.3, thi=.3, tir=.3, lon=.3, ill=0., late=.4, dist=.5, buy=0., mon=.5, rain=0., heat=.3, age=.35, soc=.5, dil=.5, thr=.5, tea=1., shop=1., seat=1., pal=1., teatime=.4, called=0.); s.update(k); s = {a: np.array([float(b)]) for a, b in s.items()}; q = np.where(may(s), run(P, X(s))[-1], -1e9)[0]; o = np.exp((q - q.max()) / 0.05); o /= o.sum(); return ', '.join(f'{ACT[i]} {o[i] * 100:.0f}%' for i in np.argsort(-o)[:3] if o[i] > 0.04)
for name, k in [('nothing much the matter', {}), ('thirsty, tea time', dict(thi=.8, teatime=1)), ('thirsty, but late and dutiful', dict(thi=.6, late=-.5, dil=1)), ('late and easy-going', dict(late=-.5, dil=0)), ('late, dutiful, young', dict(late=-.6, dil=1, age=.1)), ('something to buy, a shop here', dict(buy=1)), ('lonely, sociable, a friend comes', dict(lon=.8, soc=1)), ('lonely, sociable, nobody about', dict(lon=.9, soc=1, pal=0, tea=0)), ('not one for talking', dict(soc=0)), ('old and tired, a bench', dict(age=.95, tir=.85)), ('ill', dict(ill=.8)), ('ill, and dutiful', dict(ill=.6, dil=1)), ('thirsty, hardly any money, careful with it', dict(thi=.6, mon=.1, thr=1)), ('in the rain', dict(rain=1, late=.6))]: print(f'  {name:44s} {ask(**k)}')
flat = np.concatenate([np.concatenate([w.ravel(), b]) for w, b in P]); k = float(abs(flat).max()); q = np.round(flat / k * 32767).astype('<i2'); here = os.path.dirname(os.path.abspath(__file__))
open(os.path.join(here, '../../src/ai/WillNet.js'), 'w').write("// What people in the street choose to do next: learnt by living, tools/brain/will.py (don't edit). f: what it's told, in this order, 0..1 (late: -1..1), times two less one; a: what it can choose; n, k, w: as in PassNet.js\nexport const WILL = " + json.dumps(dict(f=F, a=ACT, n=[NI, *HID, len(ACT)], k=round(k, 6), w=base64.b64encode(q.tobytes()).decode())) + ';\n')
