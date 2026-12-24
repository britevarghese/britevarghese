"""The taught mind as the game reads it (src/game/Mind.js): one file, each matrix as whole numbers from -127 to 127 with a
scale to each row, the rest as they are.   python3 export.py <train.py's folder> <where to> [<where its sums go: check.json>]"""
import json, os, struct, sys
import numpy as np, torch
import train as T

src, out = sys.argv[1], sys.argv[2]
words = json.load(open(f'{src}/words.json')); W = torch.load(f'{src}/mind.pt', map_location='cpu'); parts, body, at = [], [], 0
for k, v in W.items():
    a = v.numpy().astype(np.float32); kind = 'f'
    if a.ndim == 2:
        kind = 'q'; s = np.maximum(np.abs(a).max(1), 1e-9) / 127; raw = s.astype('<f4').tobytes() + np.clip(np.round(a / s[:, None]), -127, 127).astype(np.int8).tobytes()
    else: raw = a.astype('<f4').tobytes()
    raw += b'\0' * (-len(raw) % 4); parts.append([k, kind, list(a.shape), at]); body.append(raw); at += len(raw)
if os.path.exists(f'{src}/shape.json'): q = json.load(open(f'{src}/shape.json')); T.CTX, T.D, T.LAYERS, T.HEADS = q['ctx'], q['d'], q['layers'], q['heads']   # (the animals': wildtrain.py)
head = json.dumps({'words': words, 'ctx': T.CTX, 'd': T.D, 'layers': T.LAYERS, 'heads': T.HEADS, 'parts': parts}, separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4)
with open(f'{out}/{sys.argv[4] if len(sys.argv) > 4 else "folk.bin"}', 'wb') as f: f.write(b'MIND' + struct.pack('<I', len(head)) + head + b''.join(body))
# (what the game's own arithmetic must come to: test/mind.test.mjs)
m = T.Mind(len(words), 0); m.load_state_dict(W); m.eval()
for n, p in m.named_parameters():
    if p.ndim == 2: a = p.data; s = a.abs().amax(1, keepdim=True).clamp_min(1e-9) / 127; p.data = (a / s).round().clamp(-127, 127) * s
q = ['<go>', 'elephant', '@leader', '@hunger1', '@thirst2', '@tired0', '@noon', '@clear', '@atforest', '@together', '@youngnear', '@truckstopped', '#browse', '<do>'] if 'elephant' in words else ['<go>', 'walter', 'ranger', '@mud', '@dusk', '@rain', '@stopped', '@jeep', '@muddy', '@fine', '@alone', '#sit', '@turn0', '<do>']
with torch.no_grad(): l = m(torch.tensor([[words.index(w) for w in q]]))[0, -1]
check = json.dumps({'prompt': q, 'odds': {words[i]: round(l[i].item(), 3) for i in l.topk(6).indices.tolist()}}); open(f'{out}/check.json' if len(sys.argv) < 4 else sys.argv[3], 'w').write(check + '\n'); print(check, f'\n{(8 + len(head) + at) / 1e6:.2f} MB')
