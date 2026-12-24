"""Teach the animals their minds (wild.py), a smaller model than the people's (train.py, whose workings it is made of).

python3 wildtrain.py <out folder> [steps]      then      python3 export.py <out folder> ../../public/assets/mind check.json wild.bin
"""
import json, math, os, random, sys, time
import torch, torch.nn.functional as F
import train as T, wild as W

T.C, T.CTX, T.D, T.LAYERS, T.HEADS = W, 48, 128, 3, 4
if __name__ == '__main__':
    out, steps = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 4000
    os.makedirs(out, exist_ok=True); torch.manual_seed(2); rng = random.Random(2); words = W.vocabulary(); ix = {w: i for i, w in enumerate(words)}; json.dump(words, open(f'{out}/words.json', 'w')); json.dump(dict(ctx=T.CTX, d=T.D, layers=T.LAYERS, heads=T.HEADS), open(f'{out}/shape.json', 'w'))
    m = T.Mind(len(words)); print(f'{len(words)} words, {sum(p.numel() for p in m.parameters()) / 1e6:.2f} million weights', flush=True)
    opt = torch.optim.AdamW(m.parameters(), lr=1, betas=(0.9, 0.98), weight_decay=0.05); test = [T.batch(random.Random(99 + k), ix, 256) for k in range(4)]; t0 = time.time(); run = 0
    for s in range(steps):
        for g in opt.param_groups: g['lr'] = 2.4e-3 * min(1, (s + 1) / 250) * (0.04 + 0.96 * 0.5 * (1 + math.cos(math.pi * s / steps)))
        X, Y = T.batch(rng, ix, 160); l = F.cross_entropy(m(X).flatten(0, 1), Y.flatten(), ignore_index=-1); opt.zero_grad(); l.backward(); torch.nn.utils.clip_grad_norm_(m.parameters(), 1); opt.step(); run += l.item()
        if (s + 1) % 250 == 0:
            m.eval()
            with torch.no_grad(): v = sum(F.cross_entropy(m(x).flatten(0, 1), y.flatten(), ignore_index=-1).item() for x, y in test) / len(test)
            print(f'{s + 1}: learning {run / 250:.3f}, tested {v:.3f}, {(time.time() - t0) / 60:.1f} min', flush=True); run = 0
            for _ in range(2): c = W.moment(rng); print('   ', ' '.join(W.said(c)[1:-1]), '->', ' '.join(T.think(m, words, ix, W.said(c), rng)), flush=True)
            m.train(); torch.save(m.state_dict(), f'{out}/mind.pt')
