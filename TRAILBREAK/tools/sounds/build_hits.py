#!/usr/bin/env python3
"""The recorded strikes and scrapes of TRAILBREAK (src/audio/Contacts.js) from tools/sounds/hits.json: every cut at the
same loudness, in one file.

Usage (from TRAILBREAK): python3 -I tools/sounds/build_hits.py <cache_dir>
  <cache_dir>  where the Freesound previews are downloaded to and decoded (kept out of the repo; build_grains.py's will do)
Writes public/assets/audio/hits.wav (16-bit mono) and hits.json, and the recordings' credits into CREDITS.md.
"""
import hashlib, json, os, re, sys, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from build_grains import fetch, license_of, ROOT, SR  # noqa: E402

OUT = os.path.join(ROOT, 'public', 'assets', 'audio')
GAP = np.zeros(int(0.03 * SR))


def loudest(x, s=0.05):
    n = max(1, int(s * SR)); c = np.cumsum(np.r_[0, x * x]); return np.sqrt(np.max(c[n:] - c[:-n]) / n) if len(x) > n else np.sqrt(np.mean(x * x) + 1e-12)


def even(x, want=0.24):
    """At one loudness, its peaks rounded off rather than clipped."""
    y = x * want / (loudest(x) + 1e-9); return np.tanh(y * 1.05) / np.tanh(1.05) if np.abs(y).max() > 0.98 else y


def cut(x, a, b, rise=0.0008, fall=0.06):
    y = x[int(a * SR):int(b * SR)].copy(); y -= y.mean(); n, m = int(rise * SR), min(len(y) // 3, int(fall * SR))
    y[:n] *= np.linspace(0, 1, n); y[-m:] *= np.linspace(1, 0, m) ** 1.5; return y


def loop(parts, over=0.09):
    """Stretches laid end to end, each fading into the next and the last into the first, at an even loudness."""
    n = int(over * SR); f = np.sin(np.linspace(0, np.pi / 2, n)); out = None
    for p in parts:
        w = int(0.12 * SR); e = np.sqrt(np.convolve(p * p, np.ones(w) / w, mode='same') / np.convolve(np.ones(len(p)), np.ones(w) / w, mode='same')) + 1e-6
        p = p * (np.median(e) / e) ** 0.7 * 0.16 / np.sqrt(np.mean(p * p))
        if out is None: out = p.copy(); continue
        out[-n:] = out[-n:] * f[::-1] + p[:n] * f; out = np.r_[out, p[n:]]
    out[:n] = out[:n] * f + out[-n:] * f[::-1]; return np.clip(out[:-n], -0.98, 0.98)


def main():
    cache, src = sys.argv[1], json.load(open(os.path.join(HERE, 'hits.json')))
    rec = {i: fetch(cache, {'id': int(i)}) for i in src['from']}
    audio, at, meta = [GAP], len(GAP), {'hits': {}, 'loops': {}}
    def put(y):
        nonlocal at
        audio.extend([y, GAP]); a = at; at += len(y) + len(GAP); return [round(a / SR, 5), round(len(y) / SR, 5)]
    for kind, cuts in src['hits'].items(): meta['hits'][kind] = [put(even(cut(rec[str(i)], a, b))) for i, a, b in cuts]
    for kind, cuts in src['loops'].items(): meta['loops'][kind] = put(loop([rec[str(i)][int(a * SR):int(b * SR)] for i, a, b in cuts]))
    q = np.clip(np.concatenate(audio) * 32767, -32767, 32767).astype('<i2')
    with wave.open(os.path.join(OUT, 'hits.wav'), 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(q.tobytes())
    json.dump({'ver': hashlib.sha1(q.tobytes()).hexdigest()[:10], **meta}, open(os.path.join(OUT, 'hits.json'), 'w'), separators=(',', ':'))
    print(f'{len(q) / SR:.1f} s, {len(q) * 2 // 1024} KB,', ', '.join(f'{k} {len(v)}' for k, v in meta['hits'].items()), '| loops', ', '.join(f'{k} {v[1]:.1f}s' for k, v in meta['loops'].items()))
    # the credits: after the engines', before what is synthesised
    p = os.path.join(OUT, 'CREDITS.md'); s = open(p).read(); s = re.sub(r'\nStrikes, scrapes and breaking things.*?(?=\nAll other sounds)', '', s, flags=re.S)
    lines = ['Strikes, scrapes and breaking things (tools/sounds/hits.json), cut from recordings on Freesound:', '']
    for i, (user, title, what) in src['from'].items(): ln, lu = license_of(cache, {'id': int(i), 'lic': 'CC0'}); lines.append(f'- "{title}" by {user}, https://freesound.org/s/{i}/ ({ln}, {lu}): {what}')
    s = s.replace('\nAll other sounds', '\n' + '\n'.join(lines) + '\n\nAll other sounds', 1).replace('tyres, gravel, mud, water, wind, knocks, the winch, birds', 'tyres, mud, water, wind, the winch, birds')
    open(p, 'w').write(s)


if __name__ == '__main__': main()
