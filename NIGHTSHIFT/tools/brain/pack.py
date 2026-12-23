#!/usr/bin/env python3
"""Packs the trained numbers (out/*.npz) for the game: public/assets/brain/people.json (names, words) and people.bin.
The talking model's go in as whole numbers from -127 to 127 with a scale for each column, a quarter of the size."""
import json, os, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.environ.get('BRAIN_OUT', os.path.join(HERE, 'out')); TO = os.path.join(HERE, '../../public/assets/brain'); os.makedirs(TO, exist_ok=True)
buf = bytearray(); T = {}
def put(a): i = len(buf); buf.extend(a.tobytes()); buf.extend(b'\0' * (-len(buf) % 4)); return i
for net in ('walk', 'cross', 'turn', 'drive', 'talk'):
    for k, a in np.load(os.path.join(OUT, net + '.npz')).items():
        a = a.astype(np.float32); n = f'{net}.{k}'
        if net == 'talk' and a.ndim == 2:
            s = np.maximum(np.abs(a).max(1 if k == 'emb' else 0), 1e-8) / 127; q = np.round(a / (s[:, None] if k == 'emb' else s)).astype(np.int8); T[n] = dict(at=put(q), shape=a.shape, scale=put(s.astype(np.float32)), rows=k == 'emb')
        else: T[n] = dict(at=put(a), shape=a.shape)
import talk
json.dump(dict(nets=T, words=json.load(open(os.path.join(OUT, 'talk.json'))), talk=dict(d=talk.D, h=talk.H, layers=talk.LAY, ff=talk.FF, ctx=talk.CTX), quick={k: [list(x) for x in v] for k, v in talk.QUICK.items()}), open(os.path.join(TO, 'people.json'), 'w'), separators=(',', ':'))
open(os.path.join(TO, 'people.bin'), 'wb').write(buf); print(len(buf) // 1024, 'KB', os.path.getsize(os.path.join(TO, 'people.json')) // 1024, 'KB of names and words')
