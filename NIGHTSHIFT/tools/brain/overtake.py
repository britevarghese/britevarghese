"""Overtake now, or wait? A small network that judges it as a driver does, trained on what comes of it.

A few million times somebody follows something slower: the driver sees how much faster they'd like to go, how long it would take, who comes the other way and how far off (or only how far the road can be seen), how much road is
left before the next junction, how wide it is, whether it's dark or wet; they have their age, their nerve, how much of a hurry they're in and how long they've waited. Each is then played out 32 times over with what no driver
knows exactly - the other one is faster than thought, one's own vehicle slower, somebody comes out of the bend - and the network learns whether THIS driver is glad to have gone: the time won, against the close shaves they
mind (the careful and the old more than the bold) and the crash nobody accepts.

  python3 tools/brain/overtake.py            -> src/ai/PassNet.js, and how it decides, in a table (about a minute)
"""
import base64, json, os, sys, numpy as np
R = np.random.default_rng(7); N_IN, HID = 15, (28, 16)
sig = lambda x: 1 / (1 + np.exp(-np.clip(x, -40, 40)))

def scenes(n):
    u = lambda a, b: R.uniform(a, b, n)
    s = dict(dv=u(0.8, 9), vl=u(1.5, 14), K=R.choice([0.9, 1.1, 1.5, 2.2, 2.6], n), wait=R.exponential(6, n).clip(0, 40), nerve=u(0, 1), age=u(18, 78), hurry=u(0, 1), big=(R.random(n) < 0.25) * 1.0, night=(R.random(n) < 0.3) * 1.0, rain=(R.random(n) < 0.2) * u(0.3, 1), room=u(-0.3, 1.6), gap=u(2, 18))
    dist = s['gap'] + 4 + np.where(s['big'] > 0, 11, 4) + 5; vr0 = np.minimum(u(0, 2), s['dv']); vr1 = s['dv']; t1 = (vr1 - vr0) / s['K']; d1 = (vr0 + vr1) / 2 * t1
    s['T'] = np.where(d1 >= dist, (-vr0 + np.sqrt(vr0 ** 2 + 2 * s['K'] * dist)) / s['K'], t1 + (dist - d1) / np.maximum(vr1, 0.1)); s['S'] = s['vl'] * s['T'] + dist; s['vc'] = s['vl'] + s['dv']
    s['left'] = s['S'] + R.normal(45, 55, n); s['sight'] = np.where(R.random(n) < 0.5, u(110, 200), u(15, 200)); s['von'] = u(5, 17); s['seen'] = (R.random(n) < 0.55) * 1.0
    s['don'] = np.where(s['seen'] > 0, np.sqrt(u(0.002, 1)) * s['sight'], s['sight']); return s

def see(s):
    von = np.where(s['seen'] > 0, s['von'], 11.0); ton = s['don'] / (von + s['vc']); c = np.clip
    return np.stack([s['dv'] / 4 - 1, s['T'] / 6 - 1, c((ton - s['T']) / 4, -2, 3), s['seen'], c((s['sight'] - s['S']) / 40, -2, 3), c(s['wait'] / 8, 0, 3), s['nerve'] * 2 - 1, (s['age'] - 45) / 20, s['K'] - 1.6, s['big'], s['night'], s['rain'], c(s['room'] / 0.5, -1, 2), c((s['left'] - s['S']) / 30, -2, 3), s['hurry'] * 2 - 1], 1).astype(np.float32)

def glad(s, k=32):
    # (somebody turns up: while one isn't past the middle of the other vehicle one brakes and drops in behind it again, a fright but no more; seen from the start and misjudged, that's noticed early too)
    n = len(s['dv']); bad = np.zeros(n); close = np.zeros(n); over = np.zeros(n); err = 0.12 + 0.1 * np.clip((s['age'] - 50) / 30, 0, 1) + 0.09 * s['night'] + 0.08 * s['rain']
    for _ in range(k):
        T = s['T'] * R.uniform(0.95, 1.25, n) + R.uniform(0, 0.5, n); vo = np.where(s['seen'] > 0, s['von'] * np.exp(R.normal(0.03, err)), R.uniform(8, 18, n)); there = np.where(s['seen'] > 0, 1.0, R.random(n) < 0.16 + 0.22 * (s['sight'] < 60)); late = R.random(n) < np.where(s['seen'] > 0, 0.35, 0.3)
        m = s['don'] / (vo + s['vc']) - T; bad += there * late * (m < 0.1); close += there * (((m >= 0.1) & (m < 1.3)) | (~late & (m < 0.1))); over += (s['S'] * T / s['T'] > s['left'] - 6)
    bad, close, over = bad / k, close / k, over / k
    won = np.minimum(400 / s['vl'] - 400 / s['vc'], 45); U = won * (0.16 + 0.26 * s['hurry'] + 0.014 * np.minimum(s['wait'], 25)) - 190 * bad - (17 - 13 * s['nerve'] + 6 * np.clip((s['age'] - 50) / 30, 0, 1)) * close - 40 * over
    U -= 0.8 + 2.2 * (1 - s['nerve']) + 1.5 * s['big'] * (1 - s['nerve']) + 1.5 * s['night'] + 3 * s['rain'] + 40 * np.clip(0.15 - s['room'], 0, 1) + 2.0 * np.clip(0.5 - s['room'], 0, 1); return sig(U / 1.3)

def init(): sizes = (N_IN, *HID, 1); return [[R.normal(0, 1 / np.sqrt(a), (b, a)), np.zeros(b)] for a, b in zip(sizes, sizes[1:])]
def run(P, x): A = [x]; [A.append(np.tanh(A[-1] @ w.T + b)) for w, b in P[:-1]]; w, b = P[-1]; A.append(A[-1] @ w.T + b); return A
def train(steps=5200, B=4096):
    P = init(); M = [[np.zeros_like(q) for q in l] for l in P]; V = [[np.zeros_like(q) for q in l] for l in P]
    pool = scenes(900_000); X = see(pool); Y = glad(pool); n = len(Y)
    for t in range(1, steps + 1):
        i = R.integers(0, n, B); A = run(P, X[i]); g = (sig(A[-1][:, 0]) - Y[i])[:, None] / B; G = []
        for l in range(len(P) - 1, -1, -1): w, b = P[l]; G.append([g.T @ A[l], g.sum(0)]); g = (g @ w) * (1 - A[l] ** 2) if l else None
        lr = 4e-3 * 0.5 * (1 + np.cos(np.pi * t / steps)) + 1e-5
        for l, gl in enumerate(reversed(G)):
            for q in range(2): M[l][q] = 0.9 * M[l][q] + 0.1 * gl[q]; V[l][q] = 0.999 * V[l][q] + 0.001 * gl[q] ** 2; P[l][q] -= lr * (M[l][q] / (1 - 0.9 ** t)) / (np.sqrt(V[l][q] / (1 - 0.999 ** t)) + 1e-8)
        if t % 1300 == 0: print(t, 'cross entropy', round(float(-np.mean(Y[i] * np.log(sig(A[-1][:, 0]) + 1e-9) + (1 - Y[i]) * np.log(1 - sig(A[-1][:, 0]) + 1e-9))), 4), flush=True)
    return P
P = train(); T = scenes(200_000); y = glad(T, 64); p = sig(run(P, see(T))[-1][:, 0]); print(f'on 200,000 it never saw: the same choice as playing it out in {np.mean((p > 0.5) == (y > 0.5)) * 100:.1f} %; off by {np.mean(abs(p - y)):.3f}')
def ask(**k):
    s = dict(dv=5., vl=7., K=1.5, wait=5., nerve=.5, age=35., hurry=.5, big=0., night=0., rain=0., room=.6, gap=6., left=300., sight=160., von=12., seen=0., don=160.); s.update(k); s = {a: np.array([float(b)]) for a, b in s.items()}; dist = s['gap'] + 4 + (11 if s['big'][0] else 4) + 5; t1 = s['dv'] / s['K']; d1 = s['dv'] / 2 * t1
    s['T'] = np.where(d1 >= dist, np.sqrt(2 * s['K'] * dist) / s['K'], t1 + (dist - d1) / s['dv']); s['S'] = s['vl'] * s['T'] + dist; s['vc'] = s['vl'] + s['dv']; 
    if not s['seen'][0]: s['don'] = s['sight']
    return float(sig(run(P, see(s))[-1][:, 0])[0])
for name, k in [('an open road, a slow auto', dict()), ('somebody comes, 60 m off', dict(seen=1, don=60)), ('... 120 m off', dict(seen=1, don=120)), ('... 120 m off, a bold one', dict(seen=1, don=120, nerve=.95, hurry=.9)), ('... 160 m off, a careful one of 70', dict(seen=1, don=160, nerve=.1, age=70)), ('... 160 m off, a bold one of 24', dict(seen=1, don=160, nerve=.9, age=24)), ('before a bend, 45 m to be seen', dict(sight=45)), ('barely faster', dict(dv=1.)), ('barely faster, waited 25 s, in a hurry', dict(dv=1.6, wait=25, hurry=1)), ('the junction close', dict(left=70)), ('a lorry, at night, in the rain', dict(big=1, night=1, rain=1)), ('no room', dict(room=-.1))]: print(f'  {name:42s} {ask(**k) * 100:5.0f} %')
flat = np.concatenate([np.concatenate([w.ravel(), b]) for w, b in P]); k = float(abs(flat).max()); q = np.round(flat / k * 32767).astype('<i2')
here = os.path.dirname(os.path.abspath(__file__)); open(os.path.join(here, '../../src/ai/PassNet.js'), 'w').write("// Overtake now, or wait: a driver's judgement, trained in tools/brain/overtake.py (don't edit). n: the layers; k: what 32767 stands for; w: each layer's weights, row by row, then its biases\nexport const PASS = " + json.dumps(dict(n=[N_IN, *HID, 1], k=round(k, 6), w=base64.b64encode(q.tobytes()).decode())) + ';\n')
