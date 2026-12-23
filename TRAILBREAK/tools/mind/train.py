"""Teaches the people's mind (public/assets/mind/folk.bin): a small transformer language model, word by word, from the
lessons of corpus.py. Needs only PyTorch (the CPU will do: half an hour or so).

  python3 train.py <out folder> [steps] [an earlier out folder]      then      python3 export.py <out folder> ../../public/assets/mind

Given an earlier one, it goes on from what that one knows (word for word: the lessons may have new words, and a third of
the steps do) instead of from nothing.
"""
import json, math, os, random, sys, time
import torch, torch.nn as nn, torch.nn.functional as F
import corpus as C

CTX, D, LAYERS, HEADS = 64, 160, 4, 5


class Block(nn.Module):
    def __init__(s, drop):
        super().__init__(); s.n1, s.n2 = nn.LayerNorm(D), nn.LayerNorm(D); s.qkv, s.out = nn.Linear(D, 3 * D), nn.Linear(D, D); s.up, s.down = nn.Linear(D, 4 * D), nn.Linear(4 * D, D); s.drop = nn.Dropout(drop)

    def forward(s, x):
        B, T, _ = x.shape
        q, k, v = (a.view(B, T, HEADS, D // HEADS).transpose(1, 2) for a in s.qkv(s.n1(x)).split(D, 2))
        x = x + s.drop(s.out(F.scaled_dot_product_attention(q, k, v, is_causal=True).transpose(1, 2).reshape(B, T, D)))
        return x + s.drop(s.down(F.relu(s.up(s.n2(x)))))


class Mind(nn.Module):
    """Words in, the next word's odds out: word and place embeddings, blocks of attention and thought, and the words' own embeddings again to read the answer off."""
    def __init__(s, words, drop=0.1):
        super().__init__(); s.word, s.place = nn.Embedding(words, D), nn.Embedding(CTX, D); s.blocks = nn.ModuleList(Block(drop) for _ in range(LAYERS)); s.norm = nn.LayerNorm(D); s.drop = nn.Dropout(drop)
        for m in s.modules():
            if isinstance(m, (nn.Linear, nn.Embedding)): nn.init.normal_(m.weight, 0, 0.02)
            if isinstance(m, nn.Linear): nn.init.zeros_(m.bias)
        for b in s.blocks:
            for l in (b.out, b.down): nn.init.normal_(l.weight, 0, 0.02 / math.sqrt(2 * LAYERS))

    def forward(s, i):
        x = s.drop(s.word(i) + s.place.weight[:i.shape[1]])
        for b in s.blocks: x = b(x)
        return F.linear(s.norm(x), s.word.weight)


def vocabulary():
    """Every word there is: all the marks, and all the words of all the lines."""
    marks = ['<pad>', '<go>', '<heard>', '<do>', '<end>'] + C.NAMES + C.JOBS + ['@' + x for x in C.LANDS + C.TIMES + ['clear', 'rain'] + C.STATES + C.RIGS + ['clean', 'muddy', 'fine', 'dented', 'alone', 'friend', 'turn0', 'turn1', 'turn2', 'turn3', 'wheel'] + C.AHEAD + C.GOING] + ['#' + a for a in C.ACTS + C.WHEEL] + ['%' + a for a in sorted({L[0] for L in C.LINES} | {p[1] for v in C.ANSWERS.values() for p in v} | {'nothing'})]
    said = set()
    for p in [p for L in C.LINES for p in L[2]] + [p for v in C.ANSWERS.values() for q in v for p in q[0]] + [w for q in C.QUIRKS.values() for l in q for w in l]:
        said |= set(C.re.sub(r'[{}|]', ' ', p).split())
    out = []
    for w in marks + sorted(said):
        if w not in out: out.append(w)
    return out


def batch(rng, ix, n):
    X, Y = torch.zeros(n, CTX, dtype=torch.long), torch.full((n, CTX), -1)
    for b in range(n):
        w = [ix[x] for x in C.words_of(*C.lesson(rng))][:CTX + 1]; k = w.index(ix['<do>'])
        X[b, :len(w) - 1] = torch.tensor(w[:-1]); Y[b, k:len(w) - 1] = torch.tensor(w[k + 1:])
    m = int((Y >= 0).any(0).nonzero().max()) + 1
    return X[:, :m], Y[:, :m]


@torch.no_grad()
def think(model, words, ix, prompt, rng, warm=0.85):
    ids = [ix[w] for w in prompt]
    while len(ids) < CTX:
        p = F.softmax(model(torch.tensor([ids]))[0, -1] / warm, 0); n = rng.choices(range(len(words)), p.tolist())[0]; ids.append(n)
        if words[n] == '<end>': break
    return [words[i] for i in ids[len(prompt):]]


if __name__ == '__main__':
    out, steps, early = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 6000, sys.argv[3] if len(sys.argv) > 3 else None
    os.makedirs(out, exist_ok=True); torch.manual_seed(1); rng = random.Random(1); words = vocabulary(); ix = {w: i for i, w in enumerate(words)}
    model = Mind(len(words)); n = sum(p.numel() for p in model.parameters()); print(f'{len(words)} words, {n / 1e6:.2f} million weights', flush=True)
    if early:
        knew, had = torch.load(f'{early}/mind.pt'), {w: i for i, w in enumerate(json.load(open(f'{early}/words.json')))}; old = knew.pop('word.weight'); model.load_state_dict(knew, strict=False)
        with torch.no_grad():
            for w, i in ix.items():
                if w in had: model.word.weight[i] = old[had[w]]
        print(f'goes on from {early}: {sum(w in had for w in words)} of the words known', flush=True)
    json.dump(words, open(f'{out}/words.json', 'w'))
    opt = torch.optim.AdamW(model.parameters(), lr=1, betas=(0.9, 0.98), weight_decay=0.05); test = [batch(random.Random(99 + k), ix, 256) for k in range(4)]; t0 = time.time(); run = 0
    for s in range(steps):
        for g in opt.param_groups: g['lr'] = (1.2e-3 if early else 2.2e-3) * min(1, (s + 1) / 300) * (0.04 + 0.96 * 0.5 * (1 + math.cos(math.pi * s / steps)))
        X, Y = batch(rng, ix, 128); l = F.cross_entropy(model(X).flatten(0, 1), Y.flatten(), ignore_index=-1)
        opt.zero_grad(); l.backward(); nn.utils.clip_grad_norm_(model.parameters(), 1); opt.step(); run += l.item()
        if (s + 1) % 250 == 0:
            model.eval()
            with torch.no_grad(): v = sum(F.cross_entropy(model(x).flatten(0, 1), y.flatten(), ignore_index=-1).item() for x, y in test) / len(test)
            print(f'{s + 1}: learning {run / 250:.3f}, tested {v:.3f}, {(time.time() - t0) / 60:.1f} min', flush=True); run = 0
            c, *_ = C.lesson(rng); p = C.words_of(c, 'stand', 'nothing', ''); p = p[:p.index('<do>') + 1]; print('   ', ' '.join(p), '->', ' '.join(think(model, words, ix, p, rng)), flush=True)
            model.train(); torch.save(model.state_dict(), f'{out}/mind.pt')
