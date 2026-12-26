#!/usr/bin/env python3
# The engines the game plays (src/audio/engine-player.js): each from one real recording. For each: the sound, 32 kHz, evened in loudness; how fast the engine
# turned at every hundredth of a second; and which stretches pull and which run on. -> public/assets/audio/engines/<name>.flac + engines.json
#
#   'ride': a recording of an engine being driven or revved. Its speed is tracked by a comb over whole firings (a wide net, or close to a line given by hand where
#           the picture of it was read by eye: 'guide', [second, rpm]).
#   'clips': steady cuts of one engine at several speeds.
#   'over' / 'under': beyond what was recorded, up to the red line and down to idling: single firings taken out of the nearest recorded stretch, at random, and laid
#           down at the engine's rate: closer together or further apart, each with the sound of its own pipe, as the engine itself does it.
# Needs numpy, scipy, ffmpeg; the recordings in .cache/sounds/raw (see SOURCES for where they're from).   python3 tools/sounds/build_engines.py [name ...]
import json, os, subprocess, sys, wave
import numpy as np
from scipy.signal import stft, medfilt, butter, sosfilt, sosfiltfilt
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); RAW = os.path.join(ROOT, '.cache/sounds/raw'); LOOPS = os.path.join(ROOT, '.cache/sounds/loops'); OUT = os.path.join(ROOT, 'public/assets/audio/engines')
SR, HOP = 32000, 320; rng = np.random.default_rng(3)

ENGINES = {
  # the everyday ones
  'swift':   dict(kind='ride', file='swift.opus', cyl=4, lo=650, hi=6500, parts=[(7.7, 16.3), (20.7, 35.4)], over=6900, hp=30),
  'pulsar':  dict(kind='ride', file='pulsar.ogg', cyl=1, lo=2500, hi=10500, parts=[(0.9, 13.3)], guide=[(0.9, 4000), (1.8, 4800), (2.7, 3420), (5.0, 9480), (5.35, 6900), (7.2, 9000), (7.5, 6500), (11.0, 8880), (11.4, 6900), (13.4, 7600)], under=1200, hp=45),
  'auto':    dict(kind='ride', file='121885.mp3', cyl=1, lo=2300, hi=6000, parts=[(0, 32)], over=7000, under=1900, hp=24),
  'bullet':  dict(kind='ride', file='158738.mp3', cyl=1, lo=700, hi=900, parts=[(6, 22)], over=6200, hp=24, thump=True, at=789),
  'diesel':  dict(kind='ride', file='tractor.mp3', cyl=3, lo=900, hi=3200, parts=[(60, 100)], over=4300, under=800, hp=24),
  'bus':     dict(kind='ride', file='bus.mp3', cyl=6, lo=500, hi=2200, parts=[(27.5, 52)], guide=[(27, 690), (28.5, 680), (32, 720), (41, 720), (42.4, 1120), (43.6, 1160), (45.5, 1810), (46.1, 1240), (48.2, 1580), (49.4, 1580), (50.1, 1230), (51.4, 1200), (52.2, 840)], over=2650, hp=22),
  # the sports cars and the big bikes: cut at steady speeds; idle: what the slowest of them turned at
  'i4_rover':     dict(kind='clips', cyl=4, idle=1000, over=7600), 'i6_bmw': dict(kind='clips', cyl=6, idle=850, over=8100), 'v8_muscle': dict(kind='clips', cyl=8, idle=700, over=6900), 'v8_f360': dict(kind='clips', cyl=8, idle=1000, over=8400),
  'v10_r8':       dict(kind='clips', cyl=10, idle=950, over=8800), 'v12_aston': dict(kind='clips', cyl=12, idle=900, over=8900), 'flat6_911': dict(kind='clips', cyl=6, idle=850, over=9100), 'v6_delorean': dict(kind='clips', cyl=6, idle=850, over=8100),
  'vtwin_harley': dict(kind='clips', cyl=2, idle=950, over=6200), 'i4_hayabusa': dict(kind='clips', cyl=4, idle=1200, over=15500),
}

def load(path, sr, t0=0, t1=None):
    a = ['ffmpeg', '-v', 'error', '-ss', str(t0)] + (['-t', str(t1 - t0)] if t1 else []) + ['-i', path, '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(a, capture_output=True, check=True).stdout, dtype=np.float32).astype(float)

def track(x, sr, cyl, lo, hi, guide=None, t0=0):
    """rpm every 20 ms: the comb of the firings and their overtones against the spectrum, whitened, followed through time."""
    win, hop = 4096, 320; f, t, Z = stft(x, fs=sr, nperseg=win, noverlap=win - hop, nfft=win * 2, boundary='zeros'); df = f[1]; K = int(1500 / df); P = np.log(np.abs(Z[:K]) + 1e-7); w = int(90 / df) | 1; ker = np.ones(w) / w
    W = np.clip(P - np.apply_along_axis(lambda c: np.convolve(np.pad(c, w // 2, mode='edge'), ker, 'valid'), 0, P), -1.5, 3.5); R = np.exp(np.arange(np.log(lo), np.log(hi), 0.01)); S = np.zeros((len(R), W.shape[1]))
    def at(fr):
        k = fr / df; i = int(k); return None if i >= K - 2 else (1 - k + i) * W[i] + (k - i) * W[i + 1]
    for ri, r in enumerate(R):
        F = r / 120 * cyl; s = 0; n = 0
        for h in range(1, 9):
            v = at(F * h)
            if v is None: break
            g = h ** -0.4; s = s + g * v; n += g; m = at(F * (h - 0.5))
            if m is not None and cyl > 2: s = s - 0.35 * g * np.maximum(m, 0)   # (a firing half way between: this would be twice too fast)
        S[ri] = s / max(n, 1e-6)
    S = (S - S.mean(0)) / (S.std(0) + 1e-6)
    if guide: G = np.interp(t + t0, [g[0] for g in guide], np.log([g[1] for g in guide])); S -= np.maximum(0, np.abs(np.log(R)[:, None] - G[None]) - 0.05) * 40
    n = S.shape[1]; k = len(R); D = S[:, 0].copy(); bk = np.zeros((k, n), np.int32); idx = np.arange(k)
    for j in range(1, n):
        best = np.full(k, -1e9); arg = np.zeros(k, np.int32)
        for d in range(-8, 9):
            sh = np.full(k, -1e9)
            if d > 0: sh[d:] = D[:-d]
            elif d < 0: sh[:d] = D[-d:]
            else: sh[:] = D
            v = sh - 0.2 * abs(d); m = v > best; best[m] = v[m]; arg[m] = (idx - d)[m]
        D = best + S[:, j]; bk[:, j] = arg
    p = np.zeros(n, int); p[-1] = int(np.argmax(D))
    for j in range(n - 1, 0, -1): p[j - 1] = bk[p[j], j]
    return t, R[p]

def level(X, R, C, amount=0.85):
    """The slow loudness of a recording (how far off, the wind, a hand on the microphone) made one smooth function of engine speed and load."""
    n = len(R); e = np.sqrt((X[:n * HOP].reshape(n, HOP) ** 2).mean(1)) + 1e-6; k = np.hanning(41); k /= k.sum(); E = np.sqrt(np.convolve(np.pad(e ** 2, 20, mode='edge'), k, 'valid')); g = np.ones(n); lr = np.log(R / R.min()) / max(1e-3, np.log(R.max() / R.min()) or 1)
    for c in (0, 1):
        m = C == c
        if m.sum() < 5: continue
        w = np.clip(np.linalg.lstsq(np.vstack([np.ones(m.sum()), lr[m]]).T, np.log(E[m]), rcond=None)[0][1], 0.1, 0.9); w0 = np.median(np.log(E[m]) - w * lr[m]); g = np.where(m, (np.exp(w0 + w * lr) / E) ** amount, g)
    return X * np.interp(np.arange(len(X)), np.arange(n) * HOP + HOP / 2, np.clip(g, 0.15, 6))

def firings(x, f0, n_max=400):
    """where each firing (or beat of f0) of a steady stretch begins: the peaks of its low part, one a period"""
    lo = sosfiltfilt(butter(2, [max(12, f0 * 0.5), min(SR / 2.2, max(f0 * 3.2, 160))], 'bp', fs=SR, output='sos'), x); T = SR / f0; out = []; p = int(np.argmax(np.abs(lo[:int(T * 1.5)])))
    while p + T * 1.3 < len(x) and len(out) < n_max: out.append(p); a = int(p + T * 0.8); p = a + int(np.argmax(np.abs(lo[a:int(p + T * 1.2) + 1])))
    return np.array(out)

def lay(x, f0, to, secs, stretch=0.0, thump=False, mix=None):
    """`secs` of the engine at the rate `to` (Hz) out of a steady stretch at f0. stretch: how much of the change is made by playing it faster (0..1)."""
    r = to / f0; q = r ** stretch; y = np.interp(np.arange(0, len(x) - 1, q), np.arange(len(x)), x) if abs(q - 1) > 1e-3 else x; fy = f0 * q; M = firings(y, fy); T = SR / fy; T1 = SR / to; N = int(secs * SR); out = np.zeros(N + int(4 * T) + 10); wsum = np.zeros_like(out)
    # each with what comes before it (little) and after it (its ring, dying away)
    pre, post = (int(T * 0.16), int(T * 0.95)) if thump else (int(min(T, T1 * 1.0)), int(min(T, T1 * 1.0) if r > 1 else T)); w = np.concatenate([0.5 - 0.5 * np.cos(np.pi * np.arange(pre) / pre), 0.5 + 0.5 * np.cos(np.pi * np.arange(post) / post)]) if not thump else np.concatenate([0.5 - 0.5 * np.cos(np.pi * np.arange(pre) / pre), np.exp(-np.arange(post) / (post * 0.42)) * (0.5 + 0.5 * np.cos(np.pi * np.arange(post) / post)) ** 0.35])
    M = M[(M > pre) & (M + post < len(y))]; p = 0.0; last = -1
    if len(M) < 3: return None
    k = int(rng.integers(len(M)))
    while p < N + T:
        # (mostly the next one of the recording, now and then another: the unevenness of the real one, never the same row twice)
        k = k + 1 if rng.random() < (1 - mix if mix else 0.3 if thump else 0.8) and k + 1 < len(M) else int(rng.integers(len(M))); a = int(p); s = M[k]; g = 1 + rng.normal() * (0.1 if thump or mix else 0.05); seg = y[s - pre:s + post] * w * g
        out[a:a + len(seg)] += seg; wsum[a:a + len(seg)] += w; p += T1 * (1 + rng.normal() * (0.02 if thump else 0.006))
    o = out[int(T):int(T) + N]; return o / np.maximum(1, np.sqrt(np.maximum(wsum[int(T):int(T) + N], 1e-3))) if not thump else o

def beyond(parts, base, cyl, frm, to, cls, thump=False):
    """steps of a sixth from `frm` rpm to `to`, laid out of the stretch `base` (x at frm)"""
    n = max(1, int(np.ceil(abs(np.log(to / frm)) / 0.15))); f0 = frm / 120 * cyl
    for i in range(1, n + 1):
        r = frm * (to / frm) ** (i / n); up = r > frm; o = lay(base, f0, r / 120 * cyl, 1.5 if not thump else 2.2, stretch=0.0 if thump else 0.5 if up else 0.25, thump=thump)
        if o is None: continue
        if up:   # (faster, an engine is brighter: more air through it, sharper pulses)
            a = min(1.0, np.log(r / frm) * 0.45); h = sosfilt(butter(1, 1400, 'hp', fs=SR, output='sos'), o); o = o + h * a
        parts.append((o, np.full(len(o) // HOP, r), cls))

def steady(x, R, near, width=0.05, least=0.5):
    """the longest stretch that stays near `near` rpm, played at exactly that speed"""
    ok = np.abs(np.log(R / near)) < width; best = (0, 0); i = 0
    while i < len(ok):
        if not ok[i]: i += 1; continue
        j = i
        while j < len(ok) and ok[j]: j += 1
        if j - i > best[1] - best[0]: best = (i, j)
        i = j
    a, b = best
    if (b - a) * 0.01 < least: return None
    out = []; p = a * HOP
    while p < (b - 1) * HOP: q = near / np.interp(p / HOP, np.arange(len(R)), R); k = p + q * np.arange(32); i0 = k.astype(int); i0 = np.minimum(i0, len(x) - 2); out.append(x[i0] + (x[i0 + 1] - x[i0]) * (k - i0)); p += q * 32
    return np.concatenate(out)

def build(name, E):
    parts = []; cyl = E['cyl']
    if E['kind'] == 'ride':
        X, Rr = [], []; path = os.path.join(RAW, E['file']); hp = butter(2, E.get('hp', 28), 'hp', fs=SR, output='sos')
        for a, b in E['parts']:
            t, r = track(load(path, 16000, a, b), 16000, cyl, E['lo'], E['hi'], E.get('guide'), a); x = sosfiltfilt(hp, load(path, SR, a, b)); n = len(x) // HOP; lr = medfilt(np.log(r), 5); k = np.hanning(9); k /= k.sum(); lr = np.convolve(np.pad(lr, 4, mode='edge'), k, 'valid'); q = np.exp(np.interp(np.arange(n) * 0.01, t, lr)); x = x[:n * HOP]
            if E.get('at'): q[:] = E['at']
            sl = np.convolve(np.pad(np.gradient(np.log(q), 0.01), 12, mode='edge'), np.ones(25) / 25, 'valid'); c = (medfilt((sl > -0.1).astype(float), 31) > 0.5).astype(int); x = level(x, q, c); j = 0
            for i in range(1, n + 1):   # (a stretch ends where it turns from pulling to running on, or where the speed couldn't be followed)
                if i == n or c[i] != c[i - 1] or abs(np.log(q[i] / q[i - 1])) > 0.07:
                    if i - j > 12: parts.append((x[j * HOP:i * HOP], q[j:i], int(c[j])))
                    j = i
            X.append(x); Rr.append(q)
        top = max((p for p in parts if p[2] == 1), key=lambda p: p[1].max()); hi = float(np.percentile(np.concatenate(Rr), 99.3)); lo = float(np.percentile(np.concatenate(Rr), 1.5))
        def near(r):
            best = None
            for x, q in zip(X, Rr):
                for wd in (0.04, 0.07, 0.11):
                    s = steady(x, q, r, wd, 0.35)
                    if s is not None and (best is None or len(s) > len(best) * 1.5): best = s
            return best
        if E.get('over', 0) > hi * 1.08:
            r0 = hi * 0.97; base = near(r0)
            while base is None and r0 > hi * 0.7: r0 *= 0.95; base = near(r0)
            if E.get('thump'): r0 = float(np.median(Rr[0])); base = X[0]
            for c in ((1, 0) if not E.get('thump') else (1,)): beyond(parts, base, cyl, r0, E['over'], c, E.get('thump', False))
        if E.get('under') and E['under'] < lo * 0.93:
            r0 = lo * 1.04; base = near(r0)
            while base is None and r0 < lo * 1.6: r0 *= 1.05; base = near(r0)
            beyond(parts, base, cyl, r0, E['under'], 0, cyl == 1)
        # hardly any of it running on, off the pedal (or one steady speed only): made of its own firings at each speed, duller, as an engine is that burns next to nothing
        if E.get('at') or sum(len(p[1]) for p in parts if p[2] == 0 and p[1].min() > lo) < 700:
            dull = butter(1, 1100, 'lp', fs=SR, output='sos'); r = lo; done = [p for p in parts if p[2] == 1]
            while r <= max(hi, E.get('over', 0)) * 1.001:
                if E.get('at'): c = min(done, key=lambda p: abs(np.log(np.median(p[1]) / r))); base, r0 = c[0], float(np.median(c[1]))
                else: base, r0 = near(min(r, hi * 0.97)), min(r, hi * 0.97)
                o = lay(base, r0 / 120 * cyl, r / 120 * cyl, 2.0, stretch=0.3, mix=0.5) if base is not None else None
                if o is not None: o = 0.35 * o + sosfilt(dull, o); parts.append((o, np.full(len(o) // HOP, r), 0))
                r *= 1.13
    else:
        j = json.load(open(os.path.join(LOOPS, name + '.loops.json'))); w = wave.open(os.path.join(LOOPS, name + '.loops.wav')); d = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(float) / 32768; F = j['f0']; top = {}
        for cls, c in (('on', 1), ('off', 0)):
            for f, (a, l) in zip(F, j[cls]):
                x = d[a:a + l]; x = np.interp(np.arange(0, l - 1, j['sr'] / SR), np.arange(l), x); x = x - x.mean(); r = E['idle'] * f / F[0]; x = x / (np.sqrt(np.mean(x ** 2)) + 1e-9) * 0.16; n = len(x) // HOP; parts.append((x[:n * HOP], np.full(n, r), c)); top[c] = (x, r, f)
        for c in (1, 0):
            x, r, f = top[c]; beyond(parts, np.concatenate([x, x]), f * 120 / r, r, E['over'], c)
    # together: each stretch as loud as the rest (the game makes it louder with speed and load)
    out, R, P = [], [], []
    for x, q, c in parts:
        n = min(len(x) // HOP, len(q)); x = x[:n * HOP]; x = x / (np.sqrt(np.mean(x ** 2)) + 1e-9) * 0.16 * (0.92 if c == 0 else 1); out.append(x); R.append(q[:n]); P.append([n, int(c)])
    X = np.concatenate(out); lim = 0.16 * 4.6; X = np.where(np.abs(X) > lim, np.sign(X) * (lim + np.tanh((np.abs(X) - lim) / lim) * lim * 0.3), X); X = np.clip(X, -0.99, 0.99); R = np.concatenate(R).round().astype(int)
    q = (X * 32767).astype('<i2').tobytes(); p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'flac', '-compression_level', '12', os.path.join(OUT, name + '.flac')], input=q); assert p.returncode == 0
    kb = os.path.getsize(os.path.join(OUT, name + '.flac')) // 1024; print(f"{name:13} {len(X) / SR:5.1f} s {kb:5} KB  pulling {min(r.min() for (n, c), r in zip(P, np.split(R, np.cumsum([n for n, _ in P])[:-1])) if c == 1)}..{max(r.max() for (n, c), r in zip(P, np.split(R, np.cumsum([n for n, _ in P])[:-1])) if c == 1)}  in {len(P)} stretches", flush=True)
    return {'sr': SR, 'cyl': cyl, 'rpm': np.diff(R, prepend=0).tolist(), 'parts': P}

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); names = sys.argv[1:] or list(ENGINES); fn = os.path.join(OUT, 'engines.json'); J = json.load(open(fn)) if os.path.exists(fn) else {}
    for n in names: J[n] = build(n, ENGINES[n])
    json.dump(J, open(fn, 'w'), separators=(',', ':')); print(os.path.getsize(fn) // 1024, 'KB engines.json')
