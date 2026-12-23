#!/usr/bin/env python3
"""Trains the "body" of the game's people: how they walk and run among others, when they cross a road, how they drive.

Three small networks practise in a fast copy of the game's streets (pave.json: real pavements measured in the game, their
poles, walls and road edge) and are scored on what people do. What they are scored against, by age:
  walking speed    Bohannon & Andrews 2011 (doi 10.1016/j.physio.2010.12.004): mean of men and of women, each decade
  crossing a road  Guio-Burgos et al. 2023 (doi 10.17533/udea.redin.20220371): speed across, and the gap accepted
  drivers' gaps    FHWA older driver study (rosap.ntl.bts.gov dot_68123), table 16: 6.74 s at 20-40, 7.06 s at 65-69,
                   7.85 s at 70+ (here: how much longer the older ones want than the young, on the game's own base)
  drivers' brakes  the same, table 7: 1.44 s, 1.59 s, 1.49 s: next to no change with age, so none is trained in
Running speeds, following distances and how much room people keep are set by hand (RUN, HEADWAY, ROOM): no figures by age
were found for those.

  python body.py walk|cross|drive|all [--steps N]     -> out/walk.npz ...     (needs jax and optax)
"""
import json, os, sys, time
import jax, jax.numpy as jnp, numpy as np, optax

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.environ.get('BRAIN_OUT', os.path.join(HERE, 'out')); os.makedirs(OUT, exist_ok=True)
DEC = jnp.array([24.5, 34.5, 44.5, 54.5, 64.5, 74.5, 86.0])
WALK_M = jnp.array([1.36, 1.43, 1.43, 1.43, 1.34, 1.26, 0.97]); WALK_F = jnp.array([1.34, 1.34, 1.39, 1.31, 1.24, 1.13, 0.94])
RUN_M = jnp.array([4.4, 4.2, 3.8, 3.3, 2.6, 2.0, 1.6]); RUN_F = jnp.array([3.9, 3.7, 3.4, 2.9, 2.3, 1.8, 1.4])       # by hand
interp = lambda t, a: jnp.interp(a, DEC, t)
walk_speed = lambda age, sex: jnp.where(sex > 0.5, interp(WALK_F, age), interp(WALK_M, age))
run_speed = lambda age, sex: jnp.where(sex > 0.5, interp(RUN_F, age), interp(RUN_M, age))
old = lambda age: jnp.clip((age - 50) / 30, 0, 1.2)
softp = jax.nn.softplus

def init(key, sizes):
    P = []
    for a, b in zip(sizes[:-1], sizes[1:]):
        key, k = jax.random.split(key); P.append((jax.random.normal(k, (a, b)) * jnp.sqrt(1.0 / a), jnp.zeros(b)))
    P[-1] = (P[-1][0] * 0.1, P[-1][1]); return P
def mlp(P, x, last=False):
    for i, (W, b) in enumerate(P):
        x = x @ W + b
        if i < len(P) - 1 or last: x = jnp.tanh(x)
    return x

# ------------------------------------------------------------------------------------------------ walking and running
N, DT = 10, 0.2
AH = jnp.array([0.5, 1.2, 2.2, 3.4]); SIDE = jnp.array([-0.9, -0.45, 0.0, 0.45, 0.9])          # where the way is felt out
NS = 7; NF = 9 + 20                                                                                # neighbour's, own numbers
def walk_init(key): a, b = jax.random.split(key); return dict(near=init(a, [NS, 24, 24]), body=init(b, [NF + 48, 64, 48, 2]))

_pv = [r for r in json.load(open(os.path.join(HERE, 'pave.json'))) if len(r['w']) >= 20]
def scene_np(rng):
    """one stretch, 60 m of it (the metres of a real one, run on into another): right and left edge by the metre, poles"""
    hi, lo, disc = [], [], []
    while len(hi) < 60:
        r = _pv[rng.integers(len(_pv))]; w = r['w'] if rng.random() < 0.5 else r['w'][::-1]
        for (l, rr) in w:
            if l < 0 or rr < 0:
                if len(disc) < 8: disc.append((len(hi) + 0.5, rng.uniform(-0.25, 0.25), rng.choice([0.12, 0.2, 0.35])))
                l, rr = (hi[-1], -lo[-1]) if hi else (2.0, 1.0)
            hi.append(min(l, 2.6)); lo.append(-max(0.35, min(rr, 1.0)))
    k = rng.uniform(0.6, 1.0); hi = np.maximum(np.array(hi[:60]) * k, 0.5); lo = np.array(lo[:60])
    hi = np.convolve(np.pad(hi, 1, 'edge'), [.25, .5, .25], 'valid'); disc = (disc + [(-99., 0., .1)] * 8)[:8]
    return hi, lo, np.array(disc)
def batch_np(rng, B):
    H = [scene_np(rng) for _ in range(B)]; hi = np.stack([h[0] for h in H]); lo = np.stack([h[1] for h in H]); disc = np.stack([h[2] for h in H])
    age = rng.uniform(18, 84, (B, N)); sex = (rng.random((B, N)) < 0.45).astype(float); z = rng.normal(0, 0.11, (B, N)).clip(-.25, .25)
    hurry = np.where(rng.random((B, N)) < 0.25, rng.uniform(0.3, 1, (B, N)), 0.0); d = np.where(rng.random((B, N)) < 0.5, 1.0, -1.0)
    s = rng.uniform(12, 40, (B, N)); y = np.stack([rng.uniform(lo[b].max() + .2, hi[b].min() - .2, N) if hi[b].min() - lo[b].max() > .5 else rng.uniform(-.2, .2, N) for b in range(B)])
    still = (rng.random((B, N)) < 0.15).astype(float); mate = np.full((B, N), -1)
    for a in (0, 2):                                                                    # two friends, side by side
        m = rng.random(B) < 0.45; mate[m, a] = a + 1; mate[m, a + 1] = a
        for arr in (d, hurry): arr[m, a + 1] = arr[m, a]
        still[m, a] = still[m, a + 1] = 0; s[m, a + 1] = s[m, a] + rng.normal(0, .4, m.sum()); y[m, a + 1] = y[m, a] + np.where(y[m, a] > .4, -.7, .7)
    return dict(hi=hi, lo=lo, disc=disc, age=age, sex=sex, z=z, hurry=hurry, dir=d, s=s, y=y, still=still, mate=mate, lane=rng.uniform(0, .5, (B, N)))

def geo(sc, s, y):
    """how far (s, y) is inside the free way: the edges and the poles"""
    i = jnp.clip(s, 0, 58.99); k = jnp.floor(i).astype(int); f = i - k
    hi = sc['hi'][k] * (1 - f) + sc['hi'][k + 1] * f; lo = sc['lo'][k] * (1 - f) + sc['lo'][k + 1] * f
    D = sc['disc']; dd = jnp.sqrt((s[..., None] - D[:, 0]) ** 2 + (y[..., None] - D[:, 1]) ** 2 + 1e-6) - D[:, 2]
    return jnp.minimum(jnp.minimum(hi - y, y - lo), dd.min(-1))
def sense(sc, s, y, vs, vy):
    d = sc['dir']; vf, vl = vs * d, vy * d
    want = want_speed(sc)
    ps = s[:, None, None] + d[:, None, None] * AH[None, :, None]; py = y[:, None, None] + d[:, None, None] * SIDE[None, None, :]
    G = jax.nn.sigmoid((geo(sc, jnp.broadcast_to(ps, (N, 4, 5)), jnp.broadcast_to(py, (N, 4, 5))) - 0.24) / 0.05).reshape(N, 20)
    m = sc['mate']; has = (m >= 0) * 1.0; ms = (s[m] - s) * d * has; my = (y[m] - y) * d * has
    own = jnp.stack([(sc['age'] - 50) / 25, sc['sex'], sc['z'] * 5, sc['hurry'], vf / 1.5, vl / 0.6, jnp.clip((sc['lane'] - y) * d, -2, 2), jnp.clip(ms, -3, 3), jnp.clip(my, -2, 2)], -1)
    df = (s[None] - s[:, None]) * d[:, None]; dl = (y[None] - y[:, None]) * d[:, None]
    dvf = (vs[None] * d[:, None]) - vf[:, None]; dvl = (vy[None] * d[:, None]) - vl[:, None]
    isM = (jnp.arange(N)[None] == m[:, None]) * 1.0
    nb = jnp.stack([df / 3, dl / 1.2, dvf / 1.5, dvl / 0.6, jnp.broadcast_to(sc['still'][None], (N, N)), isM, jnp.exp(-(df ** 2 + dl ** 2) / 4)], -1)
    see = jax.nn.sigmoid((4.5 - jnp.abs(df - 1)) / 0.3) * jax.nn.sigmoid((2.2 - jnp.abs(dl)) / 0.2) * (1 - jnp.eye(N))
    return jnp.concatenate([own, G], -1), nb, see, df, dl, want
def want_speed(sc): w = walk_speed(sc['age'], sc['sex']) * jnp.exp(sc['z']); return w + (run_speed(sc['age'], sc['sex']) - w) * sc['hurry']
def walk_net(P, own, nb, see, want):
    """left to themselves they come up to their own pace; what's learnt is when and how to leave it"""
    e = mlp(P['near'], nb, True) * see[..., None]; h = jnp.concatenate([own, e.sum(-2) * 0.5, e.max(-2)], -1)
    o = mlp(P['body'], h); return jnp.tanh(o[..., 0]) * 2.5 + jnp.clip((want - own[..., 4] * 1.5) / 0.7, -1.2, 1.2), jnp.tanh(o[..., 1]) * 1.8

def walk_roll(P, sc, key, T=45, net=True):
    want = want_speed(sc); d = sc['dir']; mv = 1 - sc['still']
    def step(st, k):
        s, y, vs, vy = st; own, nb, see, df, dl, _ = sense(sc, s, y, vs, vy)
        af, al = walk_net(P, own, nb, see, want)
        n = jax.random.normal(k, (2, N)) * 0.12
        vf = jnp.clip(vs * d + (af + n[0]) * DT, -0.2, 5) * mv; vl = jnp.clip(vy * d + (al + n[1]) * DT, -1, 1) * mv
        vs2, vy2 = vf * d, vl * d; s2, y2 = s + vs2 * DT, y + vy2 * DT
        # --- what it was worth
        O = old(sc['age']); dist = jnp.sqrt(df ** 2 + dl ** 2 + 1e-6) + 9 * jnp.eye(N)
        isM = jnp.arange(N)[None] == sc['mate'][:, None]
        room = jnp.where(isM, 0.5, 0.72 + 0.2 * O[:, None])
        hit = softp((0.5 - dist) / 0.05) * 0.05; near = softp((room - dist) / 0.08) * 0.08
        cl = geo(sc, s2, y2); wall = softp((0.24 - cl) / 0.04) * 0.04; edge = softp((0.42 - cl) / 0.08) * 0.08
        # (one coming the other way is passed on the left, as one drives here)
        meet = jax.nn.sigmoid((df - 0.2) / 0.2) * jax.nn.sigmoid((3 - df) / 0.3) * ((d[None] * d[:, None]) < 0) * (1 - sc['still'][None])
        left = (meet * softp((dl + 0.55) / 0.15) * 0.15 * jax.nn.sigmoid((1.3 - jnp.abs(dl)) / 0.1)).sum(-1)
        m = sc['mate']; has = (m >= 0) * 1.0; ms = (s2[m] - s2); my = jnp.abs(y2[m] - y2)
        mate = has * (jnp.minimum(jnp.abs(ms), 2) ** 2 * 0.6 + (jnp.minimum(jnp.abs(my - 0.68), 1)) ** 2 * 0.6)
        sp = (vf - want) / want; c = sp ** 2 * jnp.where(has > 0, 0.8, 2.0) + 0.5 * sc['hurry'] * jnp.sqrt(sp ** 2 + 1e-4) + 0.10 * (sc['lane'] - y2) ** 2 * (1 - has) + 60 * (hit.sum(-1)) + 3 * near.sum(-1) + 60 * wall + 2 * edge + 0.5 * left + mate + (0.05 + 0.08 * O) * af ** 2 + (0.10 + 0.12 * O) * al ** 2 + 0.25 * vl ** 2
        info = (vf, dist.min(-1), cl)
        return (s2, y2, vs2, vy2), (c * mv, info)
    v0 = want * d * mv; (_, (c, info)) = jax.lax.scan(step, (sc['s'], sc['y'], v0 * 0.8, jnp.zeros(N)), jax.random.split(key, T))
    return c, info

def train(name, P, loss, batch, steps, lr=2e-3, every=250, report=None):
    opt = optax.chain(optax.clip_by_global_norm(1.0), optax.adam(optax.warmup_cosine_decay_schedule(0, lr, 100, steps, lr * 0.03))); S = opt.init(P)
    @jax.jit
    def up(P, S, b, k):
        l, g = jax.value_and_grad(loss)(P, b, k); g = jax.tree.map(lambda x: jnp.nan_to_num(x), g); u, S = opt.update(g, S); return optax.apply_updates(P, u), S, l
    key = jax.random.PRNGKey(1); t = time.time(); m = []
    for i in range(steps):
        key, k = jax.random.split(key); P, S, l = up(P, S, batch(), k); m.append(float(l))
        if (i + 1) % every == 0: print(f'{name} {i + 1}/{steps} loss {np.mean(m[-every:]):.3f} {time.time() - t:.0f} s', flush=True)
    if report: report(P)
    save(name, P); return P
def save(name, P): np.savez(os.path.join(OUT, name + '.npz'), **{k: np.asarray(v, np.float32) for k, v in flat(P)})
def load(name):
    P = {}
    for k, v in np.load(os.path.join(OUT, name + '.npz')).items(): a, i, n = k.split('.'); P.setdefault(a, {}).setdefault(int(i), {})[n] = jnp.asarray(v)
    return {a: [(q[i]['w'], q[i]['b']) for i in sorted(q)] for a, q in P.items()}
def flat(P, pre=''):
    if isinstance(P, dict): return [q for k in P for q in flat(P[k], pre + k + '.')]
    return [(f'{pre}{i}.{n}', v) for i, (W, b) in enumerate(P) for n, v in (('w', W), ('b', b))]

def walk_report(P, B=200, seed=99):
    rng = np.random.default_rng(seed); sc = jax.tree.map(jnp.asarray, batch_np(rng, B)); ks = jax.random.split(jax.random.PRNGKey(5), B)
    c, (vf, dist, cl) = jax.jit(jax.vmap(lambda s, k: walk_roll(P, s, k)))(sc, ks); mv = np.asarray(sc['still']) == 0
    vf, dist, cl = [np.asarray(x).transpose(0, 2, 1) for x in (vf, dist, cl)]; age = np.asarray(sc['age']); calm = mv & (np.asarray(sc['hurry']) == 0)
    print(f'walk: touching someone {100 * (dist[mv][:, 10:] < 0.42).mean():.2f}% of the time, in a wall, a pole or the road {100 * (cl[mv][:, 10:] < 0.1).mean():.2f}%')
    want = np.asarray(jax.vmap(want_speed)(sc)); run = mv & (np.asarray(sc['hurry']) > 0.8)
    for a in range(20, 90, 10):
        k = calm & (age >= a) & (age < a + 10); r = run & (age >= a) & (age < a + 10)
        print(f'  {a}s: walks {vf[k][:, 10:].mean():.2f} m/s (wants {want[k].mean():.2f}), in a hurry {vf[r][:, 10:].mean() if r.any() else 0:.2f} (wants {want[r].mean() if r.any() else 0:.2f})')
    free = dist > 2.5; W = np.broadcast_to(want[..., None], vf.shape)
    for n, q in (('calm', calm), ('in a hurry', run)): k = free[q][:, 15:]; print(f'  with nobody about, {n}: {100 * (vf[q][:, 15:][k] / W[q][:, 15:][k]).mean():.0f}% of the pace they want')

# ------------------------------------------------------------------------------------------------ a gap in the traffic
# On foot at the kerb, or a driver about to turn: every half second, go or wait. The chance of having gone by each moment is
# known exactly for a whole minute of traffic, so the expected cost can be trained on directly.
KN = 60
def gaps_np(rng, B, foot):
    age = rng.uniform(18, 84, B); sex = (rng.random(B) < .45) * 1.; nerve = rng.uniform(0, 1, B); flow = rng.uniform(2.6, 14, (B, 2))
    A = np.cumsum(1.3 + rng.exponential(1, (B, 2, 40)) * (flow[..., None] - 1.3), -1) - rng.uniform(0, 6, (B, 2, 1)); A[:, 1] += (rng.random(B) < .3)[:, None] * 999
    return dict(age=age, sex=sex, nerve=nerve, A=A, width=rng.uniform(5, 11, B) if foot else rng.uniform(3.4, 6.2, B), rain=(rng.random(B) < .2) * 1.)
CROSS = lambda age: jnp.interp(age, jnp.array([18., 26., 45., 62., 75., 85.]), jnp.array([1.76, 1.76, 1.63, 1.40, 1.14, 1.0]))   # m/s across the road
def gap_x(g, t, wait):
    a = g['A'] - t; nxt = jnp.where(a > 0, a, 99.).min(-1)
    return jnp.stack([(g['age'] - 50) / 25, g['sex'], g['nerve'] * 2 - 1, jnp.minimum(nxt[0], 12) / 6 - 1, jnp.minimum(nxt[1], 12) / 6 - 1, jnp.minimum(wait, 40) / 20, g['width'] / 5 - 1.4, g['rain']]), nxt
def gap_cost(g, t, foot, M, both=False):
    # (M: how much longer than it takes they want, by age: found by calibrate(), to match the published gaps)
    if foot: T = g['width'] / (CROSS(g['age']) * jnp.exp((g['nerve'] - .5) * .2)); w = jnp.array([[0.0, 0.55], [0.4, 1.0]]) * T
    else: T = g['width']; w = jnp.array([[0.1, 0.6], [0.4, 1.0]]) * T
    a = g['A'] - t; after = jnp.where(a > w[:, :1], a, 99.).min(-1) - w[:, 1]; before = w[:, 0] - jnp.where(a <= w[:, :1], a, -99.).max(-1)
    m = jnp.minimum(after, before + 0.6).min(); want = jnp.interp(g['age'], jnp.array([22., 45., 67., 77.]), M) + (0.5 - g['nerve']) * 1.2 + 0.5 * g['rain']
    c = 45 * jax.nn.sigmoid((0.25 - m) / 0.2) + 7 * softp((want - m) / 0.35) * 0.35; return (c, m) if both else c
def gap_loss(P, g, foot, M, full=False):
    ts = jnp.arange(KN) * 0.5
    def one(g):
        x, nxt = jax.vmap(lambda t: gap_x(g, t, t))(ts); p = jax.nn.sigmoid(mlp(P, x)[:, 0]); C = jax.vmap(lambda t: gap_cost(g, t, foot, M))(ts)
        stay = jnp.concatenate([jnp.ones(1), jnp.cumprod(1 - p)[:-1]]); w = (0.10 + 0.012 * ts) * (0.7 + 0.6 * g['nerve'])
        cost = (stay * p * C).sum() + (stay * (1 - p) * w).sum() * 1.0 + stay[-1] * (1 - p[-1]) * 6
        return (cost, stay * p, nxt, jax.vmap(lambda t: gap_cost(g, t, foot, M, True)[1])(ts)) if full else cost
    return jax.vmap(one)(g)
def gap_train(name, foot, M, steps, P=None):
    rng = np.random.default_rng(3); on = P is not None; P = P if on else init(jax.random.PRNGKey(2), [8, 24, 16, 1])
    return train(name, P, lambda P, b, k: gap_loss(P, b, foot, M).mean(), lambda: jax.tree.map(jnp.asarray, gaps_np(rng, 384, foot)), steps, 1.5e-3 if on else 4e-3, 500)
def gap_stats(P, foot, M):
    q = gaps_np(np.random.default_rng(8), 6000, foot)
    if foot:                                            # (as the study measured it: two lanes of 3.5 m, all one way, a busy street - a car every 4 s, my guess -
        r = np.random.default_rng(9); q['A'] = np.cumsum(1.3 + r.exponential(2.7, (6000, 2, 40)), -1) - r.uniform(0, 6, (6000, 2, 1)); q['A'][:, 1] += 999; q['width'][:] = 7; q['rain'][:] = 0      # and the gap from one car to the next, not from their stepping out)
    g = jax.tree.map(jnp.asarray, q); c, go, nxt, C = jax.jit(lambda g: gap_loss(P, g, foot, M, True))(g); go = np.asarray(go); age = np.asarray(g['age'])
    ts = np.arange(KN) * .5; full = q['A'][:, 0][:, None] - ts[None, :, None]; G = np.minimum(np.where(full > 0, full, 99).min(-1) - np.maximum(np.where(full <= 0, full, -99).max(-1), -9), 14); hit = (np.asarray(C) < 0); out = {}
    for n, a, b in (('18-29', 18, 30), ('30-59', 30, 60), ('60-69', 60, 70), ('70+', 70, 90)):
        k = (age >= a) & (age < b); w = go[k]; med = np.interp(.5, *half(np.asarray(nxt).min(-1)[k], w, P, g, k)); ok = G[k] < 12; out[n] = ((w * G[k] * ok).sum() / (w * ok).sum(), med, 100 * (w * hit[k]).sum() / w.sum(), (w * (np.arange(KN) * .5)).sum() / w.sum())
    return out
def half(nxt, w, P, g, k):
    # the gap half of them would take, having waited 4 s (the other lane empty)
    G = np.arange(1, 12, .25); a = {q: np.asarray(v)[k][:300] for q, v in g.items()}; n = len(a['age']); r = []
    for q in G:
        x = np.stack([(a['age'] - 50) / 25, a['sex'], a['nerve'] * 2 - 1, np.full(n, q / 6 - 1), np.full(n, 1.), np.full(n, .2), a['width'] / 5 - 1.4, a['rain']], -1); r.append(float(jax.nn.sigmoid(mlp(P, jnp.asarray(x))[:, 0]).mean()))
    return np.maximum.accumulate(np.array(r)), G
def gap_run(name, foot, target, steps, M=(0.6, 0.6, 1.0, 1.4)):
    """trained, measured, the wanted margins moved by what is missing, and on from there: until the gaps are those published.
    Small steps (what they take runs away once the margin is more than the traffic gives), and the nearest round is kept"""
    M = jnp.array(M); i = 0 if foot else 1; P = None; best = (9e9, None)
    for it in range(9):
        P = gap_train(name, foot, M, steps if it == 0 else steps // 2, P); S = gap_stats(P, foot, M)
        e = np.array([t - S[k][i] for t, k in zip(target, ('18-29', '30-59', '60-69', '70+'))]); off = np.abs(e).max()
        print(name, 'round', it + 1, {k: tuple(round(float(q), 2) for q in v) for k, v in S.items()}, 'margins', np.round(M, 2), 'furthest off', round(float(off), 2), flush=True)
        if off < best[0]: best = (off, P)
        if off < 0.15: break
        M = jnp.clip(M + jnp.clip(jnp.array(e) * 0.7, -0.6, 0.6), -1.5, 9)
    save(name, best[1]); return best[1]

# ------------------------------------------------------------------------------------------------ driving behind another
HEADWAY = lambda age, nerve: jnp.interp(age, jnp.array([20., 35., 60., 78.]), jnp.array([1.15, 1.3, 1.5, 1.9])) - (nerve - .5) * 0.5   # by hand
KIND = jnp.array([[2.6, 4.5], [1.5, 3.5], [2.2, 4.5], [1.1, 3.0], [0.9, 3.0]])      # bike, auto, car, bus, lorry: pull, comfortable brake
DD = 0.2; DT_N = 150
def drive_np(rng, B):
    v0 = rng.uniform(4, 17, B); T = np.arange(DT_N) * DD; lead = np.zeros((B, DT_N)); v = v0 * rng.uniform(0, 1.1, B); goal = v.copy(); left = np.zeros(B)
    for i in range(DT_N):
        new = left <= 0; goal = np.where(new, np.where(rng.random(B) < .3, 0, rng.uniform(0, 1.15, B) * v0), goal); left = np.where(new, rng.uniform(2, 9, B), left - DD)
        v = np.maximum(0, v + np.clip(goal - v, -rng.uniform(1, 6, B) * DD, 1.8 * DD)); lead[:, i] = v
    k = rng.integers(0, 5, B); v = v0 * rng.uniform(0, 1, B); short = np.maximum(0, v ** 2 - lead[:, 0] ** 2) / 6 + v * .8 + 2      # (never nearer than one can stop in)
    return dict(v0=v0, lead=lead, gap=short + rng.uniform(0, 1, B) ** 2 * 50, v=v, age=rng.uniform(19, 80, B), nerve=rng.uniform(0, 1, B), kind=k, rain=(rng.random(B) < .25) * rng.uniform(.3, 1, B), free=(rng.random(B) < .3) * 1., slowAt=np.where(rng.random(B) < .5, rng.uniform(30, 200, B), 1e4), slowTo=rng.uniform(2.5, 7, B))
def drive_x(v, want, gap, dv, a0, age, nerve, K, rain):
    g = jnp.clip(gap, 0, 60); return jnp.stack([v / 8 - 1, (want - v) / 5, jnp.log1p(g) / 2 - 1, dv / 4, jnp.clip(g - v * 1.2, -10, 30) / 10, jnp.clip(jnp.maximum(dv, 0) ** 2 / (2 * jnp.maximum(g - 1.5, .5)), 0, 9) / 3, a0 / 3, (age - 50) / 25, nerve * 2 - 1, K[0] - 1.6, rain], -1)
def drive_net(P, x, K): o = mlp(P, x)[..., 0]; return jnp.where(o > 0, jnp.tanh(o) * K[0], jnp.tanh(o * 0.4) * 8)
def drive_roll(P, b):
    K = KIND[b['kind']]; O = old(b['age']); full = b['v0'] * (1.04 - 0.14 * O + (b['nerve'] - .5) * 0.22) * (1 - .3 * b['rain']); hw = HEADWAY(b['age'], b['nerve']) + .7 * b['rain']
    def st(s, vl):
        v, gap, a0, h, x0 = s; g, dv = h[0]                  # (seen half a second ago)
        to = b['slowAt'] - x0; want = jnp.minimum(full, jnp.where(to > -4, jnp.sqrt(b['slowTo'] ** 2 + 4.4 * jnp.maximum(to, 0)), full))      # (a speed breaker or a bend ahead)
        x = drive_x(v, want, jnp.where(b['free'] > 0, 60., g), jnp.where(b['free'] > 0, 0., dv), a0, b['age'], b['nerve'], K, b['rain']); a = drive_net(P, x, K)
        v2 = softp((v + a * DD) / .05) * .05; gap2 = gap + (vl - v2) * DD; G = jnp.where(b['free'] > 0, 60., gap2); t = hw * v2 + 1.9
        c = 3 * (softp((v2 - want - .3) / .2) * .2) ** 2 + 0.9 * ((v2 - want) / b['v0']) ** 2 * jax.nn.sigmoid((G - t) / 1.5) + 30 * softp((0.9 - G) / .15) * .15 + 1.6 * (softp((t - G) / .5) * .5 / t) ** 2 * 4 + 0.012 * a ** 2 + 0.05 * (a - a0) ** 2 + 0.02 * softp((G - t - 6) / 2) * jax.nn.sigmoid((want - v2 - .5) / .3)
        return (v2, gap2, a, jnp.concatenate([h[1:], jnp.array([[gap2, v2 - vl]])]), x0 + v2 * DD), (c, G, v2, a)
    h = jnp.tile(jnp.array([[1., 0.]]) * b['gap'] + jnp.array([[0., 1.]]) * (b['v'] - b['lead'][0]), (3, 1))
    return jax.lax.scan(st, (b['v'], b['gap'], 0., h, 0.), b['lead'])[1]
def drive_report(P):
    b = jax.tree.map(jnp.asarray, drive_np(np.random.default_rng(77), 3000)); c, G, v, a = [np.asarray(x) for x in jax.jit(jax.vmap(lambda q: drive_roll(P, q)))(b)]; age = np.asarray(b['age']); fr = np.asarray(b['free']) > 0; ns = np.asarray(b['slowAt']) > 1e3
    print(f'drive: into the one ahead {100 * ((G < 0.05).any(1) & ~fr).mean():.2f}% of rides hardest brake (99.9%) {-np.quantile(a, .001):.1f} m/s2')
    X = np.cumsum(v, 1) * DD; at = np.abs(X - np.asarray(b['slowAt'])[:, None]) < 1.5; over = (v - np.asarray(b['slowTo'])[:, None])[at]; print(f'  over a speed breaker {np.median(over):+.1f} m/s from what is comfortable there, 9 in 10 under {np.quantile(over, .9):+.1f}')
    st = (v[:, 60:] < .1) & (np.asarray(b['lead'])[:, 60:] < .1) & ~fr[:, None]; print(f'  stands {np.quantile(G[:, 60:][st], .1):.1f} to {np.quantile(G[:, 60:][st], .9):.1f} m behind one that has stopped')
    for lo, hi in ((19, 30), (30, 45), (45, 60), (60, 70), (70, 80)):
        k = (age >= lo) & (age < hi); f = (v[:, 40:] > 3) & (G[:, 40:] < v[:, 40:] * 3 + 4); q = (G[:, 40:] / np.maximum(v[:, 40:], .1))[k & ~fr][f[k & ~fr]]
        print(f'  {lo}-{hi}: follows {np.median(q):.2f} s behind; on an open road {100 * (v[k & fr & ns][:, 100:].mean(1) / np.asarray(b["v0"])[k & fr & ns]).mean():.0f}% of the road\'s speed')

if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'all'; S = int(sys.argv[sys.argv.index('--steps') + 1]) if '--steps' in sys.argv else 0
    if what in ('walk', 'all'):
        rng = np.random.default_rng(0); pool = [jax.tree.map(jnp.asarray, batch_np(rng, 40)) for _ in range(150)]; it = [0]
        def nxt(): it[0] += 1; return pool[rng.integers(len(pool))]
        def loss(P, b, k): c, _ = jax.vmap(lambda s, q: walk_roll(P, s, q))(b, jax.random.split(k, 40)); return c.mean()
        P0 = walk_init(jax.random.PRNGKey(0)) if '--on' not in sys.argv else load('walk')            # (--on: from where it was left)
        train('walk', P0, loss, nxt, S or 4000, 2e-3, 250, walk_report)
    if what in ('cross', 'all'): gap_run('cross', True, (5.41, 5.33, 6.16, 6.16), S or 3000)
    if what in ('turn', 'all'): gap_run('turn', False, (4.6, 4.6, 4.92, 5.71), S or 3000, (3.6, 3.8, 4.5, 5.2))
    if what in ('drive', 'all'):
        rng = np.random.default_rng(4); P = init(jax.random.PRNGKey(6), [11, 40, 32, 1])
        train('drive', P, lambda P, b, k: jax.vmap(lambda q: drive_roll(P, q)[0].mean())(b).mean(), lambda: jax.tree.map(jnp.asarray, drive_np(rng, 256)), S or 3000, 3e-3, 250, drive_report)
