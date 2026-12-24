#!/usr/bin/env python3
"""Trains the ear (src/ai/Ear.js): what a player means by a sentence. A table of what each piece of a sentence hints at (its
rows added up), one layer that weighs the hints, one that names the meaning. Lessons from ask.mjs. Needs numpy, jax, optax.
  node ask.mjs make && python ask.py [--steps N]   -> public/assets/brain/ear.json, ear.bin"""
import json, os, sys, time, numpy as np, jax, jax.numpy as jnp, optax
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.environ.get('BRAIN_OUT', os.path.join(HERE, 'out')); TO = os.path.join(HERE, '../../public/assets/brain')
steps = int(sys.argv[sys.argv.index('--steps') + 1]) if '--steps' in sys.argv else 6000
M = json.load(open(os.path.join(OUT, 'ask.json'))); raw = open(os.path.join(OUT, 'ask.bin'), 'rb').read(); N, SZ, C = M['N'], M['size'], len(M['means'])
at = np.frombuffer(raw, np.int32, N + 1); Y = np.frombuffer(raw, np.int32, N, (N + 1) * 4); P = np.frombuffer(raw, np.uint16, M['P'], (2 * N + 1) * 4)
D, H, L, B = 40, 128, 160, 256; rng = np.random.default_rng(1)
def batch(ix, drop):
    X = np.full((len(ix), L), SZ, np.int32); n = np.ones(len(ix), np.float32)
    for r, i in enumerate(ix):
        p = P[at[i]:at[i + 1]]
        if drop: p = p[rng.random(len(p)) > drop]
        p = p[:L]; X[r, :len(p)] = p; n[r] = max(1, len(p))
    return X, n, Y[ix]
def init(k):
    a, b, c = jax.random.split(k, 3); return dict(E=jax.random.normal(a, (SZ, D)) * 0.05, b0=jnp.zeros(D), A=jax.random.normal(b, (D, H)) * D ** -0.5, b1=jnp.zeros(H), B=jax.random.normal(c, (H, C)) * H ** -0.5, b2=jnp.zeros(C))
def fwd(p, X, n, k=None):
    E = jnp.concatenate([p['E'], jnp.zeros((1, D))]); h = E[X].sum(1) / jnp.sqrt(n)[:, None] + p['b0']
    if k is not None: h = h * jax.random.bernoulli(k, 0.85, h.shape) / 0.85
    g = h @ p['A'] + p['b1']; return jnp.where(g > 0, g, 0.05 * g) @ p['B'] + p['b2']
def loss(p, X, n, y, k):
    q = jax.nn.log_softmax(fwd(p, X, n, k)); t = jax.nn.one_hot(y, C) * 0.95 + 0.05 / C; return -(t * q).sum(1).mean()
tx = optax.adamw(optax.warmup_cosine_decay_schedule(0, 4e-3, 200, steps, 1e-5), weight_decay=2e-2); p = init(jax.random.PRNGKey(0)); s = tx.init(p)
@jax.jit
def step(p, s, X, n, y, k): l, g = jax.value_and_grad(loss)(p, X, n, y, k); u, s = tx.update(g, s, p); return optax.apply_updates(p, u), s, l
t0 = time.time(); key = jax.random.PRNGKey(2)
for i in range(steps):
    key, k = jax.random.split(key); X, n, y = batch(rng.integers(0, N, B), 0.25 * rng.random()); p, s, l = step(p, s, X, n, y, k)
    if i % 1000 == 999: print(i + 1, f'{float(l):.3f}', f'{time.time() - t0:.0f} s', flush=True)
# whole numbers from -127 to 127, one scale for each table
buf = bytearray(); meta = dict(dim=D, hid=H, means=M['means'], T=0.8)
for k in 'EAB': a = np.asarray(p[k], np.float32); c = float(np.quantile(np.abs(a), 0.9998)) / 127; buf += np.clip(np.round(a / c), -127, 127).astype(np.int8).tobytes(); meta['s' + k] = c
for k in ('b0', 'b1', 'b2'): meta[k] = [round(float(v), 5) for v in p[k]]
open(os.path.join(TO, 'ear.bin'), 'wb').write(buf); json.dump(meta, open(os.path.join(TO, 'ear.json'), 'w'), separators=(',', ':')); print(len(buf) // 1024, 'KB')
